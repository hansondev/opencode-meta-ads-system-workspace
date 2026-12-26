#!/usr/bin/env node
// Deterministic structural and safety checks for meta-performance-loop reports.
// It checks headings, required metadata labels, unexecuted-action wording, and
// secret/placeholder leakage. It cannot verify that numbers came from Meta.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const REQUIRED_SECTIONS = [
  'Report Metadata',
  'Auth and Source Reconciliation',
  'Totals',
  'Top Creatives',
  'Bottom Creatives',
  'Notable',
  'Data Quality and Caveats',
  'Recommendations (Unexecuted Proposals)',
  'Approval-Needed Next Actions',
  'Appendix — Queries and Evidence',
];

export const REQUIRED_METADATA_LABELS = [
  'Ad account',
  'Backend',
  'Window',
  'Time zone',
  'Currency',
  'Attribution window',
  'Configured conversion',
  'Goal source',
  'Collection timestamp (UTC)',
  'Report path',
];

const PLACEHOLDER_PATTERNS = [
  { label: 'template braces', pattern: /\{\{|\}\}/ },
  { label: 'TODO', pattern: /\bTODO\b/ },
  { label: 'TBD', pattern: /\bTBD\b/ },
  { label: 'PLACEHOLDER', pattern: /\bPLACEHOLDER\b/i },
  { label: 'TO_RESOLVE_AT_LAUNCH', pattern: /\bTO_RESOLVE_AT_LAUNCH\b/ },
  { label: 'YOUR_* token', pattern: /\bYOUR_[A-Z0-9_]+\b/ },
];

const SECRET_PATTERNS = [
  { label: 'access_token query value', pattern: /access_token\s*=/i },
  { label: 'Authorization Bearer value', pattern: /authorization\s*:\s*bearer\s+\S{8,}/i },
  { label: 'Meta access-token literal', pattern: /\bEAA[A-Za-z0-9]{12,}\b/ },
  { label: 'Meta env token/secret assignment', pattern: /\bMETA_(?:ADS_ACCESS_TOKEN|APP_SECRET|APP_ACCESS_TOKEN)\s*=/ },
  { label: 'credential literal', pattern: /\b(?:client_secret|appsecret_proof)\s*[:=]\s*["']?[A-Za-z0-9._-]{6,}/i },
];

function normalizeHeading(text) {
  return text.replace(/[—–-]/g, '-').replace(/\s+/g, ' ').trim().toLowerCase();
}

function parseSections(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const sections = new Map();
  let current = null;
  for (const line of lines) {
    if (/^##\s+/.test(line)) {
      const rawHeading = line.replace(/^##\s+/, '').trim();
      const key = normalizeHeading(rawHeading);
      current = { rawHeading, body: [] };
      sections.set(key, current);
    } else if (current) {
      current.body.push(line);
    }
  }
  for (const section of sections.values()) {
    section.body = section.body.join('\n').trim();
  }
  return sections;
}

function countNumberedItems(sectionBody) {
  // Count only top-level numbered list items (lines like "1. "), not headings or table rows.
  return sectionBody.split(/\r?\n/).filter((line) => /^\d+\.\s+\S/.test(line.trim())).length;
}

export function validatePerformanceReportText(text) {
  const errors = [];
  const warnings = [];
  if (typeof text !== 'string' || text.trim().length === 0) {
    return { ok: false, errors: ['Report file is empty'], warnings, data: { sections: [], recommendations: 0 } };
  }

  const sections = parseSections(text);
  const required = REQUIRED_SECTIONS.map((name) => ({ name, key: normalizeHeading(name) }));
  for (const { name, key } of required) {
    const section = sections.get(key);
    if (!section) {
      errors.push(`Missing required section: "## ${name}"`);
    } else if (!section.body) {
      errors.push(`Section "## ${name}" is empty`);
    }
  }

  const metadata = sections.get(normalizeHeading('Report Metadata'));
  const metadataRowValue = (label) => {
    if (!metadata) return undefined;
    const labelPattern = label === 'Time zone'
      ? 'Time\\s?zone'
      : label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const row = new RegExp(`\\|\\s*${labelPattern}\\s*\\|\\s*([^|\\n]*?)\\s*\\|`, 'i').exec(metadata.body);
    return row ? row[1].trim() : undefined;
  };
  if (metadata) {
    for (const label of REQUIRED_METADATA_LABELS) {
      const rawValue = metadataRowValue(label);
      if (rawValue === undefined) {
        errors.push(`Report Metadata is missing required row: "${label}"`);
        continue;
      }
      const value = rawValue.replace(/^`+|`+$/g, '').trim();
      if (!value) {
        errors.push(`Report Metadata row "${label}" has an empty value`);
      }
    }
    const reportPath = metadataRowValue('Report path');
    if (reportPath !== undefined) {
      const cleanPath = reportPath.replace(/^`+|`+$/g, '').trim();
      if (cleanPath && !/^reports\/meta-performance\/[^\s|]+\.md$/i.test(cleanPath)) {
        errors.push('Report path must be under reports/meta-performance/<YYYY-MM-DD>-<scope-slug>.md');
      }
    }
  }

  const totals = sections.get(normalizeHeading('Totals'));
  if (totals) {
    if (!/verdict\s+vs\s+goals/i.test(totals.body)) {
      errors.push('Totals section is missing "Verdict vs goals"');
    }
    if (!/\bspend\b/i.test(totals.body)) {
      errors.push('Totals section is missing "Spend"');
    }
  }

  const auth = sections.get(normalizeHeading('Auth and Source Reconciliation'));
  if (auth && !/connection\s+check/i.test(auth.body)) {
    errors.push('Auth and Source Reconciliation is missing the connection check');
  }

  const recommendations = sections.get(normalizeHeading('Recommendations (Unexecuted Proposals)'));
  let recommendationCount = 0;
  if (recommendations) {
    recommendationCount = countNumberedItems(recommendations.body);
    if (recommendationCount < 2 || recommendationCount > 4) {
      errors.push(`Recommendations must contain 2 to 4 numbered items (found ${recommendationCount})`);
    }
  }

  const approval = sections.get(normalizeHeading('Approval-Needed Next Actions'));
  if (approval && !/no\s+action\s+below\s+has\s+been\s+executed/i.test(approval.body)) {
    errors.push('Approval-Needed Next Actions must state "No action below has been executed"');
  }

  for (const { label, pattern } of PLACEHOLDER_PATTERNS) {
    if (pattern.test(text)) {
      errors.push(`Unresolved placeholder marker (${label}) found in report`);
    }
  }
  for (const { label, pattern } of SECRET_PATTERNS) {
    if (pattern.test(text)) {
      errors.push(`Credential-like content detected (${label}); remove the value and refer to the secret by name only`);
    }
  }

  if (!/\|\s*Status\s*\|/i.test(approval?.body ?? '')) {
    warnings.push('Approval-Needed Next Actions has no Status column; each action should show its unexecuted status');
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    data: {
      sections: [...sections.values()].map((s) => s.rawHeading),
      recommendationCount,
    },
  };
}

function main(argv) {
  const args = [...argv];
  let json = false;
  let file = null;
  for (const arg of args) {
    if (arg === '--help' || arg === '-h') {
      console.log('Usage: node scripts/validate-performance-report.mjs <report.md> [--json]');
      return 0;
    }
    if (arg === '--json') {
      json = true;
    } else if (arg.startsWith('-')) {
      console.error(`Unknown argument: ${arg}`);
      return 2;
    } else if (!file) {
      file = arg;
    } else {
      console.error('Only one report path is accepted');
      return 2;
    }
  }
  if (!file) {
    console.error('Usage: node scripts/validate-performance-report.mjs <report.md> [--json]');
    return 2;
  }
  let text;
  try {
    text = fs.readFileSync(path.resolve(file), 'utf8');
  } catch (error) {
    console.error(`Cannot read report: ${error.message}`);
    return 2;
  }
  const result = validatePerformanceReportText(text);
  if (json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    for (const w of result.warnings) console.warn(`WARN: ${w}`);
    for (const e of result.errors) console.error(`ERROR: ${e}`);
    if (result.ok) {
      console.log(`OK: performance report passes structural/safety checks (${file})`);
    } else {
      console.error(`FAILED: ${result.errors.length} error(s) in ${file}`);
    }
  }
  return result.ok ? 0 : 1;
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) process.exit(main(process.argv.slice(2)));
