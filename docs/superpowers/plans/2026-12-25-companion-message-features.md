# Companion Per-Message Features Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade the Companion bridge and browser client to support every desktop per-message action with revisioned, idempotent, two-way synchronization.

**Architecture:** Extract desktop message mutations into one shared command service, expose them through additive bridge routes, publish revisioned `messages.changed` events, and consume those commands and events in the Companion client. Reuse the existing event bus and desktop narrative/summary semantics.

**Tech Stack:** Node.js 24, Electron, React, TypeScript, SQLite, Vitest, Playwright, Ajv, Server-Sent Events

**Spec:** `docs/companion-message-features-design.md`

## Repository map

- `KALLAMO_REPO=E:\Kallamo\Bridge`: desktop IPC, shared message commands, bridge routes, contracts, narrative cleanup, and Kallamo tests.
- `COMPANION_REPO=E:\Kallamo\Companion-Publish`: browser API client, message store, message UI, generated contract manifest, Companion tests, patch, and release documentation.

Create matching feature branches in both repositories before implementation. Do not merge narrative improvements into either branch.

## Global constraints

- Include only Companion bridge, browser, and required Windows-preview components. Exclude Apply Everything and all other narrative feature work.
- Leave official `Kallamo/Kallamo` unchanged.
- Preserve API v1 compatibility and existing send/regenerate behavior.
- Use the desktop mutation semantics for delete, revert, move, exclusion, editing, and alternatives.
- Use POST for delete and revert because the router does not parse DELETE bodies.
- Write each test before its implementation, watch it fail for the missing behavior, then implement and watch it pass.
- Do not modify immutable release `companion-v2.0.3-beta.1`; publish `companion-v2.0.3-beta.2` with the next patch.

## Review focus

- A desktop delete must emit an event and refresh Companion without a desktop event loop.
- A Companion delete must notify desktop and refresh its active messages.
- A move must reload both threads, preserve message IDs, take back narrative state, and rebuild mixed summaries when requested.
- Regeneration must preserve the previous reply and normalize both legacy arrays and `{ activeIndex, list }` alternatives objects.
- A stale revision must return `message_conflict`; a repeated idempotency key must not apply the mutation twice.

## Task 1: Shared message commands and revision protocol

**Files:**
- Create: `KALLAMO_REPO/src/main/features/chat/message-commands.js`
- Create: `KALLAMO_REPO/tests/companion/message-commands.test.ts`

**Interfaces:**
- Consumes: `db`, `eventBus`, narrative invalidation, dead-turn purge, archive-index sync, generation cancellation, and deferred narrative analysis.
- Produces: `deleteMessage`, `revertToMessage`, `moveMessages`, `planMove`, `setExcluded`, `editMessage`, and `switchAlternative` with `{ success, revision, messageIds }` results.

- [ ] **Step 1: Write failing command tests**

```ts
test('deleteMessage invalidates the origin, purges dead turns, and emits a revisioned event', () => {
  const commands = createMessageCommands(harness);
  const result = commands.deleteMessage({ workspaceId: 'ws', messageId: 'ai-1', source: 'desktop' });
  expect(result.success).toBe(true);
  expect(invalidateOrigin).toHaveBeenCalledWith('ws', 'ai-1', 'deleted');
  expect(purgeDeadTurns).toHaveBeenCalledWith(db, 'ws');
  expect(eventBus.publish).toHaveBeenCalledWith(expect.objectContaining({
    type: 'messages.changed',
    workspaceId: 'ws',
    data: expect.objectContaining({ source: 'desktop', operation: 'delete', revision: 1 }),
  }));
});
```

- [ ] **Step 2: Verify RED**

Run: `npm.cmd run test -- tests/companion/message-commands.test.ts --no-file-parallelism`
Expected: FAIL because `message-commands.js` does not exist.

- [ ] **Step 3: Implement revision and event helpers**

```js
function nextMessageRevision(db, workspaceId) {
  const key = `companion.messageRevision:${workspaceId}`;
  const revision = Number(readJsonSetting(db, key, 0)) + 1;
  writeJsonSetting(db, key, revision);
  return revision;
}

function publishMessageChange(eventBus, { workspaceId, source, operation, thread, messageIds, previousThread = null, revision }) {
  eventBus.publish({
    type: 'messages.changed',
    workspaceId,
    data: { source, operation, thread, messageIds, previousThread, revision },
  });
}
```

- [ ] **Step 4: Implement the command service**

Use the existing desktop operations inside one transaction per command. Delete invalidates origins, removes frames, purges dead turns, cancels an active latest-user generation, deletes attached files when requested, and calls `syncSummarizedIndex`. Revert deletes only messages after the target in that thread. Move calls `expandStoryMove`, invalidates taken-back origins newest first, moves IDs without deleting them, and optionally calls `splitMixedSummary`.

- [ ] **Step 5: Verify GREEN and commit**

Run: `npm.cmd run test -- tests/companion/message-commands.test.ts --no-file-parallelism`
Expected: PASS. Commit the service and tests with message `feat: add shared Companion message commands`.

## Task 2: Bridge routes, contracts, and desktop event publication

**Files:**
- Modify: `KALLAMO_REPO/src/main/ipc-handlers.js`
- Modify: `KALLAMO_REPO/src/main/companion/adapters/index.js`
- Modify: `KALLAMO_REPO/src/main/companion/adapters/messages.js`
- Modify: `KALLAMO_REPO/src/shared/companion/contracts.js`
- Modify: `KALLAMO_REPO/docs/companion-openapi.yaml`
- Create: `KALLAMO_REPO/tests/companion/message-routes.test.ts`

**Interfaces:**
- Consumes: Task 1 command service.
- Produces: additive mutation routes and desktop `source: "desktop"` events.

- [ ] **Step 1: Write failing route and IPC tests**

```ts
test('DELETE command route delegates to the shared service with companion source', async () => {
  const response = await request('POST', '/api/v1/workspaces/ws/messages/ai-1/delete', { idempotencyKey: 'delete-1' });
  expect(response.status).toBe(200);
  expect(commands.deleteMessage).toHaveBeenCalledWith(expect.objectContaining({
    workspaceId: 'ws', messageId: 'ai-1', source: 'companion', idempotencyKey: 'delete-1',
  }));
});
```

- [ ] **Step 2: Verify RED**

Run: `npm.cmd run test -- tests/companion/message-routes.test.ts --no-file-parallelism`
Expected: FAIL because the routes are not registered.

- [ ] **Step 3: Register routes and delegate desktop IPC**

```js
router.register('POST', '/api/v1/workspaces/:workspaceId/messages/:messageId/delete', async ({ params, body }) => ({
  success: true,
  ...await commands.deleteMessage({ workspaceId: params.workspaceId, messageId: params.messageId, ...body, source: 'companion' }),
}));

router.register('POST', '/api/v1/workspaces/:workspaceId/messages/:messageId/revert', async ({ params, body }) => ({
  success: true,
  ...await commands.revertToMessage({ workspaceId: params.workspaceId, messageId: params.messageId, ...body, source: 'companion' }),
}));
```

Register move, move-plan, and PATCH message routes with the same command service. Replace duplicated desktop IPC bodies with calls to that service. After each successful IPC mutation, publish the same operation with `source: "desktop"`.

- [ ] **Step 4: Update contracts**

Add request schemas for `expectedRevision`, `idempotencyKey`, `deleteAttachedFilesFromMemory`, `messageIds`, `toThread`, `rebuildMixed`, and `profileId`. Add every new path and the `message_conflict` error shape to `docs/companion-openapi.yaml`.

- [ ] **Step 5: Verify GREEN and commit**

Run: `npm.cmd run test -- tests/companion/message-routes.test.ts tests/companion/contracts.test.ts --no-file-parallelism`
Expected: PASS. Commit with message `feat: expose Companion message mutation routes`.

## Task 3: Normalize alternatives and preserve regeneration

**Files:**
- Modify: `KALLAMO_REPO/src/main/companion/adapters/messages.js`
- Modify: `KALLAMO_REPO/src/main/features/chat/message-pages.js`
- Modify: `KALLAMO_REPO/src/main/companion/runs.js`
- Create: `KALLAMO_REPO/tests/companion/message-alternatives.test.ts`

**Interfaces:**
- Consumes: normalized message rows and Task 1 command service.
- Produces: `normalizeAlternatives(raw)` and `finalizeRegeneration({ target, replacement })`, which appends the previous AI reply to the replacement's alternatives.

- [ ] **Step 1: Write failing alternative tests**

```ts
test('normalizes desktop alternatives objects and preserves the old reply on regeneration', () => {
  const message = present({ alternatives: JSON.stringify({ activeIndex: 1, list: [oldReply, newReply] }) });
  expect(message.alternatives).toEqual({ activeIndex: 1, list: [oldReply, newReply] });
  const result = finalizeRegeneration({ target: oldReply, replacement: newReply });
  expect(result.alternatives.list).toHaveLength(2);
});
```

- [ ] **Step 2: Verify RED**

Run: `npm.cmd run test -- tests/companion/message-alternatives.test.ts --no-file-parallelism`
Expected: FAIL because object alternatives are dropped and regeneration deletes the old reply.

- [ ] **Step 3: Normalize and persist alternatives**

```js
function normalizeAlternatives(raw) {
  const parsed = typeof raw === 'string' ? JSON.parse(raw || '{}') : raw;
  if (Array.isArray(parsed)) return { activeIndex: 0, list: parsed };
  if (parsed && Array.isArray(parsed.list)) {
    const activeIndex = Number.isInteger(parsed.activeIndex) ? parsed.activeIndex : 0;
    return { activeIndex, list: parsed.list };
  }
  return { activeIndex: 0, list: [] };
}
```

Extend `saveMessage` to write `alternatives` and `excluded`. During regeneration finalization, append the old AI reply to the alternatives list before deleting the replaced row. During alternative switching, save the new ID first, delete the old ID second, and roll back the new ID if deletion fails.

- [ ] **Step 4: Verify GREEN and commit**

Run: `npm.cmd run test -- tests/companion/message-alternatives.test.ts --no-file-parallelism`
Expected: PASS. Commit with message `fix: preserve Companion message alternatives`.

## Task 4: Companion API client, store, and event synchronization

**Files:**
- Modify: `COMPANION_REPO/src/lib/api-client.ts`
- Modify: `COMPANION_REPO/src/features/chat/message-store.ts`
- Modify: `COMPANION_REPO/src/features/chat/ChatScreen.tsx`
- Modify: `COMPANION_REPO/src/lib/contract-manifest.ts`
- Create: `COMPANION_REPO/tests/api-client.test.ts` additions
- Create: `COMPANION_REPO/tests/chat.test.tsx` additions

**Interfaces:**
- Consumes: Task 2 routes and Task 3 normalized messages.
- Produces: mutation methods, revision tracking, conflict reloads, and two-thread event refreshes.

- [ ] **Step 1: Write failing client tests**

```ts
test('moveMessages reloads source and destination threads and stores the new revision', async () => {
  const client = createCompanionClient({ baseUrl: 'http://localhost', token: 'token' });
  await store.moveMessages({ messageIds: ['m1'], toThread: 'chat', expectedRevision: 4 });
  expect(client.request).toHaveBeenCalledWith('/workspaces/ws/messages/move', expect.objectContaining({
    method: 'POST', body: expect.objectContaining({ messageIds: ['m1'], toThread: 'chat', expectedRevision: 4 }),
  }));
  expect(reloadThread).toHaveBeenCalledWith('roleplay');
  expect(reloadThread).toHaveBeenCalledWith('chat');
  expect(store.messageRevision).toBe(5);
});
```

- [ ] **Step 2: Verify RED**

Run: `npm.cmd run test -- tests/api-client.test.ts tests/chat.test.tsx --no-file-parallelism`
Expected: FAIL because mutation methods and revision handling do not exist.

- [ ] **Step 3: Add client mutation methods**

```ts
deleteMessage: (workspaceId: string, messageId: string, body: unknown) =>
  post(`/workspaces/${workspaceId}/messages/${messageId}/delete`, body),
revertMessage: (workspaceId: string, messageId: string, body: unknown) =>
  post(`/workspaces/${workspaceId}/messages/${messageId}/revert`, body),
moveMessages: (workspaceId: string, body: unknown) =>
  post(`/workspaces/${workspaceId}/messages/move`, body),
planMove: (workspaceId: string, body: unknown) =>
  post(`/workspaces/${workspaceId}/messages/move/plan`, body),
updateMessage: (workspaceId: string, messageId: string, body: unknown) =>
  patch(`/workspaces/${workspaceId}/messages/${messageId}`, body),
```

- [ ] **Step 4: Extend the store and event handler**

Track `messageRevision` from mutation responses and events. On `message_conflict`, reload the affected thread and surface the conflict without discarding the draft. On `messages.changed`, reload the event thread and `previousThread` when present. Keep generation streaming behavior unchanged.

- [ ] **Step 5: Regenerate and verify the contract manifest**

Run: `npm.cmd run contract:sync -- --contract E:\Kallamo\Bridge\docs\companion-openapi.yaml`
Expected: `CONTRACT_SYNCED`.
Run: `npm.cmd run contract:check`
Expected: `CONTRACT_SYNC_OK`.
Run: `npm.cmd run test -- tests/api-client.test.ts tests/chat.test.tsx --no-file-parallelism`
Expected: PASS. Commit with message `feat: synchronize Companion message commands`.

## Task 5: Companion three-dots menu and confirmations

**Files:**
- Modify: `COMPANION_REPO/src/features/chat/MessageList.tsx`
- Modify: `COMPANION_REPO/src/features/chat/ChatScreen.tsx`
- Create: `COMPANION_REPO/src/features/chat/MessageMenu.tsx`
- Create: `COMPANION_REPO/src/features/chat/AlternativeSwitcher.tsx`
- Modify: `COMPANION_REPO/tests/chat.test.tsx`
- Modify: `COMPANION_REPO/tests/e2e/companion.spec.ts`

**Interfaces:**
- Consumes: Task 4 mutation methods and normalized alternatives.
- Produces: desktop-equivalent message actions and accessible confirmation dialogs.

- [ ] **Step 1: Write failing UI tests**

```tsx
test('message menu exposes context, move, revert, and delete actions', async () => {
  render(<MessageList messages={[message]} onDelete={onDelete} onRevert={onRevert} onMove={onMove} onToggleExcluded={onToggleExcluded} />);
  await user.click(screen.getByRole('button', { name: 'More actions' }));
  expect(screen.getByRole('menuitem', { name: 'Drop from context' })).toBeInTheDocument();
  expect(screen.getByRole('menuitem', { name: 'Only this message' })).toBeInTheDocument();
  expect(screen.getByRole('menuitem', { name: 'Revert roleplay here' })).toBeInTheDocument();
  expect(screen.getByRole('menuitem', { name: 'Delete message' })).toBeInTheDocument();
});
```

- [ ] **Step 2: Verify RED**

Run: `npm.cmd run test -- tests/chat.test.tsx --no-file-parallelism`
Expected: FAIL because the menu and actions do not exist.

- [ ] **Step 3: Implement the menu and alternative switcher**

```tsx
<MessageMenu
  message={message}
  moveTo={otherThread}
  onToggleExcluded={toggleExcluded}
  onMove={requestMove}
  onRevert={requestRevert}
  onDelete={requestDelete}
/>
<AlternativeSwitcher
  alternatives={normalizeAlternatives(message.alternatives)}
  onSwitch={index => switchAlternative(message.id, index)}
/>
```

Use the existing `Dialog` for delete, revert, and move confirmation. Delete includes `deleteAttachedFilesFromMemory`. Move includes the plan preview and optional mixed-summary rebuild. Alternative controls show `current + 1 of count` and disable at the boundaries.

- [ ] **Step 4: Verify GREEN and commit**

Run: `npm.cmd run test -- tests/chat.test.tsx --no-file-parallelism`
Expected: PASS. Run: `npm.cmd run test:e2e -- tests/e2e/companion.spec.ts`
Expected: PASS. Commit with message `feat: add Companion per-message action menu`.

## Task 6: Reasoning, diagnostics, attachments, and context archiving

**Files:**
- Modify: `KALLAMO_REPO/src/main/companion/adapters/messages.js`
- Modify: `COMPANION_REPO/src/features/chat/MessageMarkdown.tsx`
- Create: `COMPANION_REPO/src/features/chat/MessageDiagnostics.tsx`
- Modify: `COMPANION_REPO/src/features/chat/MessageList.tsx`
- Modify: `COMPANION_REPO/tests/chat.test.tsx`

**Interfaces:**
- Consumes: `debugNotice`, attachment metadata, media IDs, and the existing archive command flow.
- Produces: saved-message reasoning, diagnostics, media previews, and context-trimmed archive action.

- [ ] **Step 1: Write failing presentation tests**

```tsx
test('saved AI message exposes reasoning, diagnostics, and attachment media', () => {
  render(<MessageList messages={[aiMessageWithReasoningAndDiagnostics]} />);
  expect(screen.getByRole('button', { name: 'Reasoning' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Diagnostics/ })).toBeInTheDocument();
  expect(screen.getByRole('img', { name: attachment.name })).toHaveAttribute('src', mediaUrl);
});
```

- [ ] **Step 2: Verify RED**

Run: `npm.cmd run test -- tests/chat.test.tsx --no-file-parallelism`
Expected: FAIL because saved messages do not expose these fields.

- [ ] **Step 3: Expose and render the fields**

Include `debugNotice` in the adapter presentation and normalize it without losing the existing light diagnostics. Render reasoning in a disclosure. Reuse the diagnostics categories from desktop and lazily fetch full diagnostics when opened. Render attachment media through `getMediaUrl` when a media ID exists and retain filename fallback otherwise. Add the context-trimmed archive action using the existing summarization flow.

- [ ] **Step 4: Verify GREEN and commit**

Run: `npm.cmd run test -- tests/chat.test.tsx --no-file-parallelism`
Expected: PASS. Commit with message `feat: expose Companion message reasoning and diagnostics`.

## Task 7: Two-client integration and release verification

**Files:**
- Modify: `KALLAMO_REPO/tests/companion/runs-events-status.test.ts`
- Modify: `COMPANION_REPO/tests/e2e/companion.spec.ts`
- Modify: `COMPANION_REPO/patches/Kallamo-Companion-Bridge-2.0.3-beta.2.patch`
- Modify: `COMPANION_REPO/patches/SHA256SUMS.txt`
- Modify: `COMPANION_REPO/patches/README.md`
- Modify: `COMPANION_REPO/README.md`
- Modify: `COMPANION_REPO/docs/source-installation.md`

**Interfaces:**
- Consumes: all completed command, event, client, and UI tasks.
- Produces: verified two-way synchronization and a new immutable source-patch prerelease.

- [ ] **Step 1: Write failing integration tests**

```ts
test('desktop delete refreshes Companion and Companion delete refreshes desktop', async () => {
  await desktopCommands.deleteMessage({ workspaceId: 'ws', messageId: 'm1', source: 'desktop' });
  await expect(companionMessages).toReload('ws');
  await companionCommands.deleteMessage({ workspaceId: 'ws', messageId: 'm2', source: 'companion' });
  await expect(desktopRefresh).toHaveBeenCalledWith('ws');
});
```

- [ ] **Step 2: Verify RED**

Run: `npm.cmd run test -- tests/companion/runs-events-status.test.ts --no-file-parallelism`
Expected: FAIL because desktop mutations do not emit the required events.

- [ ] **Step 3: Verify both directions and recovery**

Run: `npm.cmd run test -- tests/companion/runs-events-status.test.ts --no-file-parallelism`
Expected: PASS. Run: `npm.cmd run test:e2e -- tests/e2e/companion.spec.ts`
Expected: PASS. Test revision conflict, idempotent retry, move across both threads, and reconnect/resync without duplicate mutations.

- [ ] **Step 4: Run full verification**

Run in `KALLAMO_REPO`: `npm.cmd run test -- --maxWorkers=2`
Expected: all Kallamo tests pass.
Run in `KALLAMO_REPO`: `npm.cmd run build`
Expected: production build passes.
Run in `COMPANION_REPO`: `npm.cmd run test -- --maxWorkers=2`
Expected: all Companion tests pass.
Run in `COMPANION_REPO`: `npm.cmd run build`
Expected: production build passes.

- [ ] **Step 5: Regenerate and publish the source patch**

Generate the patch from the reviewed `companion-core` branch against official `v2.0.3`. Apply it to a clean official checkout and rerun the bridge/browser tests and build. Compute the new SHA-256 and update `patches/SHA256SUMS.txt`, `patches/README.md`, the compatibility table, and README release links. Publish a new prerelease tag rather than changing immutable `companion-v2.0.3-beta.1`.

Run: `gh release verify-asset companion-v2.0.3-beta.2 Kallamo-Companion-Bridge-2.0.3-beta.2.patch --repo MentallyQuill/Kallamo-Companion`
Expected: `Verification succeeded`.

- [ ] **Step 6: Commit and review**

Commit the integration and release changes with message `feat: synchronize and publish Companion message actions`. Perform the whole-branch review required by `superpowers:executing-plans` and `superpowers:verification-before-completion` before marking the goal complete.

## Self-review checklist

- Every design-spec feature maps to a command, event, client method, UI action, and test.
- Delete, revert, move, exclusion, editing, alternatives, reasoning, diagnostics, attachments, and context archiving are covered.
- Desktop and Companion event sources do not create an event loop.
- Move reloads both threads and preserves narrative and summary semantics.
- Regeneration preserves alternatives and normalization supports both storage forms.
- Revision conflicts and idempotent retries are tested.
- No Apply Everything or other narrative improvement is included.
- Official `Kallamo/Kallamo` remains untouched.
- The immutable beta.1 release is not modified; beta.2 uses a new tag.
