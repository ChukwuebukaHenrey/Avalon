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
  return m < 60 ? `${m} min ${s % 60} s` : `${Math.floor(m / 60)} h ${m % 60} min`;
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
