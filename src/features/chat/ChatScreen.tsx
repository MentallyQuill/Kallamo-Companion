import { DraftCloud } from '../../lib/DraftCloud';
import { useOverlayBack } from '../../lib/use-overlay-back';
import { useLayoutEffect, useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { ChevronDown, ChevronUp, Paperclip, Search, X } from 'lucide-react';
import { connectDraft, type DraftStatus } from '../../lib/shared-drafts';
import { createDraftStore } from '../../lib/drafts';
import type { CompanionEvent } from '../../lib/events';
import { ChatMessageStore } from './message-store';
import { parseMessageContent } from './message-content';
import { MessageList } from './MessageList';
import { GenerationBubble } from './GenerationBubble';
import { ChatComposer } from './ChatComposer';
import { Dialog } from '../../components/Dialog';

export function eventMatchesChat(event: any, workspaceId: string, thread: string) {
  if (event.workspaceId !== workspaceId) return false;
  const data = event.data || {};
  const threads = [data.thread, data.fromThread, data.toThread, data.previousThread].filter(Boolean);
  return !threads.length || threads.includes(thread);
}

export function isGeneratingStream(streaming: any) {
  return Boolean(streaming && (!streaming.state || streaming.state === 'generating' || streaming.state === 'overflow'));
}

export type OptimisticUserMessage = {
  id: string;
  role: 'user';
  content: string;
  createdAt: string;
  optimistic: true;
  preSendIds: Set<string>;
};

export function mergeOptimisticMessage(messages: any[], optimistic: OptimisticUserMessage | null) {
  if (!optimistic) return messages;
  const confirmed = messages.some(
    message => message.role === 'user' && !optimistic.preSendIds.has(message.id) && message.content === optimistic.content,
  );
  return confirmed ? messages : [...messages, optimistic];
}

export function restoreUnsentDraft(currentDraft: string, unsentText: string) {
  if (!currentDraft.trim() || currentDraft === unsentText) return unsentText;
  return `${unsentText}\n\n${currentDraft}`;
}

const cueFadeInMs = 250;
const cueHoldMs = 5000;
const cueFadeOutMs = 500;

export function computeFollowScrollTop({ scrollTop, scrollHeight, clientHeight, bubbleTopOffset }: {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
  bubbleTopOffset: number | null;
}) {
  const bottom = Math.max(0, scrollHeight - clientHeight);
  if (bubbleTopOffset === null) return { scrollTop: bottom, clampedAtReplyTop: false };
  // Keep the start of an actively streaming reply visible near the top of the viewport.
  const maxTop = Math.max(0, scrollTop + bubbleTopOffset - 16);
  if (bottom > maxTop + 2) return { scrollTop: maxTop, clampedAtReplyTop: true };
  return { scrollTop: bottom, clampedAtReplyTop: false };
}

export type ChatEventHandlers = {
  onEvent: (event: CompanionEvent) => void;
  onResync: () => Promise<void>;
};

export function ChatScreen({ previewing, eventHandlers, client, workspaceId, thread = 'roleplay', roleplayEnabled = true, offline = false, userBubbleOpacity = 100, aiBubbleOpacity = 0 }: {
  previewing?: boolean;
  eventHandlers: RefObject<ChatEventHandlers | null>;
  client: any;
  workspaceId: string;
  thread?: string;
  roleplayEnabled?: boolean;
  offline?: boolean;
  userBubbleOpacity?: number;
  aiBubbleOpacity?: number;
}) {
  const store = useMemo(() => new ChatMessageStore({ client, drafts: createDraftStore(), workspaceId, thread }), [client, workspaceId, thread]);
  const [messages, setMessages] = useState<any[]>([]);
  const [optimisticMessage, setOptimisticMessage] = useState<OptimisticUserMessage | null>(null);
  const [sendingHandshake, setSendingHandshake] = useState(false);
  const sendingLockRef = useRef(false);
  const [streaming, setStreaming] = useState<any>(null);
  const shared = useRef<ReturnType<typeof connectDraft> | null>(null);
  const [sync, setSync] = useState<DraftStatus>({ label: '' });
  const [draft, setDraft] = useState(() => store.getDraft());
  const [targets, setTargets] = useState<any[]>([]);
  const [targetId, setTargetId] = useState(() => store.getSavedTarget());
  const [hasMore, setHasMore] = useState(false);
  const [sendError, setSendError] = useState('');
  const [messageAction, setMessageAction] = useState<any>(null);
  const [deleteAttachedFiles, setDeleteAttachedFiles] = useState(false);
  const [rebuildMixed, setRebuildMixed] = useState(false);
  const [moveSelection, setMoveSelection] = useState<string[]>([]);
  const [movePlan, setMovePlan] = useState<any>(null);
  const [historyError, setHistoryError] = useState(false);
  const [targetError, setTargetError] = useState(false);
  const [statusError, setStatusError] = useState(false);
  const [statusReady, setStatusReady] = useState(false);
  const retryRead = useRef<(part: 'history' | 'targets' | 'status') => void>(() => {});
  const [loading, setLoading] = useState(true);
  const threadRef = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const [newReplyCue, setNewReplyCue] = useState(0);
  const cueTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearNewReplyCue = useCallback(() => {
    if (cueTimerRef.current) {
      clearTimeout(cueTimerRef.current);
      cueTimerRef.current = null;
    }
    setNewReplyCue(0);
  }, []);
  const flashNewReplyCue = useCallback(() => {
    if (cueTimerRef.current) clearTimeout(cueTimerRef.current);
    setNewReplyCue(count => count + 1);
    cueTimerRef.current = setTimeout(() => {
      cueTimerRef.current = null;
      setNewReplyCue(0);
    }, cueFadeInMs + cueHoldMs + cueFadeOutMs);
  }, []);
  const mountedStoreRef = useRef<ChatMessageStore | null>(store);
  mountedStoreRef.current = store;
  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const targetIdRef = useRef(targetId);
  targetIdRef.current = targetId;
  const pendingDraftRef = useRef<{ store: ChatMessageStore; value: string; timer: ReturnType<typeof setTimeout> } | null>(null);
  const flushDraft = useCallback(() => {
    const pending = pendingDraftRef.current;
    if (!pending) return;
    clearTimeout(pending.timer);
    pendingDraftRef.current = null;
    pending.store.drafts.set(pending.store.draftKey, pending.value);
  }, []);
  const moveTo = roleplayEnabled ? (thread === 'chat' ? 'roleplay' : 'chat') : undefined;

  useEffect(() => {
    const thread = threadRef.current;
    if (!thread) return;
    // Keep the latest turn in view when the keyboard opens or text reflows,
    // without pulling the top of a long streaming reply off-screen while reading.
    const pin = () => {
      if (!following.current) return;
      const bubble = thread.querySelector<HTMLElement>('[data-generation-bubble]');
      const bubbleTopOffset = bubble
        ? bubble.getBoundingClientRect().top - thread.getBoundingClientRect().top
        : null;
      const next = computeFollowScrollTop({
        scrollTop: thread.scrollTop,
        scrollHeight: thread.scrollHeight,
        clientHeight: thread.clientHeight,
        bubbleTopOffset,
      });
      thread.scrollTop = next.scrollTop;
      if (next.clampedAtReplyTop) {
        following.current = false;
      }
    };
    const observer = new ResizeObserver(pin);
    observer.observe(thread);
    observer.observe(thread.firstElementChild!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    setMessages([]);
    setOptimisticMessage(null);
    sendingLockRef.current = false;
    setSendingHandshake(false);
    setStreaming(null);
    clearNewReplyCue();
    following.current = true;
    setTargets([]);
    setTargetId(store.getSavedTarget());
    setHasMore(false);
    setSendError('');
    setDraft(store.getDraft());
    return () => { flushDraft(); clearNewReplyCue(); };
  }, [store, flushDraft, clearNewReplyCue]);

  useEffect(() => {
    const onVisibility = () => { if (document.visibilityState !== 'visible') flushDraft(); };
    window.addEventListener('pagehide', flushDraft);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      flushDraft();
      window.removeEventListener('pagehide', flushDraft);
      document.removeEventListener('visibilitychange', onVisibility);
      mountedStoreRef.current = null;
    };
  }, [flushDraft]);

  useEffect(() => {
    if (!client.sharedDraft) return;
    const controller = connectDraft(workspaceId + ':' + thread, 'kallamo.shared:' + store.draftKey,
      store.getDraft(), client.sharedDraft, value => {
        flushDraft();
        store.drafts.set(store.draftKey, value);
        setDraft(value);
      }, setSync);
    shared.current = controller;
    return () => { shared.current = null; controller.close(); };
  }, [store, client, workspaceId, thread, flushDraft]);

  const updateDraft = useCallback((value: string) => {
    shared.current?.edit(value);
    setDraft(value);
    if (pendingDraftRef.current) clearTimeout(pendingDraftRef.current.timer);
    const timer = setTimeout(() => {
      pendingDraftRef.current = null;
      store.drafts.set(store.draftKey, value);
    }, 250);
    pendingDraftRef.current = { store, value, timer };
  }, [store]);

  const selectTarget = useCallback((id: string) => {
    setTargetId(id);
    store.setTarget(id);
  }, [store]);

  const readingAnchor = useRef<
    | { kind: 'element'; element: HTMLElement; top: number }
    | { kind: 'message-content'; messageId: string; top: number }
    | null
  >(null);
  useLayoutEffect(() => {
    const anchor = readingAnchor.current;
    readingAnchor.current = null;
    const container = threadRef.current;
    if (!anchor || !container || following.current) return;
    const containerTop = container.getBoundingClientRect().top;
    if (anchor.kind === 'message-content') {
      const target = container.querySelector<HTMLElement>(`[data-message-id="${CSS.escape(anchor.messageId)}"] .message-content`)
        || container.querySelector<HTMLElement>(`[data-message-id="${CSS.escape(anchor.messageId)}"]`);
      if (target) container.scrollTop += target.getBoundingClientRect().top - containerTop - anchor.top;
      return;
    }
    if (anchor.element.isConnected) {
      container.scrollTop += anchor.element.getBoundingClientRect().top - containerTop - anchor.top;
    }
  }, [messages, streaming]);

  function publishStore(options: { completedReplyId?: string | null } = {}) {
    if (mountedStoreRef.current !== store) return;
    const container = threadRef.current;
    if (container) {
      const containerRect = container.getBoundingClientRect();
      const top = containerRect.top;
      const completingStream = !store.streaming && Boolean(container.querySelector('[data-generation-bubble]'));
      const completedId = options.completedReplyId
        || (completingStream ? [...store.messages].reverse().find(message => message.role !== 'user')?.id || null : null);
      if (completingStream && completedId) {
        const bubbleProse = container.querySelector<HTMLElement>('[data-generation-bubble] .message-content')
          || container.querySelector<HTMLElement>('[data-generation-bubble]');
        if (bubbleProse) {
          const proseRect = bubbleProse.getBoundingClientRect();
          const longReply = proseRect.height > container.clientHeight * 0.72;
          if (!following.current || longReply) {
            following.current = false;
            if (proseRect.top < containerRect.bottom && proseRect.bottom > top) {
              readingAnchor.current = { kind: 'message-content', messageId: completedId, top: proseRect.top - top };
            }
            if (proseRect.bottom > containerRect.bottom + 24) flashNewReplyCue();
          }
        } else if (!following.current) {
          flashNewReplyCue();
        }
      }
      if (!following.current && !readingAnchor.current) {
        const remaining = new Set(store.messages.map(message => message.id));
        for (const element of container.querySelectorAll<HTMLElement>('[data-message-id]')) {
          const bounds = element.getBoundingClientRect();
          if (bounds.bottom > top && remaining.has(element.dataset.messageId)) {
            readingAnchor.current = { kind: 'element', element, top: bounds.top - top };
            break;
          }
        }
      }
    }
    setMessages(store.messages);
    setStreaming(store.streaming);
    setHasMore(store.hasMore);
    if (!sendingLockRef.current && pendingDraftRef.current?.store !== store) setDraft(store.getDraft());
  }

  useEffect(() => {
    let active = true;
    let frame: number | undefined;
    const reads = new Map<string, AbortController>();
    const versions = { history: 0, targets: 0, status: 0 };
    async function read(part: keyof typeof versions) {
      reads.get(part)?.abort();
      const controller = new AbortController();
      reads.set(part, controller);
      const version = ++versions[part];
      const current = () => active && versions[part] === version;
      const report = { history: setHistoryError, targets: setTargetError, status: setStatusError }[part];
      try {
        if (part === 'targets') {
          const list = await client.getTargets(workspaceId, controller.signal);
          if (!current()) return;
          const nextTargets = Array.isArray(list) ? list : [];
          setTargets(nextTargets);
          setTargetId(current => store.resolveTarget(nextTargets, current));
        } else {
          if (part === 'history') await store.load(controller.signal);
          else await store.restoreActiveRun(controller.signal);
          if (!current()) return;
          if (part === 'status') setStatusReady(true);
          publishStore();
        }
        report(false);
      } catch (error) {
        if (!current()) return;
        report(true);
        if (part === 'status') setStatusReady(false);
        throw error;
      } finally {
        if (current() && part === 'history') setLoading(false);
      }
    }
    retryRead.current = part => { read(part).catch(() => {}); };
    async function refresh() {
      await Promise.all([read('history'), read('status'), read('targets')]);
    }
    setLoading(true);
    setStatusReady(false);
    refresh().catch(() => {});
    eventHandlers.current = {
      onResync: refresh,
      onEvent: event => {
        if (!eventMatchesChat(event, workspaceId, thread)) return;
        if (event.type === 'messages.changed') {
          store.handleMessageChange(event).then(() => {
            if (mountedStoreRef.current === store) publishStore();
          }).catch(() => {});
          return;
        }
        if (event.type === 'generation.started' && event.runId) {
          store.streaming = { runId: event.runId, state: 'generating' };
          setStreaming(store.streaming);
          if (event.data?.source === 'desktop') store.load().then(publishStore).catch(() => {});
          return;
        }
        const activeRunId = store.streaming?.runId || store.pendingRunId;
        if (event.runId && activeRunId && event.runId !== activeRunId) return;
        if (event.type === 'generation.token' || event.type === 'generation.progress') {
          if (!event.runId || !activeRunId) return;
          store.appendToken(event.runId, event.data);
          if (frame === undefined) frame = requestAnimationFrame(() => {
            frame = undefined;
            if (active) setStreaming(store.streaming);
          });
        }
        if (event.type === 'generation.completed') {
          if (event.runId && (store.pendingRunId === event.runId || store.streaming?.runId === event.runId || !store.pendingRunId)) {
            const completedReplyId = (event.data?.message as any)?.id || (event.data?.messageId as string | undefined) || null;
            store.completeRun(event.runId, completedReplyId).then(() => {
              if (mountedStoreRef.current !== store) return;
              publishStore({ completedReplyId });
              setSendError('');
            }).catch(error => { if (mountedStoreRef.current === store) setSendError(error.message || 'The reply was saved, but history could not be refreshed.'); });
          }
        }
        if (event.type === 'generation.failed' || event.type === 'generation.cancelled') {
          if (event.type === 'generation.failed' && event.runId) store.failRun(event.runId, event.data);
          if (event.type === 'generation.cancelled') {
            store.streaming = null;
            store.pendingRunId = null;
            store.pendingSend = null;
            setStreaming(null);
          }
          store.load().catch(() => {}).finally(publishStore);
          if (event.type === 'generation.failed') {
            setSendError(event.runId ? '' : String(event.data?.message || event.data?.errorMessage || 'Generation failed.'));
          }
        }
        if (event.type === 'run.error') {
          if (event.runId) store.failRun(event.runId, event.data);
          setStreaming(store.streaming);
          setSendError(event.runId ? '' : String(event.data?.message || event.data?.errorMessage || 'Generation needs attention.'));
        }
        if (event.type === 'run.overflow' && event.runId) {
          store.streaming = { ...(store.streaming || {}), runId: event.runId, state: 'overflow', error: event.data };
          setStreaming(store.streaming);
          setSendError('Context overflow — continue in desktop Kallamo to review the paused run. Your draft and run are preserved.');
        }
      },
    };
    return () => {
      active = false;
      for (const request of reads.values()) request.abort();
      if (frame !== undefined) cancelAnimationFrame(frame);
      eventHandlers.current = null;
    };
  }, [client, store, workspaceId, thread, eventHandlers]);

  async function send() {
    if (sendingLockRef.current) return;
    flushDraft();
    setSendError('');
    if (offline) {
      setSendError('Draft preserved — reconnect to send.');
      return;
    }
    if (!draft.trim()) return;
    if (!targetId) {
      setSendError('Configure an AI profile or workflow in desktop Kallamo before sending.');
      return;
    }
    const text = draft;
    const target = targetId;
    const preSendIds = new Set(messagesRef.current.map(message => message.id));
    if (pendingDraftRef.current) {
      clearTimeout(pendingDraftRef.current.timer);
      pendingDraftRef.current = null;
    }
    // Optimistically post the message and clear the composer on frame 0 so tapping Send feels immediate.
    sendingLockRef.current = true;
    setSendingHandshake(true);
    setDraft('');
    clearNewReplyCue();
    following.current = true;
    setOptimisticMessage({
      id: `optimistic:${Date.now()}`,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
      optimistic: true,
      preSendIds,
    });
    const controller = shared.current;
    const result = await store.send(text, target);
    if (!result.error) controller?.sent(text);
    sendingLockRef.current = false;
    if (mountedStoreRef.current !== store) return;
    setSendingHandshake(false);
    if (result.error) {
      // Handshake failed or timed out: back out the optimistic post and restore the text to the composer.
      setOptimisticMessage(null);
      setDraft(current => {
        const restored = restoreUnsentDraft(current, text);
        store.drafts.set(store.draftKey, restored);
        return restored;
      });
      setSendError(result.error.code === 'bridge_unavailable'
        ? 'Message wasn’t delivered — restored to the message box so you can try again.'
        : result.error.message || 'Could not send the message — restored to the message box so you can edit or try again.');
      return;
    }
    if (store.streaming) setStreaming(store.streaming);
    try {
      await store.load();
      if (mountedStoreRef.current !== store) return;
      setOptimisticMessage(null);
      publishStore();
    } catch (error: any) {
      if (mountedStoreRef.current !== store) return;
      setSendError(error.message || 'The message was accepted, but history could not be refreshed.');
    }
  }

  async function cancel() {
    if (!streaming?.runId) return;
    try {
      await store.cancel(streaming.runId);
      if (mountedStoreRef.current !== store) return;
      setStreaming(null);
      setDraft(store.getDraft());
    } catch (error: any) { if (mountedStoreRef.current === store) setSendError(error.message || 'Could not cancel generation.'); }
  }

  const regenerateMessage = useCallback(async (message: any) => {
    const currentMessages = messagesRef.current;
    const currentTargetId = targetIdRef.current;
    const latestMessage = currentMessages.at(-1);
    if (!latestMessage || latestMessage.role === 'user' || message.id !== latestMessage.id) {
      setSendError('Regenerate is available only for the latest reply.');
      return;
    }
    if (!currentTargetId) {
      setSendError('Configure an AI profile or workflow in desktop Kallamo before regenerating.');
      return;
    }
    setSendError('');
    const messageIndex = currentMessages.findIndex(item => item.id === message.id);
    const lastUserMessage = [...currentMessages.slice(0, Math.max(0, messageIndex))].reverse().find(item => item.role === 'user');
    const result = await store.send(lastUserMessage?.content || message.content || '', currentTargetId, { regenerateMessageId: message.id, preserveDraft: true });
    if (mountedStoreRef.current !== store) return;
    if (result.error) setSendError(result.error.message || 'Could not regenerate the message. Your draft is preserved.');
    else {
      await store.load().then(publishStore).catch(() => {});
    }
  }, [store]);

  const retryFailedRun = useCallback(async () => {
    if (offline) {
      setSendError('Reconnect to retry generation.');
      return;
    }
    if (!targetId) {
      setSendError('Configure an AI profile or workflow in desktop Kallamo before retrying.');
      return;
    }
    const latestMessage = messages.at(-1);
    if (!latestMessage) {
      setSendError('No message available to retry.');
      return;
    }
    setSendError('');
    following.current = true;
    const isAi = latestMessage.role !== 'user';
    const lastUserMessage = isAi
      ? [...messages.slice(0, -1)].reverse().find(item => item.role === 'user')
      : latestMessage;
    const content = lastUserMessage?.content || latestMessage.content || '';
    const idempotencyKey = globalThis.crypto?.randomUUID?.() || `retry-${Date.now()}-${Math.random()}`;
    const options = isAi
      ? { regenerateMessageId: latestMessage.id, preserveDraft: true, idempotencyKey }
      : { historyEdit: { messageId: latestMessage.id, content }, preserveDraft: true, idempotencyKey };
    const result = await store.send(content, targetId, options);
    if (mountedStoreRef.current !== store) return;
    if (result.error) {
      setSendError(result.error.message || 'Could not retry generation.');
      return;
    }
    try {
      await store.load();
      publishStore();
    } catch (error: any) {
      if (mountedStoreRef.current !== store) return;
      setSendError(error.message || 'Retry started, but history could not be refreshed.');
    }
  }, [offline, targetId, messages, store]);

  const [uncertain, setUncertain] = useState(false);
  const actionLock = useRef(false);
  const [savingAction, setSavingAction] = useState(false);
  const [actionError, setActionError] = useState('');
  const [previewAttempt, setPreviewAttempt] = useState(0);
  const beginAction = useCallback((type: 'move' | 'delete' | 'revert', message: any, mode?: string) => {
    const currentMessages = messagesRef.current;
    const index = currentMessages.findIndex(item => item.id === message.id);
    if (index < 0) return;
    setActionError('');
    setMovePlan(null);
    setUncertain(false);
    setMessageAction({
      profileId: targetIdRef.current,
      type, message, mode, revision: store.messageRevision,
      suffix: currentMessages.slice(index + 1).map(item => item.id),
      key: store.commandBody().idempotencyKey,
    });
  }, [store]);

  const requestMove = useCallback((message: any, mode: 'after' | 'only' | 'choose') => {
    const currentMessages = messagesRef.current;
    const index = currentMessages.findIndex(item => item.id === message.id);
    const ids = mode === 'after'
      ? currentMessages.slice(Math.max(0, index)).map(item => item.id)
      : [message.id];
    setMoveSelection(ids);
    setMovePlan(null);
    beginAction('move', message, mode);
  }, [beginAction]);

  const requestRevert = useCallback((message: any) => beginAction('revert', message), [beginAction]);
  const requestDelete = useCallback((message: any) => beginAction('delete', message), [beginAction]);

  useEffect(() => {
    if (messageAction?.type !== 'move' || !moveSelection.length) return;
    let active = true;
    setActionError('');
    store.planMove({ messageIds: moveSelection, toThread: moveTo }).then(plan => {
      if (!active) return;
      if (plan?.error || plan?.toThread !== moveTo || (plan.fromThread && plan.fromThread !== thread)
        || !Array.isArray(plan.messageIds) || !moveSelection.every(id => plan.messageIds.includes(id))) {
        setActionError(plan?.error?.message || 'Move preview unavailable. Check the selection and retry.');
      } else setMovePlan({ ...plan, selection: moveSelection });
    }).catch(() => {});
    return () => { active = false; };
  }, [messageAction, moveSelection, moveTo, store, thread, previewAttempt]);

  const closeMessageAction = () => {
    if (actionLock.current) return;
    setMessageAction(null);
    setMovePlan(null);
    setDeleteAttachedFiles(false);
    setRebuildMixed(false);
  };

  useOverlayBack(Boolean(messageAction), closeMessageAction);
  const staleAction = messageAction && (!messages.some(item => item.id === messageAction.message.id) || messageAction.revision !== store.messageRevision ||
    (messageAction.type === 'revert' && JSON.stringify(messageAction.suffix) !==
      JSON.stringify(messages.slice(messages.findIndex(item => item.id === messageAction.message.id) + 1).map(item => item.id))));
  const previewReady = moveSelection.length > 0 && movePlan?.selection === moveSelection;
  const confirmMessageAction = async () => {
    if (!messageAction || staleAction || actionLock.current || (messageAction.type === 'move' && !previewReady)) return;
    actionLock.current = true;
    setSavingAction(true);
    setActionError('');
    const guard = { expectedRevision: messageAction.revision, idempotencyKey: messageAction.key };
    let result: any;
    if (messageAction.type === 'delete') {
      result = await store.deleteMessage(messageAction.message.id, { ...guard, deleteAttachedFilesFromMemory: deleteAttachedFiles });
    } else if (messageAction.type === 'revert') {
      result = await store.revertMessage(messageAction.message.id, { ...guard, expectedAffectedIds: messageAction.suffix });
    } else if (messageAction.type === 'move') {
      result = await store.moveMessages({
        ...guard, expectedAffectedIds: movePlan.messageIds, messageIds: moveSelection, toThread: moveTo, rebuildMixed,
        ...(messageAction.profileId ? { profileId: messageAction.profileId } : {}),
      });
    }
    actionLock.current = false;
    setSavingAction(false);
    if (mountedStoreRef.current !== store) return;
    if (result?.error) {
      if (result.error.code === 'bridge_unavailable') setUncertain(true);
      if (result.error.code === 'message_conflict') publishStore();
      setActionError(result.error.message || result.error.code || 'The message action could not be completed.');
      return;
    }
    closeMessageAction();
    if (result.refreshFailed) setSendError('Saved. Reload the conversation to see the changes.');
    publishStore();
  };

  const toggleExcluded = useCallback(async (message: any) => {
    const result = await store.setExcluded([message.id], !message.excluded);
    if (result?.error) setSendError(result.error.message || 'Could not update context visibility.');
    else publishStore();
  }, [store]);

  const switchAlternative = useCallback(async (message: any, activeIndex: number) => {
    const result = await store.switchAlternative(message.id, activeIndex);
    if (result?.error) setSendError(result.error.message || 'Could not switch replies.');
    else publishStore();
  }, [store]);

  const saveEdit = useCallback(async (message: any, content: string) => {
    const result = await store.editMessage(message.id, content);
    if (result?.error) throw result.error;
    publishStore();
  }, [store]);

  const archiveMessage = useCallback(async (message: any) => {
    const currentTargetId = targetIdRef.current;
    const result = await store.archiveMessage(message, currentTargetId ? { profileId: currentTargetId } : {});
    if (result?.error) setSendError(result.error.message || 'Could not archive this message.');
    else publishStore();
  }, [store]);

  const jumpToBottom = useCallback(() => {
    const el = threadRef.current;
    following.current = true;
    clearNewReplyCue();
    el?.scrollTo({ top: el.scrollHeight, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }, [clearNewReplyCue]);

  const displayMessages = useMemo(() => mergeOptimisticMessage(messages, optimisticMessage), [messages, optimisticMessage]);
  const effectiveStreaming = streaming || (sendingHandshake ? { runId: null, state: 'generating', progress: { status: 'Sending…' }, optimistic: true } : null);

  // Desktop in-chat Find (Ctrl/Cmd+F)
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findIndex, setFindIndex] = useState(0);
  const findInputRef = useRef<HTMLInputElement>(null);

  // Desktop drag-and-drop file upload onto conversation
  const [draggingFile, setDraggingFile] = useState(false);
  const dragDepthRef = useRef(0);
  const [uploadNotice, setUploadNotice] = useState('');

  const findMatches = useMemo(() => {
    const q = findQuery.trim().toLowerCase();
    if (!q) return [] as string[];
    return displayMessages
      .filter((m: any) => String(m?.content || '').toLowerCase().includes(q))
      .map((m: any) => String(m.id));
  }, [displayMessages, findQuery]);

  useEffect(() => {
    setFindIndex(0);
  }, [findQuery, workspaceId, thread]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'f') return;
      if (document.documentElement.dataset.uiMode !== 'desktop') return;
      if ((event.target as Element | null)?.closest?.('[role="dialog"], [role="menu"]')) return;
      event.preventDefault();
      setFindOpen(true);
      requestAnimationFrame(() => findInputRef.current?.select());
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!findOpen || !findMatches.length) return;
    const matchId = findMatches[Math.min(findIndex, findMatches.length - 1)];
    const node = threadRef.current?.querySelector<HTMLElement>(`[data-message-id="${CSS.escape(matchId)}"]`);
    node?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [findOpen, findMatches, findIndex]);

  const stepFind = (delta: number) => {
    if (!findMatches.length) return;
    setFindIndex(i => (i + delta + findMatches.length) % findMatches.length);
  };

  async function handleDroppedFiles(fileList: FileList) {
    if (!client?.uploadFile || !fileList.length) return;
    const files = Array.from(fileList);
    let uploaded = 0;
    for (const file of files) {
      try {
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        let binary = '';
        for (let i = 0; i < bytes.length; i += 0x8000) {
          binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        }
        await client.uploadFile(workspaceId, { name: file.name, contentBase64: btoa(binary), mimeType: file.type || undefined });
        uploaded += 1;
      } catch {
        setSendError(`Could not upload ${file.name}.`);
      }
    }
    if (uploaded > 0) {
      setUploadNotice(uploaded === 1 ? `Uploaded ${files[0].name} to workspace files.` : `Uploaded ${uploaded} files to workspace files.`);
      setTimeout(() => setUploadNotice(''), 4000);
    }
  }

  return <section aria-label="Conversation" className="conversation relative flex min-h-0 flex-1 flex-col text-text-primary"
    onDragEnter={event => {
      if (document.documentElement.dataset.uiMode !== 'desktop' || !event.dataTransfer.types.includes('Files')) return;
      event.preventDefault();
      dragDepthRef.current += 1;
      setDraggingFile(true);
    }}
    onDragOver={event => {
      if (document.documentElement.dataset.uiMode !== 'desktop' || !event.dataTransfer.types.includes('Files')) return;
      event.preventDefault();
    }}
    onDragLeave={event => {
      if (document.documentElement.dataset.uiMode !== 'desktop' || !event.dataTransfer.types.includes('Files')) return;
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) setDraggingFile(false);
    }}
    onDrop={event => {
      if (document.documentElement.dataset.uiMode !== 'desktop' || !event.dataTransfer.files?.length) return;
      event.preventDefault();
      dragDepthRef.current = 0;
      setDraggingFile(false);
      void handleDroppedFiles(event.dataTransfer.files);
    }}
    style={{ '--user-opacity': `${userBubbleOpacity}%`, '--ai-opacity': `${aiBubbleOpacity}%` } as React.CSSProperties}>
    {draggingFile && (
      <div className="pointer-events-none absolute inset-4 z-40 flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-accent/50 bg-scrim/75 backdrop-blur-xs">
        <Paperclip size={36} className="text-accent" aria-hidden="true" />
        <span className="text-sm font-bold text-text-primary">Drop files here to upload to this workspace</span>
      </div>
    )}
    {findOpen && (
      <div role="search" aria-label="Find in conversation" className="absolute top-3 right-6 z-30 flex items-center gap-1.5 rounded-xl border border-border-default bg-surface-panel/95 px-2.5 py-1.5 shadow-overlay backdrop-blur-md">
        <Search size={14} className="shrink-0 text-text-muted" aria-hidden="true" />
        <input
          ref={findInputRef}
          autoFocus
          type="search"
          aria-label="Find in conversation"
          placeholder="Find in chat…"
          value={findQuery}
          onChange={e => setFindQuery(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Escape') { e.preventDefault(); setFindOpen(false); }
            if (e.key === 'Enter') { e.preventDefault(); stepFind(e.shiftKey ? -1 : 1); }
          }}
          className="h-7 w-48 bg-transparent text-xs text-text-primary focus:outline-none"
        />
        <span className="min-w-12 text-center text-[0.6875rem] text-text-muted tabular-nums">
          {findQuery.trim() ? (findMatches.length ? `${(findIndex % findMatches.length) + 1} / ${findMatches.length}` : '0 / 0') : ''}
        </span>
        <button type="button" aria-label="Previous match" disabled={!findMatches.length} onClick={() => stepFind(-1)}
          className="grid size-7 place-items-center rounded text-text-secondary hover:bg-tint/10 disabled:opacity-35"><ChevronUp size={15} /></button>
        <button type="button" aria-label="Next match" disabled={!findMatches.length} onClick={() => stepFind(1)}
          className="grid size-7 place-items-center rounded text-text-secondary hover:bg-tint/10 disabled:opacity-35"><ChevronDown size={15} /></button>
        <button type="button" aria-label="Close find" onClick={() => setFindOpen(false)}
          className="grid size-7 place-items-center rounded text-text-muted hover:bg-tint/10 hover:text-text-primary"><X size={15} /></button>
      </div>
    )}
    <div ref={threadRef} onScroll={event => {
      const el = event.currentTarget;
      const distanceFromBottom = el.scrollHeight - el.clientHeight - el.scrollTop;
      const atBottom = distanceFromBottom < 36;
      following.current = atBottom;
      if (atBottom) clearNewReplyCue();
    }} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <div inert={previewing} className="chat-column mx-auto flex w-full max-w-3xl flex-col gap-3 px-3 pt-4 pb-1 sm:px-5">
      {loading && <p role="status" className="text-sm text-text-muted">Loading conversation…</p>}
      {hasMore && <button type="button" onClick={() => { following.current = false; store.loadOlder().then(() => publishStore()).catch(error => setSendError(error.message)); }} className="min-h-11 self-center text-xs text-accent">Show earlier messages</button>}
      {!loading && !historyError && !displayMessages.length && <div className="rounded-card border border-border-subtle bg-surface-panel p-6 text-center text-sm text-text-muted">No messages yet. Write the first turn to start this conversation.</div>}
      <MessageList key={JSON.stringify([workspaceId, thread])} messages={displayMessages} onRegenerate={regenerateMessage}
        onToggleExcluded={toggleExcluded} onMove={requestMove}
        onRevert={requestRevert}
        onDelete={requestDelete}
        onSwitchAlternative={switchAlternative} onSaveEdit={saveEdit} moveTo={moveTo}
        client={client} workspaceId={workspaceId} onArchive={archiveMessage} />
      <GenerationBubble streaming={effectiveStreaming} onRetry={retryFailedRun} canRetry={!offline && Boolean(targetId) && messages.length > 0} />
      </div>
    </div>
    <div className="composer-dock relative mx-auto w-full max-w-3xl shrink-0 px-2.5 pt-1.5 sm:px-5">
      {newReplyCue > 0 && <div key={newReplyCue}
        style={{ '--cue-in': `${cueFadeInMs}ms`, '--cue-hold': `${cueHoldMs}ms`, '--cue-out': `${cueFadeOutMs}ms` } as React.CSSProperties}
        className="new-reply-cue pointer-events-none absolute inset-x-0 bottom-full flex justify-center">
        <button type="button" onClick={jumpToBottom} aria-label="Scroll to new reply"
          className="pointer-events-auto inline-flex min-h-12 flex-col items-center justify-center gap-0.5 px-5 py-1 font-medium text-accent">
          <span className="leading-none">New reply</span>
          <ChevronDown size="1.35em" strokeWidth={2} aria-hidden="true" />
        </button>
      </div>}
      <div className="composer-notices overflow-y-auto">
      {historyError && <button className="chat-action" onClick={() => retryRead.current('history')}>Retry history</button>}
      {targetError && <button className="chat-action" onClick={() => retryRead.current('targets')}>Retry reply targets</button>}
      {statusError && <button className="chat-action" onClick={() => retryRead.current('status')}>Retry generation status</button>}
      {sendError && <p role="alert" className="mb-2 rounded-control bg-status-warning/10 p-2 text-sm text-text-secondary">{sendError}</p>}
      {uploadNotice && <p role="status" className="mb-2 rounded-control bg-status-success/15 p-2 text-xs font-medium text-status-success">{uploadNotice}</p>}
      </div>
      <ChatComposer draftStatus={<DraftCloud local={draft} sync={sync} resolve={local => shared.current?.resolve(local)} />} draft={draft} onChange={updateDraft} onSend={send} onCancel={cancel} isGenerating={isGeneratingStream(streaming)} sending={sendingHandshake} targets={targets} targetId={targetId} onTarget={selectTarget} offline={offline || (!statusReady && !isGeneratingStream(streaming))} />
    </div>
    {messageAction && <Dialog label={messageAction.type === 'delete' ? 'Delete message' : messageAction.type === 'revert' ? 'Revert conversation' : 'Move messages'} onClose={closeMessageAction}>
      <div className="flex flex-col gap-4 p-6 text-text-primary">
        <h2 className="text-lg font-semibold">{messageAction.type === 'delete' ? 'Delete this message?' : messageAction.type === 'revert' ? 'Revert to this message?' : `Move to ${moveTo === 'chat' ? 'Chat' : 'Roleplay'}`}</h2>
        {messageAction.type === 'delete' && <>
          <p className="text-sm text-text-muted">This permanently removes the message. This cannot be undone.</p>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={savingAction || uncertain} checked={deleteAttachedFiles} onChange={event => setDeleteAttachedFiles(event.target.checked)} />Also delete attached files from memory</label>
        </>}
        {messageAction.type === 'revert' && <p className="text-sm text-text-muted">
          {messageAction.suffix.length
            ? `${messageAction.suffix.length} ${messageAction.suffix.length === 1 ? 'message' : 'messages'} after this one in the selected conversation will be permanently deleted.`
            : 'There are no messages after this one to delete.'}
        </p>}
        {messageAction.type === 'move' && <>
          {messageAction.mode === 'choose' && <div className="flex max-h-56 flex-col gap-2 overflow-y-auto rounded-control border border-border-subtle p-3">
            {messages.map(message => {
              const preview = (message.role === 'user' ? message.content : parseMessageContent(message.content || '').response) || '';
              const speaker = message.role === 'user' ? 'You' : message.aiName || 'Kallamo';
              return <label key={message.id} className="flex items-start gap-2 text-sm"><input type="checkbox" disabled={savingAction || uncertain} checked={moveSelection.includes(message.id)} onChange={event => setMoveSelection(current => event.target.checked ? [...current, message.id] : current.filter(id => id !== message.id))} /><span className="min-w-0"><strong className="font-semibold text-text-primary">{speaker}:</strong> {preview.slice(0, 100) || message.id}</span></label>;
            })}
          </div>}
          <p className="text-sm text-text-muted">{previewReady ? `${movePlan.messageIds.length} ${movePlan.messageIds.length === 1 ? 'message' : 'messages'} will move.${movePlan.takesBack ? ` ${movePlan.takesBack} narrative ${movePlan.takesBack === 1 ? 'turn' : 'turns'} will be taken back.` : ''}` : actionError ? '' : !moveSelection.length ? 'Select messages to move.' : 'Preparing the move preview…'}</p>
          {previewReady && movePlan.messageIds.length > moveSelection.length && <p className="text-sm text-text-muted">Includes {movePlan.messageIds.length - moveSelection.length} additional message(s) to keep story turns together.</p>}
          {previewReady && !!movePlan?.mixedSummaries?.length && <>
            <p className="text-sm text-text-muted">{movePlan.mixedSummaries.length} mixed summary(s) will be rebuilt when requested.</p>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={savingAction || uncertain} checked={rebuildMixed} onChange={event => setRebuildMixed(event.target.checked)} />Rebuild mixed summaries after moving</label>
          </>}
        </>}
        {staleAction ? <p role="alert">The conversation changed. Cancel and review the action again.</p>
          : actionError && <p role="alert">{actionError}</p>}
        {messageAction.type === 'move' && actionError && !previewReady && !staleAction &&
          <button className="min-h-11 text-accent" onClick={() => setPreviewAttempt(n => n + 1)}>Retry preview</button>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={closeMessageAction} className="min-h-10 rounded-control border border-border-default bg-surface-panel/70 px-4 text-xs font-semibold text-text-secondary hover:bg-surface-hover hover:text-text-primary">Cancel</button>
          <button type="button" onClick={confirmMessageAction} disabled={savingAction || staleAction || (messageAction.type === 'move' && !previewReady) || (messageAction.type === 'revert' && !messageAction.suffix.length)} className={`min-h-10 rounded-control px-4 text-xs font-semibold disabled:opacity-40 ${messageAction.type === 'move' ? 'bg-accent text-on-accent' : 'bg-danger-solid text-on-danger'}`}>{messageAction.type === 'delete' ? 'Delete message' : messageAction.type === 'revert' ? 'Revert here' : 'Move messages'}</button>
        </div>
      </div>
    </Dialog>}
  </section>;
}
