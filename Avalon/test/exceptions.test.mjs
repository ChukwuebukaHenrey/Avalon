// Exception items, stored state, validation, follow-up text and CSV export.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  exceptionItems, mergeStates, countByStatus, validateStateUpdate, followUpIssue, exceptionsCsv, projectKeyOf, CSV_COLUMNS,
} from '../src/lib/exceptions.js';

const row = (key, controls, extra = {}) => ({
  key,
  title: `Change ${key}`,
  status: 'done',
  inPopulation: true,
  controls,
  reasons: { C1: 'deployed before approval', C2: 'ok', C3: 'approver reviewed', C4: 'ok' },
  implementer: 'acc-impl',
  approver: 'acc-appr',
  emergency: false,
  inputHash: 'h1',
  ...extra,
});

const ROWS = [
  row('PLAT-1', { C1: 'fail', C2: 'pass', C3: 'insufficient', C4: 'pass' }),
  row('PLAT-2', { C1: 'pass', C2: 'pass', C3: 'pass', C4: 'pass' }),
  row('PLAT-3', { C1: 'fail', C2: 'fail', C3: 'fail', C4: 'fail' }, { inPopulation: false }),
  row('PLAT-4', { C1: 'fail', C2: null, C3: null, C4: null }, { status: 'error' }),
  row('PLAT-5', { C1: 'not_applicable', C2: 'pass', C3: 'pass', C4: 'insufficient' }),
];

test('exceptionItems lists failed and insufficient controls of tested changes only', () => {
  const items = exceptionItems(ROWS);
  assert.deepEqual(items.map((i) => `${i.changeKey} ${i.control} ${i.verdict}`), [
    'PLAT-1 C1 fail',
    'PLAT-1 C3 insufficient',
    'PLAT-5 C4 insufficient',
  ]);
  assert.equal(items[0].reason, 'deployed before approval');
});

test('mergeStates defaults to open and keeps stored state', () => {
  const items = mergeStates(exceptionItems(ROWS), [
    { change_key: 'PLAT-1', control: 'C1', status: 'follow_up', followup_key: 'PLAT-99', note: null, updated_by: 'u', updated_at: '1700000000000' },
    { change_key: 'PLAT-5', control: 'C4', status: 'risk_accepted', note: 'Legacy service, retired in Q1', updated_by: 'u', updated_at: 1 },
    { change_key: 'PLAT-2', control: 'C1', status: 'risk_accepted', note: 'stale, not an exception now' },
  ]);
  assert.deepEqual(items.map((i) => i.status), ['follow_up', 'open', 'risk_accepted']);
  assert.equal(items[0].followUpKey, 'PLAT-99');
  assert.equal(items[0].updatedAt, 1700000000000);
  assert.deepEqual(countByStatus(items), { total: 3, open: 1, follow_up: 1, risk_accepted: 1 });
});

test('validateStateUpdate requires a reason to accept a risk', () => {
  assert.match(validateStateUpdate({ changeKey: 'PLAT-1', control: 'C1', status: 'risk_accepted', note: 'ok' }).error, /why/);
  assert.deepEqual(validateStateUpdate({ changeKey: 'PLAT-1', control: 'C1', status: 'risk_accepted', note: '  Compensating control in place  ' }).patch, {
    changeKey: 'PLAT-1', control: 'C1', status: 'risk_accepted', note: 'Compensating control in place',
  });
  assert.deepEqual(validateStateUpdate({ changeKey: 'PLAT-1', control: 'C2', status: 'open' }).patch.note, null);
  assert.ok(validateStateUpdate({ changeKey: 'PLAT-1', control: 'C1', status: 'follow_up' }).error, 'follow_up is set only by Avalon');
  assert.ok(validateStateUpdate({ changeKey: 'x; drop', control: 'C1', status: 'open' }).error);
  assert.ok(validateStateUpdate({ changeKey: 'PLAT-1', control: 'C9', status: 'open' }).error);
});

test('followUpIssue repeats the stored verdict and reason', () => {
  const [item] = exceptionItems(ROWS);
  const { summary, description } = followUpIssue(item, 'run-1');
  assert.equal(summary, 'C1 exception on PLAT-1: Approved before production');
  const text = description.content.map((p) => p.content[0].text).join('\n');
  assert.match(text, /Reason: deployed before approval/);
  assert.match(text, /Verdict: Fail/);
  assert.match(text, /Run: run-1\. Evidence hash: h1/);
  assert.equal(projectKeyOf('PLAT-33513'), 'PLAT');
});

test('exceptionsCsv quotes cells and neutralises formulas', () => {
  const items = mergeStates(exceptionItems(ROWS), [
    { change_key: 'PLAT-1', control: 'C1', status: 'risk_accepted', note: '=HYPERLINK("x"), see "memo"', updated_by: 'acc-impl', updated_at: 0 },
  ]);
  const csv = exceptionsCsv(items, 'run-1', { 'acc-impl': 'Alice' });
  const lines = csv.trim().split('\r\n');
  assert.equal(lines.length, 4);
  assert.equal(lines[0], CSV_COLUMNS.join(','));
  assert.match(lines[1], /^run-1,PLAT-1,Change PLAT-1,C1,Approved before production,Fail,deployed before approval,Alice,acc-appr,no,Risk accepted,,/);
  assert.match(lines[1], /"'=HYPERLINK\(""x""\), see ""memo"""/);
});
