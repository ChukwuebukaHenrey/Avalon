// P6 real-data replay: turns public pull-request history into fixture-shaped
// change cases for C2 and C3, keeping no personal information.
//
// Pure (no network). The fetch script (scripts/replay/fetch-replay.mjs) passes
// in pull requests as returned by GitHub's GraphQL API; this module returns
// cases in the same shape as fixtures/cases.mjs, so the app's seeder can plant
// them unchanged.
//
// Privacy (GitHub Acceptable Use Policies §7: research on public, NON-personal
// information): no login, name, PR number, issue key or title leaves this
// module. Each case renames its people to case-local roles (alice, bob, …) in
// order of first appearance, so the output records only "who equals whom
// within one change". The same real person gets unrelated roles in different
// cases.
//
// What is real and what is synthetic:
// - real: PR authors, reviewers and their final review states, and who merged
//   each PR. The merger stands in for the change approver.
// - synthetic: the approval time and one production deployment placed after
//   it. C1 and C4 therefore pass by construction and are NOT measured.

const KEY_RE = /^\s*\[?([A-Z][A-Z0-9]*-\d+)\]?/;
export const HUMAN_ROLES = ['alice', 'bob', 'carol', 'dave', 'erin'];
export const BOT_ACCOUNT = 'acct-svc-deploy-bot';
const STATE = { APPROVED: 'APPROVED', CHANGES_REQUESTED: 'NEEDSWORK', DISMISSED: 'UNAPPROVED', COMMENTED: 'UNAPPROVED' };
const APPROVED_AT = '2026-10-05T09:00:00Z';
const DEPLOYED_AT = '2026-10-05T10:00:00Z';

const isBot = (actor) => !actor || actor.__typename === 'Bot' || /\[bot\]$/.test(actor.login || '');

/** The issue key a PR title starts with, or null. */
export const issueKeyOf = (title) => (KEY_RE.exec(title || '') || [])[1] || null;

/**
 * Final review state per reviewer (GitHub semantics: the latest APPROVED,
 * CHANGES_REQUESTED or DISMISSED wins; a COMMENTED-only reviewer did not
 * approve). The author's own comments are not reviews.
 */
export function finalReviews(pr) {
  const author = pr.author && pr.author.login;
  const byLogin = new Map();
  const sorted = [...(pr.reviews || [])].sort((a, b) => Date.parse(a.submittedAt) - Date.parse(b.submittedAt));
  for (const r of sorted) {
    const login = r.author && r.author.login;
    if (!login || login === author || !(r.state in STATE)) continue;
    const prev = byLogin.get(login);
    if (r.state === 'COMMENTED') {
      if (!prev) byLogin.set(login, { actor: r.author, state: 'UNAPPROVED' });
    } else {
      byLogin.set(login, { actor: r.author, state: STATE[r.state] });
    }
  }
  return [...byLogin.values()];
}

/**
 * Builds replay cases.
 * @param prs  merged PRs: { title, mergedAt, author{login,__typename}, mergedBy{login,__typename}, reviews[] }
 * @returns {{ cases: object[], stats: object }}
 */
export function buildReplay(prs) {
  const stats = { prs: prs.length, noIssueKey: 0, tooManyPeople: 0, unknownActor: 0, changes: 0 };
  const groups = new Map();
  for (const pr of prs) {
    const key = issueKeyOf(pr.title);
    if (!key) { stats.noIssueKey += 1; continue; }
    if (!pr.author || !pr.mergedBy) { stats.unknownActor += 1; continue; }
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(pr);
  }
  const cases = [];
  for (const group of groups.values()) {
    group.sort((a, b) => Date.parse(a.mergedAt) - Date.parse(b.mergedAt));
    const roles = new Map();
    let overflow = false;
    const acct = (actor) => {
      if (isBot(actor)) return BOT_ACCOUNT;
      if (!roles.has(actor.login)) {
        if (roles.size >= HUMAN_ROLES.length) { overflow = true; return null; }
        roles.set(actor.login, `acct-${HUMAN_ROLES[roles.size]}`);
      }
      return roles.get(actor.login);
    };
    const pullRequests = group.map((pr, n) => ({
      id: `pr${n + 1}`,
      status: 'MERGED',
      author: acct(pr.author),
      reviewers: finalReviews(pr).map((r) => ({ user: acct(r.actor), status: r.state })),
    }));
    const approver = acct(group[group.length - 1].mergedBy);
    if (overflow) { stats.tooManyPeople += 1; continue; }
    const id = `R${String(cases.length + 1).padStart(2, '0')}`;
    cases.push({
      id,
      kind: 'change',
      title: `Replayed change ${id} (${group.length} merged PR${group.length > 1 ? 's' : ''})`,
      input: {
        key: `RPL-${cases.length + 1}`,
        implementer: pullRequests[0].author,
        approval: { status: 'approved', approver, approvedAt: APPROVED_AT },
        emergency: false,
        workItems: [{ key: `RPL-${cases.length + 1}-work`, visible: true }],
        pullRequests,
        deployments: [{ id: 'd1', environmentType: 'production', state: 'successful', at: DEPLOYED_AT }],
        evidence: { errors: [], deploymentCountCheck: { graph: 1, jira: 1 } },
      },
    });
  }
  stats.changes = cases.length;
  return { cases, stats };
}
