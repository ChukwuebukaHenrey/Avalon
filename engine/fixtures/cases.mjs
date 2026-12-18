// The fixture suite (40 cases in v0.1; F41-F43 added in v0.2 for the population guard). Every `expected` value was labelled by hand against
// engine/CONTROLS.md (v0.1) BEFORE evaluate() was written, and `why` records the
// reasoning. Do not edit an expected verdict to make a test pass: change
// CONTROLS.md first, then relabel.
//
// People (synthetic accounts):
//   alice, bob, carol  developers
//   dave, erin         change approvers
//   bot                deployment service account (configured in serviceAccounts)
// Period: Q4 2026. Times are UTC.

const A = 'acct-alice';
const B = 'acct-bob';
const C = 'acct-carol';
const D = 'acct-dave';
const E = 'acct-erin';
const BOT = 'acct-svc-deploy-bot';

const T = (s) => `2026-10-${s}Z`; // T('05T09:00:00')

// ---- builders (structure only; verdicts are always written out per case) ----
const pr = (id, author, reviewers, status = 'MERGED') => ({
  id,
  status,
  author,
  reviewers: reviewers.map(([user, st]) => ({ user, status: st })),
});
const dep = (id, at, environmentType = 'production', state = 'successful') => ({ id, environmentType, state, at });

// A clean change: alice implements, bob approves her PR, dave approves the change
// at 09:00, it deploys to production at 11:00.
function change(key, over = {}) {
  const base = {
    key,
    project: 'CHG',
    summary: `Change ${key}`,
    emergency: false,
    implementer: A,
    approval: { status: 'approved', approver: D, approvedAt: T('05T09:00:00') },
    workItems: [{ key: `PLAT-${key.split('-')[1]}`, visible: true }],
    pullRequests: [pr(`pr-${key}`, A, [[B, 'APPROVED']])],
    deployments: [dep(`dep-${key}`, T('05T11:00:00'))],
    evidence: { errors: [], deploymentCountCheck: { graph: 1, jira: 1 } },
  };
  const merged = { ...base, ...over };
  if (over.deployments && !over.evidence) {
    const n = over.deployments.length;
    merged.evidence = { errors: [], deploymentCountCheck: { graph: n, jira: n } };
  }
  return merged;
}

const v = (C1, C2, C3, C4, overall) => ({ C1, C2, C3, C4, overall });
const ALL_PASS = v('pass', 'pass', 'pass', 'pass', 'pass');

export const cases = [
  // ---------------- baselines ----------------
  {
    id: 'F01',
    title: 'Clean change: approved, peer-reviewed, independent approver',
    tags: ['baseline'],
    input: change('CHG-101'),
    expected: ALL_PASS,
    why: 'Approval 09:00 before deploy 11:00; bob (non-author) approved PR; approver dave is neither builder nor sole reviewer.',
  },
  {
    id: 'F02',
    title: 'Two production deployments, approval before the first',
    // Values and expected outcomes are separate so the seeder never decides a verdict.
    releaseDemo: {
      approvedSha: 'a7f92bc135ea86c4bd5fc86b7e015d7319162046',
      deployed: { d1: 'a7f92bc135ea86c4bd5fc86b7e015d7319162046', d2: 'e4b81daf25f18bc8c3d42a9186ccb21861b7e539' },
      ref: 'refs/heads/release',
      pushAt: T('05T17:00:00'),
      pushAfter: 'e4b81daf25f18bc8c3d42a9186ccb21861b7e539',
      expected: { status: 'mismatch', deployments: ['match', 'mismatch'], pushes: 1 },
    },
    tags: ['baseline', 'multi-deploy'],
    input: change('CHG-102', { deployments: [dep('d1', T('05T11:00:00')), dep('d2', T('06T15:00:00'))] }),
    expected: ALL_PASS,
    why: 'C1 compares against the earliest production deployment (05 11:00); approval at 05 09:00 precedes it.',
  },

  // ---------------- C1: approval before first production deploy ----------------
  {
    id: 'F03',
    title: 'Deployed 2 h 14 min before the change was approved',
    tags: ['C1', 'deploy-before-approval', 'P4b'],
    input: change('CHG-131', {
      approval: { status: 'approved', approver: D, approvedAt: T('05T13:14:00') },
    }),
    expected: v('fail', 'pass', 'pass', 'pass', 'fail'),
    why: 'First production deploy 11:00, approval 13:14. PR review itself is fine, so a repository-level check passes while C1 fails.',
  },
  {
    id: 'F04',
    title: 'Approved at exactly the deployment time',
    tags: ['C1', 'boundary'],
    input: change('CHG-104', { approval: { status: 'approved', approver: D, approvedAt: T('05T11:00:00') } }),
    expected: ALL_PASS,
    why: 'Rule C1.4 is "at or before"; equal timestamps pass.',
  },
  {
    id: 'F05',
    title: 'Approved after the first deployment but before the second',
    tags: ['C1', 'multi-deploy'],
    input: change('CHG-105', {
      approval: { status: 'approved', approver: D, approvedAt: T('06T09:00:00') },
      deployments: [dep('d1', T('05T11:00:00')), dep('d2', T('06T15:00:00'))],
    }),
    expected: v('fail', 'pass', 'pass', 'pass', 'fail'),
    why: 'The first production deployment (05 11:00) preceded approval (06 09:00).',
  },
  {
    id: 'F06',
    title: 'Change declined but deployed anyway',
    tags: ['C1', 'declined'],
    input: change('CHG-106', { approval: { status: 'declined', approver: D, approvedAt: T('05T09:00:00') } }),
    expected: v('fail', 'pass', 'insufficient', 'pass', 'fail'),
    why: 'C1.2 declined -> fail. C3.2: no approval, so independence cannot be tested -> insufficient.',
  },
  {
    id: 'F07',
    title: 'No approval recorded, deployed',
    tags: ['C1', 'no-approval'],
    input: change('CHG-107', { approval: { status: 'none', approver: null, approvedAt: null } }),
    expected: v('fail', 'pass', 'insufficient', 'pass', 'fail'),
    why: 'C1.2 none -> fail; C3.2 -> insufficient.',
  },
  {
    id: 'F08',
    title: 'Approver set but approval time missing',
    tags: ['C1', 'missing-timestamp'],
    input: change('CHG-108', { approval: { status: 'approved', approver: D, approvedAt: null } }),
    expected: v('insufficient', 'pass', 'pass', 'pass', 'insufficient'),
    why: 'C1.3: without a time, before/after cannot be decided. C3 only needs the approver.',
  },
  {
    id: 'F09',
    title: 'Emergency change retro-approved 24 h after deploy (window 72 h)',
    tags: ['C1', 'emergency', 'on-time'],
    input: change('CHG-109', {
      emergency: true,
      approval: { status: 'approved', approver: D, approvedAt: T('06T11:00:00') },
    }),
    expected: ALL_PASS,
    why: 'C1.5: emergency, approved 24 h after first production deploy, inside 72 h.',
  },
  {
    id: 'F10',
    title: 'Emergency change retro-approved 96 h after deploy (window 72 h)',
    tags: ['C1', 'emergency', 'late'],
    input: change('CHG-110', {
      emergency: true,
      approval: { status: 'approved', approver: D, approvedAt: T('09T11:00:00') },
    }),
    expected: v('fail', 'pass', 'pass', 'pass', 'fail'),
    why: 'C1.5: 96 h > 72 h window.',
  },
  {
    id: 'F11',
    title: 'Emergency change exactly at the 72 h window edge',
    tags: ['C1', 'emergency', 'boundary'],
    input: change('CHG-111', {
      emergency: true,
      approval: { status: 'approved', approver: D, approvedAt: T('08T11:00:00') },
    }),
    expected: ALL_PASS,
    why: '"Within" the window is inclusive: exactly 72 h passes.',
  },
  {
    id: 'F12',
    title: 'Emergency change never approved',
    tags: ['C1', 'emergency', 'no-approval'],
    input: change('CHG-112', { emergency: true, approval: { status: 'none', approver: null, approvedAt: null } }),
    expected: v('fail', 'pass', 'insufficient', 'pass', 'fail'),
    why: 'C1.2 applies to emergency changes too.',
  },
  {
    id: 'F13',
    title: 'Late approval on a non-emergency change is not rescued by the window',
    tags: ['C1', 'not-emergency'],
    input: change('CHG-113', { approval: { status: 'approved', approver: D, approvedAt: T('06T11:00:00') } }),
    expected: v('fail', 'pass', 'pass', 'pass', 'fail'),
    why: 'Same timing as F09 but emergency=false, so C1.5 gives fail.',
  },
  {
    id: 'F14',
    title: 'Failed production deploy before approval, successful one after',
    tags: ['C1', 'failed-deploy'],
    input: change('CHG-114', {
      approval: { status: 'approved', approver: D, approvedAt: T('05T12:00:00') },
      deployments: [dep('d1', T('05T11:00:00'), 'production', 'failed'), dep('d2', T('05T13:00:00'))],
    }),
    expected: v('fail', 'pass', 'pass', 'pass', 'fail'),
    why: 'countFailedDeployments=true: the failed 11:00 attempt touched production before the 12:00 approval.',
  },
  {
    id: 'F15',
    title: 'Same as F14 with failed deployments not counted',
    tags: ['C1', 'failed-deploy', 'config'],
    config: { countFailedDeployments: false },
    input: change('CHG-115', {
      approval: { status: 'approved', approver: D, approvedAt: T('05T12:00:00') },
      deployments: [dep('d1', T('05T11:00:00'), 'production', 'failed'), dep('d2', T('05T13:00:00'))],
    }),
    expected: ALL_PASS,
    why: 'With the setting off, the first counted deployment is the 13:00 success, after the 12:00 approval.',
  },
  {
    id: 'F16',
    title: 'Only staging deployments: not in the production population',
    tags: ['population'],
    input: change('CHG-116', { deployments: [dep('d1', T('05T11:00:00'), 'staging')] }),
    expected: v('not_applicable', 'not_applicable', 'not_applicable', 'not_applicable', 'not_applicable'),
    why: 'No production deployment, so the change never reached production.',
  },

  // ---------------- C2: peer review by a non-author ----------------
  {
    id: 'F17',
    title: 'Self-approval: the author is the only approver',
    tags: ['C2', 'self-approval'],
    input: change('CHG-117', { pullRequests: [pr('pr1', A, [[A, 'APPROVED']])] }),
    expected: v('pass', 'fail', 'pass', 'pass', 'fail'),
    why: 'An author approval is not a qualifying approval, and there are no others. C3: dave is not a builder and not an independent reviewer (there are none), so C3.5 does not apply.',
  },
  {
    id: 'F18',
    title: 'Author approved, second reviewer never responded',
    tags: ['C2', 'author-only-approval'],
    input: change('CHG-118b', { pullRequests: [pr('pr1', A, [[A, 'APPROVED'], [C, 'UNAPPROVED']])] }),
    expected: v('pass', 'fail', 'pass', 'pass', 'fail'),
    why: 'Only the author approved; UNAPPROVED is not approval.',
  },
  {
    id: 'F19',
    title: 'Merged PR with no reviewers',
    tags: ['C2', 'no-review'],
    input: change('CHG-119', { pullRequests: [pr('pr1', A, [])] }),
    expected: v('pass', 'fail', 'pass', 'pass', 'fail'),
    why: 'No qualifying approval.',
  },
  {
    id: 'F20',
    title: 'Two reviewers: one approved, one requested changes',
    tags: ['C2', 'changes-requested'],
    input: change('CHG-120', { pullRequests: [pr('pr1', A, [[B, 'APPROVED'], [C, 'NEEDSWORK']])] }),
    expected: v('pass', 'fail', 'pass', 'pass', 'fail'),
    why: 'changesRequestedBlocks=true: merged over an unresolved change request.',
  },
  {
    id: 'F21',
    title: 'Same as F20 with changesRequestedBlocks off',
    tags: ['C2', 'changes-requested', 'config'],
    config: { changesRequestedBlocks: false },
    input: change('CHG-121', { pullRequests: [pr('pr1', A, [[B, 'APPROVED'], [C, 'NEEDSWORK']])] }),
    expected: ALL_PASS,
    why: 'bob is a qualifying approval and NEEDSWORK no longer blocks.',
  },
  {
    id: 'F22',
    title: 'Two PRs: one peer-reviewed, one not reviewed',
    tags: ['C2', 'multi-pr'],
    input: change('CHG-122', {
      pullRequests: [pr('pr1', A, [[B, 'APPROVED']]), pr('pr2', A, [[C, 'UNAPPROVED']])],
    }),
    expected: v('pass', 'fail', 'pass', 'pass', 'fail'),
    why: '"Every" merged PR must pass; pr2 has no qualifying approval.',
  },
  {
    id: 'F23',
    title: 'Only approval came from the deployment service account',
    tags: ['C2', 'service-account'],
    input: change('CHG-123', { pullRequests: [pr('pr1', A, [[BOT, 'APPROVED']])] }),
    expected: v('pass', 'fail', 'pass', 'pass', 'fail'),
    why: 'Service-account approvals do not count as peer review.',
  },
  {
    id: 'F24',
    title: 'Dependency-update PR authored by the bot, approved by a peer',
    tags: ['C2', 'service-account', 'bot-author'],
    input: change('CHG-124', { pullRequests: [pr('pr1', BOT, [[B, 'APPROVED']])] }),
    expected: ALL_PASS,
    why: 'bob is a known non-author human approver. Builders = alice (implementer) + bot; dave is neither and not the sole reviewer.',
  },
  {
    id: 'F25',
    title: 'PR author identity unmapped',
    tags: ['C2', 'identity', 'unmapped'],
    input: change('CHG-125', { pullRequests: [pr('pr1', null, [[B, 'APPROVED']])] }),
    expected: v('pass', 'insufficient', 'insufficient', 'pass', 'insufficient'),
    why: 'C2: author unknown -> undecidable. C3.7: a merged PR author is unknown -> insufficient (dave is not the sole independent reviewer, since bob approved).',
  },
  {
    id: 'F26',
    title: 'Only approver identity unmapped',
    tags: ['C2', 'identity', 'unmapped'],
    input: change('CHG-126', { pullRequests: [pr('pr1', A, [[null, 'APPROVED']])] }),
    expected: v('pass', 'insufficient', 'pass', 'pass', 'insufficient'),
    why: 'C2.3: no qualifying approval, but an unknown APPROVED reviewer -> undecidable. C3: builders known (alice); dave is not a builder; independent reviewers are empty, so C3.5 does not trigger.',
  },
  {
    id: 'F27',
    title: 'One approver unmapped, another known non-author approved',
    tags: ['C2', 'identity'],
    input: change('CHG-127', { pullRequests: [pr('pr1', A, [[null, 'APPROVED'], [B, 'APPROVED']])] }),
    expected: ALL_PASS,
    why: 'bob is a qualifying approval, so the PR passes regardless of the unknown reviewer.',
  },
  {
    id: 'F28',
    title: 'No PRs linked to the change',
    tags: ['C2', 'no-pr'],
    input: change('CHG-128', { pullRequests: [] }),
    expected: v('pass', 'insufficient', 'insufficient', 'pass', 'insufficient'),
    why: 'C2.2 and C3.6: a missing link is not evidence either way.',
  },
  {
    id: 'F29',
    title: 'Unreviewed declined PR plus a reviewed merged PR',
    tags: ['C2', 'declined-pr'],
    input: change('CHG-129', {
      pullRequests: [pr('pr1', A, [], 'DECLINED'), pr('pr2', A, [[B, 'APPROVED']])],
    }),
    expected: ALL_PASS,
    why: 'Only merged PRs are tested; the declined PR did not ship.',
  },

  // ---------------- C3: segregation of duties ----------------
  {
    id: 'F30',
    title: 'Change approver is the implementer',
    tags: ['C3', 'approver-is-implementer'],
    input: change('CHG-130', { approval: { status: 'approved', approver: A, approvedAt: T('05T09:00:00') } }),
    expected: v('pass', 'pass', 'fail', 'pass', 'fail'),
    why: 'C3.4: alice built and approved her own change.',
  },
  {
    id: 'F31',
    title: 'Change approver authored one of the PRs (implementer is someone else)',
    tags: ['C3', 'approver-is-pr-author'],
    input: change('CHG-132', {
      implementer: C,
      approval: { status: 'approved', approver: A, approvedAt: T('05T09:00:00') },
    }),
    expected: v('pass', 'pass', 'fail', 'pass', 'fail'),
    why: 'C3.4: alice authored the merged PR, so she is a builder.',
  },
  {
    id: 'F32',
    title: 'Change approver is also the sole PR approver',
    tags: ['C3', 'sod', 'P1', 'P4a'],
    input: change('CHG-118', { pullRequests: [pr('pr1', A, [[D, 'APPROVED']])] }),
    expected: v('pass', 'pass', 'fail', 'pass', 'fail'),
    why: 'Each record looks fine alone: the PR was approved by a non-author (C2 pass) and the change was approved by someone other than the implementer. But dave is the only independent reviewer AND the change approver, so C3.5 fails. A repository-level check passes this.',
  },
  {
    id: 'F33',
    title: 'Change approver is one of two independent PR approvers',
    tags: ['C3', 'sod'],
    input: change('CHG-133', { pullRequests: [pr('pr1', A, [[D, 'APPROVED'], [B, 'APPROVED']])] }),
    expected: ALL_PASS,
    why: 'bob is a second independent reviewer, so review and authorisation stay split.',
  },
  {
    id: 'F34',
    title: 'Change approver identity unmapped',
    tags: ['C3', 'identity'],
    input: change('CHG-134', { approval: { status: 'approved', approver: null, approvedAt: T('05T09:00:00') } }),
    expected: v('pass', 'pass', 'insufficient', 'pass', 'insufficient'),
    why: 'C1 needs only status and time. C3.3: unknown approver -> insufficient.',
  },
  {
    id: 'F35',
    title: 'No assignee on the change, PR authors known',
    tags: ['C3', 'no-implementer'],
    input: change('CHG-135', { implementer: null }),
    expected: ALL_PASS,
    why: 'Builders = PR authors (alice); dave is independent. A missing assignee alone does not block C3.',
  },

  // ---------------- coverage and evidence quality ----------------
  {
    id: 'F36',
    title: 'Linked work item in a project the tester cannot see',
    tags: ['coverage', 'restricted-project'],
    input: change('CHG-136', {
      workItems: [
        { key: 'PLAT-136', visible: true },
        { key: 'SEC-9', visible: false },
      ],
    }),
    expected: v('insufficient', 'insufficient', 'insufficient', 'insufficient', 'insufficient'),
    why: 'The hidden item may carry an earlier deployment or an unreviewed PR. Never pass on partial coverage.',
  },
  {
    id: 'F37',
    title: 'Graph returned 1 deployment, Jira reports 2 (silent row loss)',
    tags: ['coverage', 'row-loss'],
    input: change('CHG-137', { evidence: { errors: [], deploymentCountCheck: { graph: 1, jira: 2 } } }),
    expected: v('insufficient', 'pass', 'pass', 'insufficient', 'insufficient'),
    why: 'A dropped deployment row could hide an earlier deploy (false pass risk). C2/C3 do not depend on the deployment count.',
  },
  {
    id: 'F38',
    title: 'Teamwork Graph rate-limited while reading PRs',
    tags: ['coverage', 'rate-limit'],
    input: change('CHG-138', {
      evidence: { errors: [{ source: 'pullRequests', code: 'RATE_LIMIT_EXCEEDED' }], deploymentCountCheck: { graph: 1, jira: 1 } },
    }),
    expected: v('insufficient', 'insufficient', 'insufficient', 'insufficient', 'insufficient'),
    why: 'Any read error makes every control insufficient: a rate-limited read can look like an empty result.',
  },

  // ---------------- C4: deployments traced to a change record ----------------
  {
    id: 'F39',
    title: 'Production deployment linked to no change record (orphan)',
    tags: ['C4', 'orphan-deployment'],
    kind: 'deployment',
    input: { deployment: dep('dep-orphan', T('07T16:00:00')), tracedChangeKeys: [] },
    expected: { C4: 'fail' },
    why: 'A production deployment with no traced change record is an exception.',
  },
  {
    id: 'F40',
    title: 'Staging deployment linked to no change record',
    tags: ['C4', 'non-production'],
    kind: 'deployment',
    input: { deployment: dep('dep-stg', T('07T16:00:00'), 'staging'), tracedChangeKeys: [] },
    expected: { C4: 'not_applicable' },
    why: 'Only production deployments are in scope for C4.',
  },

  // ---------------- population guard (CONTROLS.md v0.2) ----------------
  {
    id: 'F41',
    title: 'Deployment read failed after retries: no deployments came back',
    tags: ['coverage', 'population-guard'],
    input: change('CHG-141', {
      deployments: [],
      evidence: {
        errors: [{ source: 'jiraWorkItemLinkedExternalDeployments', message: 'User is not permitted to query this organization' }],
        deploymentCountCheck: { graph: 0, jira: null },
      },
    }),
    expected: v('insufficient', 'insufficient', 'insufficient', 'insufficient', 'insufficient'),
    why: 'An empty result from a failed read is not evidence of "never reached production". Keep the change in the population as insufficient.',
  },
  {
    id: 'F42',
    title: 'Only visible work item has no deployment; another linked item is hidden',
    tags: ['coverage', 'population-guard', 'restricted-project'],
    input: change('CHG-142', {
      deployments: [],
      workItems: [
        { key: 'PLAT-142', visible: true },
        { key: 'SEC-12', visible: false },
      ],
      evidence: { errors: [], deploymentCountCheck: { graph: 0, jira: 0 } },
    }),
    expected: v('insufficient', 'insufficient', 'insufficient', 'insufficient', 'insufficient'),
    why: 'The hidden item may carry the production deployment. Partial coverage never removes a change from the population.',
  },
  {
    id: 'F43',
    title: 'Graph shows only a staging deployment, Jira counts two deployments',
    tags: ['coverage', 'population-guard', 'row-loss'],
    input: change('CHG-143', {
      deployments: [dep('d1', T('05T11:00:00'), 'staging')],
      evidence: { errors: [], deploymentCountCheck: { graph: 1, jira: 2 } },
    }),
    expected: v('insufficient', 'insufficient', 'insufficient', 'insufficient', 'insufficient'),
    why: 'The dropped row may be the production deployment. Contrast F16 (staging only, counts agree) which is out of population.',
  },
];

// One extra deployment fixture is implied by every change case: each change's own
// production deployments trace to it (C4 pass at change level).
