import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validateProductionPlanMarkdown } from '../scripts/validate-production-plan.mjs';

const workspaceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const examplePath = path.join(workspaceRoot, 'templates', 'production-plan-example.md');
const templatePath = path.join(workspaceRoot, 'templates', 'production-plan.template.md');
const validatorPath = path.join(workspaceRoot, 'scripts', 'validate-production-plan.mjs');
const example = fs.readFileSync(examplePath, 'utf8');

function mutate(from, to) {
  assert.ok(example.includes(from), `fixture missing: ${from}`);
  return example.replace(from, to);
}

test('production plan example fixture passes with expected summary', () => {
  const res = validateProductionPlanMarkdown(example, 'production-plan-example.md');
  assert.equal(res.ok, true, res.errors.join('; '));
  assert.equal(res.summary.plan_id, '2026-12-24-example-video');
  assert.equal(res.summary.runtime.total_estimated_runtime_seconds, 28);
  assert.equal(res.summary.runtime.target_seconds, 30);
  assert.equal(res.summary.av_rows, 6);
  assert.equal(res.summary.shots, 6);
  assert.equal(res.summary.setups, 3);
  assert.equal(res.summary.batch_rows, 3);
});

test('production plan template is rejected for placeholders and missing values', () => {
  const res = validateProductionPlanMarkdown(fs.readFileSync(templatePath, 'utf8'), 'template.md');
  assert.equal(res.ok, false);
  assert.ok(res.errors.length > 0);
  assert.ok(res.errors.some((e) => /placeholder/.test(e)));
});

test('runtime math mismatch and over-target runtime fail', () => {
  const mismatch = validateProductionPlanMarkdown(
    mutate('estimated_runtime_seconds: 24.0', 'estimated_runtime_seconds: 20.0'),
  );
  assert.equal(mismatch.ok, false);
  assert.ok(mismatch.errors.some((e) => /estimated_runtime_seconds.*does not match/.test(e)));

  const over = validateProductionPlanMarkdown(
    mutate('runtime_target_seconds: 30', 'runtime_target_seconds: 20'),
  );
  assert.equal(over.ok, false);
  assert.ok(over.errors.some((e) => /exceeds runtime target/.test(e)));

  const wpm = validateProductionPlanMarkdown(
    mutate('wpm_assumption: 140', 'wpm_assumption: 200'),
  );
  assert.equal(wpm.ok, false);
  assert.ok(wpm.errors.some((e) => /wpm_assumption must be a number between 130 and 150/.test(e)));
});

test('two-column AV script requires audio, visual, tags, and no repeated me-talking visual', () => {
  const repeated = mutate(
    '| 1 | [VO] "Most invoices get paid late for one reason: the due date you chose." | Punch-in on face; text pop: "one reason" |',
    '| 1 | [VO] "Most invoices get paid late for one reason: the due date you chose." | Me talking, static face |',
  ).replace(
    '| 2 | [VO] "It is not the client." | B-roll: calendar close-up |',
    '| 2 | [VO] "It is not the client." | Me talking, same framing |',
  );
  const res1 = validateProductionPlanMarkdown(repeated);
  assert.equal(res1.ok, false);
  assert.ok(res1.errors.some((e) => /'me talking' visual repeats/.test(e)));

  const emptyVisual = mutate(
    '| 2 | [VO] "It is not the client." | B-roll: calendar close-up |',
    '| 2 | [VO] "It is not the client." |  |',
  );
  const res2 = validateProductionPlanMarkdown(emptyVisual);
  assert.equal(res2.ok, false);
  assert.ok(res2.errors.some((e) => /VISUAL cell is empty/.test(e)));

  const missingTag = mutate(
    '| 4 | [Dialogue] "Here is the fix: net-7, not net-30." | Back to face, medium; prop: printed invoice |',
    '| 4 | "Here is the fix: net-7, not net-30." | Back to face, medium; prop: printed invoice |',
  );
  const res3 = validateProductionPlanMarkdown(missingTag);
  assert.equal(res3.ok, false);
  assert.ok(res3.errors.some((e) => /missing production tag/.test(e)));

  const bareTagCell = mutate(
    '| 5 | [VO] "Send it the day the work ships and watch the calendar." | Hands slide invoice across desk; [Action] marker circles day one |',
    '| 5 | [VO] "Send it the day the work ships and watch the calendar." | [Action] |',
  );
  const res4 = validateProductionPlanMarkdown(bareTagCell);
  assert.equal(res4.ok, true, res4.errors.join('; '));
});

test('storyboard skip requires a recorded reason', () => {
  const skippedNoReason = mutate('- **Fidelity:** shot table', '- **Fidelity:** skipped');
  const res = validateProductionPlanMarkdown(skippedNoReason);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /missing or empty field "why skipped"/.test(e)));

  const skippedWithReason = mutate(
    '- **Fidelity:** shot table',
    '- **Fidelity:** skipped\n- **Why skipped:** one talking-head setup needs a shot list, not panels',
  );
  const okRes = validateProductionPlanMarkdown(skippedWithReason);
  assert.equal(okRes.ok, true, okRes.errors.join('; '));
});

test('shot list numbering, setup batching, and footage labels are enforced', () => {
  const duplicate = mutate(
    '| 2 | Claim | Calendar B-roll | CU, top-down | B (tabletop) | [VO] claim line part 1 | Calendar | 4 |',
    '| 1 | Claim | Calendar B-roll | CU, top-down | B (tabletop) | [VO] claim line part 1 | Calendar | 4 |',
  );
  const res1 = validateProductionPlanMarkdown(duplicate);
  assert.equal(res1.ok, false);
  assert.ok(res1.errors.some((e) => /duplicate shot # 1/.test(e)));
  assert.ok(res1.errors.some((e) => /sequential 1\.\.N/.test(e)));

  const batchSetup = mutate('| 3 | C (post / end card) | 6 |', '| 3 | Z (unknown) | 6 |');
  const res2 = validateProductionPlanMarkdown(batchSetup);
  assert.equal(res2.ok, false);
  assert.ok(res2.errors.some((e) => /Batch plan is missing setup from shot list/.test(e)));
  assert.ok(res2.errors.some((e) => /not in the shot list/.test(e)));

  const batchShot = mutate('| 3 | C (post / end card) | 6 |', '| 3 | C (post / end card) | 5 |');
  const res3 = validateProductionPlanMarkdown(batchShot);
  assert.equal(res3.ok, false);
  assert.ok(res3.errors.some((e) => /Batch plan is missing shot #6/.test(e)));

  const noLabel = example.replace(/vid[^\s`]*shot[^\s`]*/gi, 'clip-label');
  const res4 = validateProductionPlanMarkdown(noLabel);
  assert.equal(res4.ok, false);
  assert.ok(res4.errors.some((e) => /footage labeling convention/.test(e)));
});

test('edit-on-paper checklist must be checked with details and honesty keywords', () => {
  const unchecked = mutate(
    '- [x] Table read / stopwatch pass:',
    '- [ ] Table read / stopwatch pass:',
  );
  const res1 = validateProductionPlanMarkdown(unchecked);
  assert.equal(res1.ok, false);
  assert.ok(res1.errors.some((e) => /not checked: Table read/.test(e)));

  const weakHonesty = example.replace(/^- \[x\] Honesty pass:.*$/m, '- [x] Honesty pass: all good.');
  const res2 = validateProductionPlanMarkdown(weakHonesty);
  assert.equal(res2.ok, false);
  assert.ok(res2.errors.some((e) => /Honesty pass must state no staged-as-candid/.test(e)));

  const emptyDetail = example.replace(/^- \[x\] Logic pass:.*$/m, '- [x] Logic pass:');
  const res3 = validateProductionPlanMarkdown(emptyDetail);
  assert.equal(res3.ok, false);
  assert.ok(res3.errors.some((e) => /Logic pass.*needs real details/.test(e)));

  const noFeasibility = example.replace(/^- \[x\] Feasibility pass:.*\r?\n/m, '');
  const res4 = validateProductionPlanMarkdown(noFeasibility);
  assert.equal(res4.ok, false);
  assert.ok(res4.errors.some((e) => /missing checklist item: Feasibility pass/.test(e)));
});

test('missing sections and invalid frontmatter fail closed', () => {
  const noHandoff = example.replace(/## Handoff & Scope[\s\S]*$/, '');
  const res1 = validateProductionPlanMarkdown(noHandoff);
  assert.equal(res1.ok, false);
  assert.ok(res1.errors.some((e) => /Missing required section: Handoff & Scope/.test(e)));

  const creativeWithoutStrategy = mutate('creative_name: "none"', 'creative_name: "VID-UGC_V01"');
  const res2 = validateProductionPlanMarkdown(creativeWithoutStrategy);
  assert.equal(res2.ok, false);
  assert.ok(res2.errors.some((e) => /creative_name must be "none" when strategy_id is "none"/.test(e)));

  const unknownKey = mutate('title: "Example invoice-follow-up video (fixture)"', 'title: "Example invoice-follow-up video (fixture)"\nstatus: "draft"');
  const res3 = validateProductionPlanMarkdown(unknownKey);
  assert.equal(res3.ok, false);
  assert.ok(res3.errors.some((e) => /not an allowed field/.test(e)));
});

test('secrets and placeholder tokens are rejected without echoing the secret', () => {
  const fakeToken = `EAA${'A'.repeat(30)}`;
  const secretDoc = example.replace(
    'Scope notes: fixture plan only;',
    `Scope notes: fixture plan only; token ${fakeToken}`,
  );
  const res = validateProductionPlanMarkdown(secretDoc);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /credential-like secret material/.test(e)));
  assert.ok(!JSON.stringify(res).includes(fakeToken));

  const todoDoc = example.replace('Scope notes: fixture plan only;', 'Scope notes: TODO fill this in;');
  const res2 = validateProductionPlanMarkdown(todoDoc);
  assert.equal(res2.ok, false);
  assert.ok(res2.errors.some((e) => /placeholder tokens/.test(e)));
});

test('frontmatter placeholders in title, format_target, and strategy-linked creative_name fail', () => {
  const bracketTitle = mutate('title: "Example invoice-follow-up video (fixture)"', 'title: "[short video title]"');
  const res1 = validateProductionPlanMarkdown(bracketTitle);
  assert.equal(res1.ok, false);
  assert.ok(res1.errors.some((e) => /frontmatter\.title.*placeholder/.test(e)));

  const bracketFormat = mutate('format_target: "9:16 vertical Reels, 30s"', 'format_target: "[aspect and runtime]"');
  const res2 = validateProductionPlanMarkdown(bracketFormat);
  assert.equal(res2.ok, false);
  assert.ok(res2.errors.some((e) => /frontmatter\.format_target.*placeholder/.test(e)));

  const bracketCreative = mutate(
    'strategy_id: "none"\ncreative_name: "none"',
    'strategy_id: "2026-12-24-example"\ncreative_name: "[creative]"',
  );
  const res3 = validateProductionPlanMarkdown(bracketCreative);
  assert.equal(res3.ok, false);
  assert.ok(res3.errors.some((e) => /frontmatter\.creative_name.*placeholder/.test(e)));
});

test('signed URLs, API keys, tokens, and private keys are rejected without echoing', () => {
  const samples = [
    'https://bucket.s3.amazonaws.com/file.mp4?X-Amz-Signature=abcdef123456',
    'api_key=supersecretvalue123',
    'token: abcdef1234567890',
    '-----BEGIN RSA PRIVATE KEY-----',
  ];
  for (const sample of samples) {
    const doc = example.replace('Scope notes: fixture plan only;', `Scope notes: fixture plan only; ${sample}`);
    const res = validateProductionPlanMarkdown(doc);
    assert.equal(res.ok, false, `expected rejection for ${sample}`);
    assert.ok(res.errors.some((e) => /credential-like secret material/.test(e)), `missing secret error for ${sample}`);
    const serialized = JSON.stringify(res);
    if (sample.includes('Signature=')) assert.ok(!serialized.includes('abcdef123456'));
    if (sample.includes('api_key=')) assert.ok(!serialized.includes('supersecretvalue123'));
  }
});

test('alternate field colon style, escaped pipes, and Shot order batch header are accepted', () => {
  const altColon = mutate('- **One job:**', '- **One job**:');
  const res1 = validateProductionPlanMarkdown(altColon);
  assert.equal(res1.ok, true, res1.errors.join('; '));

  const escapedPipe = mutate(
    'Back to face, medium; prop: printed invoice',
    'Back to face, medium; text pop: "net-7 \\| net-30"',
  );
  const res2 = validateProductionPlanMarkdown(escapedPipe);
  assert.equal(res2.ok, true, res2.errors.join('; '));

  const shotOrderHeader = mutate('| Shoot order | Setup | Shot #s | Notes |', '| Shot order | Setup | Shot #s | Notes |');
  const res3 = validateProductionPlanMarkdown(shotOrderHeader);
  assert.equal(res3.ok, true, res3.errors.join('; '));
});

test('bare production tag is allowed only in AV cells, not as a setup value', () => {
  const setupTag = mutate(
    '| 1 | Hook | Face, punch-in | MCU, eye-level | A (desk, key light) | [VO] hook line | Desk, key light | 4 |',
    '| 1 | Hook | Face, punch-in | MCU, eye-level | [Action] | [VO] hook line | Desk, key light | 4 |',
  );
  const res = validateProductionPlanMarkdown(setupTag);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /Shot List row 1: Setup is empty or a placeholder/.test(e)));
});

test('CLI exit codes and JSON output behave as documented', () => {
  const ok = spawnSync(process.execPath, [validatorPath, examplePath, '--json'], { encoding: 'utf8' });
  assert.equal(ok.status, 0, ok.stderr);
  const parsed = JSON.parse(ok.stdout);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.exit_code, 0);
  assert.equal(parsed.summary.shots, 6);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'plan-validate-'));
  const badFile = path.join(dir, 'bad.md');
  fs.writeFileSync(badFile, mutate('runtime_target_seconds: 30', 'runtime_target_seconds: 5'));
  const bad = spawnSync(process.execPath, [validatorPath, badFile], { encoding: 'utf8' });
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /FAILED:/);

  const help = spawnSync(process.execPath, [validatorPath, '--help'], { encoding: 'utf8' });
  assert.equal(help.status, 0);
  assert.match(help.stdout, /Usage: node scripts\/validate-production-plan\.mjs/);

  const noArgs = spawnSync(process.execPath, [validatorPath], { encoding: 'utf8' });
  assert.equal(noArgs.status, 2);

  const missing = spawnSync(process.execPath, [validatorPath, path.join(dir, 'does-not-exist.md')], { encoding: 'utf8' });
  assert.equal(missing.status, 2);
});
