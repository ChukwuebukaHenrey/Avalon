# Handoff: Avalon (Codegeist 2026), after the TWG spike and the engine

Written 18 Nov 2026, ~15:30 UTC. Assume no conversation history. Read this file, then `assests/Codegeist 2026 — Idea Research & Recommendation.md` (the research brief; section I overrides earlier sections). Also follow the working rules in `read as soon as you finish opus.txt`: use the cheapest capable model, keep output concise, and write a new handoff at about 150k tokens of context.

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

## 5. Open items and blockers (need Ebuka, in the browser)

**Update, 18 Nov later:**

- Sharing link (Jira) obtained.
- The production install from the link on a **second site** (a fresh free Jira site, second account) works. SCRUM-5 returned 3 PRs, 6 reviewer statuses and 1 deployment through TWG in 7 s. Items 2 and 3 below are **done**.
- The Confluence install was removed.
- Seeder fixes from this test: it pads missing users with synthetic `avalon-demo-*` identities (fresh sites have one user), and it falls back to the first project when the typed key is missing. Carry both into the real seeder.
- The first agent test went to the default Rovo agent (`assests/fp.png`), so item 1 is still open: pick "Avalon Spike" in the agent picker.

1. **Rovo agent test (dev).** Ask Rovo Chat → Avalon Spike: "What evidence is linked to PLAT-33511?". This checks whether asUser TWG works inside an action invocation. If the action throws, nothing is logged with the `AVALON_SPIKE` prefix; read raw `forge logs`.
2. **Sharing link.** Enable sharing at https://developer.atlassian.com/console/myapps/d5a062e1-e206-46e7-af7a-955d63434bc5/manage/distribution.
3. **Second site.** A friend's demo site or a free developer site. Install from the link as an admin; record any warnings for `rovo:agent` / `rovo:mcp`; seed and query there.
4. **Late identities.** Re-query PLAT-33510 at about +4 h and +24 h (Query button on the spike page).
5. ~~Confirm the control rules~~ **Confirmed 18 Nov: strict C3, strict C1/C2 defaults. Real app: Node 22 + stable @forge packages.**
6. **Commit.** Not done; Ebuka hasn't asked. Suggest committing `.gitignore`, `.env.example`, `spike/`, `engine/` and `HANDOFF.md`. Never commit `.env`. Ask before committing.

Failed or abandoned approaches:

- `forge register` without a Developer Space hangs, so a space was created in the browser.
- Running `forge lint` with a fake UUID fails ("app could not be found").
- Email-only dev-info identities are discarded by Jira.

## 6. Remaining work, in order

1. Close the spike: items 5.1–5.4, then finish `spike/logs/SPIKE-RESULTS.md` sections 3–4 and tick the decision box.
2. Choose the build home. Recommended: build the real app in `Avalon/` (app `5fd1f336-…`). Switch it to `nodejs22.x` and stable `@forge/*` versions (8.5.0 api, 7.3.0 bridge, 12.5.0 react, 2.0.2 resolver), unless Ebuka wants Node 24. Import `engine/src/evaluate.js`, and port `spike/src/twg.js` + `seed.js`.
3. Data access layer:
   - change records (JSM change type or JQL) with approval source (b) = "Approved by" field + transition time;
   - linked work items;
   - TWG PRs/deployments, plus the devinfo read-back for identities;
   - deployment count cross-check;
   - errors → `evidence.errors`.
4. Demo seeder: 40 changes mirroring the fixtures, idempotent via a seed tag, with Reset.
5. Page-driven batched run (10–20 changes per resolver call) and Forge SQL storage (runs, results, population snapshot, input hashes).
6. Custom UI global page per brief I3/I4 (Atlaskit + tokens, yellow/black brand accent), issue panel, admin settings (UI Kit).
7. Confluence workpaper with seeded sampling and an integrity hash.
8. Rovo agent + GET actions, and `rovo:mcp` with `test_change`, `sample_population` and `get_exceptions`.
9. Production deploy and clean install from the link on a fresh site; follow the written instructions word for word.
10. Proofs:
    - P2 control mapping, P3 time trial, P5 MCP session, P6 real-data replay;
    - P7 practitioner outreach: **send by 1 Dec**.
11. README evidence sections 1–8, then video, then Devpost by 21 Dec.

**Exact next action:** ask Ebuka for items 5.1–5.3 (agent test result, sharing link, second-site details) and 5.5 (rule sign-off). While waiting, start step 2 (prepare `Avalon/` as the real app), after confirming the Node 22 vs 24 choice.
