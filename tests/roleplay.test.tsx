// @ts-nocheck
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test, vi } from 'vitest';
import { SceneStore } from '../src/features/roleplay/scene-store';
import { activateArea, areaCapability } from '../src/features/workspace/area';
import { SceneSheet } from '../src/features/roleplay/SceneSheet';

describe('Companion Roleplay scene', () => {
  test('adds and removes characters through scene patches', async () => {
    const scene = { revision: 7, playerEntityId: 'player', locationId: 'loc1', participantIds: ['player'], possibleObserverIds: [], nearbyIds: [], objectIds: [] };
    const client = {
      patchScene: vi.fn().mockImplementation(async (workspaceId, body) => ({
        revision: body.expectedRevision + 1,
        scene: { ...scene, ...body.patch, revision: body.expectedRevision + 1 },
        change: { status: 'applied' },
      })),
    };
    const store = new SceneStore({ client, workspaceId: 'w1' });
    store.scene = scene;
    await store.addCharacter('e1');
    expect(client.patchScene).toHaveBeenCalledWith('w1', expect.objectContaining({
      patch: expect.objectContaining({ participantIds: expect.arrayContaining(['e1']) }),
    }));
    await store.removeCharacter('e1');
    expect(client.patchScene).toHaveBeenLastCalledWith('w1', expect.objectContaining({
      patch: expect.objectContaining({ participantIds: ['player'], nearbyIds: [], possibleObserverIds: [] }),
    }));
  });

  test('preserves cast on a location-only patch', async () => {
    const client = { patchScene: vi.fn().mockResolvedValue({ revision: 8, scene: {}, change: {} }) };
    const store = new SceneStore({ client, workspaceId: 'w1' });
    store.scene = { revision: 7, participantIds: ['player'], nearbyIds: [], possibleObserverIds: [] };
    await store.patch({ locationId: 'loc2' });
    expect(client.patchScene).toHaveBeenCalledWith('w1', expect.objectContaining({ patch: { locationId: 'loc2' } }));
  });

  test('keeps area and experience mode synchronized independently', async () => {
    const client = { activateSession: vi.fn().mockResolvedValue({}), setExperienceMode: vi.fn() };
    await activateArea(client, 'w1', 'writing');
    expect(client.activateSession).toHaveBeenCalledWith(expect.objectContaining({ workspaceId: 'w1', area: 'writing' }));
    expect(client.setExperienceMode).not.toHaveBeenCalled();
    expect(areaCapability('writing')).toBe('shell');
    expect(areaCapability('chat')).toBe('full');
  });

  test('renders cast, turns, and aggregate completion', () => {
    const html = renderToStaticMarkup(React.createElement(SceneSheet, {
      scene: { playerEntityId: 'player', participantIds: ['player', 'eli'], nearbyIds: [], possibleObserverIds: [] },
      characters: [{ id: 'eli', canonicalName: 'Eli', type: 'Characters' }],
      turns: [{ key: 'turn12', turnNumber: 12, changes: [{ id: 'c1', kind: 'scene', status: 'pending' }, { id: 'c2', kind: 'inventory', status: 'applied' }] }],
      status: { allModelCallsComplete: true, pendingReviewCount: 1 },
      onAdd: () => {}, onRemove: () => {}, onPresence: () => {}, onPatch: () => {},
    }));
    expect(html).toContain('Eli');
    expect(html).toContain('Turn 12');
    expect(html).toContain('All model calls complete');
    expect(html).toContain('1 change needs review');
  });
});
