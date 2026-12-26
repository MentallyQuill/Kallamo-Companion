<a href="https://github.com/MentallyQuill/Kallamo-Companion/releases/tag/companion-v2.0.3-beta.8"><img src="docs/assets/companion-banner.webp" width="100%" alt="Companion, a community project for Kallamo. A traveler lifts a lantern across the water from the Sunken Abbey." /></a>

<p align="center">
  <a href="https://github.com/MentallyQuill/Kallamo-Companion/releases/tag/companion-v2.0.3-beta.8"><b>Get the source patch</b></a>
  &nbsp;·&nbsp;
  <a href="#connect-your-phone">Setup</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/Kallamo/Kallamo">Kallamo</a>
  &nbsp;·&nbsp;
  <a href="https://discord.com/invite/CE4C9JRS9H">Discord</a>
</p>

<p align="center">
  <a href="https://github.com/MentallyQuill/Kallamo-Companion/releases/tag/companion-v2.0.3-beta.8"><img src="https://img.shields.io/badge/source_patch-beta_8-FBCB2D?style=flat-square&amp;labelColor=011419" alt="Companion source patch beta 8" /></a>
  <a href="https://github.com/MentallyQuill/Kallamo-Companion/actions/workflows/check.yml"><img src="https://img.shields.io/github/actions/workflow/status/MentallyQuill/Kallamo-Companion/check.yml?branch=main&amp;style=flat-square&amp;label=tests&amp;labelColor=011419&amp;color=1f4b5a" alt="Companion browser tests" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPLv3-1f4b5a?style=flat-square&amp;labelColor=011419" alt="AGPLv3 license" /></a>
</p>

**Companion lets you use [Kallamo](https://github.com/Kallamo/Kallamo) from your phone’s browser—across Chat, Roleplay, Writing, Worldbuild, Memory, Files, and Configuration.** Open a story, take your next turn, read and edit chapters, triage Worldbuild updates, manage memory and files, and tune workspace settings while your PC runs Kallamo and talks to the AI model you chose.

The **bridge** connects your phone to the desktop app over home Wi-Fi or Tailscale. Keep Kallamo open on your PC. There’s nothing to install on your phone.

## What’s new in beta.8

- **All five remaining workspaces unlocked on mobile.** Added mobile-optimized views and desktop bridge adapters for **Writing**, **Worldbuild**, **Memory**, **Files**, and **Configuration**, with capability-gated fallback for older bridges and live SSE synchronization.
  - **Writing:** Fluid Read Mode (with a Dark Reader / Chapter Paper toggle), explicit Edit Mode with formatting helpers, Chapter & Folder drawer, inline pending AI suggestion accept/reject, tappable Worldbuild entity links, and Notes, Analyses, Directives, and Word Goal sheets.
  - **Worldbuild:** Searchable Field Guide with type filters, capped-indent Location Tree, Entity Detail sheets with tap-to-reveal spoilers, AI policy switcher, Connections/Inventory/Knowledge tabs, Calendar timeline, Facts CRUD, and a step-through **Review Queue** linked directly from the Roleplay Scene panel.
  - **Memory:** Always-on token budget bar, mode filters (`Always on`, `Searchable`, `History`), instant enable/disable toggles, Note Editor, Searchable File Chunk Inspector, Archived Summary Recap & Transcript viewer, and a **Recall Test** sheet.
  - **Files:** Grid/List workspace gallery with full category filters (including Audio), phone file/photo **Upload** with optional Memory indexing, pin/download/delete actions, and mobile previewing over signed HTTP `Range` streaming.
  - **Configuration:** Grouped mobile summary hub with inline Experience Mode switching and focused drill-downs for Profiles & Workflows, Context & Memory, Roleplay & Narrative State (policies, entity creation rules, pending approvals), Writing Desk, and Workspace Appearance.
- **Redesigned top-anchored workspace switcher.** Tapping the workspace header now opens a clean vertical dropdown right under the header bar listing `Chat`, `Roleplay`, `Writing`, `Worldbuild`, `Memory`, `Files`, and `Configuration` using Kallamo’s bespoke desktop workspace icons.

## Install from official Kallamo source

**Use the [beta.8 patch](patches/Kallamo-Companion-Bridge-2.0.3-beta.8.patch) on main for these features.** It includes the desktop bridge, browser app, tests, dependency lockfiles and build tools. The only other source you need is official [Kallamo v2.0.3](https://github.com/Kallamo/Kallamo/tree/v2.0.3). No separate fork, release download or running web server is required.

This is a source build. It uses Kallamo’s normal data profile, so **back up your library first**. Use Git, Node.js 24 and npm 11. Start in an empty parent directory. If you already have Companion, use its current main checkout alongside the fresh Kallamo source and skip the first command.

```sh
git clone --branch main https://github.com/MentallyQuill/Kallamo-Companion.git
git clone --branch v2.0.3 https://github.com/Kallamo/Kallamo.git kallamo-source
node Kallamo-Companion/scripts/verify-patch.mjs kallamo-source
```

Stop if verification fails. The verifier checks the [checksum](patches/SHA256SUMS.txt), official commit, clean working tree and patch applicability. Apply **only this patch** and review the staged changes.

```sh
cd kallamo-source
git apply --index ../Kallamo-Companion/patches/Kallamo-Companion-Bridge-2.0.3-beta.8.patch
git diff --cached --stat
git diff --cached
```

After review, install dependencies and launch the desktop app. The first build needs internet access for dependencies. `npm start` builds both apps before opening Kallamo.

```sh
npm ci
npm --prefix companion ci
npm start
```

Continue to [Connect your phone](#connect-your-phone). For single-file installation, tests and rollback, see the [source guide](docs/source-installation.md). The [beta.8 prerelease](https://github.com/MentallyQuill/Kallamo-Companion/releases/tag/companion-v2.0.3-beta.8) includes the standalone patch and checksum file. Never stack patches.

## A turn in The Drowned Bell

Three adventurers wade into a flooded abbey. Four faces look up from the water. Your reflection holds a brass key. Your hand is empty.

*Tap a screenshot to see this sample adventure up close.*

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/assets/workspaces.webp"><img src="docs/assets/workspaces.webp" width="100%" alt="The workspace list shows The Drowned Bell with its location, the Sunken Abbey, and a Continue button." /></a>
      <p><b>Find your story</b><br />Search by title or location. Try “abbey” to find this story, or tap <b>Continue</b> to return to your latest one.</p>
    </td>
    <td width="50%" valign="top">
      <a href="docs/assets/roleplay.webp"><img src="docs/assets/roleplay.webp" width="100%" alt="Bram warns the party to count their reflections. The player types, “I ask the fourth one its name.”" /></a>
      <p><b>Take your turn</b><br />Send a message, edit either message, or regenerate the latest reply. Your desktop font and dialogue colors carry over.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/assets/scene.webp"><img src="docs/assets/scene.webp" width="100%" alt="The Scene panel lists three characters and records that the brass key passed to Mira’s reflection on turn 42." /></a>
      <p><b>Check the scene</b><br />Switch players, change locations or adjust who’s present. Open a turn to see what changed, right down to who has the key.</p>
    </td>
    <td width="50%" valign="top">
      <a href="docs/assets/connection.webp"><img src="docs/assets/connection.webp" width="100%" alt="Mira’s phone is connected. The panel shows desktop appearance settings and a Disconnect button." /></a>
      <p><b>Your connection</b><br />Tap the gear to check your settings or disconnect a shared phone.</p>
    </td>
  </tr>
</table>

## Connect your phone

Build the patched official Kallamo source first. Then open **Settings → About → Kallamo Companion** in that app to configure and pair your phone.

<img src="docs/assets/pairing.webp" width="100%" alt="The phone’s Pair this browser screen asks for a one-time code and lets you name the device." />

1. **On your PC**, open the patched Kallamo app. Go to **Settings → About → Kallamo Companion**.
2. **Choose your connection.** Enter your PC’s Wi-Fi or Tailscale IP address under **LAN / Tailscale bind address**. Keep port `47343`, click **Save bind**, then turn on **Enable Companion bridge**.
3. **On your phone**, join the same Wi-Fi or Tailscale network. Open the address in your browser. For example, if your PC’s address is `192.168.1.25`, open `http://192.168.1.25:47343/`.
4. **Pair once.** Click **Pair new device** on your PC. Enter the code on your phone within five minutes and tap **Pair and connect**. Bookmark the page for next time.

Use trusted Wi-Fi or Tailscale. Plain HTTP doesn’t encrypt your traffic. Never forward the bridge port through your router.

For a first session, open an included roleplay example or import a copy of your library. Set up a model in the desktop app before asking for a reply. Advanced structural tools (Entity Templates, print page setup/PDF pagination, bulk merges, and global API/Library settings) stay in desktop Kallamo.

### If you get stuck

<details>
<summary><b>Where do I find my PC’s Wi-Fi address?</b></summary>

On Windows, open **Settings → Network & internet → Wi-Fi**, open the properties for your connected network and look for **IPv4 address**. The default bridge address, `127.0.0.1`, works only on the PC itself.

</details>

<details>
<summary><b>The page won’t open or the code expired</b></summary>

Check that the PC is awake, the beta is open and the bridge is enabled. Confirm the address and port match what you saved. If Windows asks about firewall access, limit it to your trusted private network.

Click **Pair new device** for a fresh code. A new code replaces the old one. Changing the address, port or browser requires pairing again.

</details>

<details>
<summary><b>What can a paired phone access?</b></summary>

A paired browser can read and edit beta workspaces and make requests through your configured model. Provider keys stay on the PC. Your browser saves a device token and may cache workspace summaries.

If you lose a device, open **Paired devices** in the desktop Companion settings and click **Revoke**.

</details>

## Community

Join the [Kallamo Discord](https://discord.com/invite/CE4C9JRS9H) or [report a Companion issue](https://github.com/MentallyQuill/Kallamo-Companion/issues). When reporting a problem, include your phone, browser and beta version. Leave out private stories, addresses and pairing codes.

## For developers

This repository contains the browser app and the reviewed source patch. The [source-installation guide](docs/source-installation.md) is the primary developer path. Official Kallamo source comes from [Kallamo/Kallamo](https://github.com/Kallamo/Kallamo); no separate Kallamo fork is required.

[Build and test Companion](docs/development.md) · [Patch contents and checksums](patches/README.md) · [Bridge API](docs/companion-openapi.yaml) · [Release guide](docs/rollout.md)

## License

Companion is an independent community project licensed under the [GNU AGPLv3](LICENSE). Kallamo and its logo belong to the original project’s creator.
