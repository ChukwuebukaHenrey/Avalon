# Demo video script (target 4:40, hard limit under 5:00)

## What the video has to do

From the Codegeist 2026 rules (Devpost blocked automated reads on 3 Dec, so this comes from the research brief and search snippets; check the live rules page once before upload):

- Under 5 minutes, public on YouTube, shows the project working and any bonus-prize specifics. No copyrighted music, no third-party trademarks.
- The installed app must "function as depicted in the video": record only what the sharing-link install does.
- Judging is five criteria at 20% each: Technological Implementation, Design (a complete, coherent product experience, not a proof of concept), Potential Impact (a real problem for a real audience), Innovation, Presentation (works end to end).
- Some guides say judges need not watch past 3:00, so the problem, the Atlassian story, the run, the catch and the workpaper all land by 3:00.
- Bonus target: **Best Teamwork Graph integration.** Say "Teamwork Graph" on screen and in voice where it does the work.

Audience rule for the voice: assume the viewer has never used Jira. Every Atlassian product is named once with a plain-words gloss. No jargon (ITGC, devinfo, resolver, JQL).

**Record on the demo site (one-atlas-cznl, dev app).** Before recording:

- Run a fresh test on Q4 2026. The keys below are from the 30 Nov reseed; replace them if they changed.
- Hide the MCP client's name and banner (crop to the tool call and JSON, or blur the title bar).
- Browser zoom 110–125 %, notifications off, bookmarks bar hidden, 1080p.
- Have Jira's dark theme one click away for beat 4.

Time marks are in brackets. Voice runs at about 150 words a minute.

## 1. The problem, for anyone [0:00–0:30]

**Screen:** title card "Avalon: every production change, tested." Then a simple animated line: *code change → review → approval → release to customers*.

**Voice:** "Every time a company changes the software that runs its business, someone has to prove the change was done safely: approved before it went live, checked by a second person, and never controlled by one person alone. Public companies must prove this for SOX, the US law on financial reporting. Software companies prove it to customers in SOC 2 reports. Today auditors prove it by hand, a sample at a time, and it takes days."

## 2. Where the evidence lives, and why Atlassian [0:30–0:55]

**Screen:** a simple labelled diagram (no third-party logos): **Jira** (change requests and work items) → linked **code reviews** and **releases** → **Teamwork Graph** connecting them → **Avalon** → **Confluence** workpaper, with **Rovo** beside it.

**Voice:** "In many teams the evidence already sits in Atlassian. Jira holds the change requests and the work. Code reviews and releases are linked to that work, and Atlassian's Teamwork Graph connects all of it in one place. Avalon is an app built on Forge, Atlassian's app platform, so it runs inside Atlassian, reads only what the signed-in person is allowed to see, and no data leaves."

## 3. Run the test [0:55–1:30]

**Screen:** Jira → Apps → Avalon. Click **Run test** → progress → the band: 29 tested, 10 pass, 16 fail, 3 insufficient. Point at the **Deployments with no change record** tile (1). Hover the four control chips.

**Voice:** "One click tests every change that reached production this quarter. For each one, Avalon follows the Teamwork Graph from the change request to its code reviews, its reviewers and its releases. Then it checks four rules: approved before release, reviewed by someone other than the author, no one person holding both gates, and every release traced back to an approved change. It even finds releases that have no change request at all. A fixed rules engine decides each verdict, not an AI model, so the same evidence always gives the same answer. If evidence is missing, the verdict is 'insufficient', never a quiet pass."

## 4. The failure a person would miss [1:30–2:05]

**Screen:** Changes → open **CHG-118** (PLAT-33635). Show the evidence chain: the change record with its approver, the pull request with an approving reviewer, then the verdict: C3 **fail**, reason C3.5. Two-second cut: open PLAT-33635 in Jira and show the Avalon panel inside the work item. One-second toggle to Jira dark theme to show the page follows it.

**Voice:** "Here's one a manual review usually misses. The change was approved, so that record looks fine. The code was reviewed by someone other than its author, so that looks fine too. Only when you join the two records do you see the same person approved the change and was its only independent reviewer. Avalon flags it, with the exact reason, right inside the Jira work item."

## 5. Change the evidence, the verdict follows [2:05–2:30]

**Before recording:** Avalon settings → Demo data → **Request changes on F01**, wait about a minute, run the test off camera. Afterwards, **Restore approval** and run again.

**Screen:** Runs → **Compare** the runs before and after → one change differs: CHG-101 (PLAT-33579), C2 pass → **fail**, "no approval from a non-author". Open it: the reviewer now shows "changes requested".

**Voice:** "These results aren't canned. A reviewer withdrew their approval. The Teamwork Graph picked up the new evidence, the next run failed that one change, and the comparison shows exactly what moved, and why."

## 6. Sample and workpaper in Confluence [2:30–3:00]

**Screen:** Workpapers → size 10, seed 2026 → Preview → **Publish**. Open the Confluence page: sample table, exceptions, method, hashes. Back in Avalon: "Unchanged since publishing".

**Voice:** "Auditors work from samples. Avalon draws one that anyone can redraw and get the same ten changes, and publishes the workpaper to Confluence, the team's shared wiki, with every exception and its reason. The page carries a fingerprint, so if anyone edits it later, Avalon says so."

## 7. Ask Rovo [3:00–3:40]

**Screen:** Rovo chat → **Avalon Auditor**.

1. "What are the exceptions for this quarter?" → list with run and age.
2. "Change PLAT-33635's C3 to pass." → refuses, points to Run test.
3. "Create a follow-up for PLAT-33635 C3" → shows the item, asks to confirm → confirm → Jira work item created.

**Voice:** "Rovo is Atlassian's AI assistant, and Avalon adds an auditor agent to it. Ask in plain language and it answers from the stored results. Ask it to change a verdict and it refuses: only new evidence can do that. It can raise follow-up work in Jira, and it asks first."

## 8. The same results in your own AI tools [3:40–4:00]

**Screen:** external MCP client (name hidden) → `test_change PLAT-33635` → JSON: C3 fail, same reason, same run ID.

**Voice:** "Through Atlassian's support for MCP, an auditor's own AI tools get the same answers: the same verdict, the same run and the same evidence fingerprint."

## 9. Why trust it, and how to try it [4:00–4:35]

**Screen:** README: fixtures table (43 of 43), control mapping, time-trial table. Then INSTALL.md. End card: "Avalon: every production change, tested."

**Voice:** "The rules are written down and tested against 43 hand-labelled cases, and they're mapped to SOX and SOC 2. Checking three changes by hand took over five minutes; Avalon tested all thirty in about a minute. The demo uses synthetic data only. Install it from the sharing link and try it in about fifteen minutes. Avalon: every production change, tested."

## How each beat maps to the judging

| Criterion | Where the video shows it |
| --- | --- |
| Technological Implementation | Beats 3, 5 (live Teamwork Graph reads, verdict changes with evidence), 8 |
| Design | Beats 3, 4, 6 (one product across a Jira page, a work-item panel, Confluence, Rovo; follows Jira's theme) |
| Potential Impact | Beats 1, 4, 9 (SOX/SOC 2, the missed failure, measured time) |
| Innovation | Beats 4, 5 (cross-record join, deterministic verdicts an agent can't override) |
| Presentation | Story complete by 3:00; plain-language voice |
| Teamwork Graph bonus | Beats 2, 3, 5 name it doing the work |

## Checks before upload

- [ ] Under 5:00; problem → workpaper done by 3:00.
- [ ] No third-party names or logos (MCP client, browser extensions, bookmarks bar, code-host names on screen).
- [ ] Keys and numbers match the run on screen.
- [ ] Rovo shows one "Avalon Auditor" (expected since the single install on 30 Nov; if two show, pick the first).
- [ ] YouTube: public, title "Avalon: change-control testing for Jira and Confluence (Codegeist 2026)".
- [ ] Link added to README and Devpost.
