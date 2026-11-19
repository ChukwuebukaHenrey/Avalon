# Codegeist 2026 — Idea Research & Recommendation

Nov 18, 2026 · @Ebuka

## A. Direct verdict

**Build "Avalon", a SOX change-evidence auditor. Enter it in Apps for Specialized Industries (financial services) and target the Teamwork Graph bonus.** Avalon tests every production change in a period against four controls:

- Approval before deployment.
- Peer review of linked pull requests (PRs) by a non-author.
- Segregation of duties between approver and implementer.
- Every production deployment traced to a change record.

It then publishes an auditor-ready workpaper to Confluence. A Rovo agent lets control owners and auditors interrogate the results.

It leads for four reasons:

- **It solves a recurring, expensive task.** Engineering teams spend audit cycles manually collecting PR approvals and deployment records ([example guide](https://claude-skills-guide-3lc.pages.dev/claude-code-sox-audit-automation-2026/)).
- **The verdict is deterministic,** so judges can test it on changed inputs and it never depends on an LLM being right.
- **The data spans several systems.** It needs Jira work item → PR reviewers and approval state → production deployment, and that chain is what the Teamwork Graph exposes ([ExternalPullRequest](https://developer.atlassian.com/platform/teamwork-graph/api-reference/object-types/ExternalPullRequest/), [curated queries](https://developer.atlassian.com/platform/teamwork-graph/curated-queries/)).
- **The gap is real.** Atlassian's native tooling is preventive (deployment gating, Premium only). It does not produce after-the-fact control testing or sampling workpapers ([deployment gating](https://support.atlassian.com/jira-service-management-cloud/docs/set-up-deployment-gating/)).

**Confidence: moderate.** The problem and the gap are well evidenced. Two things are unverified: technical feasibility on judges' sites, and judge appetite for a compliance product.

**Main unresolved dependency.** On a fresh demo site there is no source-control data. Avalon must seed its own PRs and deployments through Forge's `devops:developmentInfoProvider` and `devops:deploymentInfoProvider` modules. Those records then have to come back through Teamwork Graph curated queries with reviewer approval status and environment type. If that round trip fails, the Teamwork Graph bonus claim collapses. The core app would still work from direct Jira data.

**What could reverse this.** If the round-trip spike fails *and* the fallback makes TWG cosmetic, switch the primary bonus to Rovo agents. If Kiroween eats more than planned, cut the MCP tools before cutting the failure-path demo.

The other two categories:

- **Software Teams produced no defensible standalone finalist.** Each candidate was largely covered by a native feature checked in this research.
- **Business Teams produced a weaker finalist,** "Fix-Status Relay" for support teams. It reuses Avalon's evidence-chain engine, so it doubles as a post-hackathon expansion.

## B. Verified event and technology brief

The rules allow a solo Nigerian entrant and close on Tue 22 Dec 2026 at 12:00 PT (21:00 Lagos). The platform evidence matters more than the rules: two of the four bonus technologies have parts that judges cannot install.

### Timeline and working-time assumption

- Research date: 18 Nov 2026. Deadline: 22 Dec 2026, 21:00 WAT. That leaves **34 calendar days**.
- Judging runs 5 Jan – 3 Feb 2027. Winners are announced around 15 Feb 2027.
- Your Kiroween entry closes 4 Dec. Assumption: about 2.5 h/day until 4 Dec, then about 6 h/day. That gives **roughly 120 build hours**. Plan scope for 90 hours and keep 30 hours as buffer.
- Three levels are kept separate throughout:
  - **Hackathon MVP**: one workflow, end to end, on seeded data.
  - **Credible pilot**: one real team, real data, permission-correct, two to four weeks of use.
  - **Production business**: Marketplace listing, support, security review, pricing.

### Rules that change what to build

| Rule | Consequence |
| --- | --- |
| Forge app integrating at least one of Jira, Confluence, JSM, Bitbucket, Teamwork Graph or Rovo, with a manifest and at least one Forge module. | Any idea below qualifies. Stage 1 is a pass/fail fit check. |
| Must install from a sharing link into a judge's site and "function as depicted in the video". | Anything limited to a development environment (EAP modules) is a disqualification risk. |
| Five criteria at 20% each. Ties break on Technological Implementation first, then Design, Impact, Innovation, Presentation. | A real, non-hardcoded data path beats polish. |
| One submission can win at most one grand prize and one bonus prize. | Adding more bonus tech does not add prize money. It only strengthens the case for the one bonus you target. |
| Video must be under 5 minutes, public on YouTube, with no copyrighted music or third-party trademarks without permission. | Do not show logos of third-party SaaS products in the demo. |
| Third-party APIs and data must be used within their terms. Code must be original or properly open-sourced. | Use synthetic seed data. Do not scrape regulated datasets. |

### Platform facts verified (18 Nov 2026)

| Capability | What the current docs say | Effect on selection |
| --- | --- | --- |
| Actions | The manifest key is `action`, not `rovo:action`. `actionVerb` is one of GET, CREATE, UPDATE, DELETE or TRIGGER. Agents triggered by Automation will not invoke CREATE/UPDATE/DELETE/TRIGGER actions ([action module](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-action/)). | Event wording "rovo:action" means the `action` module. Write-actions need a human in chat; automated agents are read-only. |
| Rovo agent | `rovo:agent` with prompt, conversationStarters, actions and skills ([rovo:agent](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-agent/)). A UI can open it with `rovo.open()` and a prefilled prompt ([bridge](https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/rovo/)). | Safe. Staff confirmed judges use the same demo sites, which include Rovo ([thread, 11 Nov](https://community.developer.atlassian.com/t/codegeist-2026-will-judges-test-sites-have-rovo-enabled-and-is-the-forge-llm-module-available-on-them/103823)). |
| Rovo MCP | `rovo:mcp` is in **Preview**, with at most one per app. It lists action keys under `tools`, which exposes them to Rovo Studio custom agents and to external MCP clients (Preview) ([rovo:mcp](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/)). External access needs an admin to enable "Expose tools via external MCP endpoint"; the site does not need Rovo for that ([thread](https://community.developer.atlassian.com/t/external-ai-access-and-teamwork-graph-integration-for-forge-apps/102929)). | Cheap to add once actions exist. The real work is designing tools that are useful outside your own agent. |
| Rovo skill | `rovo:skill` is **EAP**: during the EAP, apps using it deploy only to development environments ([rovo:skill](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-skill/)). | **Avoid in the submitted build.** Sharing links require a production deploy ([community answer](https://community.developer.atlassian.com/t/forge-app-installation-link/78533)), so a skill would block judge installation. |
| Teamwork Graph API (read) | `requestTeamworkGraph()` is in Preview and runs as the user only. Scopes are per object type (`read:graph:<object>:<product>`) and read-only ([scopes](https://developer.atlassian.com/platform/teamwork-graph/scopes/)). Raw Cypher is no longer accepted; use curated queries or persisted queries ([curated queries](https://developer.atlassian.com/platform/teamwork-graph/curated-queries/)). | Viable for the TWG bonus by **consuming** the graph. |
| Teamwork Graph connector (write) | `graph:connector` is **EAP** and needs a sign-up form ([module](https://developer.atlassian.com/platform/forge/manifest-reference/modules/teamwork-graph-connector/)). It also restricts HRIS data. | Not deliverable to judges by 22 Dec. Treat ingestion as post-hackathon. |
| Forge LLMs | No free allowance; every token is billed to the developer, including during judging ([pricing](https://developer.atlassian.com/platform/forge/runtime-reference/forge-llms-api-pricing/)). | Use Rovo's model through agents and keep app logic deterministic. Costs nothing on the demo sites. |
| Forge compute | Monthly free allowance, for example 100,000 GB-seconds of functions ([pricing update](https://www.atlassian.com/blog/developer/updates-to-forge-pricing-effective-january-2026)). | A hackathon-scale app runs at $0. |

### Field reports that change the design

One practitioner report on reading the Teamwork Graph from a Rovo agent (2 Nov 2026) is the most useful source found ([thread](https://community.developer.atlassian.com/t/reading-the-teamwork-graph-api-from-a-forge-rovo-agent-the-failures-that-return-http-200-or-an-empty-list/103629)). These are single-author observations, not documented limits:

- A missing scope silently drops rows rather than raising an error.
- Some failures return HTTP 200 with errors in the body.
- Curated queries page at 25 rows.
- Rate limits hit after about 128 calls in 20 seconds. A rate-limited query can look identical to an empty result.
- In Rovo chat, action payloads above about 1 MB failed, and Rovo gave up at about 20 seconds.
- Persisted Cypher queries registered only from a logged-in browser session.

### Documentation conflicts

| Conflict | Resolution used |
| --- | --- |
| The Devpost page says the MCP bonus means "exposing an MCP server". The rules say tools exposed via `rovo:mcp`. | The rules prevail, so use `rovo:mcp`. |
| The `rovo:mcp` reference says Preview. The hello-world tutorial still says EAP. | Trust the module reference (updated 29 Oct 2026), then confirm in a spike. |
| TWG API reference pages carry an EAP banner and "test organizations only". The Forge tutorial and changelog say Preview. | Treat it as Preview. Keep a direct Jira/Confluence REST fallback for the same data, so the app keeps working if TWG returns nothing. |
| The event says "rovo:skill" qualifies for the agents bonus, but the module is dev-only. | Qualify through `rovo:agent` plus actions instead. |

## C. Screened idea portfolio

Nine candidates were screened, three per category. Native Atlassian features eliminated most software-team ideas. What survives sits in **after-the-fact proof** (did the process actually happen?) rather than **live context** (what is happening now?), which Atlassian now ships itself.

| # | Idea | User / problem | Evidence | Closest substitute | Proposed advantage | Critical dependency | Bonus fit | Decision |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| S1 | Release go/no-go evidence pack | Release manager: "is version 2.4 safe to ship?" | Release checklists are common practice ([Titan guide](https://titanapps.io/blog/jira-release-management)) | Jira release page warnings for open PRs, unreviewed code and failing builds ([docs](https://support.atlassian.com/jira-software-cloud/docs/use-the-release-page-to-check-the-progress-of-a-version/)); JSM change risk insights ([post](https://community.atlassian.com/t5/Jira-Service-Management-articles/Introducing-new-risk-insights-customizations-for-change-requests/ba-p/2738999)) | Marginal: one combined verdict | Dev info on judges' sites | TWG, agent | **Reject.** Mostly duplicates native features. |
| S2 | Work-item context pack for coding agents (MCP) | Developer using Claude or Cursor needs ticket, decisions and designs before coding | Strong demand for MCP context | Atlassian Rovo MCP server ships `getTeamworkGraphContext` to any MCP client ([announcement](https://community.atlassian.com/forums/Atlassian-AI-Rovo-articles/Use-Teamwork-Graph-in-Rovo-MCP-Server-Open-Beta/ba-p/3227595)) | Fewer calls, a "readiness gaps" check | None (easy) | MCP | **Reject.** The platform already does retrieval; an app tool would be a thin wrapper. |
| S3 | Incident → suspect-change ranking | On-call engineer finding the deployment behind an incident | Common pattern | JSM incident investigation view lists deployments and changes on affected services ([docs](https://support.atlassian.com/jira-service-management-cloud/docs/what-is-incident-investigation/)) | Ranking by linked PR risk | Ops data on judges' sites | TWG, agent | **Reject.** Native coverage, and ranking can't be evaluated on synthetic data. |
| B1 | Goal status "truth check" | Leaders seeing "on track" updates contradicted by blocked work | "Watermelon" status reporting; manual roll-ups ([Focus beta post](https://community.atlassian.com/forums/Focus-articles/Open-beta-Rovo-powered-focus-area-updates/ba-p/3258838)) | Rovo-drafted Goal and Focus updates now include a suggested health status ([post](https://community.atlassian.com/forums/discussion/3310567/what-s-new-in-focus-richer-drafts-update-templates-and-connected-context)) | Contradiction alerts against published status | Goal data seeded on judges' sites | TWG (goal updates) | **Reject.** Atlassian closed most of the gap this year. |
| B2 | Leave and offboarding handover brief | Manager covering a leaver: what did they own, review, promise? | Admin spends 30–90 min per offboarding ([article](https://community.atlassian.com/forums/App-Central-articles/Jira-user-offboarding-is-8-actions-Here-s-how-to-make-it-easier/ba-p/3249733)) | TeamBit Steward ([listing](https://marketplace.atlassian.com/apps/1213107504)), Successor ([listing](https://marketplace.atlassian.com/apps/1237194117)), BatonPass ([listing](https://marketplace.atlassian.com/apps/880715821)), Offboarding Transfer Utility ([listing](https://marketplace.atlassian.com/apps/2676798432)) | Context handover (goals, reviews, calendar) rather than ownership transfer | TWG `atlassianUserWorkQuery` | TWG, agent | **Reject as finalist.** At least four Forge-era competitors; the demo user owns too little to show value. |
| B3 | Fix-Status Relay for support | JSM agent asked "is my bug fixed?" when the linked Jira item says Done but isn't deployed | Automation "comment on request when linked issue is Done" is the usual workaround (inferred practice, not sourced) | Native linked-work panel; Jira automation | Deployment-verified customer replies and proactive notices | Deployment data in TWG | TWG, agent, MCP | **Retain as Business finalist.** |
| I1 | **Avalon: SOX change-evidence auditor** | Control owner and internal auditor at a SOX-scoped company | Change management is the highest-scrutiny ITGC area; evidence pulls take days ([SaaSJet](https://saasjet.com/blog/issue-history-for-financial-services/), [guide](https://helpmetest.com/blog/sox-compliance-testing-guide/)) | Vanta SOX ITGC ([product](https://www.vanta.com/products/sox-itgc)); JSM deployment gating; manual sampling | Per-change chain test (ticket → PR → deploy) with sampling workpaper inside Atlassian | Seeded dev info surfacing in TWG | **TWG (primary)**, agent, MCP, Marketplace | **Retain. Recommended.** |
| I2 | Medical-device design-control traceability | Regulated software (IEC 62304) teams | Known regulated need | Established regulated incumbents (not researched in depth here) | — | Regulatory expertise you don't have | Agent | **Reject at the expertise gate.** You can't credibly claim compliance outcomes. |
| I3 | Manufacturing CAPA effectiveness tracker | Quality engineers closing corrective actions | Known QMS process | QMS suites (not researched in depth here) | — | Domain data and a reviewer | Agent | **Reject at the data and expertise gates.** No realistic seed data and no domain reviewer. |

**Why I1 survives where S1–S3 don't.** Native features show live development status and gate future deployments. Nothing native retests a past population of changes against stated controls, records a reproducible sample, or flags segregation-of-duties failures. The incumbent that does this (Vanta) sits outside Atlassian and tests at repository level. That is a gap in workflow, not in data access.

**Category assignment.** Avalon is entered once, under Specialized Industries. Its domain objects (control, population, sample, exception, workpaper, emergency change) and the auditor's decision are specific to regulated financial reporting. The rules let the sponsor reassign categories, so a move to Software Teams is a risk, not a disqualification.

## D. Finalist dossiers

There are two dossiers. Software Teams has no finalist (see C), and padding it would break the brief's own rule.

### D1. Avalon: SOX change-evidence auditor (Specialized Industries: financial services)

**1. Product and user.** Avalon answers one auditor question: *"For every change that reached production this quarter, can you prove it was approved, peer-reviewed, and not pushed through by one person?"*

- **Primary user:** the IT control owner (often an engineering manager or platform lead) at a SOX-scoped company, meaning a US-listed or pre-IPO company.
- **Secondary user:** the internal or external auditor who samples changes.
- **Trigger:** every quarter-end and every audit request for sample evidence.

**2. Problem evidence and current workflow.**

- Practitioner guides list change management as one of the core ITGC domains. They describe the evidence as a ticket per production change showing request, approval, testing and approval to deploy ([B.D. Emerson](https://www.bdemerson.com/article/itgc), [SolarWinds](https://www.solarwinds.com/blog/itsm-for-financial-services-change-management-audit-trails-and-what-regulators-actually-want)).
- In PR-based workflows, the merge approval is the authorization control auditors look for ([CPA study guide](https://www.varsitytutors.com/practice/subjects/cpa-isc/lessons/assess-change-management-and-version-control)).
- Today the control owner exports JQL results, opens each ticket, follows the dev panel to GitHub or Bitbucket, screenshots PR approvals, and matches deployment times by hand.
- Vendor content claims multi-day evidence pulls ([SaaSJet](https://saasjet.com/blog/issue-history-for-financial-services/)). Treat that as a vendor claim, not a measured baseline.

**3. Before and after (illustrative data).**

- *Before:* the auditor requests 25 sampled changes from Q4. The manager spends an afternoon assembling a spreadsheet. One change, CHG-118, has a PR approved only by its author's teammate, who also approved the change ticket. Nobody notices, because nobody compares the two approver lists.
- *After:* the manager opens Avalon → Q4 → "Test population". Avalon finds 212 production deployments linked to 164 change records and tests each one. It draws a reproducible sample of 25 using a recorded seed and publishes a Confluence workpaper.
- The workpaper flags three exceptions:
  - CHG-118: approver is also the PR reviewer and the implementer's sole approver, a segregation-of-duties failure.
  - CHG-131: deployed 2 h 14 min before the change was approved.
  - One production deployment linked to no change record.
- Each exception links to its evidence. The manager asks the agent, "draft remediation notes for the three exceptions", reviews the draft, and confirms creation of three Jira follow-up items.

**4. Incumbents.**

| Alternative | Target workflow | Proven strength | Limitation for this task | Evidence | Lesson to adopt | Where it stays better |
| --- | --- | --- | --- | --- | --- | --- |
| Vanta SOX ITGC | Company-wide ITGC program | Control library, many integrations, auditor workflows ([product](https://www.vanta.com/products/sox-itgc)); PR-reviewed test for GitHub ([help](https://help.vanta.com/en/articles/11345528-application-changes-reviewed-test-github)) | Its PR test is described at repository level; joining each Jira change to its PR and deployment chain is not documented (**unverified, not confirmed absent**) | Product pages, Nov 2026 | Map tests to named controls; show pass/fail per control | Breadth across access, ops and cloud; auditor trust; full programs |
| JSM change management + deployment gating | Preventing unapproved deploys | Blocks deploys until approval; risk insights ([gating](https://support.atlassian.com/jira-service-management-cloud/docs/set-up-deployment-gating/)) | Premium only; Bitbucket Pipelines or Jenkins only; preventive, with no retrospective sample or SoD comparison across PR and change approvers | Atlassian docs | Reuse JSM approvals as authoritative approval data | Prevention beats detection where it's configured |
| Jira issue-history and audit-log apps | Field-change history | Full audit trail of who changed a field ([SaaSJet](https://saasjet.com/blog/issue-history-for-financial-services/)) | That article describes Data Center; it does not join PRs or deployments | Vendor blog | Exportable evidence format | Field-level forensic detail |
| Manual JQL + spreadsheet | Quarterly sampling | Free and flexible | Error-prone; SoD comparisons are easy to miss | Practitioner guides | Keep a CSV export | Zero setup |

Why incumbents haven't closed this gap: Vanta's economics favor broad, repository-level tests across many systems. Atlassian's change features target preventing future deploys, not proving past ones. The per-change join is only cheap where the graph already links the objects.

**5. The combination.** Avalon combines three things:

- Vanta's idea of named, continuously runnable control tests.
- JSM's approval records as the authoritative approval source.
- The Teamwork Graph's links from work item to PR (with reviewers and approval status) and from work item to deployment (with environment).

The shared data model is `ChangeRecord → WorkItem[] → PullRequest[]{author, reviewers[approvalStatus]} → Deployment[]{env, time, state}`, plus `Approval[]{approver, decision, completedAt}`.

The new capability is a reproducible, per-change control verdict and a sampling workpaper, without leaving Atlassian. The tradeoff: Avalon only sees changes that are linked in Jira. Unlinked production deploys must be found from deployment records, and anything deployed outside Jira's knowledge is invisible. The workpaper must state that boundary.

**6. User experience.**

- **Global page "Avalon" (Jira):** period picker, control configuration (which projects are in scope, the production environment name, emergency-change label, retro-approval window), and a "Test population" button with progress.
- **Results view:** a table with one row per change and a column per control. Each cell is pass, fail or insufficient evidence, and links to its evidence.
- **Workpaper:** published to a chosen Confluence space as a page. It holds the scope, population counts, sample seed, results table, exceptions and a coverage statement ("tested as user X, who could see N of M in-scope projects").
- **Issue panel on change records:** this change's verdict and evidence chain.
- **Rovo agent "Avalon Auditor":** explains verdicts, drafts remediation notes, and creates follow-up items only after confirmation in chat.

**7. Architecture and dependency proof.** The critical path, in order:

1. The user triggers a run from the global page, and the open page drives it. The weekly scheduled run stays off until TWG impersonation is proven (see I1).
2. The page sends change records to a resolver in batches of about 10–20, staying inside about 4 TWG calls per second and the 25-row pages. Async events and scheduled triggers have no user context, and the TWG API runs only as the user.
3. Each batch runs as the signed-in user. It reads:
   - the change record and JSM approvals via `requestJira` (asUser);
   - linked PRs via `jiraWorkItemLinkedExternalPullRequests`, selecting author, reviewers and approvalStatus;
   - deployments via `jiraWorkItemLinkedExternalDeployments`.
4. A pure function `evaluate(change) → verdicts[]` applies the four controls with explicit thresholds. This is unit-tested and contains no LLM.
5. Results are stored per run in Forge SQL with the inputs' hashes, which makes reruns idempotent.
6. The workpaper is rendered and written to Confluence through the REST API with page restrictions.
7. Agent actions read stored results (GET). The main "Create follow-ups" control is a button in the app. The agent drafts follow-ups and can trigger creation as a CREATE action in interactive chat, but only as a secondary path.

| Required capability | Module / API | Auth / scopes | Availability | Evidence | Unresolved test |
| --- | --- | --- | --- | --- | --- |
| PR and deployment links with reviewer state | TWG curated queries via `api.asUser().requestTeamworkGraph()` | `read:graph:issue:jira` plus per-object scopes for PRs, deployments and users | Preview | [Curated queries](https://developer.atlassian.com/platform/teamwork-graph/curated-queries/), [scopes](https://developer.atlassian.com/platform/teamwork-graph/scopes/) | Exact scope names for PR and deployment objects; reviewer fields selectable from the curated result |
| Demo data on judges' sites | `devops:developmentInfoProvider`, `devops:deploymentInfoProvider` + Jira devinfo and deployments REST | `write:dev-info:jira`, `write:deployment-info:jira` | GA modules | [Deployment module](https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-software-deployment-info/), [deployments API](https://developer.atlassian.com/cloud/jira/software/rest/api-group-deployments/) | **Do Forge-submitted records appear in TWG, and how fast?** |
| Approvals | JSM request approvals REST | `read:servicedesk-request` | GA | JSM REST docs (not opened in this research) | Field for completion time |
| Agent and tools | `rovo:agent`, `action`, `rovo:mcp` | `read:chat:rovo` as documented for actions | GA / Preview | [rovo:agent](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-agent/), [rovo:mcp](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/) | rovo:mcp deploys to production and installs via the sharing link |
| Scale | Async events, Forge SQL | — | GA | Platform docs | Throughput with about 1,000 changes |

The constraints that can actually break it:

- **Silent row loss.** A missing scope drops rows without an error ([field report](https://community.developer.atlassian.com/t/reading-the-teamwork-graph-api-from-a-forge-rovo-agent-the-failures-that-return-http-200-or-an-empty-list/103629)). A missing PR would then look like "no peer review", a false *fail* that is merely embarrassing. Worse, a dropped deployment row looks like "nothing deployed", a false *pass*. Mitigation: cross-check deployment counts against Jira's own linked dev-info summary. When they disagree, mark the change "insufficient evidence", never "pass".
- **Rate limits that return empty results.** Treat "empty and rate-limited" as a retryable error, not as data.
- **asUser-only reads.** Coverage depends on the auditor's permissions, so the workpaper must print its coverage.
- **Untrusted text in prompts.** PR titles and comments are attacker-controllable. Never pass them into the agent's instructions; pass only structured verdicts and IDs, with quoted text fenced as data.

**8. Bonus implementations.**

| Bonus track | Qualifying implementation | User benefit | Module / API | Access dependency | Proof for judges | Effort / risk | Recommendation |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Teamwork Graph** | Consumes PR→reviewer and deployment links per work item | The evidence chain across tools comes from one permission-filtered source | Curated queries | Preview, asUser | Video: same change, data refreshed after a reviewer change, verdict flips | Medium; the round-trip spike gates it | **Primary** |
| Rovo agent | `rovo:agent` with GET actions `get_change_verdict`, `list_exceptions`, `explain_control` and CREATE `create_followups` | Auditors ask questions in plain language; remediation is drafted, not typed | `rovo:agent`, `action` | Demo sites include Rovo ([staff](https://community.developer.atlassian.com/t/codegeist-2026-will-judges-test-sites-have-rovo-enabled-and-is-the-forge-llm-module-available-on-them/103823)) | Video: agent refuses to change a verdict; explains it from evidence | Low | **Secondary** (switch to primary if the TWG spike fails) |
| MCP | `rovo:mcp` exposing `test_change(changeKey)`, `sample_population(period, n, seed)` and `get_exceptions(period)` | Auditors' own agents (Claude Desktop, Studio agents) pull verdicts into their workpapers | `rovo:mcp` (Preview) | Admin toggle for external clients | Video: an external client calls `test_change` | Low once actions exist | Include; don't target |
| Marketplace | Submit a free listing for review | A distribution path for a real pilot | Marketplace | Vendor account; review time unknown | Review ticket link | Medium; the listing needs privacy and support pages | Optional, after 17 Dec |

Omission test:

- **Without TWG**, Avalon would need GitHub or Bitbucket credentials and egress, which breaks Runs-on-Atlassian and multiplies setup.
- **Without the agent**, remediation drafting and Q&A would be lost, but the verdicts would survive. That is the right dependency direction.
- **Without MCP**, external audit tools could no longer consume the verdicts.

**9. Failure modes.**

| Failure | Behavior |
| --- | --- |
| No dev info on the site | Onboarding offers "Seed demo evidence", or shows an "insufficient evidence" state |
| User lacks project access | Coverage warning on the workpaper |
| TWG rate-limited | Retry with backoff; the run shows partial progress |
| Emergency change | Passes only if retro-approved within the configured window |
| Bot or automated merges | Configurable allowlist of service accounts, reported separately |
| PR approval timing | TWG reviewer state has no visible timestamp, so Avalon tests *who* approved, not *when*. State this; branch protection covers timing |

**10. Tests, costs and adoption.**

- **Technical spike:** see G.
- **Evaluation set:** 40 synthetic changes with planted cases:
  - self-approval;
  - approver equals implementer;
  - deploy before approval;
  - PR with only author approval;
  - emergency change approved late and on time;
  - orphan deployment;
  - change in a restricted project;
  - PR with two reviewers where one requested changes.
- **Proposed target:** 100% agreement with hand-labelled expected verdicts. A deterministic engine should not miss.
- **User-value experiment:** time a person assembling evidence for 10 changes manually, versus Avalon, on the same seeded data. Then ask two GRC practitioners whether they would accept the workpaper as audit evidence. That last step needs real people, so it is untested here.
- **Stop signal:** practitioners say auditors require raw screenshots from source tools anyway.
- **Adoption:**
  - Buyer: head of GRC or IT compliance. Installer: Jira admin. End users: control owners and internal audit.
  - First segment: SaaS companies preparing for IPO that already run Jira and JSM.
  - Usage trigger: quarterly. Retention comes from scheduled runs and auditor requests.
  - Pricing unit hypothesis: Marketplace per-user tiers (unvalidated).
  - Operating cost: inside the Forge free allowance at hackathon scale ([pricing](https://www.atlassian.com/blog/developer/updates-to-forge-pricing-effective-january-2026)); no LLM charges because Rovo carries the language work.
  - Admin burden: about 10 minutes to configure scope.

**11. Scope.**

- **MVP:** four controls, one period, a sample, a Confluence workpaper, the agent and three MCP tools.
- **Excluded:** access-review controls, multi-framework mapping, evidence screenshots and GitHub branch-protection checks.
- **Later:** a TWG connector for non-linked deployments (once out of EAP), an auditor read-only role, and SOC 2 mappings.

**12. Strongest argument against.** Judges may see compliance tooling as dull and niche. Real buyers may say Vanta already covers it well enough. The demo also runs entirely on seeded data, so the Impact score rests on argument rather than a pilot.

**13. Counter-evidence plan.** Each objection in item 12 is answered with something tested and published, not with argument. A claim goes in the video only if the README shows the evidence behind it.

| ID | Objection answered | Proof | How it's produced | Pass condition | README section |
| --- | --- | --- | --- | --- | --- |
| P1 | Dull | A planted segregation-of-duties failure that a person would miss: the change approver is also the PR reviewer, so each record looks fine on its own and only the comparison fails | Fixture case in the 40-case suite, shown first in the video | Avalon flags it; a hand review of the two approver lists confirms it | Fixtures & results |
| P2 | Niche | Present Avalon as proving change-management controls for **SOX and SOC 2** together. The same PR-approval control shows up in SOC 2 change management ([Vanta community](https://community.vanta.com/x/grc/nwnr9uwkwu1y/ai-only-code-reviews-and-soc-2-change-management-e)) | A control-mapping table: Avalon's four tests → the SOX ITGC change control and SOC 2 change-management criteria | Every mapping cites a public framework or practitioner source | Control mapping |
| P3 | Dull and niche | Timed comparison: assemble evidence by hand for 10 changes, then run Avalon on the same 10 | Screen-recorded stopwatch run on the seeded site | Both times reported as measured, whatever they turn out to be | Time trial |
| P4 | Vanta covers it | Two side-by-side cases where a repository-level "PR reviewed before merge" check passes but Avalon fails: (a) the change approver equals the PR reviewer; (b) deployed before the change was approved | Fixture cases, plus a mock repository-level check run against the same data | Repo check passes and Avalon fails on both. The wording is checked against Vanta's current Jira and GitHub docs before 17 Dec | Why per-change, not per-repo |
| P5 | Vanta covers it | Complement, not replacement: an external MCP client pulls Avalon's per-change verdicts | Recorded MCP session with the admin toggle on | The client receives structured verdicts for a named change | MCP integration |
| P6 | Seeded data only | Replay real public open-source history (Jira tickets linked to GitHub PRs with reviewers) into the demo site and run the peer-review and SoD controls on it | Import script using the same dev-info path as the seeder | A measured result on real data. Deployment controls stay on seeded data, and this is stated. GitHub API terms are checked and the source is credited; no project names or logos appear in the video | Real-data replay |
| P7 | Seeded data only | Two or three IT audit or GRC practitioners review a generated workpaper: "Would you accept this as evidence? What's missing?" | Outreach by Ebuka; feedback quoted only with permission | At least two written responses, with gaps fed back into the build | Practitioner review |
| P8 | Seeded data only (correctness) | Agreement with hand-labelled expected verdicts on the 40-case suite | Automated test run, output committed to the repo | 100% agreement (proposed target), with failures listed if any | Fixtures & results |

What this still won't prove: auditor acceptance at scale, real production-deployment volumes, or willingness to pay. The README says so.

### D2. Fix-Status Relay (Business Teams: customer support)

**Product.** A JSM request panel plus a Rovo agent. Together they tell the support agent whether the customer's bug is *actually fixed in production*, not merely "Done":

- linked Jira bug → merged PR → successful production deployment;
- a customer reply is drafted with the verified date;
- a scheduled trigger re-checks open requests daily and flags any request that is newly deployed.

**User and trigger.** Tier-2 support agents at SaaS companies using JSM. Triggered by a customer follow-up ("any update?") on a request linked to an engineering bug.

**Evidence and substitute.** The common workaround is a Jira automation that comments when the linked issue transitions to Done. That conflates "Done" with "deployed". This practice is inferred from typical setups, not from a sourced survey, so treat the problem as a hypothesis.

**Advantage.** Deployment verification uses the same TWG chain as Avalon (`jiraWorkItemLinkedExternalDeployments`). The output is an action: the reply, plus the notification queue.

**Why it ranks second.**

- The pain evidence is weaker and inferred.
- Rovo's native service agents may cover reply drafting.
- The value depends on the same unverified data round trip as Avalon, without the deterministic, auditable verdict that makes Avalon testable.

**Keep it as Avalon's second module after the hackathon.** The shared engine makes it cheap.

## E. Cross-idea comparison

Avalon leads on four of the five judging criteria and on bonus strength. It trails only on how exciting it is to watch, and it stays first, or wins the official tiebreak, under every reweighting tested below.

Scores are **provisional judgments** (1–5), not measurements. Each official criterion carries 20%. S2 is included as the strongest rejected software idea, for reference.

| Criterion (20% each) | Avalon (I1) | Fix-Status Relay (B3) | Coding-agent context pack (S2, rejected) | Basis and confidence |
| --- | --- | --- | --- | --- |
| Technological implementation | 5 | 4 | 3 | Avalon has a batched run engine, a deterministic engine, a TWG join and a seeder. S2 wraps an existing platform tool. Medium confidence. |
| Design (complete product) | 4 | 4 | 3 | Both have a clear end artifact (workpaper vs customer reply). Medium. |
| Potential impact | 4 | 3 | 2 | Avalon's pain is documented by practitioners; B3's is inferred. Medium-low, because no pilot data. |
| Innovation | 4 | 3 | 1 | Native features and Rovo MCP already do S2. Medium. |
| Presentation potential | 3 | 4 | 3 | B3's story is more relatable on video; Avalon needs a crisp 30-second auditor framing. Medium. |
| **Weighted total (of 5)** | **4.0** | **3.6** | **2.4** | Equal weights per the rules. |

| Risk / value dimension | Avalon | Fix-Status Relay |
| --- | --- | --- |
| Implementation risk | Medium: four controls, async runs, seeder | Medium: scheduled re-checks, reply drafting |
| Access risk | Medium: TWG round trip for seeded dev info is unverified; JSM approvals need JSM on judges' sites (included per [demo-site docs](https://developer.atlassian.com/platform/forge/provision-a-demo-development-site/)) | Same TWG round trip |
| Bonus strength (TWG) | High: the graph join is the core, and TWG fails the omission test only if removed | Medium: TWG supplies only the deployment lookup |
| Commercial potential | Higher: compliance budgets, recurring quarterly need, admin buyer | Lower: crowded support-AI space |

**Sensitivity.** Tripling the weight on Presentation ties the two at 3.7, and the official tiebreak (Technological Implementation first) still favors Avalon. Weighting Technological Implementation (the tiebreak criterion) widens Avalon's lead. If the TWG spike fails, both ideas lose the same bonus, so the ranking holds.

## F. Strongest insights and reversal tests

The one assumption most able to reverse the ranking is whether development data a Forge app submits shows up in Teamwork Graph curated queries on a fresh site. A two-hour spike settles it.

### Three findings that changed the shortlist

1. **Two bonus-named modules can't reach judges.** The event says `rovo:skill` and TWG ingestion qualify, but both are EAP and limited to development environments ([rovo:skill](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-skill/), [graph:connector](https://developer.atlassian.com/platform/forge/manifest-reference/modules/teamwork-graph-connector/)). Sharing links need a production deploy. An entry built around either one risks failing "must install and function as depicted".
2. **Context retrieval is now a commodity.** Atlassian's own Rovo MCP server gives any MCP client `getTeamworkGraphContext` ([announcement](https://community.atlassian.com/forums/Atlassian-AI-Rovo-articles/Use-Teamwork-Graph-in-Rovo-MCP-Server-Open-Beta/ba-p/3227595)). Rovo already drafts goal updates with suggested health ([post](https://community.atlassian.com/forums/discussion/3310567/what-s-new-in-focus-richer-drafts-update-templates-and-connected-context)). An app that only *fetches* context loses on Innovation. It has to *compute a verdict* the platform doesn't.
3. **Teamwork Graph reads are user-scoped, and they fail silently.** Missing scopes drop rows, and rate limits look like empty results ([field report](https://community.developer.atlassian.com/t/reading-the-teamwork-graph-api-from-a-forge-rovo-agent-the-failures-that-return-http-200-or-an-empty-list/103629)). That favors ideas whose output states its own coverage and degrades to "insufficient evidence". An audit workpaper naturally does both.

### Strongest counterargument to Avalon

Compliance is a buyer-led, trust-heavy market. Auditors may not accept evidence from an unknown app, and Vanta already sells SOX ITGC to the same buyer. The hackathon demo uses synthetic data, so judges must take the impact on argument.

The response: Avalon's output links back to source records rather than replacing them. And Impact is scored on "credible, specific case", not on proven adoption.

These answers are turned into tested evidence (P1–P8) in D1, item 13.

### Evidence conflicts that affect the decision

- **TWG release status.** Object-type reference pages still say EAP and "test organizations only". The tutorial and curated-queries page say Preview. Treat it as Preview; the spike checks the reality on a judge-like site.
- **Seeded TWG data.** The field report found curated queries worked on a free site. Nothing documents whether Forge-submitted dev info is indexed into TWG.

### Reversal test

| Spike outcome (by 21 Nov) | Decision |
| --- | --- |
| PRs with reviewer approvalStatus *and* production deployments come back via curated queries within 15 min of submission | Proceed. TWG is the primary bonus. |
| Deployments come back, but reviewers or approvalStatus do not | Proceed. Read reviewers from the devinfo the app itself submitted, and use TWG for deployments and user identity. Keep TWG as primary only if it still carries the join; otherwise switch to the Agents bonus. |
| Nothing comes back, or indexing takes over 24 h | Keep Avalon on direct Jira data, with the Agents bonus as primary. If the core engine can't read linked PRs at all, move to B3 or stop. |

## G. Recommended build and submission plan

**Value proposition:** *Avalon tests every production change in a period against four change-management controls, and hands your auditor a reproducible workpaper, without leaving Jira.*

**Entry:** Specialized Industries. Bonus priority: Teamwork Graph, then Rovo Agents. MCP tools are built but not targeted; Marketplace submission is optional.

### Minimal complete vertical slice

One JSM change record runs end to end:

- linked work item → seeded PR with reviewers → seeded production deployment;
- `evaluate()` produces four verdicts;
- the verdicts show in the issue panel;
- a population run of about 40 seeded changes produces a Confluence workpaper;
- the agent explains one exception.

### First technical spike (Nov 18–21, about 6 h)

1. Scaffold a Forge app with `devops:developmentInfoProvider`, `devops:deploymentInfoProvider`, and TWG read scopes.
2. Submit one PR (author A, reviewer B approved, reviewer C requested changes) and one production deployment against a seeded Jira item.
3. Query `jiraWorkItemLinkedExternalPullRequests` and `jiraWorkItemLinkedExternalDeployments` as the user. Record the fields returned, the latency, and any scope errors.
4. Deploy to **production**, enable sharing, and install via the link onto a *second* site. Use a friend's provisioned demo site, or a free developer site for non-Rovo checks. Confirm `rovo:agent` and `rovo:mcp` install cleanly.

Acceptance: all three outputs (reviewers with approval state, a production deployment, a clean install from the link) are observed and logged. The reversal table in F then decides the bonus.

### Stack

- Forge with Node 22 (Node 20 is now unsupported by the CLI, per the [changelog](https://developer.atlassian.com/platform/forge/changelog/)).
- Custom UI (React with Atlassian Design System \`@atlaskit\` components and \`@atlaskit/tokens\`) for the global page; UI Kit for the admin page and issue panel (see I4).
- Forge SQL for runs, results, population snapshots and workpaper hashes; page-driven batched runs (no async fan-out or weekly trigger until impersonation is proven).
- Confluence REST for workpapers.
- `rovo:agent` with `action` modules, and `rovo:mcp` listing the GET actions.
- No Forge LLM and no external egress.

### Milestones (about 120 hours available, about 90 planned)

1. **18–21 Nov (6 h):** spike and decision per F.
2. **22 Nov – 4 Dec (about 30 h, Kiroween in parallel):**
   - data model and `evaluate()` with the 40-case fixture suite, all passing;
   - demo seeder that creates change records, work items, PRs and deployments in one click;
   - page-driven batched population run.
3. **5–9 Dec (about 25 h):**
   - global page with results table and coverage statement;
   - issue panel;
   - Confluence workpaper with seeded sampling;
   - failure states (no data, rate-limited, restricted project).
4. **10–13 Dec (about 18 h):**
   - agent and actions, with the CREATE follow-up behind chat confirmation;
   - `rovo:mcp` tools tested from an external client with the admin toggle on.
5. **14–16 Dec (about 10 h):**
   - clean install on a fresh site from the sharing link, following written instructions word for word, and fix the gaps;
   - optional Marketplace submission.
6. **17–19 Dec (about 10 h):** demo video, Devpost write-up, bonus write-up, screenshots.
7. **20–22 Dec:** buffer. **Submit by 21 Dec, 21:00 WAT**, a day before the deadline.

**Proof work inside these milestones** (from D1, item 13):

- **22 Nov – 4 Dec:** P1, P4 and P8 fixtures written with the engine. P7 outreach sent by 1 Dec, so replies arrive in time.
- **5–9 Dec:** P6 real-data replay (check the data terms first) and P3 time trial.
- **10–16 Dec:** P5 MCP session recorded. P7 workpaper reviewed by practitioners. P2 mapping and P4 wording checked against current sources.
- **17–19 Dec:** README evidence sections finalized before the video is recorded.

### Clean-install and demo-data plan

The admin page carries a "Seed demo evidence" button. It creates a JSM change project's records with 40 changes across planted cases. It is idempotent, keyed by a seed tag, so judges can rerun it safely, and a "Reset" removes only tagged data. The install instructions state the prerequisites:

- JSM and Confluence present;
- the installer is an org admin, because the TWG scopes need one per the [field report](https://community.developer.atlassian.com/t/reading-the-teamwork-graph-api-from-a-forge-rovo-agent-the-failures-that-return-http-200-or-an-empty-list/103629);
- the external-MCP toggle, if judges want to test MCP.

### Demo sequence (under 5 min)

1. **0:00–0:30** — The problem in the auditor's words, and who it's for.
2. **0:30–1:30** — Seed, run Q4, results table, open CHG-118's SoD failure and its evidence chain.
3. **1:30–2:15** — **Changed input:** approve CHG-131 properly, rerun, and watch the verdict flip.
4. **2:15–2:45** — **Failure case:** run as a user without one project's access; the coverage warning appears and verdicts show "insufficient evidence", not "pass".
5. **2:45–3:30** — Workpaper in Confluence with the sample seed.
6. **3:30–4:15** — Agent explains an exception, refuses to override a verdict, and creates follow-ups on confirmation. An external MCP client calls `test_change`.
7. **4:15–4:45** — Architecture slide: TWG queries used, and why the graph is necessary.

### What the demo proves, and what it doesn't

- **It proves:** correctness on planted cases, permission-aware coverage, and installability.
- **It does not prove:** auditor acceptance, real-data volumes, or willingness to pay. Those need a pilot.

### Keep for the submission

- Fixture results.
- The spike log.
- The clean-install transcript.
- Screenshots of TWG queries.
- The MCP client transcript.

**README credibility sections**, each linking the raw artifact (test output, recording, transcript or quote):

1. Fixtures & results (P1, P8)
2. Control mapping: SOX and SOC 2 (P2)
3. Time trial (P3)
4. Why per-change, not per-repo (P4)
5. MCP integration (P5)
6. Real-data replay (P6)
7. Practitioner review (P7)
8. Known limits: what the demo does not prove

### Delivery blockers and fallbacks

| Blocker | Fallback | What the fallback costs |
| --- | --- | --- |
| TWG doesn't index seeded dev info | Read devinfo the app itself submitted; Agents bonus becomes primary | The TWG bonus claim. The fallback must not be described as TWG. |
| `rovo:mcp` fails on production install | Drop MCP; keep actions for the agent | Nothing targeted |
| JSM approvals unavailable | Use a Jira "Approved by" field with transition history | Weaker authorization evidence. Say so. |

### Proceed, redesign or stop

- **Proceed** if the spike passes.
- **Redesign** (switch the primary bonus) on a partial pass.
- **Stop and switch to B3**, or to a simpler agent-first entry, if no linked PR data can be read on a judge-like site by 23 Nov.

## I. Review corrections, UI plan and design system (18 Nov)

This section records what was agreed after the brief review. Where it conflicts with an earlier section, this section wins.

### I1. Corrections from the brief review

| # | Problem | Fix |
| --- | --- | --- |
| 1 | `requestTeamworkGraph` runs only as the user. Async events and scheduled triggers have no user, and impersonation for TWG is undocumented. | The open page drives runs in batches of about 10–20 changes, with a progress screen. The weekly schedule stays hidden until a spike proves impersonation works. |
| 2 | JSM approvals come from workflow config, and only the named approver can answer one, so the seeder can't fake approvals on judges' sites. | The approval source is a setting: (a) JSM native approvals, or (b) an "Approved by" user field plus the approval-transition timestamp. The demo uses (b); (a) is an adapter. |
| 3 | PR identities (code-host login or email) may not match Atlassian accounts, which breaks the segregation-of-duties comparison. | An identity mapping table in settings. Unmapped people produce "insufficient evidence", never "pass". |
| 4 | Published Confluence workpapers can be edited, which weakens them as evidence. | Store a hash per published workpaper; the app shows "unchanged since publishing" or "modified". |
| 5 | Field reports say non-GET Rovo actions are unreliable. | "Create follow-ups" is a button in the app; the agent's CREATE action is secondary. |
| 6 | UI Kit can't draw the evidence-chain diagram. | The main page is Custom UI (I4). |
| 7 | Smaller items | Don't name or show Vanta in the video (trademark rule); say "a repository-level check". Check "Avalon" for Marketplace name clashes before any listing. Store the population snapshot with the sample seed, so the sample stays reproducible. |

### I2. Product form

Avalon is a Forge app, i.e. a plugin. It is installed into a customer's Atlassian Cloud site and runs on Atlassian's infrastructure, with no separate download, website or login. **It has no in-product landing page.** The README and Devpost page do that job; a marketing site or Marketplace listing could come later.

### I3. UI surfaces and structural components

| Surface | Forge location | Built with | Structural components |
| --- | --- | --- | --- |
| Main app | Jira global page "Avalon" | Custom UI | See the list below |
| Settings | Jira admin page | UI Kit | Scope (projects, change-record identification by JSM change type or JQL, production environment names); control rules (emergency label, retro-approval window, approval source per I1 #2); service-account allowlist; identity mapping table with unmapped queue; health check (TWG scopes, dev info present, Rovo, JSM, external-MCP setup steps); demo data (Seed demo evidence, status, Reset); schedule toggle (hidden until impersonation is proven) |
| Change panel | Issue context panel on change records | UI Kit | Overall verdict; four control rows; compact chain summary ("2 PRs · 1 production deploy"); last tested time; Retest; Open in Avalon |
| Workpaper | Generated Confluence page | Confluence formatting | Header (period, scope, run ID, generated by and when, integrity hash); coverage statement; population summary; method (control definitions, sampling method and seed); sample results table; exceptions with evidence links; limitations; sign-off (preparer, reviewer) |
| Agent | Rovo chat | Rovo (not themeable) | Conversation starters ("What failed this quarter?", "Explain CHG-118", "Which changes lack peer review?", "Draft remediation notes"); fixed answer shape (verdict, reason, evidence links, next step); never overrides a verdict; draft-then-confirm before any write; Avalon icon via `icon` |

The main app's components:

- **App shell:**
  - header with app name, period selector and run status chip;
  - tabs: Overview · Changes · Exceptions · Workpapers · Runs;
  - coverage banner when access is incomplete.
- **Overview (dashboard):**
  - scope bar with the "Run test" button;
  - six stat tiles: population, production deployments, passed, failed, insufficient evidence, deployments with no change record;
  - control summary (four rows, linking to filtered lists);
  - exceptions preview (five newest);
  - last-run panel (time, who, duration, freshness, retries, run ID);
  - empty or first-run state (Configure scope, Seed demo evidence).
- **Run in progress:**
  - progress bar and current step;
  - live partial results;
  - rate-limit notices;
  - cancel;
  - "keep this page open" notice.
- **Changes:**
  - toolbar: search, filters (verdict, control, project, emergency flag), export;
  - table columns: key and title, implementer, approver, number of PRs, first production deploy time, four control cells, verdict;
  - paging; a row opens Change detail.
- **Change detail:**
  - header with verdict and Retest;
  - evidence-chain diagram (change record → work items → PRs with author and per-reviewer approval status → deployments with environment, time and status);
  - approval-vs-deploy timeline;
  - verdict, reason and evidence links per control;
  - identity notes;
  - actions: open in Jira, create follow-up, "Ask Avalon" (`rovo.open()` with a prefilled prompt).
- **Exceptions:**
  - grouped by control, with reason, evidence link, owner and status (open, follow-up created, risk accepted);
  - bulk follow-up creation;
  - export.
- **Workpapers:**
  - sample builder (size, seed, population snapshot ID) with preview;
  - publish to a chosen Confluence space;
  - published list with an integrity status.
- **Runs:**
  - history table;
  - compare two runs to show changed verdicts (used for the "changed input" demo).
- **Shared states:** loading, empty, partial coverage, error with retry, permission denied, stale data.

### I4. Design system and theme

- **One parent design: the Atlassian Design System.**
  - UI Kit can't be restyled.
  - Custom UI uses `@atlaskit` components and `@atlaskit/tokens`, so buttons, inputs, tables, tabs, lozenges, modals, banners and icons look the same on every surface.
  - Tokens follow Jira's light and dark themes.
  - No hex colors, pixel spacing or custom fonts. External font and icon CDNs are blocked in Jira's frame, so everything is bundled.
- **References from Dribbble and similar sites supply composition only:** layouts, card arrangements, data visualization, timeline and chain views, illustrations.
- **Brand = yellow and black, as an accent on the Atlassian base.** The logo is yellow.
  - Used for: the logo and Rovo agent icon; a black brand band at the top of the main page with the name in yellow; yellow fills with black text for highlights, key numbers and the active run step; illustrations and decorative icons.
  - Not used for: buttons (they stay Atlassian blue), yellow text on light backgrounds, full black pages in light mode, status colors.
- **Status colors, everywhere:** pass = green ("success"); fail = red ("removed"); insufficient evidence = **grey** (neutral); running = blue ("in progress"). Yellow never means a status.
- **Outside libraries only fill gaps Atlassian leaves:**
  - Phosphor icons: Custom UI decorative spots only, one weight, colored with tokens or the brand colors. Interactive icons stay Atlassian's.
  - Charts: Recharts or visx, with Atlassian chart tokens.
  - Diagrams: React Flow for the evidence chain.
  - No full component kits (shadcn/ui, MUI, Chakra).
- **Rovo chat** can't be themed. It is branded through the icon, name, starters and answer format. No custom chat UI, because Forge LLM has no free allowance.

### I5. Design references (incoming)

Ebuka will supply references later, chosen for layout and structure, in normal colors. Use each reference only for the component it was chosen for, and recolor it with this mapping:

| What's in the reference | Becomes |
| --- | --- |
| Backgrounds | Atlassian surface tokens |
| Text and borders | Text and border tokens |
| Primary buttons and links | Atlassian blue |
| Brand moments | Black and yellow |
| Statuses | Status colors above |
| Charts | Atlassian chart palette, with yellow for one highlighted series |
| Icons and illustrations | Phosphor in black and yellow |

Reference slots:

1. Dashboard layout
2. Stat tiles
3. Evidence chain
4. Timeline
5. Charts
6. Run progress
7. Empty-state illustrations
8. Phosphor weight
9. Logo direction

The logo file (SVG or high-resolution PNG) is needed to fix the exact yellow and check contrast in light and dark modes. Then write a short theme spec: tokens, the yellow value, usage rules.

### I6. Setup

No separate Jira install. Ebuka sets up his own environment:

1. Install Node 22. The Forge changelog says Node 20 is no longer supported by the CLI; the Codegeist page still says "20 or later".
2. `npm install -g @forge/cli`
3. Create an Atlassian API token, then `forge login`.
4. `forge site provision` (Jira, Confluence, JSM, Rovo and seeded data; 90 days; one active site per account).
5. Check that Jira, Confluence at /wiki, and Rovo Chat load.
6. Install the app with `forge install --demo-site`.

The first `forge create` assigns the app to a developer space. Whether that step asks for billing details is unconfirmed.

## H. Next actions and source guide

### Three actions, in order

- [ ] Run the TWG round-trip spike (G, steps 1–3) and log what fields return. This decides the bonus and whether Avalon stands.
- [ ] Do a production deploy and install from the sharing link on a second site with `rovo:agent` and `rovo:mcp`. This proves judges can install it.
- [ ] Write the 40-case fixture file with expected verdicts *before* coding `evaluate()`. This fixes what "correct" means and becomes the demo's evidence.

### Sources, by the decision each informs

| Source | Decision it informs |
| --- | --- |
| [Codegeist rules](https://codegeist2026.devpost.com/rules) (supplied by you) | Eligibility, install requirement, tiebreak order, one-bonus cap |
| [TWG curated queries](https://developer.atlassian.com/platform/teamwork-graph/curated-queries/) | Which joins exist without raw Cypher; the 25-row cap |
| [TWG scopes](https://developer.atlassian.com/platform/teamwork-graph/scopes/) | Per-object scopes; read-only; permission filtering |
| [ExternalPullRequest object](https://developer.atlassian.com/platform/teamwork-graph/api-reference/object-types/ExternalPullRequest/) | Reviewer approvalStatus is available for the SoD test |
| [Field report: TWG from a Rovo agent](https://community.developer.atlassian.com/t/reading-the-teamwork-graph-api-from-a-forge-rovo-agent-the-failures-that-return-http-200-or-an-empty-list/103629) | Silent failures, rate limits, action size and time limits |
| [rovo:mcp module](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/) and [external-access thread](https://community.developer.atlassian.com/t/external-ai-access-and-teamwork-graph-integration-for-forge-apps/102929) | Tools are actions; Preview status; admin toggle for external clients |
| [rovo:skill module](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-skill/) and [EAP vs Preview table](https://developer.atlassian.com/platform/forge/whats-coming/) | Avoid dev-only modules in the submitted build |
| [Action module](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-action/) | `action` key; Automation agents won't call non-GET actions |
| [Judges' sites thread (staff, 11 Nov)](https://community.developer.atlassian.com/t/codegeist-2026-will-judges-test-sites-have-rovo-enabled-and-is-the-forge-llm-module-available-on-them/103823) | Rovo present on judge sites; install link isn't tied to your demo site |
| [Forge LLM pricing](https://developer.atlassian.com/platform/forge/runtime-reference/forge-llms-api-pricing/) | No free LLM allowance, so don't use Forge LLMs |
| [Deployment info module](https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-software-deployment-info/) | How to seed deployments on judges' sites |
| [JSM deployment gating](https://support.atlassian.com/jira-service-management-cloud/docs/set-up-deployment-gating/) | The native preventive alternative and its plan limits |
| [Vanta SOX ITGC](https://www.vanta.com/products/sox-itgc) | Strongest external substitute; what to learn from it |
| [Jira release page warnings](https://support.atlassian.com/jira-software-cloud/docs/use-the-release-page-to-check-the-progress-of-a-version/), [JSM incident investigation](https://support.atlassian.com/jira-service-management-cloud/docs/what-is-incident-investigation/), [Rovo MCP TWG tools](https://community.atlassian.com/forums/Atlassian-AI-Rovo-articles/Use-Teamwork-Graph-in-Rovo-MCP-Server-Open-Beta/ba-p/3227595) | Why S1–S3 were rejected |

*Method note:* all links above were opened or retrieved on 18 Nov 2026. Field reports and vendor pages are labelled as such. Nothing in this report was tested against a live site; every spike result is still pending.
