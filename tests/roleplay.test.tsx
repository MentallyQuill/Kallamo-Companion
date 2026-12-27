// @ts-nocheck
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test, vi } from 'vitest';
import { SceneStore } from '../src/features/roleplay/scene-store';
import { activateArea, areaCapability } from '../src/features/workspace/area';
import { filterAndSortLocations, SceneSheet } from '../src/features/roleplay/SceneSheet';

describe('Companion Roleplay scene', () => {
  test('stops pagination when the panel closes during a request', async () => {
    const client = {
      getScene: async () => ({}), getWorkspaceStatus: async () => ({}),
      listTurns: vi.fn().mockResolvedValue({ items: [], hasMore: true, nextCursor: 'next' }),
    };
    const store = new SceneStore({ client, workspaceId: 'w1' });
    const loading = store.load();
    store.cancelLoad();
    expect(await loading).toBeNull();
    expect(client.listTurns).toHaveBeenCalledOnce();
  });

  test('uses the newest scene revision even when earlier reads finish late', async () => {
    let resolveFirst;
    const client = {
      getScene: vi.fn().mockImplementationOnce(() => new Promise(resolve => { resolveFirst = resolve; }))
        .mockResolvedValue({ revision: 7 }),
      getWorkspaceStatus: async () => ({}), listTurns: async () => [],
    };
    const store = new SceneStore({ client, workspaceId: 'w1' });
    const first = store.load();
    await store.load();
    resolveFirst({ revision: 6 });
    await first;
    expect(store.scene.revision).toBe(7);
  });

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

  test('presence changes retain the configured player when a partial cast omits them', async () => {
    const patchScene = vi.fn().mockResolvedValue({});
    const store = new SceneStore({ client: { patchScene }, workspaceId: 'w1' });
    store.scene = { revision: 3, playerEntityId: 'hero', participantIds: ['eli'], nearbyIds: ['hero'] };
    await store.setPresence('eli', 'observer');
    expect(patchScene.mock.calls[0][1].patch).toEqual({
      participantIds: ['hero'], nearbyIds: [], possibleObserverIds: ['eli'],
    });
  });

  test('offline retry reuses the command key and conflict adopts the current scene', async () => {
    const current = { revision: 9, participantIds: ['eli'], playerEntityId: 'eli' };
    const patchScene = vi.fn().mockRejectedValueOnce(new Error('offline'))
      .mockRejectedValueOnce({ code: 'scene_conflict', current });
    const store = new SceneStore({ client: { patchScene }, workspaceId: 'w1' });
    store.scene = { revision: 8, participantIds: ['eli'] };
    await store.patch({ playerEntityId: 'eli' });
    expect(store.scene.playerEntityId).toBeUndefined();
    await store.patch({ playerEntityId: 'eli' });
    expect(patchScene.mock.calls[1][1]).toEqual(patchScene.mock.calls[0][1]);
    expect(store.scene).toEqual(current);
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
      characters: [{ id: 'eli', canonicalName: 'Eli', type: 'Characters' }, { id: 'player', canonicalName: 'Hero' }],
      turns: [{ key: 'turn12', turnNumber: 12, changes: [{ id: 'c1', kind: 'scene', status: 'pending' }, { id: 'c2', kind: 'inventory', status: 'applied' }] }],
      status: { allModelCallsComplete: true, pendingReviewCount: 1 },
      onAdd: () => {}, onRemove: () => {}, onPresence: () => {}, onPatch: () => {},
    }));
    expect(html).toContain('Eli');
    expect(html).toContain('Turn 12');
    expect(html).toContain('All model calls complete');
    expect(html).toContain('1 change needs review');
    expect(html).toContain('Playing');
    expect(html).not.toContain('Actions for Hero');
    expect(html).toContain('Actions for Eli');
    expect(html).not.toContain('Portrait unavailable');
  });

  test('prioritizes actual changes and labels unnumbered entries without inventing turn numbers', () => {
    const html = renderToStaticMarkup(React.createElement(SceneSheet, {
      scene: {}, characters: [], turns: [
        { key: 't10', turnNumber: 10, changes: [] },
        { key: 't9', turnNumber: 9, changes: [] },
        { key: 'edit', manual: true, changes: [{ id: '1', kind: 'inventory', status: 'applied' }] },
        { key: 'recent', changes: [{ id: '2', kind: 'scene', status: 'pending' }] },
      ], status: {}, onAdd: () => {}, onRemove: () => {}, onPresence: () => {}, onPatch: () => {},
    }));
    expect(html).toContain('Your edits');
    expect(html).toContain('Recent change');
    expect(html).toContain('All turns');
    expect(html).not.toContain('Turn 9');
    expect(html).not.toContain('Turn —');
  });

  test('distinguishes queued and stalled Narrative State states', () => {
    const queued = renderToStaticMarkup(React.createElement(SceneSheet, {
      scene: {}, characters: [], turns: [], status: { allModelCallsComplete: false, scenePass: 'complete', storyPass: 'queued' },
      onAdd: () => {}, onRemove: () => {}, onPresence: () => {}, onPatch: () => {},
    }));
    expect(queued).toContain('Story pass queued');
    const stalled = renderToStaticMarkup(React.createElement(SceneSheet, {
      scene: {}, characters: [], turns: [], status: { allModelCallsComplete: false, attentionRequired: true, storyPass: 'stalled' },
      onAdd: () => {}, onRemove: () => {}, onPresence: () => {}, onPatch: () => {},
    }));
    expect(stalled).toContain('Narrative State needs attention');
  });
});

test('a long story loads one turn page and keeps an older cursor',async()=>{
  const client = {
    getScene:async()=>({revision:1}),getWorkspaceStatus:async()=>({}),
    listTurns:vi.fn(async (_,q)=> {
      const start=Number(q.cursor||0);
      return {items:Array.from({length:Math.min(50,501-start)},(_,i)=>({key:String(start+i),changes:[{kind:'scene'}]})),
        hasMore:start+50<501,nextCursor:String(start+50)};
    }),
  };
  const store=new SceneStore({client,workspaceId:'w1'});
  await store.load();
  expect(client.listTurns).toHaveBeenCalledTimes(1);
  expect(store.turns).toHaveLength(50);
  await store.moreTurns(true);
  expect(store.turns).toHaveLength(100);
});

test('closing Scene aborts every outstanding panel read', async () => {
  const signals: AbortSignal[] = [];
  const read = async (...args: any[]) => {
    signals.push(args.at(-1));
    return {items:[]};
  };
  const store = new SceneStore({workspaceId:'w1',client:{
    getScene:read,listTurns:read,listCharacters:read,listLocations:read,getWorkspaceStatus:read,
  }});
  const pending = store.load();
  store.cancelLoad();
  await pending;
  expect(signals).toHaveLength(5);
  expect(signals.every(signal=>signal.aborted)).toBe(true);
});

test('a reopened scene cannot reuse a stale roster or include foreign rows from later pages', async () => {
  const client = {
    getScene: async () => ({}), getWorkspaceStatus: async () => ({}),
    listCharacters: vi.fn(async (workspaceId, { cursor }) => cursor
      ? { items: [{ workspaceId: 'b', id: 'other', aliases: ['secret'] }, { workspaceId, id: 'local' }] }
      : { items: [{ id: 'legacy' }], hasMore: true, nextCursor: 'two' }),
  };
  const a = new SceneStore({ client, workspaceId: 'a' });
  await a.load();
  expect(a.characters.map(row => row.id)).toEqual(['legacy', 'local']);
  expect(client.listCharacters.mock.calls.map(args => args[0])).toEqual(['a', 'a']);
  a.cancelLoad();
  client.listCharacters.mockResolvedValue({ items: [] });
  await a.load();
  expect(a.characters).toEqual([]);
});

test('SceneSheet renders Retry for failed narrative passes and Update for pending turns', () => {
  const noop = () => {};
  const failedHtml = renderToStaticMarkup(React.createElement(SceneSheet, {
    scene: {}, characters: [], turns: [{ key: 'm1', originId: 'm1', turnNumber: 1, changes: [] }],
    status: { originId: 'm1', generation: 'complete', scenePass: 'failed', storyPass: 'pending', attentionRequired: true, sceneError: 'Empty response' },
    onReprocess: noop, onAdd: noop, onRemove: noop, onPresence: noop, onPatch: noop,
  }));
  expect(failedHtml).toContain('Narrative State needs attention');
  expect(failedHtml).toContain('>Retry</button>');

  const pendingHtml = renderToStaticMarkup(React.createElement(SceneSheet, {
    scene: {}, characters: [], turns: [{ key: 'm1', originId: 'm1', turnNumber: 1, changes: [] }],
    status: { originId: 'm1', generation: 'complete', scenePass: 'pending', storyPass: 'pending', attentionRequired: false, allModelCallsComplete: false },
    onReprocess: noop, onAdd: noop, onRemove: noop, onPresence: noop, onPatch: noop,
  }));
  expect(pendingHtml).toContain('Turn hasn’t been read yet');
  expect(pendingHtml).toContain('>Update</button>');

  const reprocessingHtml = renderToStaticMarkup(React.createElement(SceneSheet, {
    reprocessing: true,
    scene: {}, characters: [], turns: [{ key: 'm1', originId: 'm1', turnNumber: 1, changes: [] }],
    status: { originId: 'm1', generation: 'complete', scenePass: 'failed', storyPass: 'pending', attentionRequired: true, sceneError: 'Old error' },
    onReprocess: noop, onAdd: noop, onRemove: noop, onPresence: noop, onPatch: noop,
  }));
  expect(reprocessingHtml).toContain('Updating Narrative State…');
  expect(reprocessingHtml).not.toContain('Old error');
  expect(reprocessingHtml).not.toContain('>Retry</button>');
});

test('filterAndSortLocations prioritizes current, then spots/places over regions, and matches aliases', () => {
  const locations = [
    { id: 'r1', canonicalName: 'Scotland', size: 'region', aliases: ['Highlands'] },
    { id: 'p1', canonicalName: 'Hogwarts Castle', size: 'place', aliases: ['School'] },
    { id: 's1', canonicalName: 'Library Reading Tables', size: 'spot', aliases: ['Study tables'] },
    { id: 'a1', canonicalName: 'Hogsmeade', size: 'area', aliases: ['Village'] },
  ];
  expect(filterAndSortLocations(locations, '', 'p1').map(l => l.id)).toEqual(['p1', 's1', 'a1', 'r1']);
  expect(filterAndSortLocations(locations, 'study', 'p1').map(l => l.id)).toEqual(['s1']);
  expect(filterAndSortLocations(locations, 'highlands', 'p1').map(l => l.id)).toEqual(['r1']);
  expect(filterAndSortLocations(locations, 'spot', 'p1').map(l => l.id)).toEqual(['s1']);
});
