---
name: meta-research
description: "Run Meta competitor discovery for a niche, client, label, keywords, or Facebook Page IDs via the meta-ads-library MCP server and summarize evidence from research/competitors/."
---

Use the `meta-competitor-discovery` skill to run competitor discovery for the following request:

$ARGUMENTS

Follow these steps:

1. Read `AGENTS.md`, `context/positioning.md`, `context/offers.md`, and `context/audience.md` for business context. Ask the user if any needed context is `UNKNOWN` rather than inventing facts.
2. Read `.opencode/skills/meta-competitor-discovery/SKILL.md` and inspect `.opencode/skills/meta-competitor-discovery/config/known-competitors.json` for existing segments.
3. Call the `meta-ads-library` MCP `backend_status` tool. If it reports `costs_money_per_request: true`, present the backend and planned scope and obtain explicit approval before the first paid call. Never ask for tokens or credentials in chat.
4. Choose one mode:
   - `seed` when the niche has a saved segment: load its seed Page IDs, search terms, and deny lists.
   - `keywords` when drafting hook-style or brand-name terms. Use 5-10 terms that the niche actually uses.
   - `pages` when the user supplied Facebook Page IDs or brand names. Resolve brand names with `list_advertisers`; confirm ambiguous matches with the user.
5. Use only the `meta-ads-library` MCP tools (`list_advertisers`, `search_ads`, `get_ad`, `view_ad_creative`). Do not run Apify or a custom scraper.
   - For each selected advertiser Page and country, call `search_ads` with the `page_id` for both `active_status: "active"` and `active_status: "inactive"`. Use `active_status: "all"` only when the user explicitly wants one combined pass.
   - Capture `library_id`, advertiser name, `page_id`, any explicitly returned ad account ID, `active`, start/stop dates, `days_active`, format, platforms, CTA, destination links, copy, headlines, cards, public image URLs, and `count` / `total_available` / `has_more` from each response. Never label a Page ID as an ad account ID.
   - Use `get_ad` on priority ads (at least the longest-running active ad, longest-running inactive ad, and one ad per returned format, up to 5 per advertiser unless the user asks for more).
   - Use `view_ad_creative` on inspected image/carousel ads when visuals matter. Record a concise observation and public image URLs; never store base64/binary payloads. Report video ads that have no still as unavailable rather than inventing a visual.
6. Write the collected evidence to `research/competitors/<label>/<YYYY-MM-DD>-<mode>/mcp-collected.json` using the schema in the skill: exact tool names, arguments, results, backend, and observations.
7. Compile offline:
   `node scripts/competitor-discovery.mjs --input research/competitors/<label>/<YYYY-MM-DD>-<mode>/mcp-collected.json --output-dir research/competitors/<label>/<YYYY-MM-DD>-<mode>/`
8. Read `report.md`, `competitors.json`, `top-10-handoff.json`, `raw-ads.json`, and `run-manifest.json` from that directory.
9. Summarize for the user:
   - the exact output directory path;
   - top 3 advertisers by threat score with advertiser Page ID, ad account ID only if returned, active/inactive/total observed counts, longevity, domains, and a hook sample with headline, copy, CTA, destination link, and visual note when inspected;
   - any newly discovered Pages beyond the seed list;
   - coverage limits (`has_more`, `returned` vs `total_available`, missing detail or creative checks);
   - that ad longevity is a research signal, not proof of profitability or conversions;
   - next step: `/meta-funnel` on the top 1-2 advertisers.

Hard rules: use only the `meta-ads-library` MCP for discovery; no Apify or custom scraper; secrets never enter prompts, source files, logs, or chat; no invented IDs, ad account IDs, totals, or performance claims; do not edit files outside the requested competitor research output.
