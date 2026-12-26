---
description: Produce a sourced seven-section funnel teardown
---

Load the `meta-funnel-spy` skill and run the public-source funnel teardown for: $ARGUMENTS

Read `AGENTS.md`, the relevant `context/` files, and `templates/funnel-teardown.md`. Prefer the `agent-reach` CLI for advanced web search and landing/lead/funnel page reading; if it fails or is unavailable, fall back to the free `tinyfish` MCP tools (`search`, `fetch_content`) and continue the research. Use only public sources, cite every material claim with a source and confidence tag, and never submit forms, sign up, purchase, or enter a sales pipeline. Write the teardown to `research/funnels/<slug>/teardown.md`, then run the read-only `meta-evidence-reviewer` subagent on it, fix any `REVISE`/`BLOCK` findings, and report the path, the short summary, the review verdict, and remaining evidence gaps.
