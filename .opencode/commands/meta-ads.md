---
description: Compatibility entry point for a strategy handoff to the Meta campaigns workflow; performs validation/preflight and routes writes through gated commands
---

Handle the Meta Ads strategy handoff request for: $ARGUMENTS

This alias keeps the upstream `# READY FOR /meta-ads HANDOFF` marker valid. Read the `meta-campaigns` skill and follow only its validation and preflight workflow unless the user explicitly requests a live action:

1. Validate the strategy with `node scripts/validate-strategy.mjs <strategy.md> --strict-assets`.
2. Run `/meta-preflight` logic (or tell the user to run `/meta-preflight <strategy> <preflight.json>`): build/check the preflight, tracking readiness, creative manifest approval, plan digest, read-only Meta capability, and exact preview. Do not write anything from this alias.
3. For actual paused creation, the user must run `/meta-create-paused` after explicit `scope: "create-paused"` approval and pass the verbatim copy approval gate; the run ledger is written there before the first mutation.
4. For activation, the user must run `/meta-activate` after a separate explicit `scope: "activate"` approval with exact object IDs. For cleanup of run-owned objects, use `/meta-retire` after explicit per-ID confirmation.

Never activate, change spend, or bypass validators through this alias. Never request or print credentials.
