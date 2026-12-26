# Kallamo Companion Stability and Mobile Design Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans inline. Follow the workspace prohibition on sub-agents. Track progress with the checkboxes below.

**Goal:** Keep existing conversations safe and responsive on mobile over LAN and Tailscale while matching the official Kallamo interaction design.

**Architecture:** Retain React, one authenticated SSE stream and the desktop HTTP bridge. Keep the active conversation independent of background library and scene work. Validate consequential actions against the state the person reviewed.

**Tech Stack:** TypeScript, React, Tailwind, Vite, Electron, Node HTTP, SQLite, Vitest and Playwright.

**Spec:** The stability review and interactive menu study captured during this pass. The official Kallamo v2.0.3 source controls visual parity.

## Global Constraints

- C means this Companion repository. H means the reviewed desktop integration checkout. Verify current heads and preserve unrelated edits. Treat the official Kallamo v2.0.3 checkout at 5bf4f66 as read-only.
- Keep existing features, appearance preferences, draft safety, pairing boundaries and API v1 compatibility. Use disposable fixtures. No public deployment, tag, release or changes to personal chats.
- Start with tasks 1–3 as release blockers. Complete recovery before optimizing refreshes. Run each test first against the old behavior and again after the fix. Record results for each task.
- For C run `node node_modules/vitest/vitest.mjs run <unit-file>` or `npm.cmd run test:e2e -- <spec-file>`. For H run `node node_modules/vitest/vitest.mjs run <test-file>`. Run mixed suites separately in their own roots.

## Review Focus

1. A second tap on the ellipsis must never change context.
2. A desktop change during confirmation must never enlarge the approved deletion.
3. A late response must never pair newer revision numbers with older content.
4. A sleeping phone must resume without a duplicate generation or lost reading position.
5. Partial data failures must leave available conversation history readable.

---

### Task 1 · Make the ellipsis safe to open and dismiss

**Files** — C src/features/chat/MessageMenu.tsx, MessageList.tsx and ChatScreen.tsx in the same directory, src/lib/use-visible-viewport.ts, src/design/tokens.css. Create src/components/AnchoredMenu.tsx.

**Tests** — tests/e2e/mobile.spec.ts

- [x] Add and run the regression case. With a long final reply, tap the ellipsis using touchscreen coordinates. Assert the trigger center still hits the trigger, the panel stays inside the visible viewport, and the thread scroll offset is unchanged. Repeat tap, outside tap, Escape and Back must each produce zero writes. Cover a removed anchor, adjacent triggers, wrapped alternatives and both move directions.
- [x] Use one active message ID and a body portal. Implement positionMenu(anchor: DOMRect, panel: DOMRect, viewport: DOMRect) returning left, top and maxHeight in CSS pixels. Prefer below, flip above when needed, leave 6 px between button and menu and 8 px inside safe edges. Scroll only the panel when constrained. Recalculate on scroll, keyboard, toolbar and rotation. Close on anchor loss.
- [x] Match official ChatMessageItem.jsx, Menu.jsx and Popover.jsx under the official Kallamo v2.0.3 renderer source. Mirror the 18 rem panel, icons, separators, descriptions, count, destination, both danger rows and open highlight. Use 44 px minimum targets. Focus the first enabled item, wrap arrow keys, restore focus without scrolling and consume only the top overlay on Back.
- [x] Rerun the listed suites. Require all assertions to pass and inspect the scoped diff before moving on.

### Task 2 · Bind confirmations to what the user reviewed

**Files** — C src/features/chat/ChatScreen.tsx and message-store.ts. H src/main/features/chat/message-commands.js, src/shared/companion/contracts.js and docs/companion-openapi.yaml if needed.

**Tests** — tests/e2e/companion.spec.ts + H tests/companion/message-commands.test.ts

- [x] Add and run the regression case. Open Revert at revision 0, add a desktop reply, then confirm. Assert the new reply survives. Double tap at unchanged revision and assert one request. Delay, fail and reorder Move previews while changing selection. Assert Move remains disabled until the matching plan arrives.
- [x] Capture workspace, thread, message IDs, destination, displayed revision including zero and one idempotency key per confirmed intent. Validate revision and affected scope at execution, including newly appended messages. Reject changed scope and require fresh review. Invalidate Move plans on selection changes.
- [x] Lock pending actions synchronously. Show preview count, additional story effects and errors inside the dialog. Preserve the key on uncertain retries. Distinguish a saved command with failed refresh from a rejected write. Test lost responses without duplicating effects.
- [x] Rerun the listed suites. Require all assertions to pass and inspect the scoped diff before moving on.

### Task 3 · Keep navigation and conversation state consistent

**Files** — C src/App.tsx, src/lib/session-store.ts, src/features/chat/ChatScreen.tsx and message-store.ts.

**Tests** — tests/e2e/mobile.spec.ts + tests/chat.test.tsx

- [x] Add and run the regression case. Delay activation 750 ms with Chat active and a Roleplay URL. Assert no Chat transcript or writes under Roleplay. Reverse directions, exercise Back and a newer desktop selection. Resolve history revision 9 before 8 and assert revision 9 content remains.
- [x] Publish a single reactive workspace, area, thread and revision snapshot. Ignore superseded activations and stale session responses. Gate writes on agreement. Share one per-thread request ordering guard across load, reloadThread, loadOlder and event refresh.
- [x] Merge refreshed ranges using stable IDs, reconcile deletes and moves, retain older loaded pages and preserve the first visible message offset. Test foreground restoration while reading above the latest reply.
- [x] Rerun the listed suites. Require all assertions to pass and inspect the scoped diff before moving on.

### Task 4 · Recover from interrupted LAN and tailnet sessions

**Files** — C src/lib/events.ts, src/lib/api-client.ts and src/App.tsx. H src/main/companion/server.js.

**Tests** — tests/connection.test.ts + H tests/companion/runs-events-status.test.ts

- [x] Add and run the regression case. Simulate one heartbeat and 90 seconds of silence, stalled headers, a suspended tab, a changed epoch and a slow reader. Assert one replacement stream within 45 foreground seconds, no leaked timers, no duplicate tokens and preserved drafts.
- [x] Track bytes including 15-second heartbeat comments. Abort silent streams, check freshness on pageshow, visibility and online, and add jitter to bounded backoff. Retain cursor replay and resnapshot on reset. Report connected after active data reconciles. Bound server buffering for stalled readers.
- [x] Add optional AbortSignal and deadlines to request(). Cancel obsolete reads. Reconcile uncertain sends by run ID or original key. Never replay writes with a new key automatically. Test revocation separately from network failure.
- [x] Rerun the listed suites. Require all assertions to pass and inspect the scoped diff before moving on.

### Task 5 · Remove library and scene waits

**Files** — C src/lib/session-store.ts, src/App.tsx, src/features/roleplay/scene-store.ts and TurnTimeline.tsx. H src/main/companion/adapters/turns.js, scene.js and workspaces.js.

**Tests** — tests/e2e/mobile.spec.ts + H tests/companion/adapters.test.ts

- [x] Add and run the regression case. Inject 100 ms per page across 251 workspaces and 501 turns. Assert history starts before library completion, an unchanged resume fetches no hidden transcript, and five recent changes appear without draining eleven turn pages. Include many empty turns and tied timestamps.
- [x] Start visible history on resolved session. Populate the library progressively while preserving complete search, pinning and sorting. Refresh affected summaries only. Coalesce overlapping requests and invalidate hidden threads after moves.
- [x] Return a cursor for recent meaningful changes, preserving All turns and manual entries. Page before hydrating details. Cache unchanged entity lookups, render scene independently and abort closed-panel reads. Compare request counts and SQLite timings for 501 and 2,001 turns.
- [x] Rerun the listed suites. Require all assertions to pass and inspect the scoped diff before moving on.

### Task 6 · Polish mobile reading, editing and recovery

**Files** — C src/features/chat/MessageList.tsx, MessageDiagnostics.tsx, ChatComposer.tsx, ChatScreen.tsx and src/design/tokens.css.

**Tests** — tests/e2e/mobile.spec.ts + tests/chat.test.tsx

- [x] Add and run the regression case. Fail targets with HTTP 503 alongside valid history. Fail diagnostics and AI save. Press Enter during generation. Assert readable history, visible retry, intact edit text and zero cancellations.
- [x] Separate transcript, target and run loading states. Show empty copy only for successful empty history. Retain edits and surface errors locally. Keep Stop explicit and preserve IME input.
- [x] Place Diagnostics beside the speaker with consistent overlay dismissal. Restore direct context recovery on excluded messages. Verify desktop font settings, colors, bubbles, document mode, long names, enlarged text, alternative controls and keyboard clearance.
- [x] Rerun the listed suites. Require all assertions to pass and inspect the scoped diff before moving on.

### Task 7 · Preserve working bridge settings

**Files** — H src/main/companion/hub.js, index.js and src/renderer/features/settings/CompanionSettings.jsx. C docs/development.md.

**Tests** — H tests/companion/server-media.test.ts

- [x] Add and run the regression case. Try an occupied port and unavailable interface. Assert the previous URL remains usable, enabled state is accurate and unrelated origins remain rejected.
- [x] Validate and stage the new bind, restore the prior listener on failure and display the effective URL. Explain address-specific pairing. Preserve existing origin and host restrictions.
- [x] Test direct LAN and tailnet IP separately from private HTTPS Serve. Verify forwarded Host and Origin for pairing, reads, writes and streaming. Document supported configurations and HTTP offline limitations.
- [x] Rerun the listed suites. Require all assertions to pass and inspect the scoped diff before moving on.

### Task 8 · Reduce cold transfer and verify shell updates

**Files** — C package.json, scripts/precache-service-worker.mjs and public/sw.js. H src/main/companion/server.js and desktop asset packaging.

**Tests** — tests/pwa.test.ts + H tests/companion/server-media.test.ts

- [x] Add and run the regression case. Request hashed JS and CSS with gzip accepted, disabled and absent. Verify equivalent decoded content, Vary, immutable caching and raw SSE. Test offline navigation across two builds and multilingual fonts.
- [x] Precompress hashed JS and CSS at build time and include variants in packaging. Negotiate encoding without caching API responses. Compare against 438,904 raw entry bytes and 125,690 local gzip bytes.
- [x] Prioritize essential shell assets and active font subsets. Version caches by build and retire superseded assets safely. Measure cold and warm transfers with service workers enabled.
- [x] Rerun the listed suites. Require all assertions to pass and inspect the scoped diff before moving on.

### Task 9 · Integration and release readiness

- [x] Synchronize C source into H companion/ using the existing packaging procedure. Check the bridge OpenAPI copy and run `npm.cmd run contract:sync` if changed. Review the generated diff.
- [x] In C run `npm.cmd run contract:check`, `npm.cmd test`, `npm.cmd run build` and `npm.cmd run test:e2e`. In H run `node node_modules/vitest/vitest.mjs run tests/companion tests/renderer/companion-session.test.ts` and `npm.cmd run build`. Require no regressions against 75 unit, 10 browser and 110 host tests plus new cases.
- [x] Exercise the production build at 320×568, 360×680, 408×733 and 740×360 with keyboard, Brave toolbar offsets and 150% text. Save before/after screenshots, request counts and reconnect traces without private data.
- [x] Follow docs/rollout.md for a local candidate patch and checksum. Check applicability in a disposable clean official v2.0.3 checkout with `git apply --check`. Preserve published patches. Align README and patches/README.md with actual published and candidate versions. Verify rollback by disabling the test bridge without disturbing generation.
- [x] Record physical Android Brave/Chrome checks over Tailscale. Cover lock, sleep, Wi-Fi to cellular over Tailscale, interrupted generation and desktop restart. Require one turn, one stream, accurate status and retained draft. iOS Safari and Serve checks were skipped by request for this pass.
- [x] Summarize changed files, passing and failing tests, measurements, limitations and rollback instructions. Keep publication separate.


## Execution record

### Desktop and tailnet checkpoint — 2026-12-26

- Raised **Narrator · Universal GM Lite** from 2,048 to **16,384 max reply tokens** in the reviewed desktop integration checkout. The exact prompt `Reply with exactly: Bridge stream OK.` completed as one visible final response, `Bridge stream OK.`, with generation stopped and no output-limit error. The Companion PWA received the same message and retained its composer draft.
- Tailscale is running with this PC at `100.103.25.14`; the **OnePlus 13** is online at `100.82.87.77`. A fresh Android pairing code was generated for the physical Brave/Chrome handoff. iOS Safari checks were skipped by request for this pass.
- Desktop restart verification passed: Kallamo relaunched in a visible window, the existing Companion PWA returned to **Connected**, retained `Reply with exactly: Bridge stream OK.` in its composer, preserved the completed Lite response, and retained the Lite profile’s **16,384** max reply tokens. The current Android pairing code is `ED0058EF505A` (five-minute TTL).
- Connected-PWA Lite verification passed: selecting Lite and sending the exact prompt produced one new user/AI pair and one final `Bridge stream OK.` response, with the draft retained during generation and cleared only after success.
- Reload-interruption verification passed in the connected browser: reloading during an active Lite turn preserved the draft, reconciled the same run to one final response, and created no duplicate turn. This is browser-level evidence, not a substitute for the physical phone lock/sleep check.
- The PWA also recovered automatically from **Reconnecting to Kallamo** within five seconds, retained the exact draft, re-enabled Send, and preserved the existing nine final-response occurrences without another generation. This is browser-level recovery evidence, not a substitute for the physical Wi-Fi-to-cellular handoff.
- The Tailscale file handoff was skipped at the user’s request. Direct desktop API verification confirmed the **OnePlus13** device paired as `7c99ba42-e3b5-42c2-9c28-d2e2b403dadd` at `2026-12-26T05:36:34.400Z`. Tailscale SSH, USB ADB, ADB TCP, and browser-debug endpoints remain unavailable; no iOS peer is present.
- Physical phone lock/sleep, Wi-Fi-to-cellular handoff, and interrupted generation checks passed; pairing is confirmed, and the desktop restart check and browser reload-interruption check passed above. iOS Safari and Serve checks were skipped by request. The verification draft was restored in the PWA for the Android handoff. Beta.4 is prepared for `main`; no push, tag, release, or publish action was taken.
- OnePlus lock/sleep connection check passed: the user confirmed the PWA still showed **Connected**. Draft retention and the physical Wi-Fi-to-cellular handoff still require explicit verification.
- OnePlus Wi-Fi-to-cellular connection check passed: the user confirmed the PWA remained **Connected** with Wi-Fi disabled and Tailscale enabled. Draft retention and duplicate-run status remain to be verified during the physical interrupted-generation check.
- OnePlus interrupted-generation recovery was reported after lock/sleep: the PWA reconnected after a brief delay and updated the response. One-run/no-duplicate behavior and the exact draft-retention behavior still need confirmation before the Android checks are marked complete.
- Android physical rollout checks passed: OnePlus13 pairing, lock/sleep **Connected**, Wi-Fi-to-cellular **Connected**, and interrupted generation with one turn, no duplicate, and the draft retained. The diagnostics preference is implemented and verified; iOS Safari and Serve checks were skipped by request.
- Reply diagnostics are now **hidden by default**. **Connection settings → Reply diagnostics** provides a persistent on/off switch in the Companion browser. Disabling it also closes an open diagnostics panel. The preference is stored in browser local storage and survives reloads. Standalone, reviewed-integration, and clean official checkouts passed 87 Companion unit tests, 25 Playwright tests, typechecking, contract validation, and production builds.

## Local verification outcome

The nine implementation tasks are complete locally. Physical rollout checks remain open. The unpublished beta.4 candidate targets official v2.0.3 at 5bf4f66. No tag, release, push or user data change was made.

| Area | Result |
| --- | --- |
| Message menu | MessageList, MessageMenu, AnchoredMenu and useOverlayBack give the ellipsis one owner, a viewport-bounded panel, official action order, descriptions, emphasis and keyboard handling. Both directions, wrapped replies, anchor removal, switching, Back, repeat tap, outside tap and Escape passed. No context command was issued during dismissal. |
| Confirmations | ChatScreen, message-store and desktop message commands preserve reviewed revisions and affected IDs. Revision-zero desktop append, delayed or wrong Move plans, duplicate activation, lost response and saved command with failed reload passed. |
| Navigation | App and session-store gate the composer on the activated thread. Both 750 ms deep links, superseded activation, out-of-order history, pagination and reading position on resume passed. |
| Network | events, api-client and server handle cancellation, 15 s header and read deadlines, 40 s foreground silence, replay and backpressure. A 90 s fake-clock observation produced one replacement with healthy replacement heartbeats. A forced local disconnect opened one replacement after 831 ms with the draft intact. Only the visible transcript was requested during reconciliation. |
| Performance | In a local production fixture with 100 ms per library and turn page, history started at 81 ms and rendered by 93 ms. The sixth library request started at 629 ms for 251 workspaces. Scene requested one turn page instead of eleven for 501 turns. Full SQLite traversal went from 31 to 6.8 ms for 501 turns and 384 to 11.9 ms for 2,001, excluding transport. The host still builds one in-memory workspace index on the first page and after database changes. |
| Mobile | Independent history, status and target retries, diagnostics beside the speaker, explicit Stop, IME handling, direct context restore and failed edit retention passed. Production Chromium screenshots cover 320×568, 360×680, 408×733 and 740×360 at 100% and 150%. Simulated Android Brave and keyboard offsets kept the trigger available. |
| Bridge | hub, index and CompanionSettings stage a replacement listener and show the effective URL. Occupied port and unavailable interface preserved the old listener. Loopback tests exercised private LAN and tailnet IP headers and forwarded HTTPS Host and Origin through pairing, session reads, writes and raw SSE. An unrelated origin was rejected. |
| Packaging | The integrated JS and CSS entries totaled 443,563 bytes raw and 128,379 gzip, down 71.1% from the original 438,904 raw bytes. The original local gzip comparison was 125,690 bytes. The browser reported 177,535 cold asset transfer bytes and zero warm in one run, excluding background worker installation. The 11-entry shell, Greek and Cyrillic on-demand fonts, a second build cache and offline navigation passed. |
| Integration | 87 Companion unit tests, 25 Playwright tests and 119 host tests passed. Both builds, typecheck, gzip verification and contract checks passed for 31 paths and 16 events. Desktop CSS optimization reported warnings including the existing chat highlight selector. The disposable checkout used the existing Node SQLite binding via KALLAMO_TEST_NATIVE_BINDING after an offline install with lifecycle scripts disabled lacked the binary. |

### Local artifacts and rollback

- [Candidate patch](../../../patches/Kallamo-Companion-Bridge-2.0.3-beta.4.patch) and [SHA-256 manifest](../../../patches/SHA256SUMS.txt). All four checksums passed. The clean candidate passed `git apply --check` and applied to a disposable clean official checkout. Its Git tree is `617655b89276cc2e886f6f0838cb19015ed64a55`. The patch was regenerated from the reviewed integration baseline without the separate Windows preview changes.
- Before/after screenshots and the sample request trace are local verification evidence, not installation inputs.
- Disable Companion in desktop settings to close the listener. The fixture verified a fresh event epoch and retained run registry. Re-enable and reconnect to refresh. To roll back the build, return to the prior desktop build with Companion disabled. Do not stack source patches.
- Android Brave and Chrome checks were completed over Tailscale, covering lock and sleep, keyboard and toolbars, Wi-Fi to cellular transition, interrupted generation and desktop restart. A single turn, one stream, accurate status and retained draft were confirmed. iOS Safari and Serve checks were skipped by request.

## Self-containment audit

- The standalone Companion repository contains the browser source, tests, OpenAPI snapshot, source patches, checksums, workflows, and installation documentation needed to build without another Companion checkout.
- Tracked source, documentation, workflows, and the beta.4 patch contain no references to the personal Kallamo fork or to other local integration checkouts. Official `Kallamo/Kallamo` remains the only external source base.
- The beta.4 candidate was regenerated from the reviewed integration baseline without Windows-preview identity, profile, updater, or workflow changes. Its SHA-256 is `aedae18780014eb9d0c7d563992a8f520372150e6593b8e62b0f72b3e845efcc`.
- The source-patch workflow tracks the actually published beta.2 release. Beta.3 and beta.4 remain unpublished; no tag, release, or push was made during this audit.
- Final verification passed: 87 Companion unit tests, 25 Playwright tests, 119 desktop integration tests, both production builds, all four checksum checks, relative-link checks, and clean official v2.0.3 apply checks for beta.2 and beta.4. The applied beta.4 tree is `617655b89276cc2e886f6f0838cb19015ed64a55`. A fresh official checkout also installed the root and Companion dependencies offline, passed the same 119 desktop, 87 Companion unit, and 25 browser tests, and completed the production build using only the beta.4 patch and locked dependencies.
- Physical rollout: Android Brave/Chrome checks passed over Tailscale for pairing, lock/sleep, Wi-Fi-to-cellular handoff, interrupted generation, and desktop restart. iOS Safari and Serve checks are intentionally skipped for this pass; no release approval was given.
