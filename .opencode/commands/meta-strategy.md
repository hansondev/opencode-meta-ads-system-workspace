---
description: Build a grounded Meta ad campaign strategy and YAML handoff under strategies/.
---

Use the `meta-ad-strategy` skill to build a campaign strategy and YAML handoff for: $ARGUMENTS

Work inside this workspace using workspace-relative paths (`context/`, `research/competitors/`, `research/funnels/`, `strategies/`, `assets/creatives/`). Read `AGENTS.md` and `docs/IMPLEMENTATION_SPEC.md`. Resolve the workspace's single account with `node scripts/workspace-account.mjs read`; stop on a missing ID or on any mismatch with the request, tracking config, or existing account records. Never read `.env` directly.

Enforce every input gate before drafting:
1. Business context exists and is not placeholder-only.
2. Competitor research exists under `research/competitors/`.
3. Funnel teardown exists under `research/funnels/`, or the user explicitly confirms a documented skip.
4. Practitioner playbook exists at `context/media-buying-playbook.md` (or a user-confirmed override). No playbook, no strategy.

Ask the user for objective, budget cap, window, currency, offer, and audience constraints if not supplied in $ARGUMENTS. Ground every recommendation with a source citation, never invent IDs or facts, write budgets in major units and integer minor units with currency, and set explicit kill and scale thresholds before launch.

Write to `strategies/<strategy-id>/strategy.md` using the skill's `strategy-output-template.md`, run `node scripts/validate-strategy.mjs <path>` while drafting (missing planned assets warn at this stage; `--strict-assets` is required at preflight/creation), and report the file path, validator result, and open questions. Do not include placeholder tokens in a validated handoff. Do not call Meta, generate assets, or create or activate campaigns.
