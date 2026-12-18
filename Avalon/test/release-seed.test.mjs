// Offline round trip through the actual Jira reader, TWG mappers, identity
// fallback, seeder, verification, and saved result. Only Forge I/O is mocked.
import test from 'node:test';
import assert from 'node:assert/strict';
import api from '@forge/api';
import { kvs } from '@forge/kvs';
import { buildScenario, ROLES } from '../src/lib/scenario.js';
import { seedStep, verifyStep, resetStep } from '../src/lib/demoseed.js';
import { assembleChange } from '../src/lib/evidence.js';
import { releaseSeedFor } from '../src/lib/releaseDemo.js';
import { evaluateChange } from '../src/engine/evaluate.js';
import { RELEASE_CHECK, SEED_PREFIX } from '../src/lib/demoScope.js';
import { resultRow, tableRow } from '../src/lib/runs.js';

const approved = '2026-10-05T09:00:00.250+0000';
const settings = { approvedByFieldId: 'customfield_10001' };
const key = 'PLAT-3';
const people = Object.fromEntries(ROLES.map((name) => [name, { name, accountId: 'acct-' + name }]));

function harness(t) {
  const cases = Object.fromEntries(buildScenario().included.map((s) => [s.caseId, { skipped: 'outside the test' }]));
  cases.F02 = { changeKey: key, changeId: '31', workKey: 'PLAT-4', workId: '41', linked: true };
  const store = { settings, seed: { people, cases, projectKey: 'PLAT', seedTag: SEED_PREFIX + '7' } };
  const mock = { store, hide: false, failOnce: false, submissions: [], eventId: '77' };
  const links = [{ outwardIssue: { key: 'PLAT-4', id: '41' } }];
  t.mock.method(kvs, 'get', async (k) => structuredClone(store[k]));
  t.mock.method(kvs, 'set', async (k, data) => { store[k] = structuredClone(data); });
  t.mock.method(kvs, 'delete', async (k) => { delete store[k]; });
  t.mock.method(api, 'asApp', () => ({
    requestJira: async ({ value }, init) => {
      if (init?.method === 'DELETE') return Response.json({});
      if (value.includes('/devinfo/0.10/bulk')) mock.repo = JSON.parse(init.body).repositories[0];
      else if (value.includes('/deployments/0.1/bulk')) {
        mock.deps = JSON.parse(init.body).deployments;
        mock.submissions.push(mock.deps.map((d) => d.url));
        if (mock.failOnce) {
          mock.failOnce = false;
          return Response.json({}, { status: 500 });
        }
      } else if (value.includes('/repository/')) return Response.json(mock.repo);
      else if (value.includes('fields=issuelinks')) return Response.json({ fields: { issuelinks: links } });
      else throw new Error('Unexpected app request ' + value);
      return Response.json({}, { status: 202 });
    },
  }));
  t.mock.method(api, 'asUser', () => ({
    requestJira: async ({ value }, init) => {
      if (init?.method === 'PUT' || init?.method === 'DELETE') return Response.json({});
      if (value.includes('/field/search')) return Response.json({ isLast: true, values: [{ name: 'Approved by', id: settings.approvedByFieldId }] });
      if (value.includes('/changelog')) return Response.json({ isLast: true, values: [{
        id: mock.eventId, created: approved, items: [{ fieldId: settings.approvedByFieldId, to: people.dave.accountId }],
      }] });
      if (!value.includes('/issue/' + key)) throw new Error('Unexpected user request ' + value);
      return Response.json({ id: '31', key, fields: { summary: 'CHG-102 Two production deployments',
        assignee: people.alice, issuelinks: mock.hide ? [] : links, [settings.approvedByFieldId]: people.dave } });
    },
    requestTeamworkGraph: async (query) => {
      const pr = mock.repo.pullRequests[0];
      const forPr = query.includes('jiraWorkItemLinkedExternalPullRequests');
      const field = forPr ? 'jiraWorkItemLinkedExternalPullRequests' : 'jiraWorkItemLinkedExternalDeployments';
      const nodes = forPr ? [{ __typename: 'ExternalPullRequest', id: 'graph-pr', pullRequestId: pr.id,
        repositoryId: mock.repo.id, status: pr.status, author: null,
        reviewers: pr.reviewers.map(({ approvalStatus }) => ({ user: null, approvalStatus })) }]
        : mock.deps.map((d) => ({ __typename: 'ExternalDeployment', id: 'graph-' + d.deploymentSequenceNumber,
          externalId: 'external-' + d.deploymentSequenceNumber, url: d.url, state: d.state.toUpperCase(),
          environment: d.environment, lastUpdatedAt: d.lastUpdated, displayName: d.displayName })).reverse();
      return { data: { [field]: { edges: nodes.map((node) => ({ node })), pageInfo: { hasNextPage: false } } } };
    },
  }));
  mock.read = async () => (await assembleChange('offline', key, settings, releaseSeedFor(store.seed))).change;
  return mock;
}

test('F02 survives reverse graph order, verification, storage and a second run', async (t) => {
  const mock = harness(t);
  assert.equal((await seedStep('admin')).phase, 'seeded');
  const change = await mock.read();
  const result = evaluateChange(change);
  assert.deepEqual(change.evidence.errors, []);
  assert.equal(result.overall, 'pass');
  const release = result.releaseIntegrity;
  assert.deepEqual(release.deployments.map((d) => d.status), ['match', 'mismatch']);
  assert.equal(release.pushes.length, 1);
  assert.ok(release.deployments[0].at < release.pushes[0].at && release.pushes[0].at < release.deployments[1].at);
  assert.equal(release.source, 'synthetic');
  const saved = resultRow(change, result, 9);
  const row = tableRow({ change_key: key, input_json: saved.inputJson, result_json: saved.resultJson });
  assert.deepEqual(row.releaseIntegrity, release);
  assert.equal(resultRow(await mock.read(), result, 1).inputHash, saved.inputHash);
  const check = await verifyStep('offline');
  assert.equal(check.matched, 1);
  assert.equal(mock.store.seed.cases.F02.verify.release.match, true);
  mock.eventId = 'replacement';
  assert.equal(evaluateChange(await mock.read()).releaseIntegrity.status, 'unverified');
  assert.equal((await verifyStep('offline', { restart: true })).matched, 0);
  if (RELEASE_CHECK) {
    await assert.rejects(resetStep());
    assert.ok(releaseSeedFor(mock.store.seed));
  } else {
    assert.equal((await resetStep()).finished, true);
    assert.equal(releaseSeedFor(mock.store.seed), null);
  }
  assert.deepEqual(row.releaseIntegrity, release);
});

test('retry preserves each deployment ID and an existing seed is idempotent', async (t) => {
  const mock = harness(t);
  mock.failOnce = true;
  await assert.rejects(seedStep('admin'), /500/);
  await seedStep('admin');
  await seedStep('admin');
  assert.equal(mock.submissions.length, 2);
  assert.deepEqual(mock.submissions[0], mock.submissions[1]);
  assert.equal((await verifyStep('offline')).matched, 1);
});

test('hidden items, changed URLs and foreign seed tags cannot gain synthetic evidence', async (t) => {
  const mock = harness(t);
  await seedStep('admin');
  mock.hide = true;
  assert.equal((await mock.read()).releaseEvidence, undefined);
  mock.hide = false;
  mock.deps[1].url = mock.deps[0].url;
  assert.equal(evaluateChange(await mock.read()).releaseIntegrity.status, 'unverified');
  mock.store.seed.seedTag = 'other-site';
  assert.equal((await mock.read()).releaseEvidence, undefined);
  if (RELEASE_CHECK) await assert.rejects(verifyStep('offline'));
  else assert.equal((await verifyStep('offline')).matched, 0);
});

test('legacy seeds remain readable and cannot be marked revision-verified', async (t) => {
  const mock = harness(t);
  await seedStep('admin');
  delete mock.store.seed.cases.F02.releaseApproval;
  delete mock.store.seed.cases.F02.releaseDemo;
  const checked = await verifyStep('offline');
  assert.equal(checked.releaseStatus, 'not_seeded');
  assert.equal(checked.matched, 1);
  assert.equal(mock.store.seed.cases.F02.verify.release, undefined);
  assert.equal(evaluateChange(await mock.read()).releaseIntegrity.status, 'unverified');
  assert.equal(tableRow({ result_json: '{}' }).releaseIntegrity, undefined);
});
