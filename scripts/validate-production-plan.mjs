#!/usr/bin/env node
// Deterministic validator for scripting-and-storyboarding production plans (SCENE artifact).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { containsSecret } from './validate-strategy.mjs';

const PLACEHOLDER_TOKENS = /\b(?:UNKNOWN|TODO|TBD|PLACEHOLDER|TO_RESOLVE_AT_LAUNCH)\b|\bYOUR_[A-Z0-9_]+\b/i;
const SLUG_RE = /^[a-z0-9][a-z0-9-]*$/;
const TAG_RE = /\[(?:VO|Dialogue|SFX|Action|Music)\]/i;
const ME_TALKING_RE = /\bme talking\b/i;
const FOOTAGE_LABEL_RE = /vid[^\s`]*shot/i;

const PLAN_KEYS = new Set([
  'plan_id',
  'title',
  'strategy_id',
  'creative_name',
  'format_target',
  'runtime_target_seconds',
  'spoken_word_count',
  'wpm_assumption',
  'pause_allowance_seconds',
  'estimated_runtime_seconds',
  'total_estimated_runtime_seconds',
]);

const REQUIRED_SECTIONS = [
  { key: 'spine', label: 'Spine (S)', re: /\bspine\b/i },
  { key: 'av', label: 'Two-Column AV Script (C)', re: /\btwo-column\s+av\s+script\b/i },
  { key: 'storyboard', label: 'Storyboard (E)', re: /\bstoryboard\b/i },
  { key: 'shotlist', label: 'Shot List & Batch Plan (N)', re: /\bshot\s+list\b/i },
  { key: 'edit', label: 'Edit on Paper (E)', re: /\bedit\s+on\s+paper\b/i },
  { key: 'handoff', label: 'Handoff & Scope', re: /\bhandoff\b/i },
];

const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;
const isFiniteNumber = (v) => typeof v === 'number' && Number.isFinite(v);
const isPositiveNumber = (v) => isFiniteNumber(v) && v > 0;
const isNonNegativeNumber = (v) => isFiniteNumber(v) && v >= 0;
const isPositiveInteger = (v) => typeof v === 'number' && Number.isSafeInteger(v) && v > 0;

function parseFrontmatter(content) {
  if (typeof content !== 'string') return { error: 'Plan must be a string' };
  const cleaned = content.replace(/^\uFEFF/, '');
  const match = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n([\s\S]*))?$/.exec(cleaned);
  if (!match) return { error: 'Missing YAML frontmatter (--- ... ---)' };
  let data;
  try {
    data = parse(match[1]);
  } catch (err) {
    return { error: `Malformed frontmatter YAML: ${err.message}` };
  }
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    return { error: 'Frontmatter must be a YAML mapping' };
  }
  return { data, body: match[2] ?? '' };
}

function splitSections(body) {
  const sections = [];
  let current = null;
  for (const line of body.split(/\r?\n/)) {
    const heading = /^##\s+(.+?)\s*$/.exec(line);
    if (heading) {
      current = { title: heading[1], lines: [] };
      sections.push(current);
    } else if (current) {
      current.lines.push(line);
    }
  }
  return sections.map((s) => ({ title: s.title, content: s.lines.join('\n') }));
}

function splitSubsections(content) {
  const sections = [];
  let current = { title: '', lines: [] };
  for (const line of content.split(/\r?\n/)) {
    const sub = /^###\s+(.+?)\s*$/.exec(line);
    if (sub) {
      sections.push(current);
      current = { title: sub[1], lines: [] };
    } else {
      current.lines.push(line);
    }
  }
  sections.push(current);
  return sections.map((s) => ({ title: s.title, content: s.lines.join('\n') }));
}

function splitRow(line) {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
  return s.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
}

const isSeparatorRow = (cells) =>
  cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c) || /^:?-+:?$/.test(c));

function parseTables(text) {
  const tables = [];
  let buffer = [];
  const flush = () => {
    if (buffer.length >= 2) {
      const rows = buffer.map(splitRow);
      if (isSeparatorRow(rows[1])) {
        tables.push({ header: rows[0], rows: rows.slice(2).filter((r) => r.some((c) => c.length > 0)) });
      }
    }
    buffer = [];
  };
  for (const line of text.split(/\r?\n/)) {
    if (/^\s*\|/.test(line)) buffer.push(line);
    else flush();
  }
  flush();
  return tables;
}

function parseFields(text) {
  const fields = {};
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*-\s+\*\*(.+?)\*\*\s*:?\s*(.*?)\s*$/.exec(line);
    if (m) fields[m[1].trim().replace(/:\s*$/, '').toLowerCase()] = m[2].trim();
  }
  return fields;
}

const isPlaceholderValue = (v) => !isNonEmptyString(v) || /^\[.*\]$/.test(v.trim()) || /\b(?:TODO|TBD|PLACEHOLDER|TO_RESOLVE_AT_LAUNCH)\b/i.test(v);
// AV cells may legitimately be a bare production tag such as [Action]; only bracketed non-tag text is a placeholder.
const isCellPlaceholder = (v) =>
  !isNonEmptyString(v) ||
  (/^\[[^\]]+\]$/.test(v.trim()) && !TAG_RE.test(v)) ||
  /\b(?:TODO|TBD|PLACEHOLDER|TO_RESOLVE_AT_LAUNCH)\b/i.test(v);

function requireField(fields, key, label, errors) {
  const value = fields[key];
  if (!isNonEmptyString(value)) {
    errors.push(`${label}: missing or empty field "${key}"`);
    return null;
  }
  if (isPlaceholderValue(value)) {
    errors.push(`${label}: field "${key}" still contains a placeholder`);
    return null;
  }
  return value;
}

function findIndexCaseInsensitive(header, re) {
  return header.findIndex((cell) => re.test(cell));
}

function validateMeta(data, errors) {
  for (const key of Object.keys(data)) {
    if (!PLAN_KEYS.has(key)) errors.push(`frontmatter.${key} is not an allowed field (fail closed)`);
  }
  const planId = data.plan_id;
  if (!isNonEmptyString(planId) || !SLUG_RE.test(planId)) {
    errors.push('frontmatter.plan_id must be a lowercase kebab-case slug');
  }
  if (isPlaceholderValue(data.title)) errors.push('frontmatter.title is required and must not be a placeholder');
  if (isPlaceholderValue(data.format_target)) {
    errors.push('frontmatter.format_target is required and must not be a placeholder');
  }
  const strategyId = data.strategy_id;
  if (!isNonEmptyString(strategyId)) {
    errors.push('frontmatter.strategy_id is required (strategy id or "none")');
  } else if (strategyId !== 'none' && !SLUG_RE.test(strategyId)) {
    errors.push('frontmatter.strategy_id must be "none" or a lowercase kebab-case strategy id');
  }
  const creativeName = data.creative_name;
  if (isPlaceholderValue(creativeName)) {
    errors.push('frontmatter.creative_name is required and must not be a placeholder');
  } else if (strategyId === 'none' && creativeName !== 'none') {
    errors.push('frontmatter.creative_name must be "none" when strategy_id is "none"');
  }

  if (!isPositiveInteger(data.runtime_target_seconds)) {
    errors.push('frontmatter.runtime_target_seconds must be a positive integer');
  }
  if (!isPositiveInteger(data.spoken_word_count)) {
    errors.push('frontmatter.spoken_word_count must be a positive integer');
  }
  const wpmValid = isFiniteNumber(data.wpm_assumption) && data.wpm_assumption >= 130 && data.wpm_assumption <= 150;
  if (!wpmValid) errors.push('frontmatter.wpm_assumption must be a number between 130 and 150');
  if (!isNonNegativeNumber(data.pause_allowance_seconds)) {
    errors.push('frontmatter.pause_allowance_seconds must be a non-negative number');
  }
  if (!isPositiveNumber(data.estimated_runtime_seconds)) {
    errors.push('frontmatter.estimated_runtime_seconds must be a positive number');
  }
  if (!isPositiveNumber(data.total_estimated_runtime_seconds)) {
    errors.push('frontmatter.total_estimated_runtime_seconds must be a positive number');
  }

  if (isPositiveInteger(data.spoken_word_count) && wpmValid && isPositiveNumber(data.estimated_runtime_seconds)) {
    const expected = (data.spoken_word_count / data.wpm_assumption) * 60;
    if (Math.abs(data.estimated_runtime_seconds - expected) > 0.6) {
      errors.push(
        `frontmatter.estimated_runtime_seconds (${data.estimated_runtime_seconds}) does not match ` +
          `spoken_word_count / wpm_assumption * 60 = ${expected.toFixed(1)}`,
      );
    }
  }
  if (
    isPositiveNumber(data.estimated_runtime_seconds) &&
    isNonNegativeNumber(data.pause_allowance_seconds) &&
    isPositiveNumber(data.total_estimated_runtime_seconds)
  ) {
    const expectedTotal = data.estimated_runtime_seconds + data.pause_allowance_seconds;
    if (Math.abs(data.total_estimated_runtime_seconds - expectedTotal) > 0.2) {
      errors.push(
        `frontmatter.total_estimated_runtime_seconds (${data.total_estimated_runtime_seconds}) must equal ` +
          `estimated_runtime_seconds + pause_allowance_seconds = ${expectedTotal.toFixed(1)}`,
      );
    }
    if (isPositiveInteger(data.runtime_target_seconds) && data.total_estimated_runtime_seconds > data.runtime_target_seconds + 1e-9) {
      errors.push(
        `total estimated runtime (${data.total_estimated_runtime_seconds}s) exceeds runtime target ` +
          `(${data.runtime_target_seconds}s); cut on paper before shooting`,
      );
    }
  }
}

export function validateProductionPlanMarkdown(text, source = 'production-plan.md') {
  const errors = [];
  const warnings = [];
  const nice = (v) => (typeof v === 'number' ? Number(v.toFixed(1)) : null);
  const summary = {
    source,
    plan_id: null,
    strategy_id: null,
    creative_name: null,
    runtime: null,
    av_rows: 0,
    storyboard_rows: 0,
    shots: 0,
    setups: 0,
    batch_rows: 0,
  };

  if (typeof text !== 'string') {
    errors.push('Plan input must be text');
    return { ok: false, errors, warnings, summary };
  }
  if (containsSecret(text)) {
    errors.push('Production plan contains credential-like secret material (redacted)');
  }
  if (PLACEHOLDER_TOKENS.test(text)) {
    errors.push('Production plan contains placeholder tokens (UNKNOWN/TODO/TBD/PLACEHOLDER/YOUR_*)');
  }

  const parsed = parseFrontmatter(text);
  if (parsed.error) {
    errors.push(parsed.error);
    return { ok: false, errors, warnings, summary };
  }
  const { data, body } = parsed;
  validateMeta(data, errors);
  summary.plan_id = isNonEmptyString(data.plan_id) ? data.plan_id : null;
  summary.strategy_id = isNonEmptyString(data.strategy_id) ? data.strategy_id : null;
  summary.creative_name = isNonEmptyString(data.creative_name) ? data.creative_name : null;
  if (isFiniteNumber(data.estimated_runtime_seconds) || isFiniteNumber(data.total_estimated_runtime_seconds)) {
    summary.runtime = {
      target_seconds: isFiniteNumber(data.runtime_target_seconds) ? data.runtime_target_seconds : null,
      spoken_word_count: isFiniteNumber(data.spoken_word_count) ? data.spoken_word_count : null,
      wpm_assumption: isFiniteNumber(data.wpm_assumption) ? data.wpm_assumption : null,
      pause_allowance_seconds: isFiniteNumber(data.pause_allowance_seconds) ? data.pause_allowance_seconds : null,
      estimated_runtime_seconds: nice(data.estimated_runtime_seconds),
      total_estimated_runtime_seconds: nice(data.total_estimated_runtime_seconds),
    };
  }

  const sections = splitSections(body);
  const findSection = (re) => sections.find((s) => re.test(s.title));
  const sectionMap = {};
  for (const def of REQUIRED_SECTIONS) {
    const found = findSection(def.re);
    if (!found) {
      errors.push(`Missing required section: ${def.label}`);
      sectionMap[def.key] = null;
    } else {
      sectionMap[def.key] = found;
    }
  }

  // 1. Spine
  if (sectionMap.spine) {
    const fields = parseFields(sectionMap.spine.content);
    for (const key of ['one job', 'audience', 'format target', 'beat outline']) {
      requireField(fields, key, 'Spine', errors);
    }
  }

  // 2. Two-Column AV Script
  if (sectionMap.av) {
    const tables = parseTables(sectionMap.av.content);
    const avTable = tables.find((t) => findIndexCaseInsensitive(t.header, /audio/i) !== -1 && findIndexCaseInsensitive(t.header, /visual/i) !== -1);
    if (!avTable) {
      errors.push('Two-Column AV Script must contain a table with AUDIO and VISUAL columns');
    } else {
      const audioIdx = findIndexCaseInsensitive(avTable.header, /audio/i);
      const visualIdx = findIndexCaseInsensitive(avTable.header, /visual/i);
      if (avTable.rows.length < 2) errors.push('Two-Column AV Script needs at least 2 rows');
      summary.av_rows = avTable.rows.length;
      let prevMeTalking = false;
      avTable.rows.forEach((row, i) => {
        const rowNo = i + 1;
        const audio = (row[audioIdx] ?? '').trim();
        const visual = (row[visualIdx] ?? '').trim();
        if (!audio) errors.push(`Two-Column AV Script row ${rowNo}: AUDIO cell is empty`);
        if (!visual) errors.push(`Two-Column AV Script row ${rowNo}: VISUAL cell is empty`);
        if ((audio && isCellPlaceholder(audio)) || (visual && isCellPlaceholder(visual))) {
          errors.push(`Two-Column AV Script row ${rowNo}: placeholder text left in AUDIO/VISUAL cell`);
        }
        if (!TAG_RE.test(`${audio} ${visual}`)) {
          errors.push(`Two-Column AV Script row ${rowNo}: missing production tag ([VO]/[Dialogue]/[SFX]/[Action]/[Music])`);
        }
        const meTalking = ME_TALKING_RE.test(visual);
        if (meTalking && prevMeTalking) {
          errors.push(`Two-Column AV Script row ${rowNo}: 'me talking' visual repeats two rows in a row`);
        }
        prevMeTalking = meTalking;
      });
    }
  }

  // 3. Storyboard
  if (sectionMap.storyboard) {
    const fields = parseFields(sectionMap.storyboard.content);
    const fidelity = requireField(fields, 'fidelity', 'Storyboard', errors);
    if (fidelity) {
      if (!/(shot\s*table|stick\s*figures?|rough\s*boxes|previz|skipped)/i.test(fidelity)) {
        errors.push('Storyboard Fidelity must be one of: shot table, stick figures, rough boxes, AI previz briefs, skipped');
      }
      if (/\bskipped\b/i.test(fidelity)) {
        requireField(fields, 'why skipped', 'Storyboard', errors);
      } else {
        const tables = parseTables(sectionMap.storyboard.content);
        const tableRows = tables.reduce((sum, t) => sum + t.rows.length, 0);
        const panelBlocks = (sectionMap.storyboard.content.match(/^\s*(?:[-*]\s+)?(?:\*\*)?Panel\s+\d+/gim) || []).length;
        summary.storyboard_rows = Math.max(tableRows, panelBlocks);
        if (tableRows < 2 && panelBlocks < 2) {
          errors.push('Storyboard needs at least 2 table rows or Panel blocks unless Fidelity is skipped');
        }
      }
    }
  }

  // 4. Numbered shot list + batch plan
  if (sectionMap.shotlist) {
    const tables = parseTables(sectionMap.shotlist.content);
    const shotTable = tables.find(
      (t) => findIndexCaseInsensitive(t.header, /shot/i) !== -1 && findIndexCaseInsensitive(t.header, /setup/i) !== -1,
    );
    const shotSetups = new Set();
    const shotNums = [];
    if (!shotTable) {
      errors.push('Shot List must contain a table with Shot # and Setup columns');
    } else {
      const idx = {
        shot: findIndexCaseInsensitive(shotTable.header, /shot/i),
        beat: findIndexCaseInsensitive(shotTable.header, /beat/i),
        onScreen: findIndexCaseInsensitive(shotTable.header, /on screen/i),
        camera: findIndexCaseInsensitive(shotTable.header, /camera/i),
        setup: findIndexCaseInsensitive(shotTable.header, /setup/i),
        audio: findIndexCaseInsensitive(shotTable.header, /audio/i),
      };
      for (const [name, i] of Object.entries(idx)) {
        if (i === -1) errors.push(`Shot List table is missing required column: ${name}`);
      }
      if (shotTable.rows.length < 2) errors.push('Shot List needs at least 2 shots');
      summary.shots = shotTable.rows.length;
      const seen = new Set();
      shotTable.rows.forEach((row, i) => {
        const rowNo = i + 1;
        const shotRaw = (row[idx.shot] ?? '').trim();
        const n = /^\d+$/.test(shotRaw) ? Number(shotRaw) : NaN;
        if (!Number.isSafeInteger(n) || n <= 0) {
          errors.push(`Shot List row ${rowNo}: Shot # must be a positive integer`);
        } else if (seen.has(n)) {
          errors.push(`Shot List row ${rowNo}: duplicate shot # ${n}`);
        } else {
          seen.add(n);
          shotNums.push(n);
        }
        const setup = (row[idx.setup] ?? '').trim();
        if (!isNonEmptyString(setup) || isPlaceholderValue(setup)) {
          errors.push(`Shot List row ${rowNo}: Setup is empty or a placeholder`);
        } else {
          shotSetups.add(setup.toLowerCase());
        }
        for (const key of ['beat', 'onScreen', 'camera', 'audio']) {
          if (idx[key] === -1) continue;
          const cell = (row[idx[key]] ?? '').trim();
          if (!isNonEmptyString(cell) || isPlaceholderValue(cell)) {
            errors.push(`Shot List row ${rowNo}: ${key} cell is empty or a placeholder`);
          }
        }
      });
      if (shotNums.length) {
        const sorted = [...shotNums].sort((a, b) => a - b);
        const sequential = sorted.every((n, i) => n === i + 1);
        if (!sequential) errors.push(`Shot List shot numbers must be sequential 1..N; found ${sorted.join(', ')}`);
      }
      summary.setups = shotSetups.size;
    }

    const subsections = splitSubsections(sectionMap.shotlist.content);
    const batch = subsections.find((s) => /batch/i.test(s.title));
    if (!batch || !batch.title) {
      errors.push('Shot List is missing the "### Batch-shoot regroup (by setup)" subsection');
    } else {
      const batchTables = parseTables(batch.content);
      const shotListHeaderMatch = (cell) =>
        /shot\s*(?:#|nums?|numbers?)/i.test(cell) || (/shot/i.test(cell) && !/order/i.test(cell));
      const batchTable = batchTables.find(
        (t) =>
          findIndexCaseInsensitive(t.header, /setup/i) !== -1 &&
          t.header.some((cell) => shotListHeaderMatch(cell)),
      );
      if (!batchTable) {
        errors.push('Batch-shoot regroup must contain a table with Setup and Shot #s columns');
      } else {
        const setupIdx = findIndexCaseInsensitive(batchTable.header, /setup/i);
        const shotsIdx = batchTable.header.findIndex((cell) => shotListHeaderMatch(cell));
        if (batchTable.rows.length < 1) errors.push('Batch-shoot regroup needs at least 1 setup row');
        summary.batch_rows = batchTable.rows.length;
        const batchSetups = new Set();
        const batchShotNums = new Set();
        batchTable.rows.forEach((row, i) => {
          const rowNo = i + 1;
          const setup = (row[setupIdx] ?? '').trim();
          if (!isNonEmptyString(setup) || isPlaceholderValue(setup)) {
            errors.push(`Batch-shoot regroup row ${rowNo}: Setup is empty or a placeholder`);
          } else {
            batchSetups.add(setup.toLowerCase());
          }
          const cell = (row[shotsIdx] ?? '').trim();
          const nums = (cell.match(/\b\d+\b/g) || []).map(Number);
          if (!nums.length) errors.push(`Batch-shoot regroup row ${rowNo}: Shot #s must list shot numbers`);
          for (const n of nums) batchShotNums.add(n);
        });
        if (shotTable) {
          for (const setup of shotSetups) {
            if (!batchSetups.has(setup)) errors.push(`Batch plan is missing setup from shot list: "${setup}"`);
          }
          for (const setup of batchSetups) {
            if (!shotSetups.has(setup)) errors.push(`Batch plan references a setup not in the shot list: "${setup}"`);
          }
          for (const n of shotNums) {
            if (!batchShotNums.has(n)) errors.push(`Batch plan is missing shot #${n}`);
          }
          for (const n of batchShotNums) {
            if (!shotNums.includes(n)) errors.push(`Batch plan references unknown shot #${n}`);
          }
        }
      }
    }
    if (!FOOTAGE_LABEL_RE.test(body)) {
      errors.push('Missing footage labeling convention (vid<#>-shot<#>, for example vid1-shot1)');
    }
  }

  // 5. Edit on Paper
  if (sectionMap.edit) {
    const items = [];
    for (const line of sectionMap.edit.content.split(/\r?\n/)) {
      const m = /^\s*-\s+\[([ xX])\]\s+(.*?)\s*$/.exec(line);
      if (m) items.push({ checked: m[1].toLowerCase() === 'x', text: m[2] });
    }
    const required = [
      { key: 'table read', label: 'Table read / stopwatch pass' },
      { key: 'logic pass', label: 'Logic pass' },
      { key: 'feasibility pass', label: 'Feasibility pass' },
      { key: 'honesty pass', label: 'Honesty pass' },
      { key: 'cut on paper', label: 'Cut on paper' },
    ];
    for (const def of required) {
      const matches = items.filter((it) => it.text.toLowerCase().includes(def.key));
      if (!matches.length) {
        errors.push(`Edit on Paper is missing checklist item: ${def.label}`);
        continue;
      }
      const item = matches[0];
      if (!item.checked) errors.push(`Edit on Paper checklist item is not checked: ${def.label}`);
      const detail = /^[^:]+:\s*(.+)$/.exec(item.text);
      if (!detail || !isNonEmptyString(detail[1]) || isPlaceholderValue(detail[1])) {
        errors.push(`Edit on Paper item "${def.label}" needs real details after ":"`);
      }
      if (def.key === 'honesty pass') {
        const lower = item.text.toLowerCase();
        if (!lower.includes('staged') || !lower.includes('lift') || !lower.includes('feasib')) {
          errors.push('Honesty pass must state no staged-as-candid, no lifted scripts, and honest feasibility');
        }
      }
    }
  }

  // 6. Handoff & Scope
  if (sectionMap.handoff) {
    const fields = parseFields(sectionMap.handoff.content);
    for (const key of ['agent writes', 'human owns', 'publishes via', 'next handoff']) {
      requireField(fields, key, 'Handoff & Scope', errors);
    }
  }

  return { ok: errors.length === 0, errors, warnings, summary };
}

function usage() {
  return 'Usage: node scripts/validate-production-plan.mjs <production-plan.md> [--json]';
}

function main(argv) {
  let input = null;
  let json = false;
  for (const arg of argv) {
    if (arg === '--help' || arg === '-h') {
      console.log(usage());
      return 0;
    }
    if (arg === '--json') {
      json = true;
    } else if (arg.startsWith('-')) {
      console.error(`Unknown argument: ${arg}`);
      console.error(usage());
      return 2;
    } else if (input === null) {
      input = arg;
    } else {
      console.error('Only one production plan path may be provided');
      console.error(usage());
      return 2;
    }
  }
  if (input === null) {
    console.error(usage());
    return 2;
  }
  let text;
  try {
    text = fs.readFileSync(input, 'utf8');
  } catch (error) {
    console.error(`Input error: ${error.message}`);
    return 2;
  }
  const result = validateProductionPlanMarkdown(text, input);
  if (json) {
    console.log(JSON.stringify({ ...result, exit_code: result.ok ? 0 : 1 }, null, 2));
  } else {
    console.log(`Production plan: ${input}`);
    for (const e of result.errors) console.error(`ERROR: ${e}`);
    for (const w of result.warnings) console.warn(`WARN: ${w}`);
    const s = result.summary;
    console.log(
      `Summary: plan=${s.plan_id ?? 'INVALID'} strategy=${s.strategy_id ?? 'INVALID'} ` +
        `runtime=${s.runtime ? `${s.runtime.total_estimated_runtime_seconds}s/${s.runtime.target_seconds}s` : 'INVALID'} ` +
        `av_rows=${s.av_rows} shots=${s.shots} setups=${s.setups} batch_rows=${s.batch_rows}`,
    );
    if (result.ok) console.log('OK: production plan is structurally valid');
    else console.log(`FAILED: ${result.errors.length} error(s)`);
  }
  return result.ok ? 0 : 1;
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) process.exit(main(process.argv.slice(2)));
