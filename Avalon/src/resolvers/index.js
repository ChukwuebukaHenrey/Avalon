// UI resolvers. These run as the signed-in user from the Avalon page, which is
// the only place Teamwork Graph reads work (HANDOFF §5 #6).
import Resolver from '@forge/resolver';
import { getAppContext } from '@forge/api';
import { jiraLinks } from '../lib/jiraLinks.js';
import { DEFAULT_CONFIG, VERDICTS } from '../engine/evaluate';
import { ensureApprovedByField, getSettings, probeApprovalEdit } from '../lib/demo';
import { seedStep, verifyStep, resetStep, reviewDemo, reviewDemoState } from '../lib/demoseed';
import { startRun, runStep, getRunWithRows, listRuns, getRunTable, getLatestRunTable, getRunChange, getLatestForChange, cancelRun } from '../lib/runner';
import { quarterOf } from '../lib/runs';
import { getAdminState, updateSettings, healthCheck, unmappedQueue } from '../lib/admin';
import { getExceptions, updateException, createFollowUps, exportExceptions } from '../lib/followups';
import { previewSample, spaces, publishWorkpaper, listWorkpapers, checkWorkpaper } from '../lib/workpapers';
import { visibleKeys, visibleTable, canView, hiddenMessage, keepVisible, redactRows } from '../lib/access';
import { countByStatus } from '../lib/exceptions';

const resolver = new Resolver();

// Returns `{ ok: true, ...result }` or `{ ok: false, error }` so the page can show failures.
const safely = (fn) => async (req) => {
  try {
    return { ok: true, ...(await fn(req)) };
  } catch (e) {
    // Let Forge's consent error reach the page so it can show "Allow access".
    if (e && e.message === 'Authentication Required') throw e;
    console.error('AVALON', e.message);
    return { ok: false, error: e.message };
  }
};

// Settings and demo tools run only from the Jira admin page, which Jira shows to
// admins only. All resolvers share one function, so each privileged resolver
// checks the module the call came from.
const ADMIN_MODULE = 'avalon-admin-page';
const adminOnly = (fn) => (req) => {
  if (!req.context || req.context.moduleKey !== ADMIN_MODULE) throw new Error('This can only be done from the Avalon settings page.');
  return fn(req);
};

// Same message whether the change has no result or the user can't view it,
// so the answer doesn't reveal that a hidden change exists.
const mustView = async (key) => {
  if (!key || !(await canView(key))) throw new Error(hiddenMessage(key));
};

// Health check used by the placeholder page: proves the bundled engine loads.
resolver.define('getStatus', async () => ({
  app: 'Avalon',
  engine: { verdicts: VERDICTS, defaults: DEFAULT_CONFIG },
  settings: await getSettings(),
}));

// Demo setup: find or create the "Approved by" field and save its id.
resolver.define('demoSetup', safely(adminOnly(() => ensureApprovedByField())));

// One-issue check that the "Approved by" edit lands in the changelog.
resolver.define('demoProbe', safely(adminOnly(({ context }) => probeApprovalEdit(context.accountId))));

// Demo seeding, live verification and reset; the page calls each in a loop.
resolver.define('demoSeed', safely(adminOnly(({ context }) => seedStep(context.accountId))));
resolver.define('demoVerify', safely(adminOnly(({ payload, context }) => verifyStep(context.cloudId, { restart: (payload && payload.restart) || false }))));
resolver.define('demoReset', safely(adminOnly(() => resetStep())));
// Changed-evidence demo: flip or restore the clean change's PR reviewer decision.
resolver.define('demoReview', safely(adminOnly(({ payload }) => reviewDemo(payload && payload.mode))));
resolver.define('demoReviewState', safely(adminOnly(() => reviewDemoState())));

// Test runs: the page starts a run, then calls runStep until it is finished.
resolver.define('runStart', safely(({ payload, context }) => startRun(context.accountId, (payload && payload.period) || quarterOf())));
resolver.define('runStep', safely(({ payload, context }) => runStep(context.cloudId, payload.runId)));
resolver.define('runGet', safely(async ({ payload }) => {
  const data = await getRunWithRows(payload.runId);
  if (!data) return { data };
  const visible = await visibleKeys(data.rows.map((r) => r.change_key));
  const { items, hidden } = keepVisible(data.rows, visible, (r) => r.change_key);
  return { data: { ...data, rows: items, hiddenRows: hidden } };
}));
resolver.define('runList', safely(async () => ({ runs: await listRuns() })));
resolver.define('runCancel', safely(({ payload }) => cancelRun(payload.runId)));

// Read-only views for the Custom UI page (brief I3) and the issue panel.
// `bootstrap`: who is looking, the default period, setup state, the latest run with its table.
resolver.define('bootstrap', safely(async ({ context }) => {
  const settings = await getSettings();
  return {
    accountId: context.accountId,
    settingsPath: jiraLinks(getAppContext()).settings,
    defaultPeriod: quarterOf(),
    setup: { approvedByFieldId: settings.approvedByFieldId || null, serviceAccounts: settings.serviceAccounts || [] },
    latest: await visibleTable(await getLatestRunTable()),
  };
}));
resolver.define('runTable', safely(async ({ payload }) => ({ data: await visibleTable(await getRunTable(payload.runId)) })));
resolver.define('runChange', safely(async ({ payload }) => {
  await mustView(payload.changeKey);
  return { data: await getRunChange(payload.runId, payload.changeKey) };
}));
resolver.define('changeLatest', safely(async ({ payload, context }) => {
  const asked = payload && payload.changeKey;
  const key = asked || (context.extension && context.extension.issue && context.extension.issue.key);
  // The issue panel shows on an issue the user is already viewing; a key sent
  // by the page is checked.
  if (asked) await mustView(asked);
  return { key, appPath: jiraLinks(getAppContext()).app, data: key ? await getLatestForChange(key) : null };
}));

// Exceptions tab: state, risk acceptance, Jira follow-ups (page loops on
// `remaining`), CSV export. Verdicts and reasons come from the stored run.
const visibleExceptions = async (runId) => {
  const all = await getExceptions(runId);
  const visible = await visibleKeys(all.items.map((i) => i.changeKey));
  const { items, hidden } = keepVisible(all.items, visible, (i) => i.changeKey);
  return { ...all, items, counts: countByStatus(items), hiddenItems: hidden };
};
resolver.define('exceptionsGet', safely(({ payload }) => visibleExceptions(payload.runId)));
resolver.define('exceptionUpdate', safely(({ payload, context }) => updateException(context.accountId, payload)));
resolver.define('followUpCreate', safely(async ({ payload, context }) => {
  const targets = Array.isArray(payload.targets) ? payload.targets : [];
  const visible = await visibleKeys(targets.map((t) => t && t.changeKey));
  return createFollowUps(context.accountId, payload.runId, keepVisible(targets, visible, (t) => t && t.changeKey).items);
}));
resolver.define('exceptionsCsv', safely(async ({ payload }) => {
  const { items } = await visibleExceptions(payload.runId);
  return exportExceptions(payload.runId, payload.names, items);
}));

// Workpapers tab: reproducible sample preview, publish to Confluence as the
// user, published list and integrity check against the stored fingerprint.
resolver.define('samplePreview', safely(async ({ payload, context }) => {
  const s = await previewSample(payload.runId, payload.size, payload.seed, { source: 'page', drawnBy: context.accountId });
  return { ...s, rows: redactRows(s.rows, await visibleKeys(s.rows.map((r) => r.key))) };
}));
resolver.define('confluenceSpaces', safely(() => spaces()));
resolver.define('workpaperPublish', safely(({ payload, context }) => publishWorkpaper(context.accountId, payload || {})));
resolver.define('workpaperList', safely(() => listWorkpapers()));
resolver.define('workpaperCheck', safely(({ payload }) => checkWorkpaper(payload.id)));

// Settings page (Jira admin page): see adminOnly above.
resolver.define('settingsGet', safely(() => getAdminState()));
resolver.define('settingsSave', safely(adminOnly(({ payload }) => updateSettings(payload && payload.settings))));
resolver.define('healthCheck', safely(adminOnly(() => healthCheck())));
resolver.define('unmappedQueue', safely(adminOnly(async () => ({ people: await unmappedQueue() }))));

export const handler = resolver.getDefinitions();
