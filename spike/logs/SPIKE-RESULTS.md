# Spike results: Teamwork Graph round trip

Fill this in from the spike page and `forge logs`. Keep raw logs next to it (`dev-run-*.txt`). Redact nothing that a judge would need, but don't commit API tokens.

## Environment

- Date: 2026-11-18
- Site(s): one-atlas-cznl.atlassian.net (cloudId 530de97c-0a4f-47c3-8a27-9a5c9f089876); second site:
- App: avalon-spike, `ari:cloud:ecosystem::app/d5a062e1-e206-46e7-af7a-955d63434bc5`, Developer Space Ebukalabs
- Forge CLI: 15.1.0, Node 22.23.5, @forge/api 8.5.0
- Installer an org admin? assumed yes (Ebuka provisioned the demo site); not checked in admin.atlassian.com
- Developer Space needed billing details? No (Ebuka, 18 Nov)
- `forge lint`: no issues. `forge deploy -e development` with `rovo:agent`, `action` and `rovo:mcp`: no warnings.

## 1. Seed

| Item | Result |
| --- | --- |
| Work item key | PLAT-33510 (run 1, 2026-11-18 12:49:51 UTC) |
| devinfo bulk HTTP status and body | 202; PR `pr-PLAT-33510` accepted; no failed entities or unknown keys |
| deployments bulk HTTP status, accepted/rejected | 202; 1 accepted, 0 rejected |
| Development panel shows PR | |
| Deployments panel shows Production | |

## 2. TWG reads (as the user)

Raw: `logs/dev-run-1.txt`, `logs/query-1.raw.json` (gitignored).

| Query time (UTC) | Work item | Seconds since seed | PRs | Reviewers + statuses | Deployments | Errors | Latency (ms) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-11-18 12:50:15 | PLAT-33510 | 24 | 1 | 2: APPROVED, NEEDSWORK (`user: null`) | 1, PRODUCTION, SUCCESSFUL | none | PR 368, deploy 327 |

- Echo OK: yes (69 ms). Operation names `avalon_<op>` accepted.
- Introspection available: yes. `Query`, the connections, `User`, `AtlassianUser`, `ThirdPartyUser`, `ExternalReviewer`, `ExternalDeployment`, `ExternalEnvironment` and `ExternalPipeline` all introspect (~50 ms each).
- PR node: union `JiraWorkItemLinkedExternalPullRequestsResponse` → `ExternalPullRequest`. Returned: `id` (graph ARI), `title`, `displayId`, `status` MERGED, `url`, `commentCount`, `lastUpdatedAt`, `provider{name}`, `pullRequestId`, `repositoryId`, `thirdPartyId`, `reviewers[]{approvalStatus,user}`. **`createdAt`, `createdBy` and `lastUpdatedBy` are null.**
- **Identity: `author` null, every `reviewers[].user` null.** `User` = union of `AtlassianUser{id accountId name email}` and `ThirdPartyUser{id name email externalId}`. Jira's own devinfo store kept the accountIds (`GET /rest/devinfo/0.10/repository/...` returns `author.accountId` and `reviewers[].accountId`). The seed sent accountId + name only (no email, which the site hides). No TWG scope exists for ThirdPartyUser. Run 2 tests email-based and self identities.
- Deployment node: union → `ExternalDeployment`. Returned: `environment{id displayName type: PRODUCTION}`, `state` SUCCESSFUL, `createdAt` and `lastUpdatedAt` (= submitted `lastUpdated`), `pipeline{id displayName url}`, `label`, `displayName`, `description`, `externalId`, `url`, `provider`. `deploymentSequenceNumber`, `duration`, `creator`, `author` and `owners` are null.
- Scope errors, or HTTP 200 with errors: none on any call.

### Run 2: identity variants (PLAT-33511, seeded 13:00:54 UTC)

Raw: `logs/dev-run-2.txt`, `logs/query-PLAT-*.raw.json` (gitignored). The query selected every `AtlassianUser` and `ThirdPartyUser` field on `author` and `reviewers[].user`.

| Query time (UTC) | Work item | Seconds since seed | PRs | Identity in TWG | Deployments | Errors | Latency (ms) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 13:00:41 | PLAT-33510 (re-query) | 650 | 1 | author null; reviewers APPROVED:null, NEEDSWORK:null | 1 | none | PR 435, deploy 338 |
| 13:01:06 | PLAT-33511 | 12 | 3 | all three PRs: author null, every reviewer user null | 1 | none | PR 330, deploy 318 |

What Jira's devinfo store kept, per variant (`GET /rest/devinfo/0.10/repository/{id}`, as the app):

| Variant | Sent | Jira stored | TWG returned |
| --- | --- | --- | --- |
| acct | accountId + name | accountId only | null |
| email | name + synthetic email, no accountId | nothing (`author: {}`, reviewers status only) | null |
| me | your accountId + real email + name (author); B by accountId; C by email | author accountId; B accountId; C nothing | null |

Conclusions:

1. **Linking is fast.** PRs, reviewer `approvalStatus` and production deployments appear in TWG within 12–24 s of submission.
2. **TWG does not return PR people for app-submitted dev info** in any form tried, at least within 11 min. Jira normalises identities to an accountId and drops name and email. Emails that don't match an account are discarded.
3. **The identity source is therefore Jira's devinfo store**, read as the app (`GET /rest/devinfo/0.10/repository/{repoId}`). It returns `author.accountId` and `reviewers[].accountId` for data this app submitted. It cannot read other providers' data (GitHub, Bitbucket), so on real customer data C2/C3 identity needs either TWG identities (unproven) or the identity-mapping table (brief I1 #3). Otherwise the result is "insufficient evidence".
4. Still open: whether identities appear after hours. Re-query PLAT-33510 at about +4 h and +24 h.

## 3. Rovo agent and MCP

- Agent visible in Rovo Chat:
- Agent called `get-change-evidence` and the TWG call worked from the action (asUser): **not yet.** Ebuka messaged the agent on 18 Nov. Neither environment's logs show any `get-change-evidence` invocation, so the action was not called. Screenshot `assests/fp.png` shows why: the question went to the default **Rovo** agent, not to "Avalon Spike". Rovo answered from Jira fields ("no supporting evidence"). Retest with Avalon Spike selected. The Confluence production install was removed on 18 Nov, leaving only the Jira dev install on this site.
- External MCP toggle found and client call result:

## 4. Production and sharing link

- `forge deploy -e production` output (warnings about rovo:agent / rovo:mcp?): **deployed 2026-11-18 ~13:05 UTC, lint clean, no warnings.** Production accepts `rovo:agent`, `action` and `rovo:mcp`, unlike EAP modules such as `rovo:skill`. Distribution page: https://developer.atlassian.com/console/myapps/d5a062e1-e206-46e7-af7a-955d63434bc5/manage/distribution
- Sharing enabled, link obtained: **yes (18 Nov).** The first link was generated for `product=confluence`.
- Install from that link: **succeeded**, but onto the same demo site and into **Confluence** (installation `6c37bf1d…`, production, v2). The spike's global page and devops modules are Jira modules, so this doesn't test the Jira flow. It does show the production install with `rovo:agent` and `rovo:mcp` going through from a link.
- Install on second site from link: **installed** (Jira link, a fresh free Jira site under a second account, 18 Nov). The first Seed failed with `"Need 3 active human users, found 1"`: a fresh site has only its owner. **Design finding for the real seeder:** it must not depend on site users. The seeder now pads missing roles with synthetic `avalon-demo-*` identities (deployed to prod + dev). A second Seed failed with HTTP 404 (project `TEST` does not exist). The seeder now falls back to the first software project. **Third Seed succeeded: SCRUM-5. Query: 3 PRs, 6 reviewers [APPROVED, NEEDSWORK ×3 pairs], 1 deployment, 7 s after seeding, echo OK, introspection available** (output pasted by Ebuka, 18 Nov). The production build, installed from the sharing link on a different site under a different account, works as on the demo site.
- Agent and MCP tool present on second site:

## Decision (reversal table, brief section F)

- [x] PRs with reviewer approvalStatus **and** production deployments within 15 min → proceed, TWG primary bonus. **Chosen 18 Nov**, with one caveat: TWG returns PR people as null. Identity comes from Jira's devinfo store (app-submitted data) or the identity-mapping table.
- [ ] Deployments only → proceed; reviewers from app-submitted devinfo; TWG primary only if it still carries the join
- [ ] Nothing, or over 24 h → direct Jira data, Agents bonus primary
