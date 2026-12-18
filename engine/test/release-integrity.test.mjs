import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cases } from '../fixtures/cases.mjs';
import { evaluateChange } from '../src/evaluate.js';
import { evaluateReleaseIntegrity } from '../src/releaseIntegrity.js';

const A = 'a'.repeat(40);
const B = 'b'.repeat(40);
const SQUASH = 'c'.repeat(40);
const repositoryId = 'example/checkout';
const ref = 'refs/heads/release';
const time = (hhmm) => `2026-10-05T${hhmm}:00Z`;

// Simulate independently recorded Jira history, release approvals and delivery
// receipts. A new sign-off updates the current Jira field but preserves history.
function approve(change, sha, at) {
  const { history, approvals } = change.releaseEvidence;
  const eventId = `event-${history.length + 1}`;
  change.approval.approvedAt = at;
  const event = { eventId, approver: change.approval.approver, at };
  history.push(event);
  approvals.push({ ...event, kind: 'release', key: change.key, repositoryId, ref, sha });
  return eventId;
}

function receipt(change, deployment, sha, approvalEventId) {
  return {
    kind: 'production-success', source: 'synthetic', key: change.key, repositoryId,
    deploymentId: deployment.graphId || deployment.id, approvalEventId, at: deployment.at, sha,
  };
}

function example() {
  const change = structuredClone(cases.find((fx) => fx.id === 'F01').input);
  const bundle = change.releaseEvidence = {
    key: change.key, source: 'synthetic', approvals: [], history: [], receipts: [], pushes: [],
  };
  const approvalId = approve(change, A, time('09:00'));
  const first = change.deployments[0];
  first.graphId = 'deployment-1';
  const firstReceipt = receipt(change, first, A, approvalId);
  bundle.receipts.push(firstReceipt);
  const second = { ...first, id: 'different-local-id', graphId: 'deployment-2', at: time('12:00') };
  function addSecond() {
    change.deployments.push(second);
    change.evidence.deploymentCountCheck = { graph: 2, jira: 2 };
    return receipt(change, second, B, approvalId);
  }
  return {
    change, bundle, first, firstReceipt, firstApproval: bundle.approvals[0], addSecond,
    push: { eventId: 'p1', repositoryId, ref, at: time('10:00'), before: A, after: B },
  };
}

// The original 19 feasibility scenarios. A failed or staging attempt has no
// successful production receipt. A contradictory receipt is tested separately.
const comparisons = [
  ['same release', 'match', () => {}],
  ['extra commit shipped', 'mismatch', ({ firstReceipt }) => { firstReceipt.sha = B; }],
  ['mutable branch only', 'unverified', ({ firstApproval }) => { firstApproval.sha = 'main'; }],
  ['new release approved before deployment', 'match', ({ change, firstReceipt }) => {
    firstReceipt.approvalEventId = approve(change, B, time('10:30'));
    firstReceipt.sha = B;
  }],
  ['no historical evidence', 'unverified', ({ change }) => { delete change.releaseEvidence; }],
  ['missing production SHA', 'unverified', ({ firstReceipt }) => { firstReceipt.sha = null; }],
  ['abbreviated SHA', 'unverified', ({ firstApproval }) => { firstApproval.sha = A.slice(0, 7); }],
  ['wrong repository', 'unverified', ({ firstReceipt }) => { firstReceipt.repositoryId = 'someone/else'; }],
  ['wrong approval instant', 'unverified', ({ firstApproval }) => { firstApproval.at = time('08:00'); }],
  ['unrelated CI deployment', 'unverified', ({ firstReceipt, first }) => { firstReceipt.deploymentId = first.id; }],
  ['conflicting receipts', 'unverified', ({ bundle, firstReceipt }) => { bundle.receipts.push({ ...firstReceipt, sha: B }); }],
  ['PR review only, squash shipped', 'unverified', ({ firstApproval, firstReceipt }) => {
    firstApproval.kind = 'pr-review';
    firstReceipt.sha = SQUASH;
  }],
  ['final squash commit approved', 'match', ({ firstApproval, firstReceipt }) => {
    firstApproval.sha = firstReceipt.sha = SQUASH;
  }],
  ['second deployment changed', 'mismatch', ({ bundle, addSecond }) => { bundle.receipts.push(addSecond()); }],
  ['second deployment lacks evidence', 'unverified', ({ addSecond }) => { addSecond(); }],
  ['hidden work item', 'unverified', ({ change }) => { change.workItems[0].visible = false; }],
  ['failed attempt only', 'not_applicable', ({ first, bundle }) => { first.state = 'failed'; bundle.receipts = []; }],
  ['staging only', 'not_applicable', ({ first, bundle }) => { first.environmentType = 'staging'; bundle.receipts = []; }],
  ['late sign-off for the same commit', 'match', ({ change, firstApproval, bundle }) => {
    firstApproval.at = bundle.history[0].at = change.approval.approvedAt = time('13:14');
  }],
];

for (const [name, expected, arrange] of comparisons) {
  test(`release integrity: ${name}`, () => {
    const context = example();
    arrange(context);
    const before = structuredClone(context.change);
    const { releaseIntegrity, ...existing } = evaluateChange(context.change);
    assert.equal(releaseIntegrity.status, expected);
    assert.deepEqual(context.change, before);
    const { releaseEvidence, ...without } = before;
    const { releaseIntegrity: unmeasured, ...baseline } = evaluateChange(without);
    assert.deepEqual(existing, baseline, 'advisory must leave C1–C4 and overall unchanged');
    if (before.approval.approvedAt === time('13:14')) assert.equal(existing.controls.C1.verdict, 'fail');
  });
}

test('later reapproval cannot erase the mismatch on the first deployment', () => {
  const { change, bundle, firstReceipt, addSecond } = example();
  firstReceipt.sha = B;
  const second = addSecond();
  second.approvalEventId = approve(change, B, time('11:30'));
  bundle.receipts.unshift(second);
  change.deployments.reverse();
  const result = evaluateReleaseIntegrity(change);
  assert.equal(result.status, 'mismatch');
  assert.deepEqual(result.deployments.map((d) => [d.id, d.approvedSha, d.deployedSha, d.status]), [
    ['deployment-1', A, B, 'mismatch'], ['deployment-2', B, B, 'match'],
  ]);
  firstReceipt.approvalEventId = second.approvalEventId;
  assert.equal(evaluateReleaseIntegrity(change).deployments[0].status, 'unverified');
});

test('a confirmed mismatch outranks missing evidence on another deployment', () => {
  const { change, firstReceipt, addSecond } = example();
  firstReceipt.sha = B;
  addSecond();
  const result = evaluateChange(change);
  assert.equal(result.overall, 'pass');
  assert.equal(result.releaseIntegrity.status, 'mismatch');
  assert.deepEqual(result.releaseIntegrity.deployments.map((d) => d.status), ['mismatch', 'unverified']);
  assert.deepEqual(result.releaseIntegrity.pushes, [], 'a mismatch alone does not establish a push');
});

test('push and reversal coexist with a matching deployment', () => {
  const { change, bundle, push } = example();
  const reversal = { ...push, eventId: 'p2', at: time('10:20'), before: B, after: A };
  bundle.pushes = [reversal, push];
  const result = evaluateReleaseIntegrity(change);
  assert.equal(result.status, 'match');
  assert.deepEqual(result.pushes, [push, reversal]);
});

test('only unique, relevant pushes strictly between approval and deployment are shown', () => {
  const { change, bundle, push } = example();
  bundle.pushes = [
    { ref: 'refs/heads/docs' }, { repositoryId: 'other' }, { at: time('09:00') }, { at: time('11:00') },
    { at: time('11:01') }, { before: A, after: A }, { after: 'abc' }, { eventId: 'duplicate' }, { eventId: 'duplicate' },
  ].map((fields, i) => ({ ...push, eventId: `ignored-${i}`, ...fields }));
  bundle.pushes.push(push);
  assert.deepEqual(evaluateReleaseIntegrity(change).pushes, [push]);
  change.workItems[0].visible = false;
  const hidden = evaluateReleaseIntegrity(change);
  assert.deepEqual(hidden.pushes, []);
  assert.equal(hidden.deployments[0].approvedSha, null);
  assert.equal(hidden.deployments[0].deployedSha, null);
});

test('full SHA comparison uses the whole value, ignoring hex case and equivalent timezone offsets', () => {
  const { change, firstApproval, firstReceipt } = example();
  firstApproval.sha = 'A'.repeat(64);
  firstReceipt.sha = 'a'.repeat(64);
  firstReceipt.at = '2026-10-05T12:00:00+01:00';
  assert.equal(evaluateReleaseIntegrity(change).status, 'match');
  firstReceipt.sha = 'a'.repeat(63) + 'b';
  assert.equal(evaluateReleaseIntegrity(change).status, 'mismatch');
});

test('configured production types and fallback deployment IDs are respected', () => {
  const { change, first, firstReceipt } = example();
  first.environmentType = 'LIVE';
  delete first.graphId;
  firstReceipt.deploymentId = first.id;
  const result = evaluateChange(change, { productionEnvironmentTypes: ['live'] });
  assert.equal(result.releaseIntegrity.status, 'match');
  assert.equal(result.releaseIntegrity.deployments[0].id, first.id);
});

for (const [name, arrange] of [
  ['read error', ({ change }) => { change.evidence.errors.push({ code: 'RATE_LIMIT' }); }],
  ['deployment count disagreement', ({ change }) => { change.evidence.deploymentCountCheck.jira = 2; }],
  ['receipt for a missing deployment', ({ bundle, firstReceipt }) => { bundle.receipts.push({ ...firstReceipt, deploymentId: 'absent' }); }],
  ['production receipt conflicts with failed attempt', ({ first }) => { first.state = 'failed'; }],
  ['duplicate deployment ID', ({ change, first }) => { change.deployments.push({ ...first }); }],
  ['missing production state on another row', ({ addSecond, change }) => { addSecond(); delete change.deployments[1].state; }],
  ['missing environment on another row', ({ addSecond, change }) => { addSecond(); delete change.deployments[1].environmentType; }],
  ['missing history', ({ bundle }) => { bundle.history = []; }],
  ['unknown source', ({ bundle }) => { bundle.source = 'untrusted'; }],
  ['unrelated change', ({ firstReceipt }) => { firstReceipt.key = 'CHG-999'; }],
  ['duplicate snapshot', ({ bundle, firstApproval }) => { bundle.approvals.push({ ...firstApproval }); }],
  ['different approver', ({ firstApproval }) => { firstApproval.approver = 'other'; }],
  ['duplicate history event', ({ bundle }) => { bundle.history.push({ ...bundle.history[0] }); }],
  ['ambiguous same-time sign-offs', ({ change }) => { approve(change, B, time('09:00')); }],
  ['superseded approval', ({ change }) => { approve(change, B, time('10:30')); }],
  ['approval cleared', ({ bundle }) => { bundle.history.push({ eventId: 'cleared', approver: null, at: time('10:30') }); }],
  ['missing timezone', ({ firstReceipt }) => { firstReceipt.at = '2026-10-05T11:00:00'; }],
  ['zero SHA', ({ firstApproval }) => { firstApproval.sha = '0'.repeat(40); }],
  ['different hash formats', ({ firstReceipt }) => { firstReceipt.sha = 'a'.repeat(64); }],
]) {
  test(`release integrity cannot verify ${name}`, () => {
    const context = example();
    arrange(context);
    assert.equal(evaluateReleaseIntegrity(context.change).status, 'unverified');
  });
}
