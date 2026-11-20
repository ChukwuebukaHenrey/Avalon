// Unit tests for the TWG retry policy (src/lib/twg.js withRetry / isTransient).
// The call, the clock and the sleep are injected, so nothing touches Forge.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withRetry, isTransient, MAX_ATTEMPTS, RETRY_BUDGET_MS } from '../src/lib/twg.js';

const OK = { status: 200, body: { data: { x: 1 } } };
const NOT_PERMITTED = {
  status: 200,
  body: {
    data: null,
    errors: [{ message: 'User is not permitted to query this organization', path: ['graphStore', 'cypherQueryV2'] }],
  },
};
const SCHEMA_ERROR = { status: 200, body: { data: null, errors: [{ message: 'Field "nope" is undefined' }] } };

/** Fake clock: `wait` advances time instead of sleeping. */
function harness(responses) {
  let t = 0;
  let calls = 0;
  const waits = [];
  return {
    opts: {
      now: () => t,
      wait: async (ms) => { waits.push(ms); t += ms; },
      random: () => 0,
    },
    callOnce: async () => {
      t += 300; // a normal TWG call takes ~0.3 s
      return responses[Math.min(calls++, responses.length - 1)];
    },
    get calls() { return calls; },
    waits,
  };
}

test('classifies the TWG permission error and gateway errors as transient', () => {
  assert.equal(isTransient({ errors: NOT_PERMITTED.body.errors, status: 200 }), true);
  assert.equal(isTransient({ errors: [{ message: 'x' }], status: 503 }), true);
  assert.equal(isTransient({ errors: [{ extensions: { errorType: 'RATE_LIMITED' } }], status: 200 }), true);
  assert.equal(isTransient({ thrown: 'ETIMEDOUT' }), true);
  assert.equal(isTransient({ errors: SCHEMA_ERROR.body.errors, status: 200 }), false);
  // "4290" or "15030" inside an id must not look like an HTTP status.
  assert.equal(isTransient({ errors: [{ message: 'issue 4290 / 15030 missing' }], status: 200 }), false);
});

test('succeeds first time without waiting', async () => {
  const h = harness([OK]);
  const r = await withRetry(h.callOnce, h.opts);
  assert.equal(r.ok, true);
  assert.equal(r.attempts, 1);
  assert.equal(r.errors, null);
  assert.deepEqual(h.waits, []);
});

test('retries the permission error and recovers', async () => {
  const h = harness([NOT_PERMITTED, NOT_PERMITTED, OK]);
  const r = await withRetry(h.callOnce, h.opts);
  assert.equal(r.ok, true);
  assert.equal(r.attempts, 3);
  assert.deepEqual(h.waits, [250, 500]);
});

test('gives up with ok:false and the original errors when the error persists', async () => {
  const h = harness([NOT_PERMITTED]);
  const r = await withRetry(h.callOnce, h.opts);
  assert.equal(r.ok, false);
  assert.ok(r.attempts <= MAX_ATTEMPTS);
  assert.match(JSON.stringify(r.errors), /not permitted to query this organization/);
  // Total time stays inside the budget (and so inside Forge's 25 s limit).
  const total = h.waits.reduce((a, b) => a + b, 0) + h.calls * 300;
  assert.ok(total <= RETRY_BUDGET_MS, `total ${total} ms`);
});

test('does not retry a non-transient error', async () => {
  const h = harness([SCHEMA_ERROR, OK]);
  const r = await withRetry(h.callOnce, h.opts);
  assert.equal(r.ok, false);
  assert.equal(r.attempts, 1);
});

test('a thrown error that persists is reported as an error message', async () => {
  const h = harness([{ thrown: 'socket hang up' }]);
  const r = await withRetry(h.callOnce, h.opts);
  assert.equal(r.ok, false);
  assert.deepEqual(r.errors, [{ message: 'socket hang up' }]);
});
