import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import {
  normalizeAccountId,
  readWorkspaceAccount,
  setWorkspaceAccount,
} from '../scripts/workspace-account.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8');
const tempRoot = () => fs.mkdtempSync(path.join(os.tmpdir(), 'meta-workspace-account-'));

test('normalizes numeric and act_ account IDs and rejects placeholders', () => {
  assert.equal(normalizeAccountId('123456789'), 'act_123456789');
  assert.equal(normalizeAccountId('act_123456789'), 'act_123456789');
  assert.equal(normalizeAccountId('  act_987654321  '), 'act_987654321');
  for (const bad of ['', '   ', 'act_your-meta-ad-account-id', 'act_', 'act_abc', '123-456', 'act_0123', null, undefined]) {
    assert.throws(() => normalizeAccountId(bad), /META_ADS_ACCOUNT_ID must be/);
  }
});

test('set creates .env with only the account key and is idempotent', () => {
  const dir = tempRoot();
  const first = setWorkspaceAccount({ root: dir, accountId: '123456789', env: {} });
  assert.equal(first.ok, true);
  assert.equal(first.changed, true);
  assert.equal(first.accountId, 'act_123456789');
  assert.equal(fs.readFileSync(path.join(dir, '.env'), 'utf8'), 'META_ADS_ACCOUNT_ID=act_123456789\n');

  const second = setWorkspaceAccount({ root: dir, accountId: 'act_123456789', env: {} });
  assert.equal(second.ok, true);
  assert.equal(second.changed, false);
  assert.equal(fs.readFileSync(path.join(dir, '.env'), 'utf8'), 'META_ADS_ACCOUNT_ID=act_123456789\n');
});

test('set replaces the example placeholder and preserves every other .env line', () => {
  const dir = tempRoot();
  const existing = read('.env.example');
  fs.writeFileSync(path.join(dir, '.env'), existing);
  const res = setWorkspaceAccount({ root: dir, accountId: '123456789', env: {} });
  assert.equal(res.ok, true);
  const next = fs.readFileSync(path.join(dir, '.env'), 'utf8');
  assert.match(next, /^META_ADS_ACCOUNT_ID=act_123456789$/m);
  assert.ok(next.includes('META_ADS_ACCESS_TOKEN=your-meta-system-user-token'));
  assert.ok(next.includes('MUAPI_API_KEY=your-muapi-api-key'));
  assert.ok(!next.includes('act_your-meta-ad-account-id'));
});

test('set refuses a different configured account and leaves .env unchanged', () => {
  const dir = tempRoot();
  const original = 'META_ADS_ACCESS_TOKEN=placeholder\nMETA_ADS_ACCOUNT_ID=act_111111111\n';
  fs.writeFileSync(path.join(dir, '.env'), original);
  const res = setWorkspaceAccount({ root: dir, accountId: '222222222', env: {} });
  assert.equal(res.ok, false);
  assert.match(res.error, /ACCOUNT_MISMATCH/);
  assert.equal(fs.readFileSync(path.join(dir, '.env'), 'utf8'), original);
});

test('set refuses to conflict with the process environment account', () => {
  const dir = tempRoot();
  const res = setWorkspaceAccount({
    root: dir,
    accountId: '222222222',
    env: { META_ADS_ACCOUNT_ID: '111111111' },
  });
  assert.equal(res.ok, false);
  assert.match(res.error, /ACCOUNT_MISMATCH/);
  assert.equal(fs.existsSync(path.join(dir, '.env')), false);
});

test('read resolves .env or process env, rejects missing values and mismatches', () => {
  const dir = tempRoot();
  assert.match(readWorkspaceAccount({ root: dir, env: {} }).error, /not configured/);

  fs.writeFileSync(path.join(dir, '.env'), 'META_ADS_ACCESS_TOKEN=placeholder\nMETA_ADS_ACCOUNT_ID=act_333333333\n');
  const fromFile = readWorkspaceAccount({ root: dir, env: {} });
  assert.deepEqual(fromFile, { ok: true, accountId: 'act_333333333', source: '.env' });
  assert.equal(JSON.stringify(fromFile).includes('placeholder'), false);

  const fromEnv = readWorkspaceAccount({ root: tempRoot(), env: { META_ADS_ACCOUNT_ID: '444444444' } });
  assert.equal(fromEnv.ok, true);
  assert.equal(fromEnv.accountId, 'act_444444444');
  assert.equal(fromEnv.source, 'environment');

  const mismatch = readWorkspaceAccount({ root: dir, env: { META_ADS_ACCOUNT_ID: 'act_444444444' } });
  assert.equal(mismatch.ok, false);
  assert.match(mismatch.error, /ACCOUNT_MISMATCH/);

  fs.writeFileSync(path.join(dir, '.env'), 'META_ADS_ACCOUNT_ID=act_your-meta-ad-account-id\n');
  assert.match(readWorkspaceAccount({ root: dir, env: {} }).error, /placeholder/);

  fs.writeFileSync(path.join(dir, '.env'), 'META_ADS_ACCOUNT_ID=act_111111111\nMETA_ADS_ACCOUNT_ID=act_222222222\n');
  assert.match(readWorkspaceAccount({ root: dir, env: {} }).error, /multiple/);
});

test('CLI help and normalize work', () => {
  const help = spawnSync(process.execPath, [path.join(root, 'scripts', 'workspace-account.mjs'), '--help'], { encoding: 'utf8' });
  assert.equal(help.status, 0);
  assert.match(help.stdout, /workspace-account\.mjs read/);
  const normalized = spawnSync(
    process.execPath,
    [path.join(root, 'scripts', 'workspace-account.mjs'), 'normalize', '123456789'],
    { encoding: 'utf8' },
  );
  assert.equal(normalized.status, 0);
  assert.equal(normalized.stdout.trim(), 'act_123456789');
});

test('workspace exposes the account env setting and reusable pre-setup prompt', () => {
  assert.match(read('.env.example'), /^META_ADS_ACCOUNT_ID=act_your-meta-ad-account-id$/m);
  const prompt = read('templates/pre-setup-prompt.md');
  for (const gate of ['Gate 1', 'Gate 2', 'Gate 3', 'Gate 4', 'Gate 5', 'Gate 6']) {
    assert.ok(prompt.includes(gate), `missing ${gate}`);
  }
  for (const required of [
    'META_ADS_ACCOUNT_ID',
    'scripts/workspace-account.mjs set',
    'scripts/workspace-account.mjs read',
    'permanently scoped',
    'unverified',
    'no Meta objects, budgets, campaigns, ads, tracking changes, assets, or external actions were created',
  ]) {
    assert.ok(prompt.includes(required), `missing prompt contract: ${required}`);
  }
  assert.match(read('README.md'), /templates\/pre-setup-prompt\.md/);
  assert.match(read('AGENTS.md'), /Every cloned workspace is permanently scoped to one Meta ad account|Each cloned workspace is permanently scoped to one Meta ad account/);
});

test('account-scoped workflows use the single configured account and stop on mismatch', () => {
  const files = [
    '.opencode/skills/meta-account-audit/SKILL.md',
    '.opencode/skills/meta-report/SKILL.md',
    '.opencode/skills/meta-performance-loop/SKILL.md',
    '.opencode/skills/meta-tracking-setup/SKILL.md',
    '.opencode/skills/meta-ad-strategy/SKILL.md',
    '.opencode/skills/meta-campaigns/SKILL.md',
    '.opencode/skills/meta-system/SKILL.md',
    '.opencode/commands/meta-audit.md',
    '.opencode/commands/meta-report.md',
    '.opencode/commands/meta-performance.md',
    '.opencode/commands/meta-tracking.md',
    '.opencode/commands/meta-strategy.md',
    '.opencode/commands/meta-preflight.md',
    '.opencode/commands/meta-create-paused.md',
    '.opencode/commands/meta-activate.md',
    '.opencode/commands/meta-retire.md',
  ];
  for (const file of files) {
    const content = read(file);
    assert.match(content, /workspace-account\.mjs read/, `${file} must resolve the workspace account`);
    assert.match(content, /mismatch|different account|another account|permits only/i, `${file} must stop on account conflict`);
    assert.match(content, /read `\.env` directly|direct `\.env` reads/i, `${file} must forbid direct .env reads`);
  }
});
