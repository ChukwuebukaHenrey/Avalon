// Jira permission filter for stored results (audit 30 Nov, finding 4).
//
// Runs are stored in Forge SQL and read back as the app, so without this
// filter anyone who opens the page, asks the Rovo agent or calls an MCP tool
// would see titles, people and verdicts of change records they cannot browse
// in Jira. Every read path asks Jira, as the caller, which of the keys it can
// see (POST /rest/api/3/issue/bulkfetch reports the rest as issueErrors) and
// drops or redacts the others. On a read failure the filter fails closed.
import api, { route } from '@forge/api';
import { call, jsonRequest } from './http.js';

const CHUNK = 100; // bulkfetch limit

/** Splits `list` into chunks of `size`. Pure. */
export function chunks(list, size = CHUNK) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/** Keys (upper case) from bulkfetch bodies. Pure. */
export function keysFromBulk(bodies) {
  const seen = new Set();
  for (const b of bodies) for (const i of (b && b.issues) || []) if (i && i.key) seen.add(String(i.key).toUpperCase());
  return seen;
}

/** The subset of `keys` the signed-in user can browse in Jira, as a Set. */
export async function visibleKeys(keys) {
  const list = [...new Set((keys || []).filter(Boolean).map((k) => String(k).toUpperCase()))];
  if (!list.length) return new Set();
  const bodies = await Promise.all(
    chunks(list).map(async (part) => {
      const r = await call(
        'check Jira permissions',
        api.asUser().requestJira(route`/rest/api/3/issue/bulkfetch`, jsonRequest('POST', { issueIdsOrKeys: part, fields: ['summary'] })),
      );
      return r.body;
    }),
  );
  return keysFromBulk(bodies);
}

/** True when the signed-in user can browse `key`. */
export async function canView(key) {
  return (await visibleKeys([key])).has(String(key).toUpperCase());
}

export const hiddenMessage = (key) => `Avalon has no result for ${key} that you can view.`;

/** Keeps only `items` whose `keyOf(item)` is visible. Returns { items, hidden }. Pure. */
export function keepVisible(items, visible, keyOf) {
  const kept = items.filter((i) => visible.has(String(keyOf(i)).toUpperCase()));
  return { items: kept, hidden: items.length - kept.length };
}

/** A run table ({ run, rows }) with only the rows the user can view, plus `hiddenRows`. */
export async function visibleTable(table) {
  if (!table) return table;
  const d = table.deployments;
  const workKeys = d && d.measured ? [...(d.orphans || []).map((o) => o.workKey), ...(d.errors || []).map((e) => e.workKey)] : [];
  const visible = await visibleKeys([...table.rows.map((r) => r.key), ...workKeys]);
  const { items, hidden } = keepVisible(table.rows, visible, (r) => r.key);
  const out = { ...table, rows: items, hiddenRows: hidden };
  if (d && d.measured) {
    const orphans = keepVisible(d.orphans || [], visible, (o) => o.workKey);
    const errors = keepVisible(d.errors || [], visible, (e) => e.workKey);
    // Counts stay run-wide; rows the user can't view are left out.
    out.deployments = { ...d, orphans: orphans.items, errors: errors.items, hiddenOrphans: orphans.hidden + errors.hidden };
  }
  return out;
}

/**
 * Redacts sample rows the user can't view: keeps draw order, key and rank (so
 * the sample stays checkable against its seed) and drops title, people and
 * verdicts. Pure.
 */
export function redactRows(rows, visible) {
  return rows.map((r) =>
    visible.has(String(r.key).toUpperCase()) ? r : { draw: r.draw, key: r.key, rank: r.rank, hidden: true },
  );
}

/** Jira admin check for privileged actions (risk acceptance), as the user. */
export async function isJiraAdmin() {
  const r = await call('check admin permission', api.asUser().requestJira(route`/rest/api/3/mypermissions?permissions=ADMINISTER`));
  const p = r.body && r.body.permissions && r.body.permissions.ADMINISTER;
  return !!(p && p.havePermission);
}
