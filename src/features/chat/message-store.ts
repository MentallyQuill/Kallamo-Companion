import { createDraftStore } from '../../lib/drafts';

export class ChatMessageStore {
  client: any;
  drafts: ReturnType<typeof createDraftStore>;
  workspaceId: string;
  thread: string;
  messages: any[] = [];
  streaming: any = null;
  hasMore = false;
  nextCursor: any = null;
  targetId: string | null = null;

  constructor({ client, drafts = createDraftStore(), workspaceId, thread = 'roleplay' }: {
    client: any;
    drafts?: ReturnType<typeof createDraftStore>;
    workspaceId: string;
    thread?: string;
  }) {
    this.client = client;
    this.drafts = drafts;
    this.workspaceId = workspaceId;
    this.thread = thread;
  }

  get draftKey() { return `${this.workspaceId}:${this.thread}`; }
  getDraft() { return this.drafts.get(this.draftKey); }

  async load() {
    const page = await this.client.listMessages(this.workspaceId, { thread: this.thread });
    this.messages = page.items || [];
    this.nextCursor = page.nextCursor || null;
    this.hasMore = Boolean(page.hasMore);
    return page;
  }

  async loadOlder() {
    if (!this.hasMore || !this.nextCursor) return;
    const page = await this.client.listMessages(this.workspaceId, { thread: this.thread, before: this.nextCursor });
    this.messages = [...(page.items || []), ...this.messages];
    this.nextCursor = page.nextCursor || null;
    this.hasMore = Boolean(page.hasMore);
  }

  async send(content: string, targetId: string, options: Record<string, unknown> = {}) {
    this.drafts.set(this.draftKey, content);
    try {
      const result = await this.client.sendMessage(this.workspaceId, {
        thread: this.thread, content, targetId, ...options,
      });
      this.drafts.clear(this.draftKey);
      if (result.runId && this.client.getRun) {
        const run = await this.client.getRun(result.runId);
        this.streaming = run.snapshot || null;
      }
      return result;
    } catch (error) {
      return { error };
    }
  }

  async restoreRun(runId: string) {
    const run = await this.client.getRun(runId);
    this.streaming = run.snapshot || null;
    return this.streaming;
  }

  async restoreActiveRun() {
    if (!this.client.getWorkspaceStatus) return null;
    const status = await this.client.getWorkspaceStatus(this.workspaceId);
    return status.runId ? this.restoreRun(status.runId) : null;
  }

  appendToken(runId: string, payload: any) {
    if (!this.streaming) this.streaming = { runId, content: '', reasoning: '', progress: null };
    this.streaming.content = `${this.streaming.content || ''}${payload.contentDelta || ''}`.slice(-64 * 1024);
    this.streaming.reasoning = `${this.streaming.reasoning || ''}${payload.reasoningDelta || ''}`.slice(-16 * 1024);
    if (payload.step || payload.status || payload.profileName) {
      this.streaming.progress = { ...(this.streaming.progress || {}), ...payload };
    }
    return this.streaming;
  }

  async cancel(runId: string) {
    const result = await this.client.cancelRun(runId);
    this.streaming = null;
    return result;
  }

  setTarget(targetId: string) { this.targetId = targetId; }
}
