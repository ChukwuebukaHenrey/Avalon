// Shared helpers for the evidence chain and the timeline. Pure functions only.

/** Any time value (ms number, numeric string, ISO string) to ms, or null. */
export function toMs(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (/^\d+$/.test(String(v))) return Number(v);
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}

export const isProd = (d) => d.environmentType === 'production';

/** Earliest production deployment time (any state: failed attempts count, CONTROLS.md C1). */
export function firstProdMs(deployments) {
  const ts = deployments.filter(isProd).map((d) => toMs(d.at)).filter((t) => t != null);
  return ts.length ? Math.min(...ts) : null;
}

// Retro-approval window for emergency changes (CONTROLS.md default, hours).
export const RETRO_HOURS = 72;

// Release integrity is a stored advisory. Legacy runs have no measurement,
// whereas a new run can explicitly report that evidence was unavailable.
export function releaseLabel(result) {
  if (!result) return 'Not evaluated';
  return {
    match: 'Match',
    mismatch: 'Mismatch',
    not_applicable: 'Not applicable',
    unverified: 'Unverified',
  }[result.status] || 'Unverified';
}

// Use the shortest prefix that distinguishes all versions on this change.
// Two different full SHAs can start with the same seven characters.
export function shortCommit(sha, evidence) {
  if (!sha) return 'Unknown';
  const revisions = (evidence?.deployments || []).flatMap((d) => [d.approvedSha, d.deployedSha]);
  for (const push of evidence?.pushes || []) revisions.push(push.before, push.after);
  let length = 7;
  while (length < sha.length && revisions.some((v) => v && v !== sha && v.startsWith(sha.slice(0, length)))) length++;
  return sha.slice(0, length);
}
