// Deployment-side C4: production deployments in the period that trace to no
// change record ("orphan deployments", CONTROLS.md C4 per deployment; fixtures
// F39/F40). Page-driven like the change run, because the deployment details
// come from the Teamwork Graph, which works only as the user from UI resolvers.
//
// 1. At run start: JQL finds work items in the deployment scope that have any
//    deployment (`deploymentEnvironmentType IS NOT EMPTY`; Jira's value filter
//    is not reliable, so environment and time come from the graph).
// 2. Per candidate (runStep): a work item linked to an issue that matches the
//    change-record JQL is traced (its deployments are tested per change).
//    Otherwise its deployments are read from the graph, and each one in the
//    period goes through the engine's evaluateDeployment: production → fail
//    (orphan), other environments → not_applicable.
//
// Limit (stated on the workpaper): a deployment no tool reported to Jira, or one
// on a work item outside the deployment scope, is invisible.
import api, { route } from '@forge/api';
import { call, jsonRequest } from './http.js';
import { fetchLinked, toEngineDeployment, workItemAri, DEPLOYMENT_SELECTION } from './twg.js';
import { evaluateDeployment } from '../engine/evaluate.js';
import { RELEASE_CHECK, DEPLOYMENT_JQL, checkSeedState } from './demoScope.js';

export const MAX_CANDIDATES = 1000;
const PAGE_SIZE = 100;

/** Jira can omit Forge deployments from its JQL index even when the graph
 * already sees them. Only the isolated, fixed seed has a submission ledger. */
export function candidateJql(scopeJql) {
  const scope = String(scopeJql || '').trim();
  if (!scope) throw new Error('The deployment scope JQL is not configured (Avalon settings → Scope).');
  if (RELEASE_CHECK) {
    if (scope !== DEPLOYMENT_JQL) throw new Error('Unexpected Release Check deployment scope.');
    return `(${scope}) ORDER BY key ASC`;
  }
  return `(${scope}) AND deploymentEnvironmentType IS NOT EMPTY ORDER BY key ASC`;
}

// Every submitted scenario includes a deployment. The ledger identifies
// candidate work items only. Links and verdicts still come from live reads.
function submittedWorkItems(seed, visible) {
  checkSeedState(seed);
  const submitted = Object.values(seed?.cases || {}).filter((r) => r.submitted && !r.skipped);
  const byKey = new Map(submitted.map((r) => [r.workKey, r.workId]));
  const rows = visible.filter((r) => byKey.has(r.key) && byKey.get(r.key) === r.id);
  if (!submitted.length || rows.length !== submitted.length ||
      new Set(rows.map((r) => r.id)).size !== submitted.length || byKey.size !== submitted.length) {
    throw new Error('Cannot verify the complete set of submitted Release Check work items. Check demo setup, visibility and Jira indexing.');
  }
  return rows;
}

/** Keys of issues linked to `issue` (both directions), from its issuelinks field. Pure. */
export function linkedKeys(issuelinks) {
  return [...new Set((issuelinks || []).map((l) => (l.inwardIssue || l.outwardIssue || {}).key).filter(Boolean))];
}

/** True when `at` (ISO or ms) falls in [start, end) of a period of YYYY-MM-DD dates. Pure. */
export function inPeriod(at, period) {
  const t = typeof at === 'number' ? at : Date.parse(at);
  if (!Number.isFinite(t)) return false;
  return t >= Date.parse(`${period.start}T00:00:00Z`) && t < Date.parse(`${period.end}T00:00:00Z`);
}

/**
 * Evaluates one untraced work item's deployments for the period. Pure.
 * Returns rows { id, name, environmentType, state, at, verdict, reason }.
 */
export function evaluateUntraced(deployments, period, config) {
  return (deployments || [])
    .filter((d) => inPeriod(d.at, period))
    .map((d) => {
      const r = evaluateDeployment({ deployment: d, tracedChangeKeys: [] }, config);
      return { id: d.id, name: d.name || d.id, environmentType: d.environmentType, state: d.state, at: d.at, url: d.url || null, verdict: r.C4.verdict, reason: r.C4.reason };
    });
}

/** Summary of a run's deployment candidates (rows from store.runDeployments). Pure. */
export function summarizeDeployments(rows) {
  const list = rows || [];
  const deps = list.filter((r) => r.status === 'done').flatMap((r) => r.deployments || []);
  return {
    candidates: list.length,
    pending: list.filter((r) => r.status === 'pending').length,
    traced: list.filter((r) => r.status === 'traced').length,
    failedToRead: list.filter((r) => r.status === 'error').length,
    untracedWorkItems: list.filter((r) => r.status === 'done').length,
    orphans: deps.filter((d) => d.verdict === 'fail').length,
    nonProduction: deps.filter((d) => d.verdict === 'not_applicable').length,
  };
}

/** Work items with any deployment in the deployment scope: [{ id, key, links: [keys] }]. */
export async function findCandidates(scopeJql, seed = null) {
  const jql = candidateJql(scopeJql);
  const out = [];
  let token = null;
  do {
    const body = { jql, fields: ['summary', 'issuelinks'], maxResults: PAGE_SIZE };
    if (token) body.nextPageToken = token;
    const { body: res } = await call('search deployed work items', api.asUser().requestJira(route`/rest/api/3/search/jql`, jsonRequest('POST', body)));
    for (const i of res.issues || []) out.push({ id: i.id, key: i.key, summary: i.fields && i.fields.summary, links: linkedKeys(i.fields && i.fields.issuelinks) });
    token = res.isLast ? null : res.nextPageToken || null;
  } while (token && out.length < MAX_CANDIDATES);
  if (token) throw new Error(`More than ${MAX_CANDIDATES} deployed work items in the deployment scope; narrow it in Avalon settings.`);
  return { jql, candidates: RELEASE_CHECK ? submittedWorkItems(seed, out) : out };
}

/** Change records (by the change JQL) among `keys`, as the user. */
export async function changeRecordsAmong(changeJql, keys) {
  if (!keys.length) return [];
  const quoted = keys.map((k) => `"${String(k).replace(/"/g, '')}"`).join(', ');
  const jql = `(${changeJql}) AND issuekey in (${quoted})`;
  try {
    const { body } = await call('find linked change records', api.asUser().requestJira(route`/rest/api/3/search/jql`, jsonRequest('POST', { jql, fields: ['summary'], maxResults: 100 })));
    return (body.issues || []).map((i) => i.key);
  } catch (e) {
    // A linked key the user can't see makes `issuekey in` fail as a whole:
    // check one key at a time so a hidden link can't hide a traced one.
    if (keys.length === 1) return [];
    const found = [];
    for (const k of keys) found.push(...(await changeRecordsAmong(changeJql, [k])));
    return found;
  }
}

/** Deployments linked to one work item, from the Teamwork Graph. */
export async function workItemDeployments(cloudId, issueId) {
  const r = await fetchLinked('jiraWorkItemLinkedExternalDeployments', workItemAri(cloudId, issueId), DEPLOYMENT_SELECTION);
  return {
    ok: r.ok,
    errors: r.errors,
    deployments: r.nodes.filter((n) => n.__typename === 'ExternalDeployment').map(toEngineDeployment),
  };
}
