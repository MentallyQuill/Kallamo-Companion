# Kallamo Companion 2.0.3-beta.19

## Shared drafts

Start a reply on your phone and finish it on your computer. Unsent text follows the same Chat or Roleplay thread across Kallamo and paired Companion browsers. Sending clears the corresponding draft.

- **Shared drafts is on by default.** Settings → Companion controls sharing for the host and all paired browsers. The host saves unsent text locally. Attachments stay on the originating device.
- Tap the cloud on mobile or hover on desktop to check status. A slashed cloud means your changes are local while disconnected.
- If two copies differ, open the amber cloud to compare them. Choose **Use shared** or **Replace shared with mine**.
- Small changes transfer as edits where possible. The bridge recovers from missed updates and lost acknowledgements.

## Installation

Back up your library. Apply `Kallamo-Companion-Bridge-2.0.3-beta.19.patch` to a clean checkout of official Kallamo `v2.0.3`. This cumulative patch includes the previous betas. Never stack patches. Follow the [installation guide](https://github.com/MentallyQuill/Kallamo-Companion/blob/companion-v2.0.3-beta.19/docs/source-installation.md) for verification, building and rollback.

Patch SHA-256 `5edf906a344844b2748ccad8300d657f6922dcb3afb0d96974a0bfb8f686af94`

---

# Kallamo Companion 2.0.3-beta.18

## Editing, player controls and desktop navigation

- Turn on **Browser spell check** in the composer or Companion settings. The icon brightens when enabled. Each browser remembers its choice for chat, message edits and Writing Desk. Spell check starts off.
- See dialogue colors while editing desktop messages. Appearance controls which markers are highlighted. Mixed straight and curly double quotes work in both edited and saved messages.
- Open **…** on the desktop player card to **Change player** by name or alias. **Remove player control** keeps the character in the scene. Their cast menu offers **Remove from scene** separately.
- Reopening a workspace from Workspaces now takes you to Roleplay or Chat. Returning from Library preserves the tab you came from. Roleplay settings wait for scene data before scrolling to the requested section.

## Installation

Back up your library. Apply `Kallamo-Companion-Bridge-2.0.3-beta.18.patch` to a clean checkout of official Kallamo `v2.0.3`. This cumulative patch includes the previous betas. Never stack patches. Follow the [installation guide](https://github.com/MentallyQuill/Kallamo-Companion/blob/companion-v2.0.3-beta.18/docs/source-installation.md) for verification, building and rollback.

Patch SHA-256 `4c9c4c64e64e24a8aea75c9d3131f92fcabf8f8b463e38c08a50a74631495e2a`

---

# Kallamo Companion 2.0.3-beta.17

## Reliable Stop, Edit & Regenerate

- **Stop mid-call without lockups.** Stopping a reply now aborts in-flight deferred Narrative State passes and retrieval briefs instead of leaving the host busy, and immediately clears the active run lock so an edit or regeneration right after Stop is no longer rejected as already in progress.
- **Reliable desktop cancellation.** Companion Desktop tracks active runs across SSE events and resyncs, falls back to a registered `cancel-generation` desktop action if Stop is clicked before the run ID arrives, and orders any pending cancel before the next send. Late events from a stopped run can no longer flip the UI back into a generating state.
- **Regenerate unanswered turns.** When a stopped or failed turn leaves your last message without a reply, a **Regenerate** button appears directly on that message and editing it allows regenerating without changing the text. Failed edits and regenerations now surface the host error message instead of silently failing or showing an error on manual Stop.
- **Kallamo favicon.** Added `favicon.ico` and favicon links to both the Companion shell and the desktop renderer so browser tabs and bookmarks display the Kallamo icon.

## Installation

Back up your library. Apply `Kallamo-Companion-Bridge-2.0.3-beta.17.patch` to a clean checkout of official Kallamo `v2.0.3`. Never stack patches. The [installation guide](https://github.com/MentallyQuill/Kallamo-Companion/blob/companion-v2.0.3-beta.17/docs/source-installation.md) covers verification, building and rollback.

Patch SHA-256 `c5eb7de23404f058ee99a98a0c7e1f73b355abb610ef85636ba34ec219341403`

---

# Kallamo Companion 2.0.3-beta.16

## Desktop Companion

- Open the shared Kallamo desktop interface in a paired browser. Choose Auto, Desktop or Mobile for each browser.
- Manage models on existing connections. Fetch supported model lists, add IDs manually and remove entries. Provider setup and credentials stay on the Kallamo computer.
- Adjust AI roles, generation, retrieval, embeddings, diagnostics and appearance. Christmas look now stays off after reloading without clearing individual decoration choices.
- Roleplay messages stop above the opaque composer. Locations without artwork use the map pin in the collapsed sidebar.
- Both browser layouts request that Dark Reader leave Kallamo’s colors unchanged.

## Installation

Back up your library. Apply `Kallamo-Companion-Bridge-2.0.3-beta.16.patch` to a clean checkout of official Kallamo `v2.0.3`. Never stack patches. The [installation guide](https://github.com/MentallyQuill/Kallamo-Companion/blob/companion-v2.0.3-beta.16/docs/source-installation.md) covers verification, building and rollback.

Patch SHA-256 `674d65395a420883bb290d3e8c60532125a87cff2baa4c89ad4b15ed515ffe71`

---

# Kallamo Companion 2.0.3-beta.15

## A quieter New reply indicator

- The **New reply** label and down arrow now sit above the composer without a bubble, border or shadow. A subtle gradient softens the conversation behind them.
- The label and arrow scale with **Interface size**. Changing your reading text size leaves the control unchanged. The tap area stays at least 48 pixels tall.
- The cue fades in over 250 ms, stays fully visible for five seconds, then fades out over 500 ms. Reduced motion skips the animation. Tap the cue to jump to the end of the reply.

## Installation

Apply `Kallamo-Companion-Bridge-2.0.3-beta.15.patch` to a clean checkout of official Kallamo `v2.0.3`. Never stack patches. The [installation guide](https://github.com/MentallyQuill/Kallamo-Companion/blob/companion-v2.0.3-beta.15/docs/source-installation.md) covers verification, building and rollback.

Patch SHA-256 `1030a06f73d438795f836cd7db9fc0f26146ac25ee1a0fbf13328e71b0c5db93`

---

# Kallamo Companion 2.0.3-beta.14

## Chat improvements

- **Keep your place in long replies.** Chat follows a streaming reply until its beginning reaches the top of the screen. You can read at your own pace without jumping to the end when the reply finishes.
- **Jump to the latest text.** When a reply finishes below your view, an accent-colored **New reply** arrow appears above the composer. It stays fully visible for five seconds before fading. Tap it to jump to the end, or scroll there to dismiss it.
- **Find a reply profile.** Tap the current profile to open a list anchored to the button. Select a profile or workflow directly, or tap the search field to bring up the keyboard and filter the list.
- **Switch between replies.** Previous and next buttons now sit alongside the other message actions without a surrounding border.

## Installation

Apply only `Kallamo-Companion-Bridge-2.0.3-beta.14.patch` to a clean checkout of official Kallamo `v2.0.3`. Never stack patches. Follow the [installation guide](https://github.com/MentallyQuill/Kallamo-Companion/blob/companion-v2.0.3-beta.14/docs/source-installation.md) to verify and build the app.

Patch SHA-256 `19a84b224251d0c48a5c1f3f24a8640664e2622a82d13f75b93a72c1d679d6d6`
