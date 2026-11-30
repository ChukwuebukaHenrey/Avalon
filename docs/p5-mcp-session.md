# P5 MCP session: kit

Proof P5 shows an external MCP client calling Avalon's `test_change` tool and getting back a structured verdict for a named change. The client is a complement to an existing compliance tool, not a replacement.

The steps below follow the Forge docs, last updated 29 Oct 2026. Both pages were read on 21 Nov 2026:

- [Rovo MCP module, "Connect tools to third-party AI clients (Preview)"](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/)
- [Build a Rovo MCP hello world app, "Connect to a third-party AI client"](https://developer.atlassian.com/platform/forge/build-a-hello-world-rovo-mcp/)

The tutorial does this on a development install, so the dev app on the demo site works. Prod is not needed.

## Facts

| Item | Value |
| --- | --- |
| MCP module | `avalon-mcp` (name "Avalon") in `Avalon/manifest.yml` |
| Tools | `test_change`, `sample_population`, `get_exceptions` |
| App id (UUID part of `app.id`) | `5fd1f336-e698-4ba0-a37f-37e30398389b` |
| Endpoint | `https://mcp.atlassian.com/forge/5fd1f336-e698-4ba0-a37f-37e30398389b` |
| Auth | OAuth 2.1 consent in the browser. You choose the site, review the scopes and tools, and approve. |
| Default | External exposure is **off** and is set per app installation, per site. |

The tools return Avalon's **stored** results: the latest run's verdict and reasons. They don't re-read Jira. To get fresh results, click **Run test** in the app before recording.

## Steps

**Ebuka, about 5 min, once:**

1. Open Atlassian Administration (admin.atlassian.com). Go to **Apps** → **Sites** → `one-atlas-cznl` → **Connected apps**.
2. Select **Avalon** and open its app details. Jira and Confluence share one Avalon installation (since dev v6.15.0). If Avalon shows once per app, turn tools on for both.
3. On the **Details** tab, scroll to the bottom. Under **TOOLS** → "Expose tools to MCP-compatible apps", select **Enable tools**.
4. Add the server to Claude Code. Type this in the Claude Code prompt:

   ```
   ! claude mcp add --transport http avalon https://mcp.atlassian.com/forge/5fd1f336-e698-4ba0-a37f-37e30398389b
   ```

5. Restart Claude Code if the tools don't appear. Then run `/mcp`, select **avalon** and authenticate.
6. A browser window opens. Pick `one-atlas-cznl`, sign in, and approve. Only you do this step; Claude never signs in for you.

**Recording, about 3 min:**

1. Start a screen recording (Win + Alt + R).
2. In Claude Code, ask: *"Use the Avalon MCP tool test_change for PLAT-33569 and show me the verdict for each control."* PLAT-33569 is the planted segregation-of-duties failure. After a reseed, use its new key: the change titled "Change approver is also the sole PR approver".
3. Then ask: *"Call get_exceptions for Q4 2026."* This shows the period-level view.
4. Switch to the Avalon page for that change and show that the verdicts and reason match word for word.
5. Stop the recording.

Then tell Claude the recording's file name. Claude writes README §5: what was called, what came back, and that it matches the app.

## If it fails

- **Not in the site list on the consent screen:** tools aren't enabled for that site (step 3).
- **The tools list is empty:** check that the dev deployment still has the `rovo:mcp` module (`forge deploy -e development`), then reconnect.
- **The tool says it has no stored result for the change:** run a test in the app first.
- This feature is in Preview. If the endpoint shape has changed, read the two docs pages above again before debugging.
