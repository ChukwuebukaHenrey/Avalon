// Phase-B record building and verdict comparison (src/lib/seedplan.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildScenario, placeTime, ROLES } from '../src/lib/scenario.js';
import { seedRecords, repoIdFor, verdictsOf, sameVerdicts, UNMAPPED_PERSON } from '../src/lib/seedplan.js';

const people = Object.fromEntries(ROLES.map((r) => [r, { accountId: `real-${r}`, name: r }]));
const { included } = buildScenario();
const anchorMs = Date.parse('2026-11-20T10:00:00.250Z');

test('every seedable case builds records tied to its work item', () => {
  for (const spec of included) {
    const { repository, deployments } = seedRecords(spec, { workKey: 'PLAT-1', anchorMs }, people, 'seed-1', 1000);
    assert.equal(deployments.length, spec.deployments.length, spec.caseId);
    deployments.forEach((d, n) => {
      assert.deepEqual(d.associations[0].values, ['PLAT-1']);
      assert.equal(d.lastUpdated, placeTime(spec.deployments[n].offsetMs, anchorMs));
      assert.equal(d.environment.type, spec.deployments[n].environmentType);
    });
    if (!(spec.pullRequests || []).length) {
      assert.equal(repository, null, spec.caseId);
      continue;
    }
    assert.equal(repository.id, repoIdFor('seed-1', spec.caseId));
    assert.equal(repository.pullRequests.length, spec.pullRequests.length);
    repository.pullRequests.forEach((pr, n) => {
      const p = spec.pullRequests[n];
      assert.equal(pr.id, `${spec.caseId}-pr-${p.suffix}`);
      assert.equal(pr.author.accountId, p.author ? `real-${p.author}` : undefined);
      assert.deepEqual(pr.reviewers.map((r) => r.approvalStatus), p.reviewers.map((r) => r.status));
    });
  }
});

test('a null role is seeded as a name with no accountId', () => {
  const spec = { caseId: 'X', title: 't', pullRequests: [{ suffix: '1', status: 'MERGED', author: null, reviewers: [{ role: null, status: 'APPROVED' }] }], deployments: [] };
  const { repository } = seedRecords(spec, { workKey: 'PLAT-1', anchorMs }, people, 's', 1);
  const json = JSON.parse(JSON.stringify(repository.pullRequests[0]));
  assert.equal(json.author.accountId, undefined);
  assert.equal(json.author.name, UNMAPPED_PERSON.name);
  assert.equal(json.reviewers[0].accountId, undefined);
});

test('verdict comparison', () => {
  const v = (x) => ({ verdict: x });
  const change = { overall: 'fail', controls: { C1: v('pass'), C2: v('fail'), C3: v('pass'), C4: v('pass') } };
  const got = verdictsOf({ kind: 'change' }, change);
  assert.deepEqual(got, { C1: 'pass', C2: 'fail', C3: 'pass', C4: 'pass', overall: 'fail' });
  assert.ok(sameVerdicts({ ...got }, got));
  assert.ok(!sameVerdicts({ ...got, C2: 'pass' }, got));
  assert.deepEqual(verdictsOf({ kind: 'deployment' }, { C4: v('fail') }), { C4: 'fail' });
});

test('review demo flips only approved reviewers, and F01 then fails C2 only', async () => {
  const { reviewDemoSpec } = await import('../src/lib/seedplan.js');
  const { cases } = await import('../src/engine/cases.js');
  const { evaluateChange, DEFAULT_CONFIG } = await import('../src/engine/evaluate.js');
  const spec = buildScenario().included.find((s) => s.caseId === 'F01');
  const flipped = reviewDemoSpec(spec, 'flip');
  assert.deepEqual(flipped.pullRequests.flatMap((p) => p.reviewers.map((r) => r.status)), ['NEEDSWORK']);
  assert.equal(reviewDemoSpec(spec, 'restore'), spec);
  // Same flip on the engine fixture: only C2 changes.
  const input = structuredClone(cases.find((c) => c.id === 'F01').input);
  for (const pr of input.pullRequests) for (const r of pr.reviewers) if (r.status === 'APPROVED') r.status = 'NEEDSWORK';
  const res = evaluateChange(input, DEFAULT_CONFIG);
  assert.deepEqual(Object.fromEntries(Object.entries(res.controls).map(([k, v]) => [k, v.verdict])), { C1: 'pass', C2: 'fail', C3: 'pass', C4: 'pass' });
});
