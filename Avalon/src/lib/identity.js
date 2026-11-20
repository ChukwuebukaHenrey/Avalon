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
      ...withKey('authorPerson', personFromDevinfo(pr.author)),
      reviewers: (pr.reviewers || []).map((r) => ({
        user: r.accountId || null,
        ...withKey('person', personFromDevinfo(r)),
        status: String(r.approvalStatus || '').toUpperCase(),
      })),
    });
  }
  return byPr;
}

// `{ [key]: value }` when value is set, else `{}` (keeps engine inputs free of null extras).
export const withKey = (key, value) => (value ? { [key]: value } : {});

// Name/email of a devinfo person who has no accountId (kept for the identity map).
function personFromDevinfo(p) {
  if (!p || p.accountId) return null;
  const out = { externalId: null, name: p.name || null, email: p.email || null };
  return out.name || out.email ? out : null;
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
  if (twgHasIdentity) return { ...pr, identitySource: pr.identitySource || 'graph' };
  const stored = identities && identities.get(pr.pullRequestId);
  if (!stored) return { ...pr, identitySource: 'none' };
  const statuses = (list) => list.map((r) => r.status).sort().join(',');
  if (statuses(stored.reviewers) !== statuses(pr.reviewers)) {
    return { ...pr, identitySource: 'none', identityWarning: 'reviewer statuses differ between graph and devinfo' };
  }
  return { ...pr, author: stored.author, ...withKey('authorPerson', stored.authorPerson), reviewers: stored.reviewers, identitySource: 'devinfo' };
}

// ---------- identity map (settings, brief I1 #3) ----------

/** The strings a person can be matched by: login/external id, email, name. */
const keysOf = (person) =>
  person ? [person.externalId, person.email, person.name].filter(Boolean).map((s) => String(s).trim().toLowerCase()) : [];

/** Builds a lookup from settings `identityMap` rows ({ external, accountId }). */
export function identityIndex(identityMap) {
  const index = new Map();
  for (const row of identityMap || []) {
    if (row && row.external && row.accountId) index.set(String(row.external).trim().toLowerCase(), row.accountId);
  }
  return index;
}

const lookup = (index, person) => {
  for (const k of keysOf(person)) if (index.has(k)) return index.get(k);
  return null;
};

/**
 * Returns a copy of a PR with unmapped people resolved through the identity map.
 * Only fills nulls; a known accountId is never overridden. Marks the PR
 * `identitySource: 'mapping'` when the map supplied anyone.
 */
export function applyIdentityMap(pr, index) {
  if (!index || !index.size) return pr;
  let used = false;
  let author = pr.author;
  if (author == null) {
    author = lookup(index, pr.authorPerson);
    if (author) used = true;
  }
  const reviewers = (pr.reviewers || []).map((r) => {
    if (r.user != null) return r;
    const user = lookup(index, r.person);
    if (!user) return r;
    used = true;
    return { ...r, user };
  });
  return used ? { ...pr, author, reviewers, identitySource: 'mapping' } : pr;
}

/**
 * People on these PRs who still have no Atlassian account, for the settings
 * "unmapped" queue. Returns [{ key, label, role, prIds }] keyed by login/email/name.
 */
export function unmappedPeople(pullRequests) {
  const byKey = new Map();
  const add = (person, role, prId) => {
    const keys = keysOf(person);
    if (!keys.length) return;
    const key = keys[0];
    const entry = byKey.get(key) || { key, label: person.externalId || person.email || person.name, role, prIds: [] };
    if (!entry.prIds.includes(prId)) entry.prIds.push(prId);
    byKey.set(key, entry);
  };
  for (const pr of pullRequests || []) {
    if (pr.author == null) add(pr.authorPerson, 'author', pr.id);
    for (const r of pr.reviewers || []) if (r.user == null) add(r.person, 'reviewer', pr.id);
  }
  return [...byKey.values()];
}
