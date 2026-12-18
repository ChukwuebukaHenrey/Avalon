// Exercise the real stored-run readers, permissions, sample, page rendering
// and Rovo/MCP handler. Only Forge's SQL and HTTP boundaries are simulated.
import test from 'node:test';
import assert from 'node:assert/strict';
import api from '@forge/api';
import sql, { migrationRunner } from '@forge/sql';
import { testChange } from '../src/lib/agent.js';
import { checkWorkpaper, previewSample, publishWorkpaper } from '../src/lib/workpapers.js';
import { sha256 } from '../src/lib/runs.js';

const run = { id: 'run-test', status: 'finished', period_start: '2026-10-01', period_end: '2027-01-01' };
const a = 'a'.repeat(40);
const b = 'aaaaaaa' + 'b'.repeat(33);
const advisory = {
  status: 'mismatch', source: 'synthetic', reason: 'Second release <differs> from approval.',
  pushes: [{ eventId: 'push-1', at: '2026-10-05T11:00:15Z', ref: 'refs/heads/release', before: a, after: b }],
  deployments: [
    { id: 'first', status: 'match', approvedSha: a, deployedSha: a, at: '2026-10-05T11:00:00Z' },
    { id: 'second', status: 'mismatch', approvedSha: a, deployedSha: b, at: '2026-10-05T11:00:30Z' },
  ],
};
const rows = ['PLAT-1', 'PLAT-2'].map((key) => ({
  ...run, run_id: run.id, change_key: key, status: 'done', in_population: 1, overall: 'pass',
  c1: 'pass', c2: 'pass', c3: 'pass', c4: 'pass', input_json: '{}',
  result_json: JSON.stringify(key === 'PLAT-2' ? { releaseIntegrity: advisory } : {}),
}));
const request = { runId: run.id, size: 1, seed: '2026', spaceId: '12' };

function mockForge(t, visible) {
  const page = { html: '', saved: null };
  t.mock.method(migrationRunner, 'run', async () => {});
  // Outside Forge's bundler the CommonJS wrapper exposes prepare via .default.
  // Provide it at the same location the app calls and restore it after the test.
  const original = Object.getOwnPropertyDescriptor(sql, 'prepare');
  t.after(() => {
    if (original) Object.defineProperty(sql, 'prepare', original);
    else delete sql.prepare;
  });
  sql.prepare = (query) => ({
    bindParams: (...args) => ({
      execute: async () => {
        if (query.includes('FROM run_changes rc JOIN runs')) return { rows: rows.filter((r) => r.change_key === args[0]) };
        if (query.includes('FROM run_changes')) return { rows };
        if (query.includes('FROM runs')) return { rows: [run] };
        if (query.includes('FROM workpapers')) return { rows: [page.saved] };
        if (query.includes('INSERT INTO workpapers')) {
          page.saved = { page_id: args[11], page_version: args[13], body_hash: args[14] };
        } else if (!/FROM exception_states|FROM sample_draws|INSERT INTO sample_draws/.test(query)) {
          throw new Error('Unexpected SQL query ' + query);
        }
        return { rows: [] };
      },
    }),
  });
  t.mock.method(api, 'asUser', () => ({
    requestJira: async (url) => {
      if (url.value.endsWith('/issue/bulkfetch')) return Response.json({ issues: visible.map((key) => ({ key })) });
      if (url.value.endsWith('/serverInfo')) return Response.json({ baseUrl: 'https://site.example' });
      throw new Error('Unexpected Jira request ' + url.value);
    },
    requestConfluence: async (url, init) => {
      if (url.value.includes('/spaces?')) return Response.json({ results: [{ id: '12', key: 'AUDIT' }] });
      if (url.value.endsWith('/pages') && init.method === 'POST') {
        page.html = JSON.parse(init.body).body.value;
        return Response.json({ id: '42', version: { number: 1 } });
      }
      if (url.value.includes('/pages/42?')) return Response.json({ version: { number: 1 }, body: { storage: { value: page.html } } });
      throw new Error('Unexpected Confluence request ' + url.value);
    },
  }));
  return page;
}

test('test_change returns the stored advisory with its run, without changing C1–C4 or claiming coverage on old results', async (t) => {
  mockForge(t, ['PLAT-1', 'PLAT-2']);
  const result = await testChange({ changeKey: 'PLAT-2' });
  assert.equal(result.runId, run.id);
  assert.deepEqual(result.releaseIntegrity, advisory);
  assert.match(result.note, /Synthetic demo data/);
  assert.equal(result.overall, 'pass');
  assert.deepEqual(Object.keys(result.controls), ['C1', 'C2', 'C3', 'C4']);
  const older = await testChange({ changeKey: 'PLAT-1' });
  assert.equal(older.found, true);
  assert.ok(!('releaseIntegrity' in older));
  assert.doesNotMatch(older.note, /Synthetic demo data/);
});

test('a hidden mismatch cannot be read through test_change or published outside the sample', async (t) => {
  const page = mockForge(t, ['PLAT-1']);
  const hidden = await testChange({ changeKey: 'PLAT-2' });
  assert.equal(hidden.found, false);
  assert.ok(!('releaseIntegrity' in hidden));
  await assert.rejects(publishWorkpaper('user', request), /can't view 1 change/);
  assert.equal(page.html, '');
  assert.equal(page.saved, null);
});

test('a mismatch outside the sample reaches Confluence and the published page fingerprint still detects an edit', async (t) => {
  const page = mockForge(t, ['PLAT-1', 'PLAT-2']);
  const sample = await previewSample(run.id, 1, '2026');
  assert.deepEqual(sample.rows.map((r) => r.key), ['PLAT-1']);
  const { workpaper } = await publishWorkpaper('user', request);
  assert.equal(workpaper.sampleSize, 1);
  assert.equal(workpaper.frameSize, 2);
  assert.match(page.html, /<h2>Release integrity<\/h2>/);
  assert.match(page.html, /Synthetic demo data/);
  assert.match(page.html, /PLAT-2<\/a>.*Release mismatch/);
  assert.match(page.html, /Second release &lt;differs&gt; from approval/);
  assert.match(page.html, /11:00:00Z.*aaaaaaaa.*Match.*11:00:30Z.*aaaaaaab.*Mismatch/);
  assert.match(page.html, /Recorded push to .*refs\/heads\/release.*11:00:15Z/);
  assert.equal(page.saved.body_hash, sha256(page.html));
  assert.equal((await checkWorkpaper(workpaper.id)).status, 'unchanged');
  page.html = page.html.replace('aaaaaaab', 'aaaaaaaa');
  assert.equal((await checkWorkpaper(workpaper.id)).status, 'modified');
});
