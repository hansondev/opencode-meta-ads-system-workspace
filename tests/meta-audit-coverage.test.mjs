import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assessCreativeCoverage } from '../scripts/meta-audit-coverage.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('zero requested creatives is not evaluable and blocks completion by default', () => {
  const gate = assessCreativeCoverage({ requested: 0, returned: 0 });
  assert.equal(gate.status, 'NO_CREATIVES_IN_SCOPE');
  assert.equal(gate.coverage, null);
  assert.equal(gate.canAnalyzeCreative, false);
  assert.equal(gate.completionBlocked, true);
  assert.equal(gate.completionLabel, 'audit PARTIAL');
});

test('zero returned creatives blocks copy analysis even when all IDs failed', () => {
  const gate = assessCreativeCoverage({ requested: 5, returned: 0, inaccessible: 5 });
  assert.equal(gate.status, 'NO_COVERAGE');
  assert.equal(gate.canAnalyzeCreative, false);
  assert.equal(gate.completionBlocked, true);
  assert.equal(gate.completionLabel, 'audit PARTIAL');
});

test('below threshold allows analysis of returned rows but blocks completion until accepted', () => {
  const blocked = assessCreativeCoverage({ requested: 10, returned: 8, missing: 2 });
  assert.equal(blocked.status, 'PARTIAL_COVERAGE');
  assert.equal(blocked.coveragePercent, 80);
  assert.equal(blocked.canAnalyzeCreative, true);
  assert.equal(blocked.completionBlocked, true);
  assert.equal(blocked.completionLabel, 'audit PARTIAL');

  const accepted = assessCreativeCoverage({
    requested: 10,
    returned: 8,
    missing: 2,
    acceptedByUser: true,
  });
  assert.equal(accepted.completionBlocked, false);
  assert.equal(accepted.completionLabel, 'audit PARTIAL');
});

test('at threshold passes with inaccessible IDs and keeps them recorded', () => {
  const gate = assessCreativeCoverage({
    requested: 10,
    returned: 9,
    inaccessible: 1,
  });
  assert.equal(gate.status, 'COVERAGE_OK');
  assert.equal(gate.coveragePercent, 90);
  assert.equal(gate.canAnalyzeCreative, true);
  assert.equal(gate.completionBlocked, false);
  assert.equal(gate.completionLabel, 'audit complete');
  assert.equal(gate.inaccessible, 1);
});

test('duplicate IDs are recorded without double-counting returned coverage', () => {
  const gate = assessCreativeCoverage({
    requested: 2,
    returned: 2,
    duplicate: 3,
  });
  assert.equal(gate.status, 'COVERAGE_OK');
  assert.equal(gate.returned, 2);
  assert.equal(gate.duplicate, 3);
  assert.equal(gate.coveragePercent, 100);
});

test('unreconciled counts fail closed even if the user accepted a gap', () => {
  const gate = assessCreativeCoverage({
    requested: 10,
    returned: 8,
    missing: 1,
    inaccessible: 0,
    acceptedByUser: true,
  });
  assert.equal(gate.status, 'INVALID_COUNTS');
  assert.equal(gate.canAnalyzeCreative, false);
  assert.equal(gate.completionBlocked, true);
  assert.equal(gate.completionLabel, 'audit PARTIAL');
});

test('custom thresholds and invalid inputs are handled explicitly', () => {
  const custom = assessCreativeCoverage({ requested: 10, returned: 8, missing: 2, threshold: 0.8 });
  assert.equal(custom.status, 'COVERAGE_OK');
  assert.throws(() => assessCreativeCoverage({ requested: -1, returned: 0 }), /non-negative integer/);
  assert.throws(
    () => assessCreativeCoverage({ requested: 1, returned: 1, threshold: 1.1 }),
    /greater than 0 and at most 1/,
  );
});

test('coverage CLI prints the same gate as JSON', () => {
  const result = spawnSync(
    process.execPath,
    [
      'scripts/meta-audit-coverage.mjs',
      '--requested', '10',
      '--returned', '9',
      '--missing', '0',
      '--inaccessible', '1',
      '--duplicate', '2',
    ],
    { cwd: root, encoding: 'utf8' },
  );
  assert.equal(result.status, 0, result.stderr);
  const gate = JSON.parse(result.stdout);
  assert.equal(gate.status, 'COVERAGE_OK');
  assert.equal(gate.inaccessible, 1);
  assert.equal(gate.duplicate, 2);
});
