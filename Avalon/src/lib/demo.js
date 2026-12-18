// Demo seeder IO, part 1: settings and the "Approved by" field.
//
// Settings live in Forge KVS under one key. The seeder needs a user-picker
// field called "Approved by" (approval source (b), see changes.js). If the site
// has none, it is created through the REST API, which needs the
// `manage:jira-configuration` scope and a Jira admin as the signed-in user.
//
// The approval is set by an edit after create, so the changelog records when
// it was approved. `overrideScreenSecurity=true` lets the edit work even when
// the field isn't on the project's edit screen (Forge apps acting for a Jira
// admin are allowed to do this).
import api, { route } from '@forge/api';
import { kvs } from '@forge/kvs';
import { call, jsonRequest } from './http.js';
import { findFieldId, fetchChangelog, approvalFromChangelog } from './changes.js';
import { resolveProject, pickIssueType, createWorkItem } from './seed.js';
import { SETTINGS_DEFAULTS } from './settings.js';
import { FIXED_SCOPE, RELEASE_CHECK } from './demoScope.js';

const SETTINGS_KEY = 'settings';
export const APPROVED_BY_NAME = 'Approved by';

/** Returns the saved settings merged over the defaults. */
export async function getSettings() {
  const saved = (await kvs.get(SETTINGS_KEY)) || {};
  return { ...SETTINGS_DEFAULTS, ...saved, ...FIXED_SCOPE };
}

/** Merges `patch` into the saved settings and returns the result. */
export async function saveSettings(patch) {
  const saved = (await kvs.get(SETTINGS_KEY)) || {};
  const next = { ...saved, ...patch, ...FIXED_SCOPE };
  await kvs.set(SETTINGS_KEY, next);
  return { ...SETTINGS_DEFAULTS, ...next };
}

/**
 * Finds the "Approved by" user-picker field, creating it if missing, and saves
 * its id in settings. Returns `{ fieldId, created }`.
 */
export async function ensureApprovedByField() {
  let fieldId = await findFieldId(APPROVED_BY_NAME);
  if (RELEASE_CHECK) {
    // The existing demo owns the field and its screen placement. The release
    // test may set its value only on issues created by its own seeder.
    if (!fieldId) throw new Error('Release check requires the existing "Approved by" field. Jira configuration was left unchanged.');
    await saveSettings({ approvedByFieldId: fieldId });
    return { fieldId, created: false, projectKey: 'PLAT', screens: { added: [], already: [] } };
  }
  let created = false;
  if (!fieldId) {
    const { body } = await call(
      'create Approved by field',
      api.asUser().requestJira(
        route`/rest/api/3/field`,
        jsonRequest('POST', {
          name: APPROVED_BY_NAME,
          description: 'Person who approved this change (used by Avalon control C1/C3).',
          type: 'com.atlassian.jira.plugin.system.customfieldtypes:userpicker',
          searcherKey: 'com.atlassian.jira.plugin.system.customfieldtypes:userpickergroupsearcher',
        }),
      ),
    );
    fieldId = body.id;
    created = true;
  }
  await saveSettings({ approvedByFieldId: fieldId });
  // Placing the field on screens is optional (reads fall back to the changelog),
  // so a failure here is reported, not thrown. Caught auth errors included: a
  // re-thrown consent error loops when the call needs a scope the app lacks.
  const projectKey = await resolveProject('PLAT');
  let screens;
  try {
    screens = await addFieldToProjectScreens(projectKey, fieldId);
  } catch (e) {
    screens = { error: e.message };
  }
  return { fieldId, created, projectKey, screens };
}

/**
 * Puts the field on the first tab of every screen the project uses (create,
 * edit, view), so people see it and it can be set on create. Without this,
 * Jira leaves the field out of issue reads. Company-managed projects only.
 * Returns `{ added: [screenId], already: [screenId] }`.
 */
export async function addFieldToProjectScreens(projectKey, fieldId) {
  if (RELEASE_CHECK) throw new Error('Screen changes are disabled in release-check.');
  const get = async (label, r) => (await call(label, api.asUser().requestJira(r))).body;
  const project = await get('project', route`/rest/api/3/project/${projectKey}`);
  const schemes = await get('issue type screen scheme', route`/rest/api/3/issuetypescreenscheme/project?projectId=${project.id}`);
  const itss = schemes.values && schemes.values[0] && schemes.values[0].issueTypeScreenScheme;
  if (!itss) throw new Error(`${projectKey} has no issue type screen scheme (team-managed project?)`);
  const mapping = await get('screen scheme mapping', route`/rest/api/3/issuetypescreenscheme/mapping?issueTypeScreenSchemeId=${itss.id}`);
  const screenIds = new Set();
  for (const ssId of new Set((mapping.values || []).map((m) => m.screenSchemeId))) {
    const ss = await get('screen scheme', route`/rest/api/3/screenscheme?id=${ssId}`);
    for (const s of ss.values || []) Object.values(s.screens || {}).forEach((id) => screenIds.add(String(id)));
  }
  const added = [];
  const already = [];
  for (const screenId of screenIds) {
    const tabs = await get('screen tabs', route`/rest/api/3/screens/${screenId}/tabs`);
    if (!tabs.length) continue;
    let present = false;
    for (const tab of tabs) {
      const fields = await get('tab fields', route`/rest/api/3/screens/${screenId}/tabs/${tab.id}/fields`);
      if (fields.some((f) => f.id === fieldId)) present = true;
    }
    if (present) {
      already.push(screenId);
      continue;
    }
    await call(
      'add field to screen',
      api.asUser().requestJira(route`/rest/api/3/screens/${screenId}/tabs/${tabs[0].id}/fields`, jsonRequest('POST', { fieldId })),
    );
    added.push(screenId);
  }
  return { added, already };
}

/** Sets the "Approved by" field by an edit (so the changelog records the time). */
export async function setApprovedBy(issueIdOrKey, fieldId, accountId) {
  await call(
    `set Approved by on ${issueIdOrKey}`,
    api.asUser().requestJira(
      route`/rest/api/3/issue/${issueIdOrKey}?overrideScreenSecurity=true&notifyUsers=false`,
      jsonRequest('PUT', { fields: { [fieldId]: accountId ? { accountId } : null } }),
    ),
  );
}

/**
 * One-issue check before seeding: creates a labelled work item, sets
 * "Approved by" to the current user by an edit, and reads the approval time
 * back from the changelog. `ok` is true when the time was found.
 */
export async function probeApprovalEdit(accountId) {
  if (RELEASE_CHECK) throw new Error('The standalone approval probe is disabled in release-check.');
  const settings = await getSettings();
  if (!settings.approvedByFieldId) throw new Error('Run setup first: the "Approved by" field id is not saved.');
  const projectKey = await resolveProject('PLAT');
  const type = await pickIssueType(projectKey);
  const issue = await createWorkItem({
    projectKey,
    issueTypeId: type.id,
    summary: 'Avalon probe: Approved by edit',
    labels: ['avalon-probe'],
  });
  await setApprovedBy(issue.key, settings.approvedByFieldId, accountId);
  const histories = await fetchChangelog(issue.key);
  const approvedAt = approvalFromChangelog(histories, settings.approvedByFieldId, accountId);
  return { ok: approvedAt != null, issueKey: issue.key, fieldId: settings.approvedByFieldId, approvedAt };
}
