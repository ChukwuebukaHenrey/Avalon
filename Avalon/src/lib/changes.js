// Change-record reader for Avalon.
//
// Reads change records from Jira and turns each one into the "change" part of
// the engine input (engine/CONTROLS.md, Inputs): key, implementer, approval,
// emergency flag and linked work items. PRs and deployments are added later
// from the Teamwork Graph (twg.js) by the evidence assembler.
//
// Approval source (brief I1 #2): option (b), an "Approved by" user field plus
// the time that field was set, taken from the issue changelog. JSM native
// approvals (option a) would be a second adapter with the same output shape.
//
// The pure functions (buildPopulationJql, approvalFromChangelog,
// parseChangeRecord, linkedWorkItems, markVisibility) have no Forge imports
// and are unit-tested. The read functions below them call Jira as the user,
// except the visibility check, which also reads links as the app.
import api, { route } from '@forge/api';
import { call, jsonRequest } from './http.js';
import { CHANGE_JQL, FIXED_SCOPE } from './demoScope.js';

export const DEFAULT_CHANGE_SETTINGS = Object.freeze({
  // Which issues are change records. The demo seeder labels its changes.
  changeJql: CHANGE_JQL,
  // Field used to place a change in a period.
  periodField: 'created',
  // Custom field id of the "Approved by" user field, e.g. "customfield_10050".
  approvedByFieldId: null,
  // Status names that mean the change was declined (case-insensitive).
  declinedStatuses: ['Declined', 'Rejected', 'Canceled', 'Cancelled'],
  // Label that marks an emergency change (C1 retro-approval window).
  emergencyLabel: FIXED_SCOPE.emergencyLabel || 'emergency',
});

const PAGE_SIZE = 50;
const MAX_CHANGELOG_PAGES = 20;

// ---------- pure helpers ----------

/** Quotes a value for JQL. */
const jqlString = (s) => `"${String(s).replace(/(["\\])/g, '\\$1')}"`;

/**
 * Adds a period filter to the change-record JQL.
 * `period` is `{ start, end }` as YYYY-MM-DD, end exclusive.
 */
export function buildPopulationJql({ changeJql, periodField = 'created' }, period) {
  if (!changeJql || !changeJql.trim()) throw new Error('change-record JQL is not configured');
  const field = /^[A-Za-z_][\w.]*$/.test(periodField) ? periodField : jqlString(periodField);
  const parts = [`(${changeJql.trim()})`];
  if (period && period.start) parts.push(`${field} >= ${jqlString(period.start)}`);
  if (period && period.end) parts.push(`${field} < ${jqlString(period.end)}`);
  return `${parts.join(' AND ')} ORDER BY key ASC`;
}

/**
 * Finds when the "Approved by" field was set to its current value.
 * Returns the latest changelog time at which the field changed to `approver`,
 * or null if the history has no such entry (for example, set on create).
 * A null time makes C1 report `insufficient`, never `pass`.
 */
export function approvalFromChangelog(histories, fieldId, approver) {
  let latest = null;
  for (const h of histories || []) {
    for (const item of h.items || []) {
      const sameField = item.fieldId === fieldId || item.field === fieldId;
      if (sameField && item.to === approver) {
        if (latest == null || Date.parse(h.created) > Date.parse(latest)) latest = h.created;
      }
    }
  }
  return latest ? new Date(latest).toISOString() : null;
}

/** Keep each actual Jira history ID. A later approval must not rewrite a prior release. */
export function approvalEvents(histories, fieldId) {
  if (!fieldId) return [];
  return (histories || []).flatMap((h) => (h.items || [])
    .filter((item) => item.fieldId === fieldId || item.field === fieldId)
    .map((item) => ({ eventId: h.id == null ? null : String(h.id), approver: item.to || null, at: h.created })));
}

/** The field's current value (accountId or null) from its latest changelog entry. */
export function currentFromChangelog(histories, fieldId) {
  let latest = null;
  for (const h of histories || []) {
    for (const item of h.items || []) {
      if ((item.fieldId === fieldId || item.field === fieldId) && (latest == null || Date.parse(h.created) >= Date.parse(latest.at))) {
        latest = { at: h.created, to: item.to || null };
      }
    }
  }
  return latest ? latest.to : null;
}

/**
 * Avalon's own follow-up for an exception on `changeKey` (summary written by
 * followUpIssue in exceptions.js). It is linked to the change but is not
 * evidence of how the change was built, so it is not a work item.
 */
export function isOwnFollowUp(issue, changeKey) {
  const summary = issue && issue.fields && issue.fields.summary;
  if (!summary || !changeKey) return false;
  return new RegExp(`^C[1-4] exception on ${changeKey.replace(/[^A-Za-z0-9-]/g, '')}: `).test(summary);
}

/**
 * Returns `{ id, key }` for every issue linked to the change, in either
 * direction, except Avalon's own follow-ups for that change.
 */
export function linkedWorkItems(issuelinks, changeKey) {
  const seen = new Map();
  for (const link of issuelinks || []) {
    const other = link.outwardIssue || link.inwardIssue;
    if (!other || !other.key || seen.has(other.key) || isOwnFollowUp(other, changeKey)) continue;
    seen.set(other.key, { id: other.id, key: other.key });
  }
  return [...seen.values()];
}

/**
 * Marks which linked work items the tester cannot see.
 * Jira drops links to issues the user may not browse, so the user's list is
 * compared with the app's list. Hidden items keep only a placeholder key, so
 * the tester learns that something is hidden but not what it is.
 */
export function markVisibility(userItems, appItems) {
  const visibleKeys = new Set(userItems.map((w) => w.key));
  const out = userItems.map((w) => ({ ...w, visible: true }));
  let n = 0;
  for (const w of appItems || []) {
    if (!visibleKeys.has(w.key)) out.push({ id: null, key: `hidden-${++n}`, visible: false });
  }
  return out;
}

/**
 * Builds the engine's change fields from one Jira issue (as the user) and its
 * changelog histories.
 */
export function parseChangeRecord(issue, histories, settings) {
  const f = issue.fields || {};
  const statusName = String((f.status && f.status.name) || '');
  const declined = (settings.declinedStatuses || []).some((s) => s.toLowerCase() === statusName.toLowerCase());
  const fieldId = settings.approvedByFieldId;
  // Jira returns the field empty (or leaves it out) when it is on no screen.
  // The changelog records every change, so its latest entry is the current
  // value; if the field was really cleared, that entry is empty too.
  const fromField = (fieldId && f[fieldId] && f[fieldId].accountId) || null;
  const fromChangelog = fromField || !fieldId ? null : currentFromChangelog(histories, fieldId);
  const approver = fromField || fromChangelog;
  const approverSource = fromField ? 'field' : fromChangelog ? 'changelog' : null;

  let approval;
  if (declined) approval = { status: 'declined', approver, approvedAt: null };
  else if (approver) {
    approval = {
      status: 'approved',
      approver,
      approvedAt: approvalFromChangelog(histories, settings.approvedByFieldId, approver),
    };
  } else approval = { status: 'none', approver: null, approvedAt: null };

  return {
    key: issue.key,
    id: issue.id,
    summary: f.summary || '',
    status: statusName,
    created: f.created || null,
    implementer: (f.assignee && f.assignee.accountId) || null,
    approval,
    approverSource,
    approvalEvents: approvalEvents(histories, fieldId),
    emergency: (f.labels || []).includes(settings.emergencyLabel),
    workItems: linkedWorkItems(f.issuelinks, issue.key),
  };
}

// ---------- Jira reads ----------

const changeFields = (settings) =>
  ['summary', 'status', 'assignee', 'labels', 'issuelinks', 'created', settings.approvedByFieldId].filter(Boolean);

/**
 * Lists the change records in a period (as the user), one page at a time.
 * Returns `{ issues: [{id, key}], nextPageToken }`; pass the token back to continue.
 */
export async function searchChangeRecords(settings, period, nextPageToken = null) {
  const jql = buildPopulationJql(settings, period);
  const body = { jql, fields: ['summary'], maxResults: PAGE_SIZE };
  if (nextPageToken) body.nextPageToken = nextPageToken;
  const { body: res } = await call(
    'search change records',
    api.asUser().requestJira(route`/rest/api/3/search/jql`, jsonRequest('POST', body)),
  );
  return {
    jql,
    issues: (res.issues || []).map((i) => ({ id: i.id, key: i.key })),
    nextPageToken: res.isLast ? null : res.nextPageToken || null,
  };
}

/** Reads the full changelog of one issue, as the user (default) or as the app. */
export async function fetchChangelog(issueIdOrKey, as = 'user') {
  const requester = as === 'app' ? api.asApp() : api.asUser();
  const histories = [];
  let startAt = 0;
  for (let page = 0; page < MAX_CHANGELOG_PAGES; page++) {
    const { body } = await call(
      `changelog ${issueIdOrKey}`,
      requester.requestJira(route`/rest/api/3/issue/${issueIdOrKey}/changelog?startAt=${startAt}&maxResults=100`),
    );
    histories.push(...(body.values || []));
    startAt += (body.values || []).length;
    if (body.isLast || !(body.values || []).length || startAt >= (body.total || 0)) break;
  }
  return histories;
}

/**
 * Reads one change record and returns the engine's change fields plus any read
 * errors. Errors are returned, not thrown, so the change is reported
 * `insufficient` instead of dropping out of the population.
 */
export async function readChangeRecord(issueIdOrKey, settings) {
  const errors = [];
  const fields = changeFields(settings).join(',');
  let issue;
  try {
    ({ body: issue } = await call(
      `read change ${issueIdOrKey}`,
      api.asUser().requestJira(route`/rest/api/3/issue/${issueIdOrKey}?fields=${fields}`),
    ));
  } catch (e) {
    return { key: String(issueIdOrKey), ok: false, errors: [{ source: 'jira', code: 'CHANGE_READ', message: e.message }] };
  }

  let histories = [];
  if (settings.approvedByFieldId) {
    try {
      histories = await fetchChangelog(issue.id);
    } catch (e) {
      errors.push({ source: 'jira', code: 'CHANGELOG_READ', message: e.message });
    }
  } else {
    errors.push({ source: 'settings', code: 'NO_APPROVAL_FIELD', message: '"Approved by" field is not configured' });
  }

  let change = parseChangeRecord(issue, histories, settings);

  // Reads as the user hide changelog entries of a field that is on no screen.
  // The user can read this change record, so reading its approval history as
  // the app shows no more than the record itself.
  if (settings.approvedByFieldId && !change.approverSource) {
    try {
      const appChange = parseChangeRecord(issue, await fetchChangelog(issue.id, 'app'), settings);
      if (appChange.approverSource) change = { ...appChange, approvalEvents: [], approverSource: `${appChange.approverSource}-app` };
    } catch (e) {
      errors.push({ source: 'jira', code: 'CHANGELOG_READ_APP', message: e.message });
    }
  }

  // Visibility: the app sees every link, the user only the ones they may browse.
  try {
    const { body: asApp } = await call(
      `links as app ${issue.key}`,
      api.asApp().requestJira(route`/rest/api/3/issue/${issue.id}?fields=issuelinks`),
    );
    change.workItems = markVisibility(change.workItems, linkedWorkItems(asApp.fields && asApp.fields.issuelinks, issue.key));
  } catch (e) {
    change.workItems = change.workItems.map((w) => ({ ...w, visible: true }));
    errors.push({ source: 'jira', code: 'VISIBILITY_CHECK', message: e.message });
  }

  return { ...change, ok: errors.length === 0, errors };
}

/** Pure: of several custom fields with this exact name, the oldest (lowest number) id, or null. */
export function oldestFieldId(fields, name) {
  const num = (id) => Number(String(id).replace(/\D/g, '')) || Infinity;
  const ids = (fields || []).filter((f) => f.name === name && String(f.id).startsWith('customfield_')).map((f) => f.id);
  return ids.sort((a, b) => num(a) - num(b))[0] || null;
}

/**
 * Finds a custom field id by its exact name (e.g. "Approved by"), or null.
 * Uses the paginated field search: `GET /rest/api/3/field` leaves out fields
 * that are on no screen, which made setup create a duplicate field each time.
 * If duplicates exist, the oldest wins (it holds the earliest values).
 */
export async function findFieldId(name) {
  const fields = [];
  for (let startAt = 0, page = 0; page < 10; page++) {
    const { body } = await call(
      'search fields',
      api.asUser().requestJira(route`/rest/api/3/field/search?type=custom&query=${name}&startAt=${startAt}&maxResults=50`),
    );
    fields.push(...((body && body.values) || []));
    startAt += ((body && body.values) || []).length;
    if (!body || body.isLast || !(body.values || []).length) break;
  }
  return oldestFieldId(fields, name);
}
