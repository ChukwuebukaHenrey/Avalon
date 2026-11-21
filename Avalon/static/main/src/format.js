// Shared labels and formatting for verdicts, controls, people and times.

// The four controls (engine/CONTROLS.md).
export const CONTROLS = [
  { id: 'C1', name: 'Approved before production', short: 'Approval' },
  { id: 'C2', name: 'Peer-reviewed by a non-author', short: 'Peer review' },
  { id: 'C3', name: 'Segregation of duties', short: 'Segregation' },
  { id: 'C4', name: 'Deployment traced to a change record', short: 'Traceability' },
];

// Status colours are the same everywhere (brief I4): pass green, fail red,
// insufficient evidence grey, running blue. Yellow never means a status.
export const VERDICT = {
  pass: { label: 'Pass', appearance: 'success' },
  fail: { label: 'Fail', appearance: 'removed' },
  insufficient: { label: 'Insufficient', appearance: 'default' },
  not_applicable: { label: 'Not in scope', appearance: 'default' },
  running: { label: 'Running', appearance: 'inprogress' },
  pending: { label: 'Pending', appearance: 'inprogress' },
  error: { label: 'Read error', appearance: 'removed' },
};

export const RUN_STATUS = {
  running: { label: 'Running', appearance: 'inprogress' },
  finished: { label: 'Finished', appearance: 'success' },
  cancelled: { label: 'Cancelled', appearance: 'default' },
};

export function formatTime(ms) {
  if (ms == null) return '—';
  const d = typeof ms === 'string' ? new Date(ms) : new Date(Number(ms));
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function formatDuration(ms) {
  if (ms == null || ms < 0) return '—';
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ${s % 60} s`;
  // Round whole minutes like the engine's reasons do, so "2 h 14 min" in a
  // reason and on the timeline never disagree (2 h 13 min 59 s → 2 h 14 min).
  const mr = Math.round(ms / 60000);
  return `${Math.floor(mr / 60)} h ${mr % 60} min`;
}

const ISO_TIME = /\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z\b/g;
const ACCOUNT_ID = /\b(?:[0-9a-f]{24}|\d{6}:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\b/g;

/**
 * Display form of an engine reason: UTC timestamps in local time and known
 * account IDs as names. The stored reason is unchanged; show it as a tooltip.
 */
export function readableReason(text, names = {}) {
  if (!text) return '';
  return String(text)
    // Seconds matter here ("approved 3 s before the deploy").
    .replace(ISO_TIME, (iso) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'medium' }))
    .replace(ACCOUNT_ID, (id) => (names && names[id]) || id);
}

/** Account IDs mentioned in a reason, so the page can request their names. */
export function reasonAccountIds(text) {
  return text ? String(text).match(ACCOUNT_ID) || [] : [];
}

/** "3 hours ago" style age, for freshness. */
export function formatAge(ms) {
  if (ms == null) return '—';
  const s = Math.max(0, Math.round((Date.now() - Number(ms)) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

/** Quarter label, e.g. "Q4 2026", for a period that is exactly one quarter. */
export function periodLabel(p) {
  if (!p) return '—';
  const [y, m] = p.start.split('-').map(Number);
  const q = Math.floor((m - 1) / 3) + 1;
  return `Q${q} ${y}`;
}

/** The current and three previous quarters, newest first. */
export function recentQuarters(now = new Date()) {
  const out = [];
  let y = now.getUTCFullYear();
  let q = Math.floor(now.getUTCMonth() / 3);
  for (let i = 0; i < 4; i++) {
    const pad = (n) => String(n).padStart(2, '0');
    const start = `${y}-${pad(q * 3 + 1)}-01`;
    const end = q === 3 ? `${y + 1}-01-01` : `${y}-${pad(q * 3 + 4)}-01`;
    out.push({ start, end });
    q -= 1;
    if (q < 0) {
      q = 3;
      y -= 1;
    }
  }
  return out;
}

export const personName = (names, id) => (id ? names[id] || id : 'Unmapped');

/** True when a row needs attention: a failed or insufficient control. */
export const isException = (row) => row.inPopulation && (row.overall === 'fail' || row.overall === 'insufficient');
