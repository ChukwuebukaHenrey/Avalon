// Demo scenario: turns the hand-labelled engine fixtures (src/engine/cases.js,
// a generated copy of engine/fixtures/cases.mjs) into a seed plan, so the
// seeded site mirrors the fixtures and a live run should reproduce their
// verdicts.
//
// Pure module (no Forge imports), unit-tested in test/scenario.test.mjs.
//
// Two constraints from the real site shape the plan:
// 1. Approval time comes from the changelog (changes.js), so it is the real
//    moment the seeder sets the "Approved by" field. It can't be backdated.
//    Deployments are therefore placed relative to that real time:
//    - zero or negative offsets (deployed at or before approval) are kept
//      exactly, e.g. "deployed 2 h 14 min before approval";
//    - positive offsets are compressed (1 h → 1 s) so deployments made after
//      approval are still in the past when the seeder submits them.
//    All times start from the approval time rounded UP to the whole second,
//    which keeps "exactly at" edge cases on the right side if a store drops
//    milliseconds.
// 2. Some fixtures can't be produced on a real site: config overrides, hidden
//    projects, injected read errors, count mismatches, an unmapped change
//    approver. They stay engine-only and are listed as skipped.
import { cases as FIXTURES } from '../engine/cases.js';

const HOUR = 3600 * 1000;
export const COMPRESSION = 3600; // positive offsets: 1 h → 1 s
const DEFAULT_ANCHOR = '2026-10-05T09:00:00Z'; // fixture default approval time

// Fixture account ids → seeder roles. Roles are mapped to real site users by pickPeople.
export const ROLES = ['alice', 'bob', 'carol', 'dave', 'erin', 'bot'];
const ROLE_OF = {
  'acct-alice': 'alice',
  'acct-bob': 'bob',
  'acct-carol': 'carol',
  'acct-dave': 'dave',
  'acct-erin': 'erin',
  'acct-svc-deploy-bot': 'bot',
};
const roleOf = (accountId) => (accountId == null ? null : ROLE_OF[accountId] || null);

/** Why a fixture can't be seeded on a real site, or null if it can. */
export function skipReason(fx) {
  if (fx.kind === 'deployment') return null;
  const i = fx.input;
  if (fx.config) return 'needs a non-default rule setting';
  if ((i.workItems || []).some((w) => w.visible === false)) return 'needs a project hidden from the tester';
  if ((i.evidence.errors || []).length) return 'needs an injected read error';
  const cc = i.evidence.deploymentCountCheck;
  if (cc && cc.graph != null && cc.jira != null && cc.graph !== cc.jira) return 'needs a deployment count mismatch';
  if (i.approval.status === 'approved' && i.approval.approver == null) return 'needs an unmapped change approver';
  return null;
}

function approvalMode(approval) {
  if (approval.status === 'declined') return 'declined';
  if (approval.status !== 'approved') return 'none';
  return approval.approvedAt ? 'after-create' : 'on-create';
}

/** Builds the seed spec for one seedable fixture. */
export function specFromFixture(fx) {
  if (fx.kind === 'deployment') {
    const d = fx.input.deployment;
    return {
      caseId: fx.id,
      kind: 'deployment',
      title: fx.title,
      expected: fx.expected,
      deployments: [{ suffix: '1', environmentType: d.environmentType, state: d.state, offsetMs: 0 }],
    };
  }
  const i = fx.input;
  const anchor = Date.parse(i.approval.approvedAt || DEFAULT_ANCHOR);
  return {
    caseId: fx.id,
    kind: 'change',
    key: i.key,
    title: fx.title,
    expected: fx.expected,
    ...(fx.releaseDemo ? { releaseDemo: {
      ...fx.releaseDemo, pushOffsetMs: Date.parse(fx.releaseDemo.pushAt) - anchor,
    } } : {}),
    emergency: Boolean(i.emergency),
    implementer: roleOf(i.implementer),
    approval: { mode: approvalMode(i.approval), approver: roleOf(i.approval.approver) },
    pullRequests: (i.pullRequests || []).map((p, n) => ({
      suffix: String(n + 1),
      status: p.status,
      author: roleOf(p.author),
      reviewers: (p.reviewers || []).map((r) => ({ role: roleOf(r.user), status: r.status })),
    })),
    deployments: (i.deployments || []).map((d, n) => ({
      suffix: String(n + 1),
      environmentType: d.environmentType,
      state: d.state,
      ...(fx.releaseDemo ? { releaseSha: fx.releaseDemo.deployed[d.id] } : {}),
      offsetMs: Date.parse(d.at) - anchor,
    })),
  };
}

/** The whole plan: seedable specs plus the fixtures left engine-only. */
export function buildScenario(fixtures = FIXTURES) {
  const included = [];
  const skipped = [];
  for (const fx of fixtures) {
    const why = skipReason(fx);
    if (why) skipped.push({ caseId: fx.id, title: fx.title, reason: why });
    else included.push(specFromFixture(fx));
  }
  return { included, skipped };
}

const ceilToSecond = (ms) => Math.ceil(ms / 1000) * 1000;

/** Real time (ISO) for a deployment `offsetMs` from the real anchor time. */
export function placeTime(offsetMs, anchorMs) {
  const base = ceilToSecond(anchorMs);
  const ms = offsetMs <= 0 ? base + offsetMs : base + Math.max(1, Math.round(offsetMs / COMPRESSION));
  return new Date(ms).toISOString();
}

/** Earliest moment (ms) the spec's deployments can be submitted, all in the past. */
export function readyAt(spec, anchorMs) {
  const times = (spec.deployments || []).map((d) => Date.parse(placeTime(d.offsetMs, anchorMs)));
  return Math.max(ceilToSecond(anchorMs), ...times) + 1000;
}

/**
 * The engine input a live run should produce for a seeded spec.
 * `people` maps role → accountId; `anchorIso` is the real approval time (or
 * the change's creation time when it has no approval).
 * Used by the test to prove the compressed timeline keeps every verdict.
 */
export function simulateEngineInput(spec, people, anchorIso) {
  const anchorMs = Date.parse(anchorIso);
  const id = (role) => (role ? people[role] : null);
  const deployments = spec.deployments.map((d) => ({
    id: `${spec.caseId}-dep-${d.suffix}`,
    environmentType: d.environmentType,
    state: d.state,
    at: placeTime(d.offsetMs, anchorMs),
  }));
  if (spec.kind === 'deployment') return { deployment: deployments[0], tracedChangeKeys: [] };
  const mode = spec.approval.mode;
  return {
    key: spec.key,
    implementer: id(spec.implementer),
    approval: {
      status: mode === 'declined' ? 'declined' : mode === 'none' ? 'none' : 'approved',
      approver: mode === 'none' ? null : id(spec.approval.approver),
      approvedAt: mode === 'after-create' ? new Date(anchorMs).toISOString() : null,
    },
    emergency: spec.emergency,
    workItems: [{ key: `${spec.key}-work`, visible: true }],
    pullRequests: spec.pullRequests.map((p) => ({
      id: `${spec.caseId}-pr-${p.suffix}`,
      status: p.status,
      author: id(p.author),
      reviewers: p.reviewers.map((r) => ({ user: id(r.role), status: r.status })),
    })),
    deployments,
    evidence: { errors: [], deploymentCountCheck: { graph: deployments.length, jira: null } },
  };
}
