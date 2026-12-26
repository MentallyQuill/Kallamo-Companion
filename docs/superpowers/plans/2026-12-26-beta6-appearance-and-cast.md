# Kallamo Companion beta.6 implementation plan

26 December 2026 · [Design specification](../specs/2026-12-26-beta6-appearance-and-cast.md)

**Goal** Keep the compact beta.5 Scene controls, isolate the active roster and add four independent pixel steppers with live conversation preview and reversible local preferences.

**Architecture** Use React, TypeScript, existing Kallamo tokens and Lucide SVGs. Keep persisted overrides separate from the preview draft and desktop preferences. Use the existing scene transport and only change the desktop bridge if evidence requires it. Paths below are relative to Companion. Desktop paths refer to a disposable official v2.0.3 checkout with the verified beta.5 patch applied.

**Execution** Work inline. The checklist is prospective. For each task, write and run the failure case first, make the smallest correction, rerun the targeted tests and review the diff before committing that unit. Preserve unrelated work and the published beta.5 artifacts.

## 1. Reproduce the workspace boundary failure

- [ ] Inspect src/App.tsx, src/features/roleplay/scene-store.ts, CastEditor.tsx, src/lib/api-client.ts and src/components/MediaImage.tsx. App already keys SceneStore by client and selectedWorkspace. SceneStore caches entities for 15 seconds. The bridge entityPage query already filters by workspaceId. Treat the cause as unconfirmed.
- [ ] In tests/roleplay.test.tsx and tests/e2e/mobile.spec.ts create two workspaces with distinct actors, one repeated name, different aliases and portraits, a proposal and enough records for pagination. Delay A’s roster and portrait responses until B is active. Repeat inside the cache window, after expiry, on reconnection and with B empty or failing.
- [ ] Verify every page’s workspace URL, search results, portrait identifiers and mutation target. Compare the displayed results with the active workspace’s actual entity records. Distinguish legitimate workspace copies from stale rows. Use synthetic fixtures and avoid logging personal content or tokens.
- [ ] In desktop tests/companion/adapters.test.ts test workspace filtering across pages, aliases and foreign actor IDs on both player settings and ordinary presence writes. Inspect src/main/companion/adapters/scene.js and the existing roleplay reference validator.
- [ ] Run npm test -- tests/companion/adapters.test.ts in the patched desktop checkout. In Companion run node node_modules/vitest/vitest.mjs run tests/roleplay.test.tsx and node node_modules/playwright/cli.js test tests/e2e/mobile.spec.ts -g "workspace|roster". Record the first failing boundary or document what remains unreproduced.

## 2. Enforce isolation while preserving beta.5

- [ ] Correct the demonstrated failure at its source. Keep request, cache and completion ownership tied to the same connection and workspace. Ignore superseded loads, invalidate stale picker state before rendering and reject stale actions. Preserve the active workspace’s own entity list and search behavior.
- [ ] Ensure portraits cannot briefly display the previous actor during a request change. Confirm server-side eligibility for all selected IDs. Never infer ownership from a name or filter the roster down to scene participants.
- [ ] Re-run task 1 plus beta.5 switch, release, presence and older-bridge tests. Verify Play as stays beside Add only when unassigned, no new player row appears, and foreign selections cause no writes.

## 3. Define the preference model and sizing rules

- [ ] Create tests/appearance.test.ts and src/lib/appearance.ts. Define AppearanceOverrides with optional interfacePx, messagePx, lineHeightPx and widthPx. Provide pure resolveAppearance, stepAppearance and bounds helpers. Inputs include inherited metrics and current usable width. Return effective values separately from stored choices.
- [ ] Implement the four bounds and increments in the spec. Check 18px prose yields 22–36px line height. Derive proportional leading until explicitly overridden. Clamp an explicit height for display without destroying its saved value. Reach the width edge even if the final increment is under 4px.
- [ ] Test width below 220px, rotation back to a wider viewport, independent font scaling, repeated increment/decrement, non-finite inputs and empty overrides. Prevent rounding drift by deriving automatic line height from the original ratio.
- [ ] Add versioned local storage under kallamo.companion.appearance.v1. Validate fields separately. Read without writing. Persist only explicit overrides on Apply. Remove the key on applied Reset. Cover malformed data, blocked reads/writes, reload and isolation from connection credentials.
- [ ] Run node node_modules/vitest/vitest.mjs run tests/appearance.test.ts. Confirm no desktop API calls or storage writes occur during preview.

## 4. Connect sizes to actual Companion content

- [ ] Add a Playwright baseline for inherited desktop font sizes, bubble and document layouts. Capture computed sizes before introducing overrides. Inspect src/lib/theme.ts and src/design/tokens.css, particularly --interface-font-scale, message typography and the existing 80% user width rule.
- [ ] Layer mobile variables over desktop tokens. Derive unmodified prose from desktop preferences independently of the mobile interface override. Keep accessibility zoom effective. Avoid transforms, browser zoom manipulation and multiplying the two font scales.
- [ ] Apply prose size and leading in src/features/chat/MessageMarkdown.tsx, ChatComposer.tsx and MessageEditor.tsx as needed. Keep native inputs at a safe mobile minimum, retain heading hierarchy and contain long words and code. Apply width only to conversation messages. Measure the available thread container with ResizeObserver.
- [ ] Verify interface scaling on workspace cards, navigation, author labels, menu items, icons, settings and Scene. Keep touch targets at least 44 CSS pixels. Test mixed extremes and confirm untouched settings look like beta.5.

## 5. Build accessible, stationary steppers

- [ ] Add src/features/settings/AppearanceStepper.tsx and tests for its repeat behavior. Accept label, value, minimum, maximum, increment and a signed step callback. Use native buttons with Lucide Minus and Plus, an associated output and tabular values.
- [ ] Use 44px button targets, a centered 64px readout and stable columns. Keep sheet styles independent of changing interface tokens. Use the existing theme and visible focus states. Do not add slider tracks, number inputs or hidden reset gestures.
- [ ] Test one tap, Enter, Space and sustained touch. Start repeating after 450ms, shorten the interval gradually and stop at bounds. Cancel timers on pointer exit, cancellation, loss of capture, scrolling, blur and unmount. Suppress the synthetic click after a hold. Test re-entry and rapid taps.
- [ ] In tests/e2e/mobile.spec.ts compare button bounding boxes across interface changes and assert no drift. Check disabled controls, legible values, touch sizes and keyboard access.

## 6. Integrate the live sheet and session lifecycle

- [ ] Add an Appearance entry in src/features/settings/CompanionSettings.tsx. In src/App.tsx close Settings and open src/features/settings/AppearanceSheet.tsx without replacing ChatScreen. For settings opened outside a conversation, offer the entry once a conversation is active. Do not invent sample content.
- [ ] Keep committed overrides, initial snapshot and draft separate. Render draft values immediately. Implement Apply, Cancel and Reset exactly as specified. Handle Escape and Android Back once using src/lib/use-overlay-back.ts. Cancel on workspace or connection replacement and clean up listeners and timers.
- [ ] Use src/lib/use-visible-viewport.ts for safe sizing. Reserve bottom space in the layout, target about 40% height and keep the action footer reachable. Avoid the dimming and scroll lock of a blocking modal. Keep controls independently scrollable on short screens.
- [ ] In src/features/chat/ChatScreen.tsx and MessageList.tsx keep the thread mounted and scrollable. Hide the composer without clearing the draft. Disable action buttons, navigation and send shortcuts while preserving scrolling and accessible reading. Restore focus on exit.
- [ ] Reuse the existing reading anchor and follow-bottom behavior. Capture the visible message and its offset before reflow, then restore it after layout. Respect deliberate scrolling while previewing. Verify refreshing desktop preferences during a draft preserves explicit changes.
- [ ] Test Reset then Cancel, Reset then Apply, blocked persistence, connection loss and reopening another workspace. Ensure preview never writes to desktop or sends a message.

## 7. Verify and prepare the handoff

Run in Companion with installed dependencies. On Windows use npm.cmd if PowerShell blocks npm.ps1.

```sh
npm run contract:check
npm test
npm run build
npm run test:e2e
git diff --check
```

- [ ] Exercise 320px portrait, common phone sizes, short landscape, enlarged system text, both message layouts, long rosters and extreme settings. Check that scrolling the real chat and pressing a stepper never trigger unrelated actions.
- [ ] On a phone, check hold acceleration, thumb reach, browser chrome, keyboard dismissal, Android Back, rotation and safe areas. Verify a second browser retains its own preferences. Record any tests that could only be simulated.
- [ ] With a paired desktop, repeat A → B → A during delayed loads and inspect both pickers, direct actions and portraits. Verify new desktop preferences affect untouched values only.
- [ ] When packaging is requested, create a new cumulative beta.6 patch against clean official v2.0.3 with the matching browser snapshot and any desktop fixes. Update the manifest, verifier, workflow, patch index and install docs together. Reapply to another clean checkout and run the desktop, browser and bundle checks. Do not overwrite beta.5 or publish as part of this plan.

**Acceptance gate** A reader can adjust all four settings without moving the controls under their finger, preview their actual conversation, cancel without saving, and retain applied settings across workspaces. All character results and writes belong to the active workspace. No dedicated player row, extra preview or desktop preference write is introduced.
