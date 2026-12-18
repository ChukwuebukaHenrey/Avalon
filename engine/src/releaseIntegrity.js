// A release approval and a production receipt identify final commits. C1
// independently answers the timing question, even when these revisions match.
const validId = (value) => typeof value === 'string' && value.trim().length > 0;
const fullSha = (s) => typeof s === 'string' && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(s) && !/^0+$/.test(s);
const instant = (s) => typeof s === 'string' && /(?:Z|[+-]\d\d:?\d\d)$/i.test(s) ? Date.parse(s) : NaN;
const keyOf = (d) => d.graphId || d.id;
const list = (items) => Array.isArray(items) ? items.filter(Boolean) : [];
const unique = (items) => items.length === 1 ? items[0] : null;

function approvalFor(bundle, receipt, at, key) {
  // Re-read the history entry, including its authorising person. Never use
  // today's Jira field or today's PR head to repair an absent snapshot.
  const eventId = receipt.approvalEventId;
  const history = list(bundle.history);
  const event = unique(history.filter((e) => e.eventId === eventId));
  const approval = unique(list(bundle.approvals).filter((a) => a.eventId === eventId));
  if (!validId(eventId) || !event || !approval || approval.kind !== 'release' ||
      approval.key !== key || !validId(approval.approver) || approval.approver !== event.approver ||
      instant(approval.at) !== instant(event.at) || !validId(approval.repositoryId) ||
      approval.repositoryId !== receipt.repositoryId || !validId(approval.ref) ||
      !fullSha(approval.sha) || !fullSha(receipt.sha) || approval.sha.length !== receipt.sha.length) return null;

  // A cleared/replaced approval invalidates the older one from then on.
  // A first late approval can identify a commit for C1's separate timing check.
  const t = instant(event.at);
  if (history.some((e) => e !== event && (!Number.isFinite(instant(e.at)) ||
      instant(e.at) === t || (t > at ? instant(e.at) < t : instant(e.at) > t && instant(e.at) <= at)))) return null;
  return approval;
}

function observedPushes(bundle, pairs) {
  const pushes = list(bundle?.pushes);
  return pushes.filter((p) => validId(p.eventId) && pushes.filter((x) => x.eventId === p.eventId).length === 1 &&
    fullSha(p.before) && fullSha(p.after) && p.before.length === p.after.length &&
    p.before.toLowerCase() !== p.after.toLowerCase() &&
    pairs.some(({ approval, at }) => p.repositoryId === approval.repositoryId && p.ref === approval.ref &&
      p.after.length === approval.sha.length && instant(approval.at) < instant(p.at) && instant(p.at) < at))
    .map(({ eventId, repositoryId, ref, before, after, at }) => ({ eventId, repositoryId, ref, before, after, at }))
    .sort((a, b) => instant(a.at) - instant(b.at));
}

export function evaluateReleaseIntegrity(change, productionTypes = ['production']) {
  const bundle = change.releaseEvidence;
  const source = bundle?.source === 'synthetic' ? 'synthetic' : null;
  const records = list(change.deployments);
  const production = (d) => productionTypes.includes(String(d.environmentType).toLowerCase());
  const unknown = records.some((d) => !validId(d.environmentType) || d.environmentType === 'unmapped' ||
    (production(d) && !['successful', 'failed', 'cancelled', 'rolled_back', 'in_progress', 'pending'].includes(d.state)));
  const live = records
    .filter((d) => production(d) && d.state === 'successful')
    .sort((a, b) => instant(a.at) - instant(b.at));
  const count = change.evidence?.deploymentCountCheck;
  const incomplete = !!change.evidence?.errors?.length || list(change.workItems).some((w) => w.visible === false) ||
    (count?.graph != null && count.jira != null && count.graph !== count.jira);
  const receipts = list(bundle?.receipts);
  const pairs = [];
  const deployments = live.map((d) => {
    const id = keyOf(d);
    const row = { id, at: d.at, status: 'unverified', approvedSha: null, deployedSha: null, repositoryId: null };
    if (incomplete || !source || bundle.key !== change.key || !validId(id) ||
        live.filter((other) => keyOf(other) === id).length !== 1) {
      return { ...row, reason: 'No unique, complete release evidence for this deployment.' };
    }
    const receipt = unique(receipts.filter((r) => r.deploymentId === id));
    const at = instant(d.at);
    if (!receipt || receipt.kind !== 'production-success' || receipt.key !== change.key ||
        instant(receipt.at) !== at || receipt.source !== source) {
      return { ...row, reason: 'Missing or conflicting production receipt.' };
    }
    const approval = approvalFor(bundle, receipt, at, change.key);
    if (!approval) return { ...row, reason: 'A unique approval for this release could not be established.' };
    pairs.push({ approval, at });
    const match = approval.sha.toLowerCase() === receipt.sha.toLowerCase();
    return {
      id, at: d.at, repositoryId: approval.repositoryId, approvedSha: approval.sha, deployedSha: receipt.sha,
      status: match ? 'match' : 'mismatch',
      reason: match ? 'The approved commit went live.' : 'The deployed commit differs from the approved release.',
    };
  });

  // Missing a whole linked deployment cannot turn the remaining matches green.
  const missing = receipts.some((r) => !live.some((d) => keyOf(d) === r.deploymentId));
  const result = (status, reason) => ({ status, reason, source, deployments, pushes: observedPushes(bundle, pairs) });
  if (deployments.some((d) => d.status === 'mismatch')) return result('mismatch', 'A production deployment used a different commit from the one approved.');
  if (incomplete || missing || unknown) return result('unverified', 'Release evidence is incomplete.');
  if (!live.length) return result('not_applicable', 'No successful production deployment.');
  if (deployments.some((d) => d.status === 'unverified')) return result('unverified', 'The approved and deployed commits could not be verified for every deployment.');
  return result('match', 'All successful production deployments used their approved commits.');
}
