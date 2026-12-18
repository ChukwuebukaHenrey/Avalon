// Page-driven test runs (brief I1 #1): the open Avalon page starts a run, then
// calls runStep repeatedly. Each step evaluates the next batch of pending
// changes (up to BATCH, within BUDGET_MS) as the user, because Teamwork Graph
// reads only work from UI resolvers. Results go to Forge SQL (store.js).
import { searchChangeRecords, findFieldId } from './changes.js';
import { getSeedState } from './demoseed.js';
import { RELEASE_CHECK } from './demoScope.js';
import { releaseSeedFor } from './releaseDemo.js';
import { assembleChange } from './evidence.js';
import { getSettings, saveSettings, APPROVED_BY_NAME } from './demo.js';
import { evaluateChange } from '../engine/evaluate.js';
import { engineConfig } from './settings.js';
import { snapshotHash, resultRow, summarize, validPeriod, tableRow } from './runs.js';
import { findCandidates, changeRecordsAmong, workItemDeployments, evaluateUntraced, summarizeDeployments } from './orphans.js';
import * as store from './store.js';

const BATCH = 20;
const BUDGET_MS = 15000;
const MAX_POPULATION = 2000;

/** Settings for a run; re-finds the "Approved by" field if the saved id is stale. */
async function runSettings() {
  let settings = await getSettings();
  const fieldId = await findFieldId(APPROVED_BY_NAME);
  if (fieldId && fieldId !== settings.approvedByFieldId) settings = await saveSettings({ approvedByFieldId: fieldId });
  return settings;
}

/** Snapshots the population for `period` and records a new run. */
export async function startRun(accountId, period) {
  if (!validPeriod(period)) throw new Error('Period must be two dates (YYYY-MM-DD), start before end.');
  await store.ensureSchema();
  const settings = await runSettings();
  const keys = [];
  let jql = null;
  let token = null;
  do {
    const page = await searchChangeRecords(settings, period, token);
    jql = page.jql;
    keys.push(...page.issues);
    token = page.nextPageToken;
  } while (token && keys.length < MAX_POPULATION);
  if (token) throw new Error(`More than ${MAX_POPULATION} change records in the period; narrow the scope.`);

  const startedAt = Date.now();
  const id = `run-${startedAt}`;
  const used = { ...settings, engine: engineConfig(settings) };
  await store.createRun({ id, period, startedBy: accountId, startedAt, jql, settings: used, keys, snapshotHash: snapshotHash(keys.map((k) => k.key)) });
  // Deployment-side C4: snapshot the deployed work items in scope. A failed
  // search is recorded (shown as "not measured"), never treated as zero orphans.
  let deploy;
  try {
    const found = await findCandidates(settings.deploymentScopeJql, RELEASE_CHECK ? await getSeedState() : null);
    deploy = { jql: found.jql.replace(/\s+ORDER BY.*$/i, ''), candidates: found.candidates.length };
    await store.createDeploymentCandidates(id, found.candidates, deploy);
  } catch (e) {
    deploy = { jql: null, error: e.message };
    await store.createDeploymentCandidates(id, [], deploy);
  }
  return { runId: id, population: keys.length, jql, deploymentCandidates: deploy.candidates || 0 };
}

/** Evaluates the next batch of pending changes; finishes the run when none are left. */
export async function runStep(cloudId, runId) {
  const started = Date.now();
  await store.ensureSchema();
  const run = await store.getRun(runId);
  if (!run) throw new Error(`Run ${runId} not found.`);
  if (run.status !== 'running') return { runId, status: run.status, summary: JSON.parse(run.summary_json || '{}') };
  const settings = JSON.parse(run.settings_json);
  const config = settings.engine;

  const batch = await store.nextPending(runId, BATCH);
  // Read the active installation's demo binding once per batch. A KVS outage
  // only makes revision evidence unavailable, never a successful match.
  const releaseSeed = batch.length ? await getSeedState().then(releaseSeedFor).catch(() => null) : null;
  for (const item of batch) {
    if (Date.now() - started > BUDGET_MS) break;
    const t0 = Date.now();
    try {
      const { change, meta } = await assembleChange(cloudId, item.change_key, settings, releaseSeed);
      const result = evaluateChange(change, config);
      await store.saveResult(runId, item.change_key, resultRow(change, result, Date.now() - t0), Date.now(), meta);
    } catch (e) {
      await store.saveError(runId, item.change_key, e.message, Date.now());
    }
  }

  let rows = await store.runRows(runId);
  if (summarize(rows).pending === 0 && Date.now() - started < BUDGET_MS) {
    await stepDeployments(cloudId, runId, run, settings, config, started);
  }
  rows = await store.runRows(runId);
  const summary = summarize(rows);
  const deployments = summarizeDeployments(await store.runDeployments(runId));
  const done = summary.pending === 0 && deployments.pending === 0;
  const full = { ...summary, deployments };
  if (done) await store.finishRun(runId, 'finished', full, Date.now());
  return { runId, status: done ? 'finished' : 'running', summary: full };
}

/** Evaluates the next deployment candidates (orphans.js) within the step budget. */
async function stepDeployments(cloudId, runId, run, settings, config, started) {
  const period = { start: run.period_start, end: run.period_end };
  const batch = await store.nextPendingDeployments(runId, BATCH);
  for (const item of batch) {
    if (Date.now() - started > BUDGET_MS) break;
    try {
      const links = item.links_json ? JSON.parse(item.links_json) : [];
      const traced = await changeRecordsAmong(settings.changeJql, links);
      if (traced.length) {
        await store.saveDeploymentCandidate(runId, item.work_key, { status: 'traced', traced }, Date.now());
        continue;
      }
      const ev = await workItemDeployments(cloudId, item.work_id);
      if (!ev.ok) throw new Error(`Teamwork Graph read failed: ${(ev.errors[0] && ev.errors[0].message) || 'unknown error'}`);
      if (RELEASE_CHECK && !ev.deployments.length) throw new Error('The submitted deployment is not yet visible in Teamwork Graph.');
      await store.saveDeploymentCandidate(runId, item.work_key, { status: 'done', deployments: evaluateUntraced(ev.deployments, period, config) }, Date.now());
    } catch (e) {
      await store.saveDeploymentCandidate(runId, item.work_key, { status: 'error', error: e.message }, Date.now());
    }
  }
}

/** Deployment-side C4 for a run: measured flag, search JQL/error, summary and orphan rows. */
export async function getRunDeployments(runId, run) {
  const info = run && run.deploy_json ? JSON.parse(run.deploy_json) : null;
  if (!info) return { measured: false };
  const rows = await store.runDeployments(runId);
  const orphans = rows
    .filter((r) => r.status === 'done')
    .flatMap((r) => (r.deployments || []).filter((d) => d.verdict === 'fail').map((d) => ({ workKey: r.workKey, workTitle: r.summary, ...d })));
  const errors = rows.filter((r) => r.status === 'error').map((r) => ({ workKey: r.workKey, error: r.error }));
  return { measured: !info.error, jql: info.jql, error: info.error || null, summary: summarizeDeployments(rows), orphans, errors };
}

/** A run with its per-change verdict rows (no JSON blobs). */
export async function getRunWithRows(runId) {
  await store.ensureSchema();
  const run = await store.getRun(runId);
  if (!run) return null;
  const rows = await store.runRows(runId);
  return { run: { ...run, settings_json: undefined, summary: summarize(rows) }, rows };
}

/** A run plus compact table rows for every change (the page's Changes and Exceptions views). */
export async function getRunTable(runId) {
  await store.ensureSchema();
  const run = await store.getRun(runId);
  if (!run) return null;
  const full = await store.runRowsFull(runId);
  return { run: publicRun(run, summarize(full)), rows: full.map(tableRow), deployments: await getRunDeployments(runId, run) };
}

/** The newest run (any status) with its table, or null when there are no runs yet. */
export async function getLatestRunTable() {
  await store.ensureSchema();
  const [latest] = await store.listRuns(1);
  return latest ? getRunTable(latest.id) : null;
}

/** One change's stored engine input and result within a run (Change detail). */
export async function getRunChange(runId, changeKey) {
  await store.ensureSchema();
  const row = await store.runChange(runId, changeKey);
  if (!row) return null;
  const parse = (t) => (t ? JSON.parse(t) : null);
  const run = await store.getRun(runId);
  const used = run ? parse(run.settings_json) : null;
  return {
    runId,
    // Engine config the run used (e.g. the emergency window the timeline draws).
    config: (used && used.engine) || null,
    key: row.change_key,
    title: row.title,
    status: row.status,
    error: row.error,
    inputHash: row.input_hash,
    evaluatedAt: row.evaluated_at == null ? null : Number(row.evaluated_at),
    input: parse(row.input_json),
    result: parse(row.result_json),
    meta: parse(row.meta_json),
  };
}

/** Latest stored verdict for a change across runs (issue panel; later test_change). */
export async function getLatestForChange(changeKey) {
  await store.ensureSchema();
  const row = await store.latestChangeResult(changeKey);
  if (!row) return null;
  return {
    ...tableRow(row),
    runId: row.run_id,
    runStartedAt: Number(row.run_started_at),
    evaluatedAt: row.evaluated_at == null ? null : Number(row.evaluated_at),
    period: { start: row.period_start, end: row.period_end },
  };
}

/** Stops a running run; changes already evaluated keep their results. */
export async function cancelRun(runId) {
  await store.ensureSchema();
  const run = await store.getRun(runId);
  if (!run) throw new Error(`Run ${runId} not found.`);
  if (run.status !== 'running') return { runId, status: run.status };
  const summary = summarize(await store.runRows(runId));
  await store.finishRun(runId, 'cancelled', summary, Date.now());
  return { runId, status: 'cancelled', summary };
}

// Run fields safe to send to the page (no settings blob), with numbers as numbers.
function publicRun(run, summary) {
  const num = (v) => (v == null ? null : Number(v));
  return {
    id: run.id,
    period: { start: run.period_start, end: run.period_end },
    status: run.status,
    startedBy: run.started_by,
    startedAt: num(run.started_at),
    finishedAt: num(run.finished_at),
    population: num(run.population),
    snapshotHash: run.snapshot_hash,
    jql: run.jql,
    error: run.error,
    summary,
  };
}

export async function listRuns() {
  await store.ensureSchema();
  const rows = await store.listRuns();
  return rows.map((r) => publicRun(r, r.summary_json ? JSON.parse(r.summary_json) : null));
}
