// Settings page backend (Jira admin page, brief I3 "Settings"): load and save
// settings, a health check, and the queue of code-host people that no identity
// mapping covers yet. Runs as the signed-in admin from a UI resolver.
import api, { route } from '@forge/api';
import { call, jsonRequest } from './http.js';
import { findFieldId } from './changes.js';
import { getSettings, saveSettings, APPROVED_BY_NAME } from './demo.js';
import { releaseSeedFor } from './releaseDemo.js';
import { getSeedState } from './demoseed.js';
import { SETTINGS_DEFAULTS, PERIOD_FIELDS, normalizeSettings } from './settings.js';
import { identityIndex } from './identity.js';
import { summarize } from './runs.js';
import * as store from './store.js';

/** Everything the settings page needs on load. */
export async function getAdminState() {
  const settings = await getSettings();
  const seed = await getSeedState();
  const cases = seed ? Object.values(seed.cases || {}) : [];
  return {
    settings,
    defaults: SETTINGS_DEFAULTS,
    periodFields: PERIOD_FIELDS,
    seed: seed
      ? {
          seedTag: seed.seedTag,
          releaseDemoKey: releaseSeedFor(seed)?.key || null,
          releaseVerified: seed.cases?.F02?.verify?.release?.match ?? null,
          projectKey: seed.projectKey,
          submitted: cases.filter((c) => c.submitted).length,
          verified: cases.filter((c) => c.verify).length,
          matched: cases.filter((c) => c.verify && c.verify.match).length,
        }
      : null,
  };
}

/** Validates and saves a settings patch. Returns `{ saved, errors, settings }`. */
export async function updateSettings(input) {
  const { patch, errors } = normalizeSettings(input);
  if (Object.keys(errors).length) return { saved: false, errors };
  const settings = await saveSettings(patch);
  return { saved: true, errors: {}, settings };
}

// One health-check line. status: ok | warn | fail | info.
const check = (id, label, status, detail) => ({ id, label, status, detail });

/** Cheap checks of what a run needs. No Teamwork Graph call (that is slow). */
export async function healthCheck() {
  const settings = await getSettings();
  const checks = [];

  // 1. The "Approved by" field.
  try {
    const found = await findFieldId(APPROVED_BY_NAME);
    if (!found) checks.push(check('field', '"Approved by" field', 'fail', 'No field named "Approved by". Use "Set up demo field" or create a user-picker field with that name.'));
    else if (found !== settings.approvedByFieldId) checks.push(check('field', '"Approved by" field', 'warn', `Found ${found}, but settings use ${settings.approvedByFieldId || 'none'}. The next run fixes this automatically.`));
    else checks.push(check('field', '"Approved by" field', 'ok', found));
  } catch (e) {
    checks.push(check('field', '"Approved by" field', 'fail', e.message));
  }

  // 2. Change records the JQL finds (all time).
  try {
    const { body } = await call(
      'count change records',
      api.asUser().requestJira(route`/rest/api/3/search/approximate-count`, jsonRequest('POST', { jql: settings.changeJql })),
    );
    const n = Number(body.count) || 0;
    checks.push(check('jql', 'Change records', n > 0 ? 'ok' : 'warn', n > 0 ? `About ${n} match "${settings.changeJql}".` : `Nothing matches "${settings.changeJql}".`));
  } catch (e) {
    checks.push(check('jql', 'Change records', 'fail', `The JQL failed: ${e.message}`));
  }

  // 3–6. Storage and the latest run.
  let latest = null;
  try {
    await store.ensureSchema();
    [latest] = await store.listRuns(1);
    checks.push(check('storage', 'Result storage', 'ok', 'Database ready.'));
  } catch (e) {
    checks.push(check('storage', 'Result storage', 'fail', e.message));
  }
  if (!latest) {
    checks.push(check('run', 'Latest run', 'info', 'No runs yet. Start one from the Avalon page.'));
  } else {
    const rows = (await store.runRowsFull(latest.id)).map((r) => ({ ...r, input: r.input_json ? JSON.parse(r.input_json) : null }));
    const s = summarize(rows);
    const when = new Date(Number(latest.finished_at || latest.started_at)).toISOString().slice(0, 16).replace('T', ' ');
    checks.push(check('run', 'Latest run', latest.status === 'finished' ? 'ok' : 'warn', `${latest.id}, ${latest.status}, ${when} UTC: ${s.evaluated}/${s.population} evaluated.`));
    const withPrs = rows.filter((r) => r.input && (r.input.pullRequests || []).length).length;
    const withDeploys = rows.filter((r) => r.input && (r.input.deployments || []).length).length;
    checks.push(check('dev', 'Development evidence', withPrs && withDeploys ? 'ok' : 'warn', `${withPrs} changes with pull requests, ${withDeploys} with deployments, of ${rows.length}.`));
    const readProblems = rows.filter((r) => r.error || (r.input && r.input.evidence && (r.input.evidence.errors || []).length)).length;
    checks.push(check('reads', 'Evidence reads', readProblems ? 'warn' : 'ok', readProblems ? `${readProblems} changes had read errors in the latest run. Open them on the Avalon page; a retest usually clears temporary errors.` : 'No read errors in the latest run.'));
  }

  // 7. Service accounts and identities.
  const bots = (settings.serviceAccounts || []).length;
  checks.push(check('bots', 'Service accounts', bots ? 'ok' : 'info', bots ? `${bots} listed. Their approvals never count as independent.` : 'None listed. Add bot accounts so their approvals are not counted.'));
  const queue = latest ? await unmappedQueue(latest.id, settings) : [];
  checks.push(check('identity', 'People without an Atlassian account', queue.length ? 'warn' : 'ok', queue.length ? `${queue.length} unmapped. Their changes report "insufficient" until mapped.` : 'Everyone in the latest run is mapped.'));

  // 8. Rovo agent and MCP tools read stored runs only (Teamwork Graph reads fail in actions).
  checks.push(
    check(
      'agent',
      'Rovo agent and MCP tools',
      latest ? 'ok' : 'info',
      latest
        ? 'Avalon Auditor in Rovo chat and the MCP tools test_change, sample_population and get_exceptions answer from the latest stored run.'
        : 'Avalon Auditor in Rovo chat and the MCP tools answer from stored runs. Run a test first.',
    ),
  );
  return { checks, checkedAt: Date.now() };
}

/**
 * Code-host people in the latest (or given) run that still have no Atlassian
 * account and no mapping. Returns [{ key, label, role, changes, prIds }].
 */
export async function unmappedQueue(runId = null, settings = null) {
  const s = settings || (await getSettings());
  let id = runId;
  if (!id) {
    await store.ensureSchema();
    const [latest] = await store.listRuns(1);
    if (!latest) return [];
    id = latest.id;
  }
  const mapped = identityIndex(s.identityMap);
  const byKey = new Map();
  for (const row of await store.runMetas(id)) {
    let meta;
    try {
      meta = JSON.parse(row.meta_json);
    } catch {
      continue;
    }
    for (const p of (meta && meta.unmapped) || []) {
      if (mapped.has(p.key)) continue; // mapped since this run; the next run resolves it
      const entry = byKey.get(p.key) || { key: p.key, label: p.label, role: p.role, changes: [], prIds: [] };
      if (!entry.changes.includes(row.change_key)) entry.changes.push(row.change_key);
      for (const pr of p.prIds || []) if (!entry.prIds.includes(pr)) entry.prIds.push(pr);
      byKey.set(p.key, entry);
    }
  }
  return [...byKey.values()].sort((a, b) => b.changes.length - a.changes.length);
}
