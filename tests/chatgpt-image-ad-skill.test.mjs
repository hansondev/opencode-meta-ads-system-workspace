import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const skillDir = path.join(root, '.opencode', 'skills', 'chatgpt-image-ad');
const libraryPath = path.join(root, '.opencode', 'skills', 'nano-banana-image-ad', 'references', 'prompt-library.md');

test('chatgpt-image-ad skill exists and is migrated to MuAPI hosted MCP', () => {
  const skill = read('.opencode/skills/chatgpt-image-ad/SKILL.md');
  assert.match(skill, /^---\r?\nname: chatgpt-image-ad\r?\n/);
  assert.match(skill, /description: .*MuAPI hosted MCP/);
  assert.match(skill, /meta-ad-creative/);
  assert.match(skill, /assets\/creatives\/<strategy-id>\//);
  assert.match(skill, /approval_status/);
  assert.match(skill, /logs\/creative-usage\.jsonl/);
  assert.match(skill, /gpt-image-2/);
  assert.match(skill, /muapi_image_generate/);
  assert.match(skill, /muapi_image_edit/);
  assert.match(skill, /muapi_upload_image/);
  assert.match(skill, /muapi_predict_result/);
  assert.match(skill, /muapi_account_balance/);
  assert.match(skill, /search_models/);
  assert.match(skill, /MUAPI_API_KEY/);
  assert.match(skill, /https:\/\/api\.muapi\.ai\/mcp/);
  assert.match(skill, /-32001 Missing credentials/);
  assert.match(skill, /`image_url`/);
  assert.match(skill, /single[^\n]*(?:URL|source image|reference)/i);
  assert.match(skill, /\/meta-copy/);
  assert.match(skill, /\/meta-preflight/);
  assert.match(skill, /PAUSED/);
  assert.match(skill, /meta-ad-creative\/SKILL\.md/);
  assert.match(skill, /source\.adapter.*muapi-mcp|`muapi-mcp`/);
  assert.match(skill, /do not call\s+`muapi_account_topup`, `muapi_keys_create`, `muapi_keys_delete`/);
  assert.doesNotMatch(skill, /muapi_account_topup\(|muapi_keys_create\(|muapi_keys_delete\(/);
  // Previous-provider tooling and limits must be gone from the migrated skill.
  assert.doesNotMatch(skill, /arcads|arcads_generate_image_gpt|arcads_watch_asset|arcads_get_upload_url|arcads_list_products|arcads_get_asset/i);
  assert.doesNotMatch(skill, /Max 5 reference images|referenceImages|nbGenerations/);
  assert.doesNotMatch(skill, /creditsCharged|usedDailyLimit/);
  assert.doesNotMatch(skill, /\$HERMES_HOME|~\/\.hermes|outputs\/chatgpt-image-ad|meta-ad-launcher\b/);
  assert.doesNotMatch(skill, /Read[^\n]*BRAND\.md/);
  assert.ok(fs.existsSync(path.join(skillDir, 'LICENSE.md')));
  assert.ok(fs.existsSync(path.join(skillDir, 'references', 'prompting-guide.md')));
  assert.ok(fs.existsSync(libraryPath));

  const library = read('.opencode/skills/nano-banana-image-ad/references/prompt-library.md');
  assert.doesNotMatch(library, /Max 5 reference images/);
  assert.match(library, /MuAPI hosted MCP/);
  assert.match(library, /single `image_url`/);
});

test('gpt-image-2 prompting guide keeps MuAPI limits and safety suffixes', () => {
  const guide = read('.opencode/skills/chatgpt-image-ad/references/prompting-guide.md');
  for (const suffix of ['[NO PLATFORM CHROME]', '[EDGE-SAFE]', '[TEXT FIDELITY]']) {
    assert.ok(guide.includes(suffix), `prompting guide missing ${suffix}`);
  }
  assert.match(guide, /NO_CHROME_SUFFIX/);
  assert.match(guide, /SAFE_ZONE_SUFFIX/);
  assert.match(guide, /GLYPH_SAFETY_SUFFIX/);
  assert.match(guide, /MuAPI hosted MCP/);
  assert.match(guide, /Model family is `gpt-image-2`/);
  assert.match(guide, /gpt-image-2-text-to-image/);
  assert.match(guide, /gpt-image-2-image-to-image/);
  assert.match(guide, /One reference image per `muapi_image_edit` call/);
  assert.match(guide, /`auto`, `1:1`, `16:9`, `9:16`, `4:3`, `3:4`/);
  assert.match(guide, /`num_images` 1-4/);
  assert.match(guide, /BOTH columns' values explicitly/);
  assert.match(guide, /Retry cap:/);
  assert.match(guide, /nano-banana-image-ad\/references\/prompt-library\.md/);
  assert.doesNotMatch(guide, /Max 5 reference images|arcads|creditsCharged|usedDailyLimit|\$HERMES_HOME|~\/\.hermes|BRAND\.md/i);
});

test('routing is consistent across creative phase, command, orchestrator, and both image skills', () => {
  const creativeSkill = read('.opencode/skills/meta-ad-creative/SKILL.md');
  const creativeCommand = read('.opencode/commands/meta-creative.md');
  const systemSkill = read('.opencode/skills/meta-system/SKILL.md');
  const nanoSkill = read('.opencode/skills/nano-banana-image-ad/SKILL.md');

  assert.match(creativeSkill, /load the `chatgpt-image-ad` skill/);
  assert.match(creativeSkill, /muapi_image_generate/);
  assert.match(creativeSkill, /muapi_image_edit/);
  assert.match(creativeSkill, /muapi_predict_result/);
  assert.match(creativeSkill, /MUAPI_API_KEY/);
  assert.doesNotMatch(creativeSkill, /arcads_generate_image_gpt|arcads/i);
  assert.match(creativeSkill, /acceptable/);

  assert.match(creativeCommand, /load `chatgpt-image-ad`/);
  assert.match(creativeCommand, /muapi_image_generate/);
  assert.match(creativeCommand, /muapi_image_edit/);
  assert.match(creativeCommand, /muapi_upload_image/);
  assert.match(creativeCommand, /muapi_predict_result/);
  assert.doesNotMatch(creativeCommand, /arcads/i);

  assert.match(systemSkill, /typography\/UI assets follow `chatgpt-image-ad`/);
  assert.match(nanoSkill, /route to the\s+`chatgpt-image-ad` skill/);
  assert.match(nanoSkill, /MUAPI_API_KEY/);
  assert.match(nanoSkill, /muapi_image_generate/);
  assert.match(nanoSkill, /muapi_image_edit/);
  assert.match(nanoSkill, /muapi_upload_image/);
  assert.match(nanoSkill, /muapi_predict_result/);
  assert.match(nanoSkill, /muapi_account_balance/);
  assert.doesNotMatch(nanoSkill, /arcads/i);
});

test('creative reviewer covers MuAPI/gpt-image-2 checks and keeps read-only denies', () => {
  const reviewer = read('.opencode/agents/meta-creative-reviewer.md');
  assert.match(reviewer, /gpt-image-2/);
  assert.match(reviewer, /chatgpt-image-ad/);
  assert.match(reviewer, /muapi-mcp/);
  assert.match(reviewer, /single-`image_url`|single `image_url`|at most 1/);
  assert.match(reviewer, /BOTH\s+columns/);
  assert.match(reviewer, /obsolete non-MuAPI tooling/);
  assert.match(reviewer, /source\.adapter`\/`source\.model` not matching/);
  assert.match(reviewer, /reference count\s+exceeding the approved/);
  assert.match(reviewer, /mode: subagent/);

  const frontmatter = reviewer.split('---')[1];
  const denyBlock = (action, resource) => {
    const escaped = resource.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`action: ${action}\\s*\\n\\s*resource: "${escaped}"\\s*\\n\\s*effect: deny`);
  };
  for (const action of ['edit', 'shell', 'webfetch', 'websearch', 'subagent', 'external_directory']) {
    assert.match(frontmatter, denyBlock(action, '*'), `missing deny for ${action}`);
  }
  for (const action of ['glob', 'grep']) {
    assert.match(frontmatter, denyBlock(action, '*'), `missing deny for ${action}`);
  }
  for (const resource of ['*.env', '*.env.*', '*credentials*', '*.pem', '*.key']) {
    assert.match(frontmatter, denyBlock('read', resource), `missing read deny for ${resource}`);
  }
});

test('MuAPI MCP is configured in opencode.json without replacing existing servers or storing secrets', () => {
  const configText = read('opencode.json');
  const config = JSON.parse(configText);
  const servers = config.mcp?.servers ?? {};
  assert.deepEqual(Object.keys(servers).sort(), ['meta-ads', 'meta-ads-library', 'muapi']);
  assert.deepEqual(servers.muapi, {
    type: 'remote',
    url: 'https://api.muapi.ai/mcp',
    oauth: false,
    headers: { Authorization: 'Bearer {env:MUAPI_API_KEY}' },
  });
  assert.equal(servers.arcads, undefined);
  assert.doesNotMatch(configText, /arcads/i);
  assert.equal(servers['meta-ads'].type, 'remote');
  assert.equal(servers['meta-ads'].url, 'https://mcp.facebook.com/ads');
  assert.equal(servers['meta-ads'].oauth, false);
  assert.equal(servers['meta-ads'].headers?.Authorization, 'Bearer {env:META_ADS_ACCESS_TOKEN}');
  assert.deepEqual(servers['meta-ads-library'].command, ['cmd', '/d', '/c', 'npx', '-y', '@thenavidm/facebook-ad-library-mcp-cli@0.6.1']);
  assert.deepEqual(servers['meta-ads-library'].environment, { FBADS_BACKEND: 'browser' });
  assert.doesNotMatch(configText, /Bearer\s+(?!\{env:)[A-Za-z0-9._-]{10,}/);
  assert.match(read('.env.example'), /^MUAPI_API_KEY=your-muapi-api-key$/m);
});

test('docs, AGENTS.md, and spec reflect the MuAPI provider migration', () => {
  const spec = read('docs/IMPLEMENTATION_SPEC.md');
  const agents = read('AGENTS.md');
  const readme = read('README.md');
  const doc = read('docs/CHATGPT-IMAGE-AD-ADAPTATION.md');
  const upstream = read('docs/UPSTREAM-REVISIONS.json');

  assert.match(spec, /`muapi`/);
  assert.match(spec, /muapi_image_generate/);
  assert.match(spec, /muapi_predict_result/);
  assert.match(spec, /MUAPI_API_KEY/);
  assert.doesNotMatch(spec, /max-5-reference upload flow/);
  assert.doesNotMatch(spec, /`creditsCharged`-only cost gate.*MuAPI|MuAPI.*`creditsCharged`-only/);
  assert.doesNotMatch(spec, /Upstream `chatgpt-image-ad`[^\n]*remain outside/);
  assert.match(agents, /muapi` hosted MCP server/);
  assert.match(agents, /MUAPI_API_KEY/);
  assert.doesNotMatch(agents, /arcads|arcads_generate_image_gpt/i);
  assert.match(readme, /MuAPI hosted MCP server/);
  assert.match(readme, /MUAPI_API_KEY/);
  assert.doesNotMatch(readme, /arcads/i);
  assert.match(doc, /Provider migration/);
  assert.match(doc, /muapi_image_generate/);
  assert.match(doc, /muapi_predict_result/);
  assert.match(doc, /-32001 Missing credentials/);
  assert.match(doc, /opencode mcp list/i);
  assert.match(upstream, /MuAPI hosted MCP/);
  assert.doesNotMatch(upstream, /arcads/i);
  assert.match(spec, /nano-banana-2-edit/);
  assert.doesNotMatch(spec, /arcads/i);
});
