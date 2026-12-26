---
description: Activate exact approved Meta objects only after a separate explicit scope activate approval with matching object IDs
---

Use the `meta-campaigns` skill's separate activation gate for: $ARGUMENTS

Activation starts spending. Before any status change, require:
1. Creation has completed and every campaign/ad set/ad involved was read back as `PAUSED` with matching settings (run ledger `ad-runs/<run>/ledger.json` exists with verified objects), and a separate activation approval record `ad-runs/<run>/activation-approval.json` has been written after the user approves.
2. A new, separate explicit user approval exists with `scope: "activate"`, `approved: true`, approver, valid ISO timestamp, `run_key`, `plan_digest`, `ad_account_id`, verbatim wording, and `object_ids` matching the exact campaign/ad set/ad object IDs. Approval for `create-paused` does not authorize activation.
3. The user has been shown an activation preview: account, object IDs and names, current status, target `ACTIVE`, which levels (campaign, ad set, ad) need flipping, daily budget in minor and major units, currency, and notice that delivery/spend can begin immediately.
4. Resolve the workspace's single account with `node scripts/workspace-account.mjs read` and confirm it equals the approval `ad_account_id`, ledger account, and preflight account; stop on any mismatch. Re-read current status and account state immediately before the change; stop on drift or unexpected status.
5. Confirm the Meta interface with read-only capability/auth checks (MCP live tool list or `meta auth status` / `meta ads` CLI; never direct Graph API calls). Never read `.env` directly; only `node scripts/workspace-account.mjs read` may resolve the non-secret account ID.

Only activate the exact approved object IDs (bottom-up or top-down as the user chose), one call per entity where required. Never activate unreviewed objects, never auto-scale, and never change budgets. Read back each object and verify actual `ACTIVE` status; record statuses and an `activated` event in the ledger. On partial success, report exact statuses and stop; do not continue activating remaining objects automatically. Pausing an ACTIVE entity also requires explicit confirmation in this conversation. If no separate activation approval exists, stop and ask for it rather than performing the write.
