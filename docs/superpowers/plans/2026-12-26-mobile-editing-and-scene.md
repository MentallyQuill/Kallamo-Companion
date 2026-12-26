# Kallamo Companion mobile editing and scene implementation plan

26 December 2026 · [Design specification](../specs/2026-12-26-mobile-editing-and-scene.md) · [Earlier editor plan](2026-12-26-mobile-message-editor.md)

**Goal** Deliver the agreed writing surface and compact character menus while preserving chat drafts, scene state and the existing Kallamo visual language.

**Architecture** Keep React and TypeScript presentation in Companion. Use the existing scene store, revisioned bridge commands and desktop RoleplaySystem for persistence. Reuse AnchoredMenu, visible viewport sizing, theme tokens and SVGs. Execute inline. Paths are relative to Kallamo-Companion unless prefixed with ../Fork.

## Execution record · 26 December 2026

Implemented locally in Companion and the desktop Fork. The baseline below describes the starting point. The compact menus reuse Lucide SVGs. The picker requests portraits as rows enter view. Presence writes preserve the configured player even when a desktop snapshot omits them from participants.

Passed 89 Companion unit tests, 28 mobile Playwright tests and 149 desktop bridge and narrative tests. Contract synchronization, TypeScript, production build, bundled asset verification and both whitespace checks passed. The interface source scan found no emoji requiring replacement. Browser tests use a simulated bridge. The desktop narrative suite exercises the real settings method with a test database.

Physical keyboard behavior, live phone pairing and a manual pass across all chat modes remain unverified. No public release was made.

## Baseline and sequencing

The local working trees already contain the shared message editor, player setting bridge support, a searchable picker and initial tests. Preserve those changes. The current cast implementation still expands rows, shows the current presence with a checkmark, confirms removal and offers “No player character” in the picker. The linked specification supersedes those interactions.

Unchecked steps describe work or verification still to perform. Begin each behavior change by adding a failing test, then implement the smallest change and rerun the targeted suite. Keep each numbered task independently reviewable.

## 1. Protect message editing (spec §2)

- [x] Review src/features/chat/MessageEditor.tsx, MessageList.tsx and ChatScreen.tsx against the earlier plan. Keep the existing update command and independent composer draft.
- [x] Exercise both roles, unchanged and blank text, Enter, raw formatting, long text and pending Save in tests/e2e/mobile.spec.ts.
- [ ] Verify switching chat contexts and all available modes on a live pairing.
- [x] Run the editor cases. Confirm one focused field, two bottom actions, no send or regeneration, preserved scroll and draft, and editable text after a failed save. Fix only observed gaps.

## 2. Verify player persistence before changing controls (spec §§3–5)

- [x] In ../Fork/tests/companion/adapters.test.ts cover confirmed characters and creatures, proposed or foreign IDs, stale revisions, retries and mixed patches. Include an integration case using the real roleplay settings method for a nearby actor, observer and release.
- [x] Verify ../Fork/src/main/companion/adapters/scene.js and ../Fork/src/shared/companion/contracts.js accept a standalone playerEntityId string or null. Check canChangePlayer, revision advancement, scene.changed publication and idempotent retries. Keep unrelated settings intact.
- [x] Confirm both copies of docs/companion-openapi.yaml agree. Document the capability flag if missing. Run the bridge suite in task 7. Expect the former player to remain participating and no duplicate presence after switching.

## 3. Replace inline expansion with anchored actions (spec §§3–4)

- [x] Update tests/e2e/mobile.spec.ts and tests/roleplay.test.tsx. Replace obsolete assertions about player buttons, pressed presence options and confirmation dialogs. Cover all four exact action lists in the specification, plus proposed actors and older bridges.
- [x] In src/components/AnchoredMenu.tsx allow an optional menuLabel with the existing message label as default. Check portal stacking, focus containment and scrolling inside Scene. Preserve existing message menu behavior.
- [x] In src/features/roleplay/CastEditor.tsx use one open entity ID and a stable trigger ref for the active row. Extract a CharacterActions component if useful. Use the accessible name “Actions for {name}” on the trigger and menu. Render only valid menu items. Remove the inline group, current-state check and window.confirm.
- [x] Route presence transitions through onPresence, removal through onRemove and control through onPlayer(id) or onPlayer(null). Close the menu before invoking the action or opening the picker. Suppress unsupported actions and empty menus.
- [x] Verify a maximum of four items, two for the active player, one open menu, outside dismissal, trigger toggle, Escape, Back and focus return. Assert the timeline stays in place when the menu opens.

## 4. Finish the picker and cast rows (spec §§3–5)

- [x] Test header Play as only when unassigned and supported. Switch directly from a row, switch through Change player, then release through Remove player control. Assert the header returns and the former player can still be managed.
- [x] Update CastEditor.tsx and SceneSheet.tsx. Reuse the two picker modes. Remove the null option and retain name and alias search. In player mode put current cast first, sort remaining names, mark the active choice with a disabled Playing label and reuse MediaImage with initials.
- [x] Deduplicate IDs and pin the player. Preserve ordinary row order across presence updates while the panel stays open. Recompute initial grouping on reopening or changing workspace. Keep a single status line and maintain access to the existing review state.
- [x] Test a large roster, missing portraits, long names, no matches, proposed characters, an out-of-scene choice and an empty cast. Keep the existing five-turn visibility regression test.

## 5. Verify asynchronous behavior (spec §5)

- [x] In tests/roleplay.test.tsx and tests/e2e/mobile.spec.ts simulate delayed responses, rapid taps, conflicts, offline failure and desktop scene.changed events. Assert one mutation per action, one Playing row and no false success.
- [x] Review src/App.tsx updateScene and src/features/roleplay/scene-store.ts patch, removeCharacter and setPresence. Guard pending writes, retain revision and retry keys, and apply authoritative state. Avoid refreshing an obsolete workspace. Close a stale menu when its target disappears.
- [x] Keep Scene open, preserve the visible row where possible and expose a small inline failure. Confirm retry works without an additional dialog.

## 6. Apply the icon standard (spec §1)

- [x] Audit interface strings, fallbacks and CSS-generated content throughout src. Inspect matches manually to protect authored content. Replace any UI emoji with existing themed SVGs or plain labels.
- [x] Create original SVGs only for gaps. Check currentColor, stroke consistency, decorative accessibility, control names and touch sizes. Verify user messages and character names containing emoji remain unchanged.

## 7. Release checks

From Kallamo-Companion run

```powershell
npm.cmd test
node node_modules/playwright/cli.js test tests/e2e/mobile.spec.ts
node scripts/sync-kallamo-contract.mjs --check
npm.cmd run build
git diff --check
```

From the desktop Fork checkout run

```powershell
node node_modules/vitest/vitest.mjs run tests/companion
npm.cmd run build:companion
node tools/verify-companion-dist.cjs
git diff --check
```

- [x] Require passing suites, synchronized contracts, a successful build and verified bundled Companion assets. Record results and outstanding limitations.
- [ ] On a phone verify keyboard opening, dismissal, safe areas, rotation, copying failed edits and returning to chat. Check narrow screens, enlarged type, menus near both viewport edges and touch dismissal.
- [ ] With a paired desktop verify switching and releasing control survive reopening, desktop changes reach the phone and older bridges expose no unusable actions. Confirm no hidden changes to scene membership or chat history.

Completion requires the agreed behaviors above. Packaging a public release, publishing changes and optional features in specification §6 are separate decisions.
