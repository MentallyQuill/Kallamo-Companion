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
