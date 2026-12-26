# Companion Per-Message Features Design Spec

## Purpose and scope

Bring the per-message actions available in desktop Kallamo to the Companion browser client and synchronize every mutation between the desktop and the browser through the Companion bridge.

This spec covers only the Companion bridge, its browser client, and required Windows-preview components. It does not include Apply Everything or other narrative feature work. The official `Kallamo/Kallamo` repository remains unchanged.

## Desktop behavior to preserve

The desktop menu in `src/renderer/features/chat/components/ChatMessageItem.jsx` provides these actions:

- Copy message text.
- Edit the latest user message and regenerate its reply.
- Edit an AI message.
- Regenerate the latest AI reply while retaining earlier replies as alternatives.
- Move backward and forward through saved AI alternatives.
- Drop a message from the AI context or restore it to the context.
- Move one message, a range beginning at a message, or a user-selected set between Chat and Roleplay.
- Revert a conversation to a message, permanently deleting every message after it.
- Delete one message permanently, optionally deleting its attached files from memory.
- Expand reasoning and inspect token, retrieval, agentic, request, workflow, scene-plan, and narrative diagnostics.
- Open archiving from a context-trimmed message.

The desktop move flow also previews placement, moved summaries, mixed summaries, and narrative take-back effects. Deletion and revert invalidate narrative origins, remove roleplay frames, purge dead turns, and synchronize the summarized index. Alternative switching saves the replacement before deleting the old message and defers narrative analysis for the selected reply.

## Companion gaps

The current Companion message list provides Copy, user editing through the composer, and latest-AI regeneration only. The bridge has no mutation routes for the remaining actions.

The following implementation gaps must be closed:

- Desktop IPC mutations do not publish `messages.changed` events.
- The message adapter drops the desktop `{ activeIndex, list }` alternatives object instead of normalizing it.
- Regeneration deletes the previous reply instead of preserving it as an alternative.
- `saveMessage` does not persist `alternatives` or `excluded`.
- Companion deletion does not perform the desktop narrative invalidation, frame cleanup, dead-turn purge, generation cancellation, and archive-index synchronization.
- Move planning, mixed-summary rebuilding, and story-aware move expansion are not exposed through the bridge.
- Saved messages do not expose reasoning or diagnostics to Companion.
- Mutation retries have no shared revision or idempotency contract.

## Target architecture

### Shared message commands

Create one message-command service used by desktop IPC and Companion adapters. It must own the complete mutation semantics rather than maintaining separate desktop and browser implementations.

The service interface is:

```js
createMessageCommands({
  db,
  eventBus,
  getNarrativeEntitySystem,
  purgeDeadTurns,
  syncSummarizedIndex,
  splitMixedSummary,
  cancelGenerationFor,
  deferNarrativeStateTurn,
})
```

It exposes these operations:

```js
deleteMessage({ workspaceId, messageId, deleteAttachedFilesFromMemory, source, expectedRevision, idempotencyKey })
revertToMessage({ workspaceId, messageId, source, expectedRevision, idempotencyKey })
moveMessages({ workspaceId, messageIds, toThread, rebuildMixed, profileId, source, expectedRevision, idempotencyKey })
planMove({ workspaceId, messageIds, toThread })
setExcluded({ workspaceId, messageIds, excluded, source, expectedRevision, idempotencyKey })
editMessage({ workspaceId, messageId, content, source, expectedRevision, idempotencyKey })
switchAlternative({ workspaceId, messageId, activeIndex, source, expectedRevision, idempotencyKey })
```

Every successful mutation returns the new workspace message revision and the affected message IDs. Duplicate idempotency keys return the original result. A stale `expectedRevision` returns `message_conflict` with the current revision and affected messages.

### HTTP contract

Use POST for delete and revert because the current router parses JSON bodies for POST, PATCH, and PUT, but not DELETE.

```text
POST   /api/v1/workspaces/{workspaceId}/messages/{messageId}/delete
POST   /api/v1/workspaces/{workspaceId}/messages/{messageId}/revert
POST   /api/v1/workspaces/{workspaceId}/messages/move
POST   /api/v1/workspaces/{workspaceId}/messages/move/plan
PATCH  /api/v1/workspaces/{workspaceId}/messages/{messageId}
```

The existing `POST /api/v1/workspaces/{workspaceId}/messages` route remains responsible for sending, user edits, and regeneration.

Request bodies use `expectedRevision` and `idempotencyKey`. Move requests include `messageIds`, `toThread`, `rebuildMixed`, and `profileId`. Delete requests include `deleteAttachedFilesFromMemory`.

### Event protocol

Publish `messages.changed` after every successful mutation. Reuse the existing event type and event-bus epoch/replay mechanism. The data payload includes:

```json
{
  "source": "desktop",
  "operation": "delete",
  "thread": "roleplay",
  "messageId": "message-7",
  "messageIds": ["message-7"],
  "previousThread": null,
  "revision": 42
}
```

Move events additionally include `fromThread`, `toThread`, and `takenBack`. Alternative events include `previousMessageId`, `messageId`, and the normalized `{ activeIndex, list }` alternatives object. Generation completion includes the final message and its alternatives.

Desktop IPC publishes with `source: "desktop"`. Companion routes publish with `source: "companion"`. The existing hub behavior then notifies Companion of desktop changes and notifies desktop of Companion changes without creating an event loop.

Companion reloads both the source and destination threads after a move. Reconnect and resync use the workspace message revision to recover missed mutations.

### Transaction requirements

- Delete the latest user message only after cancelling its active generation.
- Invalidate narrative origins for deleted AI messages, remove their roleplay frames, and purge dead turns.
- Revert only the selected thread and delete messages strictly after the selected message.
- Expand Roleplay moves with `expandStoryMove`, invalidate taken-back origins, and purge dead turns newest first.
- Move messages without deleting them, preserve their IDs, and synchronize summary indexes.
- Rebuild mixed summaries only when requested and only after both sides are ready.
- Save an alternative replacement before deleting the old message; roll back the new ID if deletion fails.
- Preserve the previous AI reply during regeneration and user-edit replacement.
- Persist `alternatives` and `excluded` whenever a message is saved.

## Companion client requirements

Add the desktop three-dots menu to Companion messages with these actions:

- Drop from context / Restore to context
- Move to Chat / Roleplay: this and everything after, only this message, choose messages
- Revert chat / Roleplay here
- Delete message with the attachment-removal option

Add previous/next alternative controls using normalized alternatives. Keep Copy, Edit, and latest-AI Regenerate behavior aligned with desktop.

Expose saved-message reasoning and diagnostics. Include attachment metadata and use the existing media URL route when media IDs are available. Include the context-trimmed archive action.

The client store exposes mutation methods for every command, tracks the current message revision, handles `message_conflict` by reloading, and reloads both threads after moves. Existing `messages.changed` handling is retained and extended for operation metadata.

## Verification requirements

- Shared command tests prove every mutation, narrative cleanup, summary-index update, and event payload.
- Adapter and contract tests prove route validation, revision conflicts, idempotent retries, and normalized alternatives.
- Desktop IPC tests prove that desktop mutations emit `source: "desktop"` events.
- Companion client tests prove mutation methods and reload behavior for both threads.
- UI tests prove every menu action, confirmation, alternative switcher, and dropped-context state.
- Two-client integration tests prove phone-to-desktop and desktop-to-phone synchronization, including move, delete, revert, exclusion, editing, and alternative switching.
- Reconnect and resync tests prove missed mutations are recovered without duplication.
- Full Kallamo and Companion suites and production builds pass.

## Release and compatibility constraints

- Keep API v1 changes additive. Update both OpenAPI documents and regenerate the Companion contract manifest.
- Do not modify the immutable `companion-v2.0.3-beta.1` release. Publish `companion-v2.0.3-beta.2` with the next patch and update its checksum and README links.
- Regenerate the source patch from the reviewed integration changes and the complete Companion snapshot against official Kallamo `v2.0.3`, then verify it against a clean official checkout.
- Do not include Apply Everything or other narrative improvements in the patch or consolidated Companion branch.
