# Companion source patches

These patches add the optional Companion bridge to an exact tag in the official [Kallamo/Kallamo](https://github.com/Kallamo/Kallamo) repository. They contain a Git diff, not a second Kallamo source tree. The browser client is included under `companion/`; `node_modules/` and `dist/` are not included. `MentallyQuill/Kallamo` is only the community integration and beta fork.

| Official Kallamo | Official commit | Companion | Patch | SHA-256 |
| --- | --- | --- | --- | --- |
| 2.0.3 | `5bf4f66fa11f0a80458a407d224604f9e70e4d8c` | 0.1.0 | `Kallamo-Companion-Bridge-2.0.3-beta.1.patch` | `125a62ad50406907c598f6b1228cb38013364eec0cd2826cf890d5dbf184636d` |

The patch was generated from the reviewed `companion-core` integration branch against official Kallamo `v2.0.3`. Apply it only to a clean checkout of that exact tag. See [Source installation](../docs/source-installation.md) for verification, build, test, and rollback instructions.

To regenerate a patch after reviewing a new integration branch, run `git diff --binary v2.0.3 companion-core` from the Kallamo integration checkout, update `SHA256SUMS.txt`, and test the result against a fresh official tag checkout before publishing a new release.
