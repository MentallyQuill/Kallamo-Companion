# Companion source patches

These patches add the optional Companion bridge to an exact tag in the official [Kallamo/Kallamo](https://github.com/Kallamo/Kallamo) repository. They contain a Git diff, not a second Kallamo source tree. The browser client is included under `companion/`; `node_modules/` and `dist/` are not included.

| Official Kallamo | Official commit | Companion | Patch | SHA-256 |
| --- | --- | --- | --- | --- |
| 2.0.3 | `5bf4f66fa11f0a80458a407d224604f9e70e4d8c` | 0.1.0 | `Kallamo-Companion-Bridge-2.0.3-beta.1.patch` | `eea96e64d2eb53f2560856ed5f6bb22c49616427c06bd8087b7c2a735f9d4088` |
| 2.0.3 | `5bf4f66fa11f0a80458a407d224604f9e70e4d8c` | 0.1.0 | `Kallamo-Companion-Bridge-2.0.3-beta.2.patch` | `4354c9dbbd209366a05117217bad146270fc25d2dac7acba660e75d9a45cc8a1` |
| 2.0.3 | `5bf4f66fa11f0a80458a407d224604f9e70e4d8c` | 0.1.0 | `Kallamo-Companion-Bridge-2.0.3-beta.3.patch` | `c13d4a32eb13e7e79da0e0d39a3635237ec331715fbd70030f90abe21c3dc3de` |
| 2.0.3 | `5bf4f66fa11f0a80458a407d224604f9e70e4d8c` | 0.1.0 | `Kallamo-Companion-Bridge-2.0.3-beta.4.patch` | `aedae18780014eb9d0c7d563992a8f520372150e6593b8e62b0f72b3e845efcc` |
| 2.0.3 | `5bf4f66fa11f0a80458a407d224604f9e70e4d8c` | 0.1.0 | [Kallamo-Companion-Bridge-2.0.3-beta.5.patch](Kallamo-Companion-Bridge-2.0.3-beta.5.patch) | `4077f4fb6bd7b4735fbc4bb15137ebb59c30758d14c649ca3f2a729a7b21a6fc` |

**Use beta.5 for the latest code on main.** It includes the full-screen message editor, Scene menus, player controls and the matching desktop bridge. Download the [beta.5 prerelease](https://github.com/MentallyQuill/Kallamo-Companion/releases/tag/companion-v2.0.3-beta.5) for the patch and checksum file. Apply one patch to a clean checkout of official Kallamo v2.0.3. Never stack these patches. See [Source installation](../docs/source-installation.md) for verification, build, test, and rollback instructions.

To regenerate a patch, start with a clean checkout of official Kallamo `v2.0.3`, apply the reviewed integration changes, and include the complete `companion/` browser snapshot from this repository. Do not include the separate Windows preview profile, updater, identity, or workflow changes. Update `SHA256SUMS.txt` and test the result against another fresh official tag checkout before publishing a new release.
