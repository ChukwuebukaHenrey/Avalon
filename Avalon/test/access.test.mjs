import test from 'node:test';
import assert from 'node:assert/strict';
import { chunks, keysFromBulk, keepVisible, redactRows } from '../src/lib/access.js';

test('chunks splits at the bulkfetch limit', () => {
  const keys = Array.from({ length: 205 }, (_, i) => `P-${i}`);
  assert.deepEqual(chunks(keys).map((c) => c.length), [100, 100, 5]);
});

test('keysFromBulk reads issues and ignores issueErrors', () => {
  const set = keysFromBulk([{ issues: [{ key: 'plat-1' }, { key: 'PLAT-2' }], issueErrors: [{ issueIdsOrKeys: ['PLAT-3'] }] }, null]);
  assert.deepEqual([...set].sort(), ['PLAT-1', 'PLAT-2']);
});

test('keepVisible drops hidden rows and counts them', () => {
  const rows = [{ key: 'PLAT-1' }, { key: 'PLAT-2' }, { key: 'SEC-9' }];
  const { items, hidden } = keepVisible(rows, new Set(['PLAT-1', 'PLAT-2']), (r) => r.key);
  assert.deepEqual(items.map((r) => r.key), ['PLAT-1', 'PLAT-2']);
  assert.equal(hidden, 1);
});

test('redactRows keeps draw, key and rank only for hidden rows', () => {
  const rows = [
    { draw: 1, key: 'PLAT-1', rank: 'a', title: 'ok', approver: 'x' },
    { draw: 2, key: 'SEC-9', rank: 'b', title: 'secret', approver: 'y', controls: { C1: 'fail' } },
  ];
  const out = redactRows(rows, new Set(['PLAT-1']));
  assert.equal(out[0].title, 'ok');
  assert.deepEqual(out[1], { draw: 2, key: 'SEC-9', rank: 'b', hidden: true });
});
