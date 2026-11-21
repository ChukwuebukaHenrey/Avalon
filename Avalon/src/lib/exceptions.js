// Exceptions and their follow-up (brief I3 "Exceptions", HANDOFF §7 step 5c).
//
// An exception is one failed or insufficient control on one change that is in
// the population. Its state (open, follow-up created, risk accepted) belongs to
// the change and control, not to a run, so it carries over to later runs while
// the exception persists. Pure functions with no Forge imports, so they can be
// tested with Node (test/exceptions.test.mjs).

export const EXCEPTION_STATUSES = Object.freeze(['open', 'follow_up', 'risk_accepted']);

// Statuses a person can set by hand. "follow_up" is set only when Avalon has
// created the Jira follow-up item, so it always has a key behind it.
export const MANUAL_STATUSES = Object.freeze(['open', 'risk_accepted']);

export const CONTROL_NAMES = Object.freeze({
  C1: 'Approved before production',
  C2: 'Peer-reviewed by a non-author',
  C3: 'Segregation of duties',
  C4: 'Deployment traced to a change record',
});

export const FOLLOW_UP_LABEL = 'avalon-followup';
const NOTE_MIN = 10;
const NOTE_MAX = 2000;
const EXCEPTION_VERDICTS = ['fail', 'insufficient'];

/**
 * One item per failed or insufficient control on an evaluated, in-population
 * change. `rows` are runs.tableRow rows.
 */
export function exceptionItems(rows) {
  const items = [];
  for (const r of rows || []) {
    if (r.status !== 'done' || !r.inPopulation) continue;
    for (const control of Object.keys(CONTROL_NAMES)) {
      const verdict = r.controls && r.controls[control];
      if (!EXCEPTION_VERDICTS.includes(verdict)) continue;
      items.push({
        changeKey: r.key,
        title: r.title || null,
        control,
        verdict,
        reason: (r.reasons && r.reasons[control]) || null,
        implementer: r.implementer || null,
        approver: r.approver || null,
        emergency: Boolean(r.emergency),
        inputHash: r.inputHash || null,
      });
    }
  }
  return items;
}

const stateKey = (changeKey, control) => `${changeKey}|${control}`;

/**
 * Adds the stored state to each item. Items with no stored state are "open".
 * `stateRows` are exception_states rows (snake_case, from store.js).
 */
export function mergeStates(items, stateRows) {
  const byKey = new Map((stateRows || []).map((s) => [stateKey(s.change_key, s.control), s]));
  return items.map((item) => {
    const s = byKey.get(stateKey(item.changeKey, item.control));
    return {
      ...item,
      status: s ? s.status : 'open',
      note: (s && s.note) || null,
      followUpKey: (s && s.followup_key) || null,
      updatedBy: (s && s.updated_by) || null,
      updatedAt: s && s.updated_at != null ? Number(s.updated_at) : null,
    };
  });
}

/** Counts per status, for the page's toolbar. */
export function countByStatus(items) {
  const counts = { total: items.length };
  for (const s of EXCEPTION_STATUSES) counts[s] = items.filter((i) => i.status === s).length;
  return counts;
}

/**
 * Validates a manual state change from the page. Returns `{ patch }` or
 * `{ error }`. Accepting a risk needs a note that says why.
 */
export function validateStateUpdate(input) {
  const src = input || {};
  const changeKey = String(src.changeKey || '').trim();
  const control = String(src.control || '').trim();
  const status = String(src.status || '').trim();
  const note = src.note == null ? '' : String(src.note).trim();
  if (!/^[A-Z][A-Z0-9_]*-\d+$/.test(changeKey)) return { error: 'Unknown change key.' };
  if (!CONTROL_NAMES[control]) return { error: 'Unknown control.' };
  if (!MANUAL_STATUSES.includes(status)) return { error: 'Status must be open or risk accepted.' };
  if (note.length > NOTE_MAX) return { error: `Keep the note under ${NOTE_MAX} characters.` };
  if (status === 'risk_accepted' && note.length < NOTE_MIN) {
    return { error: 'Say why the risk is accepted (at least 10 characters).' };
  }
  return { patch: { changeKey, control, status, note: note || null } };
}

/** "PLAT" from "PLAT-33513". */
export const projectKeyOf = (issueKey) => String(issueKey).split('-')[0];

const paragraph = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] });

const VERDICT_WORDS = { fail: 'Fail', insufficient: 'Insufficient evidence' };

/**
 * Summary and Atlassian Document Format description for a Jira follow-up item.
 * The text repeats the stored verdict and reason word for word.
 */
export function followUpIssue(item, runId) {
  const name = CONTROL_NAMES[item.control];
  const summary = `${item.control} exception on ${item.changeKey}: ${name}`.slice(0, 255);
  const lines = [
    `Avalon found an exception on ${item.changeKey}${item.title ? ` (${item.title})` : ''}.`,
    `Control: ${item.control} ${name}. Verdict: ${VERDICT_WORDS[item.verdict] || item.verdict}.`,
    `Reason: ${item.reason || 'No reason recorded.'}`,
    `Run: ${runId}. Evidence hash: ${item.inputHash || 'none'}.`,
    'Fix the gap, then run the test again in Avalon, or record a risk acceptance there.',
  ];
  return {
    summary,
    description: { type: 'doc', version: 1, content: lines.map(paragraph) },
  };
}

const STATUS_WORDS = { open: 'Open', follow_up: 'Follow-up created', risk_accepted: 'Risk accepted' };

// Quotes a CSV cell. Cells that a spreadsheet would read as a formula get a
// leading apostrophe, so an exported reason can't run as one.
function csvCell(value) {
  let text = value == null ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export const CSV_COLUMNS = [
  'Run', 'Change', 'Title', 'Control', 'Control name', 'Verdict', 'Reason', 'Implementer', 'Approver',
  'Emergency', 'Status', 'Follow-up', 'Note', 'Updated by', 'Updated at (UTC)', 'Evidence hash',
];

/**
 * CSV of a run's exceptions with their state. `names` maps account IDs to
 * display names (missing IDs are written as the ID).
 */
export function exceptionsCsv(items, runId, names = {}) {
  const who = (id) => (id ? names[id] || id : '');
  const lines = [CSV_COLUMNS.map(csvCell).join(',')];
  for (const i of items) {
    lines.push([
      runId, i.changeKey, i.title, i.control, CONTROL_NAMES[i.control], VERDICT_WORDS[i.verdict] || i.verdict,
      i.reason, who(i.implementer), who(i.approver), i.emergency ? 'yes' : 'no', STATUS_WORDS[i.status] || i.status,
      i.followUpKey, i.note, who(i.updatedBy), i.updatedAt ? new Date(i.updatedAt).toISOString() : '', i.inputHash,
    ].map(csvCell).join(','));
  }
  return `${lines.join('\r\n')}\r\n`;
}
