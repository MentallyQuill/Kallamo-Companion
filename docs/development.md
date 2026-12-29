# Developing Companion

[Back to Companion](../README.md) · [Source installation](source-installation.md) · [Bridge API](companion-openapi.yaml) · [Rollout and rollback](rollout.md)

Browser-based companion PWA for the Kallamo desktop application. Kallamo remains the owner of workspaces, SQLite, AI profiles, model calls, and Narrative State.

## Local setup

Use Node 24. The checked-in OpenAPI snapshot makes this project buildable independently. To compare with another checkout, run `npm run contract:check -- --contract path/to/companion-openapi.yaml`.

```bash
npm ci
npm run contract:check
npm run dev
```

The Vite server proxies `/api` to `127.0.0.1:47343`. Enable **Settings → App → Companion → Enable Companion bridge** in desktop Kallamo, then use **Pair new device** and enter the code in this app.

## Official Kallamo source patch

The supported integration target is official Kallamo `v2.0.3` at `5bf4f66fa11f0a80458a407d224604f9e70e4d8c`. The reviewed patch and its checksum are in `patches/`. Follow [Source installation](source-installation.md) to verify the included beta.19 patch, apply the staged diff to a clean official checkout, and run the complete bridge and browser build.

The patch contains only the integration diff and the `companion/` browser source. Do not add a second Kallamo checkout, `node_modules/`, or `dist/` to the patch repository.

## Desktop browser integration

The standalone Vite project provides the browser shell and mobile layout. For the shared desktop renderer, build the patched Kallamo checkout. Its build runs `tools/build-desktop-preview.mjs` to compile the renderer with `companion/src/browser-preload.js`, inject the Kallamo favicon links, and serve it under `/desktop/`. A paired browser checks the bridge capabilities before opening that layout.

The authenticated `/api/v1/desktop/rpc` route accepts only registered actions (including `cancel-generation` as a fallback when Stop is triggered before a run ID arrives over SSE). Keep the action list in `src/shared/companion/desktop-actions.json` aligned with the handlers. Settings changes use a field-by-field patch. Model discovery takes a connection ID and reads credentials on the host. Model saves compare the prior list before updating only the models column.

For a quick integration check, install Playwright Chromium in the embedded Companion project, build Kallamo and run `node tools/check-desktop-preview.cjs` from the Kallamo root. The check uses an isolated workspace, an in-memory database and a simulated provider.

### Desktop navigation checks

The official renderer defines the workspace destination. A workspace card sends one selection with the workspace ID, area and conversation thread. A Roleplay workspace opens its story and a standard workspace opens Chat. The Writing Desk and Worldbuild shortcuts keep their explicit destinations. Library keeps its origin locally so Back can return to the open workspace tab.

After building the patched Kallamo checkout, run the following from its root.

```sh
cd companion
npx playwright install chromium
cd ..
node tools/check-desktop-navigation.mjs
```

The test runs the official and Companion production renderers in Chromium with the same simulated data. It compares navigation, control labels and positions at 1100 and 1440 pixels wide and delays Companion’s Roleplay response to exercise loading behavior. It does not use a paired library.

## LAN and Tailscale

The bridge binds to loopback by default. Set the desired LAN or Tailscale bind address in Kallamo's Companion settings. Use Tailscale Serve or another HTTPS endpoint for installable PWA behavior.

Open `http://<kallamo-host-lan-or-tailscale-ip>:47343` on the phone and enter the pairing code. Tap the pencil to change the suggested device name if needed. Companion uses the browser address automatically. A different host, port or protocol has its own pairing, so bookmark the address you use most often.

Once paired, tap the settings gear to see connection status, this browser’s pairing info, and appearance settings inherited from desktop Kallamo. **Rotate key** replaces this browser’s access key. **Disconnect** revokes access and requires a new code to reconnect. Manage other devices in desktop Kallamo under **Settings → App → Companion**.

## Workspaces

**Recent** shows the last updated workspace once at the top. **Name** switches to an alphabetical list. Desktop pins come first in the list. Search matches titles, workspace IDs and current scene locations. A Roleplay workspace opens its story thread, and a Standard workspace opens Chat.

The list uses the current location artwork when available, then the workspace cover, then Kallamo’s title-based contour pattern. Message counts include both threads, matching the desktop dashboard.

## Mobile chat

Tap the workspace title to switch areas or change experience mode. **Scene** opens the scene and changes panel. The message history scrolls separately from the composer, which follows the visible viewport as browser controls and the keyboard move.

The Roleplay sidebar shows the current location, cast and five recent entries with changes. Tap the status row for individual processing stages, or a turn to inspect its changes. **All turns** includes turns without changes. **Add** searches names and aliases. Each character’s **…** menu changes presence or removes them from the scene.

Desktop appearance settings control chat fonts, size, accent, blur, document or bubble layout, dialogue markers and color, code theme and line numbers. Workspace settings control message opacity. Companion bundles the three desktop font families locally. It refreshes display settings on connection, resynchronization and desktop preference events. The browser does not save a separate theme.

Reply details are hidden by default. Open **Connection settings** and toggle **Reply details** to show token and context details on AI replies. The preference is stored in this browser and persists across reloads.

## Verification

```bash
npm test
npm run typecheck
npm run build
npm run contract:check
npx playwright install chromium
npm run test:e2e
```

The browser tests use a simulated bridge and cover pairing, chat, mobile layout, scene inspection and offline drafts. Playwright starts its own local server unless you set `COMPANION_URL`.

The app restores workspace and area routes from browser history. Each tab shares one live event stream between navigation, chat and the scene panel. Reconnects use the latest event ID, and a bridge restart triggers a fresh snapshot. The scene panel loads characters, locations and turn history when opened. The service worker caches the app shell and icons, while `/api/` requests always bypass the cache.

## Current limits

Provider credentials, connection setup, engine installation, backups and manual re-indexing require the installed app. The desktop browser can edit model lists on existing connections. The mobile layout offers a smaller settings panel.

## Local and private connections

Use the address shown in Companion settings. Pair separately for each scheme, hostname and port. Browser storage keeps drafts and device tokens per origin. A failed address change keeps the existing listener and settings. Use a different port when switching between overlapping wildcard and specific binds.

- On a trusted LAN, bind to the computer’s private interface and use that IP and port on the phone.
- For direct tailnet access, bind to the Tailscale IP and open that address from a device on the same tailnet.
- For private HTTPS Serve, use a tailnet IP bind and a private reverse proxy that preserves the matching HTTPS Host and Origin under the machine’s .ts.net name. A loopback-only bind rejects a forwarded tailnet Host. A proxy that rewrites Host to localhost while preserving a different Origin will also fail. Keep the proxy private and test pairing, session writes and the unbuffered event stream before relying on it.
- Remote HTTP origins do not provide service-worker offline navigation. Use HTTPS for the installable shell. Plain HTTP does not encrypt the browser request itself. Never expose the bridge through public port forwarding.

Disable Companion in desktop settings to close its sockets. Existing generation continues on desktop. Re-enable and reconnect to refresh the active session.

## Shared draft synchronization

Run `node tools/test-shared-drafts.mjs` with Node 24 from the patched Kallamo root. This exercises paired HTTP clients, native updates, delayed writes, lost acknowledgements and offline edits.

The authenticated `POST /api/v1/draft` route and desktop IPC use the same host store. Each draft has a workspace and thread key. Writes include the last known revision and sharing epoch. A stale write returns the current copy for comparison. Small edits can use a single replacement with UTF-16 offsets. The ephemeral `draft.changed` event carries a key and revision or an empty settings hint. It carries no draft text and does not advance the replay cursor. Clients reconcile on reconnect and periodically check for missed changes.
