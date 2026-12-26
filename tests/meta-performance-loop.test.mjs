import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validateOpencode, EXPECTED_SKILLS, EXPECTED_COMMANDS, EXPECTED_AGENTS } from '../scripts/validate-opencode.mjs';
import { validatePerformanceReportText, REQUIRED_SECTIONS } from '../scripts/validate-performance-report.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8');

const skill = read('.opencode/skills/meta-performance-loop/SKILL.md');
const command = read('.opencode/commands/meta-performance.md');
const reviewer = read('.opencode/agents/meta-performance-reviewer.md');
const template = read('templates/performance-check.md');
const example = read('templates/performance-check.example.md');
const validatorScript = path.join(root, 'scripts', 'validate-performance-report.mjs');

test('performance loop skill, command, and reviewer are registered in validate-opencode', () => {
  const result = validateOpencode(root);
  assert.equal(result.ok, true, result.errors.join('; '));
  assert.ok(EXPECTED_SKILLS.includes('meta-performance-loop'));
  assert.ok(EXPECTED_COMMANDS.includes('meta-performance'));
  assert.ok(EXPECTED_AGENTS.includes('meta-performance-reviewer'));
  assert.ok(result.data.skills.includes('meta-performance-loop'));
  assert.ok(result.data.commands.includes('meta-performance'));
  assert.ok(result.data.agents.includes('meta-performance-reviewer'));
});

test('meta-performance-loop skill keeps the read-only, evidence-grounded contract', () => {
  assert.match(skill, /^---\r?\nname: meta-performance-loop\r?\ndescription: .+/);
  for (const required of [
    'Read-only',
    'Never fabricate a number',
    'Goals come from the user',
    'Name the conversion',
    'No implied causality',
    'State the window, timezone, currency, and attribution',
    'Auth before data, and empty is not healthy',
    'UNAVAILABLE — <reason>',
    'SEMANTIC MISMATCH',
    'ads_insights_performance_trend',
    'meta ads insights get',
    'kill_thresholds',
    'scale_thresholds',
    'after_spend_major',
    'Winner',
    'Loser',
    'Watch',
    'Insufficient data',
    'reports/meta-performance/<YYYY-MM-DD>-<scope-slug>.md',
    'templates/performance-check.md',
    'scripts/validate-performance-report.mjs',
    'meta-performance-reviewer',
    '/meta-creative',
    '/meta-copy',
    '/meta-preflight',
    '/meta-create-paused',
    '/meta-activate',
    '/meta-retire',
    '/meta-audit',
    '/meta-report',
    '2 to 4 recommendations',
  ]) {
    assert.ok(skill.includes(required), `missing skill contract: ${required}`);
  }
  assert.doesNotMatch(skill, /\$HERMES_HOME|~\/\.hermes|setup-state|BRAND\.md|memory\/accounts|hermes cron|Graph SDK|graph\.facebook\.com|access_token=|source \.env/i);
  assert.doesNotMatch(skill, /\|\s*create\s*\|/i);
});

test('meta-performance command and reviewer enforce auth-first, validation, and unexecuted actions', () => {
  assert.match(command, /^---\r?\ndescription: .+/);
  assert.match(command, /meta-performance-loop/);
  assert.match(command, /reports\/meta-performance\/<YYYY-MM-DD>-<scope-slug>\.md/);
  assert.match(command, /validate-performance-report\.mjs/);
  assert.match(command, /meta-performance-reviewer/);
  assert.match(command, /connection check/i);
  assert.match(command, /never present an empty result as a quiet window/i);
  assert.match(command, /unexecuted/i);
  assert.match(command, /\/meta-report/);
  assert.match(command, /\/meta-audit/);

  assert.match(reviewer, /^---\r?\ndescription: .+\r?\nmode: subagent\r?\npermissions:\r?\n/);
  for (const check of [
    'Auth-before-data',
    'Conversion semantics and math',
    'Goal sourcing and threshold judgement',
    'Recommendations and approval safety',
    'UNAVAILABLE — <reason>',
    'SEMANTIC MISMATCH',
    'no action has been',
    'unexecuted status',
    'reports/meta-performance/',
    'PASS_WITH_NOTES',
    'BLOCK',
  ]) {
    assert.ok(reviewer.includes(check), `missing reviewer check: ${check}`);
  }
  assert.match(reviewer, /Never edit files, never run commands or Meta calls/);
});

test('performance-check template and example satisfy the validator contract', () => {
  for (const heading of REQUIRED_SECTIONS) {
    assert.ok(template.includes(`## ${heading}`), `template missing heading: ${heading}`);
    assert.ok(example.includes(`## ${heading}`), `example missing heading: ${heading}`);
  }
  for (const label of ['Ad account', 'Backend', 'Window', 'Time zone', 'Currency', 'Attribution window', 'Configured conversion', 'Goal source', 'Collection timestamp (UTC)', 'Report path']) {
    assert.ok(template.includes(`| ${label} |`), `template missing metadata label: ${label}`);
  }
  const result = validatePerformanceReportText(example);
  assert.equal(result.ok, true, result.errors.join('; '));
  assert.equal(result.data.recommendationCount, 2);
});

test('validate-performance-report rejects missing structure, bad recommendation count, placeholders, and secrets', () => {
  const cases = [
    ['missing section', example.replace('## Totals', '## Total Results'), /Missing required section/],
    ['missing metadata', example.replace('| Backend | MCP (`meta-ads` server tools) |', '| Server | MCP |'), /Backend/],
    ['empty metadata value', example.replace('| Currency | USD |', '| Currency |  |'), /Currency.*empty value/],
    ['report path outside private folder', example.replace('`reports/meta-performance/2026-12-26-account.md`', '`reports/2026-12-26-account.md`'), /reports\/meta-performance/],
    ['too few recommendations', example.replace(/^1\. .*$/m, '').replace(/^2\. .*$/m, ''), /2 to 4 numbered items/],
    ['too many recommendations', example.replace('## Recommendations (Unexecuted Proposals)\n\n', '## Recommendations (Unexecuted Proposals)\n\n3. Extra one.\n4. Extra two.\n5. Extra three.\n'), /2 to 4 numbered items/],
    ['placeholder marker', example.replace('2026-12-26', '{{DATE}}'), /placeholder/i],
    ['access token secret', `${example}\naccess_token=EAABsecretvalue123456\n`, /Credential-like content/],
    ['bearer header secret', `${example}\nAuthorization: Bearer abcdef1234567890\n`, /Credential-like content/],
    ['missing unexecuted wording', example.replace(/No action below has been executed\.?\s*/i, ''), /No action below has been executed/],
    ['missing connection check wording', example.replace(/connection check/gi, 'adapter note'), /connection check/i],
    ['missing verdict vs goals', example.replace(/\*\*Verdict vs goals:\*\*.*/i, ''), /Verdict vs goals/],
  ];
  for (const [name, text, expected] of cases) {
    const result = validatePerformanceReportText(text);
    assert.equal(result.ok, false, `${name} should fail`);
    assert.ok(result.errors.some((e) => expected.test(e)), `${name}: ${result.errors.join('; ')}`);
  }
});

test('validate-performance-report CLI exit codes are 0 pass, 1 findings, 2 input error', () => {
  const ok = spawnSync(process.execPath, [validatorScript, 'templates/performance-check.example.md'], { cwd: root, encoding: 'utf8' });
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /OK: performance report/);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'perf-report-'));
  const bad = path.join(tmp, 'bad.md');
  fs.writeFileSync(bad, example.replace('## Totals', '## Summary'));
  const fail = spawnSync(process.execPath, [validatorScript, bad], { cwd: root, encoding: 'utf8' });
  assert.equal(fail.status, 1, fail.stdout);

  const usage = spawnSync(process.execPath, [validatorScript], { cwd: root, encoding: 'utf8' });
  assert.equal(usage.status, 2);

  const json = spawnSync(process.execPath, [validatorScript, 'templates/performance-check.example.md', '--json'], { cwd: root, encoding: 'utf8' });
  assert.equal(json.status, 0, json.stderr);
  const parsed = JSON.parse(json.stdout);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.data.recommendationCount, 2);
});

test('private reports, upstream revision, and workspace routing are wired', () => {
  const ignore = read('.gitignore').split(/\r?\n/).map((line) => line.trim());
  assert.ok(ignore.includes('reports/meta-performance/'));
  assert.ok(!ignore.includes('!reports/meta-performance/'));

  const revisions = JSON.parse(read('docs/UPSTREAM-REVISIONS.json'));
  const hermes = revisions.additional_sources['hermes-ad-agent'];
  assert.match(hermes.used_for, /meta-performance-loop/);
  assert.equal(hermes.commit, '9a705d7ffa5827269d75e23b3f136309fbb3f321');

  const agents = read('AGENTS.md');
  for (const required of ['/meta-performance', 'meta-performance-loop', 'meta-performance-reviewer', 'reports/meta-performance/', 'validate-performance-report.mjs']) {
    assert.ok(agents.includes(required), `AGENTS.md missing ${required}`);
  }
  const readme = read('README.md');
  for (const required of ['meta-performance', '/meta-performance', 'META-PERFORMANCE-LOOP-ADAPTATION.md']) {
    assert.ok(readme.includes(required), `README.md missing ${required}`);
  }
  const spec = read('docs/IMPLEMENTATION_SPEC.md');
  for (const required of ['meta-performance-loop', '§6.8', '6.8 Performance check', 'validate-performance-report.mjs']) {
    assert.ok(spec.includes(required) || spec.includes(required.replace('§', '')), `IMPLEMENTATION_SPEC missing ${required}`);
  }
  const system = read('.opencode/skills/meta-system/SKILL.md');
  assert.match(system, /\/meta-performance/);
  assert.match(system, /meta-performance-reviewer/);

  const reportSkill = read('.opencode/skills/meta-report/SKILL.md');
  assert.match(reportSkill, /\/meta-performance/);
  assert.doesNotMatch(reportSkill, /Graph SDK\/HTTP/);
  assert.doesNotMatch(reportSkill, /read-only credentials from environment variables/);
  assert.doesNotMatch(reportSkill, /Marketing API with read-only credentials/);
  assert.doesNotMatch(reportSkill, /Prefer an Authorization header/);
});
