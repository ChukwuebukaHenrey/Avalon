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
