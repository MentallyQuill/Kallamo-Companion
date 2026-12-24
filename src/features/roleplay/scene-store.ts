export class SceneStore {
  client: any;
  workspaceId: string;
  scene: any = null;
  characters: any[] = [];
  turns: any[] = [];
  status: any = null;
  error: any = null;

  constructor({ client, workspaceId }: { client: any; workspaceId: string }) {
    this.client = client;
    this.workspaceId = workspaceId;
  }

  async load() {
    const [scene, characters, turns, status] = await Promise.all([
      this.client.getScene(this.workspaceId),
      this.client.listCharacters(this.workspaceId),
      this.client.listTurns(this.workspaceId),
      this.client.getWorkspaceStatus(this.workspaceId),
    ]);
    this.scene = scene;
    this.characters = characters.items || characters || [];
    this.turns = turns.items || turns || [];
    this.status = status;
    return { scene, characters: this.characters, turns: this.turns, status };
  }

  async patch(patch: Record<string, unknown>) {
    try {
      const result = await this.client.patchScene(this.workspaceId, {
        expectedRevision: this.scene?.revision,
        patch,
      });
      if (result.error) {
        this.error = result.error;
        return result;
      }
      this.scene = result.scene;
      this.error = null;
      return result;
    } catch (error) {
      this.error = error;
      return { error };
    }
  }

  async addCharacter(entityId: string) {
    const current = this.scene || {};
    return this.patch({ participantIds: [...new Set([...(current.participantIds || []), entityId])] });
  }

  async removeCharacter(entityId: string) {
    const current = this.scene || {};
    const without = (ids: string[] = []) => ids.filter(id => id !== entityId);
    return this.patch({
      participantIds: without(current.participantIds),
      possibleObserverIds: without(current.possibleObserverIds),
      nearbyIds: without(current.nearbyIds),
    });
  }

  async setPresence(entityId: string, presence: 'participating' | 'nearby') {
    const current = this.scene || {};
    const without = (ids: string[] = []) => ids.filter(id => id !== entityId);
    const patch: Record<string, unknown> = {
      participantIds: without(current.participantIds),
      possibleObserverIds: without(current.possibleObserverIds),
      nearbyIds: without(current.nearbyIds),
    };
    const key = presence === 'nearby' ? 'nearbyIds' : 'participantIds';
    patch[key] = [...(patch[key] as string[]), entityId];
    return this.patch(patch);
  }

  async refreshTurns() {
    const turns = await this.client.listTurns(this.workspaceId);
    this.turns = turns.items || turns || [];
    return this.turns;
  }
}
