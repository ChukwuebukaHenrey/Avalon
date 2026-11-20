// Unit tests for the pure parts of the evidence assembler (src/lib/evidence.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeEvidence, fillIdentities } from '../src/lib/evidence.js';
import { evaluateChange } from '../src/engine/evaluate.js';

const change = {
  key: 'CHG-1',
  implementer: 'impl',
  approval: { status: 'approved', approver: 'appr', approvedAt: '2026-10-01T08:00:00.000Z' },
  emergency: false,
  workItems: [{ id: '1', key: 'PLAT-1', visible: true }, { id: '2', key: 'PLAT-2', visible: true }],
  errors: [],
};
const pr = { id: 'pr-1', graphId: 'g-pr-1', pullRequestId: 'pr-1', repositoryId: 'repo-1', status: 'MERGED', author: null, reviewers: [{ user: null, status: 'APPROVED' }] };
const dep = { id: 'd-1', graphId: 'g-d-1', environmentType: 'production', state: 'successful', at: '2026-10-02T08:00:00.000Z' };

test('a PR and deployment linked to two work items are counted once', () => {
  const m = mergeEvidence(change, [
    { key: 'PLAT-1', pullRequests: [pr], deployments: [dep], errors: [] },
    { key: 'PLAT-2', pullRequests: [pr], deployments: [dep], errors: [] },
  ]);
  assert.equal(m.pullRequests.length, 1);
  assert.equal(m.deployments.length, 1);
  assert.deepEqual(m.evidence.deploymentCountCheck, { graph: 1, jira: null });
});

test('graph read errors are tagged with their work item and make every control insufficient', () => {
  const m = mergeEvidence(change, [
    { key: 'PLAT-1', pullRequests: [], deployments: [dep], errors: [{ source: 'jiraWorkItemLinkedExternalPullRequests', message: 'User is not permitted to query this organization' }] },
  ]);
  assert.equal(m.evidence.errors[0].workItem, 'PLAT-1');
  const r = evaluateChange(m);
  assert.equal(r.overall, 'insufficient');
  for (const v of Object.values(r.controls)) assert.equal(v.verdict, 'insufficient');
});

test('identities are filled from the devinfo repository when the graph has none', () => {
  const repos = new Map([
    ['repo-1', { pullRequests: [{ id: 'pr-1', author: { accountId: 'dev' }, reviewers: [{ accountId: 'rev', approvalStatus: 'APPROVED' }] }] }],
  ]);
  const [filled] = fillIdentities([pr], repos);
  assert.equal(filled.author, 'dev');
  assert.deepEqual(filled.reviewers, [{ user: 'rev', status: 'APPROVED' }]);
  assert.equal(filled.identitySource, 'devinfo');
  const [unknown] = fillIdentities([pr], new Map());
  assert.equal(unknown.identitySource, 'none');
});
