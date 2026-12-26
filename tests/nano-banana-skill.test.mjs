import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const skillDir = path.join(root, '.opencode', 'skills', 'nano-banana-image-ad');
const skill = fs.readFileSync(path.join(skillDir, 'SKILL.md'), 'utf8');
const guide = fs.readFileSync(path.join(skillDir, 'references', 'prompting-guide.md'), 'utf8');
const library = fs.readFileSync(path.join(skillDir, 'references', 'prompt-library.md'), 'utf8');
const reviewer = fs.readFileSync(path.join(root, '.opencode', 'agents', 'meta-creative-reviewer.md'), 'utf8');

test('nano-banana skill and references exist with workspace adaptation', () => {
  assert.match(skill, /^---\r?\nname: nano-banana-image-ad\r?\ndescription: .+/);
  assert.match(skill, /nano-banana-2/);
  assert.match(skill, /nano-banana-2-edit/);
  assert.match(skill, /muapi_image_generate/);
  assert.match(skill, /muapi_image_edit/);
  assert.match(skill, /muapi_upload_image/);
  assert.match(skill, /muapi_predict_result/);
  assert.match(skill, /muapi_account_balance/);
  assert.match(skill, /search_models/);
  assert.match(skill, /MUAPI_API_KEY/);
  assert.match(skill, /https:\/\/api\.muapi\.ai\/mcp/);
  assert.match(skill, /meta-ad-creative/);
  assert.match(skill, /assets\/creatives\/<strategy-id>\//);
  assert.match(skill, /approval_status/);
  assert.match(skill, /logs\/creative-usage\.jsonl/);
  assert.match(skill, /source\.adapter/);
  assert.match(skill, /muapi-mcp/);
  assert.match(skill, /at most one reference/i);
  assert.match(skill, /single `image_url`|single\s+`?image_url`?/i);
  assert.match(skill, /USD/);
  assert.doesNotMatch(skill, /arcads/i);
  assert.doesNotMatch(skill, /creditsCharged|usedDailyLimit/);
  assert.doesNotMatch(skill, /max 14|14 reference|referenceImages|nbGenerations|productId|filePath|downloadUrl|presignedUrl/i);
  assert.doesNotMatch(skill, /\$HERMES_HOME|~\/\.hermes|outputs\/nano-banana-image-ad|from BRAND\.md/);
  assert.ok(fs.existsSync(path.join(skillDir, 'LICENSE.md')));
  assert.ok(fs.existsSync(path.join(skillDir, 'references', 'prompting-guide.md')));
  assert.ok(fs.existsSync(path.join(skillDir, 'references', 'prompt-library.md')));
});

test('safety suffixes and prompt library stay present and reflect MuAPI limits', () => {
  for (const suffix of ['[NO PLATFORM CHROME]', '[EDGE-SAFE]', '[TEXT FIDELITY]']) {
    assert.ok(guide.includes(suffix), `prompting guide missing ${suffix}`);
  }
  assert.match(guide, /NO_CHROME_SUFFIX/);
  assert.match(guide, /SAFE_ZONE_SUFFIX/);
  assert.match(guide, /GLYPH_SAFETY_SUFFIX/);
  assert.match(guide, /MuAPI hosted MCP/);
  assert.match(guide, /nano-banana-2-edit/);
  assert.match(guide, /single `image_url`/);
  assert.match(guide, /Retry cap:/);
  assert.doesNotMatch(guide, /arcads/i);
  assert.doesNotMatch(guide, /max 14|14 reference|up to 14|filePath|signed URL/i);
  assert.match(library, /## T1 -/);
  assert.match(library, /## T39 -/);
  assert.match(library, /MuAPI/);
  assert.match(library, /single `image_url`/);
  assert.match(library, /`4:5`/);
  assert.doesNotMatch(library, /arcads/i);
  assert.doesNotMatch(library, /up to 14 reference|generate `1:1` or `9:16` and crop/);
  assert.doesNotMatch(library, /BRAND\.md|safety-suffixes\.md/);
});

test('creative reviewer is read-only, enforces the single-reference MuAPI limit, and has deny rules', () => {
  assert.match(reviewer, /mode: subagent/);
  assert.match(reviewer, /nano-banana-2-edit/);
  assert.match(reviewer, /at most 1 on the\s+hosted MuAPI `muapi_image_edit` single-`image_url`/);
  assert.match(reviewer, /action: edit[\s\S]*?effect: deny/);
  assert.match(reviewer, /action: shell[\s\S]*?effect: deny/);
  assert.match(reviewer, /action: read[\s\S]*?resource: "\*\.env"[\s\S]*?effect: deny/);
});

test('nano-banana skill docs and config no longer reference the previous MCP provider', () => {
  const configText = fs.readFileSync(path.join(root, 'opencode.json'), 'utf8');
  const config = JSON.parse(configText);
  assert.equal(config.mcp.servers.muapi.url, 'https://api.muapi.ai/mcp');
  assert.equal(config.mcp.servers.muapi.oauth, false);
  assert.equal(config.mcp.servers.muapi.headers.Authorization, 'Bearer {env:MUAPI_API_KEY}');
  assert.equal(config.mcp.servers.arcads, undefined);

  for (const rel of [
    'AGENTS.md',
    'README.md',
    'docs/IMPLEMENTATION_SPEC.md',
    'docs/NANO-BANANA-IMAGE-AD-ADAPTATION.md',
    'docs/CHATGPT-IMAGE-AD-ADAPTATION.md',
    '.opencode/skills/meta-ad-creative/SKILL.md',
    '.opencode/commands/meta-creative.md',
    '.opencode/agents/meta-creative-reviewer.md',
  ]) {
    const text = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.doesNotMatch(text, /arcads/i, `${rel} still references the previous provider`);
  }
});
