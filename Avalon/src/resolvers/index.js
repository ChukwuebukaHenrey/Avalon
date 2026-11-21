// UI resolvers. These run as the signed-in user from the Avalon page, which is
// the only place Teamwork Graph reads work (HANDOFF §5 #6).
import Resolver from '@forge/resolver';
import { DEFAULT_CONFIG, VERDICTS } from '../engine/evaluate';
import { ensureApprovedByField, getSettings, probeApprovalEdit } from '../lib/demo';
import { seedStep, verifyStep, resetStep } from '../lib/demoseed';
import { startRun, runStep, getRunWithRows, listRuns, getRunTable, getLatestRunTable, getRunChange, getLatestForChange, cancelRun } from '../lib/runner';
import { quarterOf } from '../lib/runs';
import { getAdminState, updateSettings, healthCheck, unmappedQueue } from '../lib/admin';
import { getExceptions, updateException, createFollowUps, exportExceptions } from '../lib/followups';
import { previewSample, spaces, publishWorkpaper, listWorkpapers, checkWorkpaper } from '../lib/workpapers';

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

// Health check used by the placeholder page: proves the bundled engine loads.
resolver.define('getStatus', async () => ({
  app: 'Avalon',
  engine: { verdicts: VERDICTS, defaults: DEFAULT_CONFIG },
  settings: await getSettings(),
}));

// Demo setup: find or create the "Approved by" field and save its id.
resolver.define('demoSetup', safely(() => ensureApprovedByField()));

// One-issue check that the "Approved by" edit lands in the changelog.
resolver.define('demoProbe', safely(({ context }) => probeApprovalEdit(context.accountId)));

// Demo seeding, live verification and reset; the page calls each in a loop.
resolver.define('demoSeed', safely(({ context }) => seedStep(context.accountId)));
resolver.define('demoVerify', safely(({ payload, context }) => verifyStep(context.cloudId, { restart: (payload && payload.restart) || false })));
resolver.define('demoReset', safely(() => resetStep()));

// Test runs: the page starts a run, then calls runStep until it is finished.
resolver.define('runStart', safely(({ payload, context }) => startRun(context.accountId, (payload && payload.period) || quarterOf())));
resolver.define('runStep', safely(({ payload, context }) => runStep(context.cloudId, payload.runId)));
resolver.define('runGet', safely(async ({ payload }) => ({ data: await getRunWithRows(payload.runId) })));
resolver.define('runList', safely(async () => ({ runs: await listRuns() })));
resolver.define('runCancel', safely(({ payload }) => cancelRun(payload.runId)));

// Read-only views for the Custom UI page (brief I3) and the issue panel.
// `bootstrap`: who is looking, the default period, setup state, the latest run with its table.
resolver.define('bootstrap', safely(async ({ context }) => {
  const settings = await getSettings();
  return {
    accountId: context.accountId,
    defaultPeriod: quarterOf(),
    setup: { approvedByFieldId: settings.approvedByFieldId || null, serviceAccounts: settings.serviceAccounts || [] },
    latest: await getLatestRunTable(),
  };
}));
resolver.define('runTable', safely(async ({ payload }) => ({ data: await getRunTable(payload.runId) })));
resolver.define('runChange', safely(async ({ payload }) => ({ data: await getRunChange(payload.runId, payload.changeKey) })));
resolver.define('changeLatest', safely(async ({ payload, context }) => {
  const key = (payload && payload.changeKey) || (context.extension && context.extension.issue && context.extension.issue.key);
  return { key, data: key ? await getLatestForChange(key) : null };
}));

// Exceptions tab: state, risk acceptance, Jira follow-ups (page loops on
// `remaining`), CSV export. Verdicts and reasons come from the stored run.
resolver.define('exceptionsGet', safely(({ payload }) => getExceptions(payload.runId)));
resolver.define('exceptionUpdate', safely(({ payload, context }) => updateException(context.accountId, payload)));
resolver.define('followUpCreate', safely(({ payload, context }) => createFollowUps(context.accountId, payload.runId, payload.targets)));
resolver.define('exceptionsCsv', safely(({ payload }) => exportExceptions(payload.runId, payload.names)));

// Workpapers tab: reproducible sample preview, publish to Confluence as the
// user, published list and integrity check against the stored fingerprint.
resolver.define('samplePreview', safely(({ payload }) => previewSample(payload.runId, payload.size, payload.seed)));
resolver.define('confluenceSpaces', safely(() => spaces()));
resolver.define('workpaperPublish', safely(({ payload, context }) => publishWorkpaper(context.accountId, payload || {})));
resolver.define('workpaperList', safely(() => listWorkpapers()));
resolver.define('workpaperCheck', safely(({ payload }) => checkWorkpaper(payload.id)));

// Settings page (Jira admin page). All resolvers share one function, so writes
// check that the call comes from the admin page, which Jira shows to admins only.
const ADMIN_MODULE = 'avalon-admin-page';
const adminOnly = (fn) => (req) => {
  if (!req.context || req.context.moduleKey !== ADMIN_MODULE) throw new Error('Settings can only be changed from the Avalon settings page.');
  return fn(req);
};
resolver.define('settingsGet', safely(() => getAdminState()));
resolver.define('settingsSave', safely(adminOnly(({ payload }) => updateSettings(payload && payload.settings))));
resolver.define('healthCheck', safely(adminOnly(() => healthCheck())));
resolver.define('unmappedQueue', safely(adminOnly(async () => ({ people: await unmappedQueue() }))));

export const handler = resolver.getDefinitions();
