// Guards against the app shipping a stale copy of the control engine or fixtures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COPIES, expectedFor } from '../scripts/sync-engine.mjs';

for (const copy of COPIES) {
  test(`${copy.target.split(/[\\/]/).slice(-2).join('/')} matches ${copy.from}`, () => {
    assert.equal(readFileSync(copy.target, 'utf8'), expectedFor(copy), 'copy is stale: run `npm run sync-engine`');
  });
}
