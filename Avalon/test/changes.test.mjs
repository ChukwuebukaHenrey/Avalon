// Unit tests for the pure parts of the change-record reader (src/lib/changes.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CHANGE_SETTINGS,
  buildPopulationJql,
  approvalFromChangelog,
  linkedWorkItems,
  markVisibility,
  parseChangeRecord,
  oldestFieldId,
} from '../src/lib/changes.js';

const FIELD = 'customfield_10050';
const settings = { ...DEFAULT_CHANGE_SETTINGS, approvedByFieldId: FIELD };

const history = (created, to, fieldId = FIELD) => ({ created, items: [{ fieldId, field: 'Approved by', to }] });

test('builds the population JQL with an end-exclusive period', () => {
  assert.equal(
    buildPopulationJql(settings, { start: '2026-10-01', end: '2027-01-01' }),
    '(labels = avalon-demo-change) AND created >= "2026-10-01" AND created < "2027-01-01" ORDER BY key ASC',
  );
  assert.equal(
    buildPopulationJql({ changeJql: 'project = CHG', periodField: 'Go-live date' }, { start: '2026-10-01' }),
    '(project = CHG) AND "Go-live date" >= "2026-10-01" ORDER BY key ASC',
  );
  assert.throws(() => buildPopulationJql({ changeJql: ' ' }, null), /not configured/);
});

test('approval time is the latest change of the field to the current approver', () => {
  const h = [
    history('2026-10-02T09:00:00.000+0000', 'acc-a'),
    history('2026-10-03T09:00:00.000+0000', 'acc-b'),
    history('2026-10-04T10:30:00.000+0000', 'acc-a'),
    history('2026-10-05T10:30:00.000+0000', 'acc-a', 'customfield_99999'),
  ];
  assert.equal(approvalFromChangelog(h, FIELD, 'acc-a'), '2026-10-04T10:30:00.000Z');
  assert.equal(approvalFromChangelog(h, FIELD, 'acc-z'), null);
  assert.equal(approvalFromChangelog([], FIELD, 'acc-a'), null);
});

test('collects linked work items in both directions without duplicates', () => {
  const links = [
    { outwardIssue: { id: '1', key: 'PLAT-1' } },
    { inwardIssue: { id: '2', key: 'PLAT-2' } },
    { outwardIssue: { id: '1', key: 'PLAT-1' } },
  ];
  assert.deepEqual(linkedWorkItems(links), [{ id: '1', key: 'PLAT-1' }, { id: '2', key: 'PLAT-2' }]);
});

test("Avalon's own follow-ups for the change are not work items", () => {
  const links = [
    { outwardIssue: { id: '1', key: 'PLAT-1', fields: { summary: 'Build the thing' } } },
    { inwardIssue: { id: '9', key: 'PLAT-9', fields: { summary: 'C1 exception on PLAT-5: Approved before production' } } },
    { inwardIssue: { id: '8', key: 'PLAT-8', fields: { summary: 'C3 exception on PLAT-6: Segregation of duties' } } },
  ];
  // PLAT-9 is PLAT-5's own follow-up; PLAT-8 follows up another change, so it stays.
  assert.deepEqual(linkedWorkItems(links, 'PLAT-5'), [{ id: '1', key: 'PLAT-1' }, { id: '8', key: 'PLAT-8' }]);
  assert.equal(linkedWorkItems(links).length, 3);
});

test('items the app sees but the user does not are hidden placeholders', () => {
  const user = [{ id: '1', key: 'PLAT-1' }];
  const app = [{ id: '1', key: 'PLAT-1' }, { id: '9', key: 'SEC-9' }];
  assert.deepEqual(markVisibility(user, app), [
    { id: '1', key: 'PLAT-1', visible: true },
    { id: null, key: 'hidden-1', visible: false },
  ]);
});

const issue = (fields) => ({
  id: '100',
  key: 'CHG-118',
  fields: { summary: 'Rotate key', status: { name: 'Approved' }, labels: [], issuelinks: [], created: '2026-10-01T08:00:00.000+0000', ...fields },
});

test('approved change: approver from the field, time from the changelog', () => {
  const c = parseChangeRecord(
    issue({ assignee: { accountId: 'impl' }, [FIELD]: { accountId: 'appr' }, labels: ['emergency'] }),
    [history('2026-10-02T12:00:00.000+0000', 'appr')],
    settings,
  );
  assert.equal(c.key, 'CHG-118');
  assert.equal(c.implementer, 'impl');
  assert.deepEqual(c.approval, { status: 'approved', approver: 'appr', approvedAt: '2026-10-02T12:00:00.000Z' });
  assert.equal(c.emergency, true);
});

test('approver set without a changelog entry has no approval time', () => {
  const c = parseChangeRecord(issue({ [FIELD]: { accountId: 'appr' } }), [], settings);
  assert.deepEqual(c.approval, { status: 'approved', approver: 'appr', approvedAt: null });
});

test('field empty or missing in the issue read (on no screen): approver from the latest changelog entry', () => {
  const histories = [history('2026-10-02T12:00:00.000+0000', 'old'), history('2026-10-03T12:00:00.000+0000', 'appr')];
  for (const fields of [{}, { [FIELD]: null }]) {
    const c = parseChangeRecord(issue(fields), histories, settings);
    assert.deepEqual(c.approval, { status: 'approved', approver: 'appr', approvedAt: '2026-10-03T12:00:00.000Z' });
    assert.equal(c.approverSource, 'changelog');
  }
  // A field that was really cleared has an empty latest entry: no approval.
  const cleared = parseChangeRecord(issue({ [FIELD]: null }), [...histories, history('2026-10-04T12:00:00.000+0000', null)], settings);
  assert.equal(cleared.approval.status, 'none');
  assert.equal(cleared.approverSource, null);
});

test('declined status wins over the approver field; no approver means none', () => {
  const declined = parseChangeRecord(issue({ status: { name: 'rejected' }, [FIELD]: { accountId: 'appr' } }), [], settings);
  assert.equal(declined.approval.status, 'declined');
  const none = parseChangeRecord(issue({}), [], settings);
  assert.deepEqual(none.approval, { status: 'none', approver: null, approvedAt: null });
  assert.equal(none.implementer, null);
  assert.equal(none.emergency, false);
});

test('oldestFieldId: exact name, custom only, lowest number wins', () => {
  const fields = [
    { id: 'customfield_10842', name: 'Approved by' },
    { id: 'customfield_10840', name: 'Approved by' },
    { id: 'customfield_10003', name: 'Approvers' },
    { id: 'customfield_9999', name: 'Approved by (old)' },
  ];
  assert.equal(oldestFieldId(fields, 'Approved by'), 'customfield_10840');
  assert.equal(oldestFieldId(fields, 'Missing'), null);
});
