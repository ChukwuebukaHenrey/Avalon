// Pure parts of the demo seeder: turn one scenario spec plus the real keys and
// times from phase A into the devinfo and deployment records for phase B, and
// compare a live verdict with the fixture's hand label.
//
// No network calls here; tested in test/seedplan.test.mjs.
import { pullRequestRecord, deploymentRecord, DEMO_BASE_URL } from './seed.js';
import { placeTime } from './scenario.js';

/** Who a null role becomes: a name with no accountId, so devinfo has no identity. */
export const UNMAPPED_PERSON = Object.freeze({ name: 'Unmapped person' });

const personFor = (people, role) => (role ? people[role] : UNMAPPED_PERSON);

/** Devinfo repository id for one case of one seed run. */
export const repoIdFor = (seedTag, caseId) => `${seedTag}-${caseId}`.toLowerCase();

/** Service name used for a case's pipeline (keeps deployment ids unique per case). */
export const serviceFor = (caseId) => `svc-${caseId.toLowerCase()}`;

/**
 * Builds the phase-B records for one seeded case.
 *
 * @param spec    one entry of buildScenario().included
 * @param ref     { workKey, anchorMs } from phase A
 * @param people  role → { accountId, name }
 * @param seedTag the run's tag (used in repository ids)
 * @param seq     update sequence number (e.g. Date.now() at submission)
 * @returns {{ repository: object|null, deployments: object[] }}
 */
export function seedRecords(spec, ref, people, seedTag, seq) {
  const prs = (spec.pullRequests || []).map((p) =>
    pullRequestRecord({
      id: `${spec.caseId}-pr-${p.suffix}`,
      issueKey: ref.workKey,
      seq,
      title: spec.title,
      status: p.status,
      author: personFor(people, p.author),
      reviewers: p.reviewers.map((r) => ({ person: personFor(people, r.role), status: r.status })),
      updatedAt: new Date(ref.anchorMs).toISOString(),
    }),
  );
  const repoId = repoIdFor(seedTag, spec.caseId);
  const repository = prs.length
    ? { id: repoId, name: repoId, url: `${DEMO_BASE_URL}/${repoId}`, updateSequenceId: seq, pullRequests: prs }
    : null;
  const deployments = (spec.deployments || []).map((d, n) =>
    deploymentRecord({
      issueKeys: [ref.workKey],
      seq: seq + n,
      at: placeTime(d.offsetMs, ref.anchorMs),
      state: d.state,
      environmentType: d.environmentType,
      service: serviceFor(spec.caseId),
      ordinal: n + 1,
    }),
  );
  return { repository, deployments };
}

/** Verdicts in the fixture's `expected` shape, from a live engine result. */
export function verdictsOf(spec, result) {
  if (spec.kind === 'deployment') return { C4: result.C4.verdict };
  const c = result.controls;
  return { C1: c.C1.verdict, C2: c.C2.verdict, C3: c.C3.verdict, C4: c.C4.verdict, overall: result.overall };
}

/** True when every expected verdict matches. */
export const sameVerdicts = (expected, got) => Object.keys(expected).every((k) => expected[k] === got[k]);

/** Pure: the spec with every APPROVED reviewer set to NEEDSWORK (mode 'flip') or unchanged ('restore'). */
export function reviewDemoSpec(spec, mode) {
  if (mode !== 'flip') return spec;
  return {
    ...spec,
    pullRequests: (spec.pullRequests || []).map((p) => ({
      ...p,
      reviewers: p.reviewers.map((r) => (r.status === 'APPROVED' ? { ...r, status: 'NEEDSWORK' } : r)),
    })),
  };
}

