MIT License

Copyright (c) 2026 Kruse Media LLC

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

---

Adapted from `skills/chatgpt-image-ad` in
https://github.com/mrpaidsocial/hermes-ad-agent (MIT).
Modifications for this OpenCode Meta Ads workspace: `context/` and
`assets/creatives/<strategy-id>/` paths in place of Hermes `BRAND.md`,
setup-state, and `outputs/`; shared prompt library referenced from
`.opencode/skills/nano-banana-image-ad/references/prompt-library.md` as a
read-only reference; integration with `meta-ad-creative`, `/meta-creative`,
the creative manifest schema, and the `meta-creative-reviewer` subagent;
usage log moved to non-secret `logs/creative-usage.jsonl`; Meta handoff mapped
to the gated `/meta-copy` -> `/meta-tracking` -> `/meta-preflight` ->
`/meta-create-paused` -> `/meta-activate` workflow. Provider/tooling target
the MuAPI hosted MCP server (`muapi_image_generate`, `muapi_image_edit`,
`muapi_upload_image`, `muapi_predict_result`, `muapi_account_balance`,
`search_models`) as of 2026-12-26; no MuAPI API key or provider URLs are
stored in this repository.
