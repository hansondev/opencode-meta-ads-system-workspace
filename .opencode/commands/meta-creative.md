---
description: Plan and produce static Meta ad creatives for a validated strategy, with approval gates and an asset manifest under assets/creatives/<strategy-id>/.
---

Use the `meta-ad-creative` skill to plan and produce static ad creatives for: $ARGUMENTS

Work inside this workspace using workspace-relative paths. Read `AGENTS.md`, `docs/IMPLEMENTATION_SPEC.md`, the strategy under `marketing/strategies/<strategy-id>/strategy.md`, and the relevant `context/` files.

Enforce every gate:
1. Run `node scripts/validate-strategy.mjs <strategy.md>` and stop if it fails.
2. Build the creative brief and exact prompt list from the strategy's Creative Production Plan and handoff YAML. Do not invent copy, claims, or dimensions.
3. Nano Banana (or any image provider) is optional. Before any provider call, show the exact prompts, number of calls, provider/model, output paths, and manifest path, and obtain explicit user approval. Check credentials only via environment variables (e.g. `GEMINI_API_KEY`); never ask for keys in chat or write them to files, prompts, or logs.
4. If there is no approved adapter, no credentials, or no approval, stay in planning-only mode and write a draft manifest with `status: "planned"` and `exists: false`.
5. Write/update `assets/creatives/<strategy-id>/manifest.json` with each asset's strategy id, concept, format, dimensions, source, file path, `exists`, `status`, and `approval_status`. Every new or generated asset stays `approval_status: "draft"` until explicit human review.
6. Never report an image as generated unless the file is verified on disk (exists, non-empty, valid image signature, readable dimensions). Record failures honestly.

Report the manifest path, counts of planned/generated/failed assets, and what needs human review or setup. Do not create or activate campaigns.
