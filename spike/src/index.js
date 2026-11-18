import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { seed, jiraStoredEvidence } from './seed';
import { queryWorkItem, twg } from './twg';

// Every result is also written to the function log with a stable prefix, so the
// spike log can be collected with `forge logs` without copying from the browser.
const logResult = (kind, obj) => {
  const line = JSON.stringify({ avalonSpike: kind, at: new Date().toISOString(), ...obj });
  // Forge log lines are truncated around 8 KB; split long payloads into chunks.
  for (let i = 0; i < line.length; i += 7000) {
    console.log(`AVALON_SPIKE ${kind} part ${i / 7000 + 1}/${Math.ceil(line.length / 7000)} ${line.slice(i, i + 7000)}`);
  }
};

const workItemAri = (cloudId, issueId) => `ari:cloud:jira:${cloudId}:issue/${issueId}`;

async function issueId(issueKey) {
  const res = await api.asUser().requestJira(route`/rest/api/3/issue/${issueKey}?fields=summary`);
  if (!res.ok) throw new Error(`Cannot read ${issueKey} as you (HTTP ${res.status})`);
  return (await res.json()).id;
}

const resolver = new Resolver();

resolver.define('seed', async ({ payload, context }) => {
  try {
    const out = await seed({
      projectKey: (payload.projectKey || 'PLAT').trim().toUpperCase(),
      issueKey: payload.issueKey ? payload.issueKey.trim().toUpperCase() : null,
      accountId: context.accountId,
    });
    logResult('seed', out);
    return { ok: true, ...out };
  } catch (e) {
    const out = { ok: false, error: e.message, entry: e.entry || null };
    logResult('seed-error', out);
    return out;
  }
});

resolver.define('query', async ({ payload, context }) => {
  try {
    const key = payload.issueKey.trim().toUpperCase();
    const id = await issueId(key);
    const ari = workItemAri(context.cloudId, id);
    const stored = await jiraStoredEvidence(key);
    const twgResult = await queryWorkItem(ari, { introspect: payload.introspect !== false });
    const seededAt = stored.seed && stored.seed.seededAt;
    const out = {
      ok: true,
      issueKey: key,
      ari,
      queriedAt: new Date().toISOString(),
      secondsSinceSeed: seededAt ? Math.round((Date.now() - Date.parse(seededAt)) / 1000) : null,
      summary: summarise(twgResult, stored),
      jiraStored: stored,
      twg: twgResult,
    };
    logResult('query', out);
    return out;
  } catch (e) {
    const out = { ok: false, error: e.message };
    logResult('query-error', out);
    return out;
  }
});

// Raw query box, for trying field names by hand from the page.
resolver.define('raw', async ({ payload }) => {
  let q = String(payload.query || '').trim();
  q = q.startsWith('{') ? `query OP ${q}` : q.replace(/^query\s*\w*/, 'query OP');
  const r = await twg('rawQuery', q, payload.variables || {});
  logResult('raw', r);
  return r;
});

// What the spike has to answer, computed from the raw results.
function summarise(t, stored) {
  const prs = t.pullRequests.nodes || [];
  const deps = t.deployments.nodes || [];
  const reviewers = prs.flatMap((p) => p.reviewers || []);
  return {
    echoOk: t.echo.ok,
    introspection: t.introspection || 'skipped',
    prNodeType: t.prField && t.prField.nodeType,
    deployNodeType: t.deployField && t.deployField.nodeType,
    prCount: prs.length,
    deploymentCount: deps.length,
    prHasAuthor: prs.some((p) => p.author && Object.keys(p.author).length > 1),
    reviewerCount: reviewers.length,
    reviewerStatuses: reviewers.map((r) => r.approvalStatus || null),
    identityByPr: prs.map((p) => ({
      title: p.title,
      author: p.author ? `${p.author.__typename}:${p.author.accountId || p.author.email || p.author.name || p.author.id}` : null,
      reviewers: (p.reviewers || []).map((r) =>
        r.user ? `${r.approvalStatus}:${r.user.__typename}:${r.user.accountId || r.user.email || r.user.name || r.user.id}` : `${r.approvalStatus}:null`,
      ),
    })),
    deploymentEnvironmentFields: deps.map((d) =>
      Object.fromEntries(Object.entries(d).filter(([k]) => /env|state|status|time|At$|type/i.test(k))),
    ),
    twgErrors: [...t.pullRequests.errors, ...t.deployments.errors],
    twgLatencyMs: { pullRequests: t.pullRequests.totalLatencyMs, deployments: t.deployments.totalLatencyMs },
    jiraHasDeployment: Boolean(stored.deployment),
    jiraHasRepository: Boolean(stored.repository),
  };
}

export const handler = resolver.getDefinitions();

// Rovo action (GET) and MCP tool: linked PR and deployment evidence for one work item.
export async function getChangeEvidence(payload, context) {
  const key = String(payload.changeKey || payload.issueKey || '').trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9_]+-\d+$/.test(key)) return { error: 'changeKey must look like ABC-123' };
  // In Rovo Chat without a page open, payload.context may carry no cloudId.
  // Fall back to the function context, then to the install context ARI
  // (ari:cloud:jira::site/<cloudId>).
  const installCloudId = String((context && context.installContext) || '').split('/').pop() || null;
  const cloudId = (payload.context && payload.context.cloudId) || (context && context.cloudId) || installCloudId;
  const id = await issueId(key);
  const ari = workItemAri(cloudId, id);
  const t = await queryWorkItem(ari, { introspect: false });
  const out = {
    changeKey: key,
    pullRequests: t.pullRequests.nodes.map((p) => ({
      title: p.title,
      status: p.status,
      url: p.url,
      reviewers: (p.reviewers || []).map((r) => ({ approvalStatus: r.approvalStatus, userType: r.user && r.user.__typename })),
    })),
    deploymentCount: t.deployments.nodeCount,
    errors: [...t.pullRequests.errors, ...t.deployments.errors].map((e) => e.message),
  };
  logResult('action', {
    payloadKeys: Object.keys(payload || {}),
    payloadContextKeys: Object.keys((payload && payload.context) || {}),
    contextKeys: Object.keys(context || {}),
    installContext: context && context.installContext,
    ari,
    out,
  });
  return out;
}
