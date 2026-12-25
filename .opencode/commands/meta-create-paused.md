---
description: Create approved Meta campaigns, ad sets, creatives, and ads in PAUSED state only after the full preflight and explicit create-paused approval
---

Use the `meta-campaigns` skill to perform paused campaign creation for: $ARGUMENTS

Expected input: a strategy path and preflight JSON path (for example `templates/strategy-example.md templates/campaign-preflight.example.json`). If missing, stop and ask for them; do not guess.

Before any Meta write, require all of the following and stop on any failure:
1. Strategy validation passes: `node scripts/validate-strategy.mjs <strategy.md> --strict-assets`.
2. Preflight validation passes with `allowed: true`: `node scripts/validate-campaign-preflight.mjs <preflight.json>`. This requires ready tracking, an approved creative manifest, matching account/strategy/tracking values, aggregate budget within cap, and a matching `approval.plan_digest`.
3. The exact paused-creation preview including account, Page, pixel, campaigns, ad sets, budgets in minor and major units, durations, creatives, asset paths, URLs, and thresholds has been shown to the user. Ask for explicit `scope: "create-paused"` approval if the approval record is not already valid; never fabricate approval fields.
4. Confirm the Meta interface available in this session with a read-only check and re-check account state for drift.
5. Optionally include `meta-reviewer` review evidence; resolve blockers.

Then create only the approved objects in `PAUSED` state through the confirmed interface. Never include `ACTIVE`, never set `activate: true`, never activate, pause, scale, or change budgets outside this exact approval. Re-read every created object and verify status is `PAUSED` and fields match. On partial failure, stop, inventory actual objects, and follow the skill's recovery gate without blind retries.

Report returned IDs, verified statuses, failures, and next step (`/meta-activate` only after separate approval).
