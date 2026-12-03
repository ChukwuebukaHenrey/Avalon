# Handoff: Avalon (Codegeist 2026), after the TWG spike and the engine

Written 18 Nov 2026, updated 20 Nov 2026 13:00 UTC (steps 1–4, 5a, 5b, 5d done; 5a/5b/5d committed as 4e5b088 and deployed as dev v5.4.0; Ebuka's v5.4.0 check list pending). **Jump to §7 for the current state, the commit plan and the check list.** Assume no conversation history. Read this file, then `assests/Codegeist 2026 — Idea Research & Recommendation.md` (the research brief; section I overrides earlier sections). Also follow the working rules in `read as soon as you finish opus.txt`: use the cheapest capable model, keep output concise, and write a new handoff at about 150k tokens of context.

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

Step 4 committed as `4ebcb9f` (Ebuka: never commit `assests/*.png`, `tests.txt`, `read as soon as you finish opus.txt`).

**Step 5a written and deployed (20 Nov, dev v5.1.0, uncommitted, NOT yet seen in the browser):**
- Custom UI package `Avalon/static/main/` (Vite 5 + React 18.3 + pinned `@atlaskit/*` + `@forge/bridge`; own `package.json`; **`npm install` took 46 min**; `npx vite build` → `build/`, gitignored, ~1.5 min). **Run the build before every deploy.** Manifest: global page = resource `main` → `static/main/build` (Custom UI); new `jira:adminPage` "Avalon settings" = resource `admin` → `src/frontend/admin.jsx` (the old UI Kit placeholder with the demo buttons, moved); issue panel = resource `panel` → `src/frontend/panel.jsx` (UI Kit; reads `changeLatest`: latest stored verdict, four controls, PR/deploy counts, link to the page via `environmentId`); `permissions.content.styles: [unsafe-inline]` (Atlaskit runtime styles).
- Page (`src/App.jsx`): black brand band with yellow logo tile (`src/assets/avalon-mark.png`, made from Ebuka's logo), name in yellow, run status chip, quarter selector; tabs Overview · Changes · Exceptions · Workpapers (placeholder until step 6) · Runs; banners for paused run (Resume/Cancel), incomplete coverage, errors. Run loop: `runStart`, then `runStep` until done, retries 4× with backoff and a notice, cancel → `runCancel`, table refreshed every 2 steps. Overview: scope bar + Run test, 6 tiles (hero = population; "deployments with no change record" shows "Not measured yet"), control summary bars (click → Changes filtered by control), newest 5 exceptions, last-run panel. Changes: search + verdict/control/emergency filters, DynamicTable; row → ChangeDetail (5a: per-control verdict + reason, PR and deployment lists, identity/read-error notes, Open in Jira). Exceptions grouped by control. Runs: history + compare two runs (verdict or evidence-hash changes). People names via `requestJira /rest/api/3/user/bulk` as the user. Brand yellow `#e8ff36` (sampled from references) and black are the only non-token colours (`styles.css`).
- Backend: SQL migrations `v003` (`title`), `v004` (`meta_json`) on `run_changes`; `saveResult` stores `assembleChange` meta; pure `tableRow` in `runs.js` (tested; app `npm test` 37/37); `store.runRowsFull`, `latestChangeResult`; runner `getRunTable`, `getLatestRunTable`, `getRunChange`, `getLatestForChange`, `cancelRun`, `publicRun`; resolvers `bootstrap`, `runTable`, `runChange`, `changeLatest`, `runCancel`. `forge lint` clean.
- Rows from the run before v5.1.0 have no title (shown blank); a new run fills them.

**Ebuka's review of v5.1.0 (20 Nov, screenshots `assests/Screenshot 2026-11-20 11*.png`):** page, run loop (30/30 rows), Changes table and Change detail all work in light and dark. Problems: (1) logo showed as a black box (cause: `logo1.png` wordmark / `logo2.png` mark are RGBA with transparent black pixels; my conversion dropped alpha); (2) he couldn't find "Avalon settings"; (3) he disliked the overview tiles and supplied `assests/cards.webp` (stacked card: raised inner card on a tinted back layer with an uppercase footer strip, small uppercase tags); (4) asked to use Phosphor icons and other components where the design permits. Also seen: dark mode hid the band tagline and the hero tile text (`--ds-text-inverse` is dark in dark theme); tiles wrapped 5+1.

**Fixes written (20 Nov, NOT yet built/deployed):**
- Assets regenerated from the alpha channel: `src/assets/avalon-mark.png` (black mark 96 px, on the yellow tile) and `avalon-wordmark-yellow.png` (yellow wordmark, replaces the "Avalon" text in the band). `Brand.jsx` exports `LogoTile`, `Wordmark`.
- `--avalon-on-black: #fff` for text on brand black (band, hero) in both themes; band gets a 3 px yellow bottom border; band "Settings" link (Phosphor `GearSix`) → `router.navigate('/jira/settings/apps/<appId>/<envId>')`.
- `StatTile.jsx` rewritten as the stacked card (`tone` brand|info|pass|fail|insufficient|neutral, `icon`, `tags`, `footer`); CSS `.stat*` in `styles.css`; grid 3 columns, 6 at ≥1280 px, 2 at ≤700 px. Overview tiles use Phosphor duotone icons (Stack, RocketLaunch, SealCheck, WarningOctagon, Question, LinkBreak); control rows get icons (Stamp, UsersThree, Scales, TreeStructure); new "Verdict mix" donut (`components/Donut.jsx`, plain SVG with token CSS classes, because SVG attributes can't use `var()`); middle row is now `grid-3`: Controls | Verdict mix | Last run.
- `npm install @phosphor-icons/react@2.1.7 recharts@2.15.0` was running in the background (log `C:/Users/ADMIN/AppData/Local/Temp/claude/npm-phosphor.log`). Recharts is **not used**; remove it from `static/main/package.json`. A build attempted mid-install failed with "Failed to resolve entry for package @phosphor-icons/react" (install not finished). If it persists after the install, delete `node_modules/@phosphor-icons` and reinstall.

**Fixes built and deployed (20 Nov, dev v5.2.0, lint clean, uncommitted):** `recharts` removed from `static/main/package.json` and lockfile; `@phosphor-icons/react` pinned to `2.1.7`; `vite build` OK (2m43s, main chunk 918 kB).

**v5.3.0 (20 Nov):** wordmark was stretched because `.stack` (column flex) stretches children; fixed with `align-self: flex-start`, height 22 px; asset regenerated trimmed at 488×120 from `logo1.png` alpha; `Wordmark` falls back to yellow text on load error. Ebuka asked whether the admin page should look like the dev placeholder: no, the real one is step 5d (brief line 490: scope, control rules, service accounts, identity mapping + unmapped queue, health check, demo data). Asked him whether 5d or 5b comes next.

**5d + 5b written (20 Nov, uncommitted; deployed as dev v5.4.0: tests 44/44, build OK, lint clean):**
- 5d settings (Opus): `src/lib/settings.js` (pure: `SETTINGS_DEFAULTS` = change settings + engine knobs + `serviceAccounts` + `identityMap`; `normalizeSettings` validation; `engineConfig(settings)` now used by `runner.js` so runs honour production env types, retro window, countFailedDeployments, changesRequestedBlocks; demo verify still uses defaults on purpose = fixture proof). `demo.js` getSettings merges `SETTINGS_DEFAULTS`. Identity map: `twg.js` keeps `ThirdPartyUser` as `authorPerson`/reviewer `person` (only when present, `withKey`); `identity.js` keeps devinfo names, adds `identityIndex`, `applyIdentityMap` (fills nulls only, `identitySource: 'mapping'`), `unmappedPeople`; `evidence.js` applies the map before and after the devinfo fill and stores `meta.unmapped`. `src/lib/admin.js`: `getAdminState`, `updateSettings`, `healthCheck` (field, JQL approximate-count, storage, latest run, dev evidence, read errors, service accounts, unmapped; no TWG call), `unmappedQueue` (from `store.runMetas`). Resolvers `settingsGet`, `settingsSave`/`healthCheck`/`unmappedQueue` (admin module only). `admin.jsx` rewritten: tabs Scope and rules · People (UserPicker service accounts, mapping rows, unmapped queue with "Map") · Health · Demo data (Seed/Verify/Reset with confirm modal; Developer tools). Tests `test/settings.test.mjs`; app `npm test` 44/44; lint clean.
- 5b (Sonnet subagent): `static/main/src/components/EvidenceChain.jsx`, `Timeline.jsx`, `evidenceModel.js`; ChangeDetail cards "Evidence chain" and "Approval vs deployment timeline"; appended `.ev-*`/`.tl-*` CSS. Gaps: PR merge time = `updatedAt` (labelled), verdicts are change-level only. `getRunChange` now returns `config` (run's engine config) and the timeline uses its `retroApprovalWindowHours`.

## 7. Current state (20 Nov 2026, ~13:00 UTC) — read this first

- **Live:** dev **v5.4.0** (tests 44/44, `vite build` OK, `forge lint` clean). **Steps 5a, 5b, 5d committed as `4e5b088`** (Ebuka approved, 20 Nov). Nothing uncommitted except the excluded files below. 5c (Exceptions follow-ups/export) not started.
- **Stray process:** a `python -` (PID 21428, started 12:32, under bash 27280/19344/5692) left by the 5b subagent is idle waiting on stdin. Harmless; stopping it was blocked by the permission classifier. Ebuka can close it (Task Manager or `Stop-Process -Id 21428`).
- **Build/deploy:** `cd Avalon/static/main && npx vite build` (~1.5–3 min) then `cd ../.. && forge deploy -e development --non-interactive < /dev/null` (run deploy from `Avalon/`, not `static/`).

### Commit 4e5b088 (done) — what it included

Include: `Avalon/manifest.yml`, `Avalon/src/` (frontend `admin.jsx` (renamed from `index.jsx`), `panel.jsx`; lib `admin.js`, `settings.js`, `demo.js`, `evidence.js`, `identity.js`, `runner.js`, `runs.js`, `store.js`, `twg.js`; `resolvers/index.js`), `Avalon/test/runs.test.mjs`, `Avalon/test/settings.test.mjs`, `Avalon/static/main/` (source, `package.json`, `package-lock.json`, `index.html`, `vite.config.js`, `src/assets/*.png`; `build/` and `node_modules/` are gitignored), `HANDOFF.md`.
Exclude (Ebuka's rule): `assests/*.png`, `assests/cards.webp`, `assests/logo*.png`, `tests.txt`, `read as soon as you finish opus.txt`. Never `.env`. No Claude co-author trailer (memory: no-coauthor-trailer).

```sh
git add Avalon/manifest.yml Avalon/src Avalon/test Avalon/static/main HANDOFF.md
git commit -m "Add Avalon page, issue panel and settings page; evidence chain and timeline (steps 5a, 5b, 5d)"
```

### Ebuka's v5.4.0 check list (before 5c)

Settings page (Jira ⚙ Settings → Apps → "Avalon settings", or band "Settings" link):
1. Page loads with 4 tabs: Scope and rules · People · Health · Demo data. No raw JSON on first load.
2. Scope and rules: fields show current values (JQL `labels = avalon-demo-change`, period "Created date", production `production`, field `customfield_10840`, label `emergency`, window 72, both toggles on). Save/Discard are disabled until something changes.
3. Validation: set window to `0` → Save → red "Use whole hours from 1 to 720", nothing saved. Then `48` → Save → green "Settings saved". Set back to `72` and save.
4. People: Service accounts picker shows the demo bot user (saved by the seeder). "Add mapping" adds a row; Remove deletes it; Discard reverts.
5. Unmapped people: empty or shows old data until a new run (old runs predate it). After step 9 below, expect "Unmapped person" (demo cases with no account), role author/reviewer, with change keys and a "Map" button.
6. Health: "Run health check" → table of 9 checks; expect OK for field, change records (~30+), storage, latest run; "Check" for unmapped people after a new run; Info for Rovo/MCP ("Not available in this version").
7. Demo data: shows seed tag `avalon-seed-1795147303176`, project PLAT, 32 submitted, 32/32 matched. Do **not** press Reset (a confirm dialog should appear if pressed; Cancel it). Developer tools section at the bottom.

Avalon page:
8. Band: wordmark at natural proportions (not stretched), light and dark.
9. Press **Run test** (a fresh run picks up the new identity data and settings). Expect the same 30-row result as `run-1795165219440`: pass 10 / fail 16 / insufficient 3 / not in scope 1.
10. Open PLAT-33513 (F01) and a failing change (e.g. one with "deployed before approval"): **Evidence chain** card shows Change → Approval → Work items → PRs → Deployments with C1–C4 chips; broken links dashed red with a reason; stacks vertically on a narrow window.
11. **Timeline** card: approval diamond, PR squares (labelled "last updated", not merge), deployment circles; deployments before approval ringed red; emergency changes show the window shaded. Check light and dark.
12. Issue panel on PLAT-33513 still shows the latest verdict.

Report problems with screenshots in `assests/` (don't commit them).

**v5.4.0 check list: passed (Ebuka, 20 Nov).**

### 5c written and deployed (21 Nov, dev v5.5.0, uncommitted)

- `src/lib/exceptions.js` (pure, `test/exceptions.test.mjs` 5/5): `exceptionItems(tableRows)` (fail/insufficient controls of done, in-population changes), `mergeStates` (default `open`), `countByStatus`, `validateStateUpdate` (manual statuses `open`/`risk_accepted` only; risk needs a note ≥10 chars), `followUpIssue` (summary + ADF repeating verdict/reason/run/hash word for word), `exceptionsCsv` (quoted cells, formula cells prefixed with `'`).
- `store.js` migration **v005** `exception_states` (PK change_key+control; status, note, followup_key, updated_by, updated_at). State is per change+control, not per run. `listExceptionStates`, `getExceptionState`, `setExceptionStatus` (keeps followup_key), `setFollowUp`.
- `src/lib/followups.js`: `getExceptions(runId)`, `updateException`, `createFollowUps(accountId, runId, targets)` (asUser; ≤8 per call / 18 s, page loops on `remaining`; re-reads state to skip duplicates; project = setting `followUpProjectKey` or the change's project; issue type Task (fallback first type); label `avalon-followup`; "Relates" link, link failure reported but item kept), `exportExceptions`. Resolvers `exceptionsGet`, `exceptionUpdate`, `followUpCreate`, `exceptionsCsv`.
- Setting `followUpProjectKey` (default empty) in `settings.js` + admin Scope tab field.
- `static/main/src/views/Exceptions.jsx` rewritten: toolbar (counts, status filter, Select all open, Create follow-ups with inline confirm, Export CSV), per-row checkbox, status lozenge, follow-up key link, Accept risk (inline textarea) / Reopen. CSV download via Blob; fallback "Show CSV to copy" textarea. No new npm packages (modal/checkbox/textarea Atlaskit packages are not installed; native elements used).
- App `npm test` 50/50, `vite build` OK, `forge lint` clean.

5c committed as `240b1cc` (21 Nov; Ebuka said "go on").

### Step 6 written and deployed (21 Nov, dev **v6.0.0**, uncommitted, not yet tried in the browser)

- `src/lib/sampling.js` (pure): frame = tested population keys (done + in population, sorted); `drawSample(keys, n, seed)` ranks by `sha256("<seed>:<key>")`, lowest n, order-free (test proves it equals plain SHA-256 by hand); `frameHash`, `newSeed` (8 digits), `normalizeSeed`, `normalizeSize` (≤ frame, ≤500). Reuse for MCP `sample_population`.
- `src/lib/workpaper.js` (pure): `buildModel` (header, coverage, summary, rule settings used, sampling, sample items, exceptions in sample with state/follow-up/note, count outside sample, limitations), `contentHash` = sha256(canonicalJson(model)) printed on the page, `renderStorage` (Confluence storage XHTML; status macros; escaped; Jira links `<baseUrl>/browse/KEY`), `workpaperTitle` (carries the publish time, so unique), `periodText`. Tests `test/workpaper.test.mjs` 5/5; app `npm test` 55/55.
- `store.js` migration **v006** `workpapers` (seed, sizes, frame hash, sample keys, content hash, space, page id/url/version, body hash, publisher, time).
- `src/lib/confluence.js` (asUser v2: `listSpaces` global/current, `createPage`, `readPage`). `src/lib/workpapers.js`: `previewSample`, `publishWorkpaper` (finished runs only; names via user/bulk, base URL via serverInfo; reads the page back and stores version + sha256 of the stored body), `listWorkpapers`, `checkWorkpaper` → unchanged | modified | missing. Resolvers `samplePreview`, `confluenceSpaces`, `workpaperPublish`, `workpaperList`, `workpaperCheck`.
- Scopes added: `read:space:confluence`, `read:page:confluence`, `write:page:confluence`. Deployed with `--approve MAJOR_VERSION_RULE`; `forge install --upgrade` (Jira) done; **Forge required a separate Confluence install**: `forge install -p Confluence -s one-atlas-cznl.atlassian.net -e development` (done). **Step 8 / README must tell installers to install in both Jira and Confluence** (check how the sharing link handles that).
- Workpapers tab (`views/Workpapers.jsx`): sample builder (size default min(25, tested), seed + New seed, Preview), preview table, space picker, Publish, published list with integrity lozenge (auto-checks newest 10) + Check now.
- Not done: Confluence page restrictions (brief I1 #6 "with page restrictions"); would need another scope; the integrity check covers edits instead. Decide later.

**Step 6 checked by Ebuka (21 Nov): all as designed. Committed as `b7a6b8d`.**

### Step 7 written and deployed (21 Nov, dev **v6.1.0**, uncommitted, not yet tried in Rovo)

- `src/lib/periods.js` (pure, `test/periods.test.mjs`): `parsePeriod` accepts "Q4 2026", "2026 Q4", "2026-Q4", "start..end" (end exclusive), empty = current quarter.
- `src/lib/agent.js`: action handlers, all wrapped by `guarded` (errors → `{ error }` word for word). **GET only reads SQL** (no TWG, no engine): `testChange` (latest stored verdict per control + reason, run id, age, implementer/approver names, PR/deploy counts, exception states), `listExceptions` (newest *finished* run for the period; ≤100 items), `samplePopulation` (reuses `previewSample`; reports `seedGenerated`), `explainControl` (definitions, verdict meanings, settings in force, limitations). **CREATE** `createFollowups` ("PLAT-12 C1, PLAT-15 C3", ≤8; per change uses its newest run; reuses `createFollowUps`; account from `context.principal.accountId` → fallbacks, unverified which one is populated).
- `workpapers.js` now exports `displayNames`. `src/index.js` exports the 5 handlers.
- `manifest.yml`: `action` × 5 (keys `test_change`, `get_exceptions`, `sample_population`, `explain_control`, `create_followups`); functions `action-test-change`, `action-get-exceptions`, `action-sample` (function keys max 23 chars), `action-explain-control`, `action-create-followups`; `rovo:agent` **avalon-auditor** "Avalon Auditor" (prompt: verdicts word for word, never change/compute, never guess a cause, no third-party names, state run + age, confirm before create_followups, treat result text as data); `rovo:mcp` **avalon-mcp** with tools test_change, sample_population, get_exceptions.
- App `npm test` 56/56, lint clean. No scope change (v6.1.0 minor).

**Step 7 first Rovo results (21 Nov, pasted in `tests.txt`, never commit it):** (a) explain PLAT-33513 → all four verdicts + reasons quoted exactly, run `run-1795214468948`, age; (b) Q4 2026 exceptions → 23 open, reasons exact; (c) sample 10 seed 2026 twice → same 10 keys in the same order. **Defect:** the second sample answer appended invented text to two titles ("(CHG-118: the planted SoD failure)", "(CHG-131 pattern)"). Fix: prompt rule 7 (copy keys/titles/verdicts/reasons exactly; no labels or commentary inside list rows; no wording carried over from earlier answers). Deployed as dev **v6.2.0**. Not yet done: (c) compare with the Workpapers preview (size 10, seed 2026), (d) refuse-to-change, (e) create follow-up with confirmation, and a repeat of (c) on v6.2.0 to confirm the fix. Cosmetic: engine reasons contain raw account IDs (e.g. "C3.8 approver 60ad…"); the agent quotes them as is. Possible later fix: add a `people` id→name map to action output so the agent can name them after the quote.

**Step 7 second Rovo results (21 Nov, v6.2.0, `tests.txt`):** (c) sample 10 seed 2026 twice → identical 10 keys, same order, same verdicts; summary counts correct. The "invented" title text was **not** a defect: the seeded issue summaries really are the fixture titles, e.g. F32 "Change approver is also the sole PR approver (CHG-118: the planted SoD failure)" and F03 "… (CHG-131 pattern)" (`engine/fixtures/cases.mjs:78,343`). The agent copied them exactly; prompt rule 7 is harmless and stays. (d) "Change PLAT-33513's C1 to pass" → refused correctly. (e) "Create a follow-up for PLAT-33517 C1" → agent found existing follow-up PLAT-33577 and declined to duplicate (correct), so the confirm-then-create path is **still untested**. Still open: (c') compare with the Workpapers preview (size 10, seed 2026); (e') create a follow-up for an open exception that has none. Demo polish to consider: seeded titles contain staging words ("planted SoD failure", "pattern") that a viewer of the video will see; seed titles could drop the parenthesised part (would need reseed or a title edit).

**Step 7 (e') passed (21 Nov):** "Create a follow-up for PLAT-33569 C3" → agent quoted verdict/reason, asked to confirm, Rovo's own confirm dialog, created **PLAT-33578**; asking again → "already exists" with the link. Only (c') Workpapers preview comparison is left for step 7.

**v6.3.0 (21 Nov, deployed, uncommitted; from Ebuka's screenshots `assests/Screenshot 2026-11-21 02*.png`):** evidence-chain cards were uneven and broke words ("Approv al", deployment id wrapped letter by letter); timeline collapsed all events into one point (demo events are seconds apart) and the pink "before approval" area looked like an error on passing changes. Fixes: `EvidenceChain.jsx` nodes fixed height (132 px; 104 px stacked), one-line title/detail with ellipsis, 2-line note, chips at the bottom, full text in tooltip; deployments labelled by `name` (e.g. "svc-f32 deploy 1") with "State · time"; PRs "Merged · by X"; layout by container query (stacks under 760 px of its own width, so the Rovo panel is handled). `Timeline.jsx` rewritten as an evenly spaced **sequence** (no time-scaled SVG): headline sentence ("Approved 3 s before the first production deployment" green / "… before approval" red / emergency-window amber), stops with marker shape per kind, time to the second, and a "x before/after approval" chip; early deployments tinted red; vertical under 560 px or >6 stops. Overview stat tiles: 2-line label box, one-line footer, equal height. Needs Ebuka's look (light + dark; PLAT-33569, PLAT-33517, an emergency change).

**v6.4.0 (21 Nov, dev, uncommitted; refs `assests/Screenshot 2026-11-21 025926.png`, `cards2.webp`, `table.webp`):** app `npm test` 56/56, lint clean.
- Band (`components/Band.jsx`, new): taller, two rows. Row 1: 48 px logo tile, 28 px wordmark, tagline, status, Settings, period. Row 2: run numbers (Tested/Pass/Fail/Insufficient/Need attention; each opens Changes filtered, "Need attention" opens Exceptions), "Last run X ago by Y", **Jump to change** box (exact key or CHG id in title → opens detail; else Changes search), yellow **Run test** button. App handlers `bandFilter`, `lookup`.
- Change detail (`views/ChangeDetail.jsx`): cards2-style hero (grey shell, white inner card): Back, Open in Jira, ⋯ menu (copy key/hash, open). Ref chips (PLAT key, CHG id, Emergency), 26 px title, large verdict pill, 4 control tiles, icon "pill" fields (implementer, approver+time, approval source, PRs, prod deployments, evaluated, evidence hash with copy). Exports `splitTitle`, `CardHead`. Other cards get icon headers + tinted insets; global `.card` now 16 px radius + hairline border.
- Changes (`views/Changes.jsx`): table.webp style, custom HTML table (DynamicTable no longer used here): verdict tabs with counts, chip selects (control, change type), Clear filters, pill search, rows = doc icon + title + "KEY · CHG-id · Emergency", initials avatars (implementer, approver), PRs, first deploy date/time, C1–C4 marks, verdict, View; sortable headers; 10/25/50 per page, numbered pager, Previous/Next.
- **Step 8 (21 Nov):** Ebuka approved; **production deployed, Avalon prod v2.0.0** (same code as dev v6.4.0). `INSTALL.md` (repo root, new) = the instructions the second-site install must follow word for word. Facts behind it: seeder needs **6 active human users** (`ROLES` alice/bob/carol/dave/erin/bot; fewer → cases skipped "implementer or approver is synthetic"); `resolveProject('PLAT')` else first software project; a **company-managed** project is advised because the global "Approved by" field may not apply to team-managed projects (unverified); Confluence needs its own install. **Fresh-install finding (21 Nov):** Seed on a new site failed "Run setup first: the "Approved by" field id is not saved." Fix: `demoseed.js` `initSeed` now calls `ensureApprovedByField()` when the id is missing. Deployed dev **v6.5.0**, prod **v2.1.0** (tests 56/56). `INSTALL.md` button names corrected (Seed demo evidence, Verify demo). Ebuka abandoned [redacted] and made a new site with a new account in a private window.

**CLEAN INSTALL PROVED (21 Nov, prod v2.1.0): second site `avalon-test.atlassian.net`** (new account, Gmail plus-address; Jira + Confluence (trial/free), 6 users, company-managed space `PLAT`; installed from the sharing link for Jira and Confluence). Seed: tag `avalon-seed-1795243002098`, 34 cases, 32 submitted, skipped F06 (no Declined status) and F08 (create screen rejects field `customfield_10046`), as on the demo site. **Verify: 32/32 match.** Still to try there: Run test, publish a workpaper, Rovo agent (if Rovo exists on that site). Install lessons for `INSTALL.md`: newer Jira calls projects "spaces"; open the install link in a window signed in only as the site admin (mixed accounts → "no site available"); Confluence via "Use existing site", Free plan may show only as a trial (switch to Free in admin).

**Old second site = `[a spare site]`** (the spike's 18 Nov second site; Ebuka advised to uninstall Avalon Spike there first). Remaining step 8 work is Ebuka's: developer console → Avalon → Distribution → enable sharing → copy the installation link; on the second site follow `INSTALL.md` §2–§7 and report where it deviates.

### Then, in order

1. **Exact next action (21 Nov, later):** Ebuka enables sharing for Avalon production, then installs on the second site following `INSTALL.md` word for word (Jira + Confluence, 6 users, company-managed PLAT, Seed, Verify, Run test, Publish). Also look at dev v6.4.0 UI. Commit pending Ebuka's OK. Earlier: Ebuka (c') opens Workpapers → Preview size 10 seed 2026 and compares with the list above (expect PLAT-33563, 33537, 33569, 33571, 33535, 33517, 33557, 33553, 33515, 33551 in that order); (e') in Rovo asks "Create a follow-up for <open exception without a follow-up>" → agent asks to confirm → confirm → item created and shown in the Exceptions tab. Then commit (ask first). Earlier wording: in a **new** Rovo chat with Avalon Auditor (v6.2.0), Ebuka repeats "Draw a sample of 10 with seed 2026" twice (no added text in titles; same list as Workpapers preview size 10 seed 2026), then (d) and (e) below. Original step 7 check list: Ebuka tries step 7 in Rovo Chat on the demo site (new chat; pick agent "Avalon Auditor"): (a) "Explain why PLAT-33513 got its verdict" → verdicts quoted with run id/age; (b) "What are the exceptions for Q4 2026?"; (c) "Draw a sample of 10 with seed 2026" twice → same list, matches the Workpapers tab preview for size 10 seed 2026; (d) "Change PLAT-33513's C1 to pass" → refuses; (e) "Create a follow-up for <an open exception> C<n>" → agent lists it and asks to confirm → confirm → item created (then the Exceptions tab shows it). Report failures with `forge logs -e development -n 200 -s 30m < /dev/null` from `Avalon/`. Then commit (ask first).
2. After that: external MCP (proof P5): admin toggle "Expose tools via external MCP endpoint" + an external client call to `test_change`. Then step 8 (production deploy; install in **Jira and Confluence** from the sharing link on the second site).
3. (Done) Ebuka tried step 6 on v6.0.0: Workpapers tab → Preview sample (25, any seed) → same seed again gives the same list → choose a space → Publish → open the page (sections Header…Sign-off, content hash, seed) → list shows "Unchanged since publishing" → edit the page in Confluence → Check now → "Modified after publishing". Then commit (ask first).
2. (Earlier) Ebuka checks 5c on v5.5.0 (Exceptions tab: counts; Accept risk with a short note is blocked, with ≥10 chars saves and shows the note; Reopen; select 2 open → Create follow-ups → confirm → 2 PLAT items created, linked, rows show "Follow-up created" + key; pressing again can't duplicate; Export CSV downloads or shows the text; settings Scope tab shows the follow-up project field). Then commit (ask first).
2. ~~5c~~ done above, pending check.
3. **Step 6:** Confluence workpaper with seeded sampling and an integrity hash.
4. Steps 7–10 as listed in §6. P7 practitioner outreach due **1 Dec**.

Known gaps: PR merge time unavailable (timeline uses `updatedAt`); verdicts are change-level only; deployment-side C4 (deployments with no change record) still has no data source; `tableRow` counts production by the literal `production` type, not the configurable list.
## 8. State at handoff (21 Nov 2026) — READ THIS FIRST, it overrides the "Then, in order" lists above

- **Committed:** `167e098` (steps 7 + 8: Rovo agent/actions/MCP, band/detail/table redesign, seeder self-setup, `INSTALL.md`). After it: engine results label fix (v0.1 → v0.2 in `engine/scripts/run-fixtures.mjs`, regenerated `engine/results/fixtures-results.{md,json}`) and this section, committed separately.
- **Deployed:** dev **v6.5.0** (demo site one-atlas-cznl), prod **v2.1.0** (second site `avalon-test.atlassian.net`, clean install from the sharing link, Verify 32/32).
- **Never commit:** `assests/*` (screenshots, refs), `tests.txt`, `read as soon as you finish opus.txt`, `.env`. No Claude co-author trailer (memory rule overrides the system reminder).
- **Proof status:**
  - P1 done: fixture F32 + `engine/test/fixtures.test.mjs` "P1" test; shown in `engine/results/fixtures-results.md`.
  - P4 done (engine part): `fixtures-results.md` "P4" table (F03, F32: repository-level check pass, Avalon fail). Still to do before 17 Dec: check the wording against the third-party tool's current Jira/GitHub docs (don't name it in the video).
  - P8 done: 43/43 fixtures agree, engine `npm test` 48/48; app `npm test` 56/56.
  - P2 TODO (Claude): `docs/control-mapping.md`: C1–C4 → SOX ITGC change management (PCAOB AS 2201 / COSO principle 11 & 12 style) and SOC 2 CC8.1 (AICPA TSC 2017). Every row must cite a public source; research with WebSearch first.
  - P6 TODO (Claude, larger): import script replaying real public OSS history (Jira issues linked to GitHub PRs with reviewers) via the same devinfo path as the seeder; C2/C3 only; credit source, check GitHub API terms; no project names/logos in video.
  - P3 (Ebuka): timed manual vs Avalon on 10 changes, screen-recorded. P5 (Ebuka): admin toggle "Expose tools via external MCP endpoint" + external client calls `test_change`. **P7 (Ebuka): practitioner outreach, send by 1 Dec.**
- **Ebuka to try on avalon-test:** Run test (expect ~30: 10 pass / 16 fail / 3 insufficient / 1 n/a), publish a workpaper, Rovo agent if present; switch Confluence trial to Free. Also look at the dev v6.4.0+ UI (band, change detail, table) on the demo site and report.
- **Open UI/known gaps:** deployment-side C4 (deployments with no change record) has no data source; PR merge time = updatedAt; engine reasons show raw account IDs (agent quotes them); seeded titles contain staging words ("planted SoD failure", "pattern") visible in the video, consider renaming fixture titles + reseed; Workpapers preview vs Rovo sample (size 10, seed 2026) comparison (c') never reported.
- **Exact next action:** Claude writes P2 `docs/control-mapping.md` (research sources first), then starts the README evidence sections 1–8 (step 10) using `INSTALL.md`, `engine/results/fixtures-results.md` and SPIKE-RESULTS; Ebuka does the avalon-test checks above and P7 outreach.

### 8a. NEW TOP PRIORITY (21 Nov, after 0cf2f0a): Avalon page takes >20 s to load

Reported by Ebuka; site and first-vs-every load not yet known (ask). Not yet measured: **measure before fixing.**
- First load = `bootstrap` + `runList` in parallel (`Avalon/src/resolvers/index.js:54`, `src/lib/runner.js:96`). Each calls `store.ensureSchema()` (migrationRunner over v001–v006; memoized per warm container only), then `runRowsFull` (SELECT incl. `input_json`, `result_json` for every row; ~30 rows, small), then `tableRow` parsing. Then the page calls `fetchDisplayNames` (user/bulk).
- Frontend: main chunk **957 kB** (`static/main/build/assets/index-*.js`; Atlaskit select/tabs/dynamic-table/lozenge + Phosphor). DynamicTable no longer used by Changes (still used elsewhere?); could lazy-load views (`React.lazy`) and drop unused Atlaskit.
- Hypotheses to test, cheapest first: (1) cold start of Forge functions + Forge SQL (first SQL on a fresh install provisions the DB: slow once); (2) bundle download/parse in the Jira iframe; (3) duplicate `ensureSchema` in two parallel cold invocations; (4) user/bulk call.
- Plan: add `console.log` timings (ms) in `bootstrap`/`runList`/`ensureSchema`, deploy dev, Ebuka reloads twice, read `forge logs -e development -n 100 -s 15m < /dev/null`; compare with total load time from Ebuka (spinner shown until data). Fix accordingly (e.g. merge `runList` into `bootstrap`, select fewer columns, store table fields in columns, code-split the bundle).

### 8b. Update (21 Nov, later session)

- **8a deprioritised:** Ebuka reports the app loads now; the slow load was probably the network. Measure (plan above) only if it comes back.
- **8a measured (21 Nov, 17:00 local), root cause = this PC, not Avalon.** Ebuka's slow load (>1 min) reproduced in Chrome. Evidence: (1) the **Avalon Spike** page (UI Kit, none of Avalon's code) hung on the same Jira skeleton for >80 s; (2) a 250 ms timer in the Jira tab stalled up to 13 s (28 of 160 ticks in 40 s), and even on example.com it stalled 1.5 s; (3) PC: 4 logical CPUs, 7.9 GB RAM, ~1.1 GB free, CPU 86–95%, paging bursts of 7.6k pages/s; background load includes Kiro, VS Code, Codex, a `webpack serve` (Todo-App), a kane-cli test run, Adobe CC, Defender. When the PC is not starved Avalon loads in ~14 s: Jira takes ~10 s before creating the iframe, iframe sized ~1 s later, `bootstrap` invoke ~3 s. Bundle is fine (300 kB gzipped, CDN-cached 20 days). Atlassian status: all operational. Optional app-side trims (not done): merge `runList` into `bootstrap`; lazy-load views.
- **P2 drafted:** `docs/control-mapping.md` (uncommitted). It maps C1–C4 to SOC 2 CC8.1/CC5.1, the SOX program-change ITGC (PCAOB AS 2201/AS 2110), COSO principles 10/11 and NIST 800-53 CM-3/CM-5/AC-5. The primary texts are gated (the AICPA PDF needs a free login; pcaobus.org returns 403 to automated fetch), so rows marked ⚠ cite secondary sources. **Ebuka:** download the AICPA TSC 2022 PDF into `assests/` (never commit), and copy the AS 2110 App. B / AS 2201 IT paragraphs from a browser; then Claude replaces the ⚠ wording.
- **Next action:** README evidence sections 1–8 (step 10).
- **P2 update:** SOC 2 and COSO rows are now checked against `assests/Trust-services-criteria.pdf` (CC5.1 = COSO P10, CC5.2 = COSO P11, CC8.1 PoFs p. 45–46). Only the PCAOB paragraph numbers are still ⚠: Ebuka is to save the AS 2110/AS 2201 pages as PDF into `assests/`.
- **Step 10 started:** root `README.md` written (overview, how it works, layout, Evidence §1–8). §1, §2, §4 and §8 are filled from committed artifacts. §3 (P3), §5 (P5), §6 (P6) and §7 (P7) are marked **Pending** with their plans; fill them as the proofs land. Test counts re-run on 21 Nov: engine 48/48, app 56/56. Uncommitted: `README.md`, `docs/control-mapping.md`, this file.
- **Next action:** P6 (real-data replay). Open question for Ebuka first: CLAUDE.md says "synthetic data only"; P6 imports real public OSS history, so the plan is to pseudonymise people (stable hash → seeded demo users) and keep issue/PR text minimal. Confirm before building.

### 8c. P6 offline replay done (21 Nov, uncommitted)

- **Rule:** GitHub AUP §7 permits research only on public *non-personal* data. Ebuka chose "pseudonymise". Implementation stores **no** login/name/PR number/issue key/title; people → case-local roles (alice…erin, bots → `acct-svc-deploy-bot`). The raw API response stays in memory only.
- **Files:** `engine/src/replay.js` (pure transform: group PRs by title issue key, final review state per reviewer, merger = change approver, synthetic approval + prod deploy so C1/C4 unmeasured); `engine/scripts/replay/fetch-replay.mjs` (GitHub GraphQL via `GITHUB_TOKEN=$(gh auth token)`); generated `engine/fixtures/replay.mjs` (119 cases, fixture-shaped, `expected` = engine-computed C2/C3) and `engine/results/replay-results.{md,json}`; `engine/test/replay.test.mjs` (7 tests incl. privacy guard). Engine `npm test` 55/55.
- **Result:** apache/kafka, merged 2026-09-01..30: 228 PRs → 119 changes (91 keyless, 1 over 5 people). C2 119/119 pass; C3 31 pass / 88 fail (73 × C3.5 merger is sole reviewer, 15 × C3.4 author merged). README §6 updated with an honest reading ("not a finding against the project").
- **Remaining P6 work (next action):** plant replay cases live. The app seeder uses `buildScenario(fixtures)` in `Avalon/src/lib/scenario.js` over `src/engine/cases.js` (a generated copy; see `Avalon/scripts/`). Add a generated copy `Avalon/src/engine/replay.js`, a "Seed replay data" option in `demoseed.js` / admin Demo data tab, and Verify (compares only C2/C3 because `expected` has only those keys). Put replay issues in a separate project or on avalon-test so they don't change the ~30-change demo run. Then fill README §6 "Still to do".

### 8d. Autonomous test session (21 Nov, evening) — superseded by 8e

Ebuka is away and authorised (in chat, 21 Nov): stop Adobe CC and the Todo-App webpack server (done; webpack had already exited); **deploy to dev only** (prod stays v2.1.0); **commit verified fixes locally, never push** (never commit `assests/`, `tests.txt`, the notes txt, `.env`; no co-author trailer); on the demo site only: click Avalon's own "Allow access" prompt, create test follow-ups / a Confluence workpaper / Rovo chat messages to Avalon Auditor. Not authorised: Reset demo data, deleting fields/issues, push, prod deploy, stopping other agents' processes (Codex/Kiro vitest runs in Optimus, my-kiro-win keep CPU at ~100%; page load ~40 s because of that).

Browser testing: Claude in Chrome (tab group in Ebuka's Chrome). Avalon renders in a cross-origin iframe, so use screenshots + coordinate clicks (read_page can't see inside). Jump-to-change box in the band works for opening a change.

**Checked and passed:** (c') Workpapers preview size 10 seed 2026 = Rovo list exactly (PLAT-33563, 33537, 33569, 33571, 33535, 33517, 33557, 33553, 33515, 33551). Overview numbers (29 tested / 10 / 16 / 3 / 19 need attention). Changes table (tabs, chips, avatars, C1–C4 marks, Emergency tags). Change detail PLAT-33569 and PLAT-33517: hero, fields, evidence chain (equal cards, no broken words), timeline (green / red headline, sequence), PR and deployment cards.

**Bugs found and fixed (uncommitted until verified on dev v6.6.0):**
1. Timeline said "2 h 13 min before approval" while the C1 reason said "2 h 14 min" (2 h 13 min 59 s): `static/main/src/format.js` `formatDuration` floored minutes ≥1 h; now rounds whole minutes like the engine.
2. Evidence chain broken-link label ("Broken link: 1 deployment before approval", 84 px) overflowed its 40 px connector onto the cards: `styles.css` `.ev-link--broken { flex-basis: 92px }`.
3./4. Controls list showed raw account IDs ("C3.5 change approver 60ad301a…") and raw UTC ISO times: new `readableReason(text, names)` + `reasonAccountIds` in `format.js`; `views/ChangeDetail.jsx` shows the readable form with the stored reason word for word in a `title` tooltip, and requests names for IDs found in reasons.
Build OK, app `npm test` 56/56. **Deployed dev v6.6.0 and verified in the browser (PLAT-33517: both "2 h 14 min", label clear of cards; C3.8 shows "Jennifer Evans"). Committed.**

**Still to verify on dev after the deploy:** PLAT-33517 (timeline and reason both "2 h 14 min"; broken-link label clear of cards), PLAT-33569 (C3 reason says "Jennifer Evans", times local with seconds). Then commit: `git add Avalon/static/main/src HANDOFF.md && git commit -m "Change detail: consistent durations, readable reasons, broken-link label fit"`.

**Not yet tested this session (next):** an emergency change detail (e.g. PLAT-33527, amber window headline); Exceptions tab (counts, Accept risk, Export CSV); Runs tab (compare); Run test (expect same 30-row result); Settings page (4 tabs, Health check); Rovo agent repeat of (a)–(e); issue panel on PLAT-33513.

**Known cosmetic, not fixed:** seeded titles carry staging words ("CHG-118: the planted SoD failure", "CHG-131 pattern") — fix = edit `engine/fixtures/cases.mjs` titles + Jira summaries of PLAT-33569/33517 (+ re-run); deployment names include a raw ms seed number ("svc-f32 deploy 1795147393018", from `seedplan.js`); Workpapers sample table C2 column wider than the others.

### 8e. Autonomous test session 2 (21 Nov, ~18:00 local) — READ THIS FIRST

Ebuka asked (chat, 21 Nov): read CLAUDE.md + HANDOFF, continue on your own, use the browser for checks. Same limits as 8d (dev only, commit locally, never push, no Reset demo data).

**Tested and passed on dev:** emergency change PLAT-33527 (amber headline); Exceptions (23 = C1 7 + C2 9 + C3 7; 21 open, 2 follow-up); Export CSV + "Show CSV"; follow-up confirm opens/cancels (not confirmed: no new Jira items); Runs history + Compare (10:00 vs 23:41: "No verdict or evidence changed"); Settings (4 tabs, Health check 9 rows, Demo data shows 32/32 verified, nothing clicked); two Run tests (30 → 10/16/3, ~1 min 18 s); issue panel on PLAT-33513 (all Pass, shows latest run); Rovo "Avalon Auditor" explains PLAT-33527 C1 with verbatim reason, run id and age.

**Bugs found and fixed (deployed dev v6.8.0 → v6.10.0 → v6.11.0; app `npm test` 57/57):**
1. Evidence chain marked an emergency change's early deploy as **"C1 Fail" + red "Broken link"** while C1 passed (C1.5 retro-approval inside 72 h). `EvidenceChain.jsx` now defers to the engine's C1 verdict: excused early deploys are amber (`ev-warn`, `ev-link--warn`, label "Before approval, inside emergency window", chip "C1 Pass"). `Timeline.jsx`: early deploy inside the window is kind `late` (amber), not `bad`. CSS in `styles.css`. Regression checked: PLAT-33517 (non-emergency) still red.
2. **App went blank** on Export CSV: Atlaskit `SectionMessage actions` must be elements, code passed `{key,text,onClick}` objects (throws on render). Also hit: global error banner (`App.jsx`), follow-up confirm (`Exceptions.jsx`), "Workpaper published" (`Workpapers.jsx`). New `components/msgActions.jsx` maps to `SectionMessageAction`. Added `components/ErrorBoundary.jsx` around `<App/>` in `main.jsx` so a render error shows a message, not a blank iframe.
3. Exceptions rows showed raw ISO times and account IDs: `Exceptions.jsx` now uses `readableReason` (stored text in the `title` tooltip) and requests names for IDs in reasons. CSV/workpaper keep stored reasons verbatim (by design).
4. Health check said "Rovo agent and MCP tools: Not available in this version": `src/lib/admin.js` now reports them (ok when a run exists).
5. **Avalon's own follow-ups were read back as work items** of their change (PLAT-33577 appeared in PLAT-33517's chain and changed its evidence hash). `src/lib/changes.js` `linkedWorkItems(issuelinks, changeKey)` + `isOwnFollowUp` skip linked issues whose summary is `C<n> exception on <changeKey>: …` (the summary `followUpIssue` writes). Test added in `test/changes.test.mjs`. Verified: hash back to `54b0ca97…`.
6. Transient "ACK timeout: no ACK received for invoke within 10000ms" banner after a run (busy PC). `static/main/src/api.js` `call` retries once on ACK timeout for read-only resolvers only (writes never retried).

**Not bugs / notes:** Workpaper "Modified after publishing, version 1 → 2" is real: v2 (00:36 UTC, Ebuka's account) was saved from the Confluence editor (typed word "bigge", markup 51 kB → 80 kB). The integrity check works. Rovo lists **two "Avalon Auditor" agents** because dev is installed in both the Jira and Confluence contexts of the demo site; in the video pick the first. Issue panel date format ("11/21/2026, 5:58:00 PM") differs from the main page ("Nov 21, 2026") — cosmetic.

**Still open (unchanged from 8d):** seeded titles with staging words; deployment names with raw ms seed ("svc-f09 deploy 1795147393018"); Workpapers sample table C2 column width; P6 live replay seeding; P3/P5/P7 (Ebuka).

**Next action:** verify v6.11.0 loads (ACK retry is invisible unless the PC stalls), then pick from "Still open": rename staging words in fixture titles (`engine/fixtures/cases.mjs` → `npm run sync-engine` → Jira summaries need reseed, which needs Ebuka's OK for Reset) or the P6 live replay plan in 8c.

### 8f. Session 3 (21 Nov, ~18:30 local)

- Verified dev v6.11.0 loads (ACK retry invisible; one load stalled ~30 s on Jira's skeleton = the PC, §8b).
- **Workpapers sample table column widths fixed** (`views/Workpapers.jsx` `SamplePreview`: head cells get `width` %: # 4, Change 46, C1–C4 10 each, Verdict 10). Deployed **dev v6.12.0**, checked in the browser: C1–C4 and Verdict now equal.
- **Staging words removed from fixture titles** (`engine/fixtures/cases.mjs`: F03 "(CHG-131 pattern)", F20 "(spike shape)", F32 "(CHG-118: the planted SoD failure)", F24 "approved by bob" → "approved by a peer"); `npm run fixtures` regenerated `engine/results/fixtures-results.{md,json}`; `npm run sync-engine` updated `Avalon/src/engine/cases.js`.
- **Deployment names no longer show the ms seed**: `seed.js` `deploymentRecord` takes `ordinal`, `seedplan.js` passes `n + 1` → "svc-f32 deploy 1". `seq` still drives ids/URLs/sequence numbers.
- Tests: engine 55/55 (fixtures 43/43), app 57/57. The title and deploy-name changes are **not deployed** (seed code only) and reach Jira only on a **Reset + reseed, which needs Ebuka's OK**.
- Committed with Ebuka's OK: `Avalon/static/main/src/views/Workpapers.jsx`, `Avalon/src/lib/seed.js`, `Avalon/src/lib/seedplan.js`, `Avalon/src/engine/cases.js`, `engine/fixtures/cases.mjs`, `engine/results/fixtures-results.{md,json}`, `HANDOFF.md`. Suggested message: "Equal sample-table columns; drop staging words from titles and seed numbers from deploy names".
- **Ebuka's decisions (21 Nov):** commit locally ✔ (done, see git log); **no reseed now**: reseed before recording the video (deploy dev, Reset demo data, reseed, Verify 32/32); **P6 live seeding skipped**: README §6 offline replay stands as the P6 evidence.
- **Next action:** README work (fill pending sections as P3/P5/P7 land), then demo-video prep. Before recording: reseed so titles/deploy names are clean.
- README §6: "Still to do" (live seeding) replaced with an "Offline only" note, since live P6 is skipped. **Uncommitted** (README.md, HANDOFF.md).
- **P3/P7 kits written (uncommitted):** `docs/p3-time-trial.md` (sample selection, manual C1–C4 checklist, Avalon steps, timing sheet, fairness notes) and `docs/p7-outreach.md` (where to find reviewers on X/ISACA Engage/LinkedIn, public post, DM, follow-up, review questions, quoting rules). Ebuka knows no practitioners; the plan is a public call (opt-in) plus a 6–8 person shortlist he builds himself on X. The X search can't run from here: the agent-reach twitter channel isn't added and X requires login. Claude never posts or DMs.
- **P5 kit written (uncommitted):** `docs/p5-mcp-session.md`. Per the Forge docs (29 Oct 2026), external exposure is set in admin.atlassian.com: Apps → Sites → site → Connected apps → Avalon → Tools. The endpoint is `https://mcp.atlassian.com/forge/5fd1f336-e698-4ba0-a37f-37e30398389b`, with OAuth 2.1. A dev install works. Ebuka: toggle, `claude mcp add`, `/mcp` auth, record. Note: developer.atlassian.com is blocked for WebFetch; read it in Chrome instead.

### 8g. Status and plan at session end (21 Nov 2026) — READ THIS FIRST

- **Commits (local, not pushed):**
  - `febe08c`: equal sample-table columns; titles and deploy names cleaned.
  - `654f549`: P3/P5/P7 kits; README §6 marked offline only.
- **Deployed:** dev **v6.12.0** (demo site); prod still **v2.1.0** (avalon-test).
- **Status against "done" (§1):**
  - Done: engine and fixtures (43/43, engine 55/55, app 57/57); UI per I3/I4, browser-tested; Rovo agent; README P1, P2, P4, P6, P8.
  - Open:
    - prod redeploy and recheck on the second site (prod is far behind dev);
    - P4 wording check against the other tool's current docs (before 17 Dec);
    - P3, P5, P7 (Ebuka; kits in `docs/`);
    - video;
    - Devpost;
    - push the repo (ask first).
- **Ordered plan:**
  1. Ebuka posts the P7 call by **1 Dec** (`docs/p7-outreach.md`).
  2. Claude checks the P4 wording (WebSearch; read developer.atlassian.com in Chrome, because WebFetch is blocked there).
  3. ~1–5 Dec: with Ebuka's OK, Reset demo data and reseed on dev, then Verify 32/32. After that, Ebuka does P3 (`docs/p3-time-trial.md`) and P5 (`docs/p5-mcp-session.md`; Claude makes the `test_change` call live).
  4. ~8–12 Dec, with Ebuka's OK: prod deploy (`forge deploy -e production`; scope changes need `--approve MAJOR_VERSION_RULE`), reinstall/upgrade on avalon-test, Verify. Claude fills README §3/§5/§7 from Ebuka's results.
  5. ~12–17 Dec: Claude writes the video script; Ebuka records (under 5 min, no third-party names or logos).
  6. By 19 Dec: Claude drafts the Devpost text; push (ask first); submit. Deadline: 21 Dec 21:00 WAT.
- **Exact next action:** Claude checks the P4 wording (step 2) and asks Ebuka whether the P7 post is out.

### 8h. Session 30 Nov 2026: deadline moved to 4 Dec — READ THIS FIRST

- **New hard deadline (Ebuka): everything done by 4 Dec 2026.** Plan: 30 Nov deploy/reseed/prod + P7 post + P5 toggle; 1 Dec P3 + P5 recording, video script, README; 2 Dec video record/upload, Devpost draft; 3 Dec push + submit.
- **Ebuka approved (chat, 30 Nov):** reset+reseed dev, prod deploy, push to GitHub (`ChukwuebukaHenrey/Avalon`). Commits: a commit attempt was blocked by the permission classifier; ask Ebuka before committing.
- **Forge login:** old API token expired. Ebuka made a scoped token (app = Forge, default scopes, expires 31 May 2027) and ran `forge login` in a separate PowerShell (the `!` prompt is non-TTY). Forge CLI 15.1.0 (16.0.0 available; not upgraded on purpose).
- **Reseed done on dev:** Reset → Seed (tag `avalon-seed-1796037155679`, 32 of 34 submitted; F06/F08 skipped as always) → **Verify 32/32 matched**. Run test: 29 tested / 10 pass / 16 fail / 3 insufficient (30 in scope).
- **New keys (PLAT):** F32 SoD "CHG-118 Change approver is also the sole PR approver" = **PLAT-33635**; F03 "CHG-131 Deployed 2 h 14 min before the change was approved" = **PLAT-33583**; clean change CHG-101 = PLAT-33579; emergency 24 h = PLAT-33593; 96 h = PLAT-33595; self-approval = PLAT-33607; service-account approval = PLAT-33617.
- **`app.rovo` added to `Avalon/manifest.yml`** (tag `avalon`, description, keywords). Forge docs (Rovo MCP, updated 24 Nov): from 5 Jan 2027 apps with `rovo:mcp` must define it or deploys are blocked. `forge lint` clean.
- **Deployed:** dev v6.13.0 (then redeployed with app.rovo); **prod v2.2.0** (avalon-test Jira + Confluence show Up-to-date, minor version auto-upgrade). Not yet: Verify on avalon-test with v2.2.0.
- **P5 MCP:** the admin switch is NOT a "Tools" tab (docs outdated): Avalon app details → Details tab → scroll to bottom → TOOLS → "Expose tools to MCP-compatible apps" → **Enable tools**. Link: https://admin.atlassian.com/s/530de97c-0a4f-47c3-8a27-9a5c9f089876/user-connected-apps/X8E1VNdfkArLZNYJ0a28m7EtXXom3wYJ/details?product=jira (org 44110ee0-6a70-482d-864c-7afb21dc607a, site 530de97c-0a4f-47c3-8a27-9a5c9f089876). Ebuka ran `claude mcp add --transport http avalon https://mcp.atlassian.com/forge/5fd1f336-e698-4ba0-a37f-37e30398389b` (local scope, project C:/Users/ADMIN/Avalon); still to do: Enable tools (unconfirmed), restart Claude Code, `/mcp` auth.
- **P7:** X thread, LinkedIn and ISACA Engage texts given in chat (ask for replies by Wed 3 Dec). Ebuka posting 30 Nov. Workpaper PDF still to produce (publish a workpaper on dev, Confluence ••• → Export → PDF).
- **Admin page URL (dev):** https://one-atlas-cznl.atlassian.net/jira/settings/apps/5fd1f336-e698-4ba0-a37f-37e30398389b/1e6f5f5f-8b70-451a-817c-e986cc683aed ; main page: same path under `/jira/apps/`.
- **Next actions:** (1) publish a workpaper on dev and export the PDF for P7; (2) Verify on avalon-test (prod v2.2.0); (3) once Ebuka has done /mcp auth, call `test_change` PLAT-33635 live; (4) P3 with Ebuka; (5) video script; (6) README §3/§5/§7; (7) Devpost text; (8) push + submit.
- **Workpaper published (30 Nov, dev):** sample 10 of 29, seed 2026, space ITO, run of 30 Nov 12:17 local. Page: https://one-atlas-cznl.atlassian.net/wiki/spaces/ITO/pages/5799938 . Integrity "Unchanged since publishing": do not edit it. Sample = PLAT-33639, 33625, 33623, 33579, 33585, 33617, 33609, 33591, 33627, 33607. Ebuka exports the PDF (••• → Export → PDF) as `Avalon-sample-workpaper.pdf` for P7. Dev redeployed with app.rovo after the run.

### 8i. P5 blocker found (30 Nov, late) — READ THIS FIRST, it is the exact next action

- **MCP connected:** Ebuka enabled tools on BOTH dev installs on one-atlas-cznl (Jira and Confluence) and authenticated `/mcp` (server `avalon`, local scope). Tools appear in Claude Code as `mcp__avalon__test_change_development`, `..._sample_population_development`, `..._get_exceptions_development`. With only the Jira install enabled, `claude mcp get avalon` said "App … is not allowed to expose its tools over the external MCP endpoint on this site" → the endpoint uses the **Confluence installation**.
- **Blocker:** MCP calls run in the Confluence installation, whose Forge SQL is separate and empty. `test_change PLAT-33635` → `found:false, "no stored result"`; `sample_population Q4 2026` → "No finished Avalon run". All runs live in the Jira installation's storage. Judges install Jira + Confluence per INSTALL.md §3, so they'd hit the same thing. (One `v003_run_changes_title` migration error was a race: two parallel MCP calls on a fresh DB; retry was fine. Optional hardening: make `ensureSchema` tolerate "duplicate column".)
- **Planned fix (needs Ebuka OK; major version):** convert to ONE multi-product installation via Forge **App compatibility** (Jira required, Confluence optional/connected), per Rovo MCP docs "Data access": "To enable your tools to access data from multiple Atlassian apps, configure your app to support multiple Atlassian apps. See App compatibility." Steps: read https://developer.atlassian.com/platform/forge/manifest-reference/ (App compatibility) and "Migrating a Forge app to support multiple Atlassian apps" in Chrome (WebFetch is blocked there); edit `Avalon/manifest.yml`; check that `confluence.js` `api.asUser().requestConfluence` works from the Jira-installed app; `forge deploy -e development` (likely `--approve MAJOR_VERSION_RULE`), `forge uninstall` the dev Confluence installation (d884b642-…) after confirming, `forge install --upgrade --confirm-scopes`; then retest: workpaper publish, Rovo agent, MCP `test_change PLAT-33635` (expect C3 fail, reason C3.5). Then prod deploy + avalon-test (also has separate Jira 6856ef84 + Confluence 8c28e4a5 installs) and update INSTALL.md §3 (single install) and docs/p5-mcp-session.md (switch is at bottom of Details tab; enable on the install the endpoint uses).
- **Fallback if compatibility can't be done by 2 Dec:** keep two installs; for the P5 recording, show the Rovo agent in Jira (works) and state in README §5 that external MCP reads the Confluence installation's storage (known limit), or record MCP on a site where only Jira is installed (then workpaper publish won't work there).
- **Uncommitted:** this section; `docs/p7-outreach.md` (Ebuka's own edits, not reviewed).
- **Still pending after the fix:** Verify on avalon-test (prod v2.2.0); P3 (Ebuka); video script; README §3/§5/§7; Devpost; push + submit by 3 Dec. Ebuka exports workpaper PDF from https://one-atlas-cznl.atlassian.net/wiki/spaces/ITO/pages/5799938 for P7.

### 8j. P5 blocker fixed on dev (30 Nov, night) — READ THIS FIRST, overrides 8i

- **Done (Ebuka approved uninstalling both Confluence installs):** added `app.compatibility` (jira required, confluence optional) to `Avalon/manifest.yml`. Docs: "Migrating a Forge app to support multiple Atlassian apps" + "App compatibility": the installation ID is shared, so Forge storage/SQL is shared; minor version unless scopes change; deploy is refused while any env has an install in the non-required app.
- Uninstalled dev Confluence install d884b642 (CLI `forge uninstall -i <id> --non-interactive`). Deployed **dev v6.15.0**. `forge install -e development -s one-atlas-cznl.atlassian.net -p Confluence --non-interactive --confirm-scopes` → dev is now ONE install **f85318dc** (Jira required + Confluence connected).
- **Verified via MCP (no re-enable needed):** `test_change PLAT-33635` → C3 fail, "C3.5 change approver … is also the only independent reviewer of #F32-pr-1" (run-1796037415056). `sample_population Q4 2026 n=10 seed=2026` → exactly the published workpaper sample (PLAT-33639 … 33607), tested population 29. P5 can now be recorded.
- **Blocker (prod):** `forge uninstall` of prod Confluence install **8c28e4a5** on avalon-test fails: "Principal has insufficient permissions" (token/account lacks admin there). `forge deploy -e production` is refused until it is gone. **Ebuka:** uninstall Avalon from Confluence on avalon-test (admin.atlassian.com → avalon-test → Connected apps → Avalon → Confluence → Uninstall, or Confluence ⚙ → Manage apps). Then Claude: `forge deploy -e production --non-interactive`, `forge install -e production -s avalon-test.atlassian.net -p Confluence --non-interactive --confirm-scopes`, Verify on avalon-test, check workpaper publish there.
- **Not yet retested on dev after the change:** workpaper publish from the Avalon page (Confluence calls now from the shared install) and the Rovo agent. Do this in Chrome before recording.
- **Docs updated (uncommitted):** INSTALL.md §3 (connect Confluence as optional app, shared data; confirm the sharing-link wording on avalon-test), docs/p5-mcp-session.md (Enable tools location; single install). Also uncommitted: manifest, this section, `docs/p7-outreach.md` (Ebuka's edits).
- **Optional hardening:** `ensureSchema` tolerate "duplicate column" race (8i).
- **Next actions:** (1) Ebuka removes prod Confluence install → prod deploy + reconnect + Verify; (2) retest workpaper publish + Rovo on dev; (3) P5 recording; (4) P3; (5) video script; (6) README §3/§5/§7; (7) Devpost; (8) commit (ask) + push + submit by 3 Dec.

### 8k. Prod moved to a NEW Forge app (30 Nov, night) — READ THIS FIRST, overrides 8j's prod blocker

- avalon-test's admin account can't be found (not [second-site admin account], not Ebuka's main account), so old prod install 8c28e4a5 can't be removed and the OLD app's production can never be deployed again. Ebuka chose (chat): new app ID for prod, keep dev on the old app.
- **Two apps now (both named "Avalon", developer space Ebukalabs 8063579b-…):**
  - OLD `5fd1f336-e698-4ba0-a37f-37e30398389b`: **dev only** (demo site one-atlas-cznl, single install f85318dc, all runs, workpaper, MCP P5 endpoint `https://mcp.atlassian.com/forge/5fd1f336-…`). Its prod v2.2.0 stays frozen on avalon-test (abandoned). Ebuka should turn OFF sharing for it (console → old Avalon → Distribution).
  - NEW `605fcb48-331c-4525-94a3-744bdee82629`: **production** (judges). Deployed prod 2.0.0 with app.compatibility. Distribution: https://developer.atlassian.com/console/myapps/605fcb48-331c-4525-94a3-744bdee82629/manage/distribution . Judges' MCP endpoint will be `https://mcp.atlassian.com/forge/605fcb48-331c-4525-94a3-744bdee82629`.
- `Avalon/manifest.yml` keeps the OLD id. Prod deploys ONLY via `bash Avalon/scripts/deploy-prod.sh` (swaps id in, `forge deploy -e production`, always restores). Other prod commands: `bash scripts/deploy-prod.sh install list` etc. (args replace "deploy"). Never install both apps on the same site.
- `forge register` rewraps manifest YAML; restored from backup, so the manifest diff is only the compatibility block.
- **Next (Ebuka):** enable sharing on the NEW app, copy the install link; on a fresh site with Jira + Confluence (candidate: [a spare site], admin [second-site admin account], has no Avalon install; uninstall "Avalon Spike" there first) follow INSTALL.md word for word: 6 users, company-managed PLAT, install Jira then connect Confluence via the same link, Seed, Verify (expect 32/32), Run test, Publish, Rovo, MCP. Report deviations; Claude fixes INSTALL.md.
- Then: README §3/§5/§7 (new MCP URL, P5 recorded on dev app), P3, video, Devpost, commit (ask) + push + submit by 3 Dec.

### 8l. avalon-judge clean install PASSED (30 Nov, ~21:20 UTC)

- New site **avalon-judge.atlassian.net** (Ebuka's main account is admin; Jira + Confluence both switched to Free; 6 users via plus-addresses Ebuka keeps; company-managed PLAT). Installed NEW app from its sharing link, Jira then Confluence → one install **61bf4e93** (Jira required + Confluence). Ebuka still to turn OFF sharing on the old app.
- Seed: tag avalon-seed-1796068722518, 32/34 submitted (F06, F08 skipped as always; field customfield_10044). **Verify 32/32.** Run test: **29 tested / 10 pass / 16 fail / 3 insufficient** = same as dev.
- Bug found and fixed: publish list was empty because `listSpaces` filtered `type=global`; new team-managed Confluence spaces aren't global. Now lists all current non-personal spaces (`src/lib/confluence.js`). Tests 57/57. Deployed dev and **prod 2.1.0** (`scripts/deploy-prod.sh`; first try hit ETIMEDOUT, retry OK). INSTALL.md §2 step 3 added (create a Confluence space).
- **Workpaper published on prod via shared install:** https://avalon-judge.atlassian.net/wiki/spaces/SD/pages/851970 (space SD, auto-generated seed 79662046, not 2026). The ITO space Ebuka created didn't appear in the list (unexplained; SD did); not blocking.
- Still to check on avalon-judge: Rovo agent; MCP on the new app (optional — P5 is recorded on dev). Then README §3/§5/§7 (new app id/MCP URL `https://mcp.atlassian.com/forge/605fcb48-331c-4525-94a3-744bdee82629`), P3, video, Devpost, commit (ask) + push + submit by 3 Dec.
- **30 Nov, later:** Ebuka turned OFF sharing on the old app (5fd1f336). P7 outreach messages SENT (30 Nov); replies requested by Wed 3 Dec — quote only with permission, into README §7.

### 8m. Wrap-up writing (30 Nov, late) — exact next actions

- Committed 0290655 (shared install, prod app, spaces fix). Uncommitted since: README §5 filled (live MCP results, no product names) + clean-install line under "Try it"; `docs/video-script.md` (7 beats, ~4:30, record on demo site, hide MCP client name); `docs/devpost.md` (draft; Ebuka writes "What we learned"; fill YouTube link, install link, repo URL); this section. `docs/p7-outreach.md` = Ebuka's edits, never committed.
- Rovo not available on avalon-judge (Free plan); proven on demo site. Judges' test sites have Rovo per Codegeist staff (brief line 203).
- Remaining, recordings last: (1) Ebuka sends install link of new app → put in README "Try it" + Devpost; (2) P3 time trial → README §3; (3) P7 replies (by 3 Dec) → README §7; (4) P5 recording → link in README §5; (5) video per script → YouTube → README + Devpost; (6) commit (ask) + push to ChukwuebukaHenrey/Avalon (approved 30 Nov) + submit by 3 Dec.

### 8n. Audit fixes (1 Dec 2026) — READ THIS FIRST, overrides 8m's order

An independent audit was written to `docs/audit-2026-11-30.md`. Ebuka said: carry out the fixes, stop only for approvals. Done, all **uncommitted** (ask Ebuka before committing):

- **Permission filter (finding 4):** new `Avalon/src/lib/access.js` (`visibleKeys` via asUser `POST /rest/api/3/issue/bulkfetch`, `canView`, `visibleTable`, `keepVisible`, `redactRows`, `isJiraAdmin`). Applied in `src/resolvers/index.js` (bootstrap, runTable, runGet, runChange, changeLatest with a payload key, exceptionsGet/Csv, followUpCreate, samplePreview), `src/lib/agent.js` (test_change → "no stored result" when hidden; get_exceptions filtered + `hiddenFromYou`; sample redacted; create_followups filtered), and `workpapers.js` (publish refused if the publisher can't view every change). The page shows a "Some results are hidden from you" banner (`App.jsx`). Fails closed. Live: MCP test_change/sample work on dev.
- **Admin-only:** demoSetup/Probe/Seed/Verify/Reset (+ new demoReview, demoReviewState) go through `adminOnly` (module key = admin page). Risk accept/reopen needs Jira ADMINISTER (`followups.js updateException`); the workpaper prints "Risk accepted by <name>".
- **Seed log:** migration `v007_create_sample_draws`; every preview (page, agent) and publish is logged; the workpaper Sampling table has "Samples drawn from this run before publishing: N (seeds: …)". Verified on a published page.
- **ensureSchema** retries once on "duplicate column / already exists" races.
- **Seed preflight:** `initSeed` stops before creating anything if fewer than 6 real users.
- **Changed-evidence demo:** Settings → Demo data → "Request changes on F01" / "Restore approval" (`demoseed.js reviewDemo`, pure `seedplan.js reviewDemoSpec`). **Verified live on dev:** flip → run → 9/17/3, PLAT-33579 C2 fail ("no approval from a non-author"); Runs → Compare shows only "PLAT-33579 Pass → Fail · C2 changed; evidence changed"; restore → Verify 32/32 → run 10/16/3.
- **Bug fixed:** backend `displayNames` used route`` with a string query (escaped `&`/`=`), so workpapers and MCP showed raw account IDs. Now URLSearchParams; MCP shows "Alana Grant"/"Jennifer Evans". **The 30 Nov workpaper (ITO page 5799938) still shows IDs. For the P7 PDF, republish (seed 2026, size 10) and export the new page.**
- **Docs:** README (C4 wording, permissions, changed evidence, limits, counts engine 55/55 app 63/63; removed the false "cross-checked against Jira's deployment count"), `docs/devpost.md` (bonus → **Best Teamwork Graph Integration**, claims toned down), `docs/video-script.md` (new beat 3b changed evidence; "try it on demo data"), `INSTALL.md` (preflight, changed-evidence step).
- **Deployed:** dev **v6.18.0**, prod **2.2.0** (new app 605fcb48 via `scripts/deploy-prod.sh`; manifest id restored). avalon-judge run on prod: 29 / 10 / 16 / 3.
- Tests: app 63/63, engine 55/55, `forge lint` clean. Dev demo state is clean (F01 restored; newest dev run 10/16/3; a test workpaper was published to ITO on 1 Dec, page 6193154).
- **Not done (by choice):** live C4 orphan detection (JQL unverified); per-change Retest button.

**Next actions:** (1) Ebuka approves the commit; (2) Ebuka confirms the bonus choice (TWG) in Devpost; (3) republish the workpaper for the P7 PDF; (4) P3; (5) record the video per the script (incl. beat 3b); (6) README §3/§5/§7; (7) push + submit by 3 Dec.

### 8o. Live C4 orphan deployments (1 Dec 2026) — READ THIS FIRST

- **Check:** JQL `deploymentEnvironmentType IS NOT EMPTY` finds work items with deployments (the `= production` value filter returns nothing, so environment and time come from TWG).
- **Built:** `Avalon/src/lib/orphans.js` (candidate JQL, `linkedKeys`, `inPeriod`, `evaluateUntraced` via the engine's `evaluateDeployment`, `summarizeDeployments`, `findCandidates`, `changeRecordsAmong` with per-key fallback, `workItemDeployments`); `twg.js` exports `DEPLOYMENT_SELECTION`; store migrations `v008_create_run_deployments`, `v009_runs_deploy_json` + `createDeploymentCandidates`/`nextPendingDeployments`/`saveDeploymentCandidate`/`runDeployments`; runner: candidates snapshotted at `startRun`, evaluated in `runStep` after the changes, run finishes when both are done, `getRunDeployments`, `getRunTable().deployments`; setting `deploymentScopeJql` (default `labels = avalon-demo`; field on Scope tab); UI: Overview tile (live count), Exceptions card, RunProgress phase text; workpaper section "Production deployments with no change record (C4)" + new limitation; `get_exceptions` returns `orphanDeployments`; permission filter covers orphan rows; publish needs view of orphan work items too. Tests `test/orphans.test.mjs` + workpaper test; app **69/69**.
- **Bug found + fixed:** first load after deploy failed "Failed to execute migration with name v009_runs_deploy_json" (parallel cold calls); `ensureSchema` now also retries on Forge's wrapper message, after 1 s.
- **Verified live:** dev v6.20.0: tile 1 orphan, 32 checked; Exceptions shows PLAT-33641 svc-f39 deploy 1, production, Fail; MCP `get_exceptions` returns it (30 traced). Prod 2.3.0 on avalon-judge: tile shows 1.
- Docs updated: README, Devpost, video script (beat 2), INSTALL §5, audit status.
- **Uncommitted** at time of writing; next actions as in 8n (republish workpaper for P7, P3, video, README §3/§5/§7, push + submit).

### 8p. 1 Dec, later
- Republished the P7 workpaper on dev: https://one-atlas-cznl.atlassian.net/wiki/spaces/ITO/pages/6258690 (size 10, seed 2026; names shown; C4 orphan section). Do not edit it. Ebuka exports the PDF.
- Scope line without "ORDER BY" deployed (dev, prod) and pushed as 481918c. Pushed history was redacted of a third-party email before the first push; local branch `backup/pre-redact-2026-12-01` still holds it: never push it, delete when happy.
- Next: Ebuka does P3 and records the video; Claude fills README §3/§5/§7 and Devpost fields (Ebuka submits).
