# Handoff: Avalon (Codegeist 2026), after the TWG spike and the engine

Written 18 Nov 2026, updated 20 Nov 2026 (TWG-in-action resolved; step 2 done; engine v0.2; step 3 started). Last commit f6f6f66; everything after is uncommitted. Assume no conversation history. Read this file, then `assests/Codegeist 2026 — Idea Research & Recommendation.md` (the research brief; section I overrides earlier sections). Also follow the working rules in `read as soon as you finish opus.txt`: use the cheapest capable model, keep output concise, and write a new handoff at about 150k tokens of context.

## 1. Goal and constraints (unchanged)

Build, prove and submit **Avalon**. It is a Forge app that tests every production change in a period against four controls and publishes an auditor-ready Confluence workpaper.

- **C1:** approved before the first production deploy.
- **C2:** every merged PR approved by a non-author.
- **C3:** segregation of duties.
- **C4:** every production deployment traced to a change record.

The MVP is one period, a reproducible sample (seed + population snapshot), a Confluence workpaper, a Rovo agent, and three MCP tools: `test_change(changeKey)`, `sample_population(period, n, seed)` and `get_exceptions(period)`.

Done also means:

- deployed to production with sharing on, and installed from the link onto a second fresh site;
- the 40 fixtures agree with their hand labels;
- proofs P1–P8 published in the README;
- the UI per brief section I3/I4;
- a demo video under 5 min on YouTube;
- the Devpost submission, in the Specialized Industries (financial services) category.

**Submit by 21 Dec 2026 21:00 WAT** (hard deadline 22 Dec 12:00 PT).

Constraints:

- no Forge LLM and no external egress; synthetic data only;
- don't show or name Vanta or other third-party logos in the video (say "a repository-level check");
- don't use `rovo:skill` or `graph:connector` (EAP, dev-only).

## 2. Environment

| Item | Value |
| --- | --- |
| Machine | Windows 11, Git Bash + PowerShell, Node 22.23.5, Forge CLI 15.1.0, logged in as Ebuka |
| Repo | `~/Avalon` (= `C:\Users\ADMIN\Avalon`), branch `main`, 1 commit ("Initial commit"). **Nothing from this session is committed.** |
| Secrets | `.env` (`ATLASSIAN_API_TOKEN`, gitignored; renamed from `.env.txt`). `.env.example` is committed-safe. Basic auth = Ebuka's account email + token, for Jira REST reads only. TWG rejects API-token auth. |
| Demo site | `one-atlas-cznl.atlassian.net`, cloudId `530de97c-0a4f-47c3-8a27-9a5c9f089876`, active, expires 2027-02-16. Has Jira, JSM and Confluence; 25 projects; `PLAT` is a software project; ITO and others are service desks; 13 active human users. |
| Developer Space | "Ebukalabs", `8063579b-29b4-46b9-ba8b-9e51b1ed2f6b` (no billing details asked) |
| Spike app | `spike/` = **avalon-spike**, `ari:cloud:ecosystem::app/d5a062e1-e206-46e7-af7a-955d63434bc5`. Deployed to development and production; installed (development) in Jira on the demo site. |
| Real app scaffold | `Avalon/` (created by Ebuka with `forge create`, Jira issue-panel UI Kit template), `ari:cloud:ecosystem::app/5fd1f336-e698-4ba0-a37f-37e30398389b`, runtime `nodejs24.x` arm64, pre-release `@forge/bridge 7.3.0-next.12` / `@forge/react 12.5.0-next.2`. Its `AGENTS.md` holds Forge coding guidance (vanilla JS, verbose comments). Not yet modified. |
| CLI quirks | Forge CLI and npm are slow and sometimes hang here. Use `< /dev/null`, `--non-interactive`, `--confirm-scopes` and long timeouts. `npm install` took 18 min. `forge lint` needs a registered app ID. |

## 3. Decisions made, with reasons

1. **Spike outcome → proceed with Avalon; Teamwork Graph (TWG) stays the primary bonus.**
   - App-submitted PRs (with reviewer `approvalStatus`) and production deployments (environment type, state, timestamps) come back through the curated queries `jiraWorkItemLinkedExternalPullRequests` / `jiraWorkItemLinkedExternalDeployments` in **12–24 s**, with no errors.
   - Jira's public REST API cannot list a work item's deployments, so TWG carries the join (it passes the omission test).
2. **Identity gap.** TWG returns `author: null` and `reviewers[].user: null` for every identity form tried (accountId; name + email; real accountId + email), including on a re-query 650 s later.
   - Jira's devinfo store keeps **only** the accountId (it drops name and email, and discards emails that don't match an account).
   - So PR people come from `GET /rest/devinfo/0.10/repository/{repoId}` (as the app). That works only for dev info Avalon itself submitted.
   - On real third-party data, C2/C3 need the identity-mapping table (brief I1 #3), or they report `insufficient`.
   - Open check: re-query PLAT-33510 at about +4 h and +24 h for late identities.
3. **`rovo:agent`, `action` and `rovo:mcp` deploy to production without warnings.** The sharing-link install is not yet tested.
4. **Control rules v0.1** (`engine/CONTROLS.md`). Ebuka has not confirmed these interpretations:
   - **C3** also fails when the change approver is the *sole* independent PR approver (the P1/CHG-118 case). The handoff's C3 wording alone wouldn't catch the brief's headline case.
   - **C2:** an unresolved NEEDSWORK fails by default (`changesRequestedBlocks`).
   - **C1:** failed production attempts count (`countFailedDeployments`); the emergency window is inclusive, 72 h.
   - No linked PRs → `insufficient`; no approval → C1 `fail`, C3 `insufficient`.
5. **TWG call facts** (needed for the real app):
   - `api.asUser().requestTeamworkGraph(query, variables, operationName)`. It is asUser only, so runs must be page-driven (no async or scheduled triggers).
   - Operation names must be `avalon_<op≥4 chars>`.
   - Nodes are unions: `... on ExternalPullRequest`, `... on ExternalDeployment`. `User` = `AtlassianUser{id accountId name email}` | `ThirdPartyUser{id name email externalId}`.
   - Work item ARI = `ari:cloud:jira:<cloudId>:issue/<issueId>`. Page size is at most 25.
   - Introspection works.
   - Scopes: `read:graph:issue:jira`, `read:graph:pull-request:external`, `read:graph:deployment:external`, `read:graph:user:atlassian`, plus `read/write:dev-info:jira` and `read/write:deployment-info:jira`. All pass lint.
   - Seeding: `POST /rest/devinfo/0.10/bulk` and `POST /rest/deployments/0.1/bulk` as the app (202). Working payloads are in `spike/src/seed.js`.

## 4. Completed work (all uncommitted)

| Path | What | Verified |
| --- | --- | --- |
| `.gitignore`, `.env.example` | Ignore `.env`, node_modules, `spike/logs/*.raw.json` | `git check-ignore .env` OK |
| `spike/` | TWG round-trip spike: `manifest.yml`; `src/seed.js` (seeder + Jira read-back); `src/twg.js` (retrying TWG client, introspection-driven selection, paging); `src/index.js` (resolvers seed/query/raw, Rovo action `get-change-evidence`; logs `AVALON_SPIKE` lines, chunked at 7 KB); `src/frontend/index.jsx` (UI Kit global page); `README.md` (run instructions) | lint clean; deployed dev + prod; seeded PLAT-33510 (run 1) and PLAT-33511 (run 2, 3 identity-variant PRs); queries logged |
| `spike/logs/SPIKE-RESULTS.md` | Full results write-up and the decision checklist | Filled for sections 1–2 and production deploy; sections 3–4 (agent, link install) still blank |
| `spike/logs/dev-run-*.txt`, `*.raw.json` | Raw `forge logs` and query JSON (raw.json is gitignored) | — |
| `engine/CONTROLS.md` | Control spec v0.1: verdicts pass / fail / insufficient / not_applicable; rules C1.1–C4 | — |
| `engine/fixtures/cases.mjs` | 40 hand-labelled fixtures (F01–F38 changes, F39–F40 deployments), each with a `why`. Tags mark P1 (F32), P4a (F32) and P4b (F03). | Labels written before the engine |
| `engine/src/evaluate.js` | Pure `evaluateChange`, `evaluateDeployment`, `classifyPullRequest`, `repositoryLevelCheck` (mock, for P4), `DEFAULT_CONFIG` | — |
| `engine/scripts/run-fixtures.mjs`, `engine/test/fixtures.test.mjs` | Runner writing `engine/results/fixtures-results.{md,json}`; node:test suite | **40/40 agree; `npm test` 45/45 pass.** Mutation check: 8 rule mutations each caught by exactly one fixture. |
| `~/.claude/projects/C--Users-ADMIN-Avalon/memory/` | `avalon-project-state.md`, `avalon-control-rules.md` + MEMORY.md index | — |

Commands:

```sh
cd ~/Avalon/engine && npm test && node scripts/run-fixtures.mjs
cd ~/Avalon/spike && forge deploy -e development --non-interactive < /dev/null
forge logs -e development -n 300 -s 1h < /dev/null > logs/dev-run-N.txt
```

## 5. Status at end of session (18 Nov 2026, 19:00 UTC)

### Confirmed (tested)

| # | Fact | Evidence |
| --- | --- | --- |
| 1 | App-submitted PRs (with reviewer `approvalStatus`) and production deployments come back through TWG curated queries, as the user, from a **UI resolver**, in 7–24 s. | `spike/logs/SPIKE-RESULTS.md` §2; PLAT-33510/33511 |
| 2 | TWG returns PR `author` and `reviewers[].user` as **null**. Jira's devinfo store keeps only the accountId; identity comes from `GET /rest/devinfo/0.10/repository/{id}` (as the app). | SPIKE-RESULTS run 2 |
| 3 | Production deploy with `rovo:agent`, `action` and `rovo:mcp` works, and the **sharing-link install on a second site** (fresh free Jira site, second account) works end to end (SCRUM-5: 3 PRs, 6 reviewer statuses, 1 deployment). | SPIKE-RESULTS §4 |
| 4 | Fresh sites have one user and unpredictable project keys. The seeder pads with synthetic `avalon-demo-*` people and falls back to the first project. | `spike/src/seed.js` |
| 5 | The Rovo agent calls the app's GET action, and `asUser().requestJira` works inside it. | Logs 16:36–18:54 UTC |
| 6 | **(Superseded by #9)** TWG from inside a Rovo action failed on 18–19 Nov: "User is not permitted to query this organization" (`/graphStore/cypherQueryV2` null). Same user, ARI and query work from the UI resolver. Ruled out: a wrong ARI or cloudId (logged and correct) and a missing `read:chat:rovo` (added in dev v3; no change). | SPIKE-RESULTS §3 |
| 7 | Control rules v0.1 confirmed by Ebuka: strict C3 (sole independent reviewer = approver fails), `changesRequestedBlocks: true`, `countFailedDeployments: true`. Real app on Node 22 + stable `@forge/*`. | `engine/CONTROLS.md` |
| 8 | Engine: 40/40 fixtures agree, `npm test` 45/45, 8/8 mutations caught. **v0.2 (20 Nov): 43/43 fixtures, engine `npm test` 48/48.** | `engine/results/fixtures-results.md` |
| 9 | **TWG inside a Rovo action works after a redeploy** (20 Nov: action 5/5, page 5/5; #6 below was environmental). Design still: actions/MCP read stored results. | SPIKE-RESULTS §3 Test 4 |

### Decision taken because of #6 (safe for the near future)

- The **page drives all TWG reads** (as already planned in brief I1 #1). Results are stored in Forge SQL.
- **Rovo actions and MCP tools read stored results only**; they never call TWG.
  - `test_change(changeKey)` returns the change's latest stored verdict and evidence, with its run ID and age.
  - `sample_population` and `get_exceptions` read stored runs.
- This also guarantees the agent can't compute or override verdicts.
- Cost: an MCP client can't trigger a fresh live retest; the "Retest" button in the UI does that. State this in the README.
- If staff confirm a fix, an action can call TWG later without redesign.
- The `read:chat:rovo` scope added to the spike didn't help. Don't carry it into the real app unless staff say it's needed.

### Left to confirm

1. **Staff answer** on TWG inside actions: **answered 20 Nov** (topic 104086, AdamMoore). It worked from their `action`; they hit the error once and couldn't reproduce it. Advice: redeploy, new chat session, retry; if it persists, log a support ticket. Spike redeployed to development on 20 Nov (v3.1.0). Retest after the redeploy (20 Nov): **Rovo action 5/5 and spike page 5/5 succeeded** (SPIKE-RESULTS §3 Test 4). No support ticket needed. Design unchanged (actions/MCP read stored results); a live retest from MCP is now a feasible optional extra, not MVP. Keep the TWG retry (step 2) because staff saw the error once. PLAT-33511 now has 2 production deployments (Seed pressed by mistake).
2. **Late identities:** re-query PLAT-33510 on the spike page about 24 h after 12:49 UTC on 18 Nov. Do identities ever appear? (Overdue; combine with check 5.)
5. **Resolved 20 Nov:** page path 5/5 after the redeploy (see item 1). Original note: **Is the page path also intermittent on this demo site?** (added 19 Nov) The Rovo action failed again on 19 Nov at 04:35:51 and 04:35:59 UTC (PLAT-33511, correct ARI, `read:chat:rovo` present), so it is now 0 of about 7 calls (SPIKE-RESULTS §3 "Test 3"). A public report ([community thread 103690](https://community.developer.atlassian.com/t/teamwork-graph-curated-fields-intermittently-return-user-is-not-permitted-to-query-this-organization/103690), 4 Nov, no staff reply) shows the same error **intermittently (~70%) from an issue-panel resolver on a demo site**, and 0% on a developer site. Atlassian has published no fix (changelog checked 19 Nov). Ebuka was asked to query PLAT-33511 about 5 times on the spike page and paste the results, or to read `forge logs` in `spike/`. If all succeed, the failure is action-specific and the design is unchanged. If some fail, the page path is flaky too: the retry below matters more, and the README must state it.
3. **External MCP:** the admin toggle "Expose tools via external MCP endpoint" and an external client call (proof P5). Not tried yet.
4. Whether Rovo exists on free (non-demo) Jira sites. Not needed; judges use demo sites with Rovo.

### Uncommitted

Since commit `ddac54d`: spike seeder/action fixes, the `read:chat:rovo` scope, `SPIKE-RESULTS.md` updates, `STAFF-QUESTION.md`, this file, `CLAUDE.md`. Ask Ebuka before committing; never commit `.env`. Git identity is repo-local (GitHub no-reply) and nothing has been pushed.

Failed or abandoned approaches:

- `forge register` without a Developer Space hangs.
- `forge lint` with a fake UUID fails.
- Email-only dev-info identities are discarded by Jira.
- TWG inside a Rovo action fails (#6).
- `forge deploy` sometimes hits ETIMEDOUT; retry.
- Scope changes need `forge deploy --approve MAJOR_VERSION_RULE`, then `forge install --upgrade --confirm-scopes`.

## 6. Remaining work, in order

1. ~~Prepare `Avalon/`~~ **Done 19 Nov** (uncommitted). `forge lint` clean; deployed dev **v3.0.0**; installed (development) in Jira on the demo site, page: https://one-atlas-cznl.atlassian.net/jira/apps/5fd1f336-e698-4ba0-a37f-37e30398389b/1e6f5f5f-8b70-451a-817c-e986cc683aed Ebuka confirmed on 19 Nov that it shows "Control engine loaded".
   - `manifest.yml`: `nodejs22.x`; global page + issue panel (UI Kit placeholders); devinfo/deployment providers; spike scopes minus `read:chat:rovo`, plus `delete:dev-info:jira` and `delete:deployment-info:jira` (lint requires them for Reset). No Rovo/SQL modules yet (steps 4, 7).
   - `package.json`: stable `@forge/api 8.5.0`, `bridge 7.3.0`, `react 12.5.0`, `resolver 2.0.2`. `npm test` = `node --test "test/**/*.test.mjs"` (6/6 pass).
   - Engine: `src/engine/evaluate.js` is a **generated copy** (Forge bundles only the app folder). After any engine change run `npm run sync-engine`; `test/engine-sync.test.mjs` fails on drift.
   - `src/lib/twg.js`: fixed selections (from the spike's introspection), `fetchLinked` paging, `fetchWorkItemDevEvidence(cloudId, issueId)` → engine-shaped PRs/deployments + `errors`.
   - `src/lib/identity.js` (pure, tested): fills null TWG identities from the devinfo repository read-back. Reviewers can't be joined one by one, so the devinfo list replaces the TWG list only when the approval-status multisets match.
   - `src/lib/devinfo.js` (submit, `getRepository`, delete by `avalonSeed` property for Reset); `src/lib/seed.js` (`resolveProject` and `pickPeople` fresh-site fixes, `createWorkItem`, PR/deployment record builders, `SEED_LABEL = 'avalon-demo'`); `src/lib/http.js`.
2. Data access layer. **Mostly done 20 Nov** (uncommitted; app `npm test` 22/22, `forge lint` clean, not deployed):
   - `src/lib/twg.js`: `withRetry` / `isTransient` (pure, tested in `test/twg-retry.test.mjs`). Retries rate limits, 502/503/504, thrown errors and "not permitted to query this organization" / `cypherQueryV2`: up to 6 attempts, backoff 0.25 → 4 s, stops inside a 12 s budget. Persistent failure → `ok:false` + errors.
   - `src/lib/changes.js` (pure parts tested in `test/changes.test.mjs`): `DEFAULT_CHANGE_SETTINGS` (`changeJql` default `labels = avalon-demo-change`, `periodField` `created`, `approvedByFieldId` null → must be set, `declinedStatuses`, `emergencyLabel`), `buildPopulationJql` (end-exclusive period), `searchChangeRecords` (POST `/rest/api/3/search/jql`, token paging), `readChangeRecord` (asUser issue + changelog; approval source (b): `approvedAt` = latest changelog entry where the "Approved by" field changed to the current approver, else null → C1 insufficient; **so the seeder must set the field by an edit after create, not on create**), visibility = links read asUser vs asApp (hidden items become `hidden-N` placeholders), `findFieldId(name)`.
   - `src/lib/evidence.js` (pure parts tested in `test/evidence.test.mjs`): `assembleChange(cloudId, changeKey, settings)` → engine input; PRs/deployments de-duplicated across work items; identities filled from devinfo per repository; all read problems in `evidence.errors`.
   - `devinfo.js`, `seed.js`: imports now use `./http.js` (needed for Node tests).
   - **Not done:** Jira-side deployment count for `deploymentCountCheck.jira` (stays null; no public REST source found yet); a live run against the demo site (needs a resolver + the "Approved by" field, i.e. step 3).
   - **Rule question answered (20 Nov):** Ebuka approved the population guard. Engine **v0.2** in `engine/CONTROLS.md` (Verdicts section): no production deployment + incomplete evidence (errors, hidden item, count mismatch) → `insufficient` on all controls, `inPopulation: true`. Fixtures F41–F43 added (suite now 43; `engine/test/fixtures.test.mjs` asserts 43). `engine/src/evaluate.js` `evaluateChange` changed; synced into the app.
3. Demo seeder. **Started 20 Nov.** Done so far (app `npm test` 27/27; `forge lint` clean):
   - `scripts/sync-engine.mjs` now copies **two** files: engine → `src/engine/evaluate.js` and `engine/fixtures/cases.mjs` → `src/engine/cases.js`. `test/engine-sync.test.mjs` checks both.
   - `src/lib/scenario.js` (pure, `test/scenario.test.mjs`): `buildScenario()` turns fixtures into seed specs. **34 seedable, 9 engine-only** (F15, F21 config overrides; F34 unmapped approver; F36, F42 hidden project; F37, F43 count mismatch; F38, F41 injected errors). Roles alice/bob/carol/dave/erin/bot map to site users via `pickPeople(ROLES, me)`; `bot` must be saved as the service account in settings. Approval modes: `after-create` (set "Approved by" by an edit after create → changelog time), `on-create` (F08: set on create → no changelog → approvedAt null; if the create screen rejects the field, skip F08), `none`, `declined` (F06: transition to a status named in `declinedStatuses` if the workflow has one, else skip). Times: `placeTime(offsetMs, realApprovalMs)` keeps ≤0 offsets exactly, compresses >0 offsets 1 h → 1 s, base = approval time rounded up to the second; `readyAt()` = when deployments can be submitted (all in the past). The test proves all 34 keep their hand-labelled verdicts after this mapping. A null reviewer/author role = seed the PR person with **name only, no accountId** (devinfo then has no accountId → identity null).
   - `@forge/kvs` 2.1.2 and `@forge/sql` 4.0.10 installed (package.json updated).
   - **Next (seeder IO, `src/lib/demo.js` + resolvers):**
     1. `ensureApprovedByField()`: `findFieldId('Approved by')`, else `POST /rest/api/3/field` (userpicker, searcher userpickergroupsearcher). Needs scope **`manage:jira-configuration`** → scope change: `forge deploy --approve MAJOR_VERSION_RULE`, then `forge install --upgrade --confirm-scopes`. Save field id in KVS settings (`@forge/kvs`) with `changeJql: labels = avalon-demo-change`, `serviceAccounts: [bot]`.
     2. Set the field with `PUT /rest/api/3/issue/{id}?overrideScreenSecurity=true` (as the user; needs Jira admin) so the field need not be on a screen. Untested: verify on the demo site first.
     3. Page-driven phases (25 s resolver limit; ~4–5 cases per call): **phase A** per change: create change record (labels `avalon-demo`, `avalon-demo-change`, `emergency` if set; assignee = implementer role), create its work item, link them ("Relates"), set approval per mode; store keys + real anchor (read changelog for approvedAt, or created) in KVS. F39/F40: work item only, no change link. **phase B** (when `now ≥ readyAt` for all): submit PRs (`pullRequestRecord`, repo per case) and deployments (`deploymentRecord` with `placeTime` times) tagged `withSeedTag(seedTag)`.
     4. Idempotent: KVS record of the seed tag + created keys; re-running skips existing. Reset = `deleteSeededDevData(seedTag)` + delete issues labelled `avalon-demo` (needs `delete` permission; or transition/close them).
     5. Verify live: run `assembleChange` + `evaluateChange` for each seeded change and compare with `spec.expected` (this is the end-to-end proof).
4. Page-driven batched run (10–20 changes per resolver call) and Forge SQL (runs, results, population snapshot, input hashes). **Code written and deployed 20 Nov (dev v5.0.0, install upgraded; NOT yet run live; uncommitted).**
   - `manifest.yml`: `sql: [{key: main, engine: mysql}]` (major version; deployed with `--approve MAJOR_VERSION_RULE` + `forge install --upgrade`).
   - `src/lib/runs.js` (pure, `test/runs.test.mjs` 4/4): `canonicalJson`, `sha256`, `snapshotHash(keys)` (sorted keys), `inputHash(engineInput)`, `quarterOf(date)` (end-exclusive), `validPeriod`, `resultRow(change, result, ms)`, `summarize(rows)` → population/evaluated/pending/failedToRead/tested/notInScope/pass/fail/insufficient.
   - `src/lib/store.js` (Forge SQL): migrations `v001_create_runs`, `v002_create_run_changes` via `migrationRunner` in `ensureSchema()`; `createRun` (run row + one `pending` row per change, chunks of 50), `nextPending`, `saveResult`, `saveError`, `runRows`, `runChange`, `finishRun`, `getRun`, `listRuns`. Times are epoch ms BIGINT; input/result JSON in MEDIUMTEXT.
   - `src/lib/runner.js`: `startRun(accountId, period)` (self-heals the "Approved by" field id like verify; pages `searchChangeRecords`; max 2000; run id `run-<ms>`; stores settings + engine config used), `runStep(cloudId, runId)` (≤20 changes or 15 s per call; `assembleChange` + `evaluateChange`; finishes when no pending), `getRunWithRows`, `listRuns`.
   - Resolvers `runStart` (payload `{period}` default `quarterOf()`), `runStep` `{runId}`, `runGet` `{runId}`, `runList`. Placeholder page: "Run test (this quarter)" (loops runStep, then lists per-change verdict lines) and "List runs". Page `loop()` now takes `repeat` to send the payload every call.
   - App `npm test` 36/36, lint clean.
   - **Expected live result** for Q4 2026 (`2026-10-01`..`2027-01-01`) on the demo site: population = 31 change records labelled `avalon-demo-change` (32 seeded cases minus F39/F40 deployment-only plus none; F06 was unlabelled; so ~30–31) with verdicts equal to the fixtures (verify proved 32/32).
   - **Not done in step 4:** deployment-side C4 ("production deployments with no change record", F39/F40 style) needs a source listing production deployments per period; none found yet (TWG curated queries are per work item). Decide in step 5/6; for the demo the seeded F39/F40 work items could be listed by label `avalon-demo-deploy`.
5. Custom UI global page per brief I3/I4 (Atlaskit + tokens, yellow/black accent), issue panel, admin settings (UI Kit).
6. Confluence workpaper with seeded sampling and an integrity hash.
7. Rovo agent and GET actions, and `rovo:mcp` (`test_change`, `sample_population`, `get_exceptions`), all **reading stored results**. Agent prompt must say: report errors and verdicts word for word, never guess a cause, never name third-party products. (On 19 Nov the spike agent invented "GitHub/Bitbucket organization access" as the cause.)
8. Production deploy, then a clean install from the link on the second site, following the written instructions word for word.
9. Proofs:
   - P2 mapping, P3 time trial, P5 MCP session, P6 real-data replay;
   - **P7 practitioner outreach: send by 1 Dec.**
10. README evidence sections 1–8, then the video, then Devpost by 21 Dec.

**Progress 20 Nov (later):** step 3 item 1 code done and deployed (dev **v4.0.0**, install upgraded with scopes `manage:jira-configuration` + `storage:app`). `src/lib/demo.js`: `getSettings`/`saveSettings` (KVS key `settings`), `ensureApprovedByField` (find or POST /rest/api/3/field, userpicker), `setApprovedBy` (PUT with `overrideScreenSecurity=true&notifyUsers=false`), `probeApprovalEdit` (creates one PLAT item labelled `avalon-demo`,`avalon-probe`, sets field by edit, reads approvedAt from changelog). Resolvers `demoSetup`, `demoProbe`; placeholder page has buttons "1. Set up demo field" and "2. Probe approval edit". App `npm test` 27/27, lint clean.

Probe result (20 Nov): `ok: true`, PLAT-33512, field **`customfield_10840`**, approvedAt from changelog. So `overrideScreenSecurity` edit + changelog time works.

Seeder phases written and deployed (dev **v4.1.0**, no scope change; app `npm test` 30/30, lint clean):
- `src/lib/seedplan.js` (pure, `test/seedplan.test.mjs`): `seedRecords(spec, {workKey, anchorMs}, people, seedTag, seq)` → devinfo repository (id `<seedTag>-<caseId>`, PR ids `<caseId>-pr-<n>`) + deployment records (service `svc-<caseid>`, times via `placeTime`); null role → `{name:'Unmapped person'}` with no accountId; `verdictsOf`, `sameVerdicts`.
- `src/lib/demoseed.js` (IO; KVS key `seed` holds the run state, resumable): `seedStep` (init: project PLAT, Task, `pickPeople(ROLES)`, saves `serviceAccounts:[bot]`; phase A per case = change issue labelled `avalon-demo`,`avalon-demo-change`(+`emergency`), assignee = implementer, work item, "Relates" link, approval per mode; F08 on-create skipped if create rejects; F06 declined skipped + unlabelled if no Declined status; phase B when all `readyAt` passed: devinfo in chunks of 10 repos, deployments chunks of 50). `verifyStep(cloudId,{restart})`: per case `assembleChange` + engine vs `spec.expected`, results in state. `resetStep`: delete dev data by seed tag, delete issues, clear state.
- Resolvers `demoSeed`, `demoVerify` (payload `{restart}`), `demoReset`; page buttons 3 Seed / 4 Verify live / Re-verify all / Reset, each looping until done.

**Seeded 20 Nov:** seed tag `avalon-seed-1795147303176`, PLAT, 34 cases, 32 submitted. Skipped as designed: F06 (PLAT workflow has no Declined status), F08 (create screen rejects "Approved by"). A later "TypeError: Failed to fetch" was a browser-side drop (no resolver error in `forge logs`); seeding is idempotent.

**First live verify (20 Nov, results in `tests.txt`):** 5/32 matched. All 27 mismatches = approved cases with approver read as null (C1 fail, C3 insufficient); PRs, devinfo identities, deployments, C2, C4 all correct. **Root cause:** "Approved by" was on no screen, so Jira omits it from `GET issue` (confirmed with REST; changelog has the value). **Fix (dev v4.2.0, `npm test` 31/31):** `parseChangeRecord` falls back to `currentFromChangelog` when the field key is absent from the read (present-but-null is not overridden); `ensureApprovedByField` now also calls `addFieldToProjectScreens(PLAT)` (issue type screen scheme → screen schemes → every screen's first tab). **Second verify (04:51 UTC, on v4.2.0) still 5/32**: the asUser read evidently returns the hidden field as present-but-null, so the "absent only" fallback never fired (the parser gives the right answer on curl'd real data). Setup failed with "Authentication Required" (Forge proxy `NEEDS_AUTHENTICATION_ERR` = user must re-consent), which `safely()` swallowed so no consent prompt showed. **Fix v4.3.0** (`npm test` 31/31): approver = field value if non-null, else latest changelog entry (`approverSource` 'field'|'changelog' in record, `assembleChange` meta and verify `detail`); `safely()` rethrows `Authentication Required`. **Third verify (05:05, v4.3.0):** setup gave "User consent was required again after consenting" (consent loop; a screen endpoint probably needs a scope the app lacks, maybe `manage:jira-project`; unverified). Verify: 4/32; `approverSource: null` → asUser changelog evidently hides entries of an unscreened field (curl with API token shows them); plus TWG "User is not permitted to query this organization" on F01 etc. (intermittent issue, retry budget exhausted). **Fix deployed as dev v4.4.0 (20 Nov, Ebuka approved):** `readChangeRecord` re-reads the changelog **as the app** when the user read finds no approver (`approverSource` `changelog-app`); `ensureApprovedByField` treats screen placement failure as non-fatal (`screens.error`); `verifyStep` `restart: 'mismatches'` + page button "Re-verify mismatches". `npm test` 31/31, lint clean. **Real root cause found (20 Nov, 05:20):** `GET /rest/api/3/field` does NOT list a custom field that is on no screen, so `findFieldId` returned null on every setup press and created a new "Approved by" field each time (site now has 5: customfield_10840 = the one with the seeded approvals, 10841 and 3 more empty duplicates). Settings pointed at the newest empty one. **Fix v4.5.0** (`npm test` 32/32): `findFieldId` uses paginated `/rest/api/3/field/search?type=custom&query=` and pure `oldestFieldId` picks the lowest-numbered exact match. Next: Ebuka presses **1** (re-saves customfield_10840; screen step non-fatal), then **Re-verify all**. Cleanup to ask Ebuka about: trash the 4 empty duplicate "Approved by" fields (Jira admin > Custom fields), never 10840. Earlier hypotheses (asUser hides changelog/field) are unproven; the changelog-app fallback stays as a harmless safety net. Direct REST with the user's email is blocked by a privacy plugin; don't use curl+email.

**Fourth verify (05:28, v4.5.0) still 5/32:** setup was not re-pressed, so settings still held a duplicate field id. **v4.7.0** (`npm test` 32/32): `verifyStep` itself calls `findFieldId` and re-saves `approvedByFieldId` if it differs; its result now includes `fieldId` (expect `customfield_10840`). A deploy around 08:31 UTC failed on a network outage (DNS); v4.6.0 exists from a partial run. Next: Ebuka presses **Re-verify all** only.

**END-TO-END PROOF PASSED (20 Nov, v4.7.0):** Re-verify all → `fieldId: customfield_10840`, **32/32 seeded cases match their hand-labelled verdicts live** (change record + changelog approval, TWG PRs/deployments, devinfo identities, engine). Step 3 is done except optional extras: reseed for F08 (needs field on create screen), F06 (needs a Declined status), trash the 4 empty duplicate "Approved by" fields (ask Ebuka; keep 10840), screen placement (consent loop; probably needs `manage:jira-project`, untested). **Next: step 4** (page-driven batched run + Forge SQL). Uncommitted since 4c21d20; ask Ebuka before committing.

Optional later: Reset + reseed so F08 (on-create) is included.

**STEP 4 LIVE RUN PASSED (20 Nov, dev v5.0.0, output in `tests.txt`):** `run-1795165219440` finished; population 30, evaluated 30, failedToRead 0, tested 29, notInScope 1 (F16), pass 10 / fail 16 / insufficient 3. All 30 rows match their fixtures on every control. The key-to-case mapping was inferred from seed order (2 issues per case: PLAT-33513 = F01 … PLAT-33573 = F35; F06 = 33523 unlabelled, F08 created nothing), not read from KVS. F39/F40 are correctly outside the population. Deployment-side C4 is still open (see step 4 "Not done").

**Exact next action:** ask Ebuka whether to commit step 4 (never add Co-Authored-By/Claude lines; never commit `.env`; also ask whether to commit the untracked `assests/*.png` mockups, `tests.txt` and `read as soon as you finish opus.txt`). Then step 5 (Custom UI page per brief I3/I4).
