// Period text from Rovo and MCP callers → { start, end } (end exclusive).
// Pure; tested in test/periods.test.mjs.
import { quarterOf, validPeriod } from './runs.js';

const pad = (n) => String(n).padStart(2, '0');

function quarter(year, q) {
  const start = `${year}-${pad((q - 1) * 3 + 1)}-01`;
  const end = q === 4 ? `${year + 1}-01-01` : `${year}-${pad(q * 3 + 1)}-01`;
  return { start, end };
}

/**
 * Accepts "Q4 2026", "2026 Q4", "2026-Q4", "2026-10-01..2027-01-01" (end
 * exclusive) or nothing (the current quarter). Throws on anything else.
 */
export function parsePeriod(text, now = new Date()) {
  const s = String(text == null ? '' : text).trim();
  if (!s) return quarterOf(now);
  let m = s.match(/^q([1-4])[\s-]*(\d{4})$/i);
  if (m) return quarter(Number(m[2]), Number(m[1]));
  m = s.match(/^(\d{4})[\s-]*q([1-4])$/i);
  if (m) return quarter(Number(m[1]), Number(m[2]));
  m = s.match(/^(\d{4}-\d{2}-\d{2})\s*\.\.\s*(\d{4}-\d{2}-\d{2})$/);
  if (m && validPeriod({ start: m[1], end: m[2] })) return { start: m[1], end: m[2] };
  throw new Error('Give the period as a quarter like "Q4 2026", or as "2026-10-01..2027-01-01" (end date not included).');
}
