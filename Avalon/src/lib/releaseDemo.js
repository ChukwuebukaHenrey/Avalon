// Only the demo seeder supplies release receipts. Never use a title, nearest
// timestamp, PR reviewer or current issue field to infer a deployed revision.
export const RELEASE_SEED_VERSION = 1;

export function releaseSeedFor(state) {
  const rec = state?.cases?.F02;
  const data = rec?.releaseDemo;
  if (!state?.seedTag || state.devDataDeleted || !rec?.submitted || data?.version !== RELEASE_SEED_VERSION ||
      !Array.isArray(data.receipts) || !data.receipts.length || data.receipts.some((r) => !r?.url) || !data.approval ||
      data.seedTag !== state.seedTag || data.key !== rec.changeKey || data.changeId !== rec.changeId ||
      data.workId !== rec.workId || data.repositoryId !== (state.seedTag + '-F02').toLowerCase()) return null;
  return data;
}

// Deployment sequence numbers sometimes come back null from Teamwork Graph.
// The seeder's exact URL contains both the case-specific pipeline and immutable
// sequence number. Resolve it once to a unique graph ID on the seeded work item.
// Restored or duplicated data must never be paired by display order.
export function matchDemoEvidence(seed, record, perItem) {
  if (!seed || !seed.changeId || !seed.workId || record.key !== seed.key || record.id !== seed.changeId ||
      record.errors?.length || record.workItems.some((w) => !w.visible)) return null;
  const work = record.workItems.find((w) => w.id === seed.workId);
  const item = work && perItem.find((w) => w.key === work.key);
  if (!item?.ok || !item.pullRequests.some((p) => p.repositoryId === seed.repositoryId)) return null;
  const receipts = seed.receipts.map((receipt) => {
    const matches = item.deployments.filter((d) => d.url === receipt.url);
    const dep = matches.length === 1 && matches[0];
    const id = dep && dep.graphId;
    return { ...receipt, deploymentId: id || null };
  });
  return {
    key: seed.key,
    source: 'synthetic',
    history: record.approvalEvents,
    approvals: [seed.approval],
    receipts,
    pushes: seed.pushes,
  };
}

export function releaseVerification(spec, result) {
  const expected = spec.releaseDemo?.expected;
  if (!expected) return null;
  const check = result.releaseIntegrity;
  const actual = {
    status: check?.status ?? 'not_evaluated',
    deployments: (check?.deployments || []).map((d) => d.status),
    pushes: check?.pushes?.length ?? 0,
  };
  return {
    version: RELEASE_SEED_VERSION, expected, actual,
    match: check?.source === 'synthetic' && actual.status === expected.status &&
      actual.pushes === expected.pushes && actual.deployments.length === expected.deployments.length &&
      expected.deployments.every((status, i) => status === actual.deployments[i]),
  };
}
