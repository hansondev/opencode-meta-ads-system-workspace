---
description: Retire or clean up run-owned Meta objects (ads, creatives, uploaded media) after explicit per-ID confirmation, without touching pre-existing account objects
---

Use the `meta-campaigns` skill's retirement and cleanup section for: $ARGUMENTS

Expected input: a run folder or ledger path under `ad-runs/` (for example `ad-runs/2026-12-24-example-run/ledger.json`). If missing, ask for the run/ledger path; do not guess or reconstruct IDs from memory or chat.

Before any change:
1. Resolve `META_ADS_ACCOUNT_ID` with `node scripts/workspace-account.mjs read` and confirm it matches the ledger's account. Read the ledger and confirm `plan_digest` and the approved run match the user's request. Read-only verify current remote state for every object in the ledger using the confirmed Meta interface (live tool list for the `meta-ads` MCP or `meta auth status` + `meta ads ... get/list --output json` for the CLI). Stop on any account mismatch. Never use direct Graph API calls, read `.env` directly, or print tokens.
2. Build the exact cleanup plan: every run-owned ad, creative, and uploaded media asset from the ledger plus a fresh remote read. Never include an object recorded with `"source": "existing"`; never delete a campaign or ad set that existed before the run unless the user names it by ID and explicitly asks for that campaign/ad set.
3. Show the plan (type, name, ID, current status, action) and obtain explicit user confirmation for those exact object IDs in this conversation. Cleanup is a live mutation; plan approval or earlier create approval is not cleanup approval.
4. Delete bottom-up: ads first, then creatives, then uploaded media where the backend offers a delete. If the backend has no media delete, say so, leave the asset, and record it `retained`. Never pair `--no-input` with `--force` unless the user asked for that exact deletion by ID.
5. Read each object back and require the remote state to show `DELETED` (or not found where the API removes it) before marking it `DELETED` in the ledger with a timestamp. A delete call returning without an error is not proof.
6. Write `final_assertion` (non-deleted run-owned ads and creatives) plus `retired_at` to the ledger, and report removed IDs, retained IDs/assets, and the read-back result.

Safety rules:
- Never touch objects the run did not create; never delete campaigns/ad sets unless explicitly named by ID; never change budgets, statuses, or targeting beyond the approved deletion.
- On partial failure, stop, inventory actual statuses, report exactly what was deleted and what was not, and do not blindly retry.
- Never print secrets or tokens; never write raw payloads outside the gitignored `ad-runs/` tree.
- Report honestly if a capability (for example media delete) is unavailable; do not claim cleanup complete while any run-owned object remains non-deleted unless the user accepts it as retained.
