// Guards against the app shipping a stale copy of the control engine.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TARGET, expected } from '../scripts/sync-engine.mjs';

test('src/engine/evaluate.js matches engine/src/evaluate.js', () => {
  assert.equal(readFileSync(TARGET, 'utf8'), expected(), 'engine copy is stale: run `npm run sync-engine`');
});
