export type CompanionEvent = {
  id: string;
  epoch: string;
  type: string;
  workspaceId: string;
  runId?: string;
  revision: number;
  timestamp: string;
  data: Record<string, unknown>;
};

export function parseEventStreamChunk(chunk: string): CompanionEvent[] {
  const events: CompanionEvent[] = [];
  for (const block of chunk.split(/\r?\n\r?\n/)) {
    if (!block.trim()) continue;
    let id = '';
    let type = '';
    const data: string[] = [];
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith('id:')) id = line.slice(3).trim();
      else if (line.startsWith('event:')) type = line.slice(6).trim();
      else if (line.startsWith('data:')) data.push(line.slice(5).trim());
    }
    if (!data.length) continue;
    const payload = JSON.parse(data.join('\n'));
    events.push({ ...payload, id: id || payload.id, type: type || payload.type });
  }
  return events;
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export function createEventClient({ baseUrl, token, onEvent, onStatus }: {
  baseUrl: string;
  token: string;
  onEvent: (event: CompanionEvent) => void;
  onStatus: (status: 'connected' | 'reconnecting' | 'offline') => void;
}) {
  let stopped = false;
  let lastEventId = '';
  let controller: AbortController | null = null;

  async function connect() {
    while (!stopped) {
      controller = new AbortController();
      try {
        const response = await fetch(`${baseUrl.replace(/\/$/, '')}/api/v1/events`, {
          headers: {
            Authorization: `Bearer ${token}`,
            ...(lastEventId ? { 'Last-Event-ID': lastEventId } : {}),
          },
          signal: controller.signal,
        });
        if (!response.ok || !response.body) throw new Error(`SSE connection failed: ${response.status}`);
        onStatus('connected');
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        while (!stopped) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split(/\r?\n\r?\n/);
          buffer = parts.pop() || '';
          for (const part of parts) {
            for (const event of parseEventStreamChunk(`${part}\n\n`)) {
              lastEventId = event.id;
              onEvent(event);
            }
          }
        }
      } catch (error) {
        if (!stopped) onStatus('offline');
      }
      if (!stopped) {
        onStatus('reconnecting');
        await wait(1000);
      }
    }
  }

  return {
    connect,
    close() {
      stopped = true;
      controller?.abort();
    },
  };
}
