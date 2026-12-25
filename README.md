<a href="https://github.com/MentallyQuill/Kallamo/releases/tag/companion-v2.0.3-beta.1"><img src="docs/assets/companion-banner.webp" width="100%" alt="Companion, a community project for Kallamo. A traveler lifts a lantern across the water from the Sunken Abbey." /></a>

<p align="center">
  <a href="https://github.com/MentallyQuill/Kallamo/releases/tag/companion-v2.0.3-beta.1"><b>Download for Windows</b></a>
  &nbsp;·&nbsp;
  <a href="#connect-your-phone">Setup</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/Kallamo/Kallamo">Kallamo</a>
  &nbsp;·&nbsp;
  <a href="https://discord.com/invite/CE4C9JRS9H">Discord</a>
</p>

<p align="center">
  <a href="https://github.com/MentallyQuill/Kallamo/releases/tag/companion-v2.0.3-beta.1"><img src="https://img.shields.io/badge/Windows_x64-beta_1-FBCB2D?style=flat-square&amp;labelColor=011419" alt="Windows x64 beta 1" /></a>
  <a href="https://github.com/MentallyQuill/Kallamo-Companion/actions/workflows/check.yml"><img src="https://img.shields.io/github/actions/workflow/status/MentallyQuill/Kallamo-Companion/check.yml?branch=main&amp;style=flat-square&amp;label=tests&amp;labelColor=011419&amp;color=1f4b5a" alt="Companion browser tests" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPLv3-1f4b5a?style=flat-square&amp;labelColor=011419" alt="AGPLv3 license" /></a>
</p>

**Companion lets you chat and roleplay in [Kallamo](https://github.com/Kallamo/Kallamo) from your phone’s browser.** Open a story, take your next turn, and see what changed while your PC runs Kallamo and talks to the AI model you chose.

The **bridge** connects your phone to the desktop app over home Wi-Fi or Tailscale. Keep Kallamo open on your PC. There’s nothing to install on your phone.

> **Security-conscious installation:** Clone official Kallamo `v2.0.3`, download and verify the companion source patch, review the staged diff, and build locally. The patch contains only the bridge integration and Companion browser source, not another Kallamo source tree.

## Install from official Kallamo source

Source installation is the primary option for developers and security-conscious users. The [source-patch release](https://github.com/MentallyQuill/Kallamo-Companion/releases/tag/companion-v2.0.3-beta.1) contains the patch and its SHA-256 checksum. GitHub's signed release attestation lets you verify the download before applying it.

The official upstream source is **[Kallamo/Kallamo](https://github.com/Kallamo/Kallamo)**. Clone that repository and apply the patch there. `MentallyQuill/Kallamo` is only our community integration and Windows-beta fork; it is not the upstream source for this installation.

| Official Kallamo | Companion | Patch | Status |
| --- | --- | --- | --- |
| 2.0.3 (`5bf4f66`) | 0.1.0 | [Kallamo-Companion-Bridge-2.0.3-beta.1.patch](patches/Kallamo-Companion-Bridge-2.0.3-beta.1.patch) | Tested |
| Next official release | Pending | Awaiting compatibility testing | Not yet published |

```sh
gh repo clone Kallamo/Kallamo kallamo-source
cd kallamo-source
git switch --detach v2.0.3
gh release download companion-v2.0.3-beta.1 --repo MentallyQuill/Kallamo-Companion --pattern 'Kallamo-Companion-Bridge-2.0.3-beta.1.patch'
gh release verify-asset companion-v2.0.3-beta.1 Kallamo-Companion-Bridge-2.0.3-beta.1.patch --repo MentallyQuill/Kallamo-Companion
git apply --check Kallamo-Companion-Bridge-2.0.3-beta.1.patch
git apply --index Kallamo-Companion-Bridge-2.0.3-beta.1.patch
git diff --cached
```

Review the diff, then run `npm ci`, `npm --prefix companion ci`, and `npm run build`. The [complete source-installation guide](docs/source-installation.md) includes tests, pairing, rollback, and security notes. The patch uses Kallamo's normal data profile, so back up your library or use a disposable profile for the first test.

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
      <p><b>Take your turn</b><br />Send a message, edit what you wrote, or regenerate the latest reply. Your desktop font and dialogue colors carry over.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/assets/scene.webp"><img src="docs/assets/scene.webp" width="100%" alt="The Scene panel lists three characters and records that the brass key passed to Mira’s reflection on turn 42." /></a>
      <p><b>Check the scene</b><br />See who’s present, change locations, or add a character. Open a turn to see what changed, right down to who has the key.</p>
    </td>
    <td width="50%" valign="top">
      <a href="docs/assets/connection.webp"><img src="docs/assets/connection.webp" width="100%" alt="Mira’s phone is connected. The panel shows desktop appearance settings and a Disconnect button." /></a>
      <p><b>Your connection</b><br />Tap the gear to check your settings or disconnect a shared phone.</p>
    </td>
  </tr>
</table>

## Connect your phone

**Prefer a ready-to-run app?** [Download the Windows x64 beta](https://github.com/MentallyQuill/Kallamo/releases/tag/companion-v2.0.3-beta.1) and run `Kallamo-Companion-Setup-2.0.3-beta.1.exe`. This is a convenience option; source installation remains the recommended transparent method. The installer is unsigned. You can check the file against `SHA256SUMS.txt` on the release page.

<img src="docs/assets/pairing.webp" width="100%" alt="The phone’s Pair this browser screen asks for a one-time code and lets you name the device." />

1. **On your PC**, open **Kallamo Companion Beta**. Go to **Settings → About → Kallamo Companion**.
2. **Choose your connection.** Enter your PC’s Wi-Fi or Tailscale IP address under **LAN / Tailscale bind address**. Keep port `47343`, click **Save bind**, then turn on **Enable Companion bridge**.
3. **On your phone**, join the same Wi-Fi or Tailscale network. Open the address in your browser. For example, if your PC’s address is `192.168.1.25`, open `http://192.168.1.25:47343/`.
4. **Pair once.** Click **Pair new device** on your PC. Enter the code on your phone within five minutes and tap **Pair and connect**. Bookmark the page for next time.

Use trusted Wi-Fi or Tailscale. Plain HTTP doesn’t encrypt your traffic. Never forward the bridge port through your router.

For a first session, open **Evenwell**, the roleplay example included with the beta. Set up a model in the desktop app before asking for a reply. The full Writing Desk, Worldbuild and Memory editors are on desktop.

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

This repository contains the browser app and the reviewed source patch. The [source-installation guide](docs/source-installation.md) is the primary developer path. Official Kallamo source comes from [Kallamo/Kallamo](https://github.com/Kallamo/Kallamo). Our [bridge-only branch](https://github.com/MentallyQuill/Kallamo/tree/companion-core) and [Windows beta branch](https://github.com/MentallyQuill/Kallamo/tree/companion-bridge) are community integration artifacts, not replacements for the official upstream repository.

[Build and test Companion](docs/development.md) · [Patch contents and checksums](patches/README.md) · [Bridge API](docs/companion-openapi.yaml) · [Release guide](docs/rollout.md)

## License

Companion is an independent community project licensed under the [GNU AGPLv3](LICENSE). Kallamo and its logo belong to the original project’s creator.
