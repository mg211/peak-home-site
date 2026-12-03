---
name: Dependency update verification
description: A pnpm catalog resolution quirk during selective dependency updates.
---

After selectively updating recursive workspace dependencies, verify actual resolved catalog versions rather than trusting a successful install or the catalog specifier.

**Why:** A selective recursive update preserved an older Vite resolution while recording the newer catalog specifier; a subsequent frozen install accepted that lockfile.

**How to apply:** Explicitly include the catalog package in the update command, then inspect resolved versions and rerun the dependency audit. Keep the minimum release age enabled.
