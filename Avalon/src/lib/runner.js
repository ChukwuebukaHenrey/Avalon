// Page-driven test runs (brief I1 #1): the open Avalon page starts a run, then
// calls runStep repeatedly. Each step evaluates the next batch of pending
// changes (up to BATCH, within BUDGET_MS) as the user, because Teamwork Graph
// reads only work from UI resolvers. Results go to Forge SQL (store.js).
import { searchChangeRecords, findFieldId } from './changes.js';
import { assembleChange } from './evidence.js';
import { getSettings, saveSettings, APPROVED_BY_NAME } from './demo.js';
import { evaluateChange, DEFAULT_CONFIG } from '../engine/evaluate.js';
import { snapshotHash, resultRow, summarize, validPeriod } from './runs.js';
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

const engineConfig = (settings) => ({ ...DEFAULT_CONFIG, serviceAccounts: settings.serviceAccounts || [] });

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
  return { runId: id, population: keys.length, jql };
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
  for (const item of batch) {
    if (Date.now() - started > BUDGET_MS) break;
    const t0 = Date.now();
    try {
      const { change } = await assembleChange(cloudId, item.change_key, settings);
      const result = evaluateChange(change, config);
      await store.saveResult(runId, item.change_key, resultRow(change, result, Date.now() - t0), Date.now());
    } catch (e) {
      await store.saveError(runId, item.change_key, e.message, Date.now());
    }
  }

  const rows = await store.runRows(runId);
  const summary = summarize(rows);
  if (summary.pending === 0) await store.finishRun(runId, 'finished', summary, Date.now());
  return { runId, status: summary.pending === 0 ? 'finished' : 'running', summary };
}

/** A run with its per-change verdict rows (no JSON blobs). */
export async function getRunWithRows(runId) {
  await store.ensureSchema();
  const run = await store.getRun(runId);
  if (!run) return null;
  const rows = await store.runRows(runId);
  return { run: { ...run, settings_json: undefined, summary: summarize(rows) }, rows };
}

export async function listRuns() {
  await store.ensureSchema();
  return store.listRuns();
}
