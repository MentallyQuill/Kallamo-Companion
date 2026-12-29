import { savedConnection } from './lib/connection';
import { writeViewModePreference, readViewModePreference, detectAutoViewMode } from './lib/view-mode';
import { createCompanionClient } from './lib/api-client';
import { createEventClient } from './lib/events';
import { rendererNotifications } from '../../src/shared/companion/renderer-notifications.cjs';
import formats from '../../src/shared/companion/desktop-packages.json';
import channels from '../../src/shared/companion/desktop-actions.json';

import { importChapter, exportWord, printChapter } from './browser-documents';
import { downloadBase64File, fileToBase64 } from './lib/file-transfer';

const localFiles = new Map();
let worldPackage;
async function choosePackage(extension) {
  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = '.' + extension;
  return new Promise(resolve => {
    picker.onchange = () => resolve(picker.files[0]);
    picker.oncancel = () => resolve(null);
    picker.click();
  });
}
async function uploadAttachments(message) {
  for (const attachment of message.attachedFiles || []) {
    const file = localFiles.get(attachment.path);
    if (!file) continue;
    if (file.size > 15 * 1024 * 1024) throw new Error('Attachments must be 15 MB or smaller.');
    const { file: stored } = await client.uploadFile(encodeURIComponent(message.chatId), {
      name: file.name, contentBase64: await fileToBase64(file), mimeType: file.type || 'application/octet-stream',
    });
    localFiles.delete(attachment.path);
    URL.revokeObjectURL(attachment.path);
    attachment.name = stored.name;
    attachment.path = (await client.getMediaUrl(stored.mediaId)).url;
  }
}
const actions = new Set(channels);
const connection = savedConnection();
if (!connection) location.replace('/');
const client = createCompanionClient({ baseUrl: location.origin, token: connection?.token || '' });
const listeners = new Map();
let activeRun;
let pendingCancel = null;
const bar = document.createElement('aside');
bar.style.cssText = 'position:fixed;bottom:6px;right:6px;z-index:2147483647;background:#10252b;color:white;padding:5px 10px;border:1px solid #678;border-radius:8px;font:13px sans-serif;max-width:98vw';
const status = document.createElement('span');
status.setAttribute('role', 'status');
bar.append(status);
function chooseLayout(mode) {
  writeViewModePreference(mode);
  if (mode === 'mobile' || (mode === 'auto' && detectAutoViewMode() === 'mobile')) location.assign('/');
  else status.textContent = mode === 'auto' ? 'Automatic layout' : 'Desktop layout';
}
bar.hidden = true;
new MutationObserver(() => { bar.hidden = !status.textContent; }).observe(status, { childList: true });
bar.onclick = () => { status.textContent = ''; };
document.body.append(bar);
const desktopQuery = matchMedia('(min-width: 1024px) and (hover: hover) and (pointer: fine)');
desktopQuery.addEventListener('change', () => {
  if (readViewModePreference() === 'auto' && !desktopQuery.matches) location.replace('/');
});

function emit(channel, payload) {
  for (const listener of listeners.get(channel) || []) listener({}, payload);
}

const events = connection && createEventClient({
  baseUrl: location.origin, token: connection.token, desktop: true, scope: 'official-desktop-' + connection.deviceId,
  onEvent(event) {
    if (event.type === 'desktop.progress') return emit(event.data.name, event.data.payload);
    if (event.type === 'writing.changed' && event.data.invocationId) emit('wd-invocation-complete', event.data);
    if (event.type === 'generation.started' || event.type === 'generation.token' || event.type === 'generation.progress') {
      if (event.runId) activeRun = event.runId;
    } else if (event.type === 'generation.completed' || event.type === 'generation.failed' || event.type === 'generation.cancelled') {
      if (!event.runId || activeRun === event.runId) activeRun = null;
    }
    for (const { channel, payload } of rendererNotifications(event)) {
      if (channel === 'companion:generation:changed') {
        if (payload.state === 'generating' && payload.runId) activeRun = payload.runId;
        else if (activeRun === payload.runId) activeRun = null;
      }
      emit(channel, payload);
    }
  },
  onStatus(value) { status.textContent = value === 'connected' ? '' : value; },
  onUnauthorized() { location.replace('/settings'); },
  async onResync() {
    const session = await client.getSession();
    emit('companion:session:changed', session);
    if (session?.workspaceId) {
      try {
        const wsStatus = await client.getWorkspaceStatus(session.workspaceId, session.thread ? { thread: session.thread } : {});
        activeRun = wsStatus?.generation === 'generating' && wsStatus?.runId ? wsStatus.runId : null;
      } catch { /* best-effort active run recovery */ }
    }
  },
});
events?.connect();
window.addEventListener('pagehide', () => events?.close());
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });

async function transfer(body) {
  const response = await fetch('/api/v1/desktop/documents', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + connection.token, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error('Document transfer failed. Check the format and file size.');
  return response.json();
}

export const contextBridge = {
  exposeInMainWorld(name, api) { window[name] = {
    ...api,
    isCompanion: true, companionDeviceId: connection?.deviceId, chooseLayout,
    listConnectionModels: id => ipcRenderer.invoke('list-connection-models', { id }),
    saveConnectionModels: (id, models, previous) => ipcRenderer.invoke('save-connection-models', { id, models, previous }),
    saveSettings: patch => ipcRenderer.invoke('patch-desktop-settings', patch),
    async inspectImportSources({ files = [], pasted = null }) {
      const sources = [];
      if (pasted) return ipcRenderer.invoke('inspect-import-sources', { pasted });
      for (const file of files) {
        const result = await ipcRenderer.invoke('inspect-import-sources', { filePath: file });
        if (!result?.success) return result;
        sources.push(...result.sources);
      }
      return { success: true, sources };
    },
    async pickImportSources() {
      const picker = document.createElement('input');
      picker.multiple = true;
      picker.type = 'file';
      picker.accept = '.png,.json,.txt,.md,.markdown,.docx,.pdf';
      const files = await new Promise(resolve => {
        picker.onchange = () => resolve([...picker.files]);
        picker.oncancel = () => resolve([]);
        picker.click();
      });
      return window.electronAPI.inspectImportSources({ files });
    },
    localAttachment(file) {
      const url = URL.createObjectURL(file);
      localFiles.set(url, file);
      return url;
    },
    discardAttachment(url) {
      if (localFiles.delete(url)) URL.revokeObjectURL(url);
    },
  }; },
};
export const webUtils = { getPathForFile: () => '' };
export const ipcRenderer = {
  on(channel, listener) {
    if (!listeners.has(channel)) listeners.set(channel, new Set());
    listeners.get(channel).add(listener);
  },
  off(channel, listener) { listeners.get(channel)?.delete(listener); },
  removeListener(channel, listener) { listeners.get(channel)?.delete(listener); },
  removeAllListeners(channel) { listeners.delete(channel); },
  send(channel, payload) {
    if (channel === 'respond-to-error' || channel === 'respond-to-overflow') {
      fetch('/api/v1/desktop/decision', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + connection.token, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).then(response => {
        if (!response.ok) status.textContent = 'Could not submit the decision';
      }).catch(() => { status.textContent = 'Could not submit the decision'; });
    }
    if (channel === 'cancel-generation') {
      const runId = activeRun;
      activeRun = null;
      const cancelViaRpc = () => fetch('/api/v1/desktop/rpc', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + connection.token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel: 'cancel-generation', args: [] }),
      }).then(response => {
        if (!response.ok) throw new Error('Cancel failed');
      });
      const request = (runId ? client.cancelRun(runId).catch(() => cancelViaRpc()) : cancelViaRpc())
        .catch(() => { status.textContent = 'Could not stop generation'; })
        .finally(() => { if (pendingCancel === request) pendingCancel = null; });
      pendingCancel = request;
    }
  },
  async invoke(channel, ...args) {
    if (!connection) return null;
    const [input] = args;
    if (channel === 'companion:draft') return client.sharedDraft(input);
    if (channel === 'upload-chat-bg-image') return window.electronAPI.localAttachment(input.filePath);
    let upload;
    if (formats[channel] && channel.startsWith('import-')) {
      const file = await choosePackage(formats[channel]);
      if (!file) return { success: false, canceled: true };
      if (file.size > 15 * 1024 * 1024) return { success: false, error: 'Choose a package under 15 MB.' };
      upload = { contentBase64: await fileToBase64(file) };
    }
    if (['add-profile-constant-file', 'add-profile-searchable-file'].includes(channel)) {
      const file = input.path;
      if (!(file instanceof File) || file.size > 15 * 1024 * 1024) throw new Error('Choose a file under 15 MB.');
      upload = { name: file.name, extension: file.name.split('.').pop().toLowerCase(), contentBase64: await fileToBase64(file) };
      delete input.path;
    }
    if (channel === 'save-chat' && localFiles.has(input.backgroundImage)) {
      const file = localFiles.get(input.backgroundImage);
      if (file.size > 8 * 1024 * 1024) throw new Error('Choose a cover under 8 MB.');
      upload = { name: file.name, extension: file.name.split('.').pop().toLowerCase(), contentBase64: await fileToBase64(file) };
    }
    if (channel === 'inspect-worldbuild-package') {
      worldPackage = await choosePackage('klwb');
      if (!worldPackage) return { cancelled: true };
    }
    if (channel === 'import-worldbuild' || channel === 'inspect-worldbuild-package' || input?.filePath instanceof File) {
      const file = input.filePath instanceof File ? input.filePath : worldPackage;
      if (!file || file.size > 15 * 1024 * 1024) return { success: false, error: 'Choose a file under 15 MB.' };
      upload = { name: file.name, extension: file.name.split('.').pop().toLowerCase(), contentBase64: await fileToBase64(file) };
      delete input.filePath;
    }
    switch (channel) {
      case 'get-workspace-ui-state':
      case 'set-workspace-ui-state':
      case 'get-writing-desk-state':
      case 'set-writing-desk-state': {
        const field = channel.endsWith('desk-state') ? 'state' : 'value';
        const key = JSON.stringify(['companion.desktop', input.workspaceId, field, input.scope]);
        if (channel.startsWith('set-')) localStorage.setItem(key, JSON.stringify(input[field] ?? null));
        return { success: true, [field]: JSON.parse(localStorage.getItem(key) || 'null') };
      }
      case 'import-document': return importChapter(transfer).catch(error => ({ error: error.message }));
      case 'export-document-docx': return exportWord(transfer, 'chapter', input);
      case 'export-book-docx': return exportWord(transfer, 'book', input);
      case 'export-document-pdf': return printChapter(input.html);
      case 'mark-whats-new-seen':
        localStorage.setItem('companion.desktop.news', (await client.getCapabilities()).version || '');
        return { success: true };
      case 'get-ui-flags': return JSON.parse(localStorage.getItem('companion.desktop.flags') || '{}');
      case 'set-ui-flag': {
        const flags = JSON.parse(localStorage.getItem('companion.desktop.flags') || '{}');
        localStorage.setItem('companion.desktop.flags', JSON.stringify({ ...flags, [input]: true }));
        return { success: true };
      }
      case 'save-message':
        try { await uploadAttachments(input); }
        catch (error) { status.textContent = error.message; throw error; }
        break;
      case 'companion:session:get': return client.getSession();
      case 'companion:session:set':
        try { return await client.activateSession(input); }
        catch (error) { return { error: { code: error.code, message: error.message, current: error.current || error.details?.current } }; }
      case 'get-app-version': return (await client.getCapabilities()).version;
      case 'copy-to-clipboard': return navigator.clipboard?.writeText(input);
      case 'get-ui-layout': return JSON.parse(localStorage.getItem('companion.preview.layout') || 'null');
      case 'set-ui-layout':
        localStorage.setItem('companion.preview.layout', JSON.stringify(input));
        return true;
      case 'upload-chat-kb-file': {
        const file = input.path;
        if (!(file instanceof File) || file.size > 15 * 1024 * 1024) throw new Error('Choose a file under 15 MB.');
        const response = await client.uploadFile(encodeURIComponent(input.chatId), {
          name: input.name, contentBase64: await fileToBase64(file), memoryMode: 'always',
        });
        return response.file;
      }
      case 'delete-chat-kb-file': return client.deleteFile(encodeURIComponent(input.chatId), input.fileName);
      case 'delete-chat': return client.deleteWorkspace(encodeURIComponent(input));
      case 'delete-writing-profile': return client.deleteLibraryProfile(input);
      case 'get-chat-files': {
        const { items } = await client.listFiles(encodeURIComponent(input));
        return Promise.all(items.filter(file => file.mediaId).map(async file => ({
          ...file, path: (await client.getMediaUrl(file.mediaId)).url,
        })));
      }
    }
    if (!actions.has(channel)) {
      if (/^(save|update|delete|create|send|import|export|add|remove|generate|upload|set|invoke)-/.test(channel)) {
        status.textContent = 'Available in the installed app';
        throw new Error(channel + ' requires the installed app');
      }
      return /^(list-|get-.*s$)/.test(channel) ? [] : null;
    }
    if (channel === 'send-message' && pendingCancel) {
      await Promise.race([pendingCancel, new Promise(resolve => setTimeout(resolve, 2000))]);
    }
    const response = await fetch('/api/v1/desktop/rpc', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + connection.token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ channel, args, upload }),
    });
    if (response.status === 401) location.replace('/settings');
    const body = await response.json();
    if (!response.ok) {
      status.textContent = body.error?.message || 'Desktop request failed';
      throw new Error(status.textContent);
    }
    if (channel === 'get-whats-new-state' && body.result?.version === localStorage.getItem('companion.desktop.news')) {
      return { ...body.result, show: false, pill: false };
    }
    if (channel === 'save-chat' && upload && body.result?.success) {
      window.electronAPI.discardAttachment(input.backgroundImage);
    }
    if (channel === 'inspect-worldbuild-package' && body.result?.success) {
      body.result.fileName = worldPackage.name;
      body.result.filePath = worldPackage.name;
    }
    if (channel === 'import-worldbuild' && body.result?.success) worldPackage = null;
    if (channel.startsWith('export-') && body.result?.contentBase64) {
      const name = input.profile?.name || input.workflow?.name || input.profileName || input.chatTitle || channel.slice(7);
      downloadBase64File(name.replace(/[\\/:*?"<>|]/g, '_') + '.' + (formats[channel] || 'klwb'), 'application/octet-stream', body.result.contentBase64);
      delete body.result.contentBase64;
    }
    return body.result;
  },
};
