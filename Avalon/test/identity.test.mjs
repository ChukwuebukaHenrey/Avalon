// Unit tests for filling null TWG identities from Jira's devinfo store.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { identitiesFromRepository, applyIdentities } from '../src/lib/identity.js';

const repo = {
  pullRequests: [
    {
      id: 'pr-1',
      author: { accountId: 'alice' },
      reviewers: [
        { accountId: 'bob', approvalStatus: 'APPROVED' },
        { accountId: 'carol', approvalStatus: 'NEEDSWORK' },
      ],
    },
    { id: 'pr-email', author: {}, reviewers: [{ approvalStatus: 'APPROVED' }] },
  ],
};
const twgPr = (over = {}) => ({
  id: '#pr-1',
  pullRequestId: 'pr-1',
  status: 'MERGED',
  author: null,
  reviewers: [
    { user: null, status: 'NEEDSWORK' },
    { user: null, status: 'APPROVED' },
  ],
  ...over,
});

test('fills author and reviewers from devinfo when TWG has none', () => {
  const pr = applyIdentities(twgPr(), identitiesFromRepository(repo));
  assert.equal(pr.identitySource, 'devinfo');
  assert.equal(pr.author, 'alice');
  assert.deepEqual(pr.reviewers.map((r) => r.user).sort(), ['bob', 'carol']);
});

test('keeps TWG identities when present', () => {
  const pr = applyIdentities(twgPr({ author: 'zed' }), identitiesFromRepository(repo));
  assert.equal(pr.identitySource, 'graph');
  assert.equal(pr.author, 'zed');
});

test('leaves PR unmapped when devinfo has no record', () => {
  const pr = applyIdentities(twgPr({ pullRequestId: 'pr-x' }), identitiesFromRepository(repo));
  assert.equal(pr.identitySource, 'none');
  assert.equal(pr.author, null);
});

test('refuses to join when reviewer statuses differ', () => {
  const pr = applyIdentities(twgPr({ reviewers: [{ user: null, status: 'APPROVED' }] }), identitiesFromRepository(repo));
  assert.equal(pr.identitySource, 'none');
  assert.ok(pr.identityWarning);
});

test('email-only devinfo identities stay null', () => {
  const pr = applyIdentities(
    twgPr({ pullRequestId: 'pr-email', reviewers: [{ user: null, status: 'APPROVED' }] }),
    identitiesFromRepository(repo),
  );
  assert.equal(pr.identitySource, 'devinfo');
  assert.equal(pr.author, null);
  assert.equal(pr.reviewers[0].user, null);
});
