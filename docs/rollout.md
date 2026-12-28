# Companion rollout and rollback

1. Copy the bridge’s `docs/companion-openapi.yaml` into `docs/`. Run `npm run contract:sync`, review the diff and run `npm run contract:check`.
2. Enable the bridge in visible Kallamo settings. Pair one browser and verify health/capabilities.
3. Update the source snapshot in the desktop checkout and build the preview as described in its bridge guide.
4. Verify phone layout, chat streaming, scene/cast editing, reconnect, and offline drafts over LAN and Tailscale.
   - Open the reply target picker. Confirm the keyboard stays closed until you tap Search, then filter and select a profile.
   - Read halfway through a long streaming reply. Confirm the same text stays in view on completion and **New reply** holds for five seconds before fading. Check that the borderless label and chevron scale with interface size independently of reading size. Repeat and tap the arrow to jump to the end.
   - In the desktop layout, turn off **Settings → Appearance → Christmas look** and reload. Check that snow and lights stay off. Re-enable it and confirm the individual choices return.
   - Check Roleplay with a long thread, a multiline message and a location without artwork. Open Inventory from the collapsed rail.
   - Use a test connection to fetch, add and remove models. Verify the connection URL and credentials stay on the host.
   - Start a reply (including after a regenerated turn with deferred Narrative State), click **Stop** mid-model-call, and immediately edit or click **Regenerate** on the trailing user message. Confirm generation stops cleanly and the new reply starts without a `generation_in_progress` lockup.
   - Confirm browser tabs show the Kallamo favicon on both `/` and `/desktop/index.html`.
   - Toggle browser spell check in the composer. Reload and check the same preference in Companion settings, message edits and Writing Desk. Verify that another browser keeps its own preference.
   - Edit a long message with straight and curly quotes, guillemets and dialogue dashes. Toggle each marker in Appearance and check alignment while scrolling.
   - On the player card, use **… → Change player** and search by alias. Use **Remove player control** and confirm the former player stays in the cast until you choose **Remove from scene**.
   - From Roleplay settings, open Library and return to the same tab. Go to Workspaces and reopen the story. It should open on Roleplay. Disable Roleplay and repeat to check that Chat opens.
5. Roll back by disabling `companion.bridge.enabled` in Kallamo. The listener closes without cancelling generation or changing workspace data. Re-enable to create a new event epoch and resynchronize browsers.

6. Regenerate the source patch against the exact official Kallamo tag using the reviewed integration changes and the complete `companion/` snapshot from this repository. Keep the separate Windows preview changes out of the patch. Update `patches/SHA256SUMS.txt` and the compatibility table in `patches/README.md`. Update the changelog, source guide, development guide and source-patch workflow. Keep the main README version-agnostic and link to the Releases page. Run `node scripts/verify-patch.mjs <clean-kallamo-directory>`.
7. Test `git apply --check`, the bridge/renderer tests, Companion tests, the OpenAPI contract check, and the production build from a fresh official checkout.
8. Enable immutable releases for the Companion repository, push the release tag, and create a prerelease with the patch and checksum as assets. GitHub generates the native signed release attestation when the immutable release is published. The `Source patch` workflow also validates the patch and attests both assets. Verify the downloaded patch with:

   ```sh
   gh release verify-asset companion-v2.0.3-beta.18 Kallamo-Companion-Bridge-2.0.3-beta.18.patch --repo MentallyQuill/Kallamo-Companion
   ```

Contract changes are additive within `/api/v1`. Deprecated routes remain for one companion release cycle. Check paired browsers after updating and reload older tabs before testing the new desktop layout.
