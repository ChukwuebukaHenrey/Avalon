import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildReplay, finalReviews, issueKeyOf, BOT_ACCOUNT } from '../src/replay.js';
import { evaluateChange } from '../src/evaluate.js';

const u = (login, bot = false) => ({ login, __typename: bot ? 'Bot' : 'User' });
const rv = (login, state, at) => ({ author: u(login), state, submittedAt: `2026-09-01T${at}:00Z` });
const pr = (title, author, mergedBy, reviews, mergedAt = '2026-09-02T00:00:00Z') => ({
  title, author: u(author), mergedBy: u(mergedBy), reviews, mergedAt,
});
const CONFIG = { serviceAccounts: [BOT_ACCOUNT] };

test('issue key is read from the title prefix only', () => {
  assert.equal(issueKeyOf('KAFKA-123: fix x'), 'KAFKA-123');
  assert.equal(issueKeyOf('[KAFKA-9] y'), 'KAFKA-9');
  assert.equal(issueKeyOf('MINOR: tidy'), null);
});

test('final review: the latest decisive state wins, comments alone do not approve, author ignored', () => {
  const p = pr('K-1: a', 'ann', 'cat', [
    rv('bob', 'CHANGES_REQUESTED', '01:00'),
    rv('bob', 'APPROVED', '02:00'),
    rv('bob', 'COMMENTED', '03:00'),
    rv('cat', 'COMMENTED', '01:00'),
    rv('ann', 'COMMENTED', '01:30'),
  ]);
  assert.deepEqual(finalReviews(p).map((r) => [r.actor.login, r.state]), [['bob', 'APPROVED'], ['cat', 'UNAPPROVED']]);
});

test('no personal data in the output: roles are case-local', () => {
  const { cases } = buildReplay([
    pr('K-1: a', 'realname1', 'realname2', [rv('realname3', 'APPROVED', '01:00')]),
    pr('K-2: b', 'realname3', 'realname2', [rv('realname1', 'APPROVED', '01:00')]),
  ]);
  const text = JSON.stringify(cases);
  assert.ok(!/realname|K-1|K-2/.test(text));
  assert.equal(cases[0].input.pullRequests[0].author, 'acct-alice');
  assert.equal(cases[1].input.pullRequests[0].author, 'acct-alice'); // same person, unrelated role
});

test('merger as sole approver fails C3; independent merger passes', () => {
  const { cases } = buildReplay([
    pr('K-1: merger reviewed alone', 'ann', 'bob', [rv('bob', 'APPROVED', '01:00')]),
    pr('K-2: separate merger', 'ann', 'cat', [rv('bob', 'APPROVED', '01:00')]),
    pr('K-3: merged own PR unreviewed', 'ann', 'ann', []),
  ]);
  const v = cases.map((c) => evaluateChange(c.input, CONFIG).controls);
  assert.deepEqual([v[0].C2.verdict, v[0].C3.verdict], ['pass', 'fail']);
  assert.deepEqual([v[1].C2.verdict, v[1].C3.verdict], ['pass', 'pass']);
  assert.deepEqual([v[2].C2.verdict, v[2].C3.verdict], ['fail', 'fail']);
});

test('PRs sharing an issue key form one change; keyless and over-crowded changes are counted, not kept', () => {
  const many = ['b', 'c', 'd', 'e', 'f'].map((l, i) => rv(l, 'APPROVED', `0${i}:00`));
  const { cases, stats } = buildReplay([
    pr('K-1: part 1', 'ann', 'bob', [rv('bob', 'APPROVED', '01:00')], '2026-09-02T00:00:00Z'),
    pr('K-1: part 2', 'ann', 'bob', [rv('cat', 'APPROVED', '01:00')], '2026-09-03T00:00:00Z'),
    pr('MINOR: docs', 'ann', 'bob', []),
    pr('K-2: crowd', 'ann', 'zed', many),
  ]);
  assert.equal(cases.length, 1);
  assert.equal(cases[0].input.pullRequests.length, 2);
  assert.deepEqual(stats, { prs: 4, noIssueKey: 1, tooManyPeople: 1, unknownActor: 0, changes: 1 });
});

test('bot reviewers map to the service account', () => {
  const p = pr('K-1: a', 'ann', 'cat', [{ author: u('ci[bot]', true), state: 'APPROVED', submittedAt: '2026-09-01T01:00:00Z' }]);
  const { cases } = buildReplay([p]);
  assert.equal(cases[0].input.pullRequests[0].reviewers[0].user, BOT_ACCOUNT);
  assert.equal(evaluateChange(cases[0].input, CONFIG).controls.C2.verdict, 'fail');
});

test('committed replay data holds only case-local roles and synthetic keys (privacy guard)', async () => {
  const { replayCases } = await import('../fixtures/replay.mjs');
  const ids = new Set();
  for (const c of replayCases) {
    const i = c.input;
    [i.implementer, i.approval.approver, ...i.pullRequests.flatMap((p) => [p.author, ...p.reviewers.map((r) => r.user)])]
      .forEach((a) => ids.add(a));
    assert.match(i.key, /^RPL-\d+$/);
    assert.match(c.title, /^Replayed change R\d+ \(\d+ merged PRs?\)$/);
  }
  for (const a of ids) assert.match(String(a), /^acct-(alice|bob|carol|dave|erin|svc-deploy-bot)$/);
});
