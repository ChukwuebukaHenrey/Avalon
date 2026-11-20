// UI resolvers. These run as the signed-in user from the Avalon page, which is
// the only place Teamwork Graph reads work (HANDOFF §5 #6).
import Resolver from '@forge/resolver';
import { DEFAULT_CONFIG, VERDICTS } from '../engine/evaluate';
import { ensureApprovedByField, getSettings, probeApprovalEdit } from '../lib/demo';
import { seedStep, verifyStep, resetStep } from '../lib/demoseed';
import { startRun, runStep, getRunWithRows, listRuns } from '../lib/runner';
import { quarterOf } from '../lib/runs';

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

export const handler = resolver.getDefinitions();
