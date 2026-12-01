// Teamwork Graph (TWG) client for Avalon.
//
// Ported from spike/src/twg.js. The spike discovered the schema by introspection;
// the selections below are the fields it confirmed (spike/logs/SPIKE-RESULTS.md §2).
//
// Facts this file relies on:
// - requestTeamworkGraph exists only on api.asUser(). Only page-driven resolvers
//   call this file; actions and MCP tools read stored results instead (design
//   choice: the agent can never compute or override a verdict).
// - "User is not permitted to query this organization" (cypherQueryV2 null) has
//   been seen from both resolvers and actions. It came and went, and cleared
//   after a redeploy (spike/logs/SPIKE-RESULTS.md §3, Tests 3-4), so it is
//   retried like a gateway error. If it outlasts the retries, the call returns
//   ok:false and the change is reported `insufficient`, never pass or fail.
// - Operation names must be `avalon_<operation>` with the operation >= 4 chars,
//   or the call returns HTTP 200 with a DataFetchingException.
// - Some failures come back as HTTP 200 with `errors` in the body, so every call
//   reports ok/errors explicitly and an empty list is never assumed to be "none".
// - Curated queries return at most 25 rows per page.
// - PR `author` and `reviewers[].user` come back null for app-submitted data;
//   identities are filled in later from Jira's devinfo store (see devinfo.js).
import api from '@forge/api';
import { withKey } from './identity.js';

const OP_PREFIX = 'avalon_';
// Errors worth retrying: rate limits, gateway errors, and the intermittent
// TWG permission error described in the header.
const TRANSIENT = /RATE_LIMIT|THROTTL|\b429\b|\b50[234]\b|not permitted to query this organization|cypherQueryV2/i;
const PAGE_SIZE = 25;
const MAX_PAGES = 10;
export const MAX_ATTEMPTS = 6;
// Stop retrying once this much time has passed, so a resolver call stays well
// inside Forge's 25 s invocation limit. A normal call takes about 0.3 s.
export const RETRY_BUDGET_MS = 12000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** True when a failed call is worth retrying. */
export function isTransient({ thrown, status, errors }) {
  if (thrown != null) return true;
  return TRANSIENT.test(JSON.stringify(errors || '') + ' ' + String(status));
}

/** Backoff before retry number `attempt` (0-based): ~0.25, 0.5, 1, 2, 4 s, plus jitter. */
export const backoffMs = (attempt, random = Math.random) =>
  Math.min(4000, 250 * 2 ** attempt) + Math.floor(random() * 250);

/**
 * Calls `callOnce` until it succeeds, fails for a non-transient reason, uses
 * MAX_ATTEMPTS, or would run past RETRY_BUDGET_MS. Pure apart from the
 * injected `callOnce`, `wait` and `now`, so it is unit-tested.
 *
 * @param {() => Promise<{status, body, thrown}>} callOnce
 * @returns {Promise<{ok, status, latencyMs, attempts, data, errors}>}
 */
export async function withRetry(callOnce, { wait = sleep, now = Date.now, random = Math.random } = {}) {
  const t0 = now();
  for (let attempt = 0; ; attempt++) {
    const started = now();
    const { status = null, body = null, thrown = null } = await callOnce();
    const errors = (body && body.errors) || null;
    const ok = !thrown && status === 200 && !errors && body != null && body.data != null;
    const delay = backoffMs(attempt, random);
    const outOfTime = now() - t0 + delay > RETRY_BUDGET_MS;
    if (ok || !isTransient({ thrown, status, errors }) || attempt + 1 >= MAX_ATTEMPTS || outOfTime) {
      return {
        ok,
        status,
        latencyMs: now() - started,
        attempts: attempt + 1,
        data: body ? body.data : null,
        errors: ok ? null : errors || [{ message: thrown || `HTTP ${status}` }],
      };
    }
    await wait(delay);
  }
}

/**
 * Runs one TWG query as the current user, with retries (see withRetry).
 *
 * @param {string} opName   operation name without the `avalon_` prefix (>= 4 chars)
 * @param {string} query    GraphQL text starting with `query OP`; OP is renamed
 * @param {object} variables
 */
export async function twg(opName, query, variables = {}) {
  const operationName = `${OP_PREFIX}${opName}`;
  const text = query.replace(/^\s*query\s+OP\b/, `query ${operationName}`);
  const result = await withRetry(async () => {
    try {
      const res = await api.asUser().requestTeamworkGraph(text, variables, operationName);
      // On the backend this is a fetch-like Response.
      if (res && typeof res.json === 'function') return { status: res.status, body: await res.json() };
      return { status: 200, body: res };
    } catch (e) {
      return { thrown: String(e && e.message ? e.message : e) };
    }
  });
  return { operationName, ...result };
}

// Fields confirmed by the spike. Identity fields are selected even though they
// are null today, so Avalon picks them up if TWG starts resolving them.
const USER_SELECTION = `__typename
  ... on AtlassianUser { accountId name }
  ... on ThirdPartyUser { externalId name }`;

const PR_SELECTION = `__typename
  ... on ExternalPullRequest {
    id pullRequestId repositoryId displayId title status url lastUpdatedAt
    provider { name }
    author { ${USER_SELECTION} }
    reviewers { approvalStatus user { ${USER_SELECTION} } }
  }`;

export const DEPLOYMENT_SELECTION = `__typename
  ... on ExternalDeployment {
    id externalId displayName label state url createdAt lastUpdatedAt
    environment { id displayName type }
    pipeline { id displayName }
    provider { name }
  }`;

/**
 * Pages through one curated "linked to work item" field.
 * Returns the raw nodes plus ok/errors so callers can mark evidence as
 * insufficient instead of silently treating a failed read as "nothing linked".
 */
export async function fetchLinked(fieldName, workItemAri, nodeSelection) {
  const query = `query OP($id: ID!, $first: Int, $after: String) {
    ${fieldName}(id: $id, first: $first, after: $after) {
      edges { node { ${nodeSelection} } }
      pageInfo { hasNextPage endCursor }
    }
  }`;
  const opName = fieldName.replace(/^jiraWorkItemLinked/, 'linked');
  const nodes = [];
  const errors = [];
  let ok = true;
  let latencyMs = 0;
  let after = null;
  let pages = 0;
  for (; pages < MAX_PAGES; ) {
    const r = await twg(opName, query, { id: workItemAri, first: PAGE_SIZE, after });
    pages++;
    latencyMs += r.latencyMs;
    if (!r.ok) {
      ok = false;
      errors.push(...(r.errors || [{ message: `HTTP ${r.status}` }]).map((e) => ({ source: fieldName, ...e })));
      break;
    }
    const conn = r.data[fieldName];
    for (const edge of (conn && conn.edges) || []) nodes.push(edge.node);
    if (!conn || !conn.pageInfo || !conn.pageInfo.hasNextPage) break;
    after = conn.pageInfo.endCursor;
  }
  if (ok && pages === MAX_PAGES && after) {
    ok = false;
    errors.push({ source: fieldName, code: 'TOO_MANY_PAGES', message: `more than ${MAX_PAGES * PAGE_SIZE} linked items` });
  }
  return { ok, nodes, errors, pages, latencyMs };
}

/** ARI of a Jira work item, as TWG expects it. */
export const workItemAri = (cloudId, issueId) => `ari:cloud:jira:${cloudId}:issue/${issueId}`;

/** Maps a TWG user node to an Atlassian accountId, or null if unknown. */
const accountIdOf = (user) => (user && user.__typename === 'AtlassianUser' && user.accountId) || null;

/**
 * Keeps what TWG knows about a person who isn't an Atlassian account (a
 * code-host login or name), so the settings identity map can resolve them.
 */
const personOf = (user) => {
  if (!user || accountIdOf(user)) return null;
  const p = { externalId: user.externalId || null, name: user.name || null, email: user.email || null };
  return p.externalId || p.name || p.email ? p : null;
};

/**
 * Converts a TWG pull-request node to the engine's input shape
 * (engine/CONTROLS.md). `author` and reviewer `user` may be null here; the data
 * layer fills them from Jira's devinfo store where it can.
 */
export function toEnginePullRequest(node) {
  return {
    id: node.displayId || node.pullRequestId || node.id,
    graphId: node.id,
    pullRequestId: node.pullRequestId,
    repositoryId: node.repositoryId,
    title: node.title,
    url: node.url,
    status: String(node.status || '').toUpperCase(),
    updatedAt: node.lastUpdatedAt,
    author: accountIdOf(node.author),
    ...withKey('authorPerson', personOf(node.author)),
    reviewers: (node.reviewers || []).map((r) => ({
      user: accountIdOf(r.user),
      ...withKey('person', personOf(r.user)),
      status: String(r.approvalStatus || '').toUpperCase(),
    })),
  };
}

/** Converts a TWG deployment node to the engine's input shape. */
export function toEngineDeployment(node) {
  return {
    id: node.externalId || node.id,
    graphId: node.id,
    name: node.displayName,
    url: node.url,
    environmentType: String((node.environment && node.environment.type) || '').toLowerCase(),
    environmentName: node.environment && node.environment.displayName,
    pipeline: node.pipeline && node.pipeline.displayName,
    state: String(node.state || '').toLowerCase(),
    at: node.lastUpdatedAt || node.createdAt,
  };
}

/**
 * Reads the PRs and deployments linked to one work item through TWG.
 * Must run as the user from a UI resolver (see header).
 */
export async function fetchWorkItemDevEvidence(cloudId, issueId) {
  const ari = workItemAri(cloudId, issueId);
  const prs = await fetchLinked('jiraWorkItemLinkedExternalPullRequests', ari, PR_SELECTION);
  const deps = await fetchLinked('jiraWorkItemLinkedExternalDeployments', ari, DEPLOYMENT_SELECTION);
  return {
    ari,
    ok: prs.ok && deps.ok,
    pullRequests: prs.nodes.filter((n) => n.__typename === 'ExternalPullRequest').map(toEnginePullRequest),
    deployments: deps.nodes.filter((n) => n.__typename === 'ExternalDeployment').map(toEngineDeployment),
    errors: [...prs.errors, ...deps.errors],
    latencyMs: prs.latencyMs + deps.latencyMs,
  };
}
