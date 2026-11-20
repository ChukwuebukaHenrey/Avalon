// Run helpers (src/lib/runs.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canonicalJson, snapshotHash, inputHash, quarterOf, validPeriod, resultRow, summarize } from '../src/lib/runs.js';

test('canonical JSON ignores key order and undefined', () => {
  assert.equal(canonicalJson({ b: 1, a: [{ d: 2, c: undefined }] }), '{"a":[{"d":2}],"b":1}');
  assert.equal(inputHash({ x: 1, y: 2 }), inputHash({ y: 2, x: 1 }));
  assert.notEqual(inputHash({ x: 1 }), inputHash({ x: 2 }));
});

test('snapshot hash depends on the set of keys, not their order', () => {
  assert.equal(snapshotHash(['PLAT-2', 'PLAT-1']), snapshotHash(['PLAT-1', 'PLAT-2']));
  assert.notEqual(snapshotHash(['PLAT-1']), snapshotHash(['PLAT-1', 'PLAT-2']));
});

test('quarter periods are end-exclusive', () => {
  assert.deepEqual(quarterOf(new Date('2026-11-20T00:00:00Z')), { start: '2026-10-01', end: '2027-01-01' });
  assert.deepEqual(quarterOf(new Date('2026-02-01T00:00:00Z')), { start: '2026-01-01', end: '2026-04-01' });
  assert.ok(validPeriod({ start: '2026-10-01', end: '2027-01-01' }));
  assert.ok(!validPeriod({ start: '2027-01-01', end: '2026-10-01' }));
  assert.ok(!validPeriod({ start: '2026-10-1', end: '2027-01-01' }));
});

test('result row and summary', () => {
  const v = (x) => ({ verdict: x });
  const result = { overall: 'fail', inPopulation: true, controls: { C1: v('pass'), C2: v('fail'), C3: v('pass'), C4: v('pass') } };
  const row = resultRow({ key: 'PLAT-1' }, result, 12.4);
  assert.equal(row.overall, 'fail');
  assert.equal(row.c2, 'fail');
  assert.equal(row.inPopulation, 1);
  assert.equal(row.ms, 12);
  assert.equal(row.inputHash, inputHash({ key: 'PLAT-1' }));
  const s = summarize([
    { status: 'done', overall: 'pass', in_population: 1 },
    { status: 'done', overall: 'fail', in_population: 1 },
    { status: 'done', overall: 'insufficient', in_population: 1 },
    { status: 'done', overall: 'not_applicable', in_population: 0 },
    { status: 'pending' },
    { status: 'error' },
  ]);
  assert.deepEqual(s, { population: 6, evaluated: 4, pending: 1, failedToRead: 1, tested: 3, notInScope: 1, pass: 1, fail: 1, insufficient: 1 });
});

test('table row summarises stored input and result', async () => {
  const { tableRow } = await import('../src/lib/runs.js');
  const input = {
    key: 'PLAT-1',
    implementer: 'acct-a',
    approval: { status: 'approved', approver: 'acct-d', approvedAt: '2026-10-05T09:00:00Z' },
    emergency: true,
    pullRequests: [{ id: 'pr-1' }, { id: 'pr-2' }],
    deployments: [
      { id: 'd1', environmentType: 'production', at: '2026-10-05T11:00:00Z' },
      { id: 'd2', environmentType: 'staging', at: '2026-10-05T10:00:00Z' },
    ],
    evidence: { errors: [{ code: 'X' }] },
  };
  const v = (verdict, reason) => ({ verdict, reason });
  const result = { firstProductionDeployAt: '2026-10-05T11:00:00Z', controls: { C1: v('pass', 'C1.4 ok'), C2: v('fail', 'C2.3 no'), C3: v('pass', 'C3.8'), C4: v('pass', 'C4') } };
  const row = tableRow({
    change_key: 'PLAT-1', title: 'Rotate keys', position: 0, status: 'done', overall: 'fail',
    c1: 'pass', c2: 'fail', c3: 'pass', c4: 'pass', in_population: 1, ms: '42',
    input_json: JSON.stringify(input), result_json: JSON.stringify(result),
  });
  assert.equal(row.title, 'Rotate keys');
  assert.deepEqual(row.controls, { C1: 'pass', C2: 'fail', C3: 'pass', C4: 'pass' });
  assert.equal(row.reasons.C2, 'C2.3 no');
  assert.equal(row.prCount, 2);
  assert.equal(row.productionDeploys, 1);
  assert.equal(row.emergency, true);
  assert.equal(row.approver, 'acct-d');
  assert.equal(row.readErrors, 1);
  assert.equal(row.ms, 42);
  assert.equal(row.inPopulation, true);
  // A pending row (no JSON yet) still renders.
  const pending = tableRow({ change_key: 'PLAT-2', position: 1, status: 'pending' });
  assert.equal(pending.overall, null);
  assert.equal(pending.prCount, 0);
});
