import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  validateMetaData,
  validateMetaJson,
  validateText,
  reportAsJson,
  reportAsText,
  copyHash,
  parseCopyHandoffMarkdown,
  sequenceRatio,
} from '../scripts/validate-copy.mjs';

const workspaceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const validatorPath = path.join(workspaceRoot, 'scripts', 'validate-copy.mjs');

function validSet() {
  return {
    bodies: [
      'I spent 47 minutes rebuilding the Friday report because three CSV exports broke.',
      'Before: four exports and one manual merge. After: one sheet that reads the same files.',
      'If your Friday report starts with fixing broken exports, check which rows failed first.',
      'Row 418 was missing from last week\'s report. The tool now flags failed rows with a source ID.',
      'Stop merging exports by hand. One sheet reads the files and shows which rows failed.',
    ],
    titles: [
      'One sheet for CSV exports',
      'See which rows failed',
      'Friday report, no merge',
      'Failed imports keep IDs',
      'Skip the manual CSV merge',
    ],
    descriptions: [
      'Flags failed rows with IDs',
      'Tested on weekly reports',
      'One sheet, fewer exports',
    ],
  };
}

function makeTempFile(name, content) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'copy-lint-'));
  const file = path.join(dir, name);
  fs.writeFileSync(file, content);
  return file;
}

test('valid 5/5/3 copy set has no hard findings and a deterministic hash', () => {
  const data = validSet();
  const report = validateMetaData(data, 'copy.json');
  assert.equal(report.hardCount, 0, reportAsText(report));
  assert.equal(report.stats.variant_counts.bodies, 5);
  assert.equal(report.stats.variant_counts.titles, 5);
  assert.equal(report.stats.variant_counts.descriptions, 3);
  assert.match(report.stats.copy_hash, /^sha256:[a-f0-9]{64}$/);
  assert.equal(report.stats.copy_hash, copyHash(data));
  const changed = structuredClone(data);
  changed.titles[0] = 'One sheet for broken exports';
  assert.notEqual(copyHash(changed), report.stats.copy_hash);
  assert.equal(JSON.parse(reportAsJson(report)).hard_count, 0);
});

test('em dash is a hard finding and duplicate is a hard finding', () => {
  const withDash = validateText('This line has an em dash \u2014 bad.', 'draft.txt');
  assert.equal(withDash.hardCount, 1);
  assert.ok(withDash.findings.some((f) => f.severity === 'HARD' && f.code === 'EM_DASH'));

  const data = validSet();
  data.titles[1] = '  ONE SHEET FOR CSV EXPORTS! ';
  const report = validateMetaData(data, 'copy.json');
  assert.ok(report.findings.some((f) => f.severity === 'HARD' && f.code === 'EXACT_DUPLICATE'));
  assert.ok(report.hardCount >= 1);
});

test('copy.json shape, count, and item-type findings use hard and review levels', () => {
  const missing = validateMetaJson('{"bodies": ["only one"]}', 'copy.json');
  assert.ok(missing.findings.some((f) => f.severity === 'HARD' && f.code === 'MISSING_KEY' && f.location === 'titles'));
  assert.ok(missing.findings.some((f) => f.severity === 'REVIEW' && f.code === 'VARIANT_COUNT' && f.location === 'bodies'));

  const wrongTypes = validateMetaData(
    { bodies: [{ text: 'object body is unsupported' }], titles: [1], descriptions: ['ok'] },
    'copy.json',
  );
  assert.ok(wrongTypes.findings.some((f) => f.severity === 'HARD' && f.code === 'ITEM_TYPE' && f.location === 'bodies[0]'));
  assert.ok(wrongTypes.findings.some((f) => f.severity === 'HARD' && f.code === 'ITEM_TYPE' && f.location === 'titles[0]'));

  const badJson = validateMetaJson('{"bodies": [', 'copy.json');
  assert.ok(badJson.findings.some((f) => f.severity === 'HARD' && f.code === 'JSON_PARSE'));
});

test('object form for titles and descriptions is accepted', () => {
  const data = validSet();
  data.titles = data.titles.map((text) => ({ text }));
  data.descriptions = data.descriptions.map((text) => ({ text }));
  const report = validateMetaData(data, 'copy.json');
  assert.equal(report.hardCount, 0, reportAsText(report));
  assert.match(report.stats.copy_hash, /^sha256:/);
});

test('editorial cues and length guidance are review findings, not hard failures', () => {
  const textReport = validateText(
    'Unlock a seamless workflow, ensuring your team loves it. Experts say this is the best tool.',
    'draft.txt',
    'body',
  );
  assert.equal(textReport.hardCount, 0);
  const codes = new Set(textReport.findings.map((f) => f.code));
  assert.ok(codes.has('AI_VOCAB'));
  assert.ok(codes.has('PARTICIPLE_TAIL'));
  assert.ok(codes.has('VAGUE_CLAIM_CUE'));

  const longTitle = validateText('This headline is deliberately much longer than forty characters total', 't.txt', 'title');
  assert.ok(longTitle.findings.some((f) => f.severity === 'REVIEW' && f.code === 'HEADLINE_LENGTH'));

  const longOpening = validateText('x'.repeat(130), 'b.txt', 'body');
  assert.ok(longOpening.findings.some((f) => f.severity === 'REVIEW' && f.code === 'PRIMARY_OPENING_LENGTH'));
});

test('near-duplicate variants produce a review candidate', () => {
  const data = validSet();
  data.bodies[1] = 'I spent 47 minutes rebuilding Friday\'s report because three CSV exports broke.';
  data.bodies[2] = 'I spent 47 minutes rebuilding the Friday report because three CSV exports broke.';
  const report = validateMetaData(data, 'copy.json');
  assert.ok(report.findings.some((f) => f.severity === 'REVIEW' && f.code === 'PARAPHRASE_CANDIDATE'));
});

test('CLI exit codes: 0 for review-only, 1 for hard failure, 2 for input error', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'copy-cli-'));
  const okPath = path.join(dir, 'copy.json');
  fs.writeFileSync(okPath, JSON.stringify(validSet()));
  const ok = spawnSync(process.execPath, [validatorPath, okPath, '--output=json'], { encoding: 'utf8' });
  assert.equal(ok.status, 0, ok.stderr);
  const payload = JSON.parse(ok.stdout);
  assert.equal(payload.exit_code, 0);
  assert.match(payload.stats.copy_hash, /^sha256:/);

  const badPath = makeTempFile('draft.txt', 'This has an em dash \u2014 here.');
  const bad = spawnSync(process.execPath, [validatorPath, badPath], { encoding: 'utf8' });
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /EM_DASH/);

  const missing = spawnSync(process.execPath, [validatorPath, path.join(dir, 'missing.txt')], { encoding: 'utf8' });
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /Input error/);

  const emptyObjPath = makeTempFile('empty.json', '{}');
  const emptyObj = spawnSync(process.execPath, [validatorPath, emptyObjPath], { encoding: 'utf8' });
  assert.equal(emptyObj.status, 1);
  assert.ok(!/^Variants:\s*$/m.test(emptyObj.stdout));
});

test('multi-line copy variants produce distinct canonical hashes', () => {
  const left = validSet();
  const right = validSet();
  left.bodies[0] = 'a\nPRIMARY 2: b';
  left.bodies[1] = 'c';
  right.bodies[0] = 'a';
  right.bodies[1] = 'b\nPRIMARY 2: c';
  assert.notEqual(copyHash(left), copyHash(right));
});

test('near-duplicate ratio uses difflib-style matching blocks', () => {
  assert.equal(sequenceRatio('', ''), 1);
  assert.equal(sequenceRatio('abcde', 'abfde'), 0.8);
  const ratio = sequenceRatio(
    'minutes sheet flags report team',
    'minutes csv report friday flags sheet team',
  );
  assert.ok(ratio > 0.5 && ratio < 0.65, `expected ~0.575, got ${ratio}`);
  const data = validSet();
  data.bodies[0] = 'minutes sheet flags report team';
  data.bodies[1] = 'minutes csv report friday flags sheet team';
  const report = validateMetaData(data, 'copy.json');
  assert.ok(!report.findings.some((f) => f.code === 'PARAPHRASE_CANDIDATE'));
});

test('copy handoff markdown parser checks 5/5/3, hash, and approval wording', () => {
  const pool = validSet();
  const markdown = [
    '## Ad copy handoff',
    '',
    `**Content hash (sha256):** ${copyHash(pool)}`,
    '',
    '### Primary texts',
    ...pool.bodies.map((text, i) => `${i + 1}. ${text}`),
    '',
    '### Headlines',
    ...pool.titles.map((text, i) => `${i + 1}. ${text}`),
    '',
    '### Descriptions',
    ...pool.descriptions.map((text, i) => `${i + 1}. ${text}`),
    '',
    '### Approval',
    'Approved as shown: yes, looks right',
  ].join('\n');
  const parsed = parseCopyHandoffMarkdown(markdown);
  assert.equal(parsed.ok, true, parsed.errors.join('; '));
  assert.deepEqual(parsed.data, pool);
  assert.equal(parsed.contentHash, copyHash(pool));

  const pending = parseCopyHandoffMarkdown(markdown.replace('yes, looks right', 'pending'));
  assert.equal(pending.ok, false);
  assert.ok(pending.errors.some((e) => /approval must start with "yes"/.test(e)));

  const tampered = parseCopyHandoffMarkdown(markdown.replace(/\*\*Content hash.*/, `**Content hash (sha256):** sha256:${'0'.repeat(64)}`));
  assert.equal(tampered.ok, false);
  assert.ok(tampered.errors.some((e) => /does not match recomputed copy hash/.test(e)));
});
