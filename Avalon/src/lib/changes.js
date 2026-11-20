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

export const DEFAULT_CHANGE_SETTINGS = Object.freeze({
  // Which issues are change records. The demo seeder labels its changes.
  changeJql: 'labels = avalon-demo-change',
  // Field used to place a change in a period.
  periodField: 'created',
  // Custom field id of the "Approved by" user field, e.g. "customfield_10050".
  approvedByFieldId: null,
  // Status names that mean the change was declined (case-insensitive).
  declinedStatuses: ['Declined', 'Rejected', 'Canceled', 'Cancelled'],
  // Label that marks an emergency change (C1 retro-approval window).
  emergencyLabel: 'emergency',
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

/** Returns `{ id, key }` for every issue linked to the change, in either direction. */
export function linkedWorkItems(issuelinks) {
  const seen = new Map();
  for (const link of issuelinks || []) {
    const other = link.outwardIssue || link.inwardIssue;
    if (other && other.key && !seen.has(other.key)) seen.set(other.key, { id: other.id, key: other.key });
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
  const approverField = settings.approvedByFieldId ? f[settings.approvedByFieldId] : null;
  const approver = (approverField && approverField.accountId) || null;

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
    emergency: (f.labels || []).includes(settings.emergencyLabel),
    workItems: linkedWorkItems(f.issuelinks),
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

/** Reads the full changelog of one issue as the user. */
export async function fetchChangelog(issueIdOrKey) {
  const histories = [];
  let startAt = 0;
  for (let page = 0; page < MAX_CHANGELOG_PAGES; page++) {
    const { body } = await call(
      `changelog ${issueIdOrKey}`,
      api.asUser().requestJira(route`/rest/api/3/issue/${issueIdOrKey}/changelog?startAt=${startAt}&maxResults=100`),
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

  const change = parseChangeRecord(issue, histories, settings);

  // Visibility: the app sees every link, the user only the ones they may browse.
  try {
    const { body: asApp } = await call(
      `links as app ${issue.key}`,
      api.asApp().requestJira(route`/rest/api/3/issue/${issue.id}?fields=issuelinks`),
    );
    change.workItems = markVisibility(change.workItems, linkedWorkItems(asApp.fields && asApp.fields.issuelinks));
  } catch (e) {
    change.workItems = change.workItems.map((w) => ({ ...w, visible: true }));
    errors.push({ source: 'jira', code: 'VISIBILITY_CHECK', message: e.message });
  }

  return { ...change, ok: errors.length === 0, errors };
}

/** Finds a custom field id by its exact name (e.g. "Approved by"), or null. */
export async function findFieldId(name) {
  const { body } = await call('list fields', api.asUser().requestJira(route`/rest/api/3/field`));
  const match = (body || []).find((f) => f.custom && f.name === name);
  return match ? match.id : null;
}
