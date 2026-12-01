# Install and try Avalon

Avalon is a Forge app for Jira and Confluence. It tests every production change in a period against four change-management controls and publishes an auditor-ready workpaper to Confluence. The steps below install it from its sharing link and load synthetic demo data. It takes about 15 minutes.

## 1. What you need

- An Atlassian Cloud site with **Jira** and **Confluence**. Free plans work.
- **Site admin** rights on that site.
- For the Rovo agent and MCP tools only: Rovo on the site. Everything else works without it.

## 2. Prepare the site for the demo data

The demo seeds 34 change scenarios with different people in each role, so the site needs enough real users and a project that can hold Avalon's "Approved by" field.

1. **Users.** The site needs at least **6 active users**. Seed checks this first and stops, creating nothing, if there are fewer. On a new site, invite 5 more people (Settings → User management → Invite users). Any addresses you control will do.
2. **Space (project).** Create a **company-managed** software space with the key **`PLAT`** (sidebar **Spaces → + → Scrum → Use template → Company-managed**, name `Platform`, key `PLAT`). Newer Jira calls projects "spaces". If there's no `PLAT` space, Avalon uses the first software space it finds. Team-managed spaces may reject the "Approved by" field.
3. **Confluence space.** Create a Confluence space for workpapers (**Spaces → Create space → Blank space**, for example name `IT Operations`, key `ITO`). A new Confluence site may have none, and Avalon's publish list shows only team (global) spaces, not personal ones.

## 3. Install from the sharing link

1. Open the Avalon installation link.
2. Choose your site, choose **Jira**, review the permissions and select **Install**.
3. Connect Avalon to **Confluence** on the same site: open the same link again, choose the same site and **Confluence**. Jira is Avalon's required app and Confluence is optional. Both share one installation and one data store, so workpapers and external agents see the runs made in Jira.

## 4. Load the demo data

1. In Jira, go to **Settings (⚙) → Apps → Avalon settings**.
2. Open the **Demo data** tab and select **Seed demo evidence**. Keep the page open. Seeding first creates the "Approved by" field, then runs in batches, then waits about a minute until the simulated deployment times are in the past. When it finishes, it shows the seed tag, the project and the number of cases submitted.
   - Two cases are skipped on most sites, and that is expected. F06 needs a "Declined" status in the workflow. F08 needs the "Approved by" field on the create screen.
3. Select **Verify demo**. Avalon reads each seeded change back through Jira and the Teamwork Graph and checks every verdict against its hand label. Expect **all submitted cases to match** (32/32 on a standard site).
4. Optional: open the **Health** tab and select **Run health check**.
5. Optional, to see a verdict follow the evidence: under **Try changed evidence**, select **Request changes on F01**, wait about a minute, then run the test (§5). The clean change CHG-101 now fails C2, and **Runs → Compare** shows that single change. Select **Restore approval** afterwards.

## 5. Run a test

1. In Jira, open **Apps → Avalon**.
2. Keep the current quarter selected and select **Run test**. Keep the page open while it runs, because Avalon reads the graph as you. Leaving the page pauses the run, and you can resume it later.
3. Expect about 30 change records: about 10 pass, 16 fail, 3 insufficient and 1 not in scope. The **Deployments with no change record** tile should show **1** (case F39); the Exceptions tab lists it.
4. Select any change to see its evidence chain, the approval-vs-deployment timeline and the reason for each control.

## 6. Publish a workpaper

1. Open the **Workpapers** tab, choose a sample size and seed, and select **Preview sample**. The same seed always gives the same sample.
2. Choose a Confluence space and select **Publish**.
3. Open the page. It carries the seed, the sample, the exceptions and a content hash. If anyone edits the page later, the Workpapers tab reports **Modified after publishing**.

## 7. Ask the agent (Rovo)

1. Select **Ask Rovo**, start a new chat and choose **Avalon Auditor**.
2. Try:
   - "Explain why PLAT-… got its verdict"
   - "What are the exceptions for this quarter?"
   - "Draw a sample of 10 with seed 2026"
   - "Create a follow-up for PLAT-… C1" (it asks you to confirm first)
3. The agent reads stored results only. It quotes verdicts and reasons word for word and can't change them. Like the page, it only shows changes you can browse in Jira.

**On a real site:** set the deployment scope (Avalon settings → Scope) to every project that deploys to production, for example `project in (PLAT, PAY)`, or `project IS NOT EMPTY` to check every work item Jira knows was deployed. Avalon can only see deployments your tools report to Jira, so make your pipeline refuse production deploys without a Jira work item key; that preventive rule is what makes the orphan check complete.

## 8. Remove the demo data

In **Avalon settings → Demo data**, select **Reset** and confirm. This deletes the seeded issues and their development data. To remove the app, go to **Settings → Apps → Manage apps** in Jira and in Confluence.

## Limits

- Runs only make progress while the Avalon page is open, because Teamwork Graph reads work as the signed-in user from the page.
- Pull request merge times come from the graph's last-updated time.
- People on pull requests from outside tools need an identity mapping (Avalon settings → People). Until they are mapped, C2 and C3 report "insufficient" for them.
- Avalon uses no AI model to decide verdicts. The rules engine is deterministic, and all data in the demo is synthetic.
