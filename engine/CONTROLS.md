# Avalon control definitions (v0.2)

These rules are the contract for `evaluate()`. The fixtures in `fixtures/cases.mjs` (40 in v0.1, 43 since v0.2) were hand-labelled against this document before the engine was written. If a rule changes, change it here first, then relabel the affected fixtures, then change the code.

## Verdicts

| Verdict | Meaning |
| --- | --- |
| `pass` | The evidence shows the control operated. |
| `fail` | The evidence shows the control did not operate. This is an exception. |
| `insufficient` | The evidence is missing, hidden, unmapped or inconsistent, so Avalon cannot decide. **Never reported as pass.** |
| `not_applicable` | Out of population, for example a change that never reached production. |

A change's **overall** verdict is `fail` if any control fails, otherwise `insufficient` if any control is insufficient, otherwise `pass`. A change with no production deployment is `not_applicable` on every control and is not part of the population, **provided the evidence is complete**.

**Population guard (v0.2, 20 Nov 2026).** If no production deployment is found but the evidence is incomplete (read errors, a linked work item the tester cannot see, or a graph and Jira deployment count mismatch), the change is `insufficient` on every control and **stays in the population**. A failed or partial read must never quietly remove a change from the population, because the missing deployment may be exactly the one that was not found.

## Inputs

A **change** is a change record (a JSM change request or a Jira item) with:

- `implementer`: the change record's assignee (account ID, or `null` if unset or unmapped);
- `approval`: `{ status: approved | declined | none, approver, approvedAt }`. The source is JSM approvals or an "Approved by" field plus its transition time (brief I1 #2);
- `emergency`: true if the change carries the emergency label;
- `workItems`: linked work items, each `{ key, visible }`. `visible: false` means the tester cannot see it;
- `pullRequests`: PRs linked to those work items, each `{ id, status, author, reviewers: [{ user, status }] }`. Reviewer status is `APPROVED`, `NEEDSWORK` or `UNAPPROVED`. A `null` user means the identity is unmapped;
- `deployments`: deployments linked to those work items, each `{ id, environmentType, state, at }`;
- `evidence`: `{ errors: [], deploymentCountCheck: { graph, jira } }`. These are read errors, such as a rate limit, and the cross-check between the Teamwork Graph and Jira's own deployment count.

A **deployment** (for C4) is `{ deployment, tracedChangeKeys }`: one deployment and the change records reachable from it through its linked work items.

## Configuration (defaults)

| Setting | Default | Used by |
| --- | --- | --- |
| `productionEnvironmentTypes` | `["production"]` | all |
| `countFailedDeployments` | `true`: any production deployment attempt counts as reaching production | C1 |
| `retroApprovalWindowHours` | `72` | C1 (emergency changes) |
| `changesRequestedBlocks` | `true`: an unresolved NEEDSWORK on a merged PR fails C2 | C2 |
| `serviceAccounts` | `[]`: approvals from these accounts don't count as peer review | C2 |

## C1: approved before the first production deployment

*First production deployment* means the earliest deployment to a production environment type. When `countFailedDeployments` is false, only `successful` deployments count.

1. Any linked work item is not visible, there are read errors, or the graph and Jira deployment counts disagree → `insufficient`. The first deployment may be hidden.
2. `approval.status` is `declined` or `none` → `fail`. This applies to emergency changes too: they must still be approved, only later.
3. `approval.approvedAt` missing → `insufficient`.
4. Approved at or before the first production deployment → `pass`.
5. Approved after it:
   - emergency change, approved within `retroApprovalWindowHours` of the first production deployment (inclusive: exactly 72 h passes) → `pass` (retro-approved);
   - otherwise → `fail`.

## C2: every merged PR approved by a non-author

Only PRs with status `MERGED` are tested, because declined, draft and open PRs did not ship. For each merged PR:

- a **qualifying approval** is a reviewer with status `APPROVED` whose identity is known, is not the PR author, and is not a service account;
- an unknown author (`null`) means "non-author" can't be decided.

Each merged PR is classified in this order:

1. Author unknown → **undecidable**.
2. At least one qualifying approval:
   - a reviewer is NEEDSWORK and `changesRequestedBlocks` is on → **fails** (merged over an unresolved change request);
   - otherwise → **passes**.
3. No qualifying approval, but an `APPROVED` reviewer with an unknown identity → **undecidable**.
4. Otherwise → **fails**. This covers no reviewers, author-only approval, service-account-only approval, and only UNAPPROVED or NEEDSWORK reviewers.

Then, for the change:

1. Read errors, or any linked work item not visible → `insufficient`.
2. No merged PRs linked → `insufficient`. A missing link is not proof that no review happened.
3. Any failing PR → `fail`. Otherwise any undecidable PR → `insufficient`. Otherwise `pass`.

## C3: segregation of duties

The change approver must be independent of the people who built and reviewed the change.

- *Builders* = the change's `implementer` plus the authors of its merged PRs.
- *Independent reviewers* of a merged PR = its qualifying approvers (as in C2). If the PR author is unknown, it is every known, non-service-account `APPROVED` reviewer.

Rules:

1. Read errors, or any linked work item not visible → `insufficient`.
2. `approval.status` is not `approved` → `insufficient`. C1 reports the missing or declined approval.
3. Approver unknown (`null`) → `insufficient`.
4. Approver is a builder → `fail` (approver = implementer or PR author).
5. Approver is the **only** independent reviewer on any merged PR → `fail`. One person reviewed and authorised the same change, so the four-eyes split collapsed to two eyes. Each record looks fine on its own; only the comparison shows it (proof P1).
6. No merged PRs linked → `insufficient`, because builders can't be fully known.
7. Any merged PR author unknown → `insufficient`.
8. Otherwise → `pass`.

## C4: production deployments traced to a change record

Per **deployment**:

- a non-production environment → `not_applicable`;
- a production deployment with at least one traced change record → `pass`;
- a production deployment with none → `fail` (an orphan deployment).

Per **change**, C4 records that its production deployments trace back to it:

- any linked work item not visible, read errors, or a graph and Jira count mismatch → `insufficient`;
- otherwise `pass`. The change has at least one production deployment, or it would be out of population.

## Known limits (stated on every workpaper)

- Avalon sees only changes and deployments linked in Jira. A deployment no tool reported is invisible.
- PR approval timing is not tested: the graph exposes reviewer state, not when it was set. Branch protection covers timing.
- Coverage depends on the tester's permissions. Hidden work items produce `insufficient`, never `pass`.
- On the demo site, PR identities come from the dev info Avalon itself submitted. The Teamwork Graph returned `null` for PR people in the 18 Nov spike.

## Optional advisory • Release integrity v1

**Question.** Did each successful production deployment use the exact final
release commit authorised for this repository and change? This comparison is
separate from C1–C4. It never changes their counts or the overall verdict.
C1 still tests timing, including failed attempts and emergency approval rules.

- Bind a release approval to a Jira history event ID, approver, instant, change,
  repository, release ref and full SHA. A PR approval or a branch name alone
  cannot identify a final, potentially squashed or rebased release.
- A receipt explicitly names its approval event. Join a successful production
  deployment by stable ID, require the same repository, change and completion
  instant, and compare full SHA values. An approval that supersedes an older
  one cannot rewrite the result for a deployment that preceded it. A sole late
  sign-off can identify a version but cannot repair C1.
- Report **Match** or **Mismatch** per comparable deployment. Missing, hidden,
  conflicting, ambiguous or incomplete evidence yields **Unverified**. A
  confirmed mismatch takes precedence over incomplete coverage on other rows.
  Without successful production deployments, use **Not applicable** if coverage
  is complete. An old saved result without this field was **Not evaluated**.
- Show pushes only when a separate recorded event for the approved ref and
  repository falls between approval and a paired deployment. A differing SHA
  alone cannot identify who pushed or when. A push then a reversal can coexist
  with a matching deployment. No observed pushes does not prove a quiet branch.

**Scope.** Only the synthetic F02 seed supplies commit evidence in this build.
It pairs two distinct deployment records with one approval. Expected results
are Match, then Mismatch, with one intervening push. Existing controls all pass.
No real provider integration or live branch enforcement is implied.
