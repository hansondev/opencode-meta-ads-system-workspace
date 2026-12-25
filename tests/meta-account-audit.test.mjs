import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateOpencode } from '../scripts/validate-opencode.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8');

test('account audit skill and command are discovered and valid', () => {
  const result = validateOpencode(root);
  assert.equal(result.ok, true, result.errors.join('; '));
  assert.ok(result.data.skills.includes('meta-account-audit'));
  assert.ok(result.data.commands.includes('meta-audit'));
});

test('account audit skill keeps the workflow read-only and coverage-gated', () => {
  const skill = read('.opencode/skills/meta-account-audit/SKILL.md');
  for (const required of [
    'Read-only without exception',
    'requested = returned + missing + inaccessible',
    'COVERAGE_OK',
    'PARTIAL_COVERAGE',
    'NO_COVERAGE',
    'NO_CREATIVES_IN_SCOPE',
    'INVALID_COUNTS',
    'scripts/meta-audit-coverage.mjs',
    'partial coverage',
    'audit PARTIAL',
    'reports/meta-account-audit/<ACCOUNT_ID>/<YYYY-MM-DD>.md',
    'cannot\n  satisfy campaign preflight',
  ]) {
    assert.ok(skill.includes(required), `missing skill contract: ${required}`);
  }
  assert.match(skill, /never read\s+`\.env`/i);
  assert.doesNotMatch(skill, /graph\.facebook\.com|ACCESS_TOKEN=/);
});

test('meta-audit command invokes the skill and forbids writes', () => {
  const command = read('.opencode/commands/meta-audit.md');
  assert.match(command, /`meta-account-audit` skill/);
  assert.match(command, /read-only/i);
  assert.match(command, /never.*Meta write|write endpoints/i);
  assert.match(command, /reports\/meta-account-audit/);
  assert.match(command, /audit PARTIAL/);
});

test('account audit template carries evidence, gaps, and separate approval sections', () => {
  const template = read('templates/account-audit.md');
  for (const heading of [
    '## Audit Metadata',
    '## Source Reconciliation',
    '## Account Snapshot',
    '## Structure Map',
    '## Settings Inventory',
    '## Targeting Playbook',
    '## Creative and Copy Inventory',
    '## Performance',
    '## Top Performers',
    '## Underperformers and Fatigue',
    '## Breakdown Analysis',
    '## Learnings for New Ads',
    '## Data Gaps',
    '## Findings and Recommendations',
    '## Approval-Needed Next Actions',
    '## Appendix — Queries and Evidence',
    '## Changelog',
  ]) {
    assert.ok(template.includes(heading), `missing template heading: ${heading}`);
  }
  assert.match(template, /UNAVAILABLE — <reason>/);
  assert.match(template, /`N\/A` only for an undefined rate/);
  assert.match(template, /No action below has been executed/);
  assert.match(template, /coverage gate/i);
});

test('private account audit reports are gitignored', () => {
  const lines = read('.gitignore').split(/\r?\n/).map((line) => line.trim());
  assert.ok(lines.includes('reports/meta-account-audit/'));
  assert.ok(!lines.includes('!reports/meta-account-audit/'));
});

test('adapted upstream commit is recorded consistently', () => {
  const revisions = JSON.parse(read('docs/UPSTREAM-REVISIONS.json'));
  const source = revisions.additional_sources['hermes-ad-agent'];
  const skill = read('.opencode/skills/meta-account-audit/SKILL.md');
  assert.equal(source.repository, 'https://github.com/mrpaidsocial/hermes-ad-agent.git');
  assert.equal(source.commit, '9a705d7ffa5827269d75e23b3f136309fbb3f321');
  assert.ok(skill.includes(source.commit));
});
