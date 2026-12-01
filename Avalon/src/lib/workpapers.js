// Workpapers tab backend (HANDOFF §6 step 6): sample preview, publish to
// Confluence, published list and integrity check. Runs as the signed-in user
// from UI resolvers. Everything on the page is read from the stored run.
import api, { route } from '@forge/api';
import { call } from './http.js';
import { getRunTable } from './runner.js';
import { sha256 } from './runs.js';
import { sampleFrame, frameHash, drawSample, normalizeSeed, normalizeSize, newSeed } from './sampling.js';
import { buildModel, contentHash, renderStorage, workpaperTitle } from './workpaper.js';
import { listSpaces, createPage, readPage } from './confluence.js';
import { DEFAULT_CONFIG } from '../engine/evaluate.js';
import { visibleKeys } from './access.js';
import * as store from './store.js';

/** Display names for account IDs, read as the user. Unknown IDs are left out. */
export async function displayNames(ids) {
  const names = {};
  const list = [...new Set(ids.filter(Boolean))];
  for (let i = 0; i < list.length; i += 90) {
    // route`` escapes interpolated strings ("&", "=" included), which broke this
    // query and left raw account IDs on workpapers; URLSearchParams is passed as is.
    const params = new URLSearchParams([['maxResults', '100'], ...list.slice(i, i + 90).map((id) => ['accountId', id])]);
    try {
      const r = await call('user names', api.asUser().requestJira(route`/rest/api/3/user/bulk?${params}`));
      for (const u of (r.body && r.body.values) || []) names[u.accountId] = u.displayName;
    } catch {
      // Names are cosmetic; the account ID is printed instead.
    }
  }
  return names;
}

async function siteUrl() {
  try {
    const r = await call('server info', api.asUser().requestJira(route`/rest/api/3/serverInfo`));
    return (r.body && r.body.baseUrl) || '';
  } catch {
    return ''; // site-relative links still work: Jira and Confluence share the site
  }
}

/** A finished run's table, the sampling frame and the drawn sample. */
async function sampleFor(runId, size, seed) {
  const table = await getRunTable(runId);
  if (!table) throw new Error(`Run ${runId} not found.`);
  if (table.run.status !== 'finished') throw new Error('Sample from a finished run. Finish or rerun the test first.');
  const frame = sampleFrame(table.rows);
  if (!frame.length) throw new Error('The run has no tested changes to sample.');
  const n = normalizeSize(size, frame.length);
  const s = normalizeSeed(seed);
  return { table, sample: { seed: s, size: n, frameSize: frame.length, frameHash: frameHash(frame), drawn: drawSample(frame, n, s) } };
}

/**
 * Draws the sample without publishing. `seed` empty → a new random seed.
 * Every draw is logged (`source` page | agent, `drawnBy`), so the workpaper
 * can state how many samples were drawn before it was published.
 */
export async function previewSample(runId, size, seed, { source = 'page', drawnBy = null } = {}) {
  await store.ensureSchema();
  const { table, sample } = await sampleFor(runId, size, seed || newSeed());
  await store.logSampleDraw({ runId, seed: sample.seed, size: sample.size, source, drawnBy, drawnAt: Date.now() });
  const byKey = new Map(table.rows.map((r) => [r.key, r]));
  return {
    ...sample,
    rows: sample.drawn.map((d) => ({ ...byKey.get(d.key), draw: d.draw, rank: d.rank })),
  };
}

export const spaces = async () => ({ spaces: await listSpaces() });

/** Builds the workpaper, publishes it to `spaceId` and records it. */
export async function publishWorkpaper(accountId, { runId, size, seed, spaceId }) {
  if (!spaceId) throw new Error('Choose a Confluence space.');
  await store.ensureSchema();
  const { table, sample } = await sampleFor(runId, size, seed);
  const runRow = await store.getRun(runId);
  const used = runRow && runRow.settings_json ? JSON.parse(runRow.settings_json) : {};
  const config = used.engine || DEFAULT_CONFIG;
  const ids = [
    accountId, table.run.startedBy, ...(config.serviceAccounts || []),
    ...table.rows.flatMap((r) => [r.implementer, r.approver]),
  ];
  // The workpaper lists every change's verdict counts and the sample's people,
  // so only someone who can view the whole population may publish it.
  const orphanKeys = table.deployments && table.deployments.measured ? table.deployments.orphans.map((o) => o.workKey) : [];
  const allKeys = [...table.rows.map((r) => r.key), ...orphanKeys];
  const visible = await visibleKeys(allKeys);
  const hidden = allKeys.filter((k) => !visible.has(k.toUpperCase())).length;
  if (hidden) throw new Error(`You can't view ${hidden} change record(s) in this run in Jira. Ask someone who can view the whole population to publish the workpaper.`);
  const [names, baseUrl, states, spaceList, draws] = await Promise.all([
    displayNames(ids), siteUrl(), store.listExceptionStates(), listSpaces(), store.sampleDraws(runId),
  ]);
  const space = spaceList.find((s) => s.id === String(spaceId));
  if (!space) throw new Error('That Confluence space is not available to you.');

  const generatedAt = Date.now();
  const model = buildModel({
    run: table.run, config, rows: table.rows, states, sample, names, generatedBy: accountId, generatedAt, baseUrl,
    draws: draws.map((d) => ({ seed: d.seed, size: Number(d.sample_size), source: d.source })),
    deployments: table.deployments,
  });
  model.title = workpaperTitle(model);
  const hash = contentHash(model);
  const page = await createPage(space.id, model.title, renderStorage(model, hash));
  // Fingerprint what Confluence stored (it normalises the markup), for the integrity check.
  const stored = await readPage(page.id);
  const record = {
    id: `wp-${generatedAt}`,
    runId,
    title: model.title,
    seed: sample.seed,
    sampleSize: sample.size,
    frameSize: sample.frameSize,
    frameHash: sample.frameHash,
    sample: sample.drawn.map((d) => d.key),
    contentHash: hash,
    spaceId: space.id,
    spaceKey: space.key,
    pageId: page.id,
    pageUrl: page.url,
    pageVersion: stored ? stored.version : page.version,
    bodyHash: stored ? sha256(stored.body) : null,
    publishedBy: accountId,
    publishedAt: generatedAt,
  };
  await store.saveWorkpaper(record);
  await store.logSampleDraw({ runId, seed: sample.seed, size: sample.size, source: 'publish', drawnBy: accountId, drawnAt: generatedAt });
  return { workpaper: publicWorkpaper(record) };
}

function publicWorkpaper(w) {
  const num = (v) => (v == null ? null : Number(v));
  return {
    id: w.id,
    runId: w.runId || w.run_id,
    title: w.title,
    seed: w.seed,
    sampleSize: num(w.sampleSize ?? w.sample_size),
    frameSize: num(w.frameSize ?? w.frame_size),
    frameHash: w.frameHash || w.frame_hash,
    contentHash: w.contentHash || w.content_hash,
    spaceKey: w.spaceKey || w.space_key,
    pageId: w.pageId || w.page_id,
    pageUrl: w.pageUrl || w.page_url,
    pageVersion: num(w.pageVersion ?? w.page_version),
    publishedBy: w.publishedBy || w.published_by,
    publishedAt: num(w.publishedAt ?? w.published_at),
  };
}

export async function listWorkpapers() {
  await store.ensureSchema();
  return { workpapers: (await store.listWorkpapers()).map(publicWorkpaper) };
}

/**
 * Compares the live page with the fingerprint taken at publishing.
 * status: unchanged | modified | missing.
 */
export async function checkWorkpaper(id) {
  await store.ensureSchema();
  const w = await store.getWorkpaper(id);
  if (!w) throw new Error(`Workpaper ${id} not found.`);
  const live = await readPage(w.page_id);
  if (!live || live.status === 'trashed') return { id, status: 'missing', checkedAt: Date.now() };
  const sameVersion = Number(live.version) === Number(w.page_version);
  const sameBody = w.body_hash ? sha256(live.body) === w.body_hash : sameVersion;
  return {
    id,
    status: sameVersion && sameBody ? 'unchanged' : 'modified',
    publishedVersion: Number(w.page_version),
    currentVersion: live.version,
    checkedAt: Date.now(),
  };
}
