import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cases } from '../fixtures/cases.mjs';
import { runFixtures } from '../scripts/run-fixtures.mjs';
import { evaluateChange, repositoryLevelCheck } from '../src/evaluate.js';

test('suite has 40 uniquely numbered cases', () => {
  assert.equal(cases.length, 40);
  assert.equal(new Set(cases.map((c) => c.id)).size, 40);
});

const { rows } = runFixtures();
for (const r of rows) {
  test(`${r.fx.id} ${r.fx.title}`, () => {
    assert.deepEqual(r.mismatches, [], `reasons: ${JSON.stringify(r.reasons)}`);
  });
}

test('P1: the planted SoD failure passes each record alone but fails the comparison', () => {
  const fx = cases.find((c) => c.id === 'F32');
  const r = evaluateChange(fx.input);
  assert.equal(r.controls.C2.verdict, 'pass'); // the PR was approved by a non-author
  assert.notEqual(fx.input.approval.approver, fx.input.implementer); // approver is not the implementer
  assert.equal(r.controls.C3.verdict, 'fail'); // only the cross-record comparison fails
});

test('P4: a repository-level check passes both cases that Avalon fails', () => {
  for (const id of ['F32', 'F03']) {
    const fx = cases.find((c) => c.id === id);
    assert.equal(repositoryLevelCheck(fx.input), 'pass', id);
    assert.equal(evaluateChange(fx.input).overall, 'fail', id);
  }
});

test('insufficient evidence is never reported as pass', () => {
  for (const id of ['F36', 'F37', 'F38']) {
    const r = evaluateChange(cases.find((c) => c.id === id).input);
    assert.notEqual(r.overall, 'pass', id);
  }
});

test('evaluate is deterministic and does not mutate its input', () => {
  const fx = cases.find((c) => c.id === 'F14');
  const before = JSON.stringify(fx.input);
  const a = JSON.stringify(evaluateChange(fx.input));
  const b = JSON.stringify(evaluateChange(fx.input));
  assert.equal(a, b);
  assert.equal(JSON.stringify(fx.input), before);
});
