# Handoff: Avalon (Codegeist 2026), after the TWG spike and the engine

Written 18 Nov 2026, updated 19:00 UTC. Assume no conversation history. Read this file, then `assests/Codegeist 2026 — Idea Research & Recommendation.md` (the research brief; section I overrides earlier sections). Also follow the working rules in `read as soon as you finish opus.txt`: use the cheapest capable model, keep output concise, and write a new handoff at about 150k tokens of context.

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
| 6 | **TWG from inside a Rovo action fails**: "User is not permitted to query this organization" (`/graphStore/cypherQueryV2` null). Same user, ARI and query work from the UI resolver. Ruled out: a wrong ARI or cloudId (logged and correct) and a missing `read:chat:rovo` (added in dev v3; no change). | SPIKE-RESULTS §3 |
| 7 | Control rules v0.1 confirmed by Ebuka: strict C3 (sole independent reviewer = approver fails), `changesRequestedBlocks: true`, `countFailedDeployments: true`. Real app on Node 22 + stable `@forge/*`. | `engine/CONTROLS.md` |
| 8 | Engine: 40/40 fixtures agree, `npm test` 45/45, 8/8 mutations caught. | `engine/results/fixtures-results.md` |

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

1. **Staff answer** on TWG inside actions: post `spike/logs/STAFF-QUESTION.md` to the developer community (Codegeist category). Ebuka posts it.
2. **Late identities:** re-query PLAT-33510 on the spike page about 24 h after 12:49 UTC on 18 Nov. Do identities ever appear?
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
2. Data access layer:
   - change records (JSM change type or JQL) with approval source (b) = "Approved by" field + transition time;
   - linked work items;
   - TWG PRs and deployments, plus the devinfo read-back for identities;
   - deployment count cross-check;
   - errors → `evidence.errors`.
3. Demo seeder: 40 changes mirroring the fixtures, idempotent by seed tag, with Reset.
4. Page-driven batched run (10–20 changes per resolver call) and Forge SQL (runs, results, population snapshot, input hashes).
5. Custom UI global page per brief I3/I4 (Atlaskit + tokens, yellow/black accent), issue panel, admin settings (UI Kit).
6. Confluence workpaper with seeded sampling and an integrity hash.
7. Rovo agent and GET actions, and `rovo:mcp` (`test_change`, `sample_population`, `get_exceptions`), all **reading stored results**.
8. Production deploy, then a clean install from the link on the second site, following the written instructions word for word.
9. Proofs:
   - P2 mapping, P3 time trial, P5 MCP session, P6 real-data replay;
   - **P7 practitioner outreach: send by 1 Dec.**
10. README evidence sections 1–8, then the video, then Devpost by 21 Dec.

**Exact next action:** step 2 (data access layer) in `Avalon/src/lib/`. Step 1 was committed. Commits: never add a Co-Authored-By or Claude line (Ebuka's rule); ask before committing. The dashboard mockup PNGs in `assests/` and the txt note are deliberately left uncommitted (unreferenced).
