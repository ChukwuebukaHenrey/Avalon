// Rovo actions and MCP tools (brief I1 #7, HANDOFF §5 decision). Every GET
// action reads stored results from Forge SQL; none calls the Teamwork Graph or
// the engine, so the agent can't compute or override a verdict. A fresh test
// is the "Run test" button on the Avalon page. The one CREATE action makes Jira
// follow-up items for stored exceptions, as the user, after chat confirmation.
import { getLatestForChange, getRunDeployments } from './runner.js';
import { getExceptions, createFollowUps } from './followups.js';
import { previewSample, displayNames } from './workpapers.js';
import { parsePeriod } from './periods.js';
import { newSeed, SAMPLE_METHOD } from './sampling.js';
import { CONTROL_NAMES } from './exceptions.js';
import { CONTROL_DEFINITIONS, LIMITATIONS, periodText } from './workpaper.js';
import { getSettings } from './demo.js';
import { engineConfig } from './settings.js';
import { canView, visibleKeys, keepVisible, redactRows, hiddenMessage } from './access.js';
import * as store from './store.js';

const KEY = /^[A-Z][A-Z0-9_]*-\d+$/;
const NOTE = 'Stored result from an Avalon run. Avalon does not retest from chat; use "Run test" on the Avalon page for a fresh result.';

// Returns the handler's result, or { error } with the message word for word.
const guarded = (fn) => async (payload, context) => {
  try {
    return await fn(payload || {}, context || {});
  } catch (e) {
    console.error('AVALON action', e.message);
    return { error: e.message };
  }
};

const accountOf = (payload, context) =>
  (context.principal && context.principal.accountId) || (payload.context && payload.context.accountId) || context.accountId || null;

/** Newest finished run for a period, or throws with what to do. */
async function finishedRun(period) {
  await store.ensureSchema();
  const run = (await store.listRuns(100)).find((r) => r.status === 'finished' && r.period_start === period.start && r.period_end === period.end);
  if (!run) throw new Error(`No finished Avalon run for ${periodText(period)}. Open the Avalon page and run the test for that period.`);
  return run;
}

const verdicts = (row) =>
  Object.fromEntries(Object.keys(CONTROL_NAMES).map((c) => [c, { control: CONTROL_NAMES[c], verdict: row.controls[c], reason: row.reasons ? row.reasons[c] : null }]));

/** test_change(changeKey): the change's latest stored verdict and evidence summary. */
export const testChange = guarded(async (payload) => {
  const key = String(payload.changeKey || '').trim().toUpperCase();
  if (!KEY.test(key)) throw new Error('changeKey must look like ABC-123.');
  await store.ensureSchema();
  // Same answer for "no result" and "can't view", so a hidden change isn't revealed.
  const r = (await canView(key)) ? await getLatestForChange(key) : null;
  if (!r) return { changeKey: key, found: false, message: `Avalon has no stored result for ${key}. Run the test for its period on the Avalon page.` };
  const names = await displayNames([r.implementer, r.approver]);
  const states = (await store.listExceptionStates()).filter((s) => s.change_key === key);
  // Keep this advisory separate from C1–C4. A missing result means the saved
  // run did not evaluate the release, so chat must never infer a match.
  const release = r.releaseIntegrity;
  const releaseNote = release?.source === 'synthetic' ? ' Synthetic demo data supplied the revision evidence.' : '';
  return {
    changeKey: key,
    found: true,
    title: r.title,
    runId: r.runId,
    period: periodText(r.period),
    evaluatedAt: r.evaluatedAt ? new Date(r.evaluatedAt).toISOString() : null,
    ageHours: r.evaluatedAt ? Math.round((Date.now() - r.evaluatedAt) / 36e5) : null,
    inPopulation: r.inPopulation,
    overall: r.overall,
    controls: verdicts(r),
    ...(release ? { releaseIntegrity: release } : {}),
    implementer: names[r.implementer] || r.implementer,
    approver: names[r.approver] || r.approver,
    emergency: r.emergency,
    pullRequests: r.prCount,
    productionDeployments: r.productionDeploys,
    readErrors: r.readErrors,
    evidenceHash: r.inputHash,
    exceptionStates: states.map((s) => ({ control: s.control, status: s.status, followUpKey: s.followup_key, note: s.note })),
    note: release ? `${NOTE} Release integrity is a separate advisory and does not change the four control verdicts.${releaseNote}` : NOTE,
  };
});

/** get_exceptions(period): failed or insufficient controls of the period's newest finished run. */
export const listExceptions = guarded(async (payload) => {
  const period = parsePeriod(payload.period);
  const run = await finishedRun(period);
  const all = await getExceptions(run.id);
  const { items, hidden } = keepVisible(all.items, await visibleKeys(all.items.map((i) => i.changeKey)), (i) => i.changeKey);
  const counts = { ...all.counts, hiddenFromYou: hidden };
  // Deployment-side C4: production deployments in the period with no change record.
  const dep = await getRunDeployments(run.id, await store.getRun(run.id));
  const depVisible = dep.measured ? await visibleKeys(dep.orphans.map((o) => o.workKey)) : new Set();
  const orphanDeployments = dep.measured
    ? {
        measured: true,
        deployedWorkItemsChecked: dep.summary.candidates,
        tracedToAChange: dep.summary.traced,
        couldNotRead: dep.summary.failedToRead,
        orphans: dep.orphans
          .filter((o) => depVisible.has(o.workKey.toUpperCase()))
          .map((o) => ({ workItem: o.workKey, deployment: o.name, environment: o.environmentType, deployedAt: o.at, control: 'C4 Deployment traced to a change record', verdict: o.verdict, reason: o.reason })),
      }
    : { measured: false, note: dep.error ? `The search for deployed work items failed: ${dep.error}` : 'Not measured in this run.' };
  const names = await displayNames(items.map((i) => i.implementer));
  const MAX = 100;
  return {
    period: periodText(period),
    runId: run.id,
    counts,
    exceptions: items.slice(0, MAX).map((i) => ({
      changeKey: i.changeKey,
      title: i.title,
      control: `${i.control} ${CONTROL_NAMES[i.control]}`,
      verdict: i.verdict,
      reason: i.reason,
      owner: names[i.implementer] || i.implementer,
      status: i.status,
      followUpKey: i.followUpKey,
      note: i.note,
    })),
    truncated: items.length > MAX,
    orphanDeployments,
    note: NOTE,
  };
});

/** sample_population(period, n, seed): reproducible sample of the newest finished run. */
export const samplePopulation = guarded(async (payload, context) => {
  const period = parsePeriod(payload.period);
  const run = await finishedRun(period);
  const given = payload.seed != null && String(payload.seed).trim() !== '';
  const seed = given ? String(payload.seed).trim() : newSeed();
  const s = await previewSample(run.id, payload.n == null ? 25 : payload.n, seed, { source: 'agent', drawnBy: accountOf(payload, context) });
  const rows = redactRows(s.rows, await visibleKeys(s.rows.map((r) => r.key)));
  return {
    period: periodText(period),
    runId: run.id,
    seed: s.seed,
    seedGenerated: !given,
    size: s.size,
    testedPopulation: s.frameSize,
    populationHash: s.frameHash,
    method: SAMPLE_METHOD,
    sample: rows.map((r) =>
      r.hidden
        ? { draw: r.draw, changeKey: r.key, hidden: "You can't view this change in Jira, so its title and verdicts are left out." }
        : { draw: r.draw, changeKey: r.key, title: r.title, overall: r.overall, controls: r.controls },
    ),
    note: NOTE,
  };
});

/** explain_control(control): definition, the rule settings in force, and known limits. */
export const explainControl = guarded(async (payload) => {
  const id = String(payload.control || '').trim().toUpperCase();
  const ids = id ? [id] : Object.keys(CONTROL_NAMES);
  if (ids.some((c) => !CONTROL_NAMES[c])) throw new Error('control must be C1, C2, C3 or C4 (or empty for all).');
  const cfg = engineConfig(await getSettings());
  return {
    controls: ids.map((c) => ({ control: c, name: CONTROL_NAMES[c], definition: CONTROL_DEFINITIONS[c] })),
    verdicts: {
      pass: 'The evidence shows the control was met.',
      fail: 'The evidence shows the control was not met.',
      insufficient: 'Evidence is missing, hidden or unreadable, so Avalon cannot decide. It never counts as a pass.',
      not_applicable: 'The change had no production deployment in the period, so it is outside the tested population.',
    },
    settings: {
      productionEnvironmentTypes: cfg.productionEnvironmentTypes,
      retroApprovalWindowHours: cfg.retroApprovalWindowHours,
      countFailedDeployments: cfg.countFailedDeployments,
      changesRequestedBlocks: cfg.changesRequestedBlocks,
      serviceAccounts: cfg.serviceAccounts.length,
    },
    limitations: LIMITATIONS,
  };
});

/**
 * create_followups(exceptions): Jira follow-up items for stored exceptions,
 * e.g. "PLAT-12 C1, PLAT-15 C3". Each is taken from the change's newest run.
 */
export const createFollowups = guarded(async (payload, context) => {
  const text = String(payload.exceptions || '');
  const pairs = [...text.matchAll(/([A-Za-z][A-Za-z0-9_]*-\d+)\s*[:/ ]\s*(C[1-4])\b/gi)].map((m) => ({
    changeKey: m[1].toUpperCase(),
    control: m[2].toUpperCase(),
  }));
  if (!pairs.length) throw new Error('List exceptions as change key and control, for example "PLAT-12 C1, PLAT-15 C3".');
  if (pairs.length > 8) throw new Error('Create at most 8 follow-ups at a time from chat; use the Exceptions tab for more.');
  await store.ensureSchema();
  const byRun = new Map();
  const notFound = [];
  const visible = await visibleKeys(pairs.map((p) => p.changeKey));
  for (const p of pairs) {
    const latest = visible.has(p.changeKey) ? await store.latestChangeResult(p.changeKey) : null;
    if (!latest) notFound.push({ ...p, reason: hiddenMessage(p.changeKey) });
    else byRun.set(latest.run_id, [...(byRun.get(latest.run_id) || []), p]);
  }
  const out = { created: [], skipped: notFound, failed: [] };
  for (const [runId, targets] of byRun) {
    const r = await createFollowUps(accountOf(payload, context), runId, targets);
    out.created.push(...r.created);
    out.skipped.push(...r.skipped);
    out.failed.push(...r.failed);
  }
  return out;
});
