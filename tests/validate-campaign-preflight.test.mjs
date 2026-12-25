import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, stringify } from 'yaml';
import {
  validatePreflight,
  computePreflightDigest,
} from '../scripts/validate-campaign-preflight.mjs';

const workspaceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const examplePath = path.join(workspaceRoot, 'templates', 'campaign-preflight.example.json');

function example() {
  return JSON.parse(fs.readFileSync(examplePath, 'utf8'));
}

function refreshDigest(obj, root = workspaceRoot) {
  obj.approval.plan_digest = computePreflightDigest(obj, { root });
  return obj;
}

function makeTempWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'meta-preflight-'));
  fs.cpSync(path.join(workspaceRoot, 'templates'), path.join(dir, 'templates'), { recursive: true });
  fs.cpSync(
    path.join(workspaceRoot, 'assets', 'creatives', '2026-12-24-example'),
    path.join(dir, 'assets', 'creatives', '2026-12-24-example'),
    { recursive: true },
  );
  return dir;
}

test('valid example preflight passes', () => {
  const res = validatePreflight(example(), { root: workspaceRoot });
  assert.equal(res.ok, true, res.errors.join('; '));
  assert.deepEqual(res.errors, []);
  assert.equal(res.data.allowed, true);
  assert.equal(res.data.campaigns.length, 1);
  assert.ok(Array.isArray(res.data.campaigns[0].kill_thresholds));
  assert.ok(Array.isArray(res.data.campaigns[0].scale_thresholds));
});

test('missing approval fails', () => {
  const obj = example();
  delete obj.approval;
  let res = validatePreflight(obj, { root: workspaceRoot });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /approval/.test(e)));

  const obj2 = example();
  obj2.approval.approved = false;
  res = validatePreflight(obj2, { root: workspaceRoot });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /approval\.approved/.test(e)));
});

test('invalid approval fields fail', () => {
  const obj = example();
  obj.approval.scope = 'activate';
  obj.approval.approved_at = 'not-a-date';
  const res = validatePreflight(obj, { root: workspaceRoot });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /scope/.test(e)));
  assert.ok(res.errors.some((e) => /approved_at/.test(e)));
});

test('future approval timestamp fails', () => {
  const obj = example();
  obj.approval.approved_at = '2999-01-01T00:00:00Z';
  const res = validatePreflight(obj, { root: workspaceRoot });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /approved_at must not be in the future/.test(e)));
});

test('stale plan digest fails after plan mutation', () => {
  const obj = example();
  obj.max_daily_budget_minor = 20000;
  const res = validatePreflight(obj, { root: workspaceRoot });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /plan_digest does not match/.test(e)));
});

test('activate true fails with separate activation approval message', () => {
  const obj = example();
  obj.activate = true;
  const res = validatePreflight(obj, { root: workspaceRoot });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /activation/i.test(e)));
});

test('unknown activation-like top-level keys fail closed', () => {
  const obj = example();
  obj.activation = { approved: true };
  const res = validatePreflight(obj, { root: workspaceRoot });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /activation is not an allowed field/.test(e)));
});

test('create_status must be PAUSED', () => {
  const obj = example();
  obj.create_status = 'ACTIVE';
  const res = validatePreflight(obj, { root: workspaceRoot });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /create_status/.test(e)));
});

test('over budget campaign fails', () => {
  const obj = refreshDigest({ ...example(), max_daily_budget_minor: 1000 });
  const res = validatePreflight(obj, { root: workspaceRoot });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /exceeds max_daily_budget_minor/.test(e)));
});

test('aggregate daily budget across campaigns is capped', () => {
  const dir = makeTempWorkspace();
  const strategyFile = path.join(dir, 'templates', 'strategy-example.md');
  const strategyText = fs.readFileSync(strategyFile, 'utf8');
  const block = /```yaml\r?\n([\s\S]*?)```/.exec(strategyText);
  assert.ok(block);
  const strategy = parse(block[1]);
  const second = structuredClone(strategy.campaigns[0]);
  second.name = 'LEADS_EXAMPLE-US_SECOND';
  second.ad_sets[0].name = 'LEADS-EXAMPLE_SECOND';
  second.ad_sets[0].creatives[0].name = 'EXAMPLE_STAT_V02';
  second.ad_sets[0].creatives[0].asset_path =
    './assets/creatives/2026-12-24-example/example2.png';
  strategy.campaigns.push(second);
  fs.writeFileSync(strategyFile, strategyText.replace(block[0], `\`\`\`yaml\n${stringify(strategy)}\`\`\`\n`));

  const manifestFile = path.join(dir, 'assets', 'creatives', '2026-12-24-example', 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  const secondEntry = structuredClone(manifest.assets[0]);
  secondEntry.name = 'EXAMPLE_STAT_V02';
  secondEntry.file_path = 'assets/creatives/2026-12-24-example/example2.png';
  manifest.assets.push(secondEntry);
  fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 2));
  fs.copyFileSync(
    path.join(dir, 'assets', 'creatives', '2026-12-24-example', 'example.png'),
    path.join(dir, 'assets', 'creatives', '2026-12-24-example', 'example2.png'),
  );

  const obj = example();
  obj.max_daily_budget_minor = 7000;
  obj.assets.push({
    name: 'EXAMPLE_STAT_V02',
    path: 'assets/creatives/2026-12-24-example/example2.png',
    exists: true,
  });
  refreshDigest(obj, dir);
  const res = validatePreflight(obj, { root: dir });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /Aggregate daily budget across campaigns \(10000\)/.test(e)));
});

test('missing asset fails', () => {
  const obj = example();
  obj.assets[0].path = 'assets/creatives/2026-12-24-example/does-not-exist.png';
  refreshDigest(obj);
  const res = validatePreflight(obj, { root: workspaceRoot });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /Missing asset file/.test(e)));
});

test('asset path outside the strategy asset layout fails', () => {
  const obj = example();
  obj.assets[0].path = 'templates/strategy-example.md';
  refreshDigest(obj);
  const res = validatePreflight(obj, { root: workspaceRoot });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /assets\[0\]\.path invalid/.test(e)));
});

test('preflight asset path must match the strategy asset_path', () => {
  const dir = makeTempWorkspace();
  fs.copyFileSync(
    path.join(dir, 'assets', 'creatives', '2026-12-24-example', 'example.png'),
    path.join(dir, 'assets', 'creatives', '2026-12-24-example', 'other.png'),
  );
  const obj = example();
  obj.assets[0].path = 'assets/creatives/2026-12-24-example/other.png';
  refreshDigest(obj, dir);
  const res = validatePreflight(obj, { root: dir });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /does not match strategy asset_path/.test(e)));
});

test('missing strategy creative asset mapping fails', () => {
  const obj = example();
  obj.assets = [];
  const res = validatePreflight(obj, { root: workspaceRoot });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /no matching preflight asset/.test(e)));
});

test('account currency, pixel, and landing URL must match strategy', () => {
  const obj = example();
  obj.account.currency = 'EUR';
  obj.account.pixel_id = '9999999999';
  obj.account.landing_url = 'https://other.example/landing';
  refreshDigest(obj);
  const res = validatePreflight(obj, { root: workspaceRoot });
  assert.equal(res.ok, false);
  for (const pattern of [
    /account\.currency.*does not match strategy currency/,
    /account\.pixel_id.*does not match strategy/,
    /base does not match account\.landing_url/,
  ]) {
    assert.ok(res.errors.some((e) => pattern.test(e)), `expected ${pattern}`);
  }
});

test('wrong account fields fail', () => {
  const obj = example();
  obj.account.ad_account_id = '123456789';
  obj.account.currency = 'usd';
  obj.account.landing_url = 'example.com';
  obj.account.timezone = 'Mars/Olympus';
  obj.account.page_id = '';
  const res = validatePreflight(obj, { root: workspaceRoot });
  assert.equal(res.ok, false);
  for (const field of ['ad_account_id', 'currency', 'landing_url', 'timezone', 'page_id']) {
    assert.ok(res.errors.some((e) => e.includes(field)), `expected error for ${field}`);
  }
});

test('placeholder account IDs fail validation', () => {
  const obj = example();
  obj.account.page_id = 'YOUR_PAGE_ID';
  obj.account.pixel_id = 'YOUR_PIXEL_ID';
  refreshDigest(obj);
  const res = validatePreflight(obj, { root: workspaceRoot });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /page_id must be a positive numeric ID/.test(e)));
  assert.ok(res.errors.some((e) => /pixel_id must be a positive numeric ID/.test(e)));
});

test('missing strategy_path file fails', () => {
  const obj = example();
  obj.strategy_path = 'templates/nope.md';
  const res = validatePreflight(obj, { root: workspaceRoot });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /strategy_path.*file not found/.test(e)));
});

test('missing max_daily_budget_minor fails', () => {
  const obj = example();
  obj.max_daily_budget_minor = 0;
  const res = validatePreflight(obj, { root: workspaceRoot });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /max_daily_budget_minor/.test(e)));
});

test('tracking readiness gate rejects missing, draft, or unverified tracking config', () => {
  const dir = makeTempWorkspace();
  const trackingFile = path.join(dir, 'templates', 'tracking-config-example.md');
  const original = fs.readFileSync(trackingFile, 'utf8');
  const obj = example();
  refreshDigest(obj, dir);

  fs.writeFileSync(trackingFile, original.replace('**Status:** ready', '**Status:** blocked'));
  refreshDigest(obj, dir);
  let res = validatePreflight(obj, { root: dir });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /tracking config Status must be "ready"/.test(e)));

  fs.writeFileSync(trackingFile, original.replace('**Verification status:** verified', '**Verification status:** not verified'));
  refreshDigest(obj, dir);
  res = validatePreflight(obj, { root: dir });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /verification status/.test(e)));

  fs.rmSync(trackingFile);
  refreshDigest(obj, dir);
  res = validatePreflight(obj, { root: dir });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /tracking_config_path.*file not found/.test(e)));
});

test('creative manifest gate rejects draft or missing assets', () => {
  const dir = makeTempWorkspace();
  const manifestFile = path.join(dir, 'assets', 'creatives', '2026-12-24-example', 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  manifest.assets[0].approval_status = 'draft';
  manifest.assets[0].exists = false;
  fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 2));
  const obj = refreshDigest(example(), dir);
  const res = validatePreflight(obj, { root: dir });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /approval_status must be "approved"/.test(e)));
  assert.ok(res.errors.some((e) => /must have exists: true/.test(e)));
});

test('tracking events, conversions, and semantics tables must be verified and known', () => {
  const dir = makeTempWorkspace();
  const trackingFile = path.join(dir, 'templates', 'tracking-config-example.md');
  const original = fs.readFileSync(trackingFile, 'utf8');
  const obj = refreshDigest(example(), dir);

  fs.writeFileSync(
    trackingFile,
    original.replace(
      '| Lead | example form submit | https://example.com/thank-you | fixture | verified |',
      '| UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN |',
    ),
  );
  refreshDigest(obj, dir);
  let res = validatePreflight(obj, { root: dir });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /Standard Events row 1/.test(e)));

  fs.writeFileSync(
    trackingFile,
    original.replace('- **Primary conversion event:** Lead (fixture custom conversion)', '- **Primary conversion event:** UNKNOWN'),
  );
  refreshDigest(obj, dir);
  res = validatePreflight(obj, { root: dir });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /Conversion Semantics "Primary conversion event"/.test(e)));

  fs.writeFileSync(trackingFile, `${original}\n- \`account.currency\`: USD\n`);
  refreshDigest(obj, dir);
  res = validatePreflight(obj, { root: dir });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /duplicate key "account.currency"/.test(e)));
});

test('creative manifest must include strategy_path and no unknown activation keys', () => {
  const dir = makeTempWorkspace();
  const manifestFile = path.join(dir, 'assets', 'creatives', '2026-12-24-example', 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  delete manifest.strategy_path;
  manifest.activate = true;
  fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 2));
  const obj = refreshDigest(example(), dir);
  const res = validatePreflight(obj, { root: dir });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /creative manifest strategy_path is required/.test(e)));
  assert.ok(res.errors.some((e) => /manifest\.activate is not an allowed field/.test(e)));
});

test('creative manifest image bytes are verified and asset tampering breaks the digest', () => {
  const dir = makeTempWorkspace();
  const manifestFile = path.join(dir, 'assets', 'creatives', '2026-12-24-example', 'manifest.json');
  const imageFile = path.join(dir, 'assets', 'creatives', '2026-12-24-example', 'example.png');
  const obj = refreshDigest(example(), dir);

  fs.writeFileSync(imageFile, 'not an image');
  let res = validatePreflight(obj, { root: dir });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /plan_digest does not match/.test(e)));

  const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  manifest.assets[0].verified.bytes = Buffer.byteLength('not an image');
  fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 2));
  refreshDigest(obj, dir);
  res = validatePreflight(obj, { root: dir });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /not a valid supported image/.test(e)));
});

test('credential-like secret in tracking config is rejected without echoing it', () => {
  const dir = makeTempWorkspace();
  const trackingFile = path.join(dir, 'templates', 'tracking-config-example.md');
  const secret = `EAA${'A'.repeat(30)}`;
  fs.appendFileSync(trackingFile, `\nDebug token: ${secret}\n`);
  const obj = refreshDigest(example(), dir);
  const res = validatePreflight(obj, { root: dir });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /secret material \(redacted\)/.test(e)));
  assert.ok(!JSON.stringify(res).includes(secret));
});
