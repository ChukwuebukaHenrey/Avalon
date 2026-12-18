// Evidence assembler: builds one engine input ("change", engine/CONTROLS.md)
// from the change record, the Teamwork Graph and Jira's devinfo store.
//
// Path for one change:
//   1. change record, approval and linked work items  (changes.js, as the user)
//   2. PRs and deployments of each visible work item  (twg.js, as the user)
//   3. null PR identities filled from devinfo         (devinfo.js as the app + identity.js)
//
// Every read problem goes into `evidence.errors`, so the engine reports the
// change as `insufficient` instead of guessing. This must run from a UI
// resolver (TWG is asUser only); actions and MCP tools read stored results.
import { matchDemoEvidence } from './releaseDemo.js';
import { readChangeRecord } from './changes.js';
import { fetchWorkItemDevEvidence } from './twg.js';
import { getRepository } from './devinfo.js';
import { identitiesFromRepository, applyIdentities, identityIndex, applyIdentityMap, unmappedPeople } from './identity.js';

/** Keeps the first item for each key. */
const uniqueBy = (items, keyOf) => {
  const seen = new Map();
  for (const item of items) if (!seen.has(keyOf(item))) seen.set(keyOf(item), item);
  return [...seen.values()];
};

/**
 * Pure: combines the change fields with the per-work-item graph reads.
 * A PR or deployment linked to two work items is counted once.
 *
 * @param change   output of readChangeRecord
 * @param perItem  [{ key, ok, pullRequests, deployments, errors }] for visible items
 */
export function mergeEvidence(change, perItem) {
  const pullRequests = uniqueBy(perItem.flatMap((w) => w.pullRequests || []), (p) => p.graphId || p.id);
  const deployments = uniqueBy(perItem.flatMap((w) => w.deployments || []), (d) => d.graphId || d.id);
  const errors = [
    ...(change.errors || []),
    ...perItem.flatMap((w) => (w.errors || []).map((e) => ({ workItem: w.key, ...e }))),
  ];
  return {
    key: change.key,
    implementer: change.implementer,
    approval: change.approval,
    emergency: change.emergency,
    workItems: change.workItems,
    pullRequests,
    deployments,
    evidence: {
      errors,
      // `jira` stays null until a Jira-side deployment count source is wired in;
      // the engine only flags a mismatch when both numbers are present.
      deploymentCountCheck: { graph: deployments.length, jira: null },
    },
  };
}

/**
 * Pure: fills null PR identities from devinfo repositories.
 * `repositories` maps repositoryId → devinfo repository body (or null).
 */
export function fillIdentities(pullRequests, repositories) {
  return pullRequests.map((pr) => {
    const repo = repositories.get(pr.repositoryId);
    return applyIdentities(pr, repo ? identitiesFromRepository(repo) : null);
  });
}

/**
 * Reads everything the engine needs for one change record.
 * Returns `{ change, meta }`: `change` is the engine input, `meta` holds
 * timings and the summary/status for display.
 */
export async function assembleChange(cloudId, changeKey, settings, releaseSeed = null) {
  const started = Date.now();
  const record = await readChangeRecord(changeKey, settings);
  if (record.ok === false && !record.workItems) {
    // The change record itself could not be read.
    return {
      change: mergeEvidence({ key: record.key, approval: { status: 'none' }, workItems: [], errors: record.errors }, []),
      meta: { ms: Date.now() - started, readFailed: true },
    };
  }

  const perItem = [];
  for (const w of record.workItems.filter((x) => x.visible)) {
    const ev = await fetchWorkItemDevEvidence(cloudId, w.id);
    perItem.push({ key: w.key, ...ev });
  }
  const merged = mergeEvidence(record, perItem);
  // A missing advisory must not prevent the four independent controls from running.
  const release = matchDemoEvidence(releaseSeed, record, perItem);
  if (release) merged.releaseEvidence = release;

  // The settings identity map resolves code-host people TWG returns without an
  // Atlassian account. Applied before and after the devinfo fill (both only fill nulls).
  const index = identityIndex(settings && settings.identityMap);
  merged.pullRequests = merged.pullRequests.map((p) => applyIdentityMap(p, index));

  // Identities: one devinfo read per repository, only when TWG left them null.
  const needIdentity = merged.pullRequests.filter((p) => p.author == null && p.reviewers.every((r) => r.user == null));
  const repositories = new Map();
  for (const repoId of new Set(needIdentity.map((p) => p.repositoryId).filter(Boolean))) {
    try {
      repositories.set(repoId, await getRepository(repoId));
    } catch (e) {
      merged.evidence.errors.push({ source: 'devinfo', code: 'IDENTITY_READ', message: e.message, repositoryId: repoId });
    }
  }
  merged.pullRequests = fillIdentities(merged.pullRequests, repositories).map((p) => applyIdentityMap(p, index));

  return {
    change: merged,
    meta: {
      ms: Date.now() - started,
      summary: record.summary,
      status: record.status,
      created: record.created,
      approverSource: record.approverSource,
      unmapped: unmappedPeople(merged.pullRequests),
    },
  };
}
