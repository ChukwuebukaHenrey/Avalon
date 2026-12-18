// Demo-seeder building blocks, ported from spike/src/seed.js.
//
// Both fresh-site fixes from the spike are kept:
// 1. resolveProject: fresh sites have unpredictable project keys, so fall back
//    to the first software project (or any project) the user can see.
// 2. pickPeople: fresh sites often have a single user, so missing roles are
//    filled with synthetic, clearly labelled `avalon-demo-*` identities. Jira's
//    devinfo store keeps the accountId string as given.
//
// The 40-change demo scenario that uses these lives in step 3 of HANDOFF §6.
import api, { route } from '@forge/api';
import { call, jsonRequest } from './http.js';

import { RELEASE_CHECK, SEED_LABEL } from './demoScope.js';

export { SEED_LABEL };
export const DEMO_BASE_URL = `https://code.example.com/${SEED_LABEL}`;

/**
 * Returns the key of `preferredKey` if it exists, otherwise the first software
 * project the user can see, otherwise the first project of any type.
 */
export async function resolveProject(preferredKey) {
  const r = await call('projects', api.asUser().requestJira(route`/rest/api/3/project/search?maxResults=100`));
  const projects = (r.body && r.body.values) || [];
  if (RELEASE_CHECK) {
    if (preferredKey !== 'PLAT' || !projects.some((p) => p.key === 'PLAT')) {
      throw new Error('Release check needs access to PLAT. No other project will be used.');
    }
    return 'PLAT';
  }
  const wanted = projects.find((p) => p.key === preferredKey);
  if (wanted) return wanted.key;
  const pick = projects.find((p) => p.projectTypeKey === 'software') || projects[0];
  if (!pick) throw new Error('No Jira project found on this site. Create any project, then seed again.');
  return pick.key;
}

/**
 * Assigns one person to each role, preferring active human users other than
 * the current user, then the current user, then synthetic demo identities.
 *
 * @param {string[]} roles  e.g. ['author', 'reviewer', 'approver']
 * @param {string} currentAccountId
 * @returns {Promise<{people: Object<string, {accountId, name, synthetic?}>, realUsersFound: number}>}
 */
export async function pickPeople(roles, currentAccountId) {
  const r = await call('users search', api.asUser().requestJira(route`/rest/api/3/users/search?maxResults=100`));
  const humans = (r.body || []).filter((u) => u.accountType === 'atlassian' && u.active && !/bot/i.test(u.displayName || ''));
  // Others first, so the person running the demo isn't every role at once.
  const ordered = [
    ...humans.filter((u) => u.accountId !== currentAccountId),
    ...humans.filter((u) => u.accountId === currentAccountId),
  ].map((u) => ({ accountId: u.accountId, name: u.displayName }));
  const people = {};
  roles.forEach((role, i) => {
    people[role] = ordered[i] || { accountId: `avalon-demo-${role}`, name: `Avalon demo ${role}`, synthetic: true };
  });
  return { people, realUsersFound: humans.length };
}

/** Picks a non-subtask issue type in the project, preferring `preferredName`. */
export async function pickIssueType(projectKey, preferredName = 'Task') {
  const meta = await call('issue types', api.asUser().requestJira(route`/rest/api/3/issue/createmeta/${projectKey}/issuetypes`));
  const types = ((meta.body && (meta.body.issueTypes || meta.body.values)) || []).filter((t) => !t.subtask);
  const type = types.find((t) => t.name === preferredName) || types[0];
  if (!type) throw new Error(`No usable issue type in ${projectKey}`);
  return type;
}

/** Creates one work item labelled for the seeder; `fields` adds extra fields. Returns { id, key }. */
export async function createWorkItem({ projectKey, issueTypeId, summary, labels = [], fields = {} }) {
  if (RELEASE_CHECK && (projectKey !== 'PLAT' || fields.project || fields.labels ||
      labels.some((label) => !label.startsWith(SEED_LABEL + '-')))) {
    throw new Error('Refusing to create an issue outside the release-check scope.');
  }
  const created = await call(
    'create issue',
    api.asUser().requestJira(
      route`/rest/api/3/issue`,
      jsonRequest('POST', {
        fields: {
          project: { key: projectKey },
          issuetype: { id: issueTypeId },
          summary,
          labels: [SEED_LABEL, ...labels],
          ...fields,
        },
      }),
    ),
  );
  return { id: created.body.id, key: created.body.key };
}

/** Builds a devinfo PR record in the shape `POST /rest/devinfo/0.10/bulk` accepts. */
export function pullRequestRecord({ id, issueKey, seq, title, status = 'MERGED', author, reviewers, updatedAt }) {
  return {
    id,
    issueKeys: [issueKey],
    updateSequenceId: seq,
    status,
    title: `${issueKey} ${title}`,
    author: { accountId: author.accountId, name: author.name },
    commentCount: 0,
    sourceBranch: `feature/${id.toLowerCase()}`,
    destinationBranch: 'main',
    lastUpdate: updatedAt,
    url: `${DEMO_BASE_URL}/pull/${id.toLowerCase()}`,
    displayId: `#${id}`,
    reviewers: reviewers.map((r) => ({ accountId: r.person.accountId, name: r.person.name, approvalStatus: r.status })),
  };
}

/** Builds a deployment record in the shape `POST /rest/deployments/0.1/bulk` accepts. */
export function deploymentRecord({ issueKeys, seq, at, state = 'successful', environmentType = 'production', service, ordinal }) {
  const envId = `${SEED_LABEL}-${environmentType}`;
  return {
    deploymentSequenceNumber: seq,
    updateSequenceNumber: seq,
    associations: [{ associationType: 'issueIdOrKeys', values: issueKeys }],
    // seq is a millisecond timestamp (unique per seed run); the visible name
    // uses the deployment's position within its change when one is given.
    displayName: `${service} deploy ${ordinal ?? seq}`,
    url: `${DEMO_BASE_URL}/${service}/deployments/${seq}`,
    description: 'Avalon synthetic demo deployment',
    lastUpdated: at,
    label: `release-${seq}`,
    state,
    pipeline: { id: `${SEED_LABEL}-${service}`, displayName: `${service} deploy`, url: `${DEMO_BASE_URL}/${service}/pipelines` },
    environment: { id: envId, displayName: environmentType[0].toUpperCase() + environmentType.slice(1), type: environmentType },
    schemaVersion: '1.0',
  };
}

/** Wraps records with the provider metadata and the seed tag used by Reset. */
export const withSeedTag = (body, seedTag) => ({
  ...body,
  properties: { avalonSeed: seedTag },
  providerMetadata: { product: 'Avalon demo data' },
});
