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
