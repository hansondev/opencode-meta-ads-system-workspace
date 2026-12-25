---
description: Activate exact approved Meta objects only after a separate explicit scope activate approval with matching object IDs
---

Use the `meta-campaigns` skill's separate activation gate for: $ARGUMENTS

Activation starts spending. Before any status change, require:
1. Creation has completed and every campaign/ad set/ad involved was read back as `PAUSED` with matching settings.
2. A new, separate explicit user approval exists with `scope: "activate"`, `approved: true`, approver, valid ISO timestamp, and the exact matching campaign/ad set/ad object IDs. Approval for `create-paused` does not authorize activation.
3. The user has been shown an activation preview: account, object IDs and names, current status, target `ACTIVE`, daily budget in minor and major units, currency, and notice that delivery/spend can begin immediately.
4. Re-read current status and account state immediately before the change; stop on drift or unexpected status.
5. Confirm the Meta interface with read-only capability/auth checks.

Only activate the exact approved object IDs. Never activate unreviewed objects, never auto-scale, and never change budgets. Read back each object and verify actual `ACTIVE` status. On partial success, report exact statuses and stop; do not continue activating remaining objects automatically. If no separate activation approval exists, stop and ask for it rather than performing the write.
