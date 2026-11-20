// The demo scenario must keep every seedable fixture's hand-labelled verdict
// after the timeline is moved onto real seeding times (src/lib/scenario.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildScenario, placeTime, readyAt, simulateEngineInput, ROLES } from '../src/lib/scenario.js';
import { evaluateChange, evaluateDeployment } from '../src/engine/evaluate.js';

const people = Object.fromEntries(ROLES.map((r) => [r, `real-${r}`]));
const config = { serviceAccounts: [people.bot] };
const { included, skipped } = buildScenario();

test('skips only the fixtures a real site cannot produce', () => {
  assert.deepEqual(
    skipped.map((s) => s.caseId).sort(),
    ['F15', 'F21', 'F34', 'F36', 'F37', 'F38', 'F41', 'F42', 'F43'],
  );
  assert.equal(included.length + skipped.length, 43);
});

test('placeTime keeps negative offsets exactly and compresses positive ones', () => {
  const anchor = Date.parse('2026-11-20T10:00:00.567Z');
  assert.equal(placeTime(0, anchor), '2026-11-20T10:00:01.000Z');
  assert.equal(placeTime(-(2 * 3600 + 14 * 60) * 1000, anchor), '2026-11-20T07:46:01.000Z');
  assert.equal(placeTime(2 * 3600 * 1000, anchor), '2026-11-20T10:00:03.000Z');
  assert.ok(readyAt({ deployments: [{ offsetMs: 48 * 3600 * 1000 }] }, anchor) <= anchor + 60 * 1000);
});

// Approval times with and without a millisecond part, as Jira may return either.
for (const anchorIso of ['2026-11-20T10:00:00.000Z', '2026-11-20T10:00:00.567Z']) {
  test(`every seeded case reproduces its fixture verdict (anchor ${anchorIso})`, () => {
    for (const spec of included) {
      const input = simulateEngineInput(spec, people, anchorIso);
      if (spec.kind === 'deployment') {
        assert.equal(evaluateDeployment(input, config).C4.verdict, spec.expected.C4, spec.caseId);
        continue;
      }
      const r = evaluateChange(input, config);
      const got = { C1: r.controls.C1.verdict, C2: r.controls.C2.verdict, C3: r.controls.C3.verdict, C4: r.controls.C4.verdict, overall: r.overall };
      assert.deepEqual(got, spec.expected, `${spec.caseId} ${spec.title}`);
    }
  });
}
