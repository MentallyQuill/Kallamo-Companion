# Companion source patches

These patches add the optional Companion bridge to an exact tag in the official [Kallamo/Kallamo](https://github.com/Kallamo/Kallamo) repository. They contain a Git diff, not a second Kallamo source tree. The browser client is included under `companion/`; `node_modules/` and `dist/` are not included.

| Official Kallamo | Official commit | Companion | Patch | SHA-256 |
| --- | --- | --- | --- | --- |
| 2.0.3 | `5bf4f66fa11f0a80458a407d224604f9e70e4d8c` | 0.1.0 | `Kallamo-Companion-Bridge-2.0.3-beta.1.patch` | `eea96e64d2eb53f2560856ed5f6bb22c49616427c06bd8087b7c2a735f9d4088` |
| 2.0.3 | `5bf4f66fa11f0a80458a407d224604f9e70e4d8c` | 0.1.0 | `Kallamo-Companion-Bridge-2.0.3-beta.2.patch` | `4354c9dbbd209366a05117217bad146270fc25d2dac7acba660e75d9a45cc8a1` |
| 2.0.3 | `5bf4f66fa11f0a80458a407d224604f9e70e4d8c` | 0.1.0 | `Kallamo-Companion-Bridge-2.0.3-beta.3.patch` | `c13d4a32eb13e7e79da0e0d39a3635237ec331715fbd70030f90abe21c3dc3de` |
| 2.0.3 | `5bf4f66fa11f0a80458a407d224604f9e70e4d8c` | 0.1.0 | `Kallamo-Companion-Bridge-2.0.3-beta.4.patch` | `aedae18780014eb9d0c7d563992a8f520372150e6593b8e62b0f72b3e845efcc` |
| 2.0.3 | `5bf4f66fa11f0a80458a407d224604f9e70e4d8c` | 0.1.0 | `Kallamo-Companion-Bridge-2.0.3-beta.5.patch` | `4077f4fb6bd7b4735fbc4bb15137ebb59c30758d14c649ca3f2a729a7b21a6fc` |
| 2.0.3 | `5bf4f66fa11f0a80458a407d224604f9e70e4d8c` | 0.1.0 | `Kallamo-Companion-Bridge-2.0.3-beta.6.patch` | `0948efdadca100d59b04d3c49ed361f6cfddbfdffc9026216dc203217af2ee8b` |
| 2.0.3 | `5bf4f66fa11f0a80458a407d224604f9e70e4d8c` | 0.1.0 | `Kallamo-Companion-Bridge-2.0.3-beta.7.patch` | `2a497f573645d7c03d9d98e14bd3c6b5c61b00a9a2ae7bb6ebe6d1eca28576af` |
| 2.0.3 | `5bf4f66fa11f0a80458a407d224604f9e70e4d8c` | 0.1.0 | `Kallamo-Companion-Bridge-2.0.3-beta.8.patch` | `4fe125e110dab23c40fdea4361d2aff0c039b65ea62163fb702ed3889348ee7a` |
| 2.0.3 | `5bf4f66fa11f0a80458a407d224604f9e70e4d8c` | 0.1.0 | `Kallamo-Companion-Bridge-2.0.3-beta.9.patch` | `ed03c910a26314ff358c7e4c2f54c22129c2cf6e048552ab3d5f48c3080571d5` |
| 2.0.3 | `5bf4f66fa11f0a80458a407d224604f9e70e4d8c` | 0.1.0 | `Kallamo-Companion-Bridge-2.0.3-beta.10.patch` | `209d9aeeed06399ab3dad44bbb57c21f2f9c76db7a0e3c17c2b7793ad349df98` |
| 2.0.3 | `5bf4f66fa11f0a80458a407d224604f9e70e4d8c` | 0.1.0 | `Kallamo-Companion-Bridge-2.0.3-beta.11.patch` | `1a20f87fdbae051a9cca8197ea72da828cd9423a8dc5c6f39b6743689e265306` |
| 2.0.3 | `5bf4f66fa11f0a80458a407d224604f9e70e4d8c` | 0.1.0 | [Kallamo-Companion-Bridge-2.0.3-beta.12.patch](Kallamo-Companion-Bridge-2.0.3-beta.12.patch) | `4edd3088dab153a153453dc3b6799bbe0a966f9a3e7011f41a886d1114396c73` |

**Use beta.12 for the latest code on main.** It adds Narrative State **Retry / Update** controls directly in Companion's Scene panel, richer failure diagnostics (model, stage, token usage, reasoning-exhaustion hints, and recorded model-call summaries), a two-way synced **Narrative State diagnostics** toggle in Companion Settings, desktop-parity **Time** changes in Roleplay turn history, and a comprehensive rendering and connection performance pass (memoized chat rows and composer, debounced draft persistence, signed media URL caching, smarter mobile SSE wake handling, unbuffered low-latency SSE with proxy-friendly keep-alive timeouts, and cached bridge auth/SQLite lookups)—building on beta.11's desktop Companion tab, 3×4 pairing blocks, persistent reply target selection, and desktop-aligned message actions. Download the [beta.12 prerelease](https://github.com/MentallyQuill/Kallamo-Companion/releases/tag/companion-v2.0.3-beta.12) for the patch and checksum file. Apply one patch to a clean checkout of official Kallamo v2.0.3. Never stack these patches. See [Source installation](../docs/source-installation.md) for verification, build, test, and rollback instructions.

To regenerate a patch, start with a clean checkout of official Kallamo `v2.0.3`, apply the reviewed integration changes, and include the complete `companion/` browser snapshot from this repository. Do not include the separate Windows preview profile, updater, identity, or workflow changes. Update `SHA256SUMS.txt` and test the result against another fresh official tag checkout before publishing a new release.
