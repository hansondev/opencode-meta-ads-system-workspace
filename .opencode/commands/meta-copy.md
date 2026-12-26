---
description: Write, revise, validate, and approve Meta ad copy with the human-ad-copy skill and sync the approved copy into the strategy handoff
---

Use the `human-ad-copy` skill to write or revise Meta ad copy for: $ARGUMENTS

Work inside this workspace using workspace-relative paths. Read `AGENTS.md`, the relevant `context/` files (`voice.md`, `positioning.md`, `audience.md`, `offers.md`, `results.md`, `frameworks.md`), `context/media-buying-playbook.md` section 3 if present, and the target strategy under `strategies/<strategy-id>/strategy.md` when one exists.

If a strategy path or strategy id is named, or a strategy is clearly the target:
1. Read it and run `node scripts/validate-strategy.mjs <strategy.md>`. If validation fails, stop and report the errors; do not write copy against an invalid strategy.
2. Identify the paired creative(s) and media pairing from the strategy creative entries (`name`, `format`, `asset_path`, `cta`, `link_url`), plus `assets/creatives/<strategy-id>/manifest.json` when present.

If no strategy exists, run in copy-only mode using `context/`; after approval, save the artifact to `marketing/copy/<slug>/copy-handoff.md`.

Optional private account memory: if an account audit report exists under `reports/meta-account-audit/<ACCOUNT_ID>/<YYYY-MM-DD>.md`, read only its `## Top Performers`, `## Creative and Copy Inventory`, and `## Learnings for New Ads` sections for angles, hooks, and phrasing patterns. Never treat prior copy or metrics as claims, never copy account IDs or account data into the handoff or copy, and respect `audit PARTIAL` coverage caveats.

Drafting and validation:
1. Build the claim ledger from verified facts in `context/`, the strategy, or the user. Treat `UNKNOWN` as a gap; mark or cut unverified claims; never invent testimonials, numbers, deadlines, or scarcity.
2. Choose different frameworks from `.opencode/skills/human-ad-copy/references/frameworks.md`; change at least two of reader problem/awareness, opening mechanism, proof, objection, framework, or CTA between primary-text variants.
3. Draft 5 primary texts, 5 headlines, and 3 descriptions in plain language with no em dashes (U+2014).
4. Write the set to gitignored `logs/copy-validation.json` in the validator shape (`bodies`, `titles`, `descriptions`; 5/5/3) and run `node scripts/validate-copy.mjs logs/copy-validation.json --output json`. Require `hard_count: 0` and fix every HARD finding. Record `stats.copy_hash` and every REVIEW finding with its disposition; never hide REVIEW findings behind "validator passed". If no terminal is available, apply `.opencode/skills/human-ad-copy/references/ai-tells.md` manually and say so.
5. Write the full handoff block in the exact shape from the skill (with `Content hash (sha256)`, all 5/5/3 items, Validation findings, Claims to verify when any remain, and Approval pending) plus the claim ledger to `logs/copy-handoff-draft.md`.
6. Dispatch the read-only `meta-copy-reviewer` subagent with the draft path, strategy path (if any), context paths, and the validator JSON output. Fix BLOCK findings, re-validate if copy changed, and include its verdict.

Present the complete handoff block verbatim to the user (not a summary) and ask: "Approve this copy set as shown (version X, sha256 <first 12 characters>)?" Wait for an explicit yes that refers to this exact block. "Looks good", "go", silence, or a timed-out form is not approval; ask again if ambiguous.

After explicit approval:
1. Write the approved artifact to `strategies/<strategy-id>/copy-handoff.md` (or `marketing/copy/<slug>/copy-handoff.md` in copy-only mode) using `templates/copy-handoff.template.md`. Record the block, claim ledger, validation output and review findings with dispositions, version, content hash, the user's exact approval words, approver label, and a valid ISO timestamp. The block must include `Approved as shown: yes, ...` for strategy sync. Increment the version on every edit; any edit requires a new approval and hash.
2. If a strategy exists, sync the approved copy into the paired creative(s) in `strategy.md`: set `primary_text` = primary text 1, `headline` = headline 1, `description` = description 1, and add `copy_pool: { bodies: [...5], titles: [...5], descriptions: [...3] }`. Change no other strategy field. Re-run `node scripts/validate-strategy.mjs <strategy.md>`; it deterministically requires the sibling `copy-handoff.md` to match the strategy `copy_pool` word-for-word, checks its recomputed hash and approval wording, and rejects mismatches. If a preflight approval exists, tell the user its `plan_digest` is now invalid and `/meta-preflight` must be re-run and re-approved; never edit approval records yourself.
3. Re-dispatch the read-only `meta-copy-reviewer` subagent with the approved artifact path, updated strategy path, context paths, and validator JSON output to verify sync consistency; fix any BLOCK finding and re-run validation.
4. Report: artifact path, version, content hash, validator result, reviewer verdict, copied creative names, and next step (`/meta-creative`, `/meta-tracking`, `/meta-preflight`).

Hard rules:
- Never use em dashes in ad copy.
- Never call Meta, generate assets, create/activate campaigns, or spend money. Copy approval is not `scope: "create-paused"` approval and never activation approval.
- Secrets never enter prompts, output files, logs, or chat. Do not read `.env` files or print tokens.
- Only produce a standalone `copy.json` deliverable when the user explicitly asks for JSON; otherwise the markdown artifact is the deliverable and JSON is only the temporary validator input.
