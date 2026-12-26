#!/usr/bin/env node
// Resolves and persists the single non-secret Meta ad account ID for this workspace.
// Reads only META_ADS_ACCOUNT_ID from .env; never prints or returns other entries.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ENV_KEY = 'META_ADS_ACCOUNT_ID';
const ACCOUNT_RE = /^(?:act_)?([1-9]\d*)$/;
const USAGE = [
  `Usage:`,
  `  node scripts/workspace-account.mjs read [--root <dir>] [--json]`,
  `  node scripts/workspace-account.mjs set <account-id> [--root <dir>]`,
  `  node scripts/workspace-account.mjs normalize <account-id>`,
].join('\n');

export function normalizeAccountId(value) {
  const raw = typeof value === 'number' ? String(value) : typeof value === 'string' ? value.trim() : '';
  const match = ACCOUNT_RE.exec(raw);
  if (!match) {
    throw new Error(`${ENV_KEY} must be a numeric account ID or act_<digits>; placeholders and other values are rejected`);
  }
  return `act_${match[1]}`;
}

function parseDotEnvEntry(content) {
  let count = 0;
  let raw = '';
  for (const line of content.split(/\r?\n/)) {
    const match = /^\s*(?:export\s+)?META_ADS_ACCOUNT_ID\s*=\s*(.*?)\s*$/.exec(line);
    if (!match) continue;
    count += 1;
    raw = match[1];
    if ((raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'"))) {
      raw = raw.slice(1, -1).trim();
    }
  }
  return { found: count > 0, count, raw };
}

function configuredOrNull(value, source) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    return { accountId: normalizeAccountId(value), source };
  } catch {
    return null;
  }
}

export function readWorkspaceAccount(options = {}) {
  const root = path.resolve(options.root ?? process.cwd());
  const env = options.env ?? process.env;
  const envPath = path.join(root, '.env');
  const fromProcess = configuredOrNull(env[ENV_KEY], 'environment');
  let fromFile = null;
  let fileExists = false;
  try {
    const content = fs.readFileSync(envPath, 'utf8');
    fileExists = true;
    const entry = parseDotEnvEntry(content);
    if (entry.count > 1) {
      return { ok: false, error: 'ACCOUNT_MISMATCH: .env contains multiple META_ADS_ACCOUNT_ID entries; fix it before continuing' };
    }
    if (entry.found) fromFile = configuredOrNull(entry.raw, '.env');
  } catch (error) {
    if (error.code !== 'ENOENT') {
      return { ok: false, error: `could not read .env: ${error.code ?? 'read error'}` };
    }
  }
  if (fromProcess && fromFile && fromProcess.accountId !== fromFile.accountId) {
    return {
      ok: false,
      error: 'ACCOUNT_MISMATCH: META_ADS_ACCOUNT_ID differs between the process environment and .env; refusing to choose an account',
    };
  }
  const chosen = fromFile ?? fromProcess;
  if (chosen) return { ok: true, ...chosen };
  if (fileExists || env[ENV_KEY] !== undefined) {
    return { ok: false, error: `META_ADS_ACCOUNT_ID is missing or still a placeholder; set a real numeric or act_<digits> account ID` };
  }
  return { ok: false, error: 'META_ADS_ACCOUNT_ID is not configured; run the pre-setup prompt or set it first' };
}

export function setWorkspaceAccount(options = {}) {
  const root = path.resolve(options.root ?? process.cwd());
  const env = options.env ?? {};
  let accountId;
  try {
    accountId = normalizeAccountId(options.accountId);
  } catch (error) {
    return { ok: false, error: error.message };
  }
  const envPath = path.join(root, '.env');
  let content = '';
  try {
    content = fs.readFileSync(envPath, 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') return { ok: false, error: `could not read .env: ${error.code ?? 'read error'}` };
  }
  const entry = parseDotEnvEntry(content);
  if (entry.count > 1) {
    return { ok: false, error: 'ACCOUNT_MISMATCH: .env contains multiple META_ADS_ACCOUNT_ID entries; fix it before continuing' };
  }
  if (entry.found) {
    try {
      const existing = normalizeAccountId(entry.raw);
      if (existing !== accountId) {
        return {
          ok: false,
          error: `ACCOUNT_MISMATCH: this workspace is permanently scoped to ${existing}; use a fresh clone for ${accountId}`,
        };
      }
    } catch {
      // A template placeholder is not a configured account and may be replaced.
    }
  }
  const fromProcess = configuredOrNull(env[ENV_KEY], 'environment');
  if (fromProcess && fromProcess.accountId !== accountId) {
    return {
      ok: false,
      error: `ACCOUNT_MISMATCH: process environment is scoped to ${fromProcess.accountId}; refusing to configure ${accountId}`,
    };
  }
  const line = `${ENV_KEY}=${accountId}`;
  let next = content;
  if (entry.found) {
    next = content.replace(
      /^(\s*(?:export\s+)?META_ADS_ACCOUNT_ID\s*=\s*).*$/m,
      `$1${accountId}`,
    );
  } else if (content.length === 0) {
    next = `${line}\n`;
  } else {
    const sep = content.endsWith('\n') ? '' : '\n';
    next = `${content}${sep}${line}\n`;
  }
  const changed = next !== content;
  if (changed) fs.writeFileSync(envPath, next, { encoding: 'utf8', mode: 0o600 });
  return { ok: true, accountId, path: envPath, changed };
}

function main(argv) {
  const args = [...argv];
  const command = args.shift();
  if (!command || command === '--help' || command === '-h') {
    console.log(USAGE);
    return command ? 0 : 2;
  }
  let root = process.cwd();
  let json = false;
  let value;
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--root') root = args[++i] ?? root;
    else if (arg === '--json' && command === 'read') json = true;
    else if (arg === '--help' || arg === '-h') {
      console.log(USAGE);
      return 0;
    } else if (!arg.startsWith('-') && value === undefined) value = arg;
    else {
      console.error(`Unknown argument: ${arg}`);
      console.error(USAGE);
      return 2;
    }
  }
  if (command === 'normalize') {
    if (!value) {
      console.error(USAGE);
      return 2;
    }
    try {
      console.log(normalizeAccountId(value));
      return 0;
    } catch (error) {
      console.error(error.message);
      return 1;
    }
  }
  if (command === 'read') {
    const result = readWorkspaceAccount({ root });
    if (!result.ok) {
      console.error(result.error);
      return 1;
    }
    console.log(json ? JSON.stringify({ account_id: result.accountId, source: result.source }) : result.accountId);
    return 0;
  }
  if (command === 'set') {
    if (!value) {
      console.error(USAGE);
      return 2;
    }
    const result = setWorkspaceAccount({ root, accountId: value });
    if (!result.ok) {
      console.error(result.error);
      return 1;
    }
    console.log(`${result.changed ? 'Updated' : 'Unchanged'}: META_ADS_ACCOUNT_ID=${result.accountId} in local .env`);
    return 0;
  }
  console.error(`Unknown command: ${command}`);
  console.error(USAGE);
  return 2;
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) process.exit(main(process.argv.slice(2)));
