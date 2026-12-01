// Forge SQL storage for test runs (HANDOFF §6 step 4).
//
// runs         one row per run: period, who/when, population snapshot hash,
//              settings used, summary.
// run_changes  one row per change in the population snapshot: position,
//              status (pending/done/error), verdicts, input hash and the full
//              engine input and result as JSON.
// Times are epoch milliseconds (BIGINT). Rovo actions and MCP tools read these
// rows; they never call the Teamwork Graph themselves (HANDOFF §5).
import sql, { migrationRunner } from '@forge/sql';

const MIGRATIONS = [
  [
    'v001_create_runs',
    `CREATE TABLE IF NOT EXISTS runs (
      id VARCHAR(64) PRIMARY KEY,
      period_start VARCHAR(10) NOT NULL,
      period_end VARCHAR(10) NOT NULL,
      status VARCHAR(16) NOT NULL,
      started_by VARCHAR(128),
      started_at BIGINT NOT NULL,
      finished_at BIGINT,
      population INT NOT NULL DEFAULT 0,
      snapshot_hash VARCHAR(64),
      jql TEXT,
      settings_json TEXT,
      summary_json TEXT,
      error TEXT
    )`,
  ],
  [
    'v002_create_run_changes',
    `CREATE TABLE IF NOT EXISTS run_changes (
      run_id VARCHAR(64) NOT NULL,
      change_key VARCHAR(64) NOT NULL,
      change_id VARCHAR(32),
      position INT NOT NULL,
      status VARCHAR(16) NOT NULL,
      overall VARCHAR(16),
      c1 VARCHAR(16),
      c2 VARCHAR(16),
      c3 VARCHAR(16),
      c4 VARCHAR(16),
      in_population TINYINT,
      input_hash VARCHAR(64),
      input_json MEDIUMTEXT,
      result_json MEDIUMTEXT,
      error TEXT,
      ms INT,
      evaluated_at BIGINT,
      PRIMARY KEY (run_id, change_key)
    )`,
  ],
  // Change title and display metadata (summary, Jira status, approver source),
  // kept out of input_json so the input hash covers only engine evidence.
  ['v003_run_changes_title', `ALTER TABLE run_changes ADD COLUMN title VARCHAR(255)`],
  ['v004_run_changes_meta', `ALTER TABLE run_changes ADD COLUMN meta_json TEXT`],
  // Exception follow-up state per change and control (exceptions.js). Not tied
  // to a run, so it carries over while the exception persists.
  [
    'v005_create_exception_states',
    `CREATE TABLE IF NOT EXISTS exception_states (
      change_key VARCHAR(64) NOT NULL,
      control VARCHAR(4) NOT NULL,
      status VARCHAR(16) NOT NULL,
      note TEXT,
      followup_key VARCHAR(64),
      updated_by VARCHAR(128),
      updated_at BIGINT NOT NULL,
      PRIMARY KEY (change_key, control)
    )`,
  ],
  // Published Confluence workpapers (workpapers.js): the sample that was drawn,
  // the content hash printed on the page, and the page version and body hash
  // read back right after publishing, for the integrity check.
  [
    'v006_create_workpapers',
    `CREATE TABLE IF NOT EXISTS workpapers (
      id VARCHAR(64) PRIMARY KEY,
      run_id VARCHAR(64) NOT NULL,
      title VARCHAR(255) NOT NULL,
      seed VARCHAR(64) NOT NULL,
      sample_size INT NOT NULL,
      frame_size INT NOT NULL,
      frame_hash VARCHAR(64) NOT NULL,
      sample_json TEXT NOT NULL,
      content_hash VARCHAR(64) NOT NULL,
      space_id VARCHAR(64),
      space_key VARCHAR(255),
      page_id VARCHAR(64),
      page_url TEXT,
      page_version INT,
      body_hash VARCHAR(64),
      published_by VARCHAR(128),
      published_at BIGINT NOT NULL
    )`,
  ],
  // Every sample drawn (page preview, publish, MCP/Rovo sample_population), so
  // a workpaper can state how many seeds were tried before publishing
  // (audit 30 Nov, finding 6: seed shopping).
  [
    'v007_create_sample_draws',
    `CREATE TABLE IF NOT EXISTS sample_draws (
      run_id VARCHAR(64) NOT NULL,
      seed VARCHAR(64) NOT NULL,
      sample_size INT NOT NULL,
      source VARCHAR(16) NOT NULL,
      drawn_by VARCHAR(128),
      drawn_at BIGINT NOT NULL
    )`,
  ],
  // Deployment-side C4 (orphans.js): one row per deployed work item in the
  // deployment scope, snapshotted at run start and evaluated page-driven.
  [
    'v008_create_run_deployments',
    `CREATE TABLE IF NOT EXISTS run_deployments (
      run_id VARCHAR(64) NOT NULL,
      work_key VARCHAR(64) NOT NULL,
      work_id VARCHAR(32),
      position INT NOT NULL,
      status VARCHAR(16) NOT NULL,
      summary VARCHAR(255),
      links_json TEXT,
      traced_json TEXT,
      deployments_json MEDIUMTEXT,
      error TEXT,
      evaluated_at BIGINT,
      PRIMARY KEY (run_id, work_key)
    )`,
  ],
  // { jql, error } of the run's deployment candidate search; null = not measured.
  ['v009_runs_deploy_json', `ALTER TABLE runs ADD COLUMN deploy_json TEXT`],
];

let schemaReady = false;

/** Applies pending migrations once per function instance. */
export async function ensureSchema() {
  if (schemaReady) return;
  let runner = migrationRunner;
  for (const [name, statement] of MIGRATIONS) {
    if (!runner.getEnqueued().some((m) => m.name === name)) runner = runner.enqueue(name, statement);
  }
  try {
    await runner.run();
  } catch (e) {
    // Two cold invocations on a fresh database can race on the same migration
    // (HANDOFF 8i). The other one applied it, so running again skips it.
    // Forge wraps the cause as "Failed to execute migration with name …".
    if (!/duplicate column|already exists|duplicate entry|failed to execute migration/i.test(String(e && e.message))) throw e;
    await new Promise((r) => setTimeout(r, 1000));
    await runner.run();
  }
  schemaReady = true;
}

const exec = (query, ...params) => sql.prepare(query).bindParams(...params).execute();

export async function createRun({ id, period, startedBy, startedAt, jql, settings, keys, snapshotHash }) {
  await exec(
    `INSERT INTO runs (id, period_start, period_end, status, started_by, started_at, population, snapshot_hash, jql, settings_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id, period.start, period.end, 'running', startedBy, startedAt, keys.length, snapshotHash, jql, JSON.stringify(settings),
  );
  // Population snapshot: one pending row per change, in key order.
  const CHUNK = 50;
  for (let i = 0; i < keys.length; i += CHUNK) {
    const part = keys.slice(i, i + CHUNK);
    const values = part.map(() => '(?, ?, ?, ?, ?)').join(', ');
    const params = part.flatMap((k, n) => [id, k.key, k.id, i + n, 'pending']);
    await exec(`INSERT INTO run_changes (run_id, change_key, change_id, position, status) VALUES ${values}`, ...params);
  }
}

export async function nextPending(runId, limit) {
  const { rows } = await exec(
    `SELECT change_key, change_id, position FROM run_changes WHERE run_id = ? AND status = 'pending' ORDER BY position LIMIT ${Number(limit) | 0}`,
    runId,
  );
  return rows;
}

export async function saveResult(runId, changeKey, row, evaluatedAt, meta = {}) {
  await exec(
    `UPDATE run_changes SET status = ?, overall = ?, c1 = ?, c2 = ?, c3 = ?, c4 = ?, in_population = ?,
       input_hash = ?, input_json = ?, result_json = ?, ms = ?, evaluated_at = ?, error = NULL,
       title = ?, meta_json = ?
     WHERE run_id = ? AND change_key = ?`,
    row.status, row.overall, row.c1, row.c2, row.c3, row.c4, row.inPopulation,
    row.inputHash, row.inputJson, row.resultJson, row.ms, evaluatedAt,
    meta.summary ? String(meta.summary).slice(0, 255) : null, JSON.stringify(meta),
    runId, changeKey,
  );
}

/** Every change in a run with its stored JSON, for the page's table (see runs.tableRow). */
export async function runRowsFull(runId) {
  const { rows } = await exec(
    `SELECT change_key, position, status, overall, c1, c2, c3, c4, in_population, input_hash, error, ms,
       title, input_json, result_json
     FROM run_changes WHERE run_id = ? ORDER BY position`,
    runId,
  );
  return rows;
}

/** Change key + stored assembleChange meta for every evaluated change in a run (settings unmapped queue). */
export async function runMetas(runId) {
  const { rows } = await exec(
    `SELECT change_key, meta_json FROM run_changes WHERE run_id = ? AND meta_json IS NOT NULL ORDER BY position`,
    runId,
  );
  return rows;
}

/** The newest evaluated result for one change across all runs (issue panel, test_change). */
export async function latestChangeResult(changeKey) {
  const { rows } = await exec(
    `SELECT rc.*, r.started_at AS run_started_at, r.period_start, r.period_end
     FROM run_changes rc JOIN runs r ON r.id = rc.run_id
     WHERE rc.change_key = ? AND rc.status = 'done'
     ORDER BY r.started_at DESC LIMIT 1`,
    changeKey,
  );
  return rows[0] || null;
}

export async function saveError(runId, changeKey, message, evaluatedAt) {
  await exec(
    `UPDATE run_changes SET status = 'error', error = ?, evaluated_at = ? WHERE run_id = ? AND change_key = ?`,
    String(message).slice(0, 2000), evaluatedAt, runId, changeKey,
  );
}

/** Status columns for every change in a run (no JSON), for summaries and tables. */
export async function runRows(runId) {
  const { rows } = await exec(
    `SELECT change_key, position, status, overall, c1, c2, c3, c4, in_population, input_hash, error, ms
     FROM run_changes WHERE run_id = ? ORDER BY position`,
    runId,
  );
  return rows;
}

/** One change's stored input and result (for change detail, actions and MCP). */
export async function runChange(runId, changeKey) {
  const { rows } = await exec(`SELECT * FROM run_changes WHERE run_id = ? AND change_key = ?`, runId, changeKey);
  return rows[0] || null;
}

export async function finishRun(runId, status, summary, finishedAt, error = null) {
  await exec(
    `UPDATE runs SET status = ?, summary_json = ?, finished_at = ?, error = ? WHERE id = ?`,
    status, JSON.stringify(summary), finishedAt, error, runId,
  );
}

export async function getRun(runId) {
  const { rows } = await exec(`SELECT * FROM runs WHERE id = ?`, runId);
  return rows[0] || null;
}

export async function listRuns(limit = 20) {
  const { rows } = await exec(
    `SELECT id, period_start, period_end, status, started_by, started_at, finished_at, population, snapshot_hash, summary_json
     FROM runs ORDER BY started_at DESC LIMIT ${Number(limit) | 0}`,
  );
  return rows;
}

/** Every stored exception state (small: one row per exception ever handled). */
export async function listExceptionStates() {
  const { rows } = await exec(`SELECT * FROM exception_states`);
  return rows;
}

export async function getExceptionState(changeKey, control) {
  const { rows } = await exec(`SELECT * FROM exception_states WHERE change_key = ? AND control = ?`, changeKey, control);
  return rows[0] || null;
}

/** Sets status and note by hand; keeps any follow-up key already recorded. */
export async function setExceptionStatus({ changeKey, control, status, note }, updatedBy, updatedAt) {
  await exec(
    `INSERT INTO exception_states (change_key, control, status, note, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE status = VALUES(status), note = VALUES(note), updated_by = VALUES(updated_by), updated_at = VALUES(updated_at)`,
    changeKey, control, status, note, updatedBy, updatedAt,
  );
}

/** Records the Jira follow-up item created for an exception. */
export async function setFollowUp(changeKey, control, followUpKey, updatedBy, updatedAt) {
  await exec(
    `INSERT INTO exception_states (change_key, control, status, followup_key, updated_by, updated_at) VALUES (?, ?, 'follow_up', ?, ?, ?)
     ON DUPLICATE KEY UPDATE status = 'follow_up', followup_key = VALUES(followup_key), updated_by = VALUES(updated_by), updated_at = VALUES(updated_at)`,
    changeKey, control, followUpKey, updatedBy, updatedAt,
  );
}

export async function saveWorkpaper(w) {
  await exec(
    `INSERT INTO workpapers (id, run_id, title, seed, sample_size, frame_size, frame_hash, sample_json, content_hash,
       space_id, space_key, page_id, page_url, page_version, body_hash, published_by, published_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    w.id, w.runId, w.title, w.seed, w.sampleSize, w.frameSize, w.frameHash, JSON.stringify(w.sample), w.contentHash,
    w.spaceId, w.spaceKey, w.pageId, w.pageUrl, w.pageVersion, w.bodyHash, w.publishedBy, w.publishedAt,
  );
}

export async function listWorkpapers(limit = 50) {
  const { rows } = await exec(
    `SELECT id, run_id, title, seed, sample_size, frame_size, frame_hash, content_hash, space_key, page_id, page_url,
       page_version, published_by, published_at
     FROM workpapers ORDER BY published_at DESC LIMIT ${Number(limit) | 0}`,
  );
  return rows;
}

export async function getWorkpaper(id) {
  const { rows } = await exec(`SELECT * FROM workpapers WHERE id = ?`, id);
  return rows[0] || null;
}

/** Records one drawn sample (seed shopping log). */
export async function logSampleDraw({ runId, seed, size, source, drawnBy, drawnAt }) {
  await exec(
    `INSERT INTO sample_draws (run_id, seed, sample_size, source, drawn_by, drawn_at) VALUES (?, ?, ?, ?, ?, ?)`,
    runId, String(seed).slice(0, 64), size, source, drawnBy || null, drawnAt,
  );
}

/** Every sample drawn from a run, oldest first. */
export async function sampleDraws(runId) {
  const { rows } = await exec(
    `SELECT seed, sample_size, source, drawn_by, drawn_at FROM sample_draws WHERE run_id = ? ORDER BY drawn_at`,
    runId,
  );
  return rows;
}

/** Stores the deployment candidate snapshot of a run (orphans.findCandidates). */
export async function createDeploymentCandidates(runId, candidates, deployInfo) {
  await exec(`UPDATE runs SET deploy_json = ? WHERE id = ?`, JSON.stringify(deployInfo), runId);
  const CHUNK = 50;
  for (let i = 0; i < candidates.length; i += CHUNK) {
    const part = candidates.slice(i, i + CHUNK);
    const values = part.map(() => '(?, ?, ?, ?, ?, ?, ?)').join(', ');
    const params = part.flatMap((c, n) => [runId, c.key, c.id, i + n, 'pending', c.summary ? String(c.summary).slice(0, 255) : null, JSON.stringify(c.links || [])]);
    await exec(`INSERT INTO run_deployments (run_id, work_key, work_id, position, status, summary, links_json) VALUES ${values}`, ...params);
  }
}

export async function nextPendingDeployments(runId, limit) {
  const { rows } = await exec(
    `SELECT work_key, work_id, links_json FROM run_deployments WHERE run_id = ? AND status = 'pending' ORDER BY position LIMIT ${Number(limit) | 0}`,
    runId,
  );
  return rows;
}

/** status: traced | done | error. */
export async function saveDeploymentCandidate(runId, workKey, { status, traced = null, deployments = null, error = null }, evaluatedAt) {
  await exec(
    `UPDATE run_deployments SET status = ?, traced_json = ?, deployments_json = ?, error = ?, evaluated_at = ? WHERE run_id = ? AND work_key = ?`,
    status, traced ? JSON.stringify(traced) : null, deployments ? JSON.stringify(deployments) : null, error ? String(error).slice(0, 2000) : null, evaluatedAt,
    runId, workKey,
  );
}

/** Every deployment candidate of a run, parsed. */
export async function runDeployments(runId) {
  const { rows } = await exec(
    `SELECT work_key, status, summary, traced_json, deployments_json, error FROM run_deployments WHERE run_id = ? ORDER BY position`,
    runId,
  );
  const parse = (t) => (t ? JSON.parse(t) : null);
  return rows.map((r) => ({ workKey: r.work_key, status: r.status, summary: r.summary, traced: parse(r.traced_json), deployments: parse(r.deployments_json), error: r.error }));
}
