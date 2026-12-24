import type { createCompanionClient } from './api-client';

type CompanionClient = ReturnType<typeof createCompanionClient>;
export type CompanionSession = {
  workspaceId: string;
  area: string;
  thread: string;
  revision: number;
  source?: string;
};

export class CompanionSessionStore {
  client: CompanionClient;
  session: CompanionSession | null = null;
  workspaces: any[] = [];
  error: any = null;
  connections: any[] = [];

  constructor(client: CompanionClient) {
    this.client = client;
  }

  async connect() {
    const [session, workspaces] = await Promise.all([
      this.client.getSession(), this.client.listWorkspaces(),
    ]);
    this.session = session;
    this.workspaces = workspaces.items || workspaces || [];
    this.error = null;
    return { session, workspaces: this.workspaces };
  }

  async activateWorkspace(workspaceId: string) {
    try {
      const session = await this.client.activateSession({
        workspaceId,
        area: this.session?.area || 'chat',
        thread: this.session?.thread || 'chat',
        ...(this.session?.revision !== undefined ? { expectedRevision: this.session.revision } : {}),
      });
      this.session = session;
      this.error = null;
      return session;
    } catch (cause) {
      this.error = cause;
      return { error: cause };
    }
  }

  handleSessionEvent(event: any) {
    const next = event.data || event;
    if (!next?.revision || (this.session?.revision || 0) >= next.revision) return false;
    this.session = next;
    this.error = null;
    return true;
  }
}

export function createSessionStore(client: CompanionClient) {
  return new CompanionSessionStore(client);
}
