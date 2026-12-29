import type { Page } from '@playwright/test';

/* Full mock bridge: populated data for every workspace area (desktop browser rendering checks). */

const LOREM = [
  'The station clock struck midnight, and the last train of the season shuddered out of the yard with its lamps still burning. Mara stood at the edge of the platform, one hand on the cold iron rail, listening to the long slow breath of the engine as it faded into the river mist.',
  'She had promised herself she would not look back. The ticket in her coat pocket was already soft from handling, its corners rounded by a week of nervous fingers. Beyond the warehouses, a single light moved across the water, steady and unhurried, as though it knew exactly where it was going.',
  '"You are late," said the porter, not unkindly. He did not look up from his ledger. "The Ashgrove line closed an hour ago."',
  '"Then why are you still here?" Mara asked.',
  'He smiled at that, a thin, practiced smile, and turned a page. "Someone always has to be."',
  'They walked together along the length of the platform, past the shuttered ticket office and the posters curling away from their frames. Every few paces the gaslight guttered, throwing their shadows long across the boards and then snatching them back. Somewhere below, water slapped patiently against the pilings.',
  'It was only when they reached the signal box that the porter spoke again. "There is a freight car on the siding that does not appear in any of my books. It has been there since the first frost. Nobody has come for it, and nobody will say whose it is."',
  'Mara felt the ticket in her pocket grow heavier. She thought of the letter, of the wax seal pressed with a crest she had only ever seen in her grandmother\'s dreams. Of the name written inside: Ashgrove, and beneath it, in a different hand, the word tonight.',
];

function prose(paragraphs: number, offset = 0) {
  const content: any[] = [
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Chapter opening' }] },
  ];
  for (let i = 0; i < paragraphs; i++) {
    const text = LOREM[(i + offset) % LOREM.length];
    if (i === 1) {
      content.push({ type: 'paragraph', content: [
        { type: 'text', text: 'She had promised herself she would not look back, even as ' },
        { type: 'text', text: 'Warden Ashgrove', marks: [{ type: 'entityRef', attrs: { entityId: 'e-ashgrove', entityName: 'Warden Ashgrove', entityType: 'Characters' } }] },
        { type: 'text', text: ' watched from the signal box. ' + text.slice(80), marks: [] },
      ] });
    } else if (i === 4) {
      content.push({ type: 'blockquote', content: [{ type: 'paragraph', content: [{ type: 'text', text, marks: [{ type: 'italic' }] }] }] });
    } else {
      content.push({ type: 'paragraph', content: [{ type: 'text', text }] });
    }
    if (i === 5) content.push({ type: 'horizontalRule' });
  }
  return { type: 'doc', content };
}

function countWords(node: any): number {
  if (!node) return 0;
  if (node.type === 'text') return String(node.text || '').split(/\s+/).filter(Boolean).length;
  return (node.content || []).reduce((n: number, c: any) => n + countWords(c), 0);
}

// ---------- Workspaces ----------
const WORKSPACE_TITLES = [
  'The Last Train Home', 'Ashgrove Chronicles', 'Salt & Lantern', 'Cinders of Vael', 'Midnight Cartographer',
  'The Glass Orchard', 'Hollow Crown', 'Letters From Nowhere', 'Starlit Reckoning', 'The Tidewright\'s Daughter',
  'Ironwood Compact', 'Paper Moons',
];
const workspaces = WORKSPACE_TITLES.map((title, i) => ({
  id: i === 0 ? 'w1' : `w${i + 1}`,
  title,
  description: i === 0
    ? 'A midnight rail terminus at the edge of the river mist, where a courier carries an unmarked ticket bearing her grandmother’s crest.'
    : '',
  experienceMode: i % 3 === 0 ? 'roleplay' : 'standard',
  isPinned: i < 2,
  messageCount: 40 + i * 37,
  entityCount: 16 - (i % 6),
  documentCount: 13 - (i % 5),
  updatedAt: Date.UTC(2026, 11, 27 - i, 10, 0, 0),
  cover: null,
  backdropOpacity: 75,
  roleplayScene: i % 3 === 0 ? {
    locationName: ['Ashgrove Station', 'The Salt Quay', 'Vael Citadel', 'Observatory'][i % 4],
    time: '11:45 PM',
    date: 'Frost 12, Year 312',
    playerName: 'Mara',
  } : null,
}));
const workspace = { ...workspaces[0], experienceMode: 'roleplay' };

// ---------- Worldbuild ----------
const E = (id: string, type: string, name: string, subtitle: string, extra: any = {}) => ({
  id, type, canonicalName: name, subtitle, aliases: extra.aliases || [], status: extra.status || 'active',
  pendingUpdateCount: extra.pending || 0, portraitMediaId: null, parentLocationId: extra.parent || null,
});
const entities = [
  E('e-mara', 'Characters', 'Mara Quill', 'Courier, protagonist', { aliases: ['Mara', 'The Courier'] }),
  E('e-ashgrove', 'Characters', 'Warden Ashgrove', 'Keeper of the northern line', { aliases: ['The Warden'], pending: 2 }),
  E('e-porter', 'Characters', 'Tobias Reed', 'Night porter'),
  E('e-isolde', 'Characters', 'Isolde Vane', 'Rival cartographer', { status: 'proposed' }),
  E('e-station', 'Locations', 'Ashgrove Station', 'Rail terminus', {}),
  E('e-platform', 'Locations', 'Platform Nine', 'Disused platform', { parent: 'e-station' }),
  E('e-signal', 'Locations', 'Signal Box', 'Control tower', { parent: 'e-station' }),
  E('e-quay', 'Locations', 'The Salt Quay', 'Harbour district'),
  E('e-rails', 'Factions', 'Order of the Rails', 'Secret society of signalmen'),
  E('e-guild', 'Factions', 'Cartographers\' Guild', 'Map-makers and spies'),
  E('e-ticket', 'Items', 'The Sealed Ticket', 'Unmarked rail ticket'),
  E('e-lantern', 'Items', 'Brass Lantern', 'Heirloom lamp'),
  E('e-foxkin', 'Races', 'Foxkin', 'Fox-eared river folk'),
  E('e-mistwolf', 'Creatures', 'Mistwolf', 'Fog-hunting predator'),
  E('e-frost', 'Events', 'The First Frost', 'Season marker event'),
  E('e-rule', 'System', 'Night Rules', 'Curfew mechanics'),
];
const typeCounts: Record<string, number> = {};
for (const e of entities) typeCounts[e.type] = (typeCounts[e.type] || 0) + 1;

const worldbuild = {
  entities, typeCounts,
  reviewSummary: { total: 3, proposed: 1, pendingUpdates: 2 },
  recentChanges: entities.slice(0, 8).map((e, i) => ({ id: `c${i}`, entityId: e.id, entityName: e.canonicalName, summary: ['Appearance updated', 'New relationship added', 'Lore expanded', 'Location moved'][i % 4] })),
};

function entityDetail(id: string) {
  const base: any = entities.find(e => e.id === id) || entities[0];
  const links = (id === 'e-mara') ? [
    { id: 'l1', otherId: 'e-ashgrove', otherName: 'Warden Ashgrove', relType: 'rival_of', label: { role: 'Antagonist', score: -35 } },
    { id: 'l2', otherId: 'e-porter', otherName: 'Tobias Reed', relType: 'friend_of', label: { role: 'Ally', score: 62 } },
    { id: 'l3', otherId: 'e-ticket', otherName: 'The Sealed Ticket', relType: 'has_item', label: { quantity: 1 } },
    { id: 'l4', otherId: 'e-lantern', otherName: 'Brass Lantern', relType: 'owns', label: { quantity: 1 } },
    { id: 'l5', otherId: 'e-guild', otherName: 'Cartographers\' Guild', relType: 'member_of', label: { role: 'Courier' } },
  ] : [{ id: 'l9', otherId: 'e-mara', otherName: 'Mara Quill', relType: 'knows', label: { role: 'Acquaintance', score: 10 } }];
  return {
    ...base,
    aiPolicy: 'review', revision: 4,
    lore: 'Mara grew up in the shadow of the Ashgrove yards, apprenticed at fourteen to a courier who vanished along the northern line. She has carried letters across three provinces and never once opened one — until the sealed ticket arrived.\n\nShe is wary of authority, fond of maps, and secretly keeps a ledger of every promise she has broken. ||She is the last living heir of the Ashgrove crest.||',
    data: {
      lifeStatus: 'Alive', age: 27, gender: 'Female', size: 'District', locationType: 'Transit hub', category: 'Artifact',
      appearance: 'Slight, wind-chapped, dark hair braided under a courier\'s cap. Ink stains on the left cuff. Grey eyes that rarely settle.',
      personality: 'Dry-humoured, cautious, stubborn about debts. Quiet until cornered, then precise.',
      description: 'A weathered brick terminus with iron lattice roof, nine platforms and one that is never mentioned.',
      abilities: 'Reads maps at a glance; can find any address in a city after walking it once.',
    },
    spoilers: ['lore'],
    customFieldDefinitions: [{ key: 'motto', label: 'Motto' }, { key: 'allegiance', label: 'Allegiance' }],
    roleplayState: base.type === 'Characters' ? {
      resources: [{ id: 'hp', name: 'Health', current: 18, max: 24 }, { id: 'stam', name: 'Stamina', current: 9, max: 12 }, { id: 'res', name: 'Resolve', current: 5, max: 10 }],
      conditions: [{ id: 'c1', name: 'Exhausted' }, { id: 'c2', name: 'Hunted' }],
    } : null,
    outgoingLinks: links, incomingLinks: id === 'e-mara' ? [{ id: 'i1', otherId: 'e-porter', otherName: 'Tobias Reed', relType: 'trusts' }, { id: 'i2', otherId: 'e-rails', otherName: 'Order of the Rails', relType: 'watches' }] : [],
    knowledge: id === 'e-mara' ? {
      cards: [{ targetId: 'e-ashgrove', targetName: 'Warden Ashgrove', knownFields: ['appearance', 'lore'] }],
      entries: [{ id: 'k1', kind: 'belief', statement: 'The sealed ticket opens something at Platform Nine.' }, { id: 'k2', kind: 'memory', statement: 'Her mentor vanished on the northern line during the first frost.' }],
    } : null,
    pendingUpdates: (base.pendingUpdateCount > 0 || base.status === 'proposed') ? {
      data: { appearance: { value: 'Now carries a brass lantern and a fresh scar over her left brow.' }, personality: { value: 'Increasingly reckless since the Warden\'s warning.' } },
      lore: 'Mara learned the Warden is her great-uncle.',
    } : null,
  };
}

const facts = [
  { id: 'f1', title: 'The northern line closes at midnight', statement: 'By decree of the Order of the Rails, no train departs the northern line between midnight and dawn.' },
  { id: 'f2', title: 'Fog is not natural', statement: 'The river mist around Ashgrove is released from vents beneath Platform Nine every night.' },
  { id: 'f3', title: 'Foxkin cannot cross iron at noon', statement: 'Foxkin suffer a mild paralysis when touching cold iron under direct sun.' },
  { id: 'f4', title: 'Currency', statement: 'The realm trades in stamped brass tokens called "stubs", worth one ride each.' },
  { id: 'f5', title: 'The Warden\'s oath', statement: 'The Warden may not leave the station grounds without surrendering the signal key.' },
];
const calendar = {
  calendar: { name: 'Ashgrove Reckoning' },
  storyClock: { formatted: '14th of Frostwane, Year 312 — 11:42 PM' },
  entries: [
    { id: 'd1', title: 'The First Frost', dateLabel: '3rd Frostwane, Y312', entityId: 'e-frost' },
    { id: 'd2', title: 'Mara receives the sealed ticket', dateLabel: '9th Frostwane, Y312', entityId: 'e-ticket' },
    { id: 'd3', title: 'Last train of the season', dateLabel: '14th Frostwane, Y312', entityId: 'e-station' },
    { id: 'd4', title: 'Warden\'s true name revealed', dateLabel: 'Y313 (hidden)', entityId: 'e-ashgrove', hidden: true },
  ],
};

// ---------- Writing ----------
const folders = [
  { id: 'fo1', name: 'Part One — The Platform', parentId: null },
  { id: 'fo2', name: 'Part Two — The Siding', parentId: null },
  { id: 'fo3', name: 'Drafts & Outtakes', parentId: null },
  { id: 'fo4', name: 'Backstory', parentId: 'fo3' },
];
const docTitles: Array<[string, string | null]> = [
  ['Chapter 1: Midnight Departure', 'fo1'], ['Chapter 2: The Porter\'s Ledger', 'fo1'], ['Chapter 3: A Light Across the River', 'fo1'],
  ['Chapter 4: The Freight Car', 'fo1'], ['Chapter 5: Platform Nine', 'fo2'], ['Chapter 6: What the Warden Knew', 'fo2'],
  ['Chapter 7: Iron and Frost', 'fo2'], ['Chapter 8: The Sealed Ticket', 'fo2'], ['Alternate opening', 'fo3'], ['Mara\'s childhood', 'fo4'],
  ['Cut scene: the quay', 'fo3'], ['Prologue', null], ['Epilogue (draft)', null],
];
const docs = docTitles.map(([title, folderId], i) => {
  const content = prose(6 + (i % 4) * 2, i);
  return {
    id: `d${i + 1}`, title, folderId, revision: 3, wordCount: countWords(content) * (i + 3), wordGoal: i < 4 ? 2500 : 0,
    hasPendingSuggestion: i === 2, inWorldItemId: i === 9 ? 'e-ticket' : null, sheetColor: '#f4ecd8', content,
    notes: [
      { id: `n${i}a`, body: 'Tighten the pacing in the platform scene.', status: 'open', source: 'manual', excerpt: 'It was only when they reached the signal box' },
      { id: `n${i}b`, body: 'Continuity: lantern was already lit in ch.1.', status: 'resolved', source: 'manual' },
    ],
    analyses: [{ id: `a${i}`, instruction: 'Analyze tone', excerpt: 'The station clock struck midnight', body: '**Tone:** melancholic, restrained.\n\n- Strong sensory anchoring\n- Dialogue could use more subtext' }],
    pendingSuggestion: i === 2 ? { id: 's1', channel: 'revision', status: 'pending', originalText: 'A single light moved through the dark.', proposedText: 'A single lantern bobbed across the black water, patient as a held breath.' } : null,
    createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-26T00:00:00Z',
  };
});
const writing = {
  folders,
  documents: docs.map(({ content, notes, analyses, pendingSuggestion, sheetColor, ...d }) => ({ ...d, openNoteCount: 1 })),
  directives: [
    { id: 'dir1', text: 'Keep prose in close third person, past tense.', enabled: true },
    { id: 'dir2', text: 'Avoid adverbs after dialogue tags.', enabled: true },
    { id: 'dir3', text: 'Favour concrete sensory detail over abstraction.', enabled: false },
  ],
  lastDocumentId: 'd1', totalWords: 41230,
};

// ---------- Memory ----------
const memoryAlways = [
  { kind: 'note', id: 'm1', title: 'World premise', content: 'A rail-bound world where fog is manufactured and the northern line closes at midnight.', mode: 'always', enabled: true, tokens: 312, keywords: [] },
  { kind: 'note', id: 'm2', title: 'Mara\'s voice', content: 'Dry humour, short sentences, never swears.', mode: 'always', enabled: true, tokens: 148, keywords: [] },
  { kind: 'note', id: 'm3', title: 'Tone guide', content: 'Melancholic, atmospheric, slow-burn tension.', mode: 'always', enabled: false, tokens: 96, keywords: [] },
  { kind: 'file', id: 'mf1', name: 'style-guide.md', title: 'style-guide.md', mode: 'always', enabled: true, chunkCount: 0, tokens: 1840 },
];
const memorySearchable = [
  { kind: 'note', id: 'm4', title: 'The Order of the Rails', content: 'Secret society of signalmen controlling the fog vents.', mode: 'searchable', enabled: true, tokens: 420, keywords: ['order', 'rails', 'fog'] },
  { kind: 'note', id: 'm5', title: 'Foxkin customs', content: 'River folk; iron-averse; hold tide festivals.', mode: 'searchable', enabled: true, tokens: 260, keywords: ['foxkin'] },
  { kind: 'file', id: 'mf2', name: 'ashgrove-history.pdf', title: 'ashgrove-history.pdf', mode: 'searchable', enabled: true, chunkCount: 42, tokens: 18400 },
  { kind: 'file', id: 'mf3', name: 'rail-timetables.txt', title: 'rail-timetables.txt', mode: 'searchable', enabled: true, chunkCount: 17, tokens: 6200 },
  { kind: 'file', id: 'mf4', name: 'bestiary.md', title: 'bestiary.md', mode: 'searchable', enabled: true, chunkCount: 29, tokens: 9300 },
];
const memoryHistory = Array.from({ length: 6 }, (_, i) => ({
  kind: 'summary', id: `s${i + 1}`, title: ['The arrival at Ashgrove', 'The porter\'s warning', 'Crossing the bridge', 'The freight car', 'First blood', 'Aftermath at the quay'][i],
  recap: 'Mara reached the station and met the porter, who warned her about the siding.', thread: i % 2 ? 'chat' : 'roleplay', messageCount: 30 + i * 12, mode: 'history',
}));
const memory = {
  maxContext: 128000, alwaysTokens: 2396, always: memoryAlways, searchable: memorySearchable, history: memoryHistory,
  profiles: [{ id: 'p1', name: 'Narrator (Claude)' }, { id: 'p2', name: 'Editor (GPT)' }],
};
const chunks = Array.from({ length: 12 }, (_, i) => ({
  id: `ch${i + 1}`, index: i + 1, manuallyEdited: i === 3,
  text: `Section ${i + 1}. ` + LOREM[i % LOREM.length] + ' ' + LOREM[(i + 3) % LOREM.length],
}));

// ---------- Files ----------
const F = (name: string, category: string, ext: string, size: number, extra: any = {}) => ({
  id: `file-${name}`, name, category, extension: ext, size, isPinned: false, memoryMode: 'none', source: 'upload', mediaId: null, ...extra,
});
const files = [
  F('ashgrove-map.png', 'images', '.png', 2_400_000, { isPinned: true, source: 'ai', url: 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#2b3a55"/><circle cx="200" cy="150" r="70" fill="#fbcb2d"/></svg>') }),
  F('mara-portrait.png', 'images', '.png', 1_100_000, { source: 'ai', url: 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#553a2b"/><circle cx="200" cy="120" r="60" fill="#e8c9a0"/></svg>') }),
  F('style-guide.md', 'documents', '.md', 8_200, { memoryMode: 'always', isPinned: true }),
  F('ashgrove-history.pdf', 'documents', '.pdf', 4_800_000, { memoryMode: 'searchable' }),
  F('rail-timetables.txt', 'documents', '.txt', 56_000, { memoryMode: 'searchable' }),
  F('bestiary.md', 'documents', '.md', 31_000, { memoryMode: 'searchable' }),
  F('fog-vents.ts', 'code', '.ts', 3_400),
  F('station-ambience.mp3', 'audio', '.mp3', 7_300_000),
  F('arrival.mp4', 'videos', '.mp4', 52_000_000),
  F('notes.json', 'code', '.json', 1_900),
];

// ---------- Configuration ----------
const configuration = {
  experienceMode: 'roleplay',
  profiles: [
    { id: 'p1', name: 'Narrator (Claude Sonnet)', provider: 'Anthropic', model: 'claude-sonnet-4', color: '#FBCB2D', active: true },
    { id: 'p2', name: 'Editor (GPT-5)', provider: 'OpenAI', model: 'gpt-5', color: '#4fb286', active: true },
    { id: 'p3', name: 'Local Llama', provider: 'Ollama', model: 'llama3.1:70b', color: '#6c8cd5', active: false },
    { id: 'p4', name: 'Experimental', needsSetup: true, color: '#d5706c', active: false },
  ],
  workflows: [
    { id: 'wf1', name: 'Draft → Critique → Polish', stepCount: 3, active: true },
    { id: 'wf2', name: 'Quick reply', stepCount: 1, active: false },
  ],
  context: {
    maxContext: 128000, archiveThreshold: 60000, chatReadsRoleplay: true, chatRoleplayShare: 40, chatRoleplaySummaries: true,
    autoSummarize: true, showContextBar: true, summaries: memoryHistory,
    chatStats: { count: 84, estimatedTokens: 31200 }, roleplayStats: { count: 212, estimatedTokens: 48800 },
  },
  roleplay: {
    scenarioName: 'The Last Train', scenarioSummary: 'Mara arrives at Ashgrove Station on the last night of the season.',
    defaultUpdatePolicy: 'review', autoApplyAll: false, entityCreationPolicy: {},
    rulesSummary: { resources: 3 },
    pendingApprovals: [
      { id: 'ap1', kind: 'relationship', summary: 'Mara → Tobias Reed: friend_of (+12)' },
      { id: 'ap2', kind: 'entity', summary: 'Create character "Isolde Vane"' },
    ],
  },
  writingDesk: { wdContextWindow: 64000, wdHistorySource: 'both', wdHistoryShare: 30, wdHistorySplit: 60, wdHistorySummaries: true },
  appearance: { backdropOpacity: 55, userBubbleOpacity: 80, aiBubbleOpacity: 60, hasBackgroundImage: true },
};

// ---------- Roleplay / chat ----------
const messages = [
  { id: '1', role: 'user', content: 'Which way is the station?' },
  { id: '2', role: 'ai', aiName: 'Narrator', content: 'The station clock struck midnight. Across the river, a single light moved through the dark.\n\n"Which way?"\n\n“Just across the **bridge**,” she said.\n\n' + 'He tucked the ticket into his coat. From somewhere beyond the warehouses came the low whistle of a train. '.repeat(4) },
  { id: '3', role: 'user', content: 'I follow her across the bridge, keeping the lantern low.' },
  { id: '4', role: 'ai', aiName: 'Narrator', content: LOREM.slice(0, 4).join('\n\n') },
];
const characters = entities.filter(e => e.type === 'Characters').map(e => ({ id: e.id, canonicalName: e.canonicalName, aliases: e.aliases, type: 'Characters' }));
const locations = entities.filter(e => e.type === 'Locations').map(e => ({ id: e.id, canonicalName: e.canonicalName, aliases: e.aliases, type: 'Locations' }));
const scene = {
  revision: 7, playerEntityId: 'e-mara', locationId: 'e-station', participantIds: ['e-mara', 'e-porter'],
  nearbyIds: ['e-ashgrove'], possibleObserverIds: ['e-isolde'], backgroundMediaId: null, canChangePlayer: true,
};
const turns = Array.from({ length: 6 }, (_, i) => ({
  key: `t${i + 1}`, originId: `o${i + 1}`, turnNumber: i + 1, manual: false,
  changes: i % 2 ? [{ id: `tc${i}`, kind: 'relationship', status: 'applied', summary: 'Mara ↔ Tobias trust increased', detail: 'Trust +5' }] : [],
}));
const status = { attentionRequired: false, pendingReviewCount: 3, allModelCallsComplete: true, generation: null, narrativeDiagnostics: null };

const capabilities = {
  apiVersion: 'v1',
  areas: { chat: 'full', roleplay: 'full', writing: 'full', worldbuild: 'full', memory: 'full', files: 'full', configuration: 'full' },
  features: { roleplay: true, scene: true, writing: true, worldbuild: true, memory: true, files: true, configuration: true },
  bridgeVersion: '1.0.0', serverTime: new Date().toISOString(),
};

export interface MockBridgeOptions { area?: string; workspaceCount?: number; experienceMode?: 'standard' | 'roleplay' }

export async function installMockBridge(page: Page, opts: MockBridgeOptions = {}) {
  const area = opts.area || 'roleplay';
  const ws = { ...workspace, experienceMode: opts.experienceMode || 'roleplay' };
  const session = { workspaceId: 'w1', area, thread: area === 'chat' ? 'chat' : 'roleplay', revision: 1 };
  await page.addInitScript(() => {
    localStorage.setItem('kallamo.companion.connection', JSON.stringify({
      host: location.hostname, port: Number(location.port), protocol: 'http', token: 'test-only',
    }));
    const original = window.fetch;
    window.fetch = (url, options) => String(url).endsWith('/api/v1/events')
      ? Promise.resolve(new Response(new ReadableStream({ start(c) {
          c.enqueue(new TextEncoder().encode('event: resync\ndata: {"epoch":"test","data":{"reason":"snapshot_required"}}\n\n'));
          options?.signal?.addEventListener('abort', () => { try { c.close(); } catch { /* closed */ } });
        } }), { headers: { 'Content-Type': 'text/event-stream' } }))
      : original(url, options);
  });
  const workspaceList = workspaces.slice(0, opts.workspaceCount ?? 12).map(w => w.id === 'w1' ? { ...ws } : { ...w });
  let roleplayInventory = [
    { itemId: 'e-lantern', itemName: 'Brass Lantern', quantity: 1, equipped: true },
    { itemId: 'e-ticket', itemName: 'The Sealed Ticket', quantity: 1, equipped: false },
  ];
  let roleplayResources: Record<string, any[]> = {
    'e-mara': [
      { definitionId: 'hp', name: 'Health', currentValue: 18, maxValue: 24 },
      { definitionId: 'stam', name: 'Stamina', currentValue: 9, maxValue: 12 },
      { definitionId: 'res', name: 'Resolve', currentValue: 5, maxValue: 10 },
    ],
  };
  let preferencesState = {
    interface: {
      fontFamily: 'sans',
      fontSize: 'medium',
      layout: 'bubbles',
      accentColor: '#FBCB2D',
      coloredDialogue: false,
      lineNumbers: true,
    },
    diagnostics: { narrativeStateDebug: false },
  };
  const libraryConnections = [
    { id: 'conn-anthropic', name: 'Anthropic Primary', provider: 'Anthropic', models: ['claude-sonnet-4', 'claude-opus-4'], hasKey: true },
    { id: 'conn-openai', name: 'OpenAI Primary', provider: 'OpenAI', models: ['gpt-5', 'gpt-4.1'], hasKey: true },
  ];
  let libraryProfiles: any[] = [
    {
      id: 'p1', name: 'Narrator (Claude Sonnet)', apiProfileId: 'conn-anthropic', provider: 'Anthropic',
      model: 'claude-sonnet-4', color: '#FBCB2D', temperature: 0.8, maxTokens: 4096,
      systemPrompt: 'You are the evocative narrator of Ashgrove Station.',
    },
    {
      id: 'p2', name: 'Editor (GPT-5)', apiProfileId: 'conn-openai', provider: 'OpenAI',
      model: 'gpt-5', color: '#34D399', temperature: 0.4, maxTokens: 4096,
      systemPrompt: 'Tighten prose pacing and check continuity.',
    },
  ];
  let libraryWorkflows: any[] = [
    {
      id: 'wf1', name: 'Draft → Critique → Polish', description: 'Three-step prose workflow',
      steps: [
        { profileId: 'p1', instruction: 'Write the next beat.' },
        { profileId: 'p2', instruction: 'Critique pacing and sensory detail.' },
      ],
    },
  ];
  let libraryVariables: any[] = [
    { id: 'var1', name: 'Protagonist', key: 'protagonist', value: 'Mara Quill', description: 'Main courier' },
  ];
  const extraLinksByEntity: Record<string, any[]> = {};
  const removedLinkIds = new Set<string>();
  let calendarName = calendar.calendar.name;

  await page.route('**/api/**', route => {
    if (route.request().url().endsWith('/api/v1/draft')) {
      const body = route.request().postDataJSON();
      return route.fulfill({ json: { enabled: true, epoch: 'test', revision: '0', ...(body.compact ? { accepted: true } : {}) } });
    }
    const req = route.request();
    const method = req.method();
    const path = new URL(req.url()).pathname.replace(/^\/api\/v1/, '');
    const json = (value: unknown, status = 200) => route.fulfill({ status, json: value });
    const body = () => { try { return req.postDataJSON() || {}; } catch { return {}; } };
    let m: RegExpMatchArray | null;

    if (method !== 'GET') {
      // Plausible echoes for mutations.
      if (path === '/session') return json({ ...session, ...body(), revision: 2 });
      if (path === '/workspaces' && method === 'POST') {
        const b = body();
        const created = {
          id: `w-new-${workspaceList.length + 1}`,
          title: b.title || 'Untitled workspace',
          description: b.description || '',
          experienceMode: b.experienceMode || 'standard',
          isPinned: Boolean(b.isPinned),
          messageCount: 0,
          entityCount: 0,
          documentCount: 0,
          updatedAt: Date.now(),
          cover: null,
          backdropOpacity: 75,
          roleplayScene: null,
        };
        workspaceList.unshift(created);
        return json(created, 201);
      }
      if ((m = path.match(/^\/workspaces\/([^/]+)$/)) && method === 'PATCH') {
        const idx = workspaceList.findIndex(w => w.id === m![1]);
        if (idx >= 0) {
          workspaceList[idx] = { ...workspaceList[idx], ...body(), updatedAt: Date.now() };
          return json(workspaceList[idx]);
        }
        return json({ ...ws, ...body() });
      }
      if ((m = path.match(/^\/workspaces\/([^/]+)$/)) && method === 'DELETE') {
        const idx = workspaceList.findIndex(w => w.id === m![1]);
        if (idx >= 0) workspaceList.splice(idx, 1);
        return json({ success: true, deletedId: m![1] });
      }
      if (/\/roleplay\/inventory\/equipped$/.test(path)) {
        const b = body();
        roleplayInventory = roleplayInventory.map(item =>
          item.itemId === b.itemId ? { ...item, equipped: Boolean(b.equipped) } : item,
        );
        return json({ success: true, inventory: roleplayInventory });
      }
      if (/\/roleplay\/resources\/value$/.test(path)) {
        const b = body();
        const list = roleplayResources[b.targetId] || [];
        roleplayResources[b.targetId] = list.map(r => r.definitionId === b.definitionId ? { ...r, currentValue: b.value } : r);
        return json({ success: true, resources: roleplayResources[b.targetId] });
      }
      if (path === '/preferences' && method === 'PATCH') {
        const b = body();
        if (b.interface && typeof b.interface === 'object') {
          preferencesState = { ...preferencesState, interface: { ...preferencesState.interface, ...b.interface } };
        }
        if (b.diagnostics && typeof b.diagnostics === 'object') {
          preferencesState = { ...preferencesState, diagnostics: { ...preferencesState.diagnostics, ...b.diagnostics } };
        }
        return json(preferencesState);
      }
      if (path === '/library/profiles' && method === 'POST') {
        const b = body();
        const conn = libraryConnections.find(c => c.id === b.apiProfileId);
        const created = {
          id: `p-new-${libraryProfiles.length + 1}`,
          name: b.name || 'Untitled Profile',
          apiProfileId: b.apiProfileId || '',
          provider: conn?.provider || '',
          model: b.model || '',
          color: b.color || '#FBCB2D',
          temperature: b.temperature ?? 0.7,
          maxTokens: b.maxTokens ?? 4096,
          systemPrompt: b.systemPrompt || '',
        };
        libraryProfiles = [created, ...libraryProfiles];
        return json(created, 201);
      }
      if ((m = path.match(/^\/library\/profiles\/([^/]+)$/)) && method === 'PATCH') {
        const b = body();
        const conn = libraryConnections.find(c => c.id === b.apiProfileId);
        let updated: any = null;
        libraryProfiles = libraryProfiles.map(p => {
          if (p.id !== m![1]) return p;
          updated = { ...p, ...b, provider: conn ? conn.provider : p.provider };
          return updated;
        });
        return json(updated || { id: m![1], ...b });
      }
      if ((m = path.match(/^\/library\/profiles\/([^/]+)$/)) && method === 'DELETE') {
        libraryProfiles = libraryProfiles.filter(p => p.id !== m![1]);
        return json({ success: true, deletedId: m![1] });
      }
      if (path === '/library/workflows' && method === 'POST') {
        const b = body();
        const created = { id: `wf-new-${libraryWorkflows.length + 1}`, name: b.name || 'New Workflow', description: b.description || '', steps: b.steps || [] };
        libraryWorkflows = [created, ...libraryWorkflows];
        return json(created, 201);
      }
      if ((m = path.match(/^\/library\/workflows\/([^/]+)$/)) && method === 'PATCH') {
        const b = body();
        let updated: any = null;
        libraryWorkflows = libraryWorkflows.map(w => w.id === m![1] ? (updated = { ...w, ...b }) : w);
        return json(updated || { id: m![1], ...b });
      }
      if ((m = path.match(/^\/library\/workflows\/([^/]+)$/)) && method === 'DELETE') {
        libraryWorkflows = libraryWorkflows.filter(w => w.id !== m![1]);
        return json({ success: true, deletedId: m![1] });
      }
      if (path === '/library/variables' && method === 'POST') {
        const b = body();
        const created = { id: `var-new-${libraryVariables.length + 1}`, name: b.name || '', key: b.key || '', value: b.value || '', description: b.description || '' };
        libraryVariables = [created, ...libraryVariables];
        return json(created, 201);
      }
      if ((m = path.match(/^\/library\/variables\/([^/]+)$/)) && method === 'PATCH') {
        const b = body();
        let updated: any = null;
        libraryVariables = libraryVariables.map(v => v.id === m![1] ? (updated = { ...v, ...b }) : v);
        return json(updated || { id: m![1], ...b });
      }
      if ((m = path.match(/^\/library\/variables\/([^/]+)$/)) && method === 'DELETE') {
        libraryVariables = libraryVariables.filter(v => v.id !== m![1]);
        return json({ success: true, deletedId: m![1] });
      }
      if ((m = path.match(/^\/workspaces\/[^/]+\/writing\/documents\/([^/]+)\/invoke$/))) {
        const b = body();
        return json({
          success: true,
          mode: b.mode || 'analysis',
          text: 'The river mist tightens the atmosphere well; consider sharper dialogue beats.',
        });
      }
      if ((m = path.match(/^\/workspaces\/[^/]+\/writing\/documents\/([^/]+)$/)) && method === 'PATCH') return json({ ...(docs.find(d => d.id === m![1]) || docs[0]), ...body() });
      if (/\/writing\/documents$/.test(path)) return json({ ...docs[0], id: 'd-new', title: body().title || 'Untitled chapter', content: { type: 'doc', content: [] }, notes: [] });
      if (/\/worldbuild\/calendar$/.test(path) && method === 'PUT') {
        const b = body();
        if (b.name) calendarName = String(b.name);
        return json({ ...calendar, calendar: { name: calendarName } });
      }
      if ((m = path.match(/\/worldbuild\/entities\/([^/]+)\/links$/)) && method === 'POST') {
        const sourceId = decodeURIComponent(m[1]);
        const b = body();
        const target = entities.find(e => e.id === b.targetId);
        const link = { id: `l-extra-${Date.now()}`, otherId: b.targetId, otherName: target?.canonicalName || b.targetId, relType: b.relType || 'knows', label: b.role ? { role: b.role } : {} };
        extraLinksByEntity[sourceId] = [...(extraLinksByEntity[sourceId] || []), link];
        return json({ success: true, link });
      }
      if ((m = path.match(/\/worldbuild\/entities\/[^/]+\/links\/([^/]+)$/)) && method === 'DELETE') {
        removedLinkIds.add(decodeURIComponent(m[1]));
        return json({ success: true });
      }
      if (/\/worldbuild\/entities\/merge$/.test(path)) return json({ success: true });
      if (/\/worldbuild\/import$/.test(path)) return json({ success: true, importedCount: 2 });
      if (/\/memory\/import$/.test(path)) return json({ success: true, importedCount: 2 });
      if (/\/worldbuild\/facts/.test(path)) return json({ facts });
      if ((m = path.match(/\/worldbuild\/entities\/([^/]+)$/)) && method === 'PATCH') return json({ ...entityDetail(m[1]), ...body() });
      if (/\/worldbuild\/entities\/[^/]+\/review$/.test(path)) return json({ ok: true });
      if (/\/worldbuild\/entities$/.test(path)) return json({ ...entityDetail('e-mara'), id: 'e-new', canonicalName: body().canonicalName });
      if (/\/memory\/search$/.test(path)) return json({ results: [
        { id: 'r1', source: 'ashgrove-history.pdf', score: 0.91, excerpt: 'The northern line was sealed at midnight following the first frost of Year 312.' },
        { id: 'r2', source: 'The Order of the Rails', score: 0.78, excerpt: 'Secret society of signalmen controlling the fog vents.' },
      ] });
      if (/\/configuration\/approvals\//.test(path)) return json({ configuration });
      if (/\/configuration$/.test(path)) return json({ ...configuration, ...body() });
      if (/\/messages$/.test(path)) return json({ messageId: 'sent' });
      return json({ ok: true, ...body() });
    }

    if (path.includes('/media/url/') || path.startsWith('/media/')) return route.fulfill({ status: 404, json: {} });
    if (path === '/capabilities') return json(capabilities);
    if (path === '/session') return json(session);
    if (path === '/preferences') return json(preferencesState);
    if (path === '/library/connections') return json({ items: libraryConnections });
    if (path === '/library/profiles') return json({ items: libraryProfiles });
    if (path === '/library/workflows') return json({ items: libraryWorkflows });
    if (path === '/library/variables') return json({ items: libraryVariables });
    if (path === '/workspaces') return json({ items: workspaceList });
    if (path === '/workspaces/w1') return json(workspaceList.find(w => w.id === 'w1') || ws);
    if ((m = path.match(/^\/workspaces\/([^/]+)$/))) return json(workspaceList.find(w => w.id === m![1]) || ws);

    if (path.endsWith('/targets')) return json([{ id: 'a', name: 'Narrator' }, { id: 'b', name: 'Tobias Reed' }]);
    if (path.endsWith('/messages')) return json({ items: messages });
    if (path.endsWith('/scene')) return json(scene);
    if (path.endsWith('/roleplay/overview')) return json({
      scene,
      calendar: calendar.calendar,
      clock: { hour: 23, minute: 45 },
      clockFormatted: '11:45 PM · Frost 12, Year 312',
      inventory: roleplayInventory,
      resources: roleplayResources,
    });
    if (path.endsWith('/characters')) return json({ items: characters, hasMore: false, nextCursor: null });
    if (path.endsWith('/locations')) return json({ items: locations, hasMore: false, nextCursor: null });
    if (path.endsWith('/turns')) return json({ items: turns, hasMore: false, nextCursor: null });
    if (path.endsWith('/status')) return json(status);

    // Writing
    if ((m = path.match(/\/writing\/documents\/([^/]+)\/export$/))) {
      return json({ filename: 'chapter-1.md', mimeType: 'text/markdown', base64: btoa('# Chapter 1\n\nThe station clock struck midnight.') });
    }
    if ((m = path.match(/\/writing\/documents\/([^/]+)$/))) return json(docs.find(d => d.id === m![1]) || docs[0]);
    if (path.endsWith('/writing/directives')) return json({ items: writing.directives });
    if (path.endsWith('/writing')) return json(writing);

    // Worldbuild
    if (path.endsWith('/worldbuild/export')) {
      return json({ filename: 'worldbuild.klwb', mimeType: 'application/json', base64: btoa(JSON.stringify({ entities })) });
    }
    if ((m = path.match(/\/worldbuild\/entities\/([^/]+)$/))) {
      const entityId = decodeURIComponent(m[1]);
      const baseDetail = entityDetail(entityId);
      const outgoingLinks = [...baseDetail.outgoingLinks, ...(extraLinksByEntity[entityId] || [])].filter(l => !removedLinkIds.has(l.id));
      return json({ ...baseDetail, outgoingLinks });
    }
    if (path.endsWith('/worldbuild/facts')) return json({ facts });
    if (path.endsWith('/worldbuild/calendar')) return json({ ...calendar, calendar: { name: calendarName } });
    if (path.endsWith('/worldbuild')) return json(worldbuild);

    // Memory
    if (path.endsWith('/memory/export')) {
      return json({ filename: 'memory.klkb', mimeType: 'application/json', base64: btoa(JSON.stringify({ notes: memoryAlways })) });
    }
    if ((m = path.match(/\/memory\/files\/[^/]+\/chunks$/))) return json({ chunks });
    if ((m = path.match(/\/memory\/summaries\/([^/]+)$/))) {
      const s = memoryHistory.find(x => x.id === m![1]) || memoryHistory[0];
      return json({ ...s, recap: LOREM.slice(0, 3).join('\n\n'), transcript: [
        { id: 't1', role: 'user', content: 'Which way is the station?' }, { id: 't2', role: 'ai', content: LOREM[0] },
      ], messages: [{ id: 't1', role: 'user', content: 'Which way is the station?' }, { id: 't2', role: 'ai', content: LOREM[0] }] });
    }
    if (path.endsWith('/memory')) return json(memory);

    // Files
    if ((m = path.match(/\/files\/([^/]+)\/preview$/))) {
      const name = decodeURIComponent(m[1]);
      const f = files.find(x => x.name === name) || files[2];
      return json({ name, category: f.category, extension: f.extension, textPreview: f.category === 'documents' || f.category === 'code' ? '# ' + name + '\n\n' + LOREM.join('\n\n') : null, truncated: false, downloadUrl: '/download/' + name, streamUrl: (f as any).url || null });
    }
    if (path.endsWith('/files')) return json({ items: files });

    if (path.endsWith('/configuration')) return json(configuration);
    return json({ items: [] });
  });
}
