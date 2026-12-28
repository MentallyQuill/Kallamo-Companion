# Install Companion from official Kallamo source

[Back to Companion](../README.md) · [Patch contents](../patches/README.md) · [Bridge API](companion-openapi.yaml)

**Back up your library before building.** The patched app uses your normal Kallamo data profile. Follow the [repository quick start](#repository-quick-start) or [install from a standalone patch](#1-clone-and-verify). See the [changelog](../CHANGELOG.md) for release notes.

## Repository roles

- **Official upstream source:** [Kallamo/Kallamo](https://github.com/Kallamo/Kallamo). Clone this repository, check out `v2.0.3`, apply the patch, and build in this checkout.
- **Companion source and patch release:** [MentallyQuill/Kallamo-Companion](https://github.com/MentallyQuill/Kallamo-Companion). This repository hosts the browser app, patch, checksum, and installation guide.

## Compatibility

| Official Kallamo | Companion | Source patch | Status |
| --- | --- | --- | --- |
| 2.0.3 (`5bf4f66`) | 0.1.0 | [Kallamo-Companion-Bridge-2.0.3-beta.18.patch](../patches/Kallamo-Companion-Bridge-2.0.3-beta.18.patch) | [Published prerelease](https://github.com/MentallyQuill/Kallamo-Companion/releases/tag/companion-v2.0.3-beta.18) |
| 2.0.3 (`5bf4f66`) | 0.1.0 | [Kallamo-Companion-Bridge-2.0.3-beta.17.patch](../patches/Kallamo-Companion-Bridge-2.0.3-beta.17.patch) | [Published prerelease](https://github.com/MentallyQuill/Kallamo-Companion/releases/tag/companion-v2.0.3-beta.17) |
| 2.0.3 (`5bf4f66`) | 0.1.0 | [Kallamo-Companion-Bridge-2.0.3-beta.16.patch](../patches/Kallamo-Companion-Bridge-2.0.3-beta.16.patch) | [Published prerelease](https://github.com/MentallyQuill/Kallamo-Companion/releases/tag/companion-v2.0.3-beta.16) |
| 2.0.3 (`5bf4f66`) | 0.1.0 | [Kallamo-Companion-Bridge-2.0.3-beta.15.patch](../patches/Kallamo-Companion-Bridge-2.0.3-beta.15.patch) | [Published prerelease](https://github.com/MentallyQuill/Kallamo-Companion/releases/tag/companion-v2.0.3-beta.15) |
| 2.0.3 (`5bf4f66`) | 0.1.0 | [Kallamo-Companion-Bridge-2.0.3-beta.14.patch](../patches/Kallamo-Companion-Bridge-2.0.3-beta.14.patch) | [Published prerelease](https://github.com/MentallyQuill/Kallamo-Companion/releases/tag/companion-v2.0.3-beta.14) |
| 2.0.3 (`5bf4f66`) | 0.1.0 | [Kallamo-Companion-Bridge-2.0.3-beta.13.patch](../patches/Kallamo-Companion-Bridge-2.0.3-beta.13.patch) | [Published prerelease](https://github.com/MentallyQuill/Kallamo-Companion/releases/tag/companion-v2.0.3-beta.13) |
| 2.0.3 (`5bf4f66`) | 0.1.0 | [Kallamo-Companion-Bridge-2.0.3-beta.12.patch](../patches/Kallamo-Companion-Bridge-2.0.3-beta.12.patch) | [Published prerelease](https://github.com/MentallyQuill/Kallamo-Companion/releases/tag/companion-v2.0.3-beta.12) |
| 2.0.3 (`5bf4f66`) | 0.1.0 | [Kallamo-Companion-Bridge-2.0.3-beta.11.patch](../patches/Kallamo-Companion-Bridge-2.0.3-beta.11.patch) | [Published prerelease](https://github.com/MentallyQuill/Kallamo-Companion/releases/tag/companion-v2.0.3-beta.11) |
| 2.0.3 (`5bf4f66`) | 0.1.0 | [Kallamo-Companion-Bridge-2.0.3-beta.10.patch](../patches/Kallamo-Companion-Bridge-2.0.3-beta.10.patch) | [Published prerelease](https://github.com/MentallyQuill/Kallamo-Companion/releases/tag/companion-v2.0.3-beta.10) |
| 2.0.3 (`5bf4f66`) | 0.1.0 | [Kallamo-Companion-Bridge-2.0.3-beta.9.patch](../patches/Kallamo-Companion-Bridge-2.0.3-beta.9.patch) | [Published prerelease](https://github.com/MentallyQuill/Kallamo-Companion/releases/tag/companion-v2.0.3-beta.9) |
| 2.0.3 (`5bf4f66`) | 0.1.0 | [Kallamo-Companion-Bridge-2.0.3-beta.8.patch](../patches/Kallamo-Companion-Bridge-2.0.3-beta.8.patch) | [Published prerelease](https://github.com/MentallyQuill/Kallamo-Companion/releases/tag/companion-v2.0.3-beta.8) |
| 2.0.3 (`5bf4f66`) | 0.1.0 | [Kallamo-Companion-Bridge-2.0.3-beta.7.patch](../patches/Kallamo-Companion-Bridge-2.0.3-beta.7.patch) | [Published prerelease](https://github.com/MentallyQuill/Kallamo-Companion/releases/tag/companion-v2.0.3-beta.7) |
| 2.0.3 (`5bf4f66`) | 0.1.0 | [Kallamo-Companion-Bridge-2.0.3-beta.6.patch](../patches/Kallamo-Companion-Bridge-2.0.3-beta.6.patch) | [Published prerelease](https://github.com/MentallyQuill/Kallamo-Companion/releases/tag/companion-v2.0.3-beta.6) |
| 2.0.3 (`5bf4f66`) | 0.1.0 | [Kallamo-Companion-Bridge-2.0.3-beta.5.patch](../patches/Kallamo-Companion-Bridge-2.0.3-beta.5.patch) | [Published prerelease](https://github.com/MentallyQuill/Kallamo-Companion/releases/tag/companion-v2.0.3-beta.5) |
| 2.0.3 (`5bf4f66fa11f0a80458a407d224604f9e70e4d8c`) | 0.1.0 | [Kallamo-Companion-Bridge-2.0.3-beta.2.patch](../patches/Kallamo-Companion-Bridge-2.0.3-beta.2.patch) | Tested |
| Next official release | Pending | Awaiting compatibility testing | Not yet published |

The patch contains the bridge integration and the Companion browser source. It does **not** contain another full Kallamo source tree, `node_modules/`, or `dist/`. It does not change Kallamo's database schema or upstream update settings.

## Repository quick start

This is a source build. It uses Kallamo’s normal data profile, so **back up your library first**. Use Git, Node.js 24 and npm 11. Start in an empty parent directory. If you already have Companion, use its current main checkout alongside the fresh Kallamo source and skip the first command.

```sh
git clone --branch main https://github.com/MentallyQuill/Kallamo-Companion.git
git clone --branch v2.0.3 https://github.com/Kallamo/Kallamo.git kallamo-source
node Kallamo-Companion/scripts/verify-patch.mjs kallamo-source
```

Stop if verification fails. The verifier checks the [checksum](../patches/SHA256SUMS.txt), official commit, clean working tree and patch applicability. Apply **only this patch** and review the staged changes.

```sh
cd kallamo-source
git apply --index ../Kallamo-Companion/patches/Kallamo-Companion-Bridge-2.0.3-beta.18.patch
git diff --cached --stat
git diff --cached
```

After review, install dependencies and launch the desktop app. The first build needs internet access for dependencies. `npm start` builds both apps before opening Kallamo.

```sh
npm ci
npm --prefix companion ci
npm start
```

After launch, [connect your phone](../README.md#connect-your-phone). Skip the standalone patch instructions below.

## 1. Clone and verify

Use Node 24, npm 11 and Git. Only the older release download instructions require [GitHub CLI](https://cli.github.com/). Clone the official `Kallamo/Kallamo` repository into a disposable directory and detach the exact supported tag:

```sh
git clone https://github.com/Kallamo/Kallamo.git kallamo-source
cd kallamo-source
git switch --detach v2.0.3
git rev-parse HEAD
```

The last command must print `5bf4f66fa11f0a80458a407d224604f9e70e4d8c`. Do not apply this patch to another commit without rerunning compatibility tests.

Choose one of the following paths. Start each from a clean official checkout and never apply one version over another.

### Use the included beta.18 patch

Download the patch from the [beta.18 release](https://github.com/MentallyQuill/Kallamo-Companion/releases/tag/companion-v2.0.3-beta.18) or copy [the beta.18 patch](../patches/Kallamo-Companion-Bridge-2.0.3-beta.18.patch) from the Companion repository's `patches/` directory into `kallamo-source/`. From that directory, run the following commands with Node 24 and Git. For a release download you can also verify the attestation with `gh release verify-asset companion-v2.0.3-beta.18 Kallamo-Companion-Bridge-2.0.3-beta.18.patch --repo MentallyQuill/Kallamo-Companion`. The first command checks the file against the [recorded SHA-256](../patches/SHA256SUMS.txt). Stop if it fails.

```sh
node -e "const f='Kallamo-Companion-Bridge-2.0.3-beta.18.patch'; const hash=require('node:crypto').createHash('sha256').update(require('node:fs').readFileSync(f)).digest('hex'); require('node:assert/strict').equal(hash,'4c9c4c64e64e24a8aea75c9d3131f92fcabf8f8b463e38c08a50a74631495e2a'); console.log(hash)"
git apply --check Kallamo-Companion-Bridge-2.0.3-beta.18.patch
git apply --index Kallamo-Companion-Bridge-2.0.3-beta.18.patch
git diff --cached --stat
git diff --cached
```

Review the changes, then continue at [Test and build](#2-test-and-build). The patch includes the browser app under `companion/` and the desktop bridge in the official source tree. No other integration branch, submodule or release download is required.

### Alternative for the older beta.2 release

Skip this section if you already applied a patch. To reproduce the older release, download its source patch and checksum from this repository's [source-patch release](https://github.com/MentallyQuill/Kallamo-Companion/releases/tag/companion-v2.0.3-beta.2):

```sh
gh release download companion-v2.0.3-beta.2 \
  --repo MentallyQuill/Kallamo-Companion \
  --pattern 'Kallamo-Companion-Bridge-2.0.3-beta.2.patch'
gh release download companion-v2.0.3-beta.2 \
  --repo MentallyQuill/Kallamo-Companion \
  --pattern 'SHA256SUMS.txt'
```

Verify the download with GitHub's signed release attestation before applying it:

```sh
gh release verify-asset companion-v2.0.3-beta.2 \
  Kallamo-Companion-Bridge-2.0.3-beta.2.patch \
  --repo MentallyQuill/Kallamo-Companion
```

You can also compare the file with `SHA256SUMS.txt`. On PowerShell, use `Get-FileHash .\Kallamo-Companion-Bridge-2.0.3-beta.2.patch -Algorithm SHA256`; on macOS or Linux, use `sha256sum -c SHA256SUMS.txt`.

### Review and apply beta.2 only

Check that the patch applies cleanly, stage it, and inspect the complete diff before building:

```sh
git apply --check Kallamo-Companion-Bridge-2.0.3-beta.2.patch
git apply --index Kallamo-Companion-Bridge-2.0.3-beta.2.patch
git diff --cached --stat
git diff --cached
```

If the check fails, stop and use a clean checkout of the exact official tag. Do not force the patch onto a modified tree.

## 2. Test and build

From the patched Kallamo checkout, run:

```sh
npm ci
npm --prefix companion ci
npm test -- tests/companion tests/renderer/companion-session.test.ts tests/narrative/roleplay-system.test.ts
npm --prefix companion test
npm run build
```

For optional browser tests, run `npm --prefix companion exec -- playwright install chromium` and `npm --prefix companion run test:e2e`.

The build checks the OpenAPI contract, compiles the browser client, copies it into `dist/companion/`, and verifies the packaged service-worker assets. Start the visible desktop app with `npm start`, then enable **Settings → App → Companion → Enable Companion bridge** and pair a browser as described in the [setup guide](../README.md#connect-your-phone).

The patched source uses Kallamo's normal data profile. Back up your library or use a disposable profile for the first test. Keep the desktop app open while using the phone.

## Rollback and removal

Disable the bridge in Kallamo settings to close the listener. To return the disposable source checkout to the official tag, run:

```sh
git reset --hard v2.0.3
git clean -fd
```

These commands discard local changes in that checkout. They do not change your official Kallamo installation or its workspace database.

## Security notes

- Review the staged diff and verify the selected patch before running any build scripts.
- Use a trusted private network or Tailscale. Plain HTTP does not encrypt bridge traffic.
- Provider credentials stay on the desktop. A paired browser can read and edit workspace data and make requests through your configured model services.
- Revoke lost devices in Companion settings. Disabling the bridge stops new requests without cancelling active generation.
- There is no automatic patching or silent update. Test each new official Kallamo release before publishing a new patch.
