// Settings validation, engine config from settings, and the identity map.
import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSettings, engineConfig, SETTINGS_DEFAULTS, toList } from '../src/lib/settings.js';
import { DEFAULT_CONFIG } from '../src/engine/evaluate.js';
import { identityIndex, applyIdentityMap, unmappedPeople, applyIdentities } from '../src/lib/identity.js';

test('defaults reproduce the engine defaults exactly', () => {
  assert.deepEqual(engineConfig({}), { ...DEFAULT_CONFIG, productionEnvironmentTypes: ['production'], serviceAccounts: [] });
  assert.equal(SETTINGS_DEFAULTS.changeJql, 'labels = avalon-demo-change');
});

test('normalizeSettings keeps only known, valid keys', () => {
  const { patch, errors } = normalizeSettings({
    changeJql: ' project = CHG ',
    retroApprovalWindowHours: '48',
    productionEnvironmentTypes: 'Production, prod',
    countFailedDeployments: false,
    declinedStatuses: 'Declined\nRejected, Declined',
    serviceAccounts: ['557058:abc-123'],
    identityMap: [{ external: 'octo-dev', accountId: '557058:abc-123' }, { external: '', accountId: '' }],
    somethingElse: 1,
  });
  assert.deepEqual(errors, {});
  assert.deepEqual(patch, {
    changeJql: 'project = CHG',
    retroApprovalWindowHours: 48,
    productionEnvironmentTypes: ['production', 'prod'],
    countFailedDeployments: false,
    declinedStatuses: ['Declined', 'Rejected'],
    serviceAccounts: ['557058:abc-123'],
    identityMap: [{ external: 'octo-dev', accountId: '557058:abc-123' }],
  });
});

test('normalizeSettings reports bad values', () => {
  const { errors } = normalizeSettings({
    changeJql: 'project = X ORDER BY created',
    approvedByFieldId: 'Approved by',
    emergencyLabel: 'two words',
    retroApprovalWindowHours: 0,
    productionEnvironmentTypes: '',
    identityMap: [{ external: 'a', accountId: 'acc-0001' }, { external: 'A', accountId: 'acc-0002' }],
  });
  assert.deepEqual(Object.keys(errors).sort(), ['approvedByFieldId', 'changeJql', 'emergencyLabel', 'identityMap', 'productionEnvironmentTypes', 'retroApprovalWindowHours']);
});

test('toList splits, trims and de-duplicates', () => {
  assert.deepEqual(toList(' a, b\nb ,,c '), ['a', 'b', 'c']);
  assert.deepEqual(toList(null), []);
});

const pr = () => ({
  id: 'PR-1',
  author: null,
  authorPerson: { externalId: 'octo-dev', name: 'Octo Dev', email: null },
  reviewers: [
    { user: null, person: { externalId: null, name: 'Rae Viewer', email: 'rae@example.test' }, status: 'APPROVED' },
    { user: 'acc-known', person: null, status: 'APPROVED' },
  ],
});

test('identity map fills only nulls, matching login, email or name case-insensitively', () => {
  const index = identityIndex([{ external: 'OCTO-DEV', accountId: 'acc-author' }, { external: 'rae@example.test', accountId: 'acc-rae' }]);
  const out = applyIdentityMap(pr(), index);
  assert.equal(out.author, 'acc-author');
  assert.deepEqual(out.reviewers.map((r) => r.user), ['acc-rae', 'acc-known']);
  assert.equal(out.identitySource, 'mapping');
  // An empty map leaves the PR untouched.
  assert.equal(applyIdentityMap(pr(), identityIndex([])).author, null);
});

test('mapping source survives the devinfo step', () => {
  const mapped = applyIdentityMap(pr(), identityIndex([{ external: 'octo-dev', accountId: 'acc-author' }]));
  assert.equal(applyIdentities(mapped, null).identitySource, 'mapping');
});

test('unmappedPeople lists people still without an account', () => {
  const people = unmappedPeople([pr(), { ...pr(), id: 'PR-2' }]);
  assert.deepEqual(people.map((p) => [p.key, p.role, p.prIds]), [
    ['octo-dev', 'author', ['PR-1', 'PR-2']],
    ['rae@example.test', 'reviewer', ['PR-1', 'PR-2']],
  ]);
});

test('follow-up project key: empty means the change project; otherwise a project key', () => {
  assert.equal(SETTINGS_DEFAULTS.followUpProjectKey, '');
  assert.deepEqual(normalizeSettings({ followUpProjectKey: ' ops ' }).patch, { followUpProjectKey: 'OPS' });
  assert.deepEqual(normalizeSettings({ followUpProjectKey: '' }).patch, { followUpProjectKey: '' });
  assert.ok(normalizeSettings({ followUpProjectKey: 'not a key' }).errors.followUpProjectKey);
});
