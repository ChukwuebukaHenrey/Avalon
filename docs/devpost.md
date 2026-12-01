# Devpost submission draft

- **Category:** Specialized Industries (financial services).
- **Bonus:** **Best Teamwork Graph Integration** (one bonus counts). The graph carries the cross-tool join Avalon depends on: change → work items → pull requests with reviewer state → production deployments, read as the user, with no code-host credentials or egress. Without it Avalon couldn't run on Atlassian. The agent and MCP are shown as supporting features. (Bonus list as reported 1 Dec: Rovo agent, MCP app, Teamwork Graph integration, Marketplace. Check the official rules page before submitting.)
- **Fill before submitting:** YouTube link, installation link (new prod app `605fcb48…` → Distribution), repo URL.

## Name and tagline

**Avalon:** every production change tested against SOX and SOC 2 change controls, with a workpaper for auditor review in Confluence.

## Inspiration

Every quarter, IT auditors and control owners test change management: was each production change approved before it shipped, peer-reviewed by someone other than its author, and kept separate from the person who approved it? The evidence is scattered across work items, pull requests and deployment logs, so teams sample a few dozen changes by hand. It takes days. The worst failures hide between records: a change approver who is also the only code reviewer looks fine on each record separately.

## What it does

Avalon is a Forge app for Jira and Confluence. It tests **every** production change in a period, not a sample, against four controls:

- **C1:** approved before the first production deployment. Emergency changes must be retro-approved within 72 h.
- **C2:** every merged pull request approved by a non-author.
- **C3:** segregation of duties.
- **C4:** every production deployment traced to a change record, including production deployments on work items with no change record at all (orphans).

Each verdict is `pass`, `fail`, `insufficient` or `not_applicable`, with a precise reason such as "deployed 2 h 14 min before the change was approved". Missing or hidden evidence is `insufficient`, never `pass`.

From the results, Avalon:

- draws a **reproducible sample** (a seed plus a population snapshot);
- publishes a **workpaper** to Confluence with a content hash, the sampling seed, and a log of every sample drawn before it was published, and reports later edits;
- offers a **Rovo agent** (*Avalon Auditor*) that explains verdicts, refuses to change them and drafts follow-up work items after confirmation;
- shows each change's **evidence chain** and an approval-vs-deployment timeline, and lets you **change the evidence** (a reviewer switches to "changes requested") to watch the verdict follow on the next run;
- respects **Jira permissions** on every stored result: the page, agent and MCP tools only show changes the caller can browse;
- exposes three **MCP tools** (`test_change`, `sample_population`, `get_exceptions`) so auditors' own AI tools can pull the same stored verdicts.

## How we built it

- **Forge:** a Custom UI global page, a UI Kit admin page and issue panel, Forge SQL for runs and results, Rovo actions and agent, `rovo:mcp`, and development and deployment info providers for the synthetic demo data.
- **Teamwork Graph:** read as the signed-in user, for the pull requests, reviewer states and deployments linked to each change's work items. It's the join that makes per-change testing possible without code-host credentials. Reads retry on transient graph errors, and a read that still fails makes the change `insufficient`, never `pass`.
- **A pure, deterministic `evaluate()`:** no LLM decides anything. The rules are written in `engine/CONTROLS.md` and tested against 43 hand-labelled fixtures, all matching.
- **One installation shared by Jira and Confluence** (Forge app compatibility), so workpapers and MCP tools read the same stored runs.
- **No external egress and no Forge LLM.** Data stays in Atlassian.

## Challenges

- Teamwork Graph reads only work as the user from UI resolvers, not inside Rovo actions. Actions and MCP tools therefore read stored results, and the agent can never compute or alter a verdict.
- The graph returned pull-request people as null in our spike. Avalon reports `insufficient` until identities are mapped, rather than guessing.
- Separate Jira and Confluence installs had separate storage, so the MCP endpoint saw no runs. We moved to a single multi-app installation.

## Accomplishments

- A clean install from the sharing link onto a fresh Free site: seed and verify matched 32 of 32 scenarios, and the run gave the same results as the demo site.
- Reproducible samples: the MCP tool and the Confluence workpaper returned the identical 10-change sample for the same seed.
- On one month of real open-source history (offline, pseudonymised), every change passed a repository-level review check, yet 74% had no separate authorization: the per-change segregation-of-duties gap Avalon is built to find.
- A control mapping to the SOX ITGC change-management control and the SOC 2 change-management criteria, with public sources.

## What we learned

<!-- Ebuka: one or two sentences in your own voice. -->

## What's next

- Scheduled background runs (today the page must stay open, because graph reads are user-only).
- Deployments that no tool linked to any Jira work item are outside Avalon's view today; a direct deployment-tool source would close that. Also a check that changes were tested before deploy.
- Practitioner review feedback (P7) folded into the workpaper format.
- A JSM approvals adapter, so approvals don't need the "Approved by" field.

## Built with

Forge, Custom UI, UI Kit, Forge SQL, Teamwork Graph, Rovo agents and actions, Rovo MCP, Jira, Confluence, Node.js, React.

## Testing instructions (private field, for judges)

1. Install from the sharing link into Jira, then open the link again for Confluence.
2. Follow `INSTALL.md` (about 15 min): 6 users, a company-managed `PLAT` space and a Confluence space; then Seed, Verify, Run test and Publish.
3. The Rovo agent and MCP need Rovo on the site.
