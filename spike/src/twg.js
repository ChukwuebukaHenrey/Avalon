// Teamwork Graph (TWG) client for the spike.
//
// Facts this file relies on (sources in spike/README.md):
// - requestTeamworkGraph exists only on api.asUser(); it never runs as the app.
// - Operation names must look like `<company>_<operation>` (company >= 3 chars,
//   operation >= 4 chars) or the call returns HTTP 200 with a DataFetchingException.
// - Some failures return HTTP 200 with `errors` in the body; a missing scope or a
//   rate limit can look like an empty result. So every call records status,
//   errors, extensions and latency, and "empty" is reported, never assumed.
// - Curated queries page at 25 rows max.
import api from '@forge/api';

const OP_PREFIX = 'avalon_';
const TRANSIENT = /RATE_LIMIT|THROTTL|429|502|503|504/i;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// One TWG call with retry on transient errors. Returns a log-friendly record.
export async function twg(opName, query, variables = {}) {
  const operationName = `${OP_PREFIX}${opName}`;
  const text = query.replace(/^\s*query\s+OP\b/, `query ${operationName}`);
  const attempts = [];
  for (let attempt = 0; attempt < 4; attempt++) {
    const started = Date.now();
    let status = null;
    let body = null;
    let thrown = null;
    try {
      const res = await api.asUser().requestTeamworkGraph(text, variables, operationName);
      // Backend returns a fetch-like Response; the bridge returns { data, errors }.
      if (res && typeof res.json === 'function') {
        status = res.status;
        body = await res.json();
      } else {
        status = 200;
        body = res;
      }
    } catch (e) {
      thrown = String(e && e.stack ? e.stack : e);
    }
    const ms = Date.now() - started;
    const errors = body && body.errors ? body.errors : null;
    attempts.push({ attempt, status, ms, errors, thrown });
    const errText = JSON.stringify(errors || '') + (thrown || '') + String(status);
    const transient = thrown != null || TRANSIENT.test(errText);
    if (!transient || attempt === 3) {
      return {
        operationName,
        variables,
        ok: !thrown && status === 200 && !errors && body && body.data != null,
        status,
        latencyMs: ms,
        attempts,
        data: body ? body.data : null,
        errors,
        extensions: body ? body.extensions : null,
      };
    }
    await sleep(Math.min(1200, 200 * 2 ** attempt) + Math.floor(Math.random() * 250));
  }
  throw new Error('unreachable');
}

export const echo = () => twg('echoTest', 'query OP { echo(myString: "Avalon spike") }');

// ---------- Introspection-driven selection ----------
// The docs do not list the fields of ExternalDeployment or User, and a wrong field
// fails the whole query. So we ask the schema, then select every scalar field
// (two levels deep) of whatever the curated query actually returns.

const TYPE_REF = 'kind name ofType { kind name ofType { kind name ofType { kind name } } }';
const TYPE_Q = `query OP($name: String!) {
  __type(name: $name) {
    name kind
    possibleTypes { name }
    fields { name args { name } type { ${TYPE_REF} } }
  }
}`;

const unwrap = (t) => {
  let cur = t;
  while (cur && (cur.kind === 'NON_NULL' || cur.kind === 'LIST')) cur = cur.ofType;
  return cur || {};
};

export async function introspectType(name, cache, log) {
  if (cache[name] !== undefined) return cache[name];
  const r = await twg('typeInfo', TYPE_Q, { name });
  log.push({ step: `introspect ${name}`, ok: r.ok, latencyMs: r.latencyMs, errors: r.errors });
  cache[name] = r.ok ? r.data.__type : null;
  return cache[name];
}

// Returns the list-field type of `Query.<fieldName>` and the node type(s) it yields.
export async function describeCuratedField(fieldName, cache, log) {
  const q = await introspectType('Query', cache, log);
  if (!q) return null;
  const f = (q.fields || []).find((x) => x.name === fieldName);
  if (!f) return { fieldName, found: false };
  const connName = unwrap(f.type).name;
  const conn = await introspectType(connName, cache, log);
  const edgesField = conn && (conn.fields || []).find((x) => x.name === 'edges');
  const edgeName = edgesField ? unwrap(edgesField.type).name : null;
  const edge = edgeName ? await introspectType(edgeName, cache, log) : null;
  const nodeField = edge && (edge.fields || []).find((x) => x.name === 'node');
  const nodeName = nodeField ? unwrap(nodeField.type).name : null;
  const node = nodeName ? await introspectType(nodeName, cache, log) : null;
  const concrete = node && node.possibleTypes ? node.possibleTypes.map((p) => p.name) : nodeName ? [nodeName] : [];
  return {
    fieldName,
    found: true,
    args: f.args.map((a) => a.name),
    connectionType: connName,
    edgeType: edgeName,
    edgeFields: edge ? edge.fields.map((x) => x.name) : [],
    nodeType: nodeName,
    nodeKind: node ? node.kind : null,
    concreteTypes: concrete,
  };
}

// Build a selection set for a type: all scalar/enum fields without required args,
// and for object/interface/union fields recurse up to `depth`.
export async function buildSelection(typeName, depth, cache, log) {
  const t = await introspectType(typeName, cache, log);
  if (!t) return '__typename';
  if (t.kind === 'UNION' || (t.kind === 'INTERFACE' && t.possibleTypes && t.possibleTypes.length)) {
    if (depth <= 0) return '__typename';
    const parts = ['__typename'];
    for (const p of t.possibleTypes) {
      parts.push(`... on ${p.name} { ${await buildSelection(p.name, depth, cache, log)} }`);
    }
    return parts.join(' ');
  }
  const parts = ['__typename'];
  for (const f of t.fields || []) {
    if ((f.args || []).length) continue; // skip fields with arguments (connections etc.)
    const base = unwrap(f.type);
    if (base.kind === 'SCALAR' || base.kind === 'ENUM') parts.push(f.name);
    else if (depth > 0) parts.push(`${f.name} { ${await buildSelection(base.name, depth - 1, cache, log)} }`);
  }
  return parts.join(' ');
}

// Fallback selections if introspection is disabled: only fields documented on
// the ExternalPullRequest object page. User and deployment fields are unknown.
const FALLBACK_PR = `__typename ... on ExternalPullRequest {
  id displayId title status url createdAt lastUpdatedAt
  author { __typename }
  reviewers { approvalStatus user { __typename } }
}`;
const FALLBACK_DEPLOY = '__typename';

// Page through a curated field for one work item ARI.
export async function fetchLinked(fieldName, ari, nodeSelection, log) {
  const q = `query OP($id: ID!, $first: Int, $after: String) {
    ${fieldName}(id: $id, first: $first, after: $after) {
      edges { node { ${nodeSelection} } }
      pageInfo { hasNextPage endCursor }
    }
  }`;
  const pages = [];
  let after = null;
  for (let i = 0; i < 10; i++) {
    const r = await twg(fieldName.replace(/^jiraWorkItemLinked/, 'linked'), q, { id: ari, first: 25, after });
    pages.push(r);
    const conn = r.data && r.data[fieldName];
    if (!r.ok || !conn || !conn.pageInfo || !conn.pageInfo.hasNextPage) break;
    after = conn.pageInfo.endCursor;
  }
  const nodes = pages.flatMap((p) => ((p.data && p.data[fieldName] && p.data[fieldName].edges) || []).map((e) => e.node));
  return {
    fieldName,
    pages: pages.length,
    ok: pages.every((p) => p.ok),
    totalLatencyMs: pages.reduce((s, p) => s + p.latencyMs, 0),
    nodeCount: nodes.length,
    nodes,
    errors: pages.flatMap((p) => p.errors || []),
    extensions: pages.map((p) => p.extensions).filter(Boolean),
    query: q,
  };
}

export async function queryWorkItem(ari, { introspect = true } = {}) {
  const log = [];
  const cache = {};
  const result = { ari, startedAt: new Date().toISOString(), log };
  result.echo = await echo();

  let prSel = FALLBACK_PR;
  let depSel = FALLBACK_DEPLOY;
  if (introspect) {
    result.prField = await describeCuratedField('jiraWorkItemLinkedExternalPullRequests', cache, log);
    result.deployField = await describeCuratedField('jiraWorkItemLinkedExternalDeployments', cache, log);
    // Depth 3: union -> ExternalPullRequest -> reviewers -> user (AtlassianUser | ThirdPartyUser).
    if (result.prField && result.prField.nodeType) prSel = await buildSelection(result.prField.nodeType, 3, cache, log);
    if (result.deployField && result.deployField.nodeType) depSel = await buildSelection(result.deployField.nodeType, 2, cache, log);
    result.introspection = cache.Query ? 'available' : 'unavailable (used fallback selections)';
  }

  result.pullRequests = await fetchLinked('jiraWorkItemLinkedExternalPullRequests', ari, prSel, log);
  result.deployments = await fetchLinked('jiraWorkItemLinkedExternalDeployments', ari, depSel, log);
  result.finishedAt = new Date().toISOString();
  return result;
}
