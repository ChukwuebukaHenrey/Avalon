// Reproducible sampling (brief I3 "Workpapers", MCP sample_population).
//
// The sampling frame is the run's tested population: evaluated changes that are
// in the population (runs.summarize "tested"). Each change gets the rank
// SHA-256("<seed>:<change key>") and the n lowest ranks form the sample. Anyone
// with the seed and the frame's key list can redraw it with any SHA-256 tool,
// and the order of the frame doesn't matter. Pure; tested in test/sampling.test.mjs.
import { randomInt } from 'node:crypto';
import { sha256, snapshotHash } from './runs.js';

export const SAMPLE_METHOD =
  'Each change in the tested population is ranked by SHA-256 of "<seed>:<change key>" (hex, compared as text). ' +
  'The changes with the lowest ranks form the sample. Redrawing with the same seed and population gives the same sample.';

export const MAX_SAMPLE = 500;

/** Keys of the tested population (sorted), from runs.tableRow rows. */
export function sampleFrame(rows) {
  return (rows || [])
    .filter((r) => r.status === 'done' && r.inPopulation)
    .map((r) => r.key)
    .sort();
}

/** Hash of the frame's key list, printed on the workpaper. */
export const frameHash = (keys) => snapshotHash(keys);

/** A new random seed: 8 digits, easy to read aloud and type. */
export const newSeed = () => String(randomInt(10000000, 100000000));

/** Validates a seed. Returns the trimmed seed or throws. */
export function normalizeSeed(seed) {
  const s = String(seed == null ? '' : seed).trim();
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(s)) throw new Error('Use a seed of 1 to 64 letters, digits, "-" or "_".');
  return s;
}

/** Validates a sample size against the frame. Returns an integer or throws. */
export function normalizeSize(size, frameSize) {
  const n = Number(size);
  if (!Number.isInteger(n) || n < 1) throw new Error('Sample size must be a whole number of at least 1.');
  if (n > MAX_SAMPLE) throw new Error(`Sample size can be at most ${MAX_SAMPLE}.`);
  if (n > frameSize) throw new Error(`Sample size ${n} is larger than the tested population (${frameSize}).`);
  return n;
}

/** Draws `n` keys. Returns [{ draw, key, rank }] in draw order (lowest rank first). */
export function drawSample(keys, n, seed) {
  return [...new Set(keys)]
    .map((key) => ({ key, rank: sha256(`${seed}:${key}`) }))
    .sort((a, b) => (a.rank < b.rank ? -1 : a.rank > b.rank ? 1 : 0))
    .slice(0, n)
    .map((s, i) => ({ draw: i + 1, ...s }));
}
