import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXPECTED_COMMANDS } from '../scripts/validate-opencode.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const skillDir = path.join(root, '.opencode', 'skills', 'meta-campaigns');
const skill = fs.readFileSync(path.join(skillDir, 'SKILL.md'), 'utf8');
const reference = fs.readFileSync(path.join(skillDir, 'references', 'rebuild-fields.md'), 'utf8');
const createCommand = fs.readFileSync(path.join(root, '.opencode', 'commands', 'meta-create-paused.md'), 'utf8');
const activateCommand = fs.readFileSync(path.join(root, '.opencode', 'commands', 'meta-activate.md'), 'utf8');
const preflightCommand = fs.readFileSync(path.join(root, '.opencode', 'commands', 'meta-preflight.md'), 'utf8');
const retireCommand = fs.readFileSync(path.join(root, '.opencode', 'commands', 'meta-retire.md'), 'utf8');
const reviewer = fs.readFileSync(path.join(root, '.opencode', 'agents', 'meta-reviewer.md'), 'utf8');
const ledgerPath = path.join(root, 'templates', 'launch-ledger.example.json');
const gitignore = fs.readFileSync(path.join(root, '.gitignore'), 'utf8');
const upstream = JSON.parse(fs.readFileSync(path.join(root, 'docs', 'UPSTREAM-REVISIONS.json'), 'utf8'));

test('meta-campaigns skill adapts meta-ad-launcher to workspace paths and gates', () => {
  assert.match(skill, /^---\r?\nname: meta-campaigns\r?\ndescription: .+/);
  assert.match(skill, /meta-ad-launcher/);
  assert.match(skill, /validate-campaign-preflight\.mjs/);
  assert.match(skill, /validate-strategy\.mjs/);
  assert.match(skill, /plan_digest/);
  assert.match(skill, /references\/rebuild-fields\.md/);
  assert.match(skill, /ad-runs\/<.*>\/ledger\.json/);
  assert.match(skill, /copy-pool\.txt/);
  assert.match(skill, /one flexible creative per media asset/i);
  assert.match(skill, /asset_feed_spec/);
  assert.match(skill, /5 \/ 5 \/ 3/);
  assert.match(skill, /meta ads creative create/);
  assert.match(skill, /video_status/);
  assert.match(skill, /\/meta-retire/);
  assert.match(skill, /existing.*mirror.*new|existing.*structure.*mirror/is);
  assert.match(skill, /destination\.mirrored_fields/);
  assert.match(skill, /activation-approval\.json/);
  assert.match(skill, /validated preflight `destination` block|validated `destination` block/i);
  assert.match(skill, /direct Graph API|Graph API direct HTTP requests are \*\*not\*\* used/i);
  assert.match(skill, /-32602/);
  assert.match(skill, /gradually rolled out/);
  assert.match(skill, /tracking\/tracking-config\.md/);
  assert.match(skill, /context\/\*\.md/);
  assert.doesNotMatch(skill, /\$HERMES_HOME|~\/\.hermes|BRAND\.md|memory\/accounts|source \.env|graph\.facebook\.com|access_token=/i);
});

test('rebuild-fields reference is workspace-scoped and excludes direct Graph reads', () => {
  assert.match(reference, /Tier B/);
  assert.match(reference, /Tier C/);
  assert.match(reference, /ad-runs\/<.*>\/reference/);
  assert.match(reference, /Verify after create/);
  assert.match(reference, /Cloning rules/);
  assert.match(reference, /effective_\*/);
  assert.match(reference, /degrees_of_freedom_spec/);
  assert.match(reference, /unverifiable on this tier/);
  assert.match(reference, /no direct Graph API tier|There is no direct Graph API tier/i);
  assert.doesNotMatch(reference, /\$HERMES_HOME|~\/\.hermes|BRAND\.md|memory\/accounts|curl -s "https:\/\/graph\.facebook\.com|access_token=\$|source \.env/i);
});

test('launch commands and retire command wire launcher gates into the workflow', () => {
  for (const [name, command] of [
    ['meta-create-paused', createCommand],
    ['meta-activate', activateCommand],
    ['meta-preflight', preflightCommand],
    ['meta-retire', retireCommand],
  ]) {
    assert.match(command, /^---\r?\ndescription: .+/, `${name} needs frontmatter description`);
    assert.match(command, /meta-campaigns/, `${name} must invoke meta-campaigns`);
  }
  assert.match(createCommand, /copy approval gate/i);
  assert.match(createCommand, /copy-pool\.txt/);
  assert.match(createCommand, /ledger\.json/);
  assert.match(createCommand, /asset_feed_spec/);
  assert.match(createCommand, /5\/5\/3|5\/5\/3/);
  assert.match(createCommand, /\/meta-retire/);
  assert.match(activateCommand, /ledger\.json/);
  assert.match(activateCommand, /scope: "activate"/);
  assert.match(preflightCommand, /destination/i);
  assert.match(preflightCommand, /backend/i);
  assert.match(createCommand, /destination/i);
  assert.match(retireCommand, /run-owned/i);
  assert.match(retireCommand, /source": "existing"/);
  assert.match(retireCommand, /DELETED/);
  assert.match(retireCommand, /never delete a campaign or ad set that existed before the run/i);
  assert.deepEqual(EXPECTED_COMMANDS.includes('meta-retire'), true);
});

test('meta-reviewer includes launcher execution plan checks', () => {
  assert.match(reviewer, /Launcher execution plan/);
  assert.match(reviewer, /copy approval gate/i);
  assert.match(reviewer, /ad-runs\/<run>\/ledger\.json|ad-runs\//);
  assert.match(reviewer, /direct Graph API/);
  assert.match(reviewer, /5\/5\/3/);
  assert.match(reviewer, /mode: subagent/);
});

test('launch ledger template is valid JSON with the contract fields', () => {
  const ledger = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'));
  for (const key of [
    'schema_version',
    'run_key',
    'created_at',
    'workspace_root',
    'backend',
    'creative_backend',
    'ad_account',
    'preflight_path',
    'plan_digest',
    'plan',
    'plan_approval',
    'copy_handoff_path',
    'copy_handoff_version',
    'copy_pool_hash',
    'copy_approval',
    'objects',
    'events',
  ]) {
    assert.ok(Object.hasOwn(ledger, key), `ledger template missing ${key}`);
  }
  assert.equal(ledger.plan.expected_creatives, ledger.plan.media_assets.length);
  assert.equal(ledger.plan.expected_ads, ledger.plan.media_assets.length);
  assert.equal(ledger.plan.variants_per_creative.bodies, 5);
  assert.equal(ledger.plan.variants_per_creative.titles, 5);
  assert.equal(ledger.plan.variants_per_creative.descriptions, 3);
});

test('ad-runs is gitignored and upstream revision records the launcher adaptation', () => {
  assert.match(gitignore, /^ad-runs\/$/m);
  const hermes = upstream.additional_sources['hermes-ad-agent'];
  assert.match(hermes.used_for, /meta-ad-launcher/);
  assert.match(hermes.used_for, /meta-campaigns/);
});
