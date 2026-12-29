export class CompanionApiError extends Error {
  code: string;
  retryable: boolean;
  details?: unknown;
  status: number;
  current?: unknown;

  constructor(status: number, code: string, message: string, retryable = false, details?: unknown, current?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryable = retryable;
    this.details = details;
    this.current = current || (details as any)?.current;
  }
}

type Query = Record<string, string | number | boolean | object | null | undefined>;

function queryString(query: Query = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null) params.set(key, typeof value === 'object' ? JSON.stringify(value) : String(value));
  }
  const encoded = params.toString();
  return encoded ? `?${encoded}` : '';
}

export function createCompanionClient({ baseUrl, token }: { baseUrl: string; token: string }) {
  const root = baseUrl.replace(/\/$/, '');
  let currentToken = token;

  async function request(path: string, { method = 'GET', body, headers = {}, signal, timeoutMs }: {
    method?: string;
    signal?: AbortSignal;
    timeoutMs?: number;
    body?: unknown;
    headers?: Record<string, string>;
  } = {}) {
    const controller = new AbortController();
    const cancel = () => controller.abort(signal?.reason);
    if (signal?.aborted) cancel();
    else signal?.addEventListener('abort', cancel, { once: true });
    const timer = setTimeout(() => controller.abort(), timeoutMs ?? (method === 'GET' ? 15000 : 60000));
    let response: Response;
    let text: string;
    try {
      response = await fetch(`${root}/api/v1${path}`, {
        method,
        signal: controller.signal,
        headers: {
          ...(currentToken ? { Authorization: `Bearer ${currentToken}` } : {}),
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...headers,
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      text = await response.text();
    } catch (cause) {
      if (signal?.aborted) throw signal.reason ?? cause;
      throw new CompanionApiError(0, 'bridge_unavailable', cause instanceof Error ? cause.message : 'Could not reach Kallamo.', true);
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
    }
    let payload: any = null;
    if (text) {
      try { payload = JSON.parse(text); } catch { payload = text; }
    }
    if (!response.ok) {
      const error = payload?.error || {};
      throw new CompanionApiError(
        response.status,
        error.code || 'request_failed',
        error.message || `Request failed with status ${response.status}.`,
        Boolean(error.retryable),
        error.details,
        error.current,
      );
    }
    return payload;
  }

  const post = (path: string, body?: unknown) => request(path, { method: 'POST', body });
  const put = (path: string, body?: unknown) => request(path, { method: 'PUT', body });
  const patch = (path: string, body?: unknown) => request(path, { method: 'PATCH', body });
  const del = (path: string) => request(path, { method: 'DELETE' });

  return {
    request,
    setToken(nextToken: string) { currentToken = nextToken; },
    get baseUrl() { return root; },
    get token() { return currentToken; },
    getSession: () => request('/session'),
    getCapabilities: () => request('/capabilities'),
    getPreferences: () => request('/preferences'),
    patchPreferences: (body: { diagnostics?: { narrativeStateDebug?: boolean }; interface?: Record<string, unknown> }) => patch('/preferences', body),
    pair: (body: unknown) => post('/pair', body),
    activateSession: (body: unknown) => post('/session', body),
    listWorkspaces: (query: Query = {}, signal?: AbortSignal) => request(`/workspaces${queryString(query)}`, { signal }),
    createWorkspace: (body: { title: string; description?: string; experienceMode?: 'standard' | 'roleplay'; isPinned?: boolean }) => post('/workspaces', body),
    getWorkspace: (workspaceId: string) => request(`/workspaces/${workspaceId}`),
    updateWorkspace: (workspaceId: string, body: { title?: string; description?: string; isPinned?: boolean; backdropOpacity?: number; experienceMode?: 'standard' | 'roleplay' }) => patch(`/workspaces/${workspaceId}`, body),
    deleteWorkspace: (workspaceId: string) => del(`/workspaces/${workspaceId}`),
    setExperienceMode: (workspaceId: string, mode: 'standard' | 'roleplay') => post(`/workspaces/${workspaceId}/experience-mode`, { mode }),
    getTargets: (workspaceId: string, signal?: AbortSignal) => request(`/workspaces/${workspaceId}/targets`, { signal }),
    sharedDraft: (input: object) => request('/draft', { method: 'POST', body: input, timeoutMs: 12000 }),
    listMessages: (workspaceId: string, query: Query = {}, signal?: AbortSignal) => request(`/workspaces/${workspaceId}/messages${queryString(query)}`, { signal }),
    sendMessage: (workspaceId: string, body: unknown) => request(`/workspaces/${workspaceId}/messages`, { method: 'POST', body, timeoutMs: 15000 }),
    deleteMessage: (workspaceId: string, messageId: string, body: unknown = {}) => post(`/workspaces/${workspaceId}/messages/${encodeURIComponent(messageId)}/delete`, body),
    revertMessage: (workspaceId: string, messageId: string, body: unknown = {}) => post(`/workspaces/${workspaceId}/messages/${encodeURIComponent(messageId)}/revert`, body),
    revertToMessage: (workspaceId: string, messageId: string, body: unknown = {}) => post(`/workspaces/${workspaceId}/messages/${encodeURIComponent(messageId)}/revert`, body),
    moveMessages: (workspaceId: string, body: unknown) => post(`/workspaces/${workspaceId}/messages/move`, body),
    planMove: (workspaceId: string, body: unknown) => post(`/workspaces/${workspaceId}/messages/move/plan`, body),
    updateMessage: (workspaceId: string, messageId: string, body: unknown) => patch(`/workspaces/${workspaceId}/messages/${encodeURIComponent(messageId)}`, body),
    editMessage: (workspaceId: string, messageId: string, body: unknown) => patch(`/workspaces/${workspaceId}/messages/${encodeURIComponent(messageId)}`, body),
    switchAlternative: (workspaceId: string, messageId: string, body: unknown) => patch(`/workspaces/${workspaceId}/messages/${encodeURIComponent(messageId)}`, body),
    getMessageDiagnostics: (workspaceId: string, messageId: string) => request(`/workspaces/${workspaceId}/messages/${encodeURIComponent(messageId)}/diagnostics`),
    archiveMessages: (workspaceId: string, body: unknown) => post(`/workspaces/${workspaceId}/archive`, body),
    cancelRun: (runId: string) => post(`/runs/${runId}/cancel`),
    getRun: (runId: string, signal?: AbortSignal) => request(`/runs/${runId}`, { signal }),
    getWorkspaceStatus: (workspaceId: string, query: Query = {}, signal?: AbortSignal) => request(`/workspaces/${workspaceId}/status${queryString(query)}`, { signal }),
    getMediaUrl: (mediaId: string) => request(`/media/url/${encodeURIComponent(mediaId)}`),
    getScene: (workspaceId: string, signal?: AbortSignal) => request(`/workspaces/${workspaceId}/scene`, { signal }),
    patchScene: (workspaceId: string, body: unknown) => patch(`/workspaces/${workspaceId}/scene`, body),
    getRoleplayOverview: (workspaceId: string, signal?: AbortSignal) => request(`/workspaces/${workspaceId}/roleplay/overview`, { signal }),
    setRoleplayEquipped: (workspaceId: string, body: { entityId: string; itemId: string; equipped: boolean }) => post(`/workspaces/${workspaceId}/roleplay/inventory/equipped`, body),
    saveRoleplayClock: (workspaceId: string, body: { position: unknown }) => patch(`/workspaces/${workspaceId}/roleplay/clock`, body),
    setRoleplayResourceValue: (workspaceId: string, body: { definitionId: string; targetType?: string; targetId: string; value: number }) => post(`/workspaces/${workspaceId}/roleplay/resources/value`, body),
    reprocessNarrativeTurn: (workspaceId: string, body: { originId?: string } = {}) => request(`/workspaces/${workspaceId}/narrative/reprocess`, { method: 'POST', body, timeoutMs: 180000 }),
    listCharacters: (workspaceId: string, query: Query | string = {}, signal?: AbortSignal) => request(`/workspaces/${workspaceId}/characters${queryString(typeof query === 'string' ? { q: query } : query)}`, { signal }),
    listLocations: (workspaceId: string, query: Query | string = {}, signal?: AbortSignal) => request(`/workspaces/${workspaceId}/locations${queryString(typeof query === 'string' ? { q: query } : query)}`, { signal }),
    listTurns: (workspaceId: string, query: Query = {}, signal?: AbortSignal) => request(`/workspaces/${workspaceId}/turns${queryString(query)}`, { signal }),
    listChanges: (workspaceId: string, query: Query = {}) => request(`/workspaces/${workspaceId}/changes${queryString(query)}`),
    listDevices: () => request('/devices'),
    rotateDevice: (deviceId: string) => post(`/devices/${deviceId}/rotate`),
    revokeDevice: (deviceId: string) => del(`/devices/${deviceId}`),

    // Writing workspace
    getWriting: (workspaceId: string, signal?: AbortSignal) => request(`/workspaces/${workspaceId}/writing`, { signal }),
    getWritingDocument: (workspaceId: string, documentId: string, signal?: AbortSignal) => request(`/workspaces/${workspaceId}/writing/documents/${encodeURIComponent(documentId)}`, { signal }),
    createWritingDocument: (workspaceId: string, body: unknown = {}) => post(`/workspaces/${workspaceId}/writing/documents`, body),
    updateWritingDocument: (workspaceId: string, documentId: string, body: unknown) => patch(`/workspaces/${workspaceId}/writing/documents/${encodeURIComponent(documentId)}`, body),
    deleteWritingDocument: (workspaceId: string, documentId: string) => del(`/workspaces/${workspaceId}/writing/documents/${encodeURIComponent(documentId)}`),
    createWritingFolder: (workspaceId: string, body: unknown) => post(`/workspaces/${workspaceId}/writing/folders`, body),
    updateWritingFolder: (workspaceId: string, folderId: string, body: unknown) => patch(`/workspaces/${workspaceId}/writing/folders/${encodeURIComponent(folderId)}`, body),
    deleteWritingFolder: (workspaceId: string, folderId: string) => del(`/workspaces/${workspaceId}/writing/folders/${encodeURIComponent(folderId)}`),
    listWritingDirectives: (workspaceId: string, signal?: AbortSignal) => request(`/workspaces/${workspaceId}/writing/directives`, { signal }),
    createWritingDirective: (workspaceId: string, body: unknown) => post(`/workspaces/${workspaceId}/writing/directives`, body),
    updateWritingDirective: (workspaceId: string, directiveId: string, body: unknown) => patch(`/workspaces/${workspaceId}/writing/directives/${encodeURIComponent(directiveId)}`, body),
    deleteWritingDirective: (workspaceId: string, directiveId: string) => del(`/workspaces/${workspaceId}/writing/directives/${encodeURIComponent(directiveId)}`),
    createWritingNote: (workspaceId: string, documentId: string, body: unknown) => post(`/workspaces/${workspaceId}/writing/documents/${encodeURIComponent(documentId)}/notes`, body),
    updateWritingNote: (workspaceId: string, documentId: string, noteId: string, body: unknown) => patch(`/workspaces/${workspaceId}/writing/documents/${encodeURIComponent(documentId)}/notes/${encodeURIComponent(noteId)}`, body),
    deleteWritingNote: (workspaceId: string, documentId: string, noteId: string) => del(`/workspaces/${workspaceId}/writing/documents/${encodeURIComponent(documentId)}/notes/${encodeURIComponent(noteId)}`),
    resolveWritingSuggestion: (workspaceId: string, documentId: string, suggestionId: string, body: unknown) => post(`/workspaces/${workspaceId}/writing/documents/${encodeURIComponent(documentId)}/suggestions/${encodeURIComponent(suggestionId)}/resolve`, body),
    invokeWritingDocument: (workspaceId: string, documentId: string, body: unknown = {}) => request(`/workspaces/${workspaceId}/writing/documents/${encodeURIComponent(documentId)}/invoke`, { method: 'POST', body, timeoutMs: 180000 }),
    exportWritingDocument: (workspaceId: string, documentId: string, format: 'docx' | 'md' = 'docx') => request(`/workspaces/${workspaceId}/writing/documents/${encodeURIComponent(documentId)}/export${queryString({ format })}`),

    // Worldbuild workspace
    getWorldbuild: (workspaceId: string, query: Query = {}, signal?: AbortSignal) => request(`/workspaces/${workspaceId}/worldbuild${queryString(query)}`, { signal }),
    getWorldbuildEntity: (workspaceId: string, entityId: string, signal?: AbortSignal) => request(`/workspaces/${workspaceId}/worldbuild/entities/${encodeURIComponent(entityId)}`, { signal }),
    createWorldbuildEntity: (workspaceId: string, body: unknown) => post(`/workspaces/${workspaceId}/worldbuild/entities`, body),
    updateWorldbuildEntity: (workspaceId: string, entityId: string, body: unknown) => patch(`/workspaces/${workspaceId}/worldbuild/entities/${encodeURIComponent(entityId)}`, body),
    deleteWorldbuildEntity: (workspaceId: string, entityId: string) => del(`/workspaces/${workspaceId}/worldbuild/entities/${encodeURIComponent(entityId)}`),
    reviewWorldbuildEntity: (workspaceId: string, entityId: string, body: unknown) => post(`/workspaces/${workspaceId}/worldbuild/entities/${encodeURIComponent(entityId)}/review`, body),
    listWorldbuildFacts: (workspaceId: string, signal?: AbortSignal) => request(`/workspaces/${workspaceId}/worldbuild/facts`, { signal }),
    createWorldbuildFact: (workspaceId: string, body: unknown) => post(`/workspaces/${workspaceId}/worldbuild/facts`, body),
    updateWorldbuildFact: (workspaceId: string, factId: string, body: unknown) => patch(`/workspaces/${workspaceId}/worldbuild/facts/${encodeURIComponent(factId)}`, body),
    deleteWorldbuildFact: (workspaceId: string, factId: string) => del(`/workspaces/${workspaceId}/worldbuild/facts/${encodeURIComponent(factId)}`),
    getWorldbuildCalendar: (workspaceId: string, signal?: AbortSignal) => request(`/workspaces/${workspaceId}/worldbuild/calendar`, { signal }),
    saveWorldbuildCalendar: (workspaceId: string, body: unknown) => put(`/workspaces/${workspaceId}/worldbuild/calendar`, body),
    addWorldbuildLink: (workspaceId: string, entityId: string, body: unknown) => post(`/workspaces/${workspaceId}/worldbuild/entities/${encodeURIComponent(entityId)}/links`, body),
    removeWorldbuildLink: (workspaceId: string, entityId: string, linkId: string) => del(`/workspaces/${workspaceId}/worldbuild/entities/${encodeURIComponent(entityId)}/links/${encodeURIComponent(linkId)}`),
    mergeWorldbuildEntities: (workspaceId: string, body: { sourceId: string; targetId: string }) => post(`/workspaces/${workspaceId}/worldbuild/entities/merge`, body),
    exportWorldbuild: (workspaceId: string) => request(`/workspaces/${workspaceId}/worldbuild/export`),
    importWorldbuild: (workspaceId: string, body: unknown) => post(`/workspaces/${workspaceId}/worldbuild/import`, body),

    // Memory workspace
    getMemory: (workspaceId: string, signal?: AbortSignal) => request(`/workspaces/${workspaceId}/memory`, { signal }),
    createMemoryNote: (workspaceId: string, body: unknown) => post(`/workspaces/${workspaceId}/memory/notes`, body),
    updateMemoryNote: (workspaceId: string, noteId: string, body: unknown) => patch(`/workspaces/${workspaceId}/memory/notes/${encodeURIComponent(noteId)}`, body),
    deleteMemoryNote: (workspaceId: string, noteId: string) => del(`/workspaces/${workspaceId}/memory/notes/${encodeURIComponent(noteId)}`),
    updateMemoryFile: (workspaceId: string, fileName: string, body: unknown) => patch(`/workspaces/${workspaceId}/memory/files/${encodeURIComponent(fileName)}`, body),
    listMemoryFileChunks: (workspaceId: string, fileName: string, signal?: AbortSignal) => request(`/workspaces/${workspaceId}/memory/files/${encodeURIComponent(fileName)}/chunks`, { signal }),
    updateMemoryChunk: (workspaceId: string, chunkId: string, body: unknown) => patch(`/workspaces/${workspaceId}/memory/chunks/${encodeURIComponent(chunkId)}`, body),
    deleteMemoryChunk: (workspaceId: string, chunkId: string) => del(`/workspaces/${workspaceId}/memory/chunks/${encodeURIComponent(chunkId)}`),
    getMemorySummary: (workspaceId: string, summaryId: string, signal?: AbortSignal) => request(`/workspaces/${workspaceId}/memory/summaries/${encodeURIComponent(summaryId)}`, { signal }),
    updateMemorySummary: (workspaceId: string, summaryId: string, body: unknown) => patch(`/workspaces/${workspaceId}/memory/summaries/${encodeURIComponent(summaryId)}`, body),
    deleteMemorySummary: (workspaceId: string, summaryId: string) => del(`/workspaces/${workspaceId}/memory/summaries/${encodeURIComponent(summaryId)}`),
    searchMemory: (workspaceId: string, body: unknown) => post(`/workspaces/${workspaceId}/memory/search`, body),
    exportMemory: (workspaceId: string) => request(`/workspaces/${workspaceId}/memory/export`),
    importMemory: (workspaceId: string, body: unknown) => post(`/workspaces/${workspaceId}/memory/import`, body),

    // Files workspace
    listFiles: (workspaceId: string, signal?: AbortSignal) => request(`/workspaces/${workspaceId}/files`, { signal }),
    uploadFile: (workspaceId: string, body: unknown) => post(`/workspaces/${workspaceId}/files`, body),
    previewFile: (workspaceId: string, fileName: string, signal?: AbortSignal) => request(`/workspaces/${workspaceId}/files/${encodeURIComponent(fileName)}/preview`, { signal }),
    updateFile: (workspaceId: string, fileName: string, body: unknown) => patch(`/workspaces/${workspaceId}/files/${encodeURIComponent(fileName)}`, body),
    deleteFile: (workspaceId: string, fileName: string) => del(`/workspaces/${workspaceId}/files/${encodeURIComponent(fileName)}`),

    // Configuration workspace
    getConfiguration: (workspaceId: string, signal?: AbortSignal) => request(`/workspaces/${workspaceId}/configuration`, { signal }),
    patchConfiguration: (workspaceId: string, body: unknown) => patch(`/workspaces/${workspaceId}/configuration`, body),
    resolveApproval: (workspaceId: string, approvalId: string, body: unknown) => post(`/workspaces/${workspaceId}/configuration/approvals/${encodeURIComponent(approvalId)}`, body),

    // Library (AI Profiles, Workflows, Global Variables, read-only API Connections)
    listLibraryConnections: (signal?: AbortSignal) => request('/library/connections', { signal }),
    listLibraryProfiles: (signal?: AbortSignal) => request('/library/profiles', { signal }),
    createLibraryProfile: (body: unknown) => post('/library/profiles', body),
    updateLibraryProfile: (profileId: string, body: unknown) => patch(`/library/profiles/${encodeURIComponent(profileId)}`, body),
    deleteLibraryProfile: (profileId: string) => del(`/library/profiles/${encodeURIComponent(profileId)}`),
    listLibraryWorkflows: (signal?: AbortSignal) => request('/library/workflows', { signal }),
    createLibraryWorkflow: (body: unknown) => post('/library/workflows', body),
    updateLibraryWorkflow: (workflowId: string, body: unknown) => patch(`/library/workflows/${encodeURIComponent(workflowId)}`, body),
    deleteLibraryWorkflow: (workflowId: string) => del(`/library/workflows/${encodeURIComponent(workflowId)}`),
    listLibraryVariables: (signal?: AbortSignal) => request('/library/variables', { signal }),
    saveLibraryVariable: (body: unknown) => put('/library/variables', body),
    deleteLibraryVariable: (variableId: string) => del(`/library/variables/${encodeURIComponent(variableId)}`),
  };
}
