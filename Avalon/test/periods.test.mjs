// Period parsing for Rovo actions and MCP tools.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePeriod } from '../src/lib/periods.js';

test('quarters, ranges and the default', () => {
  const q4 = { start: '2026-10-01', end: '2027-01-01' };
  assert.deepEqual(parsePeriod('Q4 2026'), q4);
  assert.deepEqual(parsePeriod('q4-2026'), q4);
  assert.deepEqual(parsePeriod('2026 Q4'), q4);
  assert.deepEqual(parsePeriod('2026-Q1'), { start: '2026-01-01', end: '2026-04-01' });
  assert.deepEqual(parsePeriod('2026-10-01..2026-11-15'), { start: '2026-10-01', end: '2026-11-15' });
  assert.deepEqual(parsePeriod('', new Date('2026-11-21T00:00:00Z')), q4);
  assert.throws(() => parsePeriod('last quarter'));
  assert.throws(() => parsePeriod('2026-11-15..2026-10-01'));
});
