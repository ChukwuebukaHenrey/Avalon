# Avalon spike: Teamwork Graph round trip

This throwaway Forge app answers three questions before Avalon is built:

1. Do PRs and deployments that a Forge app submits through `devops:developmentInfoProvider` and `devops:deploymentInfoProvider` come back through Teamwork Graph (TWG) curated queries? Do reviewer `approvalStatus` and the deployment environment come back too? How long does it take?
2. Which fields do `jiraWorkItemLinkedExternalPullRequests` and `jiraWorkItemLinkedExternalDeployments` actually return, and do any scope errors appear?
3. Does an app with `rovo:agent`, `action` and `rovo:mcp` deploy to **production** and install from a **sharing link** onto a second site?

The answers feed the reversal table in the research brief (section F).

## What it contains

| Part | What it does |
| --- | --- |
| Global page "Avalon Spike" (UI Kit) | **Seed**, **Query Teamwork Graph** and a raw-query box |
| Seed (resolver) | As you: creates a `PLAT` Task labelled `avalon-spike` and picks three site users (A, B, C). As the app: posts one merged PR to `/rest/devinfo/0.10/bulk` (author A; B `APPROVED`; C `NEEDSWORK`) and one successful `production` deployment to `/rest/deployments/0.1/bulk`. It stores `seededAt` in an issue property. |
| Query (resolver) | As you: runs TWG `echo`, introspects the schema to find the real node types and fields, then pages both curated queries for the work item ARI `ari:cloud:jira:<cloudId>:issue/<id>`. It records latency, errors and `extensions` per call. It also reads back what Jira stored (deployment and repository, as the app) to compare. |
| `get-change-evidence` | A GET `action`, used by the `rovo:agent` "Avalon Spike" and listed as a tool in `rovo:mcp` |

Every result is also written to the function log with the prefix `AVALON_SPIKE`, so `forge logs` collects the spike log without copying from the browser.

## Run it

You need: Node 22, Forge CLI 15+, `forge login` done, and the demo site `one-atlas-cznl.atlassian.net`.

### 0. Developer Space (one-off, browser)

New Forge apps must belong to a Developer Space, and this account has none yet (`forge developer-spaces list` says so).

1. Go to https://developer.atlassian.com/console/myapps/
2. Create a Developer Space. Note whether it asks for billing details; the brief lists that as unconfirmed.
3. Check: `forge developer-spaces list` shows the space and its ID.

### 1. Register, deploy, install (development)

```sh
cd ~/Avalon/spike
npm install
forge register avalon-spike -s <developer-space-id> -y   # writes app.id into manifest.yml
forge lint
forge deploy -e development
forge install --site one-atlas-cznl.atlassian.net --product jira -e development
```

At install, accept all scopes. **Install as an org admin.** Field reports say the TWG scopes need one.

### 2. Seed and query

1. In Jira, open **Apps → Avalon Spike**.
2. Leave the project as `PLAT` and the work item blank, then click **Seed**. Note the new key, for example `PLAT-123`.
3. Click **Query Teamwork Graph** straight away, then again at about 1, 5 and 15 minutes. If nothing has appeared by 15 minutes, query again after a few hours and at 24 hours (the reversal table's limits).
4. While that runs, open the work item. Its Development panel should show 1 pull request, and its Deployments panel should show Production.

Collect the log:

```sh
forge logs -e development --limit 200 > logs/dev-run-1.txt   # gitignore covers *.raw.json only; check before committing
```

### 3. Rovo agent and MCP (development)

1. Open Rovo Chat → Agents → **Avalon Spike**. Ask: "What evidence is linked to PLAT-123?"
2. Check that it calls `get-change-evidence` and reports two reviewers (APPROVED, NEEDSWORK).
3. Optional, for external MCP: in Atlassian Administration, enable "Expose tools via external MCP endpoint" for the app. Then connect an MCP client and call `get-change-evidence`.

### 4. Production and sharing link

```sh
forge deploy -e production
forge install --site one-atlas-cznl.atlassian.net --product jira -e production   # optional on site 1
```

1. In the Developer Console, open the app → **Distribution** → enable sharing and fill the required fields. Copy the installation link.
2. Open the link while signed in as an admin of a **second** site (a friend's demo site, or a free developer site).
3. Record any warning about `rovo:agent` or `rovo:mcp`. On the second site, repeat step 2 (Seed, Query) with a software project key that exists there.

## What to record

Fill `logs/SPIKE-RESULTS.md` (template in this folder) from the page output and `forge logs`:

| Question | Where to read it |
| --- | --- |
| Echo works as you | `summary.echoOk` |
| PR node type and fields | `twg.prField`, first node in `twg.pullRequests.nodes` |
| Reviewer approval status present | `summary.reviewerStatuses` should be `["APPROVED","NEEDSWORK"]` |
| Reviewer and author identity | `nodes[0].author`, `nodes[0].reviewers[].user`. Is there an Atlassian account ID? |
| Deployment environment type and time | `summary.deploymentEnvironmentFields`, first node in `twg.deployments.nodes` |
| Latency from seed to visible | `secondsSinceSeed` on the first query where counts are non-zero |
| Scope or HTTP-200 errors | `summary.twgErrors`, `twg.*.extensions` |
| Jira stored the data | `summary.jiraHasDeployment`, `summary.jiraHasRepository` |
| Production deploy and link install | CLI output and screenshots |

## Known unknowns going in

- ExternalDeployment and User fields are not documented, so the query introspects the schema. If introspection is off, it falls back to documented PR fields only and the raw-query box is for probing.
- Whether `asUser()` TWG calls work from a Rovo action invocation. The action calls the same code and logs the outcome.
- The devinfo PR `author` and `reviewers` carry Atlassian `accountId`s from the site. Whether TWG resolves them to `AtlassianUser` is part of what this spike measures.
