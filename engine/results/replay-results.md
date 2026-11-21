# Real-data replay (P6)

Generated 2026-11-21T15:33:53.767Z by `scripts/replay/fetch-replay.mjs`. Source: public merged pull requests in `apache/kafka` (GitHub), merged 2026-09-01 to 2026-09-30, query `repo:apache/kafka is:pr is:merged merged:2026-09-01..2026-09-30 sort:created-asc`. Credit: the project's contributors and maintainers.

**What is real:** who authored each PR, who reviewed it and their final review state, and who merged it. The merger stands in for the change approver. **What is synthetic:** approval time and the production deployment, so C1 and C4 are not measured here.

**Privacy:** no login, name, PR number, issue key or title is stored. People are renamed per change (alice, bob, …), so only "who equals whom within one change" is kept.

## Population

| Merged PRs fetched | Without an issue key | Over 5 people (skipped) | Missing author/merger | Changes tested |
| --- | --- | --- | --- | --- |
| 228 | 91 | 1 | 0 | 119 |

## Results

| Control | Pass | Fail | Insufficient |
| --- | --- | --- | --- |
| C2 | 119 (100%) | 0 (0%) | 0 |
| C3 | 31 (26%) | 88 (74%) | 0 |

## Per change

| Change | PRs | C2 | C2 reason | C3 | C3 reason |
| --- | --- | --- | --- | --- | --- |
| R01 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-carol is also the only independent reviewer of pr1 |
| R02 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R03 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-carol is also the only independent reviewer of pr1 |
| R04 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-carol is also the only independent reviewer of pr1 |
| R05 | 4 | pass | C2.3 all 4 merged PR(s) approved by a non-author | fail | C3.4 change approver acct-alice is the implementer |
| R06 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-dave is independent of builders and reviewers |
| R07 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-carol is independent of builders and reviewers |
| R08 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R09 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-carol is independent of builders and reviewers |
| R10 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-bob is independent of builders and reviewers |
| R11 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R12 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-carol is independent of builders and reviewers |
| R13 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.4 change approver acct-alice is the implementer |
| R14 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R15 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.4 change approver acct-alice is the implementer |
| R16 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-carol is independent of builders and reviewers |
| R17 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R18 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R19 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-carol is also the only independent reviewer of pr1 |
| R20 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-carol is independent of builders and reviewers |
| R21 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R22 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-carol is independent of builders and reviewers |
| R23 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-carol is independent of builders and reviewers |
| R24 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-carol is independent of builders and reviewers |
| R25 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-carol is independent of builders and reviewers |
| R26 | 2 | pass | C2.3 all 2 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-carol is also the only independent reviewer of pr2 |
| R27 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-dave is also the only independent reviewer of pr1 |
| R28 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-carol is independent of builders and reviewers |
| R29 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.4 change approver acct-alice is the implementer |
| R30 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R31 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-carol is also the only independent reviewer of pr1 |
| R32 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R33 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-dave is independent of builders and reviewers |
| R34 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-bob is independent of builders and reviewers |
| R35 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-dave is independent of builders and reviewers |
| R36 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R37 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.4 change approver acct-alice is the implementer |
| R38 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.4 change approver acct-alice is the implementer |
| R39 | 2 | pass | C2.3 all 2 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R40 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R41 | 6 | pass | C2.3 all 6 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-carol is also the only independent reviewer of pr2 |
| R42 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R43 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R44 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R45 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R46 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R47 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.4 change approver acct-alice is the implementer |
| R48 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R49 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R50 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.4 change approver acct-alice is the implementer |
| R51 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R52 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-carol is independent of builders and reviewers |
| R53 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R54 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R55 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R56 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-bob is independent of builders and reviewers |
| R57 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.4 change approver acct-alice is the implementer |
| R58 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-dave is also the only independent reviewer of pr1 |
| R59 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R60 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R61 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R62 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R63 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-carol is independent of builders and reviewers |
| R64 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R65 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R66 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R67 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R68 | 2 | pass | C2.3 all 2 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R69 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R70 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R71 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R72 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-carol is independent of builders and reviewers |
| R73 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R74 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R75 | 2 | pass | C2.3 all 2 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-carol is also the only independent reviewer of pr2 |
| R76 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-carol is independent of builders and reviewers |
| R77 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R78 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.4 change approver acct-alice is the implementer |
| R79 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R80 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R81 | 2 | pass | C2.3 all 2 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr2 |
| R82 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R83 | 2 | pass | C2.3 all 2 merged PR(s) approved by a non-author | pass | C3.8 approver acct-dave is independent of builders and reviewers |
| R84 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R85 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R86 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.4 change approver acct-alice is the implementer |
| R87 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-carol is independent of builders and reviewers |
| R88 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R89 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R90 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R91 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R92 | 2 | pass | C2.3 all 2 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-carol is also the only independent reviewer of pr2 |
| R93 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-carol is independent of builders and reviewers |
| R94 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R95 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R96 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R97 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-carol is independent of builders and reviewers |
| R98 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R99 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R100 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R101 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R102 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R103 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R104 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.4 change approver acct-alice is the implementer |
| R105 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R106 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.4 change approver acct-alice is the implementer |
| R107 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R108 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-bob is independent of builders and reviewers |
| R109 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-bob is independent of builders and reviewers |
| R110 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-carol is independent of builders and reviewers |
| R111 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-carol is independent of builders and reviewers |
| R112 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-carol is independent of builders and reviewers |
| R113 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.4 change approver acct-alice is the implementer |
| R114 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.4 change approver acct-alice is the implementer |
| R115 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R116 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
| R117 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-carol is independent of builders and reviewers |
| R118 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | pass | C3.8 approver acct-carol is independent of builders and reviewers |
| R119 | 1 | pass | C2.3 all 1 merged PR(s) approved by a non-author | fail | C3.5 change approver acct-bob is also the only independent reviewer of pr1 |
