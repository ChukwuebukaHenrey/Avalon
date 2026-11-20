// Pure helpers for test runs (HANDOFF §6 step 4): hashes that make a run
// reproducible, the stored row for one evaluated change, and the run summary.
// No Forge imports; tested in test/runs.test.mjs.
import { createHash } from 'node:crypto';

/** JSON with object keys sorted at every level, so equal data hashes equally. */
export function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value)
      .sort()
      .filter((k) => value[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value === undefined ? null : value);
}

export const sha256 = (text) => createHash('sha256').update(text).digest('hex');

/** Hash of the population: the sorted change keys. Same population → same hash. */
export const snapshotHash = (keys) => sha256([...keys].sort().join('\n'));

/** Hash of one engine input, so a later run can show whether the evidence changed. */
export const inputHash = (input) => sha256(canonicalJson(input));

/** Period `{ start, end }` (YYYY-MM-DD, end exclusive) for the quarter containing `date`. */
export function quarterOf(date = new Date()) {
  const y = date.getUTCFullYear();
  const q = Math.floor(date.getUTCMonth() / 3);
  const pad = (m) => String(m + 1).padStart(2, '0');
  const end = q === 3 ? `${y + 1}-01-01` : `${y}-${pad(q * 3 + 3)}-01`;
  return { start: `${y}-${pad(q * 3)}-01`, end };
}

/** Checks a period is two YYYY-MM-DD dates with start < end. */
export function validPeriod(p) {
  const re = /^\d{4}-\d{2}-\d{2}$/;
  return Boolean(p && re.test(p.start) && re.test(p.end) && p.start < p.end);
}

/** The stored fields for one evaluated change. */
export function resultRow(change, result, ms) {
  const c = result.controls;
  return {
    status: 'done',
    overall: result.overall,
    c1: c.C1.verdict,
    c2: c.C2.verdict,
    c3: c.C3.verdict,
    c4: c.C4.verdict,
    inPopulation: result.inPopulation ? 1 : 0,
    inputHash: inputHash(change),
    inputJson: JSON.stringify(change),
    resultJson: JSON.stringify(result),
    ms: Math.round(ms),
  };
}

/**
 * Run summary from stored rows (`{ status, overall, in_population }`).
 * "Tested" counts changes in the population (had a production deployment, or
 * incomplete evidence that might hide one).
 */
export function summarize(rows) {
  const done = rows.filter((r) => r.status === 'done');
  const tested = done.filter((r) => Number(r.in_population) === 1);
  const count = (v) => tested.filter((r) => r.overall === v).length;
  return {
    population: rows.length,
    evaluated: done.length,
    pending: rows.filter((r) => r.status === 'pending').length,
    failedToRead: rows.filter((r) => r.status === 'error').length,
    tested: tested.length,
    notInScope: done.length - tested.length,
    pass: count('pass'),
    fail: count('fail'),
    insufficient: count('insufficient'),
  };
}
