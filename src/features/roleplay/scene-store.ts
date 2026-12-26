export class SceneStore {
  client: any;
  workspaceId: string;
  scene: any = null;
  characters: any[] = [];
  locations: any[] = [];
  turns: any[] = [];
  status: any = null;
  error: any = null;
  private loadVersion = 0;
  private controller?: AbortController;
  private turnCursor: string | null = null;
  private changeCursor: string | null = null;
  private recent: any[] | undefined;
  private entitiesUntil = 0;

  timeline() {
    return { turns: this.turns, recent: this.recent, moreAll: !!this.turnCursor,
      moreChanged: this.recent ? !!this.changeCursor : !!this.turnCursor };
  }

  async moreTurns(all: boolean) {
    const filtered = !all && !!this.recent;
    const cursor = filtered ? this.changeCursor : this.turnCursor;
    const version = this.loadVersion;
    if (!cursor) return this.timeline();
    const page = await this.client.listTurns(this.workspaceId, {
      cursor, limit: 50, ...(filtered ? { changesOnly: '1' } : {}),
    }, this.controller?.signal);
    if (version !== this.loadVersion) return null;
    const next = page.hasMore ? page.nextCursor : null;
    if (next === cursor) throw new Error('Repeated turn cursor.');
    const previous = filtered ? this.recent! : this.turns;
    const rows = [...new Map([...previous, ...page.items].map(turn => [turn.key, turn])).values()];
    if (filtered) { this.recent = rows; this.changeCursor = next; }
    else { this.turns = rows; this.turnCursor = next; }
    return this.timeline();
  }

  private async firstTurns(version: number, signal: AbortSignal) {
    if (!this.client.listTurns) return { items: [] };
    const page = await this.client.listTurns(this.workspaceId, { limit: 50 }, signal);
    if (Array.isArray(page)) return { items: page };
    // Legacy bridges lack the recent-changes page. Read only until five changes are visible.
    const items = [...page.items];
    let tail = page;
    const seen = new Set<string>();
    while (version === this.loadVersion && !page.recent && tail.hasMore && tail.nextCursor &&
           items.filter(t => t.changes?.length).length < 5) {
      if (seen.has(tail.nextCursor)) throw new Error('Repeated turn cursor.');
      seen.add(tail.nextCursor);
      tail = await this.client.listTurns(this.workspaceId, { cursor: tail.nextCursor, limit: 50 }, signal);
      items.push(...tail.items);
    }
    return { ...tail, items };
  }
  pendingPatch: { payload: string; key: string } | null = null;

  constructor({ client, workspaceId }: { client: any; workspaceId: string }) {
    this.client = client;
    this.workspaceId = workspaceId;
  }

  cancelLoad() {
    this.entitiesUntil = 0;
    this.controller?.abort();
    this.loadVersion++;
  }

  async listAll(method: 'listCharacters' | 'listLocations' | 'listTurns') {
    if (!this.client[method]) return [];
    const version = this.loadVersion;
    const limit = method === 'listTurns' ? 50 : 100;
    const items: any[] = [];
    let cursor: string | null = null;
    const seen = new Set<string>();
    while (version === this.loadVersion) {
      if (cursor && seen.has(cursor)) throw new Error('Companion returned a repeated pagination cursor.');
      if (cursor) seen.add(cursor);
      let result: any;
      try {
        result = await this.client[method](this.workspaceId, { limit, cursor }, this.controller?.signal);
      } catch (error: any) {
        if (method === 'listLocations' && error?.status === 404) return items;
        throw error;
      }
      const rows = result?.items || result || [];
      // Legacy endpoints scope the response by URL and omit ownership on rows.
      if (method !== 'listTurns' && result.workspaceId != null && result.workspaceId !== this.workspaceId) {
        throw new Error('The roster changed. Reload the scene.');
      }
      items.push(...(method === 'listTurns' ? rows : rows.filter((row: any) =>
        row.workspaceId == null || row.workspaceId === this.workspaceId)));
      cursor = result?.nextCursor || null;
      if (!result?.hasMore || !cursor) break;
    }
    return items;
  }

  listAllTurns() {
    return this.listAll('listTurns');
  }

  async load(onScene?: (snapshot: any) => void) {
    this.controller?.abort();
    this.controller = new AbortController();
    const version = ++this.loadVersion;
    const cached = Date.now() < this.entitiesUntil;
    const core = Promise.all([
      this.client.getScene(this.workspaceId, this.controller.signal),
      cached ? this.characters : this.listAll('listCharacters'),
      cached ? this.locations : this.listAll('listLocations'),
      this.client.getWorkspaceStatus(this.workspaceId, { thread: 'roleplay' }, this.controller.signal),
    ]).then(([scene, characters, locations, status]) => {
      if (version !== this.loadVersion) return;
      if (!cached) this.entitiesUntil = Date.now() + 15000;
      this.scene = scene || {};
      this.characters = characters;
      this.locations = locations;
      this.status = status || {};
      onScene?.({ scene: this.scene, characters, locations, status: this.status, ...this.timeline() });
    });
    const [, page] = await Promise.all([core, this.firstTurns(version, this.controller.signal)]);
    // A slower, older response must not replace the revision used for edits.
    if (version !== this.loadVersion) return null;
    this.turns = page.items;
    this.turnCursor = page.hasMore ? page.nextCursor : null;
    this.recent = page.recent?.items;
    this.changeCursor = page.recent?.hasMore ? page.recent.nextCursor : null;
    return { scene: this.scene, characters: this.characters, locations: this.locations, status: this.status, ...this.timeline() };
  }

  async patch(patch: Record<string, unknown>) {
    const expectedRevision = this.scene?.revision;
    const payload = JSON.stringify({ workspaceId: this.workspaceId, expectedRevision, patch });
    const idempotencyKey = this.pendingPatch?.payload === payload
      ? this.pendingPatch.key
      : globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
    this.pendingPatch = { payload, key: idempotencyKey };
    try {
      const result = await this.client.patchScene(this.workspaceId, {
        expectedRevision,
        patch,
        idempotencyKey,
      });
      if (result?.error) {
        this.error = result.error;
        const current = result.error.current;
        if (current && typeof current === 'object' && ('participantIds' in current || 'revision' in current)) this.scene = current;
        return result;
      }
      this.scene = result?.scene || this.scene;
      this.error = null;
      this.pendingPatch = null;
      return result;
    } catch (error) {
      this.error = error;
      const current = (error as any)?.current;
      if (current && typeof current === 'object' && ('participantIds' in current || 'revision' in current)) this.scene = current;
      return { error };
    }
  }

  addCharacter(entityId: string) {
    return this.setPresence(entityId, 'participating');
  }

  removeCharacter(entityId: string) {
    return this.setPresence(entityId, null);
  }

  async setPresence(entityId: string, presence: 'participating' | 'nearby' | 'observer' | null) {
    const current = this.scene || {};
    const player = current.playerEntityId;
    if (player === entityId) {
      return { error: { code: 'player_required', message: 'Remove player control first.' } };
    }
    // Some snapshots identify the player only in settings. Keep them in exactly one group.
    const participants = new Set<string>(current.participantIds);
    participants.delete(entityId);
    if (player) participants.add(player);
    const without = (ids: string[] = []) => ids.filter(id => id !== entityId && id !== player);
    const nearbyIds = without(current.nearbyIds);
    const possibleObserverIds = without(current.possibleObserverIds);
    if (presence === 'participating') participants.add(entityId);
    if (presence === 'nearby') nearbyIds.push(entityId);
    if (presence === 'observer') possibleObserverIds.push(entityId);
    return this.patch({ participantIds: [...participants], nearbyIds, possibleObserverIds });
  }

  async refreshTurns() {
    this.turns = await this.listAllTurns();
    return this.turns;
  }
}
