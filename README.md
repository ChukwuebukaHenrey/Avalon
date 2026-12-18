# Avalon

**Avalon tests every production change in a period against four change-management controls, then publishes an auditor-ready workpaper to Confluence.** It is a Forge app for Jira and Confluence, with a Rovo agent and MCP tools. A rules engine decides the verdicts, with no AI model, so the same evidence always gives the same answer.

| Control | Test |
| --- | --- |
| **C1** | The change was approved before its first production deployment. Emergency changes must be retro-approved within 72 h. |
| **C2** | Every merged pull request was approved by someone other than its author. |
| **C3** | Segregation of duties: the change approver didn't build the change and wasn't its only reviewer. |
| **C4** | Every production deployment traces back to a change record: per change, its deployments trace to it; per deployment, a production deployment on an in-scope work item with no linked change record fails (an orphan). |

Each control gets one of four verdicts per change: `pass`, `fail`, `insufficient` (the evidence is missing or hidden, and this is **never reported as pass**) or `not_applicable`. The full rules are in [`engine/CONTROLS.md`](engine/CONTROLS.md).

**Try it:** [`INSTALL.md`](INSTALL.md) installs the app from its sharing link and seeds synthetic demo data in about 15 minutes. The steps were checked on a fresh site on Free plans on 30 Nov 2026: Seed and Verify matched 32 of 32 scenarios, and the run tested 29 changes (10 pass, 16 fail, 3 insufficient), the same as on the demo site.

## Release integrity (feature branch)

Did the approved version actually go live? In a fresh demo seed, open **CHG-102**
after running the quarter. All four original controls pass. The first production
deployment matches the approved commit. A recorded push separates it from the
second deployment, which uses a different commit. The warning is advisory.

**Synthetic demo data** supplies the release snapshot, commit IDs, deployment
receipts and push. The seeder binds them to a Jira approval history event and
the deployment URLs it submits. The reader matches those URLs against the
returned graph nodes for the seeded work item. Real provider commits are not
collected. Missing or ambiguous evidence is **Unverified**. Old runs without
the advisory are **Not evaluated**.

The stored finding appears in the change view, run comparisons, workpaper and
`test_change`. When a mismatch is present, the workpaper also includes C1
failures across the run without changing the random sample. See the
[verification procedure](docs/release-integrity.md) before recording or deploying.

## How it works

1. **Population.** Avalon finds every change record in the period whose linked work items reached a production environment.
2. **Evidence.** For each change, it reads the linked pull requests (author, reviewers, review status) and deployments through the **Teamwork Graph**, as the signed-in user. Missing, hidden or unreadable evidence makes the verdict `insufficient`. The approval comes from the change record.
3. **Verdict.** A pure, deterministic `evaluate()` applies C1–C4. Each verdict carries a reason, such as "deployed to production 2 h 14 min before the change was approved".
4. **Sample and workpaper.** Avalon draws a reproducible sample (the seed plus a snapshot of the population) and publishes a Confluence workpaper with the exceptions and a content hash. If anyone edits the page later, Avalon reports it as modified.
5. **Agent and MCP.** The *Avalon Auditor* Rovo agent and three MCP tools (`test_change`, `sample_population`, `get_exceptions`) read the stored results. They quote verdicts but can't change them.
6. **Orphan deployments (C4).** Each run also finds the work items in the deployment scope (a JQL setting) that have deployments. A work item linked to a change record is traced. For the rest, Avalon reads the deployments through the Teamwork Graph, and each production deployment in the period fails C4 with "production deployment linked to no change record". On the demo, F39 is found live, and F40 (a staging deployment) is correctly not counted. They appear in the Overview tile, the Exceptions tab, the workpaper and `get_exceptions`.
7. **Permissions.** Stored results are shown only for change records the caller can browse in Jira. The page, the issue panel, the agent and the MCP tools all check this as the caller, so a run made by an admin doesn't reveal restricted changes to other people. Only Jira admins can accept a risk, and the workpaper names who did.
8. **Changed evidence.** In Avalon settings → Demo data, **Request changes on F01** resubmits the clean demo change's pull request with its reviewer switched to "changes requested". The next run fails C2 for that change only, and **Runs → Compare** shows that single change. **Restore approval** puts it back.

Repository layout:

| Path | Contents |
| --- | --- |
| `Avalon/` | The Forge app: manifest, resolvers, Custom UI, Rovo agent, actions and MCP tools |
| `engine/` | Control rules, 43 hand-labelled fixtures, the reference engine and its tests |
| `spike/` | The Teamwork Graph round-trip spike that de-risked the design (see `spike/logs/SPIKE-RESULTS.md`) |
| `docs/` | The control mapping, proof kits (P3, P5, P7), video script and Devpost draft |

# Evidence

The evidence here is meant to be checked, not taken on trust: each section links to the raw output, and a claim appears in the demo video only if a section below backs it. Sections still marked **Pending** haven't been produced yet. They will be filled in, or removed, before submission.

## 1. Fixtures & results (P1, P8)

**43 of 43 fixtures agree with their hand-labelled verdicts (100%).** The labels were written against [`engine/CONTROLS.md`](engine/CONTROLS.md) before the engine existed. The rules changed only through that document: the rule was edited first, then the fixtures were relabelled, then the code was changed.

- Per-case table: [`engine/results/fixtures-results.md`](engine/results/fixtures-results.md); machine-readable: [`fixtures-results.json`](engine/results/fixtures-results.json).
- The fixtures in [`engine/fixtures/cases.mjs`](engine/fixtures/cases.mjs) cover clean changes, late and missing approvals, emergency windows, self-approval, service-account approval, unmapped identities, hidden work items, rate limits and silent row loss.
- To reproduce: `cd engine && npm test` runs 99 engine tests, including the original 43 labelled cases. The app suite (`cd Avalon && npm test`) runs 79 tests. Use `node scripts/run-fixtures.mjs` in the engine directory to regenerate the original fixture results table.
- On a live site, the seeder plants the same scenarios, and **Verify demo** reads them back through Jira and the Teamwork Graph. A clean install on a second site matched **32/32** submitted cases ([`INSTALL.md`](INSTALL.md) §4).

**P1: the failure a person would miss (F32).** The change approver is also the only person who approved the pull request. Each record looks fine on its own: the change is approved, and the PR has a non-author approval. Only the comparison shows that the four-eyes split has collapsed to two eyes. Avalon fails C3 with "change approver acct-dave is also the only independent reviewer of pr1". The `P1` test in [`engine/test/fixtures.test.mjs`](engine/test/fixtures.test.mjs) pins this case.

## 2. Control mapping: SOX and SOC 2 (P2)

[`docs/control-mapping.md`](docs/control-mapping.md) maps C1–C4 to:
- SOC 2 (AICPA 2017 Trust Services Criteria, revised points of focus 2022): **CC8.1** change management, and **CC5.1/CC5.2**;
- SOX IT general controls through COSO 2013 **Principles 10 and 11**, and the PCAOB program-change control;
- NIST SP 800-53 **CM-3, CM-5 and AC-5**.

The SOC 2 and COSO rows quote the primary text with page numbers. The mapping also says what Avalon does *not* test (change testing, review timing, production access).

## 3. Time trial (P3)

Measured on 3 Dec 2026 on the judge site (avalon-judge), Q4 2026 demo population.

| Method | Changes checked | Time | Per change |
| --- | --- | --- | --- |
| By hand in Jira: change History, linked work item, Development panel (deployments, PRs, reviewers) | 3 (PLAT-25, PLAT-49, PLAT-13; drawn with seed 2026) | 5 min 35 s | about 1 min 50 s |
| Avalon run | 30 (whole population) | 39 s to 1 min 2 s across four runs | about 2 s |

The manual pass was done by an AI agent clicking through standard Jira pages at a steady pace, not by a human auditor, and was screen-recorded. A human working from the same pages would likely be slower. The manual verdicts matched Avalon on all three changes (PLAT-25 C1 fail, PLAT-49 C2 insufficient, PLAT-13 C1 fail). Ten changes were planned; three were timed because of time limits.

## 4. Why per-change, not per-repository (P4)

A repository-level check asks "does every merged PR have an approval from someone other than its author?" On the same data, it passes two changes that Avalon fails:

| Case | Scenario | Repository-level check | Avalon | Why Avalon fails it |
| --- | --- | --- | --- | --- |
| F03 | Deployed 2 h 14 min before the change was approved | pass | **fail** | C1: the deploy came before the approval |
| F32 | The change approver is also the only PR approver | pass | **fail** | C3: the approver isn't independent of the review |

A check at repository level can't see either failure, because each needs the change record, the PRs and the deployments joined per change. Source: the P4 table in [`engine/results/fixtures-results.md`](engine/results/fixtures-results.md). Avalon complements repository-level checks rather than replacing them.

## 5. MCP integration (P5)

The app ships a `rovo:mcp` module exposing `test_change(changeKey)`, `sample_population(period, n, seed)` and `get_exceptions(period)` (see `Avalon/manifest.yml`). An external MCP client (a command-line coding agent) was connected to the Atlassian Rovo MCP endpoint for the app after a site admin enabled the app's tools (Atlassian Administration → Connected apps → Avalon → Details → **Enable tools**) and the user signed in through OAuth.

Live calls on 30 Nov 2026, demo site, after the seeded run `run-1796037415056`:

- `test_change("PLAT-33635")` returned the stored verdict for the planted segregation-of-duties failure ("CHG-118 Change approver is also the sole PR approver"): C1 `pass`, C2 `pass`, **C3 `fail`** with reason "C3.5 change approver … is also the only independent reviewer of #F32-pr-1", C4 `pass`, plus the run ID, the result's age and the evidence hash.
- `sample_population("Q4 2026", 10, "2026")` returned the same 10 changes, in the same order, as the Confluence workpaper published from the app with seed 2026 (tested population 29, with the population hash and the ranking method).

The tools return stored results only, so a fresh retest still needs **Run test** in the app. Avalon is one installation shared by Jira (required) and Confluence (optional), so the MCP endpoint reads the same stored runs as the app. A screen recording of the session will be linked here.

## 6. Real-data replay (P6)

**Measured on one month of a public open-source project (offline engine run).** The data is every pull request merged in September 2026 in `apache/kafka` (228 PRs). PRs whose title starts with the same Jira issue key form one change, which gives **119 changes**. 91 PRs had no issue key, and 1 change had more than five people. Results: [`engine/results/replay-results.md`](engine/results/replay-results.md).

| Control | Pass | Fail |
| --- | --- | --- |
| C2: every merged PR approved by a non-author | 119 (100%) | 0 |
| C3: the approver is independent of the builders and isn't the sole reviewer | 31 (26%) | **88 (74%)** |

**How to read it.** Every change passes a repository-level review check. But if the person who merges is treated as the change approver, 74% of changes have no separate authorization: either the only reviewer also merged it (73 changes, rule C3.5), or the author merged it themselves (15, rule C3.4). This is the P1 pattern found in real history. It is **not a finding against the project**, because open-source projects don't run a separate change-approval step. It shows that per-change segregation of duties is a different test from repository-level review. Under SOX or SOC 2 that difference matters (see section 2).

- **Real:** who authored each PR, who reviewed it and their final review state, and who merged it.
- **Synthetic:** the approval time and the production deployment, so C1 and C4 are not measured.
- **Privacy:** GitHub's Acceptable Use Policies (§7) allow research on public, *non-personal* information. The fetch script keeps the API response in memory only. It stores no login, name, PR number, issue key or title. People are renamed per change (alice, bob, …), and a test guards this ([`engine/test/replay.test.mjs`](engine/test/replay.test.mjs)).
- **To reproduce:** `cd engine && GITHUB_TOKEN=$(gh auth token) node scripts/replay/fetch-replay.mjs apache/kafka 2026-09-01 2026-09-30 1000`. Credit to the project's contributors and maintainers. The project isn't named or shown in the video.
- **Offline only.** These cases run through the same `evaluate()` the app uses (the app's copy is generated from `engine/src/evaluate.js`, and a test fails if it drifts). They were not planted on a Jira site. The live path, from Jira and development info to the engine, is shown with the seeded fixtures in section 1.

## 7. Practitioner review (P7)

**Pending.** IT audit and GRC practitioners will review a generated workpaper and be asked: "Would you accept this as evidence? What's missing?" Their answers will be quoted only with permission, and any gaps they raise will be fed back into the build.

## 8. Known limits: what the demo does not prove

- **Synthetic data.** All demo data is seeded. The demo doesn't show real production-deployment volumes, auditor acceptance at scale, or willingness to pay.
- **Linked evidence only.** Avalon sees only changes and deployments linked in Jira. A deployment that no tool reported is invisible.
- **Orphan deployments need a scope.** On a real site, set the deployment scope (Avalon settings → Scope) to every project that deploys to production, for example `project in (PLAT, PAY)`, or `project IS NOT EMPTY` to check every work item Jira knows was deployed. Avalon can only see deployments your tools report to Jira, so make your pipeline refuse production deploys without a Jira work item key; that preventive rule is what makes the orphan check complete.
- **Scope detail.** Avalon finds deployments with no change record only on work items matched by the deployment-scope JQL (Avalon settings → Scope) that Jira knows have deployments. A deployment on a work item outside that scope, or one no tool reported, is invisible.
- **Real data needs setup.** The demo works in about 15 minutes. On real data, approvals must be recorded in an "Approved by" field (JSM approvals would need an adapter), the population is a JQL setting, and PR people from other tools need identity mapping first.
- **PR identities.** In the 18 Nov spike, the Teamwork Graph returned pull requests, review statuses and deployments within 12–24 s of submission, but returned the PR people as `null` ([`SPIKE-RESULTS.md`](spike/logs/SPIKE-RESULTS.md) §2). On the demo site, identities come from the development info Avalon itself submitted. For other tools' data, people need an identity mapping (Avalon settings → People). Until they are mapped, C2 and C3 report `insufficient`, never `pass`.
- **Review timing.** Avalon checks that an approval exists, not when it was given, because the graph exposes reviewer state but not its timestamp. Pull request merge time is the graph's last-updated time. Branch protection covers review timing.
- **Change testing.** Avalon doesn't check that changes were tested before deploy.
- **Permissions.** Coverage depends on what the tester can see. Hidden work items produce `insufficient`, never `pass`.
- **The page must stay open.** Teamwork Graph reads work only as the signed-in user from the app page, so a run makes progress only while the Avalon page is open. A scheduled background run is not supported yet.
- **Sampling is logged, not locked.** Anyone can preview samples with different seeds before publishing. Avalon logs every sample drawn and the workpaper prints how many were drawn and with which seeds, so seed shopping is visible to the reviewer.
- **No AI in verdicts.** The Rovo agent explains and quotes stored results. It doesn't decide them, and the app sends no data outside Atlassian.

## License

[MIT](LICENSE)
