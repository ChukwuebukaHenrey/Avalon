// Sampling and the Confluence workpaper.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { sampleFrame, frameHash, drawSample, normalizeSeed, normalizeSize, newSeed } from '../src/lib/sampling.js';
import { buildModel, contentHash, renderStorage, periodText, esc, workpaperTitle } from '../src/lib/workpaper.js';

const row = (key, overall, controls, extra = {}) => ({
  key,
  title: `Title <${key}>`,
  status: 'done',
  inPopulation: true,
  overall,
  controls,
  reasons: { C1: 'deployed before approval', C2: null, C3: 'approver was sole reviewer', C4: null },
  implementer: 'acc-a',
  approver: 'acc-b',
  emergency: false,
  inputHash: `hash-${key}`,
  readErrors: 0,
  ...extra,
});
const P = { C1: 'pass', C2: 'pass', C3: 'pass', C4: 'pass' };
const ROWS = [
  ...Array.from({ length: 12 }, (_, i) => row(`PLAT-${100 + i}`, 'pass', P)),
  row('PLAT-200', 'fail', { ...P, C1: 'fail', C3: 'fail' }),
  row('PLAT-201', 'insufficient', { ...P, C3: 'insufficient' }, { readErrors: 1 }),
  row('PLAT-300', 'not_applicable', { C1: 'not_applicable', C2: 'not_applicable', C3: 'not_applicable', C4: 'not_applicable' }, { inPopulation: false }),
  row('PLAT-301', null, {}, { status: 'error' }),
];

test('frame = tested population; draw is reproducible, order-free and matches plain SHA-256', () => {
  const frame = sampleFrame(ROWS);
  assert.equal(frame.length, 14);
  assert.ok(!frame.includes('PLAT-300') && !frame.includes('PLAT-301'));
  const a = drawSample(frame, 5, '12345678');
  const b = drawSample([...frame].reverse(), 5, '12345678');
  assert.deepEqual(a, b);
  assert.deepEqual(a.map((s) => s.draw), [1, 2, 3, 4, 5]);
  const manual = frame
    .map((k) => [createHash('sha256').update(`12345678:${k}`).digest('hex'), k])
    .sort()
    .slice(0, 5)
    .map(([, k]) => k);
  assert.deepEqual(a.map((s) => s.key), manual);
  assert.notDeepEqual(drawSample(frame, 5, 'other').map((s) => s.key), manual);
  assert.equal(drawSample(frame, 14, 'x').length, 14);
  assert.equal(frameHash(frame), frameHash([...frame].reverse()));
});

test('seed and size validation', () => {
  assert.equal(normalizeSeed(' 42 '), '42');
  assert.throws(() => normalizeSeed('a b'));
  assert.throws(() => normalizeSeed(''));
  assert.match(newSeed(), /^\d{8}$/);
  assert.equal(normalizeSize('3', 14), 3);
  assert.throws(() => normalizeSize(0, 14));
  assert.throws(() => normalizeSize(15, 14), /larger than the tested population/);
  assert.throws(() => normalizeSize(2.5, 14));
});

test('periodText names calendar quarters', () => {
  assert.equal(periodText({ start: '2026-10-01', end: '2027-01-01' }), 'Q4 2026');
  assert.equal(periodText({ start: '2026-04-01', end: '2026-07-01' }), 'Q2 2026');
  assert.equal(periodText({ start: '2026-10-01', end: '2026-11-15' }), '2026-10-01 to 2026-11-14');
});

const model = (rows = ROWS) => {
  const frame = sampleFrame(rows);
  const drawn = drawSample(frame, frame.length, 's1');
  return buildModel({
    run: {
      id: 'run-1', period: { start: '2026-10-01', end: '2027-01-01' }, startedBy: 'acc-a', startedAt: 1, finishedAt: 2, jql: 'labels = x',
      snapshotHash: 'snap', summary: { population: 16, evaluated: 15, failedToRead: 1, tested: 14, notInScope: 1, pass: 12, fail: 1, insufficient: 1 },
    },
    config: { productionEnvironmentTypes: ['production'], retroApprovalWindowHours: 72, countFailedDeployments: true, changesRequestedBlocks: true, serviceAccounts: ['acc-bot'] },
    rows,
    states: [{ change_key: 'PLAT-200', control: 'C1', status: 'follow_up', followup_key: 'PLAT-999' }],
    sample: { seed: 's1', size: frame.length, frameSize: frame.length, frameHash: frameHash(frame), drawn },
    names: { 'acc-a': 'Alice', 'acc-b': 'Bob', 'acc-bot': 'Deploy Bot' },
    generatedBy: 'acc-b',
    generatedAt: Date.UTC(2026, 10, 21, 9, 30),
    baseUrl: 'https://site.example',
  });
};

test('model copies stored verdicts and exceptions; hash is stable and content-sensitive', () => {
  const m = model();
  assert.equal(m.periodText, 'Q4 2026');
  assert.equal(m.items.length, 14);
  assert.deepEqual(m.exceptions.map((e) => `${e.key} ${e.control} ${e.status}`).sort(), [
    'PLAT-200 C1 follow_up', 'PLAT-200 C3 open', 'PLAT-201 C3 open',
  ]);
  assert.equal(m.exceptionsOutsideSample, 0);
  assert.deepEqual(m.config.serviceAccounts, ['Deploy Bot']);
  assert.equal(m.coverage.readErrors, 1);
  assert.deepEqual(m.coverage.projects, ['PLAT']);
  assert.equal(contentHash(m), contentHash(model()));
  const changed = model();
  changed.items[0].overall = 'fail';
  assert.notEqual(contentHash(changed), contentHash(m));
});

test('release counts cover tested changes only and the full deployment ID affects the content hash', () => {
  const legacy = model();
  assert.ok(!('releaseIntegrity' in legacy));
  assert.match(renderStorage(legacy, 'hash'), /Not evaluated in this run/);
  const rows = structuredClone(ROWS);
  rows[0].releaseIntegrity = { status: 'match' };
  rows[1].releaseIntegrity = { status: 'unverified' };
  rows[2].releaseIntegrity = { status: 'not_applicable' };
  rows[3].releaseIntegrity = {
    status: 'mismatch', source: 'synthetic',
    deployments: [{ id: 'd1', status: 'mismatch', approvedSha: 'a'.repeat(40), deployedSha: 'b'.repeat(40) }],
  };
  for (const r of rows.slice(-2)) r.releaseIntegrity = { status: 'mismatch', reason: 'excluded row' };
  const m = model(rows);
  assert.deepEqual(m.releaseIntegrity.counts, { match: 1, mismatch: 1, unverified: 1, not_applicable: 1, not_evaluated: 10 });
  assert.deepEqual(m.exceptions, legacy.exceptions);
  assert.deepEqual(m.summary, legacy.summary);
  assert.doesNotMatch(renderStorage(m, 'hash'), /excluded row|Recorded push/);
  rows[3].releaseIntegrity.deployments[0].deployedSha = 'b'.repeat(39) + 'c';
  assert.notEqual(contentHash(model(rows)), contentHash(m));
});

test('storage output escapes text and carries hash, seed, links and sign-off', () => {
  const m = model();
  const html = renderStorage(m, 'abc123');
  assert.ok(html.includes('<code>abc123</code>'));
  assert.ok(html.includes('<code>s1</code>'));
  assert.ok(html.includes('Title &lt;PLAT-200&gt;'));
  assert.ok(!html.includes('<PLAT-200>'));
  assert.ok(html.includes('<a href="https://site.example/browse/PLAT-999">PLAT-999</a>'));
  assert.ok(html.includes('<ac:parameter ac:name="colour">Red</ac:parameter>'));
  for (const section of ['Header', 'Coverage', 'Population summary', 'Method', 'Sample results', 'Exceptions in the sample', 'Limitations', 'Sign-off']) {
    assert.ok(html.includes(`<h2>${section}</h2>`), section);
  }
  assert.equal(esc('a&"b'), 'a&amp;&quot;b');
  assert.equal(workpaperTitle(m), 'Avalon workpaper · Q4 2026 · sample 14 · seed s1 · 2026-11-21 09:30 UTC');
});

test('workpaper states earlier sample draws and who accepted a risk', () => {
  const frame = sampleFrame(ROWS);
  const base = {
    run: {
      id: 'run-1', period: { start: '2026-10-01', end: '2027-01-01' }, startedBy: 'acc-a', startedAt: 1, finishedAt: 2, jql: 'x',
      snapshotHash: 'snap', summary: { population: 16, evaluated: 15, failedToRead: 1, tested: 14, notInScope: 1, pass: 12, fail: 1, insufficient: 1 },
    },
    config: { productionEnvironmentTypes: ['production'], retroApprovalWindowHours: 72, countFailedDeployments: true, changesRequestedBlocks: true, serviceAccounts: [] },
    rows: ROWS,
    states: [{ change_key: 'PLAT-200', control: 'C3', status: 'risk_accepted', note: 'Accepted for test', updated_by: 'acc-a' }],
    sample: { seed: 's1', size: frame.length, frameSize: frame.length, frameHash: frameHash(frame), drawn: drawSample(frame, frame.length, 's1') },
    names: { 'acc-a': 'Alice' },
    generatedBy: 'acc-a',
    generatedAt: 5,
    baseUrl: '',
  };
  const none = buildModel(base);
  assert.equal(none.sampling.priorDraws, 0);
  assert.match(renderStorage(none, 'h'), /None: this is the first sample drawn/);
  const m = buildModel({ ...base, draws: [{ seed: 'a', size: 5 }, { seed: 'b', size: 5 }, { seed: 'a', size: 5 }] });
  assert.equal(m.sampling.priorDraws, 3);
  assert.deepEqual(m.sampling.priorSeeds, ['a', 'b']);
  assert.match(renderStorage(m, 'h'), /3 \(seeds: a, b\)/);
  const risk = m.exceptions.find((e) => e.key === 'PLAT-200' && e.control === 'C3');
  assert.equal(risk.decidedBy, 'Alice');
  assert.match(renderStorage(m, 'h'), /Risk accepted by Alice/);
});

test('workpaper lists orphan deployments, or says when they were not measured', () => {
  const frame = sampleFrame(ROWS);
  const base = {
    run: {
      id: 'run-1', period: { start: '2026-10-01', end: '2027-01-01' }, startedBy: 'acc-a', startedAt: 1, finishedAt: 2, jql: 'x',
      snapshotHash: 'snap', summary: { population: 16, evaluated: 15, failedToRead: 1, tested: 14, notInScope: 1, pass: 12, fail: 1, insufficient: 1 },
    },
    config: { productionEnvironmentTypes: ['production'], retroApprovalWindowHours: 72, countFailedDeployments: true, changesRequestedBlocks: true, serviceAccounts: [] },
    rows: ROWS, states: [], names: {}, generatedBy: 'acc-a', generatedAt: 5, baseUrl: '',
    sample: { seed: 's1', size: frame.length, frameSize: frame.length, frameHash: frameHash(frame), drawn: drawSample(frame, frame.length, 's1') },
  };
  assert.match(renderStorage(buildModel(base), 'h'), /Not measured in this run/);
  const deployments = {
    measured: true, jql: '(labels = x) AND deploymentEnvironmentType IS NOT EMPTY',
    summary: { candidates: 3, traced: 1, failedToRead: 0, pending: 0 },
    orphans: [{ workKey: 'PLAT-9', name: 'svc deploy 1', environmentType: 'production', at: '2026-11-30T11:00:00Z', verdict: 'fail', reason: 'production deployment linked to no change record' }],
  };
  const html = renderStorage(buildModel({ ...base, deployments }), 'h');
  assert.match(html, /3 deployed work items in the deployment scope were checked \(1 trace to a change record\)/);
  assert.match(html, /PLAT-9/);
  assert.match(html, /production deployment linked to no change record/);
});

test('one report includes both failures outside the independent sample', () => {
  const rows = structuredClone(ROWS);
  rows[0].releaseIntegrity = { status: 'mismatch', source: 'synthetic', deployments: [], reason: 'Wrong commit' };
  const { run, config, period, summary } = model();
  const result = buildModel({
    run: { ...run, period, summary }, config, rows, names: {}, states: [],
    sample: { seed: 'check', size: 1, frameSize: 14, drawn: [{ draw: 1, key: 'PLAT-101' }] },
    generatedAt: 0, generatedBy: 'tester', baseUrl: '',
  });
  const report = renderStorage(result, 'hash');
  assert.deepEqual(result.items.map((r) => r.key), ['PLAT-101']);
  assert.deepEqual(result.exceptions, []);
  assert.match(report, /Approval failures across the run[\s\S]+PLAT-200[\s\S]+deployed before approval/);
  assert.match(report, /Release integrity[\s\S]+PLAT-100[\s\S]+Wrong commit/);
});
