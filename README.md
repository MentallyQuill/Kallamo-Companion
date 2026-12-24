# Kallamo Companion

Browser-based companion PWA for the Kallamo desktop application. Kallamo remains the owner of workspaces, SQLite, AI profiles, model calls, and Narrative State.

## Setup

```bash
npm install
npm run contract:sync
npm run dev
```

The Vite server proxies `/api` to `127.0.0.1:47343`. Enable **Settings → About → Kallamo Companion → Enable Companion bridge** in desktop Kallamo, then use **Pair new device** and enter the code in this app.

## LAN and Tailscale

Open `http://<kallamo-host-lan-or-tailscale-ip>:47343` on the paired device. The bridge binds to loopback by default; enable the desired LAN/Tailscale bind address in Kallamo's companion settings or bridge configuration. Use Tailscale Serve or another HTTPS endpoint for installable PWA behavior.

## Verification

```bash
npm test
npm run typecheck
npm run build
npm run contract:check
npm run test:e2e
```

The Playwright spec mocks the bridge API and covers pairing, chat, scene inspection, and offline draft preservation. Run it with Chromium installed (`npx playwright install chromium`).

## Expansion

The API client and event client are transport adapters. A native shell can wrap this PWA without changing workspace or narrative behavior. Writing, Worldbuild, Memory, Files, Configuration, attachments, and review actions remain capability-gated phases.
