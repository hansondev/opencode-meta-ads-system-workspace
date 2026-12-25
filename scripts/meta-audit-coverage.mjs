#!/usr/bin/env node
// Deterministic creative-coverage gate for meta-account-audit.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function assertCount(name, value) {
  if (!Number.isInteger(value) || value < 0) {
    throw new TypeError(`${name} must be a non-negative integer`);
  }
}

export function assessCreativeCoverage({
  requested,
  returned,
  missing = 0,
  inaccessible = 0,
  duplicate = 0,
  threshold = 0.9,
  acceptedByUser = false,
} = {}) {
  assertCount('requested', requested);
  assertCount('returned', returned);
  assertCount('missing', missing);
  assertCount('inaccessible', inaccessible);
  assertCount('duplicate', duplicate);
  if (typeof threshold !== 'number' || !Number.isFinite(threshold) || threshold <= 0 || threshold > 1) {
    throw new TypeError('threshold must be a number greater than 0 and at most 1');
  }

  const accepted = acceptedByUser === true;
  const countsReconcile = requested === returned + missing + inaccessible;
  const coverage = requested === 0 ? null : returned / requested;
  const base = {
    requested,
    returned,
    missing,
    inaccessible,
    duplicate,
    coverage: coverage === null ? null : Number(coverage.toFixed(6)),
    coveragePercent: coverage === null ? null : Number((coverage * 100).toFixed(2)),
    threshold,
    thresholdPercent: Number((threshold * 100).toFixed(2)),
    acceptedByUser: accepted,
  };

  if (!countsReconcile) {
    return {
      ...base,
      status: 'INVALID_COUNTS',
      canAnalyzeCreative: false,
      completionBlocked: true,
      completionLabel: 'audit PARTIAL',
      reason: 'requested must equal returned + missing + inaccessible',
    };
  }
  if (requested === 0) {
    return {
      ...base,
      status: 'NO_CREATIVES_IN_SCOPE',
      canAnalyzeCreative: false,
      completionBlocked: !accepted,
      completionLabel: 'audit PARTIAL',
      reason: 'no creative IDs in scope',
    };
  }
  if (returned === 0) {
    return {
      ...base,
      status: 'NO_COVERAGE',
      canAnalyzeCreative: false,
      completionBlocked: !accepted,
      completionLabel: 'audit PARTIAL',
      reason: 'no matching creative records returned',
    };
  }
  if (coverage >= threshold) {
    return {
      ...base,
      status: 'COVERAGE_OK',
      canAnalyzeCreative: true,
      completionBlocked: false,
      completionLabel: 'audit complete',
      reason: 'coverage threshold passed',
    };
  }
  return {
    ...base,
    status: 'PARTIAL_COVERAGE',
    canAnalyzeCreative: true,
    completionBlocked: !accepted,
    completionLabel: 'audit PARTIAL',
    reason: 'coverage below threshold',
  };
}

export function parseCoverageArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    if (flag === '--help' || flag === '-h') {
      args.help = true;
    } else if (flag === '--accepted-by-user') {
      args.acceptedByUser = true;
    } else if (['--requested', '--returned', '--missing', '--inaccessible', '--duplicate', '--threshold'].includes(flag)) {
      const value = argv[++i];
      if (value === undefined || value.startsWith('--')) {
        throw new TypeError(`${flag} requires a value`);
      }
      if (flag === '--threshold') args.threshold = Number(value);
      else args[flag.slice(2)] = Number(value);
    } else {
      throw new TypeError(`Unknown argument: ${flag}`);
    }
  }
  if (args.help) return args;
  if (args.requested === undefined || args.returned === undefined) {
    throw new TypeError('--requested and --returned are required');
  }
  return args;
}

function main(argv) {
  const usage = 'Usage: node scripts/meta-audit-coverage.mjs --requested N --returned N [--missing N] [--inaccessible N] [--duplicate N] [--threshold 0.9] [--accepted-by-user]';
  try {
    const args = parseCoverageArgs(argv);
    if (args.help) {
      console.log(usage);
      return 0;
    }
    const { help, ...input } = args;
    console.log(JSON.stringify(assessCreativeCoverage(input), null, 2));
    return 0;
  } catch (error) {
    console.error(error.message);
    console.error(usage);
    return 2;
  }
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) process.exit(main(process.argv.slice(2)));
