#!/usr/bin/env node
// Lint ad copy and validate Meta copy-payload copy.json files.
// Deterministic style and contract checker, not an AI detector.
// Port of human-ad-copy/scripts/validate_copy.py (Hermes Ad Agent, MIT).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DISCLAIMER =
  'Heuristic copy lint only. Findings are style or contract cues, not evidence of AI authorship.';
export const EXPECTED_COUNTS = { body: 5, title: 5, description: 3 };
const FIELD_TO_JSON_KEY = {
  body: 'bodies',
  title: 'titles',
  description: 'descriptions',
};

const AI_VOCABULARY = new RegExp(
  '\\b(?:' +
    'delv(?:e|es|ed|ing)|deep[- ]dive|crucial|pivotal|vital|' +
    'seamless(?:ly)?|effortless(?:ly)?|frictionless|' +
    'unlock(?:s|ed|ing)?|unleash(?:es|ed|ing)?|elevat(?:e|es|ed|ing)|' +
    'empower(?:s|ed|ing)?|supercharg(?:e|es|ed|ing)|' +
    'game[- ]chang(?:er|ing)|revolutionary|groundbreaking|transformative|' +
    'cutting[- ]edge|next[- ]level|future[- ]proof|' +
    'leverag(?:e|es|ed|ing)|utiliz(?:e|es|ed|ing)|harness(?:es|ed|ing)?|' +
    'landscape|realm|ecosystem|tapestry|testament|journey|' +
    'robust|comprehensive|holistic|meticulous(?:ly)?|intricate|intricacies|' +
    'foster(?:s|ed|ing)?|garner(?:s|ed|ing)?|bolster(?:s|ed|ing)?|' +
    'streamlin(?:e|es|ed|ing)|showcas(?:e|es|ed|ing)|boasts?' +
    ')\\b',
  'gi',
);

const REVIEW_RULES = [
  {
    code: 'AI_PHRASE',
    pattern: new RegExp(
      '\\b(?:' +
        "in today['’]s(?: fast[- ]paced)?(?: world| market| environment)?|" +
        'in (?:an? )?ever[- ]evolving landscape|' +
        'look no further|we[\'’]ve got you covered|' +
        'say goodbye to|say hello to|the possibilities are endless|' +
        'take (?:your|the) [^.!?\\n]{1,50} to the next level|' +
        'unlock your (?:full )?potential|designed to empower|' +
        "whether you['’]re [^.!?\\n]{1,50} or [^.!?\\n]{1,50}|" +
        'imagine a world where|ready to (?:transform|revolutionize|unlock)|' +
        "actionable insights?|valuable insights?|here['’]s the truth" +
        ')\\b',
      'gi',
    ),
    message: 'Canned marketing phrase. Replace the shape with a concrete fact or action.',
  },
  {
    code: 'NEGATIVE_PARALLELISM',
    pattern: new RegExp(
      '(?:' +
        '\\bnot just\\b|' +
        '\\bnot only\\b[^.!?\\n]{0,100}\\bbut also\\b|' +
        "\\b(?:it|this|that)['’]?s not about\\b[^.!?\\n]{0,100}" +
        "\\b(?:it|this|that)['’]s about\\b|" +
        "\\bmore than just\\b|\\b(?:isn['’]?t|is not) another\\b|" +
        '\\bno\\b[^.!?\\n]{1,60}[.!?]\\s*\\bno\\b[^.!?\\n]{1,60}' +
        '[.!?]\\s*\\bjust\\b' +
        ')',
      'gi',
    ),
    message: 'Negative parallelism cue. State the supported positive claim directly.',
  },
  {
    code: 'RHETORICAL_PIVOT',
    pattern: /\b(?:the result|the best part|the catch|the kicker|the difference|the problem)\?/gi,
    message: 'Stock rhetorical pivot. Consider stating the answer directly.',
  },
  {
    code: 'PARTICIPLE_TAIL',
    pattern: new RegExp(
      ',\\s+(?:ensuring|enabling|allowing you|helping you|giving you|' +
        'letting you|highlighting|showcasing|underscoring|reflecting|' +
        'emphasizing|fostering|empowering)\\b',
      'gi',
    ),
    message: 'Glued-on benefit clause. Give the benefit its own receipt or remove it.',
  },
  {
    code: 'COPULA_AVOIDANCE',
    pattern:
      /\b(?:serves as|stands as|acts as an?|marks an?|represents an?|offers a comprehensive|features a robust)\b/gi,
    message: "Inflated construction. Check whether plain 'is' or 'has' is clearer.",
  },
  {
    code: 'VAGUE_CLAIM_CUE',
    pattern: new RegExp(
      '\\b(?:' +
        '(?:experts?|industry leaders?|professionals?|customers?) ' +
        '(?:say|agree|recommend|love)|' +
        '(?:studies|research|data|industry reports?) ' +
        '(?:shows?|proves?|suggests?|confirms?)|' +
        'trusted by (?:thousands|millions|professionals|teams|brands|businesses)|' +
        '(?:clinically proven|science[- ]backed|proven results?|' +
        'guaranteed (?:results?|success))|' +
        '(?:the (?:best|leading|only)|number one|#\\s*1)|' +
        '(?:up to\\s+\\d+(?:\\.\\d+)?\\s*%?)|' +
        '(?:\\d+(?:\\.\\d+)?\\s*[xX]\\b)|' +
        '(?:widely regarded|recognized everywhere)' +
        ')',
      'gi',
    ),
    message:
      'Claim cue needs a source, scope, and qualification. The scanner cannot determine whether the claim is supported.',
  },
  {
    code: 'BOLD_LABEL_BULLET',
    pattern: /^\s*[-*•]\s+\*\*[^*\n]+:\*\*/gm,
    message: 'Repeated bold-label bullets can create mechanical list rhythm.',
  },
  {
    code: 'EMOJI_BULLET',
    pattern: /^\s*[\u{1F1E6}-\u{1F1FF}\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gmu,
    message: 'Line-leading emoji may be acting as list scaffolding.',
  },
];

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from', 'get', 'in',
  'into', 'is', 'it', 'of', 'on', 'or', 'our', 'that', 'the', 'their', 'this',
  'to', 'with', 'you', 'your',
]);

const TOKEN_ALIASES = {
  build: 'create', built: 'create', building: 'create', create: 'create',
  created: 'create', creating: 'create', generate: 'create', generated: 'create',
  generating: 'create', quick: 'fast', quicker: 'fast', quickly: 'fast',
  faster: 'fast', fastest: 'fast', purchase: 'buy', purchased: 'buy',
  purchases: 'buy', shop: 'buy',
};

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const codePointLength = (s) => [...s].length;

function contractFinding(code, location, message, opts = {}) {
  return {
    severity: 'HARD',
    code,
    location,
    line: opts.line ?? 1,
    column: opts.column ?? 1,
    message,
    excerpt: opts.excerpt ?? '',
  };
}

function reviewFinding(code, location, message, opts = {}) {
  return {
    severity: 'REVIEW',
    code,
    location,
    line: opts.line ?? 1,
    column: opts.column ?? 1,
    message,
    excerpt: opts.excerpt ?? '',
  };
}

export function lineColumn(text, index) {
  let line = 1;
  let lastBreak = -1;
  for (let i = 0; i < index; i += 1) {
    if (text[i] === '\n') {
      line += 1;
      lastBreak = i;
    }
  }
  const column = index + 1 - (lastBreak + 1);
  return [line, column];
}

function lineExcerpt(text, index, width = 120) {
  const start = text.lastIndexOf('\n', index - 1) + 1;
  let end = text.indexOf('\n', index);
  if (end < 0) end = text.length;
  const value = text.slice(start, end).trim();
  if (value.length <= width) return value;
  const offset = Math.max(0, index - start - Math.floor(width / 2));
  let clipped = value.slice(offset, offset + width);
  if (offset) clipped = '...' + clipped.slice(3);
  if (offset + width < value.length) clipped = clipped.slice(0, -3) + '...';
  return clipped;
}

function* regexMatches(pattern, text) {
  const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
  const re = new RegExp(pattern.source, flags);
  let match;
  while ((match = re.exec(text)) !== null) {
    yield match;
    if (match[0].length === 0) re.lastIndex += 1;
  }
}

function patternFindings(unit) {
  const findings = [];
  const phraseSpans = [];
  for (const match of regexMatches(/\u2014/g, unit.text)) {
    const [line, column] = lineColumn(unit.text, match.index);
    findings.push(
      contractFinding('EM_DASH', unit.location, "Em dash violates this skill's no-em-dash output rule.", {
        line,
        column,
        excerpt: lineExcerpt(unit.text, match.index),
      }),
    );
  }
  for (const rule of REVIEW_RULES) {
    for (const match of regexMatches(rule.pattern, unit.text)) {
      const [line, column] = lineColumn(unit.text, match.index);
      findings.push(
        reviewFinding(rule.code, unit.location, rule.message, {
          line,
          column,
          excerpt: lineExcerpt(unit.text, match.index),
        }),
      );
      if (rule.code === 'AI_PHRASE') phraseSpans.push([match.index, match.index + match[0].length]);
    }
  }
  for (const match of regexMatches(AI_VOCABULARY, unit.text)) {
    if (phraseSpans.some(([start, end]) => start <= match.index && match.index < end)) continue;
    const [line, column] = lineColumn(unit.text, match.index);
    findings.push(
      reviewFinding(
        'AI_VOCAB',
        unit.location,
        `Generic vocabulary cue '${match[0]}'. Replace it with a concrete fact when it is doing no literal work.`,
        { line, column, excerpt: lineExcerpt(unit.text, match.index) },
      ),
    );
  }
  return findings;
}

export function normalizedText(value) {
  return String(value)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function stemToken(token) {
  let tokenValue = token;
  tokenValue = TOKEN_ALIASES[tokenValue] ?? tokenValue;
  if (tokenValue.length > 5 && tokenValue.endsWith('ies')) tokenValue = `${tokenValue.slice(0, -3)}y`;
  else if (tokenValue.length > 5 && tokenValue.endsWith('ing')) tokenValue = tokenValue.slice(0, -3);
  else if (tokenValue.length > 4 && tokenValue.endsWith('ed')) tokenValue = tokenValue.slice(0, -2);
  else if (tokenValue.length > 4 && tokenValue.endsWith('s')) tokenValue = tokenValue.slice(0, -1);
  return TOKEN_ALIASES[tokenValue] ?? tokenValue;
}

function contentTokens(value) {
  return new Set(
    normalizedText(value)
      .split(' ')
      .filter((token) => token && token.length > 1 && !STOPWORDS.has(token))
      .map(stemToken),
  );
}

// Port of difflib.SequenceMatcher.ratio() with autojunk=False (recursive
// longest matching blocks), so REVIEW near-duplicate findings stay aligned
// with the upstream Python validator.
export function sequenceRatio(left, right) {
  const a = String(left);
  const b = String(right);
  const total = a.length + b.length;
  if (total === 0) return 1;
  if (!a.length || !b.length) return 0;
  const b2j = new Map();
  for (let j = 0; j < b.length; j += 1) {
    const ch = b[j];
    if (!b2j.has(ch)) b2j.set(ch, []);
    b2j.get(ch).push(j);
  }
  const findLongestMatch = (alo, ahi, blo, bhi) => {
    let besti = alo;
    let bestj = blo;
    let bestsize = 0;
    let j2len = new Map();
    for (let i = alo; i < ahi; i += 1) {
      const newj2len = new Map();
      const positions = b2j.get(a[i]) || [];
      for (const j of positions) {
        if (j < blo) continue;
        if (j >= bhi) break;
        const k = (j2len.get(j - 1) || 0) + 1;
        newj2len.set(j, k);
        if (k > bestsize) {
          besti = i - k + 1;
          bestj = j - k + 1;
          bestsize = k;
        }
      }
      j2len = newj2len;
    }
    return [besti, bestj, bestsize];
  };
  const queue = [[0, a.length, 0, b.length]];
  let matched = 0;
  while (queue.length) {
    const [alo, ahi, blo, bhi] = queue.pop();
    const [i, j, k] = findLongestMatch(alo, ahi, blo, bhi);
    if (k) {
      matched += k;
      if (alo < i && blo < j) queue.push([alo, i, blo, j]);
      if (i + k < ahi && j + k < bhi) queue.push([i + k, ahi, j + k, bhi]);
    }
  }
  return (2 * matched) / total;
}

export function lexicalSimilarity(left, right) {
  const leftNormalized = normalizedText(left);
  const rightNormalized = normalizedText(right);
  const characterRatio = sequenceRatio(leftNormalized, rightNormalized);
  const leftTokens = contentTokens(left);
  const rightTokens = contentTokens(right);
  const union = new Set([...leftTokens, ...rightTokens]);
  let intersection = 0;
  for (const token of leftTokens) if (rightTokens.has(token)) intersection += 1;
  const jaccard = union.size ? intersection / union.size : 0;
  const smallest = Math.min(leftTokens.size, rightTokens.size);
  const containment = smallest ? intersection / smallest : 0;
  return [characterRatio, jaccard, containment];
}

function duplicateFindings(units) {
  const findings = [];
  const grouped = new Map();
  for (const unit of units) {
    if (!grouped.has(unit.kind)) grouped.set(unit.kind, []);
    grouped.get(unit.kind).push(unit);
  }
  for (const kindUnits of grouped.values()) {
    for (let i = 0; i < kindUnits.length; i += 1) {
      for (let j = i + 1; j < kindUnits.length; j += 1) {
        const left = kindUnits[i];
        const right = kindUnits[j];
        const leftNormalized = normalizedText(left.text);
        const rightNormalized = normalizedText(right.text);
        if (!leftNormalized || !rightNormalized) continue;
        const pairLocation = `${left.location} <-> ${right.location}`;
        if (leftNormalized === rightNormalized) {
          findings.push(
            contractFinding(
              'EXACT_DUPLICATE',
              pairLocation,
              'Variants are identical after case, punctuation, and whitespace normalization.',
            ),
          );
          continue;
        }
        if (Math.min(leftNormalized.length, rightNormalized.length) < 12) continue;
        const [charRatio, jaccard, containment] = lexicalSimilarity(left.text, right.text);
        const isCandidate =
          charRatio >= 0.84 ||
          (jaccard >= 0.72 && containment >= 0.8) ||
          (charRatio >= 0.68 && containment >= 0.9);
        if (isCandidate) {
          const score = Math.max(charRatio, jaccard);
          findings.push(
            reviewFinding(
              'PARAPHRASE_CANDIDATE',
              pairLocation,
              `Lexical near-duplicate candidate (similarity ${score.toFixed(2)}). Test a different angle or receipt. This is not a semantic verdict.`,
            ),
          );
        }
      }
    }
  }
  return findings;
}

function firstNonemptyLine(value) {
  for (const line of value.split(/\r?\n/)) {
    if (line.trim()) return line.trim();
  }
  return '';
}

function lengthFindings(units) {
  const findings = [];
  for (const unit of units) {
    if (unit.kind === 'body') {
      const opening = firstNonemptyLine(unit.text);
      if (codePointLength(opening) > 125) {
        findings.push(
          reviewFinding(
            'PRIMARY_OPENING_LENGTH',
            unit.location,
            `Opening line is ${codePointLength(opening)} characters. Roughly 125 often appear before expansion; long primary text itself is allowed.`,
            { excerpt: opening.slice(0, 120) },
          ),
        );
      }
    } else if (unit.kind === 'title' && codePointLength(unit.text) > 40) {
      findings.push(
        reviewFinding(
          'HEADLINE_LENGTH',
          unit.location,
          `Headline is ${codePointLength(unit.text)} characters; aim for about 40 or fewer when the meaning survives.`,
          { excerpt: unit.text.slice(0, 120) },
        ),
      );
    } else if (unit.kind === 'description' && codePointLength(unit.text) > 50) {
      findings.push(
        reviewFinding(
          'DESCRIPTION_LENGTH',
          unit.location,
          `Description is ${codePointLength(unit.text)} characters; roughly 30 to 50 is the working guidance.`,
          { excerpt: unit.text.slice(0, 120) },
        ),
      );
    }
  }
  return findings;
}

function extractVariantText(item, kind, location) {
  const findings = [];
  let value;
  if (kind === 'body') {
    if (typeof item !== 'string') {
      return [
        null,
        [contractFinding('ITEM_TYPE', location, 'Body values must be strings in the copy payload.')],
      ];
    }
    value = item;
  } else if (typeof item === 'string') {
    value = item;
  } else if (isObject(item)) {
    if (!('text' in item)) {
      return [
        null,
        [contractFinding('ITEM_SHAPE', location, "Object value must contain a 'text' field.")],
      ];
    }
    if (typeof item.text !== 'string') {
      return [
        null,
        [contractFinding('ITEM_TYPE', `${location}.text`, "The 'text' field must be a string.")],
      ];
    }
    value = item.text;
  } else {
    return [
      null,
      [
        contractFinding(
          'ITEM_TYPE',
          location,
          "Title and description values must be strings or {'text': string}.",
        ),
      ],
    ];
  }
  if (!value.trim()) {
    findings.push(
      contractFinding('EMPTY_VALUE', location, 'Copy values must contain non-whitespace text.'),
    );
    return [null, findings];
  }
  return [value.trim(), findings];
}

export function canonicalCopyText(data) {
  if (!isObject(data)) return null;
  const canonical = { bodies: [], titles: [], descriptions: [] };
  for (const key of ['bodies', 'titles', 'descriptions']) {
    const arr = data[key];
    if (!Array.isArray(arr)) return null;
    for (let i = 0; i < arr.length; i += 1) {
      const item = arr[i];
      let text;
      if (typeof item === 'string') text = item;
      else if (isObject(item) && typeof item.text === 'string') text = item.text;
      else return null;
      if (!text.trim()) return null;
      canonical[key].push(text.trim());
    }
  }
  return JSON.stringify(canonical);
}

export function copyHash(data) {
  const canonical = canonicalCopyText(data);
  if (canonical === null) return null;
  return `sha256:${crypto.createHash('sha256').update(canonical, 'utf8').digest('hex')}`;
}

function markdownSubsection(text, heading) {
  const start = new RegExp(`^###\\s+${heading}\\s*$`, 'im').exec(text);
  if (!start) return null;
  const rest = text.slice(start.index + start[0].length);
  const next = /^#{2,3}\s+/m.exec(rest);
  return next ? rest.slice(0, next.index) : rest;
}

function parseNumberedCopy(section) {
  if (section === null) return null;
  const normalized = section.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];
  const parts = normalized
    .split(/(?:^|\n)(?=\d+\.\s)/)
    .map((part) => part.trim())
    .filter(Boolean);
  const items = [];
  for (const part of parts) {
    const match = /^(\d+)\.\s+([\s\S]*)$/.exec(part);
    if (!match) continue;
    items.push({ number: Number(match[1]), text: match[2].trim() });
  }
  return items;
}

// Parses the exact handoff block shape from templates/copy-handoff.template.md
// and verifies its content hash and approval wording.
export function parseCopyHandoffMarkdown(markdown) {
  const errors = [];
  if (typeof markdown !== 'string') {
    return { ok: false, errors: ['copy-handoff.md must be text'], data: null, contentHash: null, approval: null };
  }
  const clean = markdown.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const sections = {
    'Primary texts': parseNumberedCopy(markdownSubsection(clean, 'Primary texts')),
    Headlines: parseNumberedCopy(markdownSubsection(clean, 'Headlines')),
    Descriptions: parseNumberedCopy(markdownSubsection(clean, 'Descriptions')),
  };
  for (const [label, items] of Object.entries(sections)) {
    if (items === null) errors.push(`missing '### ${label}' section`);
  }
  const checkItems = (items, label, expected) => {
    if (!items) return [];
    if (items.length !== expected) {
      errors.push(`${label} section must contain exactly ${expected} numbered items (got ${items.length})`);
    }
    items.forEach((item, index) => {
      if (item.number !== index + 1) errors.push(`${label} items must be numbered 1..${expected} in order`);
      if (!item.text.trim()) errors.push(`${label} item ${index + 1} is empty`);
    });
    return items.map((item) => item.text.trim());
  };
  const bodies = checkItems(sections['Primary texts'], 'Primary texts', 5);
  const titles = checkItems(sections.Headlines, 'Headlines', 5);
  const descriptions = checkItems(sections.Descriptions, 'Descriptions', 3);
  const hashMatch = /\*\*Content hash \(sha256\):\*\*\s*(\S+)/i.exec(clean);
  const declaredHash = hashMatch ? hashMatch[1].trim() : null;
  if (!declaredHash) errors.push('missing Content hash (sha256) line');
  const approvalSection = markdownSubsection(clean, 'Approval');
  const approvalMatch = approvalSection ? /^Approved as shown:\s*(.*)$/im.exec(approvalSection) : null;
  const approval = approvalMatch ? approvalMatch[1].trim() : null;
  if (!approval) errors.push("missing 'Approved as shown' line");
  else if (!/^yes\b/i.test(approval)) errors.push('copy-handoff.md approval must start with "yes" before strategy sync');
  const data = { bodies, titles, descriptions };
  const contentHash = copyHash(data);
  if (declaredHash && contentHash !== declaredHash) {
    errors.push(`Content hash (${declaredHash}) does not match recomputed copy hash (${contentHash})`);
  }
  return { ok: errors.length === 0, errors, data, contentHash, approval };
}

function finishReport(report) {
  for (const unit of report.units) report.findings.push(...patternFindings(unit));
  report.findings.push(...duplicateFindings(report.units));
  report.findings.push(...lengthFindings(report.units));
  const characterCounts = {};
  for (const unit of report.units) {
    const key = FIELD_TO_JSON_KEY[unit.kind] ?? unit.kind;
    if (!characterCounts[key]) characterCounts[key] = [];
    characterCounts[key].push(codePointLength(unit.text));
  }
  report.stats.character_counts = characterCounts;
  report.findings.sort((a, b) => {
    const sev = (a.severity === 'HARD' ? 0 : 1) - (b.severity === 'HARD' ? 0 : 1);
    if (sev) return sev;
    if (a.location !== b.location) return a.location < b.location ? -1 : 1;
    if (a.line !== b.line) return a.line - b.line;
    if (a.column !== b.column) return a.column - b.column;
    if (a.code !== b.code) return a.code < b.code ? -1 : 1;
    return 0;
  });
}

function makeReport(source, mode) {
  return {
    source,
    mode,
    findings: [],
    units: [],
    stats: {},
    get hardCount() {
      return this.findings.filter((f) => f.severity === 'HARD').length;
    },
    get reviewCount() {
      return this.findings.filter((f) => f.severity === 'REVIEW').length;
    },
  };
}

export function validateMetaData(data, source) {
  const report = makeReport(source, 'meta-json');
  if (!isObject(data)) {
    report.findings.push(
      contractFinding('ROOT_TYPE', source, 'copy.json root must be a JSON object.'),
    );
    return report;
  }
  const expectedKeys = new Set(Object.values(FIELD_TO_JSON_KEY));
  for (const extraKey of Object.keys(data).sort()) {
    if (!expectedKeys.has(extraKey)) {
      report.findings.push(
        reviewFinding(
          'EXTRA_KEY',
          String(extraKey),
          'The copy payload ignores this extra top-level key.',
        ),
      );
    }
  }
  const counts = {};
  for (const [kind, jsonKey] of Object.entries(FIELD_TO_JSON_KEY)) {
    if (!(jsonKey in data)) {
      report.findings.push(
        contractFinding('MISSING_KEY', jsonKey, `copy.json requires a '${jsonKey}' array.`),
      );
      continue;
    }
    const items = data[jsonKey];
    if (!Array.isArray(items)) {
      report.findings.push(
        contractFinding('FIELD_TYPE', jsonKey, `'${jsonKey}' must be an array.`),
      );
      continue;
    }
    counts[jsonKey] = items.length;
    if (!items.length) {
      report.findings.push(
        contractFinding('EMPTY_ARRAY', jsonKey, `'${jsonKey}' must contain at least one value.`),
      );
      continue;
    }
    const expectedCount = EXPECTED_COUNTS[kind];
    if (items.length !== expectedCount) {
      report.findings.push(
        reviewFinding(
          'VARIANT_COUNT',
          jsonKey,
          `Found ${items.length}; this skill's guidance is ${expectedCount} ${jsonKey}. This is guidance, not an authorship signal.`,
        ),
      );
    }
    items.forEach((item, index) => {
      const location = `${jsonKey}[${index}]`;
      const [value, itemFindings] = extractVariantText(item, kind, location);
      report.findings.push(...itemFindings);
      if (value !== null) {
        report.units.push({ kind, location, text: value });
      }
    });
  }
  report.stats.variant_counts = counts;
  const hash = copyHash(data);
  if (hash) report.stats.copy_hash = hash;
  finishReport(report);
  return report;
}

export function validateMetaJson(text, source) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    const report = makeReport(source, 'meta-json');
    let line = 1;
    let column = 1;
    let excerpt = text.split(/\r?\n/)[0]?.trim().slice(0, 120) ?? '';
    const position = /at position (\d+)/i.exec(error.message);
    if (position) {
      const index = Math.min(Number(position[1]), text.length);
      [line, column] = lineColumn(text, index);
      excerpt = lineExcerpt(text, index) || excerpt;
    }
    report.findings.push(
      contractFinding('JSON_PARSE', source, `Invalid JSON: ${error.message}.`, { line, column, excerpt }),
    );
    return report;
  }
  return validateMetaData(data, source);
}

export function validateText(text, source, fieldKind = 'generic') {
  const report = makeReport(source, 'text');
  if (!text.trim()) {
    report.findings.push(
      contractFinding('EMPTY_INPUT', source, 'Draft contains no copy.'),
    );
    return report;
  }
  report.units.push({ kind: fieldKind, location: source, text: text.trim() });
  finishReport(report);
  return report;
}

export function reportAsJson(report) {
  const payload = {
    source: report.source,
    mode: report.mode,
    disclaimer: DISCLAIMER,
    hard_count: report.hardCount,
    review_count: report.reviewCount,
    findings: report.findings,
    stats: report.stats,
    exit_code: report.hardCount ? 1 : 0,
  };
  return JSON.stringify(payload, null, 2);
}

export function reportAsText(report) {
  const lines = [`Copy lint: ${report.source} (${report.mode})`, DISCLAIMER];
  const counts = report.stats.variant_counts;
  if (counts && Object.keys(counts).length) {
    lines.push(
      `Variants: ${Object.entries(counts)
        .map(([key, value]) => `${key}=${value}`)
        .join(', ')}`,
    );
  }
  if (report.stats.copy_hash) lines.push(`Copy hash: ${report.stats.copy_hash}`);
  if (!report.findings.length) {
    lines.push('', 'Clean mechanical scan. Manual truth, voice, and angle review still required.');
  } else {
    for (const item of report.findings) {
      let position = item.location;
      if (item.line > 1 || item.column > 1) position = `${position}:${item.line}:${item.column}`;
      lines.push('', `[${item.severity}] ${item.code} at ${position}`, `  ${item.message}`);
      if (item.excerpt) lines.push(`  > ${item.excerpt}`);
    }
  }
  lines.push(
    '',
    `Summary: hard=${report.hardCount} review=${report.reviewCount}`,
    report.hardCount
      ? 'Result: FAIL (hard findings must be fixed).'
      : 'Result: PASS (review findings remain editorial decisions).',
  );
  return lines.join('\n');
}

function detectMode(inputPath, text, requested) {
  if (requested !== 'auto') return requested;
  if (inputPath !== '-' && path.extname(inputPath).toLowerCase() === '.json') return 'meta-json';
  if (inputPath === '-' && text.trimStart().startsWith('{')) return 'meta-json';
  return 'text';
}

function readInput(inputPath) {
  if (inputPath === '-') return fs.readFileSync(0, 'utf8').replace(/^\uFEFF/, '');
  return fs.readFileSync(inputPath, 'utf8').replace(/^\uFEFF/, '');
}

function usage() {
  return (
    'Usage: node scripts/validate-copy.mjs <copy.json|draft.txt|-> [--format auto|text|meta-json]\n' +
    '       [--field generic|body|title|description] [--output text|json]'
  );
}

function main(argv) {
  const args = [...argv];
  let input = null;
  let format = 'auto';
  let field = 'generic';
  let output = 'text';
  const choices = (name, value, allowed) => {
    if (!allowed.includes(value)) {
      console.error(`${name} must be one of: ${allowed.join(', ')}`);
      return false;
    }
    return true;
  };
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === '--help' || a === '-h') {
      console.log(usage());
      return 0;
    }
    const optionValue = (name) => {
      if (a.startsWith(`${name}=`)) return a.slice(name.length + 1);
      if (a === name) return args[++i];
      return undefined;
    };
    if (a === '--format' || a.startsWith('--format=')) {
      const v = optionValue('--format');
      if (!choices('--format', v, ['auto', 'text', 'meta-json'])) return 2;
      format = v;
    } else if (a === '--field' || a.startsWith('--field=')) {
      const v = optionValue('--field');
      if (!choices('--field', v, ['generic', 'body', 'title', 'description'])) return 2;
      field = v;
    } else if (a === '--output' || a.startsWith('--output=')) {
      const v = optionValue('--output');
      if (!choices('--output', v, ['text', 'json'])) return 2;
      output = v;
    } else if (!a.startsWith('-') && input === null) {
      input = a;
    } else if (a === '-' && input === null) {
      input = a;
    } else {
      console.error(`Unknown argument: ${a}`);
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
    text = readInput(input);
  } catch (error) {
    console.error(`Input error: ${error.message}`);
    return 2;
  }
  const mode = detectMode(input, text, format);
  const report = mode === 'meta-json' ? validateMetaJson(text, input) : validateText(text, input, field);
  console.log(output === 'json' ? reportAsJson(report) : reportAsText(report));
  return report.hardCount ? 1 : 0;
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) process.exit(main(process.argv.slice(2)));
