---
description: Run the Meta tracking setup workflow - account, pixel, standard events, optional custom conversions, UTMs, verification, and a secret-free tracking/tracking-config.md
---

Load and follow the `meta-tracking-setup` skill for this request.

User input (optional starting point such as a landing URL, stack, or step name): $ARGUMENTS

Guidance for this run:

- If `$ARGUMENTS` is empty, start from Step 1 (account and business setup). If it names a step, URL, or stack, use it as context but still collect every required readiness field.
- Resolve the workspace's single account with `node scripts/workspace-account.mjs read` and confirm it before setup. Stop if missing or if the request, existing tracking config, or verified backend names a different account; use a fresh clone for another account.
- Never ask for, accept, echo, or store access tokens or other secrets in chat, arguments, prompts, logs, or files. Never read `.env` directly; only the account helper may resolve the non-secret `META_ADS_ACCOUNT_ID` from it. If `$ARGUMENTS` appears to contain a secret, do not repeat it; tell the user to keep it in `META_ADS_ACCESS_TOKEN` (environment or platform secret store) and rotate it if exposed.
- Confirm actual Meta tool/CLI/SDK capability with a read-only check before relying on any API read or verification. If unavailable, guide the user manually. Never claim a pixel, event, or custom conversion was verified without observed evidence.
- Do not edit landing-page files unless the user explicitly approves changes to that site. Prepare the exact snippet and install location first.
- Server-side CAPI is out of scope: record `CAPI: not configured (out of scope)`; do not configure or imply server-side coverage.
- Write/replace `tracking/tracking-config.md` from the skill's template with secret-free content, including status, pixel, standard events, custom conversions, conversion semantics, UTM scheme, currency/timezone, attribution window, and the exact Handoff keys (`account.*`, `custom_conversion_id`, `attribution_window`, `tracking_readiness`). Leave unknowns as `UNKNOWN` rather than inventing values.
- Report the written file path, readiness (`ready` / `draft` / `blocked`), missing fields, and which fields campaign preflight still needs.
