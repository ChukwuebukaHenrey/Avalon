// Jira dev-info and deployment APIs, called as the app.
//
// These endpoints only accept the app's own credentials (asApp) and only see
// data this app submitted. They are used to:
// - seed synthetic demo PRs and deployments (seed.js), and
// - read back PR identities that TWG returns as null (identity.js).
import api, { route } from '@forge/api';
import { call, jsonRequest } from './http.js';

/** Submits repositories with pull requests. Jira answers 202 Accepted. */
export const submitDevInfo = (payload) =>
  call('devinfo bulk', api.asApp().requestJira(route`/rest/devinfo/0.10/bulk`, jsonRequest('POST', payload)));

/** Submits deployments. Jira answers 202 Accepted. */
export const submitDeployments = (payload) =>
  call('deployments bulk', api.asApp().requestJira(route`/rest/deployments/0.1/bulk`, jsonRequest('POST', payload)));

/**
 * Reads one repository this app submitted, including each PR's author and
 * reviewer accountIds. Returns null (not an error) when Jira doesn't know the
 * repository, e.g. for PRs submitted by another provider.
 */
export async function getRepository(repoId) {
  try {
    const r = await call('get repository', api.asApp().requestJira(route`/rest/devinfo/0.10/repository/${repoId}`));
    return r.body;
  } catch (e) {
    if (e.entry && e.entry.status === 404) return null;
    throw e;
  }
}

/** Deletes everything this app submitted with the given `avalonSeed` property (demo Reset). */
export async function deleteSeededDevData(seedTag) {
  const devinfo = await call(
    'devinfo delete by property',
    api.asApp().requestJira(route`/rest/devinfo/0.10/bulkByProperties?avalonSeed=${seedTag}`, { method: 'DELETE' }),
  );
  const deployments = await call(
    'deployments delete by property',
    api.asApp().requestJira(route`/rest/deployments/0.1/bulkByProperties?avalonSeed=${seedTag}`, { method: 'DELETE' }),
  );
  return { devinfo: devinfo.status, deployments: deployments.status };
}
