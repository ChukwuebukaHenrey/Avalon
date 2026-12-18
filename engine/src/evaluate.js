// Avalon control engine. Pure functions, no I/O, no LLM.
// The rules are specified in engine/CONTROLS.md; rule numbers in reasons refer to it.

import { evaluateReleaseIntegrity } from './releaseIntegrity.js';

export const DEFAULT_CONFIG = Object.freeze({
  productionEnvironmentTypes: ['production'],
  countFailedDeployments: true,
  retroApprovalWindowHours: 72,
  changesRequestedBlocks: true,
  serviceAccounts: [],
});

export const VERDICTS = Object.freeze(['pass', 'fail', 'insufficient', 'not_applicable']);

const verdict = (v, reason, evidence = []) => ({ verdict: v, reason, evidence });
const HOUR = 3600 * 1000;

function cfg(config) {
  const c = { ...DEFAULT_CONFIG, ...(config || {}) };
  c.productionEnvironmentTypes = c.productionEnvironmentTypes.map((t) => t.toLowerCase());
  c.serviceAccounts = new Set(c.serviceAccounts);
  return c;
}

const isProduction = (d, c) => c.productionEnvironmentTypes.includes(String(d.environmentType || '').toLowerCase());

function productionDeployments(change, c) {
  return (change.deployments || [])
    .filter((d) => isProduction(d, c))
    .filter((d) => c.countFailedDeployments || String(d.state).toLowerCase() === 'successful')
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

// Coverage problems shared by several controls.
function coverage(change) {
  const hidden = (change.workItems || []).filter((w) => w.visible === false).map((w) => w.key);
  const errors = (change.evidence && change.evidence.errors) || [];
  const check = change.evidence && change.evidence.deploymentCountCheck;
  const countMismatch = Boolean(check && check.graph != null && check.jira != null && check.graph !== check.jira);
  return { hidden, errors, countMismatch, check };
}

function coverageReason({ hidden, errors, countMismatch, check }, { includeCount }) {
  if (errors.length) return `read errors: ${errors.map((e) => e.code || e.message || 'error').join(', ')}`;
  if (hidden.length) return `linked work item(s) not visible to the tester: ${hidden.join(', ')}`;
  if (includeCount && countMismatch) return `deployment count mismatch: graph ${check.graph}, Jira ${check.jira}`;
  return null;
}

// ---------- PR classification (CONTROLS.md, C2) ----------

function qualifyingApprovers(pr, c) {
  return (pr.reviewers || [])
    .filter((r) => r.status === 'APPROVED' && r.user != null && r.user !== pr.author && !c.serviceAccounts.has(r.user))
    .map((r) => r.user);
}

// Independent reviewers for C3: qualifying approvers, or, when the author is
// unknown, every known non-service APPROVED reviewer.
function independentReviewers(pr, c) {
  if (pr.author == null) {
    return (pr.reviewers || [])
      .filter((r) => r.status === 'APPROVED' && r.user != null && !c.serviceAccounts.has(r.user))
      .map((r) => r.user);
  }
  return qualifyingApprovers(pr, c);
}

export function classifyPullRequest(pr, config) {
  const c = config instanceof Object && config.serviceAccounts instanceof Set ? config : cfg(config);
  if (pr.author == null) return { id: pr.id, result: 'undecidable', reason: 'PR author identity unmapped' };
  const qualifying = qualifyingApprovers(pr, c);
  const needsWork = (pr.reviewers || []).filter((r) => r.status === 'NEEDSWORK');
  if (qualifying.length) {
    if (needsWork.length && c.changesRequestedBlocks) {
      return { id: pr.id, result: 'fail', reason: 'merged with an unresolved change request' };
    }
    return { id: pr.id, result: 'pass', reason: `approved by non-author ${qualifying.join(', ')}` };
  }
  if ((pr.reviewers || []).some((r) => r.status === 'APPROVED' && r.user == null)) {
    return { id: pr.id, result: 'undecidable', reason: 'only approval is from an unmapped identity' };
  }
  const approvals = (pr.reviewers || []).filter((r) => r.status === 'APPROVED');
  let why = 'no reviewers';
  if (approvals.length && approvals.every((r) => r.user === pr.author)) why = 'approved only by its author';
  else if (approvals.length && approvals.every((r) => c.serviceAccounts.has(r.user))) why = 'approved only by a service account';
  else if ((pr.reviewers || []).length) why = 'no approval from a non-author';
  return { id: pr.id, result: 'fail', reason: why };
}

// ---------- controls ----------

function c1(change, c, prodDeps, cov) {
  const why = coverageReason(cov, { includeCount: true });
  if (why) return verdict('insufficient', `C1.1 ${why}`);
  const first = prodDeps[0];
  const a = change.approval || { status: 'none' };
  if (a.status !== 'approved') {
    return verdict('fail', `C1.2 change ${a.status === 'declined' ? 'declined' : 'never approved'} but deployed to production at ${first.at}`, [first.id]);
  }
  if (!a.approvedAt) return verdict('insufficient', 'C1.3 approval time missing');
  const lagMs = Date.parse(a.approvedAt) - Date.parse(first.at);
  if (lagMs <= 0) return verdict('pass', `C1.4 approved ${a.approvedAt}, before first production deploy ${first.at}`, [first.id]);
  const lag = fmtDuration(lagMs);
  if (change.emergency && lagMs <= c.retroApprovalWindowHours * HOUR) {
    return verdict('pass', `C1.5 emergency change retro-approved ${lag} after first production deploy (window ${c.retroApprovalWindowHours} h)`, [first.id]);
  }
  return verdict(
    'fail',
    change.emergency
      ? `C1.5 emergency change approved ${lag} after first production deploy, outside the ${c.retroApprovalWindowHours} h window`
      : `C1.5 deployed to production ${lag} before the change was approved`,
    [first.id],
  );
}

function c2(change, c, cov) {
  const why = coverageReason(cov, { includeCount: false });
  if (why) return { v: verdict('insufficient', `C2.1 ${why}`), prs: [] };
  const merged = (change.pullRequests || []).filter((p) => p.status === 'MERGED');
  if (!merged.length) return { v: verdict('insufficient', 'C2.2 no merged pull requests linked'), prs: [] };
  const prs = merged.map((p) => classifyPullRequest(p, c));
  const failed = prs.filter((p) => p.result === 'fail');
  const undecided = prs.filter((p) => p.result === 'undecidable');
  if (failed.length) return { v: verdict('fail', `C2.3 ${failed.map((p) => `${p.id}: ${p.reason}`).join('; ')}`, failed.map((p) => p.id)), prs };
  if (undecided.length) {
    return { v: verdict('insufficient', `C2.3 ${undecided.map((p) => `${p.id}: ${p.reason}`).join('; ')}`, undecided.map((p) => p.id)), prs };
  }
  return { v: verdict('pass', `C2.3 all ${prs.length} merged PR(s) approved by a non-author`, prs.map((p) => p.id)), prs };
}

function c3(change, c, cov) {
  const why = coverageReason(cov, { includeCount: false });
  if (why) return verdict('insufficient', `C3.1 ${why}`);
  const a = change.approval || { status: 'none' };
  if (a.status !== 'approved') return verdict('insufficient', 'C3.2 no approval to test for independence');
  if (a.approver == null) return verdict('insufficient', 'C3.3 change approver identity unmapped');
  const merged = (change.pullRequests || []).filter((p) => p.status === 'MERGED');
  const builders = new Set([change.implementer, ...merged.map((p) => p.author)].filter((x) => x != null));
  if (builders.has(a.approver)) {
    const role = a.approver === change.implementer ? 'the implementer' : 'a PR author';
    return verdict('fail', `C3.4 change approver ${a.approver} is ${role}`);
  }
  for (const p of merged) {
    const ind = independentReviewers(p, c);
    if (ind.length === 1 && ind[0] === a.approver) {
      return verdict('fail', `C3.5 change approver ${a.approver} is also the only independent reviewer of ${p.id}`, [p.id]);
    }
  }
  if (!merged.length) return verdict('insufficient', 'C3.6 no merged pull requests linked, so builders are not fully known');
  const unknownAuthors = merged.filter((p) => p.author == null);
  if (unknownAuthors.length) {
    return verdict('insufficient', `C3.7 PR author identity unmapped: ${unknownAuthors.map((p) => p.id).join(', ')}`, unknownAuthors.map((p) => p.id));
  }
  return verdict('pass', `C3.8 approver ${a.approver} is independent of builders and reviewers`);
}

function c4Change(cov, prodDeps) {
  const why = coverageReason(cov, { includeCount: true });
  if (why) return verdict('insufficient', `C4 ${why}`);
  return verdict('pass', `C4 ${prodDeps.length} production deployment(s) traced to this change`, prodDeps.map((d) => d.id));
}

export function evaluateChange(change, config) {
  const c = cfg(config);
  const prodDeps = productionDeployments(change, c);
  const releaseIntegrity = evaluateReleaseIntegrity(change, c.productionEnvironmentTypes);
  const cov = coverage(change);
  if (!prodDeps.length) {
    // Population guard (CONTROLS.md v0.2): incomplete evidence never removes a
    // change from the population; the missing deployment may be the one not found.
    const why = coverageReason(cov, { includeCount: true });
    if (why) {
      const ins = (id) => verdict('insufficient', `${id} no production deployment found, but evidence is incomplete: ${why}`);
      return { key: change.key, releaseIntegrity, inPopulation: true, overall: 'insufficient', controls: { C1: ins('C1'), C2: ins('C2'), C3: ins('C3'), C4: ins('C4') } };
    }
    const na = verdict('not_applicable', 'no production deployment: not in population');
    return { key: change.key, releaseIntegrity, inPopulation: false, overall: 'not_applicable', controls: { C1: na, C2: na, C3: na, C4: na } };
  }
  const controls = {
    C1: c1(change, c, prodDeps, cov),
    C2: c2(change, c, cov).v,
    C3: c3(change, c, cov),
    C4: c4Change(cov, prodDeps),
  };
  const vs = Object.values(controls).map((x) => x.verdict);
  const overall = vs.includes('fail') ? 'fail' : vs.includes('insufficient') ? 'insufficient' : 'pass';
  return { key: change.key, releaseIntegrity, inPopulation: true, firstProductionDeployAt: prodDeps[0].at, overall, controls };
}

export function evaluateDeployment({ deployment, tracedChangeKeys }, config) {
  const c = cfg(config);
  if (!isProduction(deployment, c)) {
    return { id: deployment.id, C4: verdict('not_applicable', `environment ${deployment.environmentType} is not production`) };
  }
  if ((tracedChangeKeys || []).length) {
    return { id: deployment.id, C4: verdict('pass', `traced to ${tracedChangeKeys.join(', ')}`, tracedChangeKeys) };
  }
  return { id: deployment.id, C4: verdict('fail', 'production deployment linked to no change record', [deployment.id]) };
}

// A mock repository-level check, as a repository-scoped tool would run it:
// "every merged PR has at least one approval from someone other than its author".
// Used only for proof P4 (why per-change, not per-repo).
export function repositoryLevelCheck(change) {
  const merged = (change.pullRequests || []).filter((p) => p.status === 'MERGED');
  const ok = merged.every((p) => (p.reviewers || []).some((r) => r.status === 'APPROVED' && r.user != null && r.user !== p.author));
  return ok ? 'pass' : 'fail';
}

function fmtDuration(ms) {
  const m = Math.round(ms / 60000);
  const h = Math.floor(m / 60);
  return h ? `${h} h ${m % 60} min` : `${m} min`;
}
