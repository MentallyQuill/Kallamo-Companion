<a href="https://github.com/MentallyQuill/Kallamo-Companion/releases"><img src="docs/assets/companion-stillwater.webp" width="100%" alt="Kallamo Companion. A Bridge For Taking Your Stories Mobile · LAN or Tailscale. A traveler stands between two lanterns at the start of a stone bridge leading to a moonlit abbey." /></a>

<p align="center">
  <a href="https://github.com/MentallyQuill/Kallamo-Companion/releases"><b>Get the source patch</b></a>
  &nbsp;·&nbsp;
  <a href="#connect-your-phone">Setup</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/Kallamo/Kallamo">Kallamo</a>
  &nbsp;·&nbsp;
  <a href="https://discord.com/invite/CE4C9JRS9H">Discord</a>
</p>

<p align="center">
  <a href="https://github.com/MentallyQuill/Kallamo-Companion/releases"><img src="https://img.shields.io/badge/source_patch-releases-FBCB2D?style=flat-square&amp;labelColor=011419" alt="Companion source patch releases" /></a>
  <a href="https://github.com/MentallyQuill/Kallamo-Companion/actions/workflows/check.yml"><img src="https://img.shields.io/github/actions/workflow/status/MentallyQuill/Kallamo-Companion/check.yml?branch=main&amp;style=flat-square&amp;label=tests&amp;labelColor=011419&amp;color=1f4b5a" alt="Companion browser tests" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPLv3-1f4b5a?style=flat-square&amp;labelColor=011419" alt="AGPLv3 license" /></a>
</p>

**Companion lets you use [Kallamo](https://github.com/Kallamo/Kallamo) from a desktop or mobile browser across Chat, Roleplay, Writing, Worldbuild, Memory, Files, and Configuration.** Open a story, take your next turn, read and edit chapters, triage Worldbuild updates, manage memory and files, and tune workspace settings while your PC runs Kallamo and talks to the AI model you chose.

The **bridge** connects your browser to the desktop app over home Wi-Fi or Tailscale. Keep Kallamo open on your PC. There’s nothing to install on your phone.

## Install from official Kallamo source

**Back up your library first.** Companion uses Kallamo’s normal data profile. The source patch includes the desktop bridge, browser app, tests and build tools.

1. Get the patch and checksum from [Releases](https://github.com/MentallyQuill/Kallamo-Companion/releases), or use the patch included in this repository.
2. Follow the [source installation guide](docs/source-installation.md) to match the patch to a clean checkout of official Kallamo, verify it and build the app. Never stack patches.
3. Open Kallamo and [connect your phone](#connect-your-phone).

> **Prefer automated setup?** Point your coding assistant at `https://github.com/MentallyQuill/Kallamo-Companion` and ask it to follow the source installation guide, verify and apply the latest compatible patch, build Kallamo and help configure LAN or Tailscale access.

## Choose your layout

Open the same Companion address on a computer, tablet or phone. Pair each browser once. **Auto** uses the desktop layout on wide screens with a mouse or trackpad. Choose **Desktop** or **Mobile** in Companion settings to override it for that browser.

The desktop layout brings Kallamo’s workspace library, editors and Roleplay sidebar to your browser. Scroll through a long scene while the message box stays in place, stop a reply mid-generation and immediately edit or regenerate your last turn, or collapse the sidebar and open Inventory from the rail.

### Shared drafts

Start a reply on your phone, then open the same workspace and thread on your computer to continue. Chat and Roleplay keep separate drafts. Text syncs between Kallamo and paired browsers as you type or erase. Attachments stay on the device where you selected them.

**Settings → Companion → Shared drafts** is on by default. Changing it affects the host and every paired browser. Unsent text is stored on the host and cached locally. Turn sharing off before writing a private draft. Turning it off pauses sharing and leaves existing copies in place.

- Tap the cloud on mobile for a five-second status message, or hover over it on desktop. A check means the host has saved your draft.
- A slashed cloud means you are offline. Keep writing on this device and reconnect before switching devices.
- An amber cloud means the copies differ. Open it to compare both texts. **Use shared** replaces your local copy. **Replace shared with mine** updates the host and other devices. Close the panel to decide later.

### Editing and Roleplay

- **Spell check** starts off. Select the spelling icon in the message box or turn on **Browser spell check** in Companion settings. The icon brightens when enabled. The choice applies to chat, message edits and Writing Desk in this browser.
- **Dialogue highlighting** follows your Appearance settings while you edit on desktop. Straight and curly double quotes can open and close the same line of dialogue.
- **Player controls** are under **…** on the player card. Choose **Change player** to search by name or alias. **Remove player control** keeps the character in the scene. Use their cast menu to remove them from the scene separately.
- **Returning to a workspace** from Workspaces opens Roleplay when enabled, or Chat otherwise. If you open Library from a workspace, its Back button returns you to the tab you were using.

### Settings in the desktop layout

- **Connections → Manage models** lets you fetch models from supported providers, type a model ID or remove a model from the saved list. Save to make the list available to profiles and AI roles. Set up providers and manage keys in the installed app.
- **AI roles**, **Generation**, **Retrieval**, **Embeddings** and **Diagnostics** change how Kallamo handles your work across devices. These settings are shared.
- **Appearance → Christmas look** turns off snow, lights and garlands together. Your individual decoration choices are kept for when you turn it back on.

## A turn in The Drowned Bell

Three adventurers wade into a flooded abbey. Four faces look up from the water. Your reflection holds a brass key. Your hand is empty.

*Tap a screenshot to see this sample adventure up close.*

<table>
  <tr>
    <td width="50%"><a href="docs/assets/workspace-library.webp"><img src="docs/assets/workspace-library.webp" width="100%" alt="The Drowned Bell workspace menu with Roleplay selected and six other areas available." /></a></td>
    <td width="50%">
      <b>Switch areas in the same story</b>
      <p>Tap the story title to open this menu. Move between Chat and Roleplay, or open Writing to read and edit a chapter.</p>
      <p>Review proposed changes in Worldbuild, check saved details in Memory, or open a document in Files. Configuration holds the settings for this workspace.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/assets/workspaces.webp"><img src="docs/assets/workspaces.webp" width="100%" alt="The workspace list shows The Drowned Bell with its location, the Sunken Abbey, and a Continue button." /></a>
      <p><b>Find your story</b><br />Search by title or location. Try “abbey” to find this story, or tap <b>Continue</b> to return to your latest one.</p>
    </td>
    <td width="50%" valign="top">
      <a href="docs/assets/roleplay.webp"><img src="docs/assets/roleplay.webp" width="100%" alt="Bram warns the party to count their reflections. The player types, “I ask the fourth one its name.”" /></a>
      <p><b>Take your turn</b><br />Press Enter for new lines and tap Send for an instant optimistic post (automatically restored to the box if delivery fails). Edit, retry failed runs, regenerate, drop from context, move, revert, or delete messages—your chosen reply profile stays saved and your desktop font, layout, accent, code theme, and dialogue colors carry over.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/assets/scene.webp"><img src="docs/assets/scene.webp" width="100%" alt="The Scene panel shows the Sunken Abbey, three characters and inventory changes from turn 42." /></a>
      <p><b>Check the scene</b><br />Switch players, search and pick locations by name or alias, or adjust who’s present. Open a turn to see every tracked change (including time advances), inspect Narrative State diagnostics, or retry/update Narrative State directly from your phone.</p>
    </td>
    <td width="50%" valign="top">
      <a href="docs/assets/connection.webp"><img src="docs/assets/connection.webp" width="100%" alt="Connection settings show the app shortcut, reply details and desktop font choices." /></a>
      <p><b>Set up your phone</b><br />Tap the gear to install as a standalone app, toggle Reply details or synced Narrative State diagnostics, and customize mobile typography.</p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <b>Adjust the text on your phone</b>
      <p>Open the gear menu and tap <b>Appearance</b>. Change the size of messages and menus separately, adjust the space between lines, or make the text column narrower.</p>
      <p>Preview the result in your conversation. Tap <b>Apply</b> to save it on this phone. Your desktop settings stay the same.</p>
    </td>
    <td width="50%"><a href="docs/assets/appearance-mirror.webp"><img src="docs/assets/appearance-mirror.webp" width="100%" alt="Appearance controls below a live conversation preview, with separate adjustments for interface size, message size, line height and message width." /></a></td>
  </tr>
</table>

## Connect your phone

Build the patched official Kallamo source first. Then open **Settings → App → Companion** in that app to configure and pair your phone.

<img src="docs/assets/pairing-phone.webp" width="100%" alt="The phone’s Pair this browser screen asks for a one-time code from desktop Kallamo." />

1. **On your PC**, open the patched Kallamo app. Go to **Settings → App → Companion**.
2. **Choose your connection.** Enter your PC’s Wi-Fi or Tailscale IP address under **LAN / Tailscale bind address**. Keep port `47343`, click **Save bind**, then turn on **Enable Companion bridge**.
3. **On your phone**, join the same Wi-Fi or Tailscale network. Open the address in your browser. For example, if your PC’s address is `192.168.1.25`, open `http://192.168.1.25:47343/`.
4. **Pair once.** Click **Pair new device** on your PC to generate a three-block code (with a one-click **Copy code** button). Type or paste the code on your phone within five minutes and tap **Pair and connect**. Bookmark the page for next time.

Use trusted Wi-Fi or Tailscale. Plain HTTP doesn’t encrypt your traffic. Never forward the bridge port through your router.

### Install as a full-screen mobile app (no address bar)

Brave, Chrome, and Firefox require **HTTPS** to install a web app without the browser address bar. With Tailscale running on your PC, run `tailscale serve --bg 47343` to expose Companion privately over HTTPS at `https://<your-pc>.<tailnet>.ts.net`, open that HTTPS address on your phone, pair once, and tap **Install** (or `⋮` → **Install** in Firefox).

For a first session, open an included roleplay example or import a copy of your library. Set up a model in the desktop app before asking for a reply. Advanced structural tools (Entity Templates, print page setup/PDF pagination, bulk merges, and global API/Library settings) stay in desktop Kallamo.

## Community

Join the [Kallamo Discord](https://discord.com/invite/CE4C9JRS9H) or [report a Companion issue](https://github.com/MentallyQuill/Kallamo-Companion/issues). When reporting a problem, include your device, layout, browser and installed Companion version. Leave out private stories, addresses and pairing codes.

## For developers

This repository contains the browser app and the reviewed source patch. The [source-installation guide](docs/source-installation.md) is the primary developer path. Official Kallamo source comes from [Kallamo/Kallamo](https://github.com/Kallamo/Kallamo); no separate Kallamo fork is required.

[Build and test Companion](docs/development.md) · [Patch contents and checksums](patches/README.md) · [Bridge API](docs/companion-openapi.yaml) · [Release guide](docs/rollout.md)

## License

Companion is an independent community project licensed under the [GNU AGPLv3](LICENSE). Kallamo and its logo belong to the original project’s creator.
