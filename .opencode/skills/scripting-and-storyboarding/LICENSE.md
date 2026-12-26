MIT License

Copyright (c) 2026 Frank Heijdenrijk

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

Adapted from `skills/scripting-and-storyboarding` in
https://github.com/social-media-skills/skills (MIT).
Modifications for this OpenCode Meta Ads workspace: workspace `context/`,
strategy, and approved copy-handoff paths in place of upstream brand-profile
and sibling skill names; plan artifacts under `marketing/scripts/<plan-slug>/`
with a deterministic `scripts/validate-production-plan.mjs` gate, the
`/meta-script` command, and the read-only `meta-script-reviewer` subagent;
publishing routed through the gated Meta campaign workflow instead of the
upstream WoopSocial scheduling bridge; optional AI previz follows the existing
workspace image-adapter approval/credit/QA rules.
