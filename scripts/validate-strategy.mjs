#!/usr/bin/env node
// Validates the YAML handoff block in a Meta Ads strategy markdown document.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { parseCopyHandoffMarkdown } from './validate-copy.mjs';

const HANDOFF_HEADING = /^#\s*READY FOR \/meta-ads HANDOFF\s*$/im;
const REQUIRED_UTMS = ['source', 'campaign', 'content'];
const MAX_SAFE_BUDGET_MINOR = 1_000_000_000;
const PLACEHOLDER_PATTERNS = [
  /\[[^\]\r\n]+\]/, // any bracketed template placeholder such as [X] or [TO_RESOLVE_AT_LAUNCH: id]
  /\b(?:UNKNOWN|TODO|TBD|PLACEHOLDER|TO_RESOLVE_AT_LAUNCH)\b/i,
  /\bYOUR_[A-Z0-9_]+\b/i,
  /^(?:\.{3}|…)$/,
];

const SECRET_PATTERNS = [
  /\bEAA[A-Za-z0-9]{20,}\b/,
  /\bsk-[A-Za-z0-9_-]{16,}\b/,
  /\bAIza[0-9A-Za-z_-]{20,}\b/,
  /\bapify_api_[A-Za-z0-9]{10,}\b/,
  /\bgh[pousr]_[A-Za-z0-9]{20,}\b/,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bya29\.[A-Za-z0-9._-]{10,}\b/,
  /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/,
  /Authorization\s*:\s*Bearer\s+[A-Za-z0-9._-]{10,}/i,
  /access_token\s*[:=]\s*["']?[A-Za-z0-9._-]{10,}/i,
  /[?&](?:X-Amz-(?:Signature|Credential|Security-Token)|X-Goog-(?:Signature|Credential)|Signature|sig)=[A-Za-z0-9%._~-]{8,}/i,
  /\bapi[_-]?key\s*[:=]\s*["']?[A-Za-z0-9._~-]{8,}/i,
  /\b(?:token|secret|password|passwd)\s*[:=]\s*["']?[A-Za-z0-9._~-]{8,}/i,
];

export function containsSecret(text) {
  return SECRET_PATTERNS.some((re) => re.test(String(text ?? '')));
}

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;
const isPositiveInt = (v) =>
  typeof v === 'number' && Number.isSafeInteger(v) && v > 0 && v <= MAX_SAFE_BUDGET_MINOR;
const isPositiveNumber = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;
const isIdValue = (v) =>
  (typeof v === 'string' && /^[1-9]\d*$/.test(v.trim())) ||
  (typeof v === 'number' && Number.isSafeInteger(v) && v > 0);

const STRATEGY_KEYS = new Set(['strategy_id', 'currency', 'campaigns', 'kill_thresholds', 'scale_thresholds', 'tracking']);
const CAMPAIGN_KEYS = new Set(['name', 'objective', 'daily_budget_minor', 'duration_days', 'optimization_goal', 'promoted_object', 'ad_sets']);
const AD_SET_KEYS = new Set(['name', 'targeting', 'creatives']);
const CREATIVE_KEYS = new Set(['name', 'format', 'asset_path', 'primary_text', 'headline', 'description', 'copy_pool', 'cta', 'link_url']);
const COPY_POOL_KEYS = new Set(['bodies', 'titles', 'descriptions']);
const COPY_POOL_COUNTS = { bodies: 5, titles: 5, descriptions: 3 };
const PROMOTED_KEYS = new Set(['custom_conversion_id']);
const TRACKING_KEYS = new Set(['pixel_id', 'custom_conversion_id', 'attribution_window', 'required_utms']);

function checkUnknownKeys(obj, allowed, at, errors) {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) errors.push(`${at}.${key} is not an allowed field (fail closed)`);
  }
}

function isHttpUrl(v) {
  if (!isNonEmptyString(v)) return false;
  try {
    const u = new URL(v);
    return u.protocol === 'http:' || u.protocol === 'https:';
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

export function extractHandoffYaml(text) {
  if (typeof text !== 'string') return { error: 'Strategy document must be a string' };
  const heading = HANDOFF_HEADING.exec(text);
  if (!heading) {
    return { error: 'Missing "# READY FOR /meta-ads HANDOFF" section' };
  }
  const rest = text.slice(heading.index + heading[0].length);
  const fence = /```[ \t]*(?:ya?ml)?[ \t]*\r?\n([\s\S]*?)```/i.exec(rest);
  if (!fence) {
    return { error: 'Missing fenced YAML code block after handoff heading' };
  }
  return { yaml: fence[1] };
}

function collectPlaceholders(value, at, out) {
  if (typeof value === 'string') {
    for (const re of PLACEHOLDER_PATTERNS) {
      if (re.test(value)) {
        out.push(`Placeholder token in ${at}: "${value}"`);
        return;
      }
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, i) => collectPlaceholders(item, `${at}[${i}]`, out));
    return;
  }
  if (isObject(value)) {
    for (const [k, v] of Object.entries(value)) collectPlaceholders(v, at ? `${at}.${k}` : k, out);
  }
}

export function resolveStrategyAsset(assetPath, strategyId, opts = {}) {
  const root = path.resolve(opts.root || process.cwd());
  if (!isNonEmptyString(assetPath)) return { error: 'asset_path must be a non-empty string' };
  if (path.isAbsolute(assetPath)) {
    return { error: 'asset_path must be workspace-relative, not absolute' };
  }
  if (!isNonEmptyString(strategyId)) return { error: 'strategy_id is required to resolve assets' };
  const allowedAbs = path.resolve(root, 'assets', 'creatives', strategyId);
  const candidate = path.resolve(root, assetPath);
  if (!isWithin(allowedAbs, candidate)) {
    return {
      error: `asset_path must be inside assets/creatives/${strategyId}/ (got ${assetPath})`,
    };
  }
  let resolved;
  try {
    resolved = realpathSync(candidate);
  } catch {
    return { missing: true, candidate, error: `Missing asset file: ${assetPath}` };
  }
  try {
    if (!fs.statSync(resolved).isFile()) {
      return { missing: true, candidate, error: `Asset path is not a file: ${assetPath}` };
    }
    const realAllowed = realpathSync(allowedAbs);
    const realRoot = realpathSync(root);
    const realCreatives = realpathSync(path.resolve(root, 'assets', 'creatives'));
    if (!isWithin(realRoot, realCreatives) || !isWithin(realCreatives, realAllowed) || !isWithin(realAllowed, resolved)) {
      return { error: `asset_path escapes assets/creatives/${strategyId}/ through a linked root or directory: ${assetPath}` };
    }
  } catch {
    return { error: `Could not verify asset path safely: ${assetPath}` };
  }
  return { resolved, candidate: resolved };
}

function hasAllRequiredUtms(urlString, required) {
  try {
    const u = new URL(urlString);
    return required.every((name) => (u.searchParams.get(`utm_${name}`) || '').trim().length > 0);
  } catch {
    return false;
  }
}

function validateThresholds(list, label, errors, { requireAction = false } = {}) {
  if (!Array.isArray(list) || list.length === 0) {
    errors.push(`${label} must be a non-empty array`);
    return;
  }
  list.forEach((t, i) => {
    const p = `${label}[${i}]`;
    if (!isObject(t)) {
      errors.push(`${p} must be an object`);
      return;
    }
    if (!isNonEmptyString(t.metric)) errors.push(`${p}.metric must be a non-empty string`);
    if (requireAction) {
      if (!isNonEmptyString(t.action)) errors.push(`${p}.action must be a non-empty string`);
    } else if (t.action !== undefined && !isNonEmptyString(t.action)) {
      errors.push(`${p}.action must be a non-empty string when present`);
    }
  });
}

export function validateStrategyMarkdown(text, opts = {}) {
  const errors = [];
  const warnings = [];
  const strictAssets = Boolean(opts.strictAssets);
  const root = path.resolve(opts.root || process.cwd());

  const extracted = extractHandoffYaml(text);
  if (extracted.error) {
    return { ok: false, errors: [extracted.error], warnings, data: null };
  }

  let data;
  try {
    data = parse(extracted.yaml);
  } catch (err) {
    return { ok: false, errors: [`Malformed YAML: ${err.message}`], warnings, data: null };
  }
  if (!isObject(data)) {
    return { ok: false, errors: ['Strategy YAML must be a mapping/object'], warnings, data: null };
  }
  if (containsSecret(text)) errors.push('Strategy document contains credential-like secret material (redacted)');
  checkUnknownKeys(data, STRATEGY_KEYS, 'strategy', errors);

  collectPlaceholders(data, '', errors);

  if (!isNonEmptyString(data.strategy_id) || !/^[a-z0-9][a-z0-9-]*$/.test(data.strategy_id)) {
    errors.push('strategy_id must be a lowercase slug (letters, digits, hyphens)');
  }
  if (typeof data.currency !== 'string' || !/^[A-Z]{3}$/.test(data.currency)) {
    errors.push('currency must be a 3-letter uppercase code');
  }

  if (!Array.isArray(data.campaigns) || data.campaigns.length === 0) {
    errors.push('campaigns must be a non-empty array');
  }

  const campaignNames = new Set();
  const adSetNames = new Set();
  const creativeNames = new Set();
  const copyPoolCreatives = [];
  const assetChecks = [];
  const creativeUrls = [];
  const trackingCid = isObject(data.tracking) && isIdValue(data.tracking.custom_conversion_id)
    ? String(data.tracking.custom_conversion_id).trim()
    : null;

  if (Array.isArray(data.campaigns)) {
    data.campaigns.forEach((campaign, ci) => {
      const cPath = `campaigns[${ci}]`;
      if (!isObject(campaign)) {
        errors.push(`${cPath} must be an object`);
        return;
      }
      checkUnknownKeys(campaign, CAMPAIGN_KEYS, cPath, errors);
      if (!isNonEmptyString(campaign.name)) {
        errors.push(`${cPath}.name must be a non-empty string`);
      } else if (campaignNames.has(campaign.name)) {
        errors.push(`Duplicate campaign name: ${campaign.name}`);
      } else {
        campaignNames.add(campaign.name);
      }
      if (!isNonEmptyString(campaign.objective) || !campaign.objective.startsWith('OUTCOME_')) {
        errors.push(`${cPath}.objective must be a string starting with OUTCOME_`);
      }
      if (!isPositiveInt(campaign.daily_budget_minor)) {
        errors.push(`${cPath}.daily_budget_minor must be a positive integer <= ${MAX_SAFE_BUDGET_MINOR}`);
      }
      if (!isPositiveInt(campaign.duration_days)) {
        errors.push(`${cPath}.duration_days must be a positive integer`);
      }
      if (!isNonEmptyString(campaign.optimization_goal)) {
        errors.push(`${cPath}.optimization_goal must be a non-empty string`);
      }

      if (isObject(campaign.promoted_object)) {
        checkUnknownKeys(campaign.promoted_object, PROMOTED_KEYS, `${cPath}.promoted_object`, errors);
      }
      const promotedCid = isObject(campaign.promoted_object) && campaign.promoted_object.custom_conversion_id !== undefined
        ? String(campaign.promoted_object.custom_conversion_id).trim()
        : null;
      if (promotedCid !== null) {
        if (!/^[1-9]\d*$/.test(promotedCid)) {
          errors.push(`${cPath}.promoted_object.custom_conversion_id must be a positive numeric ID`);
        } else if (!trackingCid) {
          errors.push(`${cPath}.promoted_object.custom_conversion_id requires tracking.custom_conversion_id to be set and matching`);
        } else if (promotedCid !== trackingCid) {
          errors.push(`${cPath}.promoted_object.custom_conversion_id does not match tracking.custom_conversion_id`);
        }
      } else if (trackingCid && campaign.optimization_goal === 'OFFSITE_CONVERSIONS') {
        errors.push(`${cPath}.promoted_object.custom_conversion_id is required for custom-conversion optimization`);
      }

      if (!Array.isArray(campaign.ad_sets) || campaign.ad_sets.length === 0) {
        errors.push(`${cPath}.ad_sets must be a non-empty array`);
        return;
      }
      campaign.ad_sets.forEach((adSet, ai) => {
        const aPath = `${cPath}.ad_sets[${ai}]`;
        if (!isObject(adSet)) {
          errors.push(`${aPath} must be an object`);
          return;
        }
        checkUnknownKeys(adSet, AD_SET_KEYS, aPath, errors);
        if (!isNonEmptyString(adSet.name)) {
          errors.push(`${aPath}.name must be a non-empty string`);
        } else if (adSetNames.has(adSet.name)) {
          errors.push(`Duplicate ad set name: ${adSet.name}`);
        } else {
          adSetNames.add(adSet.name);
        }
        if (!isObject(adSet.targeting)) {
          errors.push(`${aPath}.targeting must be an object`);
        }
        if (!Array.isArray(adSet.creatives) || adSet.creatives.length === 0) {
          errors.push(`${aPath}.creatives must be a non-empty array`);
          return;
        }
        adSet.creatives.forEach((creative, cri) => {
          const crPath = `${aPath}.creatives[${cri}]`;
          if (!isObject(creative)) {
            errors.push(`${crPath} must be an object`);
            return;
          }
          checkUnknownKeys(creative, CREATIVE_KEYS, crPath, errors);
          if (!isNonEmptyString(creative.name)) {
            errors.push(`${crPath}.name must be a non-empty string`);
          } else if (creativeNames.has(creative.name)) {
            errors.push(`Duplicate creative name: ${creative.name}`);
          } else {
            creativeNames.add(creative.name);
          }
          if (!isNonEmptyString(creative.format)) errors.push(`${crPath}.format must be a non-empty string`);
          if (!isNonEmptyString(creative.asset_path)) {
            errors.push(`${crPath}.asset_path must be a non-empty string`);
          } else {
            assetChecks.push({ at: crPath, assetPath: creative.asset_path });
          }
          if (!isNonEmptyString(creative.primary_text)) {
            errors.push(`${crPath}.primary_text must be a non-empty string`);
          }
          if (!isNonEmptyString(creative.headline)) {
            errors.push(`${crPath}.headline must be a non-empty string`);
          }
          if (!isNonEmptyString(creative.cta)) errors.push(`${crPath}.cta must be a non-empty string`);
          for (const field of ['primary_text', 'headline', 'description']) {
            if (typeof creative[field] === 'string' && creative[field].includes('\u2014')) {
              errors.push(`${crPath}.${field} must not contain an em dash (U+2014)`);
            }
          }
          if (creative.copy_pool !== undefined) {
            const cpPath = `${crPath}.copy_pool`;
            const cp = creative.copy_pool;
            if (!isObject(cp)) {
              errors.push(`${cpPath} must be an object`);
            } else {
              copyPoolCreatives.push({ at: crPath, copyPool: cp });
              checkUnknownKeys(cp, COPY_POOL_KEYS, cpPath, errors);
              for (const [key, expected] of Object.entries(COPY_POOL_COUNTS)) {
                const arr = cp[key];
                if (!Array.isArray(arr)) {
                  errors.push(`${cpPath}.${key} must be an array`);
                  continue;
                }
                if (arr.length !== expected) {
                  errors.push(`${cpPath}.${key} must contain exactly ${expected} variants (got ${arr.length})`);
                }
                arr.forEach((item, i) => {
                  if (!isNonEmptyString(item)) {
                    errors.push(`${cpPath}.${key}[${i}] must be a non-empty string`);
                  } else if (item.includes('\u2014')) {
                    errors.push(`${cpPath}.${key}[${i}] must not contain an em dash (U+2014)`);
                  }
                });
              }
              const first = (key) => (Array.isArray(cp[key]) && isNonEmptyString(cp[key][0]) ? cp[key][0] : null);
              if (first('bodies') !== null && creative.primary_text !== first('bodies')) {
                errors.push(`${cpPath}.bodies[0] must match creative.primary_text`);
              }
              if (first('titles') !== null && creative.headline !== first('titles')) {
                errors.push(`${cpPath}.titles[0] must match creative.headline`);
              }
              if (first('descriptions') !== null && creative.description !== first('descriptions')) {
                errors.push(`${cpPath}.descriptions[0] must match creative.description`);
              }
            }
          }
          if (!isHttpUrl(creative.link_url)) {
            errors.push(`${crPath}.link_url must be a valid http(s) URL`);
          } else {
            creativeUrls.push({ at: crPath, url: creative.link_url });
          }
        });
      });
    });
  }

  if (copyPoolCreatives.length > 0) {
    if (typeof opts.copyHandoffText !== 'string' || !opts.copyHandoffText.trim()) {
      errors.push('creative copy_pool requires an approved copy-handoff.md artifact in the strategy directory');
    } else {
      const parsed = parseCopyHandoffMarkdown(opts.copyHandoffText);
      if (!parsed.ok) {
        for (const e of parsed.errors) errors.push(`copy-handoff.md: ${e}`);
      } else {
        for (const { at, copyPool } of copyPoolCreatives) {
          for (const key of ['bodies', 'titles', 'descriptions']) {
            if (JSON.stringify(copyPool[key]) !== JSON.stringify(parsed.data[key])) {
              errors.push(`${at}.copy_pool.${key} does not match the approved copy-handoff.md block`);
            }
          }
        }
      }
    }
  } else if (typeof opts.copyHandoffText === 'string' && opts.copyHandoffText.trim()) {
    errors.push('copy-handoff.md exists but no strategy creative carries a matching copy_pool');
  }

  validateThresholds(data.kill_thresholds, 'kill_thresholds', errors);
  if (Array.isArray(data.kill_thresholds)) {
    data.kill_thresholds.forEach((t, i) => {
      if (!isObject(t)) return;
      if (!isPositiveNumber(t.ceiling_major)) errors.push(`kill_thresholds[${i}].ceiling_major must be a positive number`);
      if (!isPositiveNumber(t.after_spend_major)) errors.push(`kill_thresholds[${i}].after_spend_major must be a positive number`);
    });
  }
  validateThresholds(data.scale_thresholds, 'scale_thresholds', errors, { requireAction: true });
  if (Array.isArray(data.scale_thresholds)) {
    data.scale_thresholds.forEach((t, i) => {
      if (!isObject(t)) return;
      if (!isPositiveNumber(t.floor)) errors.push(`scale_thresholds[${i}].floor must be a positive number`);
      if (!isPositiveNumber(t.after_spend_major)) errors.push(`scale_thresholds[${i}].after_spend_major must be a positive number`);
    });
  }

  let requiredUtms = [...REQUIRED_UTMS];
  if (!isObject(data.tracking)) {
    errors.push('tracking must be an object');
  } else {
    checkUnknownKeys(data.tracking, TRACKING_KEYS, 'tracking', errors);
    if (!isIdValue(data.tracking.pixel_id)) {
      errors.push('tracking.pixel_id must be a positive numeric Meta Pixel ID');
    }
    if (data.tracking.custom_conversion_id !== undefined && data.tracking.custom_conversion_id !== null && data.tracking.custom_conversion_id !== '') {
      if (!isIdValue(data.tracking.custom_conversion_id)) {
        errors.push('tracking.custom_conversion_id must be a positive numeric ID when present');
      }
    }
    if (!isNonEmptyString(data.tracking.attribution_window)) {
      errors.push('tracking.attribution_window must be a non-empty string');
    }
    if (!Array.isArray(data.tracking.required_utms) || data.tracking.required_utms.length === 0) {
      errors.push('tracking.required_utms must be a non-empty array');
    } else {
      const normalized = data.tracking.required_utms.map((v) => (typeof v === 'string' ? v.trim().toLowerCase() : ''));
      if (normalized.some((v) => !v)) errors.push('tracking.required_utms entries must be non-empty strings');
      for (const needed of REQUIRED_UTMS) {
        if (!normalized.includes(needed)) errors.push(`tracking.required_utms must include "${needed}"`);
      }
      requiredUtms = [...new Set(normalized.filter(Boolean))];
    }
  }

  for (const { at, url } of creativeUrls) {
    if (!hasAllRequiredUtms(url, requiredUtms)) {
      errors.push(`${at}.link_url is missing required UTM parameters: ${requiredUtms.map((u) => `utm_${u}`).join(', ')}`);
    }
  }

  for (const { at, assetPath } of assetChecks) {
    const resolved = resolveStrategyAsset(assetPath, data.strategy_id, { root });
    if (resolved.error) {
      if (resolved.missing && !strictAssets) warnings.push(`Missing asset file for ${at}: ${assetPath}`);
      else errors.push(`${at}: ${resolved.error}`);
    }
  }

  return { ok: errors.length === 0, errors, warnings, data };
}

function main(argv) {
  const args = [...argv];
  let file = null;
  let strictAssets = false;
  let json = false;
  let root = process.cwd();
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === '--strict-assets') strictAssets = true;
    else if (a === '--json') json = true;
    else if (a === '--root') root = args[++i] ?? root;
    else if (a === '--help' || a === '-h') {
      console.log('Usage: node scripts/validate-strategy.mjs <strategy.md> [--strict-assets] [--json] [--root <dir>]');
      return 0;
    } else if (!a.startsWith('-') && !file) file = a;
    else {
      console.error(`Unknown argument: ${a}`);
      return 2;
    }
  }
  if (!file) {
    console.error('Usage: node scripts/validate-strategy.mjs <strategy.md> [--strict-assets] [--json] [--root <dir>]');
    return 2;
  }
  const abs = path.resolve(file);
  if (!fs.existsSync(abs)) {
    console.error(`File not found: ${file}`);
    return 1;
  }
  const text = fs.readFileSync(abs, 'utf8');
  const copyHandoffPath = path.join(path.dirname(abs), 'copy-handoff.md');
  const copyHandoffText = fs.existsSync(copyHandoffPath)
    ? fs.readFileSync(copyHandoffPath, 'utf8')
    : null;
  const result = validateStrategyMarkdown(text, { root, strictAssets, copyHandoffText });
  if (json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    for (const w of result.warnings) console.warn(`WARN: ${w}`);
    for (const e of result.errors) console.error(`ERROR: ${e}`);
    if (result.ok) {
      console.log(`OK: ${file} (${result.warnings.length} warning${result.warnings.length === 1 ? '' : 's'})`);
    } else {
      console.error(`FAILED: ${file} (${result.errors.length} error${result.errors.length === 1 ? '' : 's'})`);
    }
  }
  return result.ok ? 0 : 1;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) process.exit(main(process.argv.slice(2)));
