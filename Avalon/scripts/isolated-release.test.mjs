// Run after prepare-release.mjs, in a disposable checkout. Exercise the real
// shared-site modules with mocked Forge I/O before exposing any credentials.
import assert from 'node:assert/strict';
import test from 'node:test';
import api from '@forge/api';
import { kvs } from '@forge/kvs';
import { RELEASE_CHECK, SEED_PREFIX, CHANGE_LABEL, SEED_LABEL } from '../src/lib/demoScope.js';
import { ensureApprovedByField, getSettings, saveSettings, probeApprovalEdit, addFieldToProjectScreens } from '../src/lib/demo.js';
import { normalizeSettings } from '../src/lib/settings.js';
import { resetStep, seedStep } from '../src/lib/demoseed.js';
import { createWorkItem, resolveProject } from '../src/lib/seed.js';
import { seedRecords } from '../src/lib/seedplan.js';
import { buildScenario, ROLES } from '../src/lib/scenario.js';
import { buildPopulationJql } from '../src/lib/changes.js';
import { candidateJql, findCandidates } from '../src/lib/orphans.js';

assert.equal(RELEASE_CHECK, true, 'The isolated profile is required for this installation.');

test('neither the new change query nor the deployment query admits original demo labels', async (t) => {
  const old = { changeJql: 'labels = avalon-demo-change', deploymentScopeJql: 'labels = avalon-demo' };
  t.mock.method(kvs, 'get', async () => old);
  let saved;
  t.mock.method(kvs, 'set', async (_, value) => { saved = value; });
  const settings = await getSettings();
  assert.equal(settings.changeJql, 'project = PLAT AND labels = avalon-release-check-change');
  assert.equal(settings.deploymentScopeJql, 'project = PLAT AND labels = avalon-release-check');
  assert.match(buildPopulationJql(settings), /avalon-release-check-change/);
  assert.equal(candidateJql(settings.deploymentScopeJql), '(project = PLAT AND labels = avalon-release-check) ORDER BY key ASC');
  assert.throws(() => candidateJql(old.deploymentScopeJql), /Unexpected/);
  assert.deepEqual(Object.keys(normalizeSettings(old).errors).sort(), ['changeJql', 'deploymentScopeJql']);
  await saveSettings(old);
  assert.equal(saved.changeJql, settings.changeJql);
  assert.equal(saved.deploymentScopeJql, settings.deploymentScopeJql);
});

test('scoped deployment search identifies submitted work only, even without a Jira deployment index', async (t) => {
  const scope = 'project = PLAT AND labels = avalon-release-check';
  const seed = { seedTag: SEED_PREFIX + '7', projectKey: 'PLAT', cases: {
    F02: { changeKey: 'PLAT-1', changeId: '1', workKey: 'PLAT-2', workId: '2', submitted: 'yes' },
    F06: { workKey: 'PLAT-3', workId: '3', skipped: 'no declined status' },
    F39: { workKey: 'PLAT-4', workId: '4', submitted: 'yes' },
    F40: { workKey: 'PLAT-5', workId: '5', submitted: 'yes' },
    F01: { workKey: 'PLAT-6', workId: '6' },
  } };
  assert.ok(buildScenario().included.every((s) => s.deployments.length > 0));
  const issues = [1, 2, 3, 4, 5, 6, 7].map((id) => ({ id: String(id), key: 'PLAT-' + id, fields: {} }));
  issues[1].fields.issuelinks = [{ inwardIssue: { key: 'PLAT-1' } }];
  t.mock.method(api, 'asUser', () => ({
    requestJira: async ({ value }, options) => {
      assert.equal(value, '/rest/api/3/search/jql');
      const { jql, nextPageToken } = JSON.parse(options.body);
      assert.equal(jql, candidateJql(scope));
      return Response.json(nextPageToken ? { issues: issues.slice(3), isLast: true }
        : { issues: issues.slice(0, 3), nextPageToken: 'page2' });
    },
  }));
  const { candidates } = await findCandidates(scope, seed);
  assert.deepEqual(candidates.map((r) => [r.key, r.links]), [['PLAT-2', ['PLAT-1']], ['PLAT-4', []], ['PLAT-5', []]]);
  await assert.rejects(findCandidates(scope, null), /complete set/);
  await assert.rejects(findCandidates(scope, { ...seed, seedTag: 'avalon-seed-7' }), /foreign/);
  issues[3].id = '888';
  await assert.rejects(findCandidates(scope, seed), /complete set/);
  issues.splice(3, 1);
  await assert.rejects(findCandidates(scope, seed), /complete set/);
});

test('new work items stay out of both original queries, including deployment-only cases', async (t) => {
  const writes = [];
  t.mock.method(api, 'asUser', () => ({
    requestJira: async ({ value }, options) => {
      if (value.includes('/project/search')) return Response.json({ values: [{ key: 'OTHER', projectTypeKey: 'software' }] });
      assert.equal(value, '/rest/api/3/issue');
      writes.push(JSON.parse(options.body).fields);
      return Response.json({ key: 'PLAT-1', id: '1' });
    },
  }));
  await assert.rejects(resolveProject('PLAT'), /PLAT/);
  for (const labels of [[CHANGE_LABEL], [], [SEED_LABEL + '-deploy']]) {
    await createWorkItem({ projectKey: 'PLAT', issueTypeId: '1', summary: 'Test', labels });
  }
  for (const { labels } of writes) {
    assert.ok(labels.includes('avalon-release-check'));
    assert.equal(labels.some((v) => v.startsWith('avalon-demo')), false);
  }
  assert.equal(writes.filter((w) => w.labels.includes('avalon-release-check-change')).length, 1);
});

test('release data uses its own repository, PR, deployment, environment and URLs', () => {
  const spec = buildScenario().included.find((s) => s.caseId === 'F02');
  const ref = { changeKey: 'PLAT-1', workKey: 'PLAT-2', anchorMs: Date.parse('2026-12-18T12:00:00Z') };
  const people = Object.fromEntries(ROLES.map((name) => [name, { name, accountId: name }]));
  const { repository, deployments } = seedRecords(spec, ref, people, SEED_PREFIX + '7', 123);
  assert.equal(repository.id, 'avalon-release-check-seed-7-f02');
  assert.match(repository.pullRequests[0].id, /^rc-/);
  for (const dep of deployments) {
    assert.match(dep.pipeline.id, /^avalon-release-check-/);
    assert.match(dep.environment.id, /^avalon-release-check-/);
    assert.match(dep.url, /\/avalon-release-check\//);
  }
  assert.equal(deployments.length, 2);
});

test('foreign seeds, standalone edits and reset all stop before touching Jira', async (t) => {
  let requests = 0;
  t.mock.method(kvs, 'get', async () => ({ seedTag: 'avalon-seed-7', projectKey: 'PLAT', cases: {} }));
  t.mock.method(api, 'asUser', () => { requests++; throw Error('unexpected call'); });
  t.mock.method(api, 'asApp', () => { requests++; throw Error('unexpected call'); });
  await assert.rejects(seedStep('admin'), /foreign/);
  await assert.rejects(resetStep(), /disabled/);
  await assert.rejects(probeApprovalEdit('admin'), /disabled/);
  await assert.rejects(addFieldToProjectScreens('PLAT', 'customfield_1'), /disabled/);
  assert.equal(requests, 0);
});

test('the existing field is reused without writing Jira configuration, even if absent', async (t) => {
  const values = [];
  t.mock.method(kvs, 'get', async () => ({}));
  t.mock.method(kvs, 'set', async () => {});
  t.mock.method(api, 'asUser', () => ({
    requestJira: async ({ value }, options) => {
      assert.match(value, /field\/search/);
      assert.equal(options?.method || 'GET', 'GET');
      return Response.json({ isLast: true, values });
    },
  }));
  await assert.rejects(ensureApprovedByField(), /existing/);
  values.push({ name: 'Approved by', id: 'customfield_10042' });
  assert.equal((await ensureApprovedByField()).fieldId, 'customfield_10042');
});
