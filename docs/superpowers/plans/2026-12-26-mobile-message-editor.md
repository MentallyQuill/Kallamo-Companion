# Companion mobile message editor implementation plan

**Goal** Give both authors one full-screen writing surface with Cancel and Save below the text.

**Architecture** Keep the chat mounted. MessageList owns one selected message and MessageEditor owns its temporary text. ChatScreen uses the existing message-store editMessage command for both roles. React, native dialog and textarea, theme tokens and useVisibleViewport provide focus, isolation and keyboard sizing.

- [x] In tests/e2e/mobile.spec.ts require a dialog after tapping either Edit action. Check native focus, overflow, unchanged composer, immediate cancellation, failed save and retry. Run the mobile tests against the old implementation to establish failure.
- [x] In src/features/chat/ChatScreen.tsx remove the composer edit branch and historyEdit send path. In MessageList.tsx replace inline editing with one selected message. Never send or regenerate on save.
- [x] Add src/features/chat/MessageEditor.tsx. Focus on mount, isolate the scrolling field, follow viewport changes and keep two themed actions below it. Await successful persistence before closing. Keep failed text selectable with a short inline alert.
- [x] Run Playwright mobile coverage, TypeScript and production build. Check scroll position, draft retention and exact saved content.

Verified with 87 unit tests, 22 mobile browser tests and a production build. Both editor cases passed again after adding retry assertions.

Manual follow-up (device unavailable) — On a physical phone check keyboard activation and dismissal in portrait and landscape.
