# P3 time trial: kit

Proof P3 compares two ways of testing the same 10 changes against C1–C4:

1. by hand, from Jira;
2. with Avalon.

Both runs are screen-recorded with a stopwatch on screen. Both times go in README §3 exactly as measured, even if the manual run is faster.

## Before you start

- **Reseed first.** Reseed the demo data so that titles and deployment names are clean (HANDOFF §8f). The change keys change after a reseed.
- **Pick the 10 changes.**
  1. In Avalon, open **Workpapers**.
  2. Set **Sample size 10** and **Seed 2026**, then click **Preview sample**.
  3. Copy the 10 keys into the sheet below. Anyone can redraw the same 10 from the same run and seed.
- **Record the screen.**
  - Windows Game Bar: press **Win + Alt + R** to start and stop. Recordings go to `Videos\Captures`.
  - Or use OBS.
  - Keep a stopwatch visible, for example in a second browser window: https://www.online-stopwatch.com/ or the Windows Clock app.
- **Same conditions for both runs.**
  - Use the same browser and the same signed-in user.
  - Close heavy background apps. On this PC, CPU starvation added 20–60 s to page loads (HANDOFF §8b).

## Run 1: by hand

Start the stopwatch when the first change opens. Stop it when the last row of the sheet is filled. Repeat the steps below for each change.

**C1: approved before the first production deployment.**
1. Open the change in Jira. Note **Approved by**, and whether it has the **emergency** label.
2. Open **History** and find when "Approved by" was set. This is the approval time.
3. Open the linked work item (the *relates to* link) and its **Development** panel, then **Deployments**.
4. Find the earliest deployment to a **Production** environment. Failed attempts count.
5. Decide the verdict:
   - Approval at or before that deployment → **pass**.
   - Approval after it:
     - an emergency change approved within 72 h of the deployment → **pass**;
     - otherwise → **fail**.
   - No approval, or the change was declined → **fail**.

**C2: every merged PR approved by a non-author.**
1. In the same Development panel, open **Pull requests**. Only **MERGED** PRs count.
2. For each merged PR, check its reviewers. You need at least one **Approved** reviewer who:
   - is not the PR author;
   - is not the deployment service account.
3. Decide the verdict:
   - Any PR has no such reviewer → **fail**.
   - A reviewer marked "needs work" on a merged PR → **fail**.
   - No merged PRs → **insufficient**.

**C3: segregation of duties.**
1. Write down the *builders*: the change assignee, plus every merged PR author.
2. Decide the verdict:
   - The **Approved by** person is a builder → **fail**.
   - The Approved by person is the **only** qualifying reviewer on any merged PR → **fail**.
   - No approver, or no merged PRs → **insufficient**.
   - Otherwise → **pass**.

**C4: production deployments traced to a change record.**
- Every production deployment you found is linked to this change through its work item → **pass**.

The PR and deployment links on the demo site point to a placeholder host. Read the details in Jira's Development panel, not on the linked pages.

## Run 2: Avalon

Start the stopwatch on the Avalon page.

1. Click **Run test**. On 21 Nov, a run of 30 changes took about 1 min 18 s.
2. Open **Workpapers**. Set sample size 10 and seed 2026, then click **Preview sample**. Check that it shows the same 10 keys.
3. Click **Publish workpaper**.

Stop the stopwatch when the Confluence workpaper link appears. Avalon tests all 30 changes in the period, not only the 10, so report its time as it is: it does more work.

## Sheet

| # | Change | C1 by hand | C2 | C3 | C4 | Avalon C1–C4 | Agree? | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | | | | | | | | |
| 2 | | | | | | | | |
| 3 | | | | | | | | |
| 4 | | | | | | | | |
| 5 | | | | | | | | |
| 6 | | | | | | | | |
| 7 | | | | | | | | |
| 8 | | | | | | | | |
| 9 | | | | | | | | |
| 10 | | | | | | | | |

- Manual time, from opening the first change to the last row filled: `__ min __ s`
- Avalon time, from Run test to the workpaper link: `__ min __ s`
- Manual verdicts that disagree with Avalon. For each one, who was right, and why:

## Fairness notes (for README §3)

- The tester designed Avalon and knows the rules, so the manual time is a lower bound for a new auditor.
- The demo site has 1 work item and 1–2 PRs per change. Real changes have more.
- The manual run comes first. Doing it gives no head start to the Avalon run, which reads everything again.

Send Claude the filled sheet, both times and the recording file names. Claude then writes README §3.
