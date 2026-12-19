# Install and try Avalon

Use the Forge installation link provided in the Codegeist submission.

Use a fresh Atlassian Cloud test site. The sharing link installs **Avalon**. In the video, **Avalon Release Check** and **Avalon Release Auditor** identify the isolated test installation. Your Jira keys will differ.

Allow about 15 minutes after preparing the site. Seeding creates Jira records, simulated development data and an approval field if needed. It also sets the demo scope and service account in Avalon.

## 1. What you need

- An Atlassian Cloud site with **Jira** and **Confluence**. Free plans work.
- **Site admin** rights for installation and **Jira admin** access for setup. Use a test project where you can create, assign, link and edit work items.
- For the optional agent and MCP checks, enable Rovo on the site.

## 2. Prepare the site for the demo data

The demo seeds 34 change scenarios with different people in each role, so the site needs enough real users and a project that can hold Avalon's "Approved by" field.

1. **Users.** The seeder requires at least six active human Atlassian accounts visible to the setup user. It checks this before creating data. You only need to sign in with your own account.
2. **Space (project).** Create a **company-managed** software space with the key **`PLAT`** (sidebar **Spaces → + → Scrum → Use template → Company-managed**, name `Platform`, key `PLAT`). Newer Jira calls projects "spaces". If `PLAT` is missing, the seeder picks the first visible software project or falls back to another visible project. Prepare `PLAT` first to avoid seeding elsewhere. Team-managed spaces may reject the "Approved by" field.
3. **Confluence space.** Create a team space such as **IT Operations** where you can publish pages. Limit readers to people who may see the workpaper. Personal spaces are excluded.

## 3. Install from the sharing link

1. Open the Avalon installation link from the submission in a browser signed in to your test site.
2. Choose your site, choose **Jira**, review the permissions and select **Install**.
3. Connect Avalon to **Confluence** on the same site. Open the same link again, choose the same site and **Confluence**. Jira is Avalon's required app and Confluence is optional. Both share one installation and one data store, so workpapers and external agents see the runs made in Jira.

## 4. Load the demo data

1. In Jira, open **Apps → Avalon → Settings**. The admin page is also under **Jira settings → Apps → Avalon settings**.
2. Open the **Demo data** tab and select **Seed demo evidence**. Keep the page open. Seeding first creates the "Approved by" field, then runs in batches, then waits about a minute until the simulated deployment times are in the past. When it finishes, it shows the seed tag, the project and the number of cases submitted.
   - Two cases are skipped on most sites, and that is expected. F06 needs a "Declined" status in the workflow. F08 needs the "Approved by" field on the create screen.
3. Select **Verify demo**. Avalon reads each seeded change back through Jira and the Teamwork Graph and checks every verdict against its hand label. Expect **all submitted cases to match** (32/32 on a standard site).
4. Optional: open the **Health** tab and select **Run health check**.
5. In **Release integrity · Synthetic demo data**, note the local Jira key for **CHG-102**. A seed created before the release check has no commit evidence. Preserve it and use a fresh test installation for this walkthrough.

## 5. Run a test

1. In Jira, open **Apps → Avalon**.
2. Select the quarter in which you seeded the demo and click **Run test**. Keep the page open while Avalon reads the graph as you. Leaving the page pauses the run, and you can resume it later.
3. In the filmed release check, 29 of 30 changes were tested. Ten passed, 16 failed and three had insufficient evidence. One deployment had no linked change record. Your counts may vary with workflow, visibility and timing.
4. Select any change to see its evidence chain, the approval-vs-deployment timeline and the reason for each control.

### Two changes to inspect

1. On **Overview**, select **Review** beside the release warning, or open **Changes → Release integrity → Mismatch**. Open **CHG-102**. All four controls pass. The first deployment matches the approved commit `a7f92bc`. Avalon shows a recorded push on the release branch between deployments. The second deployment uses `e4b81da`, so Avalon flags a separate mismatch.
2. Clear the filters and search **CHG-131**. Deployment came 2 hours and 14 minutes before approval. C1 fails. The commit comparison is **Unverified**.
3. In the filmed run, only CHG-102 had comparable revision evidence. The demo supplied the commits and push. It did not read them from a live CI pipeline. Old runs without the advisory display **Not evaluated**.

## 6. Publish a workpaper

1. Open the **Workpapers** tab, set **Sample size** to **10** and **Seed** to **2026**, and select **Preview sample**. Reusing the same run, sample size and seed reproduces the draw.
2. Choose your test space and select **Publish workpaper**. The publisher must be able to browse every change record in the run.
3. Select **Open in Confluence**. Find **Release integrity** and the C1 failures. They are reported separately from the random sample.
4. Back in **Workpapers → Published workpapers**, select **Check now** under **Integrity**. To test edit detection, edit a separate disposable report and repeat the check. Look for **Modified after publishing**.

## 7. Ask the agent (Rovo)

1. Select **Ask Rovo**, start a new chat and choose **Avalon Auditor**.
2. Replace the example key with the Jira key for **CHG-102** on your site. Ask “Which deployment of PLAT-33647 differed from the approved commit? Include the run ID.” Check the returned run ID against the completed run in **Workpapers**.
3. Repeat with your key for **CHG-131** and ask “How long was this change live before approval?” To refresh the evidence, run the test again in Jira. The agent reads saved results.

### Optional MCP check in Kiro

1. A site admin can enable the tools in Atlassian Administration under **Connected apps → Avalon → Details → Enable tools**. Use an MCP client that supports Atlassian sign-in. The rest of the walkthrough works without Kiro.
2. In a new Kiro workspace, create `.kiro/settings/mcp.json` with this configuration.

```json
{
  "mcpServers": {
    "avalon": {
      "url": "https://mcp.atlassian.com/forge/5fd1f336-e698-4ba0-a37f-37e30398389b",
      "oauth": { "mode": "browser" },
      "oauthScopes": ["read:me", "read:account", "offline_access", "read:jira-work"],
      "autoApprove": [],
      "disabled": false,
      "timeout": 300000
    }
  }
}
```

3. Connect **avalon** and sign in to Atlassian. Select your test site and the production Avalon installation. Review the requested read and refresh access. These checks require no write scope.
4. Ask Kiro to call `test_change` with the same local Jira key. Compare the run ID, verdict and reason. Use `sample_population` for the same quarter, size and seed to reproduce the draw. Sampling logs the draw. Use `get_exceptions` for control exceptions. Tool names may include the installation tag.
5. When finished with a temporary test, disconnect the client and revoke its access in the connected apps section of your Atlassian account.

**For real projects**, set the deployment scope in Avalon settings to cover each project that deploys to production, for example `project in (PLAT, PAY)`. Avalon can only check deployments your tools report to Jira. A missing Jira work item can leave a deployment outside that scope.

## 8. Remove the demo data

In **Avalon settings → Demo data**, select **Reset demo** and confirm only on a disposable installation you control. This deletes the seeded issues and their development data. To remove the app, go to **Settings → Apps → Manage apps** in Jira and in Confluence.

## Limits

- Runs only make progress while the Avalon page is open, because Teamwork Graph reads work as the signed-in user from the page.
- Pull request merge times come from the graph's last-updated time.
- People on pull requests from outside tools need an identity mapping (Avalon settings → People). Until they are mapped, C2 and C3 report "insufficient" for them.
- The rules engine decides verdicts. Demo scenarios and release evidence are synthetic. Seeding uses real accounts on the test site.
