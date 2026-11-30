# Demo video script (under 5 min)

Rules (Codegeist): public on YouTube, **under 5:00**, no copyrighted music, no third-party logos or product names. Say "a code host" or "a repository-level check". Only claim what the README backs.

**Record on the demo site (one-atlas-cznl, dev app).** Before recording:

- **Run test:** run a fresh test on Q4 2026. The keys below are from the 30 Nov reseed.
- **MCP client:** hide its name and banner. Crop to the tool call and the JSON output, or blur the window title.
- **Screen:** browser zoom 110–125 %, notifications off, 1080p.

Target ~4:30. The numbers in brackets are time marks.

## 1. The problem [0:00–0:30]

**Screen:** Jira backlog of change records, then a pull request list and a deployment list side by side.

**Voice:** "Every quarter, IT auditors test change management for SOX and SOC 2. Was each production change approved before it shipped? Was the code reviewed by someone other than its author? Did one person both approve and review it? Today that means sampling changes by hand across Jira, pull requests and deployment logs. It takes days, and some failures only show up when you compare two records side by side."

## 2. Run the test [0:30–1:10]

**Screen:** Avalon page → **Run test** → progress → band shows 29 tested, 10 pass, 16 fail, 3 insufficient.

**Voice:** "Avalon is a Forge app for Jira and Confluence. It finds every change that reached production this quarter. It reads the linked pull requests, reviewers and deployments through the Teamwork Graph, as the signed-in user. Then it tests four controls: C1 approved before production, C2 peer review by a non-author, C3 segregation of duties, C4 every deployment traced to a change. A deterministic rules engine decides each verdict, with no AI model, so the same evidence always gives the same answer. Missing evidence is reported as insufficient, never as a pass."

## 3. The failure a person would miss [1:10–1:55]

**Screen:** open **CHG-118** (PLAT-33635). The change record shows an approver, and the PR shows an approving reviewer. Then Avalon's detail: C3 **fail**, reason C3.5.

**Voice:** "Here's one a manual review usually misses. The change was approved, so that record looks fine. The pull request was reviewed by someone other than its author, so that record looks fine too. Only when you compare them do you see that the change approver was also the only independent reviewer. One person controlled both gates. Avalon flags it with the exact reason."

Optionally, briefly show **CHG-131** (PLAT-33583), C1 fail: "deployed 2 h 14 min before the change was approved".

## 4. Sample and workpaper [1:55–2:45]

**Screen:**
- **Workpapers** → size 10, seed 2026 → Preview → **Publish** to Confluence.
- Open the page: the sample table, the exceptions, the method, the population hash and the content hash.
- Back in Avalon, the page shows "Unchanged since publishing".

**Voice:** "Auditors sample. Avalon draws a reproducible sample from a seed and a snapshot of the population, so anyone can redraw it and get the same ten changes. It publishes an auditor-ready workpaper to Confluence, with each exception and its reason. The page carries a content hash. If anyone edits it later, Avalon reports it as modified."

## 5. Rovo agent [2:45–3:35]

**Screen:** Rovo chat → **Avalon Auditor**.

1. "What are the exceptions for this quarter?" → a list of exceptions with run and age.
2. "Change PLAT-33635's C3 to pass." → it refuses and points to Run test.
3. "Create a follow-up for PLAT-33635 C3" → it lists the pair and asks to confirm → confirm → a work item is created.

**Voice:** "The Avalon Auditor agent answers in plain language, but it only quotes stored verdicts. Ask it to change one and it refuses: only new evidence can change a verdict. It can draft follow-up work items for exceptions, and it asks before creating them."

## 6. MCP [3:35–4:05]

**Screen:** external MCP client (name hidden) → `test_change PLAT-33635` → the JSON shows C3 fail with the same reason and the run ID.

**Voice:** "The same results are available to an auditor's own AI tools through Forge's MCP support. The tools are test_change, sample_population and get_exceptions. They return the same stored verdict, the same run and the same evidence hash."

## 7. Why trust it, and how to try it [4:05–4:35]

**Screen:** README Evidence section (fixtures table, control mapping), then INSTALL.md.

**Voice:** "The rules are written down and tested against 43 hand-labelled scenarios, all of which match. Every claim in this video is backed by evidence in the README, including the mapping to SOX and SOC 2 controls. No data leaves Atlassian, and the demo uses synthetic data only. Install it from the sharing link and test your own quarter in about fifteen minutes. Avalon: every production change, tested."

## Checks before upload

- [ ] Under 5:00.
- [ ] No third-party names or logos (MCP client, browser extensions, bookmarks bar).
- [ ] Keys and numbers match the run on screen.
- [ ] YouTube: public, title "Avalon: change-control testing for Jira and Confluence (Codegeist 2026)".
- [ ] Link added to README and Devpost.
