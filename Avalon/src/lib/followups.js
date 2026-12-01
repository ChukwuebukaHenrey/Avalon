// Exceptions tab backend (HANDOFF §7 step 5c): exception list with state,
// manual state changes (risk accepted / reopen), Jira follow-up creation and
// CSV export. Runs as the signed-in user from UI resolvers. Verdicts and
// reasons always come from the stored run, never from the page.
import api, { route } from '@forge/api';
import { call, jsonRequest } from './http.js';
import { pickIssueType } from './seed.js';
import { getSettings } from './demo.js';
import { tableRow } from './runs.js';
import {
  exceptionItems, mergeStates, countByStatus, validateStateUpdate, followUpIssue, exceptionsCsv, projectKeyOf, FOLLOW_UP_LABEL,
} from './exceptions.js';
import { isJiraAdmin, canView, hiddenMessage } from './access.js';
import * as store from './store.js';

const BUDGET_MS = 18000; // stay well inside the 25 s resolver limit
const MAX_PER_CALL = 8;

async function runItems(runId) {
  const run = await store.getRun(runId);
  if (!run) throw new Error(`Run ${runId} not found.`);
  const rows = (await store.runRowsFull(runId)).map(tableRow);
  return mergeStates(exceptionItems(rows), await store.listExceptionStates());
}

/** The run's exceptions with their state, and counts per status. */
export async function getExceptions(runId) {
  await store.ensureSchema();
  const items = await runItems(runId);
  return { runId, items, counts: countByStatus(items) };
}

/** Accepts a risk (with a note) or reopens an exception. Returns the saved item state. */
export async function updateException(accountId, input) {
  const { patch, error } = validateStateUpdate(input);
  if (error) throw new Error(error);
  // Accepting a risk (or reopening one) is a sign-off, printed on the
  // workpaper with the decider's name: Jira admins only (audit finding 5).
  if (!(await isJiraAdmin())) throw new Error('Only Jira admins can accept a risk or reopen an exception. Ask an admin, or create a follow-up instead.');
  if (!(await canView(patch.changeKey))) throw new Error(hiddenMessage(patch.changeKey));
  await store.ensureSchema();
  await store.setExceptionStatus(patch, accountId, Date.now());
  return { state: await store.getExceptionState(patch.changeKey, patch.control) };
}

async function createIssue(projectKey, issueTypeId, item, runId) {
  const { summary, description } = followUpIssue(item, runId);
  const created = await call(
    `create follow-up for ${item.changeKey} ${item.control}`,
    api.asUser().requestJira(
      route`/rest/api/3/issue`,
      jsonRequest('POST', {
        fields: { project: { key: projectKey }, issuetype: { id: issueTypeId }, summary, description, labels: [FOLLOW_UP_LABEL] },
      }),
    ),
  );
  return created.body.key;
}

async function linkToChange(followUpKey, changeKey) {
  await call(
    `link ${followUpKey} ${changeKey}`,
    api.asUser().requestJira(
      route`/rest/api/3/issueLink`,
      jsonRequest('POST', { type: { name: 'Relates' }, inwardIssue: { key: followUpKey }, outwardIssue: { key: changeKey } }),
    ),
  );
}

/**
 * Creates Jira follow-up items for `targets` ([{ changeKey, control }]) of a
 * run, as the user. Processes up to MAX_PER_CALL within BUDGET_MS; the page
 * calls again with `remaining`. Exceptions that already have a follow-up, or
 * are not exceptions in this run, are skipped. A failed link is reported but
 * keeps the created item.
 */
export async function createFollowUps(accountId, runId, targets) {
  if (!Array.isArray(targets) || !targets.length) throw new Error('Choose at least one exception.');
  await store.ensureSchema();
  const started = Date.now();
  const items = await runItems(runId);
  const byKey = new Map(items.map((i) => [`${i.changeKey}|${i.control}`, i]));
  const settings = await getSettings();
  const typeByProject = new Map();
  const created = [];
  const skipped = [];
  const failed = [];
  let n = 0;
  for (; n < targets.length && n < MAX_PER_CALL && Date.now() - started < BUDGET_MS; n++) {
    const t = targets[n] || {};
    const item = byKey.get(`${t.changeKey}|${t.control}`);
    if (!item) {
      skipped.push({ ...t, reason: 'Not an exception in this run.' });
      continue;
    }
    // Re-read the state so a second click or a second user can't create a duplicate.
    const state = await store.getExceptionState(item.changeKey, item.control);
    if (state && state.followup_key) {
      skipped.push({ changeKey: item.changeKey, control: item.control, reason: `Follow-up ${state.followup_key} already exists.` });
      continue;
    }
    try {
      const projectKey = settings.followUpProjectKey || projectKeyOf(item.changeKey);
      if (!typeByProject.has(projectKey)) typeByProject.set(projectKey, await pickIssueType(projectKey, 'Task'));
      const key = await createIssue(projectKey, typeByProject.get(projectKey).id, item, runId);
      await store.setFollowUp(item.changeKey, item.control, key, accountId, Date.now());
      let linkError = null;
      try {
        await linkToChange(key, item.changeKey);
      } catch (e) {
        linkError = e.message;
      }
      created.push({ changeKey: item.changeKey, control: item.control, key, linkError });
    } catch (e) {
      failed.push({ changeKey: item.changeKey, control: item.control, error: e.message });
    }
  }
  return { created, skipped, failed, remaining: targets.slice(n) };
}

/** CSV text of the run's exceptions. `names` (accountId → display name) comes from the page. */
export async function exportExceptions(runId, names, visibleItems) {
  const items = visibleItems || (await getExceptions(runId)).items;
  const safeNames = names && typeof names === 'object' ? names : {};
  return { filename: `avalon-exceptions-${runId}.csv`, csv: exceptionsCsv(items, runId, safeNames), count: items.length };
}
