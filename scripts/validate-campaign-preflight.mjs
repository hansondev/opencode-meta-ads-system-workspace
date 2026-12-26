#!/usr/bin/env node
// Validates a campaign preflight package. Read-only: never calls Meta.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateStrategyMarkdown, resolveStrategyAsset, containsSecret } from './validate-strategy.mjs';

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;
const isPositiveInt = (v) =>
  typeof v === 'number' && Number.isSafeInteger(v) && v > 0 && v <= 1_000_000_000;
const isIdLike = (v) =>
  (typeof v === 'string' && /^[1-9]\d*$/.test(v.trim())) ||
  (typeof v === 'number' && Number.isSafeInteger(v) && v > 0);
const isTokenLike = (v) => /^[A-Za-z0-9_-]{5,}$/.test(v);
const FUTURE_TOLERANCE_MS = 5 * 60 * 1000;

const PREFLIGHT_KEYS = new Set([
  'approval',
  'account',
  'destination',
  'strategy_path',
  'tracking_config_path',
  'creative_manifest_path',
  'max_daily_budget_minor',
  'assets',
  'create_status',
  'activate',
]);
const DESTINATION_KEYS = new Set(['mode', 'reference', 'mirrored_fields']);
const DESTINATION_REFERENCE_KEYS = new Set(['campaign_id', 'adset_id', 'ad_id', 'creative_id']);
const MIRRORED_FIELD_KEYS = new Set([
  'attribution_spec',
  'frequency_control_specs',
  'bid_constraints',
  'bid_strategy',
  'bid_amount',
  'targeting',
  'placement',
  'placement_soft_opt_out',
  'promoted_object',
  'optimization_goal',
  'billing_event',
  'destination_type',
  'pacing_type',
  'smart_promotion_type',
  'special_ad_categories',
  'special_ad_category_country',
  'spend_cap',
  'dsa_beneficiary',
  'dsa_payor',
  'is_dynamic_creative',
  'adset_schedule',
  'is_skadnetwork_attribution',
  'degrees_of_freedom_spec',
  'url_tags',
  'contextual_multi_ads',
  'instagram_user_id',
  'tracking_specs',
  'conversion_domain',
  'source_campaign_id',
  'source_adset_id',
  'source_ad_id',
  'authorization_category',
  'applink_treatment',
]);
const APPROVAL_KEYS = new Set(['approved', 'approved_by', 'approved_at', 'scope', 'plan_digest']);
const ACCOUNT_KEYS = new Set([
  'ad_account_id',
  'currency',
  'page_id',
  'pixel_id',
  'landing_url',
  'timezone',
]);
const ASSET_KEYS = new Set(['name', 'path', 'exists']);
const MANIFEST_KEYS = new Set(['schema_version', 'strategy_id', 'strategy_path', 'updated_at', 'provider', 'assets']);
const MANIFEST_PROVIDER_KEYS = new Set(['adapter', 'model', 'approved', 'approved_by', 'approved_at']);
const MANIFEST_ASSET_KEYS = new Set([
  'name',
  'strategy_id',
  'concept',
  'format',
  'dimensions',
  'source',
  'file_path',
  'exists',
  'verified',
  'status',
  'approval_status',
  'approved_by',
  'approved_at',
  'notes',
]);
const MANIFEST_SOURCE_KEYS = new Set(['type', 'adapter', 'model', 'prompt', 'references']);
const MANIFEST_VERIFIED_KEYS = new Set(['file_checked', 'bytes', 'image_signature_valid', 'width', 'height']);

function isHttpUrl(v) {
  if (!isNonEmptyString(v)) return false;
  try {
    const u = new URL(v);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function isIsoTimestamp(v) {
  if (typeof v !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/.test(v)) return false;
  return !Number.isNaN(Date.parse(v));
}

function isValidTimeZone(tz) {
  if (!isNonEmptyString(tz)) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function isWithin(root, candidate) {
  const rel = path.relative(
    process.platform === 'win32' ? root.toLowerCase() : root,
    process.platform === 'win32' ? candidate.toLowerCase() : candidate,
  );
  return rel === '' || (!rel.startsWith(`..${path.sep}`) && rel !== '..' && !path.isAbsolute(rel));
}

function realpathSync(candidate) {
  return fs.realpathSync.native ? fs.realpathSync.native(candidate) : fs.realpathSync(candidate);
}

function resolveWorkspaceFile(root, relPath) {
  if (!isNonEmptyString(relPath)) return { error: 'path must be non-empty' };
  if (path.isAbsolute(relPath)) return { error: 'path must be workspace-relative' };
  const candidate = path.resolve(root, relPath);
  if (!isWithin(root, candidate)) return { error: 'path escapes the workspace root' };
  let real;
  try {
    real = realpathSync(candidate);
  } catch {
    return { error: 'file not found' };
  }
  try {
    const realRoot = realpathSync(root);
    if (!isWithin(realRoot, real)) return { error: 'path escapes the workspace root via link' };
    if (!fs.statSync(real).isFile()) return { error: 'path is not a file' };
  } catch {
    return { error: 'could not safely resolve file' };
  }
  return { abs: candidate, real };
}

function readWorkspaceText(root, relPath) {
  const resolved = resolveWorkspaceFile(root, relPath);
  if (resolved.error) return null;
  return fs.readFileSync(resolved.abs, 'utf8');
}

function stableStringify(value) {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (isObject(value)) {
    return `{${Object.keys(value)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
}

export function computePreflightDigest(input, opts = {}) {
  const root = path.resolve(opts.root || process.cwd());
  const withoutApproval = { ...(isObject(input) ? input : {}) };
  delete withoutApproval.approval;
  const strategyText =
    readWorkspaceText(root, input?.strategy_path) ??
    (isNonEmptyString(opts.strategyText) ? opts.strategyText : '');
  const trackingText =
    readWorkspaceText(root, input?.tracking_config_path) ??
    (isNonEmptyString(opts.trackingText) ? opts.trackingText : '');
  const manifestText =
    readWorkspaceText(root, input?.creative_manifest_path) ??
    (isNonEmptyString(opts.manifestText) ? opts.manifestText : '');
  const strategyResolved = resolveWorkspaceFile(root, input?.strategy_path);
  const copyHandoffPath = strategyResolved.error
    ? null
    : path.join(path.dirname(strategyResolved.abs), 'copy-handoff.md');
  const copyHandoffText =
    copyHandoffPath && fs.existsSync(copyHandoffPath)
      ? fs.readFileSync(copyHandoffPath, 'utf8')
      : null;
  const assetHashes = (Array.isArray(input?.assets) ? input.assets : [])
    .map((asset) => {
      const resolved = isObject(asset) ? resolveWorkspaceFile(root, asset.path) : { error: true };
      const digest = resolved.error
        ? ''
        : crypto.createHash('sha256').update(fs.readFileSync(resolved.abs)).digest('hex');
      return {
        name: typeof asset?.name === 'string' ? asset.name : '',
        path: typeof asset?.path === 'string' ? asset.path : '',
        sha256: digest,
      };
    })
    .sort((a, b) => `${a.name}\0${a.path}`.localeCompare(`${b.name}\0${b.path}`));
  const digest = crypto
    .createHash('sha256')
    .update(stableStringify(withoutApproval))
    .update('\0')
    .update(strategyText)
    .update('\0')
    .update(trackingText)
    .update('\0')
    .update(manifestText)
    .update('\0')
    .update(stableStringify(assetHashes));
  if (copyHandoffText !== null) digest.update('\0').update(copyHandoffText);
  return digest.digest('hex');
}

function markdownSection(text, heading) {
  const start = new RegExp(`^##\\s+${heading}\\s*$`, 'im').exec(text);
  if (!start) return null;
  const rest = text.slice(start.index + start[0].length);
  const next = /^##\s+/m.exec(rest);
  return next ? rest.slice(0, next.index) : rest;
}

function markdownTableRows(section) {
  if (!section) return [];
  const lines = section
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.startsWith('|'));
  if (lines.length < 2) return [];
  const rows = [];
  let headerSeen = false;
  for (const line of lines) {
    const cells = line.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
    if (cells.every((c) => /^:?-{2,}:?$/.test(c))) continue;
    if (!headerSeen) {
      headerSeen = true;
      continue;
    }
    if (cells.some((c) => c.length > 0)) rows.push(cells);
  }
  return rows;
}

function hasImageSignature(filePath) {
  let bytes;
  try {
    bytes = fs.readFileSync(filePath);
  } catch {
    return false;
  }
  if (bytes.length >= 8 && bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return true;
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return true;
  if (bytes.length >= 6) {
    const head = bytes.subarray(0, 6).toString('ascii');
    if (head === 'GIF87a' || head === 'GIF89a') return true;
  }
  if (bytes.length >= 12 && bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP') {
    return true;
  }
  return false;
}

function validateTrackingTables(trackingText, strategyCid, errors) {
  const eventsSection = markdownSection(trackingText, 'Standard Events');
  const eventRows = markdownTableRows(eventsSection);
  if (!eventsSection) errors.push('tracking config is missing the Standard Events section');
  else if (eventRows.length === 0) errors.push('tracking config Standard Events table must contain at least one configured event');
  eventRows.forEach((cells, i) => {
    const label = `Standard Events row ${i + 1}`;
    if (cells.length < 5) {
      errors.push(`${label} is malformed (expected 5 columns)`);
      return;
    }
    if (cells.some((c) => !c || /\bUNKNOWN\b/i.test(c))) {
      errors.push(`${label} must not contain empty or UNKNOWN fields`);
    }
    if (!/^verified\b/i.test(cells[4])) errors.push(`${label} status must be "verified"`);
  });

  const ccSection = markdownSection(trackingText, 'Custom Conversions');
  const ccRows = markdownTableRows(ccSection);
  if (!ccSection) errors.push('tracking config is missing the Custom Conversions section');
  else if (ccRows.length === 0) errors.push('tracking config Custom Conversions table must contain a row (use none when no custom conversion)');
  ccRows.forEach((cells, i) => {
    const label = `Custom Conversions row ${i + 1}`;
    if (cells.length < 6) {
      errors.push(`${label} is malformed (expected 6 columns)`);
      return;
    }
    if (cells.some((c) => !c || /\bUNKNOWN\b/i.test(c))) {
      errors.push(`${label} must not contain empty or UNKNOWN fields`);
    }
  });
  if (strategyCid) {
    const match = ccRows.find((cells) => cells[1] === strategyCid);
    if (!match) errors.push(`tracking config Custom Conversions table must include custom_conversion_id ${strategyCid}`);
    else if (!/^verified\b/i.test(match[5] || '')) {
      errors.push(`tracking config Custom Conversions row for ${strategyCid} must have status "verified"`);
    }
  }

  const csSection = markdownSection(trackingText, 'Conversion Semantics');
  if (!csSection) {
    errors.push('tracking config is missing the Conversion Semantics section');
    return;
  }
  const fields = [
    ['Primary conversion event', /Primary conversion event:\*\*\s*([^\r\n]+)/i],
    ['Optimization target', /Optimization target:\*\*\s*([^\r\n]+)/i],
    ['Value and currency semantics', /Value and currency semantics:\*\*\s*([^\r\n]+)/i],
    ['Attribution / counting note', /Attribution \/ counting note:\*\*\s*([^\r\n]+)/i],
  ];
  let optimizationTarget = '';
  for (const [label, re] of fields) {
    const m = re.exec(csSection);
    const value = m ? m[1].trim() : '';
    if (!value || /\bUNKNOWN\b/i.test(value)) {
      errors.push(`tracking config Conversion Semantics "${label}" must be known and non-UNKNOWN`);
    }
    if (label === 'Optimization target') optimizationTarget = value;
  }
  if (strategyCid && !optimizationTarget.includes(strategyCid)) {
    errors.push(`tracking config Optimization target must reference custom_conversion_id ${strategyCid}`);
  }
}

function parseTrackingConfig(text) {
  const first = (re) => {
    const m = re.exec(text);
    return m ? m[1].trim() : null;
  };
  const verificationValues = [...text.matchAll(/\*\*Verification status:\*\*\s*([^\r\n]+)/gi)].map((m) =>
    m[1].trim(),
  );
  const verificationSection = markdownSection(text, 'Verification');
  const sectionVerificationMatch = verificationSection
    ? /\*\*Status:\*\*\s*([^\r\n]+)/i.exec(verificationSection)
    : null;
  const sectionVerification = sectionVerificationMatch ? sectionVerificationMatch[1].trim() : null;
  const handoff = {};
  const duplicateHandoffKeys = [];
  for (const m of text.matchAll(/^-\s+`([^`]+)`:\s*(.*)$/gm)) {
    const key = m[1].trim();
    if (Object.prototype.hasOwnProperty.call(handoff, key)) duplicateHandoffKeys.push(key);
    handoff[key] = m[2].trim();
  }
  return {
    status: first(/\*\*Status:\*\*\s*([^\r\n]+)/i),
    verificationValues,
    sectionVerification,
    duplicateHandoffKeys,
    capiNotConfigured: /CAPI:\s*not configured \(out of scope\)/i.test(text),
    handoff,
  };
}

function sameUrlBase(a, b) {
  try {
    const ua = new URL(a);
    const ub = new URL(b);
    const norm = (p) => p.replace(/\/+$/, '') || '/';
    return ua.origin === ub.origin && norm(ua.pathname) === norm(ub.pathname);
  } catch {
    return false;
  }
}

function sameCanonicalPath(a, b) {
  const norm = (p) => (process.platform === 'win32' ? path.resolve(p).toLowerCase() : path.resolve(p));
  return norm(a) === norm(b);
}

function sameId(a, b) {
  return String(a ?? '').trim() === String(b ?? '').trim();
}

function checkUnknownKeys(obj, allowed, at, errors) {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) errors.push(`${at}.${key} is not an allowed field (fail closed)`);
  }
}

function validateTrackingReadiness(root, preflight, strategy, account, errors, warnings) {
  const pathValue = preflight.tracking_config_path;
  if (!isNonEmptyString(pathValue)) {
    errors.push('tracking_config_path is required (normally tracking/tracking-config.md)');
    return;
  }
  const resolved = resolveWorkspaceFile(root, pathValue);
  if (resolved.error) {
    errors.push(`tracking_config_path: ${resolved.error}`);
    return;
  }
  const trackingText = fs.readFileSync(resolved.abs, 'utf8');
  if (containsSecret(trackingText)) {
    errors.push('tracking config contains credential-like secret material (redacted); remove secrets immediately and rotate exposed credentials');
  }
  const parsed = parseTrackingConfig(trackingText);
  if (!parsed.status || parsed.status.toLowerCase() !== 'ready') {
    errors.push(`tracking config Status must be "ready" (got ${JSON.stringify(parsed.status)})`);
  }
  if (parsed.verificationValues.length === 0 || parsed.verificationValues.some((v) => v.toLowerCase() !== 'verified')) {
    errors.push('tracking config verification status must be "verified" for observed pixel/events');
  }
  if (!parsed.sectionVerification || !/^verified\b/i.test(parsed.sectionVerification)) {
    errors.push('tracking config Verification section status must be "verified"');
  }
  if (!parsed.capiNotConfigured) {
    errors.push('tracking config must state "CAPI: not configured (out of scope)"');
  }
  for (const key of parsed.duplicateHandoffKeys) {
    errors.push(`tracking config Handoff has duplicate key "${key}"`);
  }
  const h = parsed.handoff;
  const expected = {
    'account.ad_account_id': account.ad_account_id,
    'account.currency': account.currency,
    'account.timezone': account.timezone,
    'account.page_id': String(account.page_id ?? ''),
    'account.pixel_id': String(account.pixel_id ?? ''),
    'account.landing_url': account.landing_url,
    attribution_window: strategy?.tracking?.attribution_window,
    tracking_readiness: 'ready',
  };
  for (const [key, value] of Object.entries(expected)) {
    if (!(key in h)) {
      errors.push(`tracking config handoff is missing "${key}"`);
      continue;
    }
    if (!isNonEmptyString(h[key]) || /\bUNKNOWN\b/i.test(h[key])) {
      errors.push(`tracking config handoff "${key}" must be a known value (got ${JSON.stringify(h[key])})`);
      continue;
    }
    if (!isNonEmptyString(value) || !sameId(h[key], value)) {
      messagesMismatch(errors, `tracking config handoff "${key}" (${h[key]}) does not match preflight/strategy (${value ?? 'missing'})`);
    }
  }
  const strategyCidRaw = strategy?.tracking?.custom_conversion_id;
  const strategyCid = isIdLike(strategyCidRaw) ? String(strategyCidRaw).trim() : '';
  validateTrackingTables(trackingText, strategyCid, errors);
  const trackingCid = h.custom_conversion_id;
  if (!isNonEmptyString(trackingCid) || /\bUNKNOWN\b/i.test(trackingCid)) {
    errors.push('tracking config handoff "custom_conversion_id" must be a known ID or "none"');
  } else {
    const normalizedTracking = /^none$/i.test(trackingCid) ? '' : trackingCid;
    if (normalizedTracking !== strategyCid) {
      errors.push(
        `tracking config custom_conversion_id (${trackingCid}) does not match strategy tracking.custom_conversion_id (${strategyCid || 'none'})`,
      );
    }
  }
  const requiredUtms = strategy?.tracking?.required_utms;
  if (Array.isArray(requiredUtms) && requiredUtms.length) {
    const missingUtm = requiredUtms.find(
      (u) => !new RegExp(`utm_${String(u)}@?[:=]`, 'i').test(trackingText),
    );
    if (missingUtm) warnings.push(`tracking config documentation does not mention utm_${missingUtm}`);
  }
}

function messagesMismatch(errors, message) {
  errors.push(message);
}

function validateCreativeManifest(root, preflight, strategy, strategyRelPath, errors, nowMs) {
  const manifestPathValue = preflight.creative_manifest_path;
  if (!isNonEmptyString(manifestPathValue)) {
    errors.push('creative_manifest_path is required (normally assets/creatives/<strategy_id>/manifest.json)');
    return;
  }
  const resolved = resolveWorkspaceFile(root, manifestPathValue);
  if (resolved.error) {
    errors.push(`creative_manifest_path: ${resolved.error}`);
    return;
  }
  let manifest;
  let manifestText;
  try {
    manifestText = fs.readFileSync(resolved.abs, 'utf8');
    manifest = JSON.parse(manifestText);
  } catch (err) {
    errors.push(`creative manifest is not valid JSON: ${err.message}`);
    return;
  }
  if (containsSecret(manifestText)) {
    errors.push('creative manifest contains credential-like secret material (redacted)');
  }
  if (!isObject(manifest) || !Array.isArray(manifest.assets)) {
    errors.push('creative manifest must be an object with an assets array');
    return;
  }
  checkUnknownKeys(manifest, MANIFEST_KEYS, 'manifest', errors);
  if (manifest.provider !== undefined) {
    if (!isObject(manifest.provider)) errors.push('manifest.provider must be an object when present');
    else checkUnknownKeys(manifest.provider, MANIFEST_PROVIDER_KEYS, 'manifest.provider', errors);
  }
  if (!sameId(manifest.strategy_id, strategy.strategy_id)) {
    errors.push(`creative manifest strategy_id (${manifest.strategy_id}) does not match strategy (${strategy.strategy_id})`);
  }
  if (!isNonEmptyString(manifest.strategy_path)) {
    errors.push('creative manifest strategy_path is required');
  } else {
    const mp = resolveWorkspaceFile(root, manifest.strategy_path);
    if (mp.error) errors.push(`creative manifest strategy_path: ${mp.error}`);
    else if (!sameCanonicalPath(mp.real, resolveWorkspaceFile(root, strategyRelPath).real)) {
      errors.push('creative manifest strategy_path does not match preflight strategy_path');
    }
  }

  const strategyCreatives = new Map();
  for (const campaign of strategy.campaigns ?? []) {
    for (const adSet of campaign.ad_sets ?? []) {
      for (const creative of adSet.creatives ?? []) {
        const asset = resolveStrategyAsset(creative.asset_path, strategy.strategy_id, { root });
        if (!asset.error && !asset.missing) strategyCreatives.set(creative.name, { creative, asset });
      }
    }
  }
  const manifestNames = new Set();
  for (const [idx, entry] of manifest.assets.entries()) {
    const p = `manifest.assets[${idx}]`;
    if (!isObject(entry) || !isNonEmptyString(entry.name)) {
      errors.push(`${p}.name is required`);
      continue;
    }
    checkUnknownKeys(entry, MANIFEST_ASSET_KEYS, p, errors);
    if (entry.source !== undefined) {
      if (!isObject(entry.source)) errors.push(`${p}.source must be an object when present`);
      else checkUnknownKeys(entry.source, MANIFEST_SOURCE_KEYS, `${p}.source`, errors);
    }
    if (entry.verified !== undefined) {
      if (!isObject(entry.verified)) errors.push(`${p}.verified must be an object when present`);
      else checkUnknownKeys(entry.verified, MANIFEST_VERIFIED_KEYS, `${p}.verified`, errors);
    }
    if (manifestNames.has(entry.name)) errors.push(`Duplicate manifest asset name: ${entry.name}`);
    manifestNames.add(entry.name);
    const expected = strategyCreatives.get(entry.name);
    if (!expected) {
      errors.push(`${p}.name "${entry.name}" is not a creative in the strategy`);
      continue;
    }
    if (entry.exists !== true) errors.push(`${p} (${entry.name}) must have exists: true`);
    if (!['generated', 'provided'].includes(entry.status)) {
      errors.push(`${p} (${entry.name}) status must be "generated" or "provided" (got ${JSON.stringify(entry.status)})`);
    }
    if (entry.approval_status !== 'approved') {
      errors.push(`${p} (${entry.name}) approval_status must be "approved" (got ${JSON.stringify(entry.approval_status)})`);
    }
    if (!isNonEmptyString(entry.approved_by)) errors.push(`${p} (${entry.name}) approved_by is required`);
    if (!isIsoTimestamp(entry.approved_at)) {
      errors.push(`${p} (${entry.name}) approved_at must be a valid ISO timestamp`);
    } else if (Date.parse(entry.approved_at) > nowMs + FUTURE_TOLERANCE_MS) {
      errors.push(`${p} (${entry.name}) approved_at must not be in the future`);
    }
    if (!isObject(entry.verified) || entry.verified.file_checked !== true) {
      errors.push(`${p} (${entry.name}) verified.file_checked must be true`);
    }
    if (expected.creative.format === 'static' && entry.verified?.image_signature_valid !== true) {
      errors.push(`${p} (${entry.name}) verified.image_signature_valid must be true for static creative`);
    }
    if (!isNonEmptyString(entry.file_path)) {
      errors.push(`${p} (${entry.name}) file_path is required`);
    } else {
      const entryAsset = resolveStrategyAsset(entry.file_path, strategy.strategy_id, { root });
      if (entryAsset.error || entryAsset.missing) {
        errors.push(`${p} (${entry.name}) file_path: ${entryAsset.error || 'file missing'}`);
      } else if (!sameCanonicalPath(entryAsset.resolved, expected.asset.resolved)) {
        errors.push(`${p} (${entry.name}) file_path does not match strategy asset_path`);
      } else {
        const actualBytes = fs.statSync(entryAsset.resolved).size;
        if (typeof entry.verified?.bytes === 'number' && entry.verified.bytes !== actualBytes) {
          errors.push(`${p} (${entry.name}) verified.bytes (${entry.verified.bytes}) does not match file size (${actualBytes})`);
        }
        if (expected.creative.format === 'static' && !hasImageSignature(entryAsset.resolved)) {
          errors.push(`${p} (${entry.name}) file is not a valid supported image (PNG/JPEG/GIF/WEBP signature)`);
        }
      }
    }
  }
  for (const name of strategyCreatives.keys()) {
    if (!manifestNames.has(name)) errors.push(`creative manifest is missing strategy creative "${name}"`);
  }
}

function sameAssetPath(a, b) {
  return sameCanonicalPath(a, b);
}

export function validatePreflight(input, opts = {}) {
  const errors = [];
  const warnings = [];
  const root = path.resolve(opts.root || process.cwd());
  const nowMs = opts.now instanceof Date ? opts.now.getTime() : typeof opts.now === 'number' ? opts.now : Date.now();
  const data = { allowed: false, campaigns: [], plan_digest: null };

  if (!isObject(input)) {
    return { ok: false, errors: ['Preflight input must be a JSON object'], warnings, data };
  }
  if (containsSecret(stableStringify(input))) {
    errors.push('Preflight contains credential-like secret material (redacted); remove secrets immediately and rotate exposed credentials');
  }
  checkUnknownKeys(input, PREFLIGHT_KEYS, 'preflight', errors);

  // Approval record (scope: create-paused only; bound to plan digest)
  const approval = input.approval;
  if (!isObject(approval)) {
    errors.push('approval must be an object');
  } else {
    checkUnknownKeys(approval, APPROVAL_KEYS, 'approval', errors);
    if (approval.approved !== true) errors.push('approval.approved must be true');
    if (!isNonEmptyString(approval.approved_by)) {
      errors.push('approval.approved_by must be a non-empty string');
    }
    if (!isIsoTimestamp(approval.approved_at)) {
      errors.push('approval.approved_at must be a valid ISO timestamp');
    } else {
      const approvedMs = Date.parse(approval.approved_at);
      if (approvedMs > nowMs + FUTURE_TOLERANCE_MS) errors.push('approval.approved_at must not be in the future');
      if (typeof opts.maxApprovalAgeHours === 'number' && nowMs - approvedMs > opts.maxApprovalAgeHours * 3600_000) {
        errors.push('approval.approved_at is stale beyond maxApprovalAgeHours');
      }
    }
    if (approval.scope !== 'create-paused') {
      errors.push(`approval.scope must be "create-paused" (got ${JSON.stringify(approval.scope)})`);
    }
  }

  // Account
  const account = input.account;
  if (!isObject(account)) {
    errors.push('account must be an object');
  } else {
    checkUnknownKeys(account, ACCOUNT_KEYS, 'account', errors);
    if (typeof account.ad_account_id !== 'string' || !/^act_[1-9]\d*$/.test(account.ad_account_id)) {
      errors.push('account.ad_account_id must be an act_* id with numeric account id');
    }
    if (typeof account.currency !== 'string' || !/^[A-Z]{3}$/.test(account.currency)) {
      errors.push('account.currency must be a 3-letter uppercase code');
    }
    if (!isIdLike(account.page_id)) errors.push('account.page_id must be a positive numeric ID');
    if (!isIdLike(account.pixel_id)) errors.push('account.pixel_id must be a positive numeric ID');
    if (!isHttpUrl(account.landing_url)) errors.push('account.landing_url must be a valid http(s) URL');
    if (!isValidTimeZone(account.timezone)) errors.push('account.timezone must be a valid IANA timezone');
  }

  // Optional destination plan (existing / mirror / new), bound into plan_digest.
  if (input.destination !== undefined) {
    const destination = input.destination;
    if (!isObject(destination)) {
      errors.push('destination must be an object when present');
    } else {
      checkUnknownKeys(destination, DESTINATION_KEYS, 'destination', errors);
      const mode = destination.mode;
      if (!['new', 'existing', 'mirror'].includes(mode)) {
        errors.push('destination.mode must be "new", "existing", or "mirror"');
      }
      const reference = destination.reference;
      const hasReference = reference !== undefined && reference !== null;
      if (hasReference) {
        if (!isObject(reference)) {
          errors.push('destination.reference must be an object');
        } else {
          checkUnknownKeys(reference, DESTINATION_REFERENCE_KEYS, 'destination.reference', errors);
          for (const key of DESTINATION_REFERENCE_KEYS) {
            const value = reference[key];
            if (value === undefined || value === null) continue;
            if (!isIdLike(value)) {
              errors.push(`destination.reference.${key} must be a positive numeric ID or null`);
            }
          }
        }
      }
      if (mode === 'new') {
        if (isObject(reference) && Object.values(reference).some((v) => v !== undefined && v !== null)) {
          errors.push('destination.reference must be empty for destination.mode "new"');
        }
        if (destination.mirrored_fields !== undefined) {
          errors.push('destination.mirrored_fields is only allowed for destination.mode "mirror"');
        }
      }
      if (mode === 'existing') {
        if (!isObject(reference) || !isIdLike(reference.campaign_id) || !isIdLike(reference.adset_id)) {
          errors.push('destination.mode "existing" requires destination.reference.campaign_id and adset_id');
        }
        if (destination.mirrored_fields !== undefined) {
          errors.push('destination.mirrored_fields is only allowed for destination.mode "mirror"');
        }
      }
      if (mode === 'mirror') {
        if (
          !isObject(reference) ||
          !isIdLike(reference.campaign_id) ||
          !isIdLike(reference.adset_id) ||
          !isIdLike(reference.ad_id)
        ) {
          errors.push('destination.mode "mirror" requires destination.reference.campaign_id, adset_id, and ad_id');
        }
        if (destination.mirrored_fields !== undefined) {
          if (!isObject(destination.mirrored_fields)) {
            errors.push('destination.mirrored_fields must be an object when present');
          } else {
            checkUnknownKeys(destination.mirrored_fields, MIRRORED_FIELD_KEYS, 'destination.mirrored_fields', errors);
            if (Object.keys(destination.mirrored_fields).length === 0) {
              errors.push('destination.mirrored_fields must be a non-empty object when present');
            }
          }
        }
      }
    }
  }

  // Budget cap (account-level aggregate daily cap across all campaigns)
  const maxBudget = input.max_daily_budget_minor;
  if (!isPositiveInt(maxBudget)) {
    errors.push('max_daily_budget_minor must be a positive safe integer (aggregate daily cap)');
  }

  // Gate flags
  if (input.create_status !== 'PAUSED') {
    errors.push(`create_status must be "PAUSED" (got ${JSON.stringify(input.create_status)})`);
  }
  if (input.activate === true) {
    errors.push(
      'activate=true is not allowed in a create-paused preflight; separate activation approval (scope: "activate") with matching object IDs is required',
    );
  } else if (input.activate !== false) {
    errors.push('activate must be false');
  }

  // Primary strategy path and optional extra strategy paths
  const extra = Array.isArray(opts.extraStrategyPaths)
    ? opts.extraStrategyPaths
    : opts.extraStrategyPath
      ? [opts.extraStrategyPath]
      : [];
  const strategyTargets = [];
  if (!isNonEmptyString(input.strategy_path)) {
    errors.push('strategy_path must be a non-empty string');
  } else {
    const primaryResolved = resolveWorkspaceFile(root, input.strategy_path);
    if (primaryResolved.error) {
      errors.push(`strategy_path: ${primaryResolved.error}: ${input.strategy_path}`);
    } else {
      strategyTargets.push({ rel: input.strategy_path, abs: primaryResolved.abs, primary: true });
    }
  }
  for (const p of extra) {
    if (!isNonEmptyString(p)) continue;
    const resolved = resolveWorkspaceFile(root, p);
    if (resolved.error) {
      errors.push(`extra strategy path: ${resolved.error}: ${p}`);
      continue;
    }
    if (strategyTargets.some((t) => sameCanonicalPath(t.abs, resolved.abs))) continue;
    errors.push('Preflight supports exactly one strategy_path; extra --strategy files are not allowed');
  }

  const loadedStrategies = [];
  for (const target of strategyTargets) {
    const text = fs.readFileSync(target.abs, 'utf8');
    const handoffPath = path.join(path.dirname(target.abs), 'copy-handoff.md');
    const copyHandoffText = fs.existsSync(handoffPath)
      ? fs.readFileSync(handoffPath, 'utf8')
      : null;
    const result = validateStrategyMarkdown(text, { root, strictAssets: true, copyHandoffText });
    for (const e of result.errors) errors.push(`strategy: ${e}`);
    for (const w of result.warnings) warnings.push(`strategy: ${w}`);
    if (result.data) loadedStrategies.push({ ...target, data: result.data });
  }

  const primaryStrategy = loadedStrategies.find((s) => s.primary) ?? loadedStrategies[0] ?? null;
  const strategy = primaryStrategy?.data ?? null;
  const expectedDigest = computePreflightDigest(input, { root });
  data.plan_digest = expectedDigest;
  if (isObject(approval)) {
    if (!isNonEmptyString(approval.plan_digest)) {
      errors.push(`approval.plan_digest is required and must equal expected digest ${expectedDigest}`);
    } else if (approval.plan_digest !== expectedDigest) {
      errors.push(`approval.plan_digest does not match the current plan/strategy/tracking/manifest; expected ${expectedDigest}`);
    }
  }

  if (strategy && isObject(account)) {
    if (isNonEmptyString(account.currency) && account.currency !== strategy.currency) {
      errors.push(`account.currency (${account.currency}) does not match strategy currency (${strategy.currency})`);
    }
    if (isIdLike(account.pixel_id) && !sameId(account.pixel_id, strategy.tracking?.pixel_id)) {
      errors.push(`account.pixel_id (${account.pixel_id}) does not match strategy tracking.pixel_id (${strategy.tracking?.pixel_id})`);
    }
    if (isHttpUrl(account.landing_url)) {
      for (const campaign of strategy.campaigns ?? []) {
        for (const adSet of campaign.ad_sets ?? []) {
          for (const creative of adSet.creatives ?? []) {
            if (!sameUrlBase(account.landing_url, creative.link_url)) {
              errors.push(
                `Strategy creative "${creative.name}" link_url base does not match account.landing_url`,
              );
            }
          }
        }
      }
    }
  }
  if (strategy && primaryStrategy) {
    validateTrackingReadiness(root, input, strategy, account ?? {}, errors, warnings);
    validateCreativeManifest(root, input, strategy, primaryStrategy.rel, errors, nowMs);
  }

  // Preflight assets must match strategy creatives by name and physical path.
  const assetsByName = new Map();
  if (!Array.isArray(input.assets)) {
    errors.push('assets must be an array');
  } else if (strategy) {
    input.assets.forEach((asset, i) => {
      const p = `assets[${i}]`;
      if (!isObject(asset)) {
        errors.push(`${p} must be an object`);
        return;
      }
      checkUnknownKeys(asset, ASSET_KEYS, p, errors);
      if (!isNonEmptyString(asset.name)) {
        errors.push(`${p}.name must be a non-empty string`);
        return;
      }
      if (assetsByName.has(asset.name)) {
        errors.push(`Duplicate preflight asset name: ${asset.name}`);
        return;
      }
      if (asset.exists !== true) errors.push(`${p}.exists must be true for approved assets`);
      if (!isNonEmptyString(asset.path)) {
        errors.push(`${p}.path must be a non-empty string`);
        return;
      }
      const resolved = resolveStrategyAsset(asset.path, strategy.strategy_id, { root });
      if (resolved.error || resolved.missing) {
        errors.push(`${p}.path invalid or missing: ${resolved.error || asset.path}`);
        return;
      }
      assetsByName.set(asset.name, { path: resolved.resolved, rawPath: asset.path });
    });

    const expectedCreatives = new Map();
    for (const campaign of strategy.campaigns ?? []) {
      for (const adSet of campaign.ad_sets ?? []) {
        for (const creative of adSet.creatives ?? []) {
          const resolved = resolveStrategyAsset(creative.asset_path, strategy.strategy_id, { root });
          if (!resolved.error && !resolved.missing) {
            expectedCreatives.set(creative.name, { path: resolved.resolved, rawPath: creative.asset_path });
          }
        }
      }
    }
    for (const [name, expected] of expectedCreatives) {
      const asset = assetsByName.get(name);
      if (!asset) {
        errors.push(`Strategy creative "${name}" has no matching preflight asset`);
      } else if (!sameAssetPath(asset.path, expected.path)) {
        errors.push(
          `Preflight asset "${name}" path (${asset.rawPath}) does not match strategy asset_path (${expected.rawPath})`,
        );
      }
    }
    for (const name of assetsByName.keys()) {
      if (!expectedCreatives.has(name)) errors.push(`Preflight asset "${name}" is not referenced by the strategy`);
    }
  }

  // Cross-check budgets, aggregate daily cap, and build normalized campaign plan.
  const normalizedCampaigns = [];
  let totalDaily = 0;
  for (const s of loadedStrategies) {
    if (!Array.isArray(s.data.campaigns)) continue;
    for (const campaign of s.data.campaigns) {
      if (!isObject(campaign)) continue;
      normalizedCampaigns.push({
        name: campaign.name,
        objective: campaign.objective,
        daily_budget_minor: campaign.daily_budget_minor,
        duration_days: campaign.duration_days,
        optimization_goal: campaign.optimization_goal,
        ad_set_count: Array.isArray(campaign.ad_sets) ? campaign.ad_sets.length : 0,
        kill_thresholds: s.data.kill_thresholds,
        scale_thresholds: s.data.scale_thresholds,
      });
      if (isPositiveInt(campaign.daily_budget_minor)) totalDaily += campaign.daily_budget_minor;
    }
  }
  if (isPositiveInt(maxBudget) && normalizedCampaigns.length > 0 && totalDaily > maxBudget) {
    errors.push(
      `Aggregate daily budget across campaigns (${totalDaily}) exceeds max_daily_budget_minor (${maxBudget})`,
    );
  }
  if (normalizedCampaigns.some((c) => c.daily_budget_minor > maxBudget)) {
    const over = normalizedCampaigns.find((c) => c.daily_budget_minor > maxBudget);
    errors.push(
      `Campaign "${over.name}" daily_budget_minor (${over.daily_budget_minor}) exceeds max_daily_budget_minor (${maxBudget})`,
    );
  }
  data.campaigns = normalizedCampaigns;
  data.allowed = errors.length === 0;

  return { ok: errors.length === 0, errors, warnings, data };
}

function main(argv) {
  const args = [...argv];
  let file = null;
  let json = false;
  let root = process.cwd();
  let maxApprovalAgeHours;
  const extraStrategyPaths = [];
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === '--strategy') {
      const val = args[++i];
      if (!val) {
        console.error('--strategy requires a path');
        return 2;
      }
      extraStrategyPaths.push(val);
    } else if (a === '--json') json = true;
    else if (a === '--root') root = args[++i] ?? root;
    else if (a === '--max-approval-age-hours') {
      const val = Number(args[++i]);
      if (!Number.isFinite(val) || val <= 0) {
        console.error('--max-approval-age-hours requires a positive number');
        return 2;
      }
      maxApprovalAgeHours = val;
    } else if (a === '--help' || a === '-h') {
      console.log(
        'Usage: node scripts/validate-campaign-preflight.mjs <preflight.json> [--root <dir>] [--max-approval-age-hours <n>] [--json]',
      );
      return 0;
    } else if (!a.startsWith('-') && !file) file = a;
    else {
      console.error(`Unknown argument: ${a}`);
      return 2;
    }
  }
  if (!file) {
    console.error(
      'Usage: node scripts/validate-campaign-preflight.mjs <preflight.json> [--root <dir>] [--max-approval-age-hours <n>] [--json]',
    );
    return 2;
  }
  const abs = path.resolve(file);
  if (!fs.existsSync(abs)) {
    console.error(`File not found: ${file}`);
    return 1;
  }
  let input;
  try {
    input = JSON.parse(fs.readFileSync(abs, 'utf8'));
  } catch (err) {
    console.error(`Invalid JSON in ${file}: ${err.message}`);
    return 1;
  }
  const result = validatePreflight(input, { root, extraStrategyPaths, maxApprovalAgeHours });
  if (json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    for (const w of result.warnings) console.warn(`WARN: ${w}`);
    for (const e of result.errors) console.error(`ERROR: ${e}`);
    if (result.ok) {
      console.log(`OK: ${file} (allowed=true, ${result.data.campaigns.length} campaign(s))`);
    } else {
      console.error(`FAILED: ${file} (allowed=false, ${result.errors.length} error(s))`);
    }
  }
  return result.ok ? 0 : 1;
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) process.exit(main(process.argv.slice(2)));
