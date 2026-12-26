import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stringify } from 'yaml';
import { validateStrategyMarkdown } from '../scripts/validate-strategy.mjs';
import { copyHash } from '../scripts/validate-copy.mjs';

const workspaceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const templatePath = path.join(workspaceRoot, 'templates', 'strategy-example.md');

function baseStrategy() {
  return {
    strategy_id: '2026-12-24-test',
    currency: 'USD',
    campaigns: [
      {
        name: 'LEADS_TEST-US_2026-12-24',
        objective: 'OUTCOME_LEADS',
        daily_budget_minor: 5000,
        duration_days: 14,
        optimization_goal: 'OFFSITE_CONVERSIONS',
        promoted_object: { custom_conversion_id: '123456789' },
        ad_sets: [
          {
            name: 'LEADS-ADSET_TEST',
            targeting: { geo_locations: { countries: ['US'] }, age_min: 25, age_max: 55 },
            creatives: [
              {
                name: 'TEST_CREATIVE_V01',
                format: 'static',
                asset_path: './assets/creatives/2026-12-24-test/example.png',
                primary_text: 'Primary copy',
                headline: 'Headline copy',
                cta: 'LEARN_MORE',
                link_url: 'https://example.com/?utm_source=meta&utm_campaign=test&utm_content=v01',
              },
            ],
          },
        ],
      },
    ],
    kill_thresholds: [{ metric: 'CPL', ceiling_major: 25, after_spend_major: 200 }],
    scale_thresholds: [{ metric: 'ROAS', floor: 2.5, after_spend_major: 500, action: 'review_and_scale' }],
    tracking: {
      pixel_id: '1234567890',
      custom_conversion_id: '123456789',
      attribution_window: '7d_click',
      required_utms: ['source', 'campaign', 'content'],
    },
  };
}

function toMarkdown(strategy) {
  return `# Test Strategy\n\n# READY FOR /meta-ads HANDOFF\n\n\`\`\`yaml\n${stringify(strategy)}\`\`\`\n`;
}

function validateObj(strategy, opts = {}) {
  return validateStrategyMarkdown(toMarkdown(strategy), opts);
}

test('valid template passes strict asset validation', () => {
  const text = fs.readFileSync(templatePath, 'utf8');
  const res = validateStrategyMarkdown(text, { root: workspaceRoot, strictAssets: true });
  assert.equal(res.ok, true, res.errors.join('; '));
  assert.deepEqual(res.errors, []);
  assert.equal(res.data.strategy_id, '2026-12-24-example');
});

test('valid base strategy passes in temp root', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'strategy-'));
  fs.mkdirSync(path.join(dir, 'assets', 'creatives', '2026-12-24-test'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'assets', 'creatives', '2026-12-24-test', 'example.png'), Buffer.from('x'));
  const res = validateObj(baseStrategy(), { root: dir, strictAssets: true });
  assert.equal(res.ok, true, res.errors.join('; '));
  assert.equal(res.warnings.length, 0);
});

test('missing handoff section fails', () => {
  const res = validateStrategyMarkdown('# Just a doc\n\nNo handoff here.\n');
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /HANDOFF/i.test(e)));
});

test('malformed YAML fails', () => {
  const text = '# READY FOR /meta-ads HANDOFF\n\n```yaml\nstrategy_id: [unclosed\n```\n';
  const res = validateStrategyMarkdown(text);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /YAML/i.test(e)));
});

test('non-positive or non-integer daily budget fails', () => {
  const s = baseStrategy();
  s.campaigns[0].daily_budget_minor = 0;
  let res = validateObj(s);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /daily_budget_minor/.test(e)));

  s.campaigns[0].daily_budget_minor = 12.5;
  res = validateObj(s);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /daily_budget_minor/.test(e)));
});

test('missing kill thresholds fails', () => {
  const s = baseStrategy();
  delete s.kill_thresholds;
  let res = validateObj(s);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /kill_thresholds/.test(e)));

  s.kill_thresholds = [];
  res = validateObj(s);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /kill_thresholds/.test(e)));
});

test('invalid threshold numeric fields fail', () => {
  const s = baseStrategy();
  s.kill_thresholds[0].ceiling_major = -1;
  s.scale_thresholds[0].floor = 0;
  const res = validateObj(s);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /ceiling_major/.test(e)));
  assert.ok(res.errors.some((e) => /floor/.test(e)));
});

test('duplicate campaign, ad set, and creative names fail', () => {
  const s = baseStrategy();
  s.campaigns.push(structuredClone(s.campaigns[0]));
  let res = validateObj(s);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /Duplicate campaign name/.test(e)));
  assert.ok(res.errors.some((e) => /Duplicate ad set name/.test(e)));
  assert.ok(res.errors.some((e) => /Duplicate creative name/.test(e)));

  const s2 = baseStrategy();
  s2.campaigns[0].ad_sets.push(structuredClone(s2.campaigns[0].ad_sets[0]));
  s2.campaigns[0].ad_sets[1].name = 'DIFFERENT_ADSET';
  res = validateObj(s2);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /Duplicate creative name/.test(e)));
});

test('placeholder tokens are rejected', () => {
  const s = baseStrategy();
  s.campaigns[0].ad_sets[0].creatives[0].primary_text = 'TODO write copy';
  let res = validateObj(s);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /Placeholder/i.test(e)));

  const s2 = baseStrategy();
  s2.strategy_id = 'YOUR_CUSTOM_CONVERSION_ID';
  res = validateObj(s2);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /Placeholder/i.test(e)));

  const s3 = baseStrategy();
  s3.campaigns[0].ad_sets[0].creatives[0].headline = 'Headline [X]';
  res = validateObj(s3);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /Placeholder/i.test(e)));
});

test('missing asset warns by default and errors with strictAssets', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'strategy-noasset-'));
  const s = baseStrategy();
  const soft = validateObj(s, { root: dir });
  assert.equal(soft.ok, true, soft.errors.join('; '));
  assert.ok(soft.warnings.some((w) => /Missing asset file/.test(w)));
  const strict = validateObj(s, { root: dir, strictAssets: true });
  assert.equal(strict.ok, false);
  assert.ok(strict.errors.some((e) => /Missing asset file/.test(e)));
});

test('invalid link_url and tracking are rejected', () => {
  const s = baseStrategy();
  s.campaigns[0].ad_sets[0].creatives[0].link_url = 'ftp://example.com/?utm_source=a&utm_campaign=b&utm_content=c';
  s.tracking = { pixel_id: '', required_utms: 'source' };
  const res = validateObj(s);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /link_url/.test(e)));
  assert.ok(res.errors.some((e) => /pixel_id/.test(e)));
  assert.ok(res.errors.some((e) => /required_utms/.test(e)));
});

test('missing required UTM on creative URL fails', () => {
  const s = baseStrategy();
  s.campaigns[0].ad_sets[0].creatives[0].link_url =
    'https://example.com/?utm_source=meta&utm_campaign=test';
  const res = validateObj(s);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /utm_content/.test(e)));
});

test('empty or incomplete required_utms fails', () => {
  const s = baseStrategy();
  s.tracking.required_utms = [];
  let res = validateObj(s);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /required_utms/.test(e)));

  const s2 = baseStrategy();
  s2.tracking.required_utms = ['source', 'campaign'];
  res = validateObj(s2);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /must include "content"/.test(e)));
});

test('unresolved placeholders including TO_RESOLVE_AT_LAUNCH and UNKNOWN fail', () => {
  for (const value of [
    '[TO_RESOLVE_AT_LAUNCH: pixel_id]',
    'UNKNOWN',
    '[Interest name]',
    'YOUR_PIXEL_ID',
  ]) {
    const s = baseStrategy();
    s.campaigns[0].ad_sets[0].creatives[0].headline = value;
    const res = validateObj(s);
    assert.equal(res.ok, false, `expected placeholder rejection for ${value}`);
    assert.ok(res.errors.some((e) => /Placeholder/i.test(e)));
  }
});

test('asset path escaping workspace or strategy asset layout fails', () => {
  for (const badPath of [
    '../outside.png',
    '/etc/hosts',
    'assets/creatives/other-strategy/example.png',
    'templates/strategy-example.md',
  ]) {
    const s = baseStrategy();
    s.campaigns[0].ad_sets[0].creatives[0].asset_path = badPath;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'strategy-escape-'));
    fs.mkdirSync(path.join(dir, 'assets', 'creatives', '2026-12-24-test'), { recursive: true });
    const res = validateObj(s, { root: dir, strictAssets: true });
    assert.equal(res.ok, false, `expected path rejection for ${badPath}`);
    assert.ok(res.errors.some((e) => /asset_path/.test(e)));
  }
});

test('threshold metric and scale action are required', () => {
  const s = baseStrategy();
  delete s.kill_thresholds[0].metric;
  delete s.scale_thresholds[0].action;
  const res = validateObj(s);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /kill_thresholds\[0\]\.metric/.test(e)));
  assert.ok(res.errors.some((e) => /scale_thresholds\[0\]\.action/.test(e)));
});

test('missing attribution window or mismatched conversion ID fails', () => {
  const s = baseStrategy();
  delete s.tracking.attribution_window;
  s.campaigns[0].promoted_object.custom_conversion_id = '999999';
  const res = validateObj(s);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /attribution_window/.test(e)));
  assert.ok(res.errors.some((e) => /does not match tracking\.custom_conversion_id/.test(e)));
});


test('unknown strategy fields including activation intent fail closed', () => {
  const s = baseStrategy();
  s.activate = true;
  s.campaigns[0].status = 'ACTIVE';
  const res = validateObj(s);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /strategy\.activate is not an allowed field/.test(e)));
  assert.ok(res.errors.some((e) => /campaigns\[0\]\.status is not an allowed field/.test(e)));
});

test('promoted custom conversion against tracking none fails', () => {
  const s = baseStrategy();
  delete s.tracking.custom_conversion_id;
  const res = validateObj(s);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /requires tracking\.custom_conversion_id/.test(e)));

  const s2 = baseStrategy();
  s2.tracking.custom_conversion_id = '123456789';
  s2.campaigns[0].promoted_object.custom_conversion_id = '123456789';
  assert.equal(validateObj(s2).ok, true);
});

test('strategy asset directory link escaping workspace fails', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'strategy-link-'));
  const outside = path.join(dir, 'outside-assets');
  fs.mkdirSync(outside, { recursive: true });
  fs.mkdirSync(path.join(dir, 'assets', 'creatives'), { recursive: true });
  fs.writeFileSync(path.join(outside, 'example.png'), Buffer.from('x'));
  try {
    fs.symlinkSync(
      outside,
      path.join(dir, 'assets', 'creatives', '2026-12-24-test'),
      process.platform === 'win32' ? 'junction' : 'dir',
    );
  } catch {
    t.skip('directory links are not supported in this environment');
    return;
  }
  const res = validateObj(baseStrategy(), { root: dir, strictAssets: true });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /linked root or directory/.test(e)));
});

test('strategy containing credential-like material is rejected without echoing it', () => {
  const secret = `sk-${'a'.repeat(24)}`;
  const text = `${toMarkdown(baseStrategy())}\nAuthorization: Bearer ${secret}\n`;
  const res = validateStrategyMarkdown(text);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /secret material \(redacted\)/.test(e)));
  assert.ok(!JSON.stringify(res).includes(secret));
});

function copyPoolSet() {
  const bodies = [
    'Body one with a receipt.',
    'Body two from a different angle.',
    'Body three answers an objection.',
    'Body four compares the old process.',
    'Body five gives a clear qualifier.',
  ];
  const titles = ['Headline one', 'Headline two', 'Headline three', 'Headline four', 'Headline five'];
  const descriptions = ['Description one', 'Description two', 'Description three'];
  const s = baseStrategy();
  const creative = s.campaigns[0].ad_sets[0].creatives[0];
  creative.primary_text = bodies[0];
  creative.headline = titles[0];
  creative.description = descriptions[0];
  creative.copy_pool = { bodies, titles, descriptions };
  return s;
}

function handoffBlock(pool, { approved = 'yes, approved as shown', hash } = {}) {
  const contentHash = hash ?? copyHash(pool);
  return [
    '# Ad Copy Handoff',
    '',
    '## Ad copy handoff',
    '',
    `**Content hash (sha256):** ${contentHash}`,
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
    '### Validation',
    'Validator: PASS',
    '',
    '### Approval',
    `Approved as shown: ${approved}`,
    '',
  ].join('\n');
}

function poolForStrategy(s) {
  return structuredClone(s.campaigns[0].ad_sets[0].creatives[0].copy_pool);
}

test('optional copy_pool with 5/5/3 variants passes validation with matching approved handoff', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'strategy-pool-'));
  fs.mkdirSync(path.join(dir, 'assets', 'creatives', '2026-12-24-test'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'assets', 'creatives', '2026-12-24-test', 'example.png'), Buffer.from('x'));
  const s = copyPoolSet();
  const res = validateObj(s, {
    root: dir,
    strictAssets: true,
    copyHandoffText: handoffBlock(poolForStrategy(s)),
  });
  assert.equal(res.ok, true, res.errors.join('; '));
});

test('copy_pool requires approved handoff and binding matches strategy copy', () => {
  const s = copyPoolSet();
  const pool = poolForStrategy(s);
  let res = validateObj(s);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /requires an approved copy-handoff\.md artifact/.test(e)));

  const pending = validateObj(s, { copyHandoffText: handoffBlock(pool, { approved: 'pending' }) });
  assert.equal(pending.ok, false);
  assert.ok(pending.errors.some((e) => /copy-handoff\.md: copy-handoff\.md approval must start with "yes"/.test(e)));

  const badHash = validateObj(s, {
    copyHandoffText: handoffBlock(pool, { hash: 'sha256:' + '0'.repeat(64) }),
  });
  assert.equal(badHash.ok, false);
  assert.ok(badHash.errors.some((e) => /does not match recomputed copy hash/.test(e)));

  const tampered = structuredClone(s);
  tampered.campaigns[0].ad_sets[0].creatives[0].copy_pool.titles[1] = 'Changed after approval';
  const mismatch = validateObj(tampered, { copyHandoffText: handoffBlock(pool) });
  assert.equal(mismatch.ok, false);
  assert.ok(mismatch.errors.some((e) => /copy_pool\.titles does not match the approved copy-handoff\.md block/.test(e)));

  const orphanHandoff = validateObj(baseStrategy(), { copyHandoffText: handoffBlock(pool) });
  assert.equal(orphanHandoff.ok, false);
  assert.ok(orphanHandoff.errors.some((e) => /copy-handoff\.md exists but no strategy creative carries a matching copy_pool/.test(e)));
});

test('copy_pool rejects wrong counts, unknown keys, and scalar fallback mismatch', () => {
  const badCount = copyPoolSet();
  badCount.campaigns[0].ad_sets[0].creatives[0].copy_pool.bodies.pop();
  let res = validateObj(badCount);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /copy_pool\.bodies must contain exactly 5 variants/.test(e)));

  const badKey = copyPoolSet();
  badKey.campaigns[0].ad_sets[0].creatives[0].copy_pool.extra = ['nope'];
  res = validateObj(badKey);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /copy_pool\.extra is not an allowed field/.test(e)));

  const mismatch = copyPoolSet();
  mismatch.campaigns[0].ad_sets[0].creatives[0].headline = 'Different headline';
  res = validateObj(mismatch);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /copy_pool\.titles\[0\] must match creative\.headline/.test(e)));

  const missingDescription = copyPoolSet();
  delete missingDescription.campaigns[0].ad_sets[0].creatives[0].description;
  res = validateObj(missingDescription);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /copy_pool\.descriptions\[0\] must match creative\.description/.test(e)));
});

test('em dashes in creative copy or copy_pool fail validation', () => {
  const scalar = baseStrategy();
  scalar.campaigns[0].ad_sets[0].creatives[0].primary_text = 'Copy with an em dash \u2014 here.';
  let res = validateObj(scalar);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /primary_text must not contain an em dash/.test(e)));

  const pool = copyPoolSet();
  pool.campaigns[0].ad_sets[0].creatives[0].copy_pool.bodies[2] = 'Pool item with an em dash \u2014 here.';
  res = validateObj(pool);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some((e) => /copy_pool\.bodies\[2\] must not contain an em dash/.test(e)));
});
