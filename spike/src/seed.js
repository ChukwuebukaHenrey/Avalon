// Seeder for the spike: one Jira work item, one PR (author A; reviewer B approved;
// reviewer C requested changes) and one successful production deployment, all
// linked to that work item through Jira's dev-info and deployments APIs.
import api, { route } from '@forge/api';

export const SEED_LABEL = 'avalon-spike';
export const PROPERTY_KEY = 'avalon-spike';
const REPO_ID = 'avalon-spike-payments-service';
const PIPELINE_ID = 'avalon-spike-pipeline';
const ENV_ID = 'avalon-spike-prod';
const BASE_URL = 'https://code.example.com/avalon-demo/payments-service';

async function json(res) {
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return text;
  }
}

async function call(label, req) {
  const started = Date.now();
  const res = await req;
  const body = await json(res);
  const entry = { step: label, status: res.status, ms: Date.now() - started, body };
  if (res.status >= 400) {
    const err = new Error(`${label} failed with HTTP ${res.status}: ${JSON.stringify(body)}`);
    err.entry = entry;
    throw err;
  }
  return entry;
}

// Three distinct human accounts, preferring people other than the current user.
async function pickPeople(currentAccountId) {
  const r = await call('users search', api.asUser().requestJira(route`/rest/api/3/users/search?maxResults=100`));
  const humans = (r.body || []).filter(
    (u) => u.accountType === 'atlassian' && u.active && !/bot/i.test(u.displayName || ''),
  );
  const others = humans.filter((u) => u.accountId !== currentAccountId);
  const real = (others.length >= 3 ? others : humans).map((u) => ({
    accountId: u.accountId,
    name: u.displayName,
    email: u.emailAddress || undefined,
  }));
  // A fresh site may have a single user. Fill the missing roles with synthetic,
  // clearly labelled demo identities so seeding still works; Jira keeps the
  // accountId string, and the round trip under test doesn't depend on identity.
  const synthetic = ['author', 'approver', 'changes-requester'].map((role) => ({
    accountId: `avalon-demo-${role}`,
    name: `Avalon demo ${role}`,
    synthetic: true,
  }));
  const pool = [...real, ...synthetic.slice(real.length)].slice(0, 3);
  const [a, b, c] = real.length >= 3 ? real : pool;
  return { author: a, approver: b, changesRequester: c, realUsersFound: real.length };
}

// Use the requested project if it exists, otherwise the first project the user
// can see (software projects first). Fresh sites have unpredictable keys.
async function resolveProject(projectKey) {
  const r = await call('projects', api.asUser().requestJira(route`/rest/api/3/project/search?maxResults=100`));
  const projects = r.body.values || [];
  const wanted = projects.find((p) => p.key === projectKey);
  if (wanted) return wanted.key;
  const pick = projects.find((p) => p.projectTypeKey === 'software') || projects[0];
  if (!pick) throw new Error('No Jira project found on this site. Create any project, then click Seed again.');
  return pick.key;
}

async function createWorkItem(requestedKey) {
  const projectKey = await resolveProject(requestedKey);
  const meta = await call(
    'issue types',
    api.asUser().requestJira(route`/rest/api/3/issue/createmeta/${projectKey}/issuetypes`),
  );
  const types = (meta.body.issueTypes || meta.body.values || []).filter((t) => !t.subtask);
  const type = types.find((t) => t.name === 'Task') || types[0];
  if (!type) throw new Error(`No usable issue type in ${projectKey}`);
  const created = await call(
    'create issue',
    api.asUser().requestJira(route`/rest/api/3/issue`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        fields: {
          project: { key: projectKey },
          issuetype: { id: type.id },
          summary: 'Avalon spike: rotate payments-service signing key',
          labels: [SEED_LABEL],
        },
      }),
    }),
  );
  return { id: created.body.id, key: created.body.key, issueType: type.name };
}

// Identity variants: run 1 showed TWG returning author/reviewer `user: null` when
// people were identified by accountId only. Each variant PR identifies people a
// different way so one query shows which form TWG resolves.
//   acct   - accountId only (run 1 shape)
//   email  - name + synthetic email, no accountId (expect ThirdPartyUser?)
//   me     - the signed-in user with accountId + real email + name
const slug = (name) => name.toLowerCase().replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '');
const asAcct = (p) => ({ accountId: p.accountId, name: p.name });
const asEmail = (p) => ({ name: p.name, email: `${slug(p.name)}@example.com` });
const asMe = (me) => ({ accountId: me.accountId, name: me.name, email: me.email });

function pr(issueKey, seq, suffix, title, author, approver, requester) {
  return {
    id: `pr-${issueKey}${suffix}`,
    issueKeys: [issueKey],
    updateSequenceId: seq,
    status: 'MERGED',
    title: `${issueKey} ${title}`,
    author,
    commentCount: 2,
    sourceBranch: `feature/${issueKey.toLowerCase()}${suffix}`,
    destinationBranch: 'main',
    lastUpdate: new Date(seq).toISOString(),
    url: `${BASE_URL}/pull/${issueKey.toLowerCase()}${suffix}`,
    displayId: `#${issueKey}${suffix}`,
    reviewers: [
      { ...approver, approvalStatus: 'APPROVED' },
      { ...requester, approvalStatus: 'NEEDSWORK' },
    ],
  };
}

export function devInfoPayload(issueKey, people, seq, me) {
  const { author: a, approver: b, changesRequester: c } = people;
  const pullRequests = [pr(issueKey, seq, '', 'Rotate signing key [acct]', asAcct(a), asAcct(b), asAcct(c))];
  if (me) {
    pullRequests.push(pr(issueKey, seq, '-email', 'Rotate signing key [email]', asEmail(a), asEmail(b), asEmail(c)));
    pullRequests.push(pr(issueKey, seq, '-me', 'Rotate signing key [me]', asMe(me), asAcct(b), asEmail(c)));
  }
  return {
    repositories: [
      {
        id: REPO_ID,
        name: 'payments-service',
        url: BASE_URL,
        updateSequenceId: seq,
        pullRequests,
      },
    ],
    properties: { avalonSeed: 'spike' },
    providerMetadata: { product: 'Avalon demo seeder' },
  };
}

export function deploymentPayload(issueKey, seq) {
  return {
    deployments: [
      {
        deploymentSequenceNumber: seq,
        updateSequenceNumber: seq,
        associations: [{ associationType: 'issueIdOrKeys', values: [issueKey] }],
        displayName: `payments-service deploy for ${issueKey}`,
        url: `${BASE_URL}/deployments/${seq}`,
        description: 'Avalon spike seeded production deployment',
        lastUpdated: new Date(seq).toISOString(),
        label: `release-${seq}`,
        state: 'successful',
        pipeline: { id: PIPELINE_ID, displayName: 'payments-service deploy', url: `${BASE_URL}/pipelines` },
        environment: { id: ENV_ID, displayName: 'Production', type: 'production' },
        schemaVersion: '1.0',
      },
    ],
    properties: { avalonSeed: 'spike' },
    providerMetadata: { product: 'Avalon demo seeder' },
  };
}

export async function seed({ projectKey, issueKey: existingKey, accountId }) {
  const log = [];
  const seq = Date.now();
  const people = await pickPeople(accountId);
  const myself = await call('myself', api.asUser().requestJira(route`/rest/api/3/myself`));
  const me = { accountId: myself.body.accountId, name: myself.body.displayName, email: myself.body.emailAddress };

  let issue;
  if (existingKey) {
    const r = await call('get issue', api.asUser().requestJira(route`/rest/api/3/issue/${existingKey}?fields=summary`));
    issue = { id: r.body.id, key: r.body.key, reused: true };
  } else {
    issue = await createWorkItem(projectKey);
  }
  log.push({ step: 'work item', ...issue });

  const dev = await call(
    'devinfo bulk',
    api.asApp().requestJira(route`/rest/devinfo/0.10/bulk`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(devInfoPayload(issue.key, people, seq, me)),
    }),
  );
  log.push(dev);

  const dep = await call(
    'deployments bulk',
    api.asApp().requestJira(route`/rest/deployments/0.1/bulk`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(deploymentPayload(issue.key, seq)),
    }),
  );
  log.push(dep);

  const seededAt = new Date().toISOString();
  // Remember what was seeded on the issue itself, so latency can be measured later.
  await call(
    'issue property',
    api.asUser().requestJira(route`/rest/api/3/issue/${issue.key}/properties/${PROPERTY_KEY}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seededAt, seq, people, pipelineId: PIPELINE_ID, environmentId: ENV_ID, repoId: REPO_ID }),
    }),
  );

  return { issue, people, seq, seededAt, log };
}

// What Jira itself stored (as the app), to compare against what TWG returns.
export async function jiraStoredEvidence(issueKey) {
  const out = {};
  try {
    const prop = await call(
      'issue property',
      api.asUser().requestJira(route`/rest/api/3/issue/${issueKey}/properties/${PROPERTY_KEY}`),
    );
    out.seed = prop.body.value;
  } catch (e) {
    out.seed = null;
    out.seedError = e.message;
    return out;
  }
  const { seq } = out.seed;
  try {
    const d = await call(
      'get deployment',
      api
        .asApp()
        .requestJira(route`/rest/deployments/0.1/pipelines/${PIPELINE_ID}/environments/${ENV_ID}/deployments/${String(seq)}`),
    );
    out.deployment = d.body;
  } catch (e) {
    out.deploymentError = e.message;
  }
  try {
    const r = await call('get repository', api.asApp().requestJira(route`/rest/devinfo/0.10/repository/${REPO_ID}`));
    out.repository = r.body;
  } catch (e) {
    out.repositoryError = e.message;
  }
  return out;
}
