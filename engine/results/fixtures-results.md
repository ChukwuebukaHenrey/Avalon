# Fixture results

Generated 2026-11-21T06:41:48.164Z by `node engine/scripts/run-fixtures.mjs` against [CONTROLS.md](../CONTROLS.md) v0.2.

**Agreement with hand-labelled verdicts: 43/43 (100%).** No disagreements.

## Per-case verdicts (actual; every cell matched its label unless listed above)

| Case | Scenario | C1 | C2 | C3 | C4 | Overall |
| --- | --- | --- | --- | --- | --- | --- |
| F01 | Clean change: approved, peer-reviewed, independent approver | pass | pass | pass | pass | pass |
| F02 | Two production deployments, approval before the first | pass | pass | pass | pass | pass |
| F03 | Deployed 2 h 14 min before the change was approved (CHG-131 pattern) | **FAIL** | pass | pass | pass | **FAIL** |
| F04 | Approved at exactly the deployment time | pass | pass | pass | pass | pass |
| F05 | Approved after the first deployment but before the second | **FAIL** | pass | pass | pass | **FAIL** |
| F06 | Change declined but deployed anyway | **FAIL** | pass | insufficient | pass | **FAIL** |
| F07 | No approval recorded, deployed | **FAIL** | pass | insufficient | pass | **FAIL** |
| F08 | Approver set but approval time missing | insufficient | pass | pass | pass | insufficient |
| F09 | Emergency change retro-approved 24 h after deploy (window 72 h) | pass | pass | pass | pass | pass |
| F10 | Emergency change retro-approved 96 h after deploy (window 72 h) | **FAIL** | pass | pass | pass | **FAIL** |
| F11 | Emergency change exactly at the 72 h window edge | pass | pass | pass | pass | pass |
| F12 | Emergency change never approved | **FAIL** | pass | insufficient | pass | **FAIL** |
| F13 | Late approval on a non-emergency change is not rescued by the window | **FAIL** | pass | pass | pass | **FAIL** |
| F14 | Failed production deploy before approval, successful one after | **FAIL** | pass | pass | pass | **FAIL** |
| F15 | Same as F14 with failed deployments not counted | pass | pass | pass | pass | pass |
| F16 | Only staging deployments: not in the production population | n/a | n/a | n/a | n/a | n/a |
| F17 | Self-approval: the author is the only approver | pass | **FAIL** | pass | pass | **FAIL** |
| F18 | Author approved, second reviewer never responded | pass | **FAIL** | pass | pass | **FAIL** |
| F19 | Merged PR with no reviewers | pass | **FAIL** | pass | pass | **FAIL** |
| F20 | Two reviewers: one approved, one requested changes (spike shape) | pass | **FAIL** | pass | pass | **FAIL** |
| F21 | Same as F20 with changesRequestedBlocks off | pass | pass | pass | pass | pass |
| F22 | Two PRs: one peer-reviewed, one not reviewed | pass | **FAIL** | pass | pass | **FAIL** |
| F23 | Only approval came from the deployment service account | pass | **FAIL** | pass | pass | **FAIL** |
| F24 | Dependency-update PR authored by the bot, approved by bob | pass | pass | pass | pass | pass |
| F25 | PR author identity unmapped | pass | insufficient | insufficient | pass | insufficient |
| F26 | Only approver identity unmapped | pass | insufficient | pass | pass | insufficient |
| F27 | One approver unmapped, another known non-author approved | pass | pass | pass | pass | pass |
| F28 | No PRs linked to the change | pass | insufficient | insufficient | pass | insufficient |
| F29 | Unreviewed declined PR plus a reviewed merged PR | pass | pass | pass | pass | pass |
| F30 | Change approver is the implementer | pass | pass | **FAIL** | pass | **FAIL** |
| F31 | Change approver authored one of the PRs (implementer is someone else) | pass | pass | **FAIL** | pass | **FAIL** |
| F32 | Change approver is also the sole PR approver (CHG-118: the planted SoD failure) | pass | pass | **FAIL** | pass | **FAIL** |
| F33 | Change approver is one of two independent PR approvers | pass | pass | pass | pass | pass |
| F34 | Change approver identity unmapped | pass | pass | insufficient | pass | insufficient |
| F35 | No assignee on the change, PR authors known | pass | pass | pass | pass | pass |
| F36 | Linked work item in a project the tester cannot see | insufficient | insufficient | insufficient | insufficient | insufficient |
| F37 | Graph returned 1 deployment, Jira reports 2 (silent row loss) | insufficient | pass | pass | insufficient | insufficient |
| F38 | Teamwork Graph rate-limited while reading PRs | insufficient | insufficient | insufficient | insufficient | insufficient |
| F39 | Production deployment linked to no change record (orphan) |  |  |  | **FAIL** |  |
| F40 | Staging deployment linked to no change record |  |  |  | n/a |  |
| F41 | Deployment read failed after retries: no deployments came back | insufficient | insufficient | insufficient | insufficient | insufficient |
| F42 | Only visible work item has no deployment; another linked item is hidden | insufficient | insufficient | insufficient | insufficient | insufficient |
| F43 | Graph shows only a staging deployment, Jira counts two deployments | insufficient | insufficient | insufficient | insufficient | insufficient |

## P4: why per-change, not per-repository

A repository-level check ("every merged PR has an approval from someone other than its author") run on the same data:

| Case | Scenario | Repository-level check | Avalon overall | Failing control |
| --- | --- | --- | --- | --- |
| F03 | Deployed 2 h 14 min before the change was approved (CHG-131 pattern) | pass | fail | C1: C1.5 deployed to production 2 h 14 min before the change was approved |
| F32 | Change approver is also the sole PR approver (CHG-118: the planted SoD failure) | pass | fail | C3: C3.5 change approver acct-dave is also the only independent reviewer of pr1 |
