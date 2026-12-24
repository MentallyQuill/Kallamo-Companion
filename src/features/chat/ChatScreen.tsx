import { useEffect, useMemo, useState } from 'react';
import { createDraftStore } from '../../lib/drafts';
import { createEventClient } from '../../lib/events';
import { ChatMessageStore } from './message-store';
import { MessageList } from './MessageList';
import { GenerationBubble } from './GenerationBubble';
import { ChatComposer } from './ChatComposer';

export function ChatScreen({ client, workspaceId, thread = 'roleplay', onBack }: {
  client: any;
  workspaceId: string;
  thread?: string;
  onBack?: () => void;
}) {
  const store = useMemo(() => new ChatMessageStore({ client, drafts: createDraftStore(), workspaceId, thread }), [client, workspaceId, thread]);
  const [messages, setMessages] = useState<any[]>([]);
  const [streaming, setStreaming] = useState<any>(null);
  const [draft, setDraft] = useState(store.getDraft());
  const [targets, setTargets] = useState<any[]>([]);
  const [targetId, setTargetId] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const [sendError, setSendError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([store.load(), store.restoreActiveRun(), client.getTargets(workspaceId)]).then(([, , targetList]) => {
      if (!active) return;
      setMessages(store.messages);
      setStreaming(store.streaming);
      setHasMore(store.hasMore);
      setTargets(targetList || []);
      setTargetId(targetList?.[0]?.id || '');
    }).catch(() => {});
    const events = createEventClient({
      baseUrl: client.baseUrl, token: client.token, onStatus: () => {},
      onEvent: event => {
        if (event.type === 'generation.token' || event.type === 'generation.progress') {
          if (event.runId) store.appendToken(event.runId, event.data);
          setStreaming(store.streaming);
        }
        if (event.type === 'generation.completed' || event.type === 'generation.failed' || event.type === 'messages.changed') {
          store.load().then(() => {
            setMessages(store.messages);
            setStreaming(null);
            setHasMore(store.hasMore);
          });
        }
      },
    });
    events.connect();
    return () => { active = false; events.close(); };
  }, [client, store, workspaceId]);

  async function send() {
    setSendError('');
    const result = await store.send(draft, targetId);
    if (result.error) {
      setSendError(result.error.code === 'bridge_unavailable' ? 'Draft preserved — reconnect to send.' : 'Could not send the message. Your draft is preserved.');
      return;
    }
    await store.load();
    setDraft('');
    setMessages(store.messages);
    setStreaming(store.streaming);
    setHasMore(store.hasMore);
  }

  return (
    <main className="flex min-h-screen flex-col bg-surface-canvas text-text-primary">
      <header className="flex items-center gap-3 border-b border-border-subtle p-4">
        {onBack && <button type="button" onClick={onBack} className="text-sm text-accent">← Workspaces</button>}
        <h1 className="flex-1 truncate text-lg font-bold">{workspaceId}</h1>
      </header>
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 p-4">
        {hasMore && <button type="button" onClick={() => store.loadOlder().then(() => setMessages(store.messages))} className="self-center text-xs text-accent">Show earlier messages</button>}
        <MessageList messages={messages} />
        <GenerationBubble streaming={streaming} />
      </div>
      <div className="mx-auto w-full max-w-3xl p-4">
        {sendError && <p role="alert" className="mb-2 rounded-control bg-status-warning/10 p-2 text-sm text-text-secondary">{sendError}</p>}
        <ChatComposer draft={draft} onChange={setDraft} onSend={send} onCancel={() => streaming?.runId && store.cancel(streaming.runId).then(() => setStreaming(null))} isGenerating={Boolean(streaming)} targets={targets} targetId={targetId} onTarget={setTargetId} />
      </div>
    </main>
  );
}
