# Install Companion from official Kallamo source

[Back to Companion](../README.md) · [Patch contents](../patches/README.md) · [Bridge API](companion-openapi.yaml)

The recommended installation for developers and security-conscious users is a source patch against official Kallamo. The standalone Windows installer remains available for users who want a ready-to-run beta.

## Repository roles

- **Official upstream source:** [Kallamo/Kallamo](https://github.com/Kallamo/Kallamo). Clone this repository, check out `v2.0.3`, apply the patch, and build in this checkout.
- **Companion source and patch release:** [MentallyQuill/Kallamo-Companion](https://github.com/MentallyQuill/Kallamo-Companion). This repository hosts the browser app, patch, checksum, and installation guide.
- **Community integration and beta fork:** [MentallyQuill/Kallamo](https://github.com/MentallyQuill/Kallamo). This is not the official upstream source and is not the base for the source-installation instructions.

## Compatibility

| Official Kallamo | Companion | Source patch | Status |
| --- | --- | --- | --- |
| 2.0.3 (`5bf4f66fa11f0a80458a407d224604f9e70e4d8c`) | 0.1.0 | [Kallamo-Companion-Bridge-2.0.3-beta.1.patch](../patches/Kallamo-Companion-Bridge-2.0.3-beta.1.patch) | Tested |
| Next official release | Pending | Awaiting compatibility testing | Not yet published |

The patch contains the bridge integration and the Companion browser source. It does **not** contain another full Kallamo source tree, `node_modules/`, or `dist/`. It does not change Kallamo's database schema or upstream update settings.

## 1. Clone and verify

Use Node 24, npm 11, Git, and the [GitHub CLI](https://cli.github.com/). Clone the official `Kallamo/Kallamo` repository into a disposable directory and detach the exact supported tag:

```sh
gh repo clone Kallamo/Kallamo kallamo-source
cd kallamo-source
git switch --detach v2.0.3
git rev-parse HEAD
```

The last command must print `5bf4f66fa11f0a80458a407d224604f9e70e4d8c`. Do not apply this patch to another commit without rerunning compatibility tests.

Download the source patch and checksum from this repository's [source-patch release](https://github.com/MentallyQuill/Kallamo-Companion/releases/tag/companion-v2.0.3-beta.1):

```sh
gh release download companion-v2.0.3-beta.1 \
  --repo MentallyQuill/Kallamo-Companion \
  --pattern 'Kallamo-Companion-Bridge-2.0.3-beta.1.patch'
gh release download companion-v2.0.3-beta.1 \
  --repo MentallyQuill/Kallamo-Companion \
  --pattern 'SHA256SUMS.txt'
```

Verify the download with GitHub's signed release attestation before applying it:

```sh
gh release verify-asset companion-v2.0.3-beta.1 \
  Kallamo-Companion-Bridge-2.0.3-beta.1.patch \
  --repo MentallyQuill/Kallamo-Companion
```

You can also compare the file with `SHA256SUMS.txt`. On PowerShell, use `Get-FileHash .\Kallamo-Companion-Bridge-2.0.3-beta.1.patch -Algorithm SHA256`; on macOS or Linux, use `sha256sum -c SHA256SUMS.txt`.

## 2. Review and apply

Check that the patch applies cleanly, stage it, and inspect the complete diff before building:

```sh
git apply --check Kallamo-Companion-Bridge-2.0.3-beta.1.patch
git apply --index Kallamo-Companion-Bridge-2.0.3-beta.1.patch
git diff --cached --stat
git diff --cached
```

If the check fails, stop and use a clean checkout of the exact official tag. Do not force the patch onto a modified tree.

## 3. Test and build

From the patched Kallamo checkout, run:

```sh
npm ci
npm --prefix companion ci
npm test -- tests/companion tests/renderer/companion-session.test.ts
npm --prefix companion test
npm run build
```

The build checks the OpenAPI contract, compiles the browser client, copies it into `dist/companion/`, and verifies the packaged service-worker assets. Start the visible desktop app with `npm start`, then enable **Settings → About → Kallamo Companion → Enable Companion bridge** and pair a browser as described in the [setup guide](../README.md#connect-your-phone).

The patched source uses Kallamo's normal data profile. Back up your library or use a disposable profile for the first test. Keep the desktop app open while using the phone.

## Rollback and removal

Disable the bridge in Kallamo settings to close the listener. To return the disposable source checkout to the official tag, run:

```sh
git reset --hard v2.0.3
git clean -fd
```

These commands discard local changes in that checkout. They do not change your official Kallamo installation or its workspace database.

## Security notes

- Review the staged diff and verify the release asset before running any build scripts.
- Use a trusted private network or Tailscale. Plain HTTP does not encrypt bridge traffic.
- Provider credentials stay on the desktop. A paired browser can read and edit workspace data and make requests through your configured model services.
- Revoke lost devices in Companion settings. Disabling the bridge stops new requests without cancelling active generation.
- There is no automatic patching or silent update. Test each new official Kallamo release before publishing a new patch.
