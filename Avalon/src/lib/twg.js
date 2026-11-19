// Teamwork Graph (TWG) client for Avalon.
//
// Ported from spike/src/twg.js. The spike discovered the schema by introspection;
// the selections below are the fields it confirmed (spike/logs/SPIKE-RESULTS.md §2).
//
// Facts this file relies on:
// - requestTeamworkGraph exists only on api.asUser(). It works from a UI resolver
//   but NOT from inside a Rovo action ("User is not permitted to query this
//   organization", HANDOFF §5 #6). So only page-driven resolvers call this file;
//   actions and MCP tools read stored results instead.
// - Operation names must be `avalon_<operation>` with the operation >= 4 chars,
//   or the call returns HTTP 200 with a DataFetchingException.
// - Some failures come back as HTTP 200 with `errors` in the body, so every call
//   reports ok/errors explicitly and an empty list is never assumed to be "none".
// - Curated queries return at most 25 rows per page.
// - PR `author` and `reviewers[].user` come back null for app-submitted data;
//   identities are filled in later from Jira's devinfo store (see devinfo.js).
import api from '@forge/api';

const OP_PREFIX = 'avalon_';
const TRANSIENT = /RATE_LIMIT|THROTTL|429|502|503|504/i;
const PAGE_SIZE = 25;
const MAX_PAGES = 10;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Runs one TWG query as the current user, retrying transient failures
 * (rate limits, gateway errors, thrown network errors) up to 4 times.
 *
 * @param {string} opName   operation name without the `avalon_` prefix (>= 4 chars)
 * @param {string} query    GraphQL text starting with `query OP`; OP is renamed
 * @param {object} variables
 * @returns {Promise<{ok, status, latencyMs, data, errors}>}
 */
export async function twg(opName, query, variables = {}) {
  const operationName = `${OP_PREFIX}${opName}`;
  const text = query.replace(/^\s*query\s+OP\b/, `query ${operationName}`);
  for (let attempt = 0; ; attempt++) {
    const started = Date.now();
    let status = null;
    let body = null;
    let thrown = null;
    try {
      const res = await api.asUser().requestTeamworkGraph(text, variables, operationName);
      // On the backend this is a fetch-like Response.
      if (res && typeof res.json === 'function') {
        status = res.status;
        body = await res.json();
      } else {
        status = 200;
        body = res;
      }
    } catch (e) {
      thrown = String(e && e.message ? e.message : e);
    }
    const errors = (body && body.errors) || null;
    const errText = JSON.stringify(errors || '') + (thrown || '') + String(status);
    const transient = thrown != null || TRANSIENT.test(errText);
    if (!transient || attempt === 3) {
      return {
        operationName,
        ok: !thrown && status === 200 && !errors && body != null && body.data != null,
        status,
        latencyMs: Date.now() - started,
        attempts: attempt + 1,
        data: body ? body.data : null,
        errors: errors || (thrown ? [{ message: thrown }] : null),
      };
    }
    // Exponential backoff with jitter: ~200 ms, 400 ms, 800 ms.
    await sleep(Math.min(1200, 200 * 2 ** attempt) + Math.floor(Math.random() * 250));
  }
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

const DEPLOYMENT_SELECTION = `__typename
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
    reviewers: (node.reviewers || []).map((r) => ({
      user: accountIdOf(r.user),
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
