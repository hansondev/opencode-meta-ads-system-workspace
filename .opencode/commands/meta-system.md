---
description: Run or continue the phase-gated OpenCode Meta Ads workflow end to end
---

Use the `meta-system` skill to run or continue the full OpenCode Meta Ads workflow for: $ARGUMENTS

Read `AGENTS.md` and `docs/IMPLEMENTATION_SPEC.md`. Resolve the single workspace account with `node scripts/workspace-account.mjs read`; if missing, route to `templates/pre-setup-prompt.md` and stop. Stop on any account mismatch with existing records or the connected backend. Determine the first incomplete phase, show its prerequisites and output paths, and enforce every approval and validation gate before any external call or Meta write.
