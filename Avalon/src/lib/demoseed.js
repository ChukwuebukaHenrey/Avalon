// Demo seeder IO, part 2: seeding the demo scenario (HANDOFF §6 step 3).
//
// The page calls these steps in a loop; each call stops after its time budget
// so it stays inside the 25 s resolver limit. All progress is kept in KVS under
// SEED_KEY, so every step can be re-run and resumes where it stopped.
//   phase A  per case: change record, work item, link, approval  (as the user)
//   phase B  once every deployment time is in the past: PRs and deployments (as the app)
//   verify   per case: live evidence read + engine, compared with the hand label
//   reset    deletes the seeded dev data and issues
import api, { route } from '@forge/api';
import { kvs } from '@forge/kvs';
import { call, jsonRequest } from './http.js';
import { DEFAULT_CHANGE_SETTINGS, fetchChangelog, approvalEvents, approvalFromChangelog, findFieldId } from './changes.js';
import { resolveProject, pickIssueType, pickPeople, createWorkItem, withSeedTag } from './seed.js';
import { buildScenario, readyAt, ROLES } from './scenario.js';
import { seedRecords, verdictsOf, sameVerdicts, reviewDemoSpec } from './seedplan.js';
import { submitDevInfo, submitDeployments, deleteSeededDevData } from './devinfo.js';
import { RELEASE_SEED_VERSION, releaseSeedFor, releaseVerification } from './releaseDemo.js';
import { assembleChange } from './evidence.js';
import { fetchWorkItemDevEvidence } from './twg.js';
import { getSettings, saveSettings, setApprovedBy, ensureApprovedByField, APPROVED_BY_NAME } from './demo.js';
import { evaluateChange, evaluateDeployment } from '../engine/evaluate.js';
import { CHANGE_LABEL, RELEASE_CHECK, SEED_LABEL, SEED_PREFIX, checkSeedState } from './demoScope.js';

const SEED_KEY = 'seed';
const BUDGET_MS = 15000;
const VERIFY_BUDGET_MS = 8000;
const DEVINFO_CHUNK = 10;
const DEPLOYMENT_CHUNK = 50;

export async function getSeedState() {
  const state = (await kvs.get(SEED_KEY)) || null;
  checkSeedState(state);
  return state;
}
const saveSeedState = (st) => kvs.set(SEED_KEY, st);

async function initSeed(accountId) {
  // Preflight before anything is created: every role needs its own real user,
  // or user fields can't hold the planted people and verdicts won't match.
  const { people, realUsersFound } = await pickPeople(ROLES, accountId);
  if (realUsersFound < ROLES.length) {
    throw new Error(
      `The demo needs ${ROLES.length} active users and this site has ${realUsersFound}. ` +
        `Invite ${ROLES.length - realUsersFound} more (Settings → User management → Invite users), then select Seed again. Nothing was created.`,
    );
  }
  // A fresh install has no "Approved by" field yet: find or create it here, so
  // installers don't need a separate setup step.
  const settings = await getSettings();
  if (RELEASE_CHECK || !settings.approvedByFieldId) await ensureApprovedByField();
  if (!(await getSettings()).approvedByFieldId) throw new Error('Could not set up the "Approved by" field. Check that you are a Jira admin.');
  const projectKey = await resolveProject('PLAT');
  const type = await pickIssueType(projectKey);
  const st = {
    seedTag: `${SEED_PREFIX}${Date.now()}`,
    startedAt: new Date().toISOString(),
    projectKey,
    issueTypeId: type.id,
    people,
    realUsersFound,
    cases: {},
  };
  await saveSettings({ changeJql: DEFAULT_CHANGE_SETTINGS.changeJql, serviceAccounts: [people.bot.accountId] });
  await saveSeedState(st);
  return st;
}

/** Progress summary returned to the page. */
function progress(st, included, phase, extra = {}) {
  const recOf = (s) => st.cases[s.caseId] || {};
  return {
    phase,
    seedTag: st.seedTag,
    projectKey: st.projectKey,
    total: included.length,
    phaseADone: included.filter((s) => recOf(s).approvalDone || recOf(s).skipped).length,
    submitted: included.filter((s) => recOf(s).submitted).length,
    skipped: included.filter((s) => recOf(s).skipped).map((s) => ({ caseId: s.caseId, reason: recOf(s).skipped })),
    ...extra,
  };
}

async function linkIssues(changeKey, workKey) {
  await call(
    `link ${changeKey} ${workKey}`,
    api.asUser().requestJira(
      route`/rest/api/3/issueLink`,
      jsonRequest('POST', { type: { name: 'Relates' }, inwardIssue: { key: workKey }, outwardIssue: { key: changeKey } }),
    ),
  );
}

/** Moves the issue to a status named in `declinedStatuses`; returns false if the workflow has none. */
async function transitionToDeclined(issueKey, declinedStatuses) {
  const { body } = await call(`transitions ${issueKey}`, api.asUser().requestJira(route`/rest/api/3/issue/${issueKey}/transitions`));
  const names = declinedStatuses.map((s) => s.toLowerCase());
  const t = (body.transitions || []).find((x) => x.to && names.includes(String(x.to.name).toLowerCase()));
  if (!t) return false;
  await call(
    `decline ${issueKey}`,
    api.asUser().requestJira(route`/rest/api/3/issue/${issueKey}/transitions`, jsonRequest('POST', { transition: { id: t.id } })),
  );
  return true;
}

/** Takes a skipped change out of the population by removing its change label. */
async function unlabelChange(issueKey) {
  await call(
    `unlabel ${issueKey}`,
    api.asUser().requestJira(
      route`/rest/api/3/issue/${issueKey}?notifyUsers=false`,
      jsonRequest('PUT', { update: { labels: [{ remove: CHANGE_LABEL }] } }),
    ),
  );
}

/** Phase A for one case, one Jira step at a time; saves after each step so it can resume. */
async function seedCase(spec, st, settings) {
  const rec = st.cases[spec.caseId] || (st.cases[spec.caseId] = {});
  const realId = (role) => (role && !st.people[role].synthetic ? st.people[role].accountId : null);
  const save = () => saveSeedState(st);

  if (spec.kind === 'deployment') {
    // F39/F40: a work item with a deployment and no change record.
    const w = await createWorkItem({
      projectKey: st.projectKey,
      issueTypeId: st.issueTypeId,
      summary: `${spec.caseId} ${spec.title}`,
      labels: [`${SEED_LABEL}-deploy`],
    });
    Object.assign(rec, { workKey: w.key, workId: w.id, anchorMs: Date.now(), approvalDone: true });
    return save();
  }

  const fieldId = settings.approvedByFieldId;
  const mode = spec.approval.mode;
  const approverId = realId(spec.approval.approver);
  if ((spec.implementer && !realId(spec.implementer)) || (mode !== 'none' && !approverId)) {
    rec.skipped = 'needs more real users on the site (implementer or approver is synthetic)';
    return save();
  }

  if (!rec.changeKey) {
    const fields = {};
    if (spec.implementer) fields.assignee = { accountId: realId(spec.implementer) };
    if (mode === 'on-create') fields[fieldId] = { accountId: approverId };
    const labels = [CHANGE_LABEL, ...(spec.emergency ? [settings.emergencyLabel] : [])];
    try {
      const c = await createWorkItem({
        projectKey: st.projectKey,
        issueTypeId: st.issueTypeId,
        summary: `${spec.key} ${spec.title}`,
        labels,
        fields,
      });
      Object.assign(rec, { changeKey: c.key, changeId: c.id });
    } catch (e) {
      if (mode !== 'on-create') throw e;
      rec.skipped = `create screen rejects "Approved by": ${e.message.slice(0, 200)}`;
    }
    await save();
    if (rec.skipped) return;
  }
  if (!rec.workKey) {
    const w = await createWorkItem({
      projectKey: st.projectKey,
      issueTypeId: st.issueTypeId,
      summary: `${spec.key} work: ${spec.title}`,
    });
    Object.assign(rec, { workKey: w.key, workId: w.id });
    await save();
  }
  if (!rec.linked) {
    await linkIssues(rec.changeKey, rec.workKey);
    rec.linked = true;
    await save();
  }
  if (mode === 'after-create') {
    await setApprovedBy(rec.changeKey, fieldId, approverId);
    const histories = await fetchChangelog(rec.changeKey);
    const approvedAt = approvalFromChangelog(histories, fieldId, approverId);
    if (!approvedAt) throw new Error(`${rec.changeKey}: approval time not found in the changelog`);
    rec.anchorMs = Date.parse(approvedAt);
    if (spec.releaseDemo) {
      // The approval moment comes from Jira. Only the version is synthetic.
      const events = approvalEvents(histories, fieldId)
        .filter((e) => e.approver === approverId && Date.parse(e.at) === rec.anchorMs);
      if (events.length !== 1 || !events[0].eventId) throw new Error(`${rec.changeKey}: approval event is missing or ambiguous`);
      rec.releaseApproval = {
        kind: 'release', key: rec.changeKey, eventId: events[0].eventId,
        at: approvedAt, approver: approverId, sha: spec.releaseDemo.approvedSha, ref: spec.releaseDemo.ref,
      };
    }
  } else if (mode === 'declined') {
    await setApprovedBy(rec.changeKey, fieldId, approverId);
    if (!(await transitionToDeclined(rec.changeKey, settings.declinedStatuses))) {
      await unlabelChange(rec.changeKey);
      rec.skipped = `workflow has no status named ${settings.declinedStatuses.join('/')}`;
      return save();
    }
    rec.anchorMs = Date.now();
  } else {
    rec.anchorMs = Date.now(); // 'none' and 'on-create': no changelog approval time
  }
  rec.approvalDone = true;
  return save();
}

/** Phase B: submits PRs and deployments for the given cases. */
async function submitRecords(st, specs) {
  // Persist the original deployment sequence before any network call so a
  // retry uses the same pipeline, environment, sequence and receipt URL.
  for (const spec of specs) {
    const rec = st.cases[spec.caseId];
    if (rec.deploymentSeq == null) rec.deploymentSeq = Date.now();
  }
  await saveSeedState(st);
  const built = specs.map((spec) => {
    const rec = st.cases[spec.caseId];
    return { spec, ...seedRecords(spec, rec, st.people, st.seedTag, rec.deploymentSeq) };
  });
  const repos = built.filter((b) => b.repository).map((b) => b.repository);
  for (let i = 0; i < repos.length; i += DEVINFO_CHUNK) {
    await submitDevInfo(withSeedTag({ repositories: repos.slice(i, i + DEVINFO_CHUNK) }, st.seedTag));
  }
  const deps = built.flatMap((b) => b.deployments);
  for (let i = 0; i < deps.length; i += DEPLOYMENT_CHUNK) {
    await submitDeployments(withSeedTag({ deployments: deps.slice(i, i + DEPLOYMENT_CHUNK) }, st.seedTag));
  }
  const at = new Date().toISOString();
  for (const b of built) {
    const rec = st.cases[b.spec.caseId];
    rec.submitted = at;
    if (b.releaseDemo) rec.releaseDemo = b.releaseDemo;
    delete rec.verify;
  }
  await saveSeedState(st);
}

// The "changed evidence" demo (brief D1 §8, audit finding 7): resubmits the
// clean change's pull request (F01, all pass) with its approving reviewer
// switched to "changes requested", so the next Run test fails C2 and Runs →
// Compare shows exactly one verdict change. 'restore' submits the original.
export const REVIEW_DEMO_CASE = 'F01';

/** Submits the demo case's pull request with the reviewer decision for `mode` ('flip' | 'restore'). */
export async function reviewDemo(mode) {
  if (mode !== 'flip' && mode !== 'restore') throw new Error('mode must be flip or restore.');
  const st = await getSeedState();
  if (!st) throw new Error('Seed the demo evidence first.');
  const spec = buildScenario().included.find((s) => s.caseId === REVIEW_DEMO_CASE);
  const rec = spec && st.cases[REVIEW_DEMO_CASE];
  if (!rec || !rec.submitted) throw new Error(`Demo case ${REVIEW_DEMO_CASE} has not been seeded.`);
  // A newer update sequence makes Jira replace the stored pull request.
  const { repository } = seedRecords(reviewDemoSpec(spec, mode), rec, st.people, st.seedTag, Date.now());
  await submitDevInfo(withSeedTag({ repositories: [repository] }, st.seedTag));
  rec.reviewDemo = { mode, at: new Date().toISOString() };
  if (rec.verify) delete rec.verify; // its verify result no longer applies
  await saveSeedState(st);
  return {
    caseId: REVIEW_DEMO_CASE,
    changeKey: rec.changeKey,
    mode,
    reviewer: mode === 'flip' ? 'changes requested' : 'approved',
    expected: mode === 'flip' ? 'C2 fail on the next Run test' : 'all controls pass on the next Run test',
  };
}

/** Which state the review demo is in, for the settings page. */
export async function reviewDemoState() {
  const st = await getSeedState();
  const rec = st && st.cases[REVIEW_DEMO_CASE];
  return { caseId: REVIEW_DEMO_CASE, changeKey: (rec && rec.changeKey) || null, state: (rec && rec.reviewDemo) || null };
}

/** One page-driven seeding step. Call repeatedly until `phase` is 'seeded'. */
export async function seedStep(accountId) {
  const started = Date.now();
  const existing = await getSeedState();
  const st = existing || (await initSeed(accountId));
  if (existing && RELEASE_CHECK) await ensureApprovedByField();
  const settings = await getSettings();
  const { included } = buildScenario();

  for (const spec of included) {
    const rec = st.cases[spec.caseId] || {};
    if (rec.approvalDone || rec.skipped) continue;
    if (Date.now() - started > BUDGET_MS) return progress(st, included, 'A');
    await seedCase(spec, st, settings);
  }

  const pending = included.filter((s) => !st.cases[s.caseId].skipped && !st.cases[s.caseId].submitted);
  if (pending.length) {
    const ready = Math.max(...pending.map((s) => readyAt(s, st.cases[s.caseId].anchorMs)));
    if (Date.now() < ready) return progress(st, included, 'B', { waitMs: ready - Date.now() });
    await submitRecords(st, pending);
  }
  return progress(st, included, 'seeded');
}

/**
 * Live check, a few cases per call: reads each seeded case the way a real run
 * would (change record, TWG, devinfo identities), runs the engine and compares
 * with the fixture's hand label. `restart` clears earlier results.
 */
export async function verifyStep(cloudId, { restart = false } = {}) {
  const started = Date.now();
  const st = await getSeedState();
  if (!st) throw new Error('Nothing seeded yet.');
  let settings = await getSettings();
  // Self-heal: earlier setups saved the id of a duplicate, empty field.
  const fieldId = await findFieldId(APPROVED_BY_NAME);
  if (fieldId && fieldId !== settings.approvedByFieldId) settings = await saveSettings({ approvedByFieldId: fieldId });
  const config = { serviceAccounts: settings.serviceAccounts };
  const { included } = buildScenario();
  const seeded = included.filter((s) => (st.cases[s.caseId] || {}).submitted);
  const releaseSeed = releaseSeedFor(st);
  for (const s of seeded) {
    const rec = st.cases[s.caseId];
    if (s.releaseDemo && rec.releaseApproval && rec.verify?.release?.version !== RELEASE_SEED_VERSION) delete rec.verify;
  }
  if (restart) {
    // restart: true = every case; 'mismatches' = only cases that did not match.
    seeded
      .filter((s) => restart !== 'mismatches' || !(st.cases[s.caseId].verify || {}).match)
      .forEach((s) => delete st.cases[s.caseId].verify);
    await saveSeedState(st);
  }

  for (const spec of seeded) {
    const rec = st.cases[spec.caseId];
    if (rec.verify) continue;
    if (Date.now() - started > VERIFY_BUDGET_MS) break;
    let got;
    let detail;
    let release = null;
    if (spec.kind === 'deployment') {
      const ev = await fetchWorkItemDevEvidence(cloudId, rec.workId);
      const d = ev.deployments[0];
      got = d ? verdictsOf(spec, evaluateDeployment({ deployment: d, tracedChangeKeys: [] }, config)) : { C4: 'insufficient' };
      detail = { deployments: ev.deployments.length, errors: ev.errors };
    } else {
      const { change, meta } = await assembleChange(cloudId, rec.changeKey, settings, releaseSeed);
      const result = evaluateChange(change, config);
      got = verdictsOf(spec, result);
      if (rec.releaseApproval || rec.releaseDemo) release = releaseVerification(spec, result);
      detail = {
        pullRequests: change.pullRequests.length,
        identity: change.pullRequests.map((p) => p.identitySource),
        deployments: change.deployments.length,
        approvedAt: change.approval && change.approval.approvedAt,
        approverSource: meta.approverSource,
        errors: change.evidence.errors,
      };
    }
    rec.verify = { at: new Date().toISOString(), expected: spec.expected, got, match: sameVerdicts(spec.expected, got) && (!release || release.match), ...(release ? { release } : {}), detail };
    await saveSeedState(st);
  }

  const results = seeded.map((s) => {
    const rec = st.cases[s.caseId];
    return { caseId: s.caseId, key: rec.changeKey || rec.workKey, ...(rec.verify || {}) };
  });
  const done = results.filter((r) => r.at);
  return {
    releaseStatus: releaseSeed ? 'seeded' : 'not_seeded',
    fieldId: settings.approvedByFieldId,
    total: seeded.length,
    verified: done.length,
    matched: done.filter((r) => r.match).length,
    mismatches: done.filter((r) => !r.match),
    finished: done.length === seeded.length,
  };
}

/** Reset: deletes seeded dev data and issues, then forgets the seed run. Resumable. */
export async function resetStep() {
  if (RELEASE_CHECK) throw new Error('Reset is disabled for release-check on the shared demo site.');
  const started = Date.now();
  const st = await getSeedState();
  if (!st) return { finished: true, deleted: 0 };
  if (!st.devDataDeleted) {
    await deleteSeededDevData(st.seedTag);
    st.devDataDeleted = true;
    await saveSeedState(st);
  }
  let deleted = 0;
  for (const rec of Object.values(st.cases)) {
    for (const k of ['changeKey', 'workKey']) {
      if (!rec[k]) continue;
      if (Date.now() - started > BUDGET_MS) return { finished: false, deleted };
      try {
        await call(`delete ${rec[k]}`, api.asUser().requestJira(route`/rest/api/3/issue/${rec[k]}?deleteSubtasks=true`, { method: 'DELETE' }));
      } catch (e) {
        if (!(e.entry && e.entry.status === 404)) throw e;
      }
      delete rec[k];
      deleted++;
      await saveSeedState(st);
    }
  }
  await kvs.delete(SEED_KEY);
  return { finished: true, deleted };
}
