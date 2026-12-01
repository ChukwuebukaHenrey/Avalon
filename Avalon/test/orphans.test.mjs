import test from 'node:test';
import assert from 'node:assert/strict';
import { candidateJql, linkedKeys, inPeriod, evaluateUntraced, summarizeDeployments } from '../src/lib/orphans.js';
import { DEFAULT_CONFIG } from '../src/engine/evaluate.js';
import { cases } from '../src/engine/cases.js';

const Q4 = { start: '2026-10-01', end: '2027-01-01' };

test('candidateJql wraps the scope and requires it', () => {
  assert.equal(candidateJql('project = PLAT'), '(project = PLAT) AND deploymentEnvironmentType IS NOT EMPTY ORDER BY key ASC');
  assert.throws(() => candidateJql('  '), /not configured/);
});

test('linkedKeys reads both link directions once', () => {
  const links = [{ outwardIssue: { key: 'PLAT-1' } }, { inwardIssue: { key: 'PLAT-2' } }, { outwardIssue: { key: 'PLAT-1' } }, {}];
  assert.deepEqual(linkedKeys(links), ['PLAT-1', 'PLAT-2']);
  assert.deepEqual(linkedKeys(undefined), []);
});

test('inPeriod is end-exclusive and rejects bad times', () => {
  assert.equal(inPeriod('2026-10-01T00:00:00Z', Q4), true);
  assert.equal(inPeriod('2026-12-31T23:59:59Z', Q4), true);
  assert.equal(inPeriod('2027-01-01T00:00:00Z', Q4), false);
  assert.equal(inPeriod('2026-09-30T23:59:59Z', Q4), false);
  assert.equal(inPeriod('nonsense', Q4), false);
});

test('untraced deployments match fixtures F39 (fail) and F40 (not applicable); out-of-period ones are skipped', () => {
  const dep = (id) => cases.find((c) => c.id === id).input.deployment;
  const f39 = dep('F39');
  const f40 = dep('F40');
  const late = { ...f39, id: 'late', at: '2027-02-01T00:00:00Z' };
  const rows = evaluateUntraced([f39, f40, late], { start: '2020-01-01', end: '2027-01-01' }, DEFAULT_CONFIG);
  assert.deepEqual(rows.map((r) => [r.id, r.verdict]), [[f39.id, cases.find((c) => c.id === 'F39').expected.C4], [f40.id, cases.find((c) => c.id === 'F40').expected.C4]]);
  assert.match(rows[0].reason, /no change record/);
});

test('summarizeDeployments counts candidates, traced, orphans and unread', () => {
  const s = summarizeDeployments([
    { status: 'traced' },
    { status: 'traced' },
    { status: 'done', deployments: [{ verdict: 'fail' }, { verdict: 'not_applicable' }] },
    { status: 'done', deployments: [] },
    { status: 'error' },
    { status: 'pending' },
  ]);
  assert.deepEqual(s, { candidates: 6, pending: 1, traced: 2, failedToRead: 1, untracedWorkItems: 2, orphans: 1, nonProduction: 1 });
});
