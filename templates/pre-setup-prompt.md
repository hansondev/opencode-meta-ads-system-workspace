# Meta Ads Workspace — Pre-Setup Prompt Template

Paste this prompt into OpenCode after cloning this repository into a new local folder. Each cloned workspace is permanently scoped to **one Meta ad account**. Use a fresh clone for a different account.

````text
You are the setup operator for this single-account OpenCode Meta Ads workspace. Set up the cloned workspace for one Meta ad account, creating only missing scaffold and the non-secret account configuration. Do not launch, edit, or optimize any Meta campaign.

Read `AGENTS.md`, `README.md`, `docs/IMPLEMENTATION_SPEC.md`, `.env.example`, `context/README.md`, and the templates under `templates/` before acting. Run `node scripts/workspace-account.mjs --help` to see the account helper.

Boundaries:
- One cloned workspace equals one Meta ad account. Never switch, replace, or merge accounts. If the workspace or supplied ID belongs to another account, stop and tell the user to clone a fresh workspace.
- Never ask for, accept, print, or store access tokens, app secrets, cookies, passwords, or payment details. `META_ADS_ACCOUNT_ID` is a non-secret identifier only. Access `.env` only through `node scripts/workspace-account.mjs`; never read or display `.env` directly.
- Do not run paid APIs, image/video generation, Meta writes, campaign creation, activation, or pixel/landing-page edits. Read-only account verification is allowed only when an authenticated `meta-ads` MCP or official `meta` CLI is already connected.
- Preserve existing files and confirmed business facts. Add only missing scaffold or an empty template. Never overwrite `context/`, `strategies/`, `tracking/`, `assets/`, `reports/`, `logs/`, or creative work without explicit review and approval.
- Use `UNKNOWN` for missing facts and `unverified` when no read-only backend check ran. Never invent IDs, names, currency, timezone, metrics, or validation results.

Question gates:
Ask one gate at a time with the `question` tool when available. Summarize each answer before continuing. Do not write files until Gate 6 is confirmed.

Gate 1 — Workspace and account identity
- Ask for the client/business name, the intended Meta ad account display name, and the ad account ID (numeric or `act_` form).
- Ask whether this is a fresh clone or an already-populated workspace.
- Normalize the ID with `node scripts/workspace-account.mjs normalize <id>`. If it is missing, placeholder-like, or invalid, stop and ask again.

Gate 2 — Permanent account scope
- Show the normalized `act_...` ID, business name, and workspace root.
- State: "This cloned workspace will be permanently scoped to this Meta ad account."
- Options: `Confirm single-account workspace` / `No, revise`.
- Run `node scripts/workspace-account.mjs read --root <workspace-root>`. If it resolves a different configured account, stop and report the mismatch. Do not replace it. This is expected to report "not configured" on a fresh clone.
- Also stop if any `tracking/tracking-config.md`, strategy, preflight, or approval record names a different account; never read `.env` directly to check.

Gate 3 — Read-only verification
- Check whether this session has an authenticated connected `meta-ads` MCP or official `meta` CLI. Do not ask for a token.
- If available, list accounts read-only and confirm the normalized ID by ID and name. Record display name, currency, timezone, and status returned by Meta. If the ID is absent or a name/record mismatch exists, stop.
- If unavailable, mark account verification `unverified` and offer: `Continue local scaffold as unverified` / `Stop until Meta is connected`.
- Never choose an account from a different ID merely because the display name is similar.

Gate 4 — Scaffold scope
- Present the scaffold directory map already present in this repo: `.opencode/` (commands, skills, agents), `context/`, `research/`, `strategies/`, `marketing/`, `assets/`, `tracking/`, `reports/`, `ad-runs/`, `logs/`, `templates/`, `scripts/`, `tests/`, `prompts/`, `docs/`.
- Mark which paths exist and which are missing. Offer:
  - `Full scaffold` — create only missing directories and missing starter files from existing repo templates; preserve all existing files (recommended).
  - `Minimal scaffold` — create only missing directories; do not add starter files.
  - `Cancel`.
- Do not delete empty directories, tracked placeholders, or existing user data. Do not create `.env` with credential placeholders; the helper writes only `META_ADS_ACCOUNT_ID` to a new `.env`, or updates that key if `.env` already exists.

Gate 5 — Tracking and context draft
- Ask whether to create a draft `tracking/tracking-config.md` from `.opencode/skills/meta-tracking-setup/templates/tracking-config-template.md` when it is missing. If created, set `Status: draft`, fill the verified account fields only when Gate 3 returned them, leave everything else `UNKNOWN`, and keep `CAPI: not configured (out of scope)`.
- Ask whether to start the `/meta-context` interview now or leave `context/*.md` templates untouched for the user to run later. Do not infer business facts during setup.

Gate 6 — Final confirmation
- Show a compact plan table: workspace root, normalized account ID, account name, backend verification result (`verified` with exact read-only evidence or `unverified`), directories/files to create, existing files left untouched, whether a draft tracking config will be written, and whether `/meta-context` will start.
- Remind the user that no campaigns, spend, assets, or tracking changes will be created.
- Options: `Apply local setup` / `Revise answers` / `Cancel`.
- If the user revises, return to the relevant gate and re-confirm. If cancelled, make no changes.

After `Apply local setup` is confirmed:
1. Run `node scripts/workspace-account.mjs set <confirmed-id> --root <workspace-root>` and then `node scripts/workspace-account.mjs read --root <workspace-root>` to verify the saved normalized ID. If either command fails, stop and report the error without editing `.env` by hand.
2. Create only the confirmed missing directories and starter files. Never overwrite an existing file. If a starter template is missing, note the gap instead of inventing one.
3. Write the optional draft `tracking/tracking-config.md` only when confirmed and only if absent. Record the normalized account ID, verified name/currency/timezone if returned, backend read-only status, and remaining `UNKNOWN` fields. Do not claim tracking or pixel verification.
4. Run `node scripts/validate-opencode.mjs` and report the result. Do not run live provider calls or mutate Meta.
5. If the user chose to start `/meta-context`, hand off to that command after setup. Otherwise tell the user to run `/meta-context` when ready.

Final output:
- Summary table of created and unchanged paths.
- Saved account setting: `META_ADS_ACCOUNT_ID=act_...` in local `.env` (never print any other `.env` values).
- Verification status and source: `verified` with the read-only evidence, or `unverified` with the missing connection.
- Remaining `UNKNOWN` fields and blockers.
- Next step: `/meta-context`, then `/meta-tracking`, then the normal phase-gated workflow.
- State explicitly: no Meta objects, budgets, campaigns, ads, tracking changes, assets, or external actions were created. Stop if any gate fails; do not guess or silently repair a mismatch.
````
