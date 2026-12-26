import type { createCompanionClient } from './api-client';

type CompanionClient = ReturnType<typeof createCompanionClient>;
export type CompanionSession = {
  workspaceId: string | null;
  area: string;
  thread: string;
  revision: number;
  source?: string;
};

export class CompanionSessionStore {
  client: CompanionClient;
  private current: CompanionSession | null = null;
  private listeners = new Set<() => void>();
  private activation = 0;

  get session() { return this.current; }
  set session(value: CompanionSession | null) {
    this.current = value;
    this.listeners.forEach(listener => listener());
  }
  getSnapshot = () => this.current;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };
  workspaces: any[] = [];
  error: any = null;

  constructor(client: CompanionClient) {
    this.client = client;
  }

  async listAllWorkspaces(onPage?: (items: any[]) => void, signal?: AbortSignal) {
    const items: any[] = [];
    let cursor: string | null = null;
    const seen = new Set<string>();
    while (true) {
      if (cursor && seen.has(cursor)) throw new Error('Companion returned a repeated workspace cursor.');
      if (cursor) seen.add(cursor);
      const query: { cursor?: string } = cursor ? { cursor } : {};
      const result = signal ? await this.client.listWorkspaces(query, signal) : await this.client.listWorkspaces(query);
      items.push(...(result?.items || result || []));
      onPage?.(items.slice());
      cursor = result?.nextCursor || null;
      if (!result?.hasMore || !cursor) break;
    }
    return items;
  }

  async refreshSession() {
    const session = await this.client.getSession();
    // An SSE event may have arrived while the snapshot request was in flight.
    if (session && Number.isFinite(session.revision) && (!this.session || session.revision >= this.session.revision)) {
      this.session = session;
    } else if (!this.session) {
      this.session = null;
    }
    return { session: this.session };
  }

  async connect() {
    const [, workspaces] = await Promise.all([this.refreshSession(), this.listAllWorkspaces()]);
    this.workspaces = workspaces;
    this.error = null;
    return { session: this.session, workspaces: this.workspaces };
  }

  applySession(session: CompanionSession | null) {
    if (!session || !Number.isFinite(session.revision)) return false;
    if ((this.session?.revision || 0) >= session.revision) return false;
    this.session = session;
    this.error = null;
    return true;
  }

  async activateWorkspace(workspaceId: string, area = 'chat', thread = area === 'roleplay' ? 'roleplay' : 'chat') {
    const attempt = ++this.activation;
    try {
      const session = await this.client.activateSession({
        workspaceId,
        area,
        thread,
        ...(this.session?.revision !== undefined ? { expectedRevision: this.session.revision } : {}),
      });
      if (attempt !== this.activation || (this.session && session?.revision < this.session.revision)) {
        return { error: { code: 'session_conflict', current: this.session } };
      }
      if (session?.error) return { error: session.error };
      if (!session) return { error: { code: 'invalid_response', message: 'Kallamo returned an empty session.' } };
      this.session = session;
      this.error = null;
      return session;
    } catch (cause) {
      if (attempt === this.activation) this.error = cause;
      return { error: cause };
    }
  }

  handleSessionEvent(event: any) {
    if (event?.type !== 'session.changed') return false;
    return this.applySession(event.data || event);
  }
}

export function createSessionStore(client: CompanionClient) {
  return new CompanionSessionStore(client);
}
