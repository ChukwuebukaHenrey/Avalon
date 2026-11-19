// Fills PR identities that the Teamwork Graph leaves null.
//
// Background (HANDOFF §3 #2): TWG returns `author: null` and every
// `reviewers[].user: null` for app-submitted dev info. Jira's devinfo store
// keeps the accountIds, and `GET /rest/devinfo/0.10/repository/{repoId}` (as the
// app) returns them, but only for repositories this app submitted itself.
// For third-party data the identity-mapping table (brief I1 #3) is the fallback;
// otherwise C2/C3 report `insufficient`.
//
// Pure functions with no Forge imports, so they can be unit-tested with Node.

/**
 * Indexes one devinfo repository response by pull-request id.
 * @returns {Map<string, {author: string|null, reviewers: {user: string|null, status: string}[]}>}
 */
export function identitiesFromRepository(repository) {
  const byPr = new Map();
  for (const pr of (repository && repository.pullRequests) || []) {
    byPr.set(pr.id, {
      author: (pr.author && pr.author.accountId) || null,
      reviewers: (pr.reviewers || []).map((r) => ({
        user: r.accountId || null,
        status: String(r.approvalStatus || '').toUpperCase(),
      })),
    });
  }
  return byPr;
}

/**
 * Returns a copy of an engine-shaped PR with identities filled from devinfo.
 *
 * TWG and devinfo don't share reviewer ids, so reviewers can't be joined one by
 * one. When TWG has no identities at all, the devinfo reviewer list replaces the
 * TWG list, but only if both lists have the same multiset of approval statuses
 * (a cheap check that they describe the same review). Otherwise the PR is left
 * as is and flagged, and the engine reports the gap as `insufficient`.
 */
export function applyIdentities(pr, identities) {
  const twgHasIdentity = pr.author != null || pr.reviewers.some((r) => r.user != null);
  if (twgHasIdentity) return { ...pr, identitySource: 'graph' };
  const stored = identities && identities.get(pr.pullRequestId);
  if (!stored) return { ...pr, identitySource: 'none' };
  const statuses = (list) => list.map((r) => r.status).sort().join(',');
  if (statuses(stored.reviewers) !== statuses(pr.reviewers)) {
    return { ...pr, identitySource: 'none', identityWarning: 'reviewer statuses differ between graph and devinfo' };
  }
  return { ...pr, author: stored.author, reviewers: stored.reviewers, identitySource: 'devinfo' };
}
