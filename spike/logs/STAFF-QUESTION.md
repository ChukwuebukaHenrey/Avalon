# Question for Atlassian staff (developer community, Codegeist 2026)

**Title:** `requestTeamworkGraph` works from a UI resolver but returns "User is not permitted to query this organization" inside a Rovo action

Hi. I'm building a Codegeist 2026 entry. A Teamwork Graph curated query works when my Forge app calls it from a UI Kit resolver. The same query fails when the same app calls it from a Rovo `action` invoked by the app's own `rovo:agent`.

**Setup**

- Forge app `ari:cloud:ecosystem::app/d5a062e1-e206-46e7-af7a-955d63434bc5`, development environment, installed in Jira on a Forge demo site (I can share the site in a DM).
- `@forge/api` 8.5.0, runtime `nodejs22.x`, Forge CLI 15.1.0.
- Scopes: `read:jira-work`, `read:jira-user`, `read:graph:issue:jira`, `read:graph:pull-request:external`, `read:graph:deployment:external`, `read:graph:user:atlassian`, `read:chat:rovo` (plus dev-info and deployment write scopes). The installer is the site owner.
- Call: `api.asUser().requestTeamworkGraph(query, { id, first: 25, after: null }, 'avalon_linkedExternalPullRequests')`. The query is `jiraWorkItemLinkedExternalPullRequests(id: $id, first: $first, after: $after)`, and the same with `jiraWorkItemLinkedExternalDeployments`.
- `id` = `ari:cloud:jira:<cloudId>:issue/66401`.

**What happens**

| Caller | Same user? | Same ARI and query? | Result |
| --- | --- | --- | --- |
| UI Kit resolver (`jira:globalPage`) | yes | yes | HTTP 200, data returned (3 PRs with reviewer `approvalStatus`, 1 production deployment) |
| `action` (actionVerb GET) invoked by the app's `rovo:agent` in Rovo Chat | yes | yes | `errors`: "User is not permitted to query this organization", and "The field at path '/graphStore/cypherQueryV2' was declared as a non null type… 'GraphStoreCypherQueryV2Connection'"; `data` null |

In the same action invocation, `api.asUser().requestJira()` for the same issue succeeds.

The action's `payload.context` contains `agentId`, `accountId`, `cloudId`, `moduleKey` and `userAccess`, and `payload` also has `orgId` and `contextToken`. The function context has `principal`, `installContext`, `installation` and `workspaceId`.

Failing invocations (UTC, 18 Nov 2026): 16:36:23, 16:36:47, 17:16:25, 17:20:27, 17:21:24, 18:54:38 (the last after adding `read:chat:rovo` and upgrading the install). Invocation IDs on request.

**Questions**

1. Is `requestTeamworkGraph` supported from a Rovo action invocation? If so, what is missing: a scope, an org-level permission, or a header such as org ID?
2. If it isn't supported yet, is that documented anywhere, and is it planned?
3. Will judges' demo sites behave the same, so that we should read the graph from page-driven resolvers only and have actions serve stored results?

Thanks!
