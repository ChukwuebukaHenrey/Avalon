import test from 'node:test';
import assert from 'node:assert/strict';
import { jiraLinks } from '../src/lib/jiraLinks.js';

for (const [name, appId, environmentId] of [
  ['production', '605fcb48-331c-4525-94a3-744bdee82629', '34952f08-7580-4ccf-8ed8-99435becb7ac'],
  ['release-check', '5fd1f336-e698-4ba0-a37f-37e30398389b', 'aaf8002b-f096-4fd9-b025-faa663703fb2'],
]) {
  test(`Settings and issue panel use the ${name} installation`, () => {
    const links = jiraLinks({ appAri: { appId }, environmentAri: { environmentId } });
    assert.equal(links.settings, `/jira/settings/apps/${appId}/${environmentId}`);
    assert.equal(links.app, `/jira/apps/${appId}/${environmentId}`);
  });
}

test('missing Forge IDs never fall back to the development app', () => {
  assert.deepEqual(jiraLinks({ environmentAri: { environmentId: 'env' } }), {});
  assert.deepEqual(jiraLinks({ appAri: { appId: 'app' } }), {});
});
