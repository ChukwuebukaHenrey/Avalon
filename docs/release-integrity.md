# Release integrity in Avalon

**Local feature build, 18 December 2026.** This build exercises the comparison using synthetic release records. The live Forge installation and its shared installer still need separate verification.

## What changed

C1 asks whether the release had timely approval. Release integrity asks whether the deployed version was the approved one. Each finding stands on its own. The four control verdicts, overall result, follow-up workflow and random sample are unchanged.

| F02 event, in order | Version on screen | Expected result |
| --- | --- | --- |
| Jira release approval | `a7f92bc` | Approval snapshot |
| First successful production deployment | `a7f92bc` | Match |
| Recorded push on the release branch | `a7f92bc` → `e4b81da` | Activity after approval |
| Second successful production deployment | `e4b81da` | Mismatch |

The two IDs are display prefixes. The engine compares full commit IDs in the same repository. Every confirmed mismatch remains visible even if other deployments match. Missing, ambiguous or unreadable records prevent a clean match. A push requires its own event. See the [engine rules](../engine/CONTROLS.md) for handling reapproval, missing data and late approval.

## Evidence path

1. The F02 fixture supplies the synthetic commits and push. The seeder captures the Jira approval event ID, approver, time and change ID. It persists deployment sequence numbers before submission so retries use the original identities.
2. The current installation's seed in Forge KVS binds F02 to its change, linked work item, seed tag and repository. The resolver associates each receipt with a unique returned graph node by the original deployment URL on that item. It checks the repository, approval history and completion time. Graph order has no bearing on the result.
3. The evidence enters the stored input and its fingerprint before evaluation. The separate result is saved with the run. The Jira views, workpaper and `test_change` use that snapshot. The agent never infers a missing approval or performs a new evaluation in chat.
4. Resetting the test seed removes its active binding. Previously saved results follow the existing run retention policy. Old runs without a release result show **Not evaluated**. Releases without supported revision evidence show **Unverified** when a successful production deployment exists.

## Verification on a fresh test site

Use a separate development installation and a new demo project. Preserve the recorded demo. Follow [INSTALL.md](../INSTALL.md) for the required accounts, Jira project and Confluence setup. The public sharing link can still point to a different build.

- [ ] Run authenticated Forge lint. Resolve any manifest issue against the target Forge environment. Keep the existing Rovo configuration intact.
- [ ] Deploy the Custom UI build to the isolated development environment. Seed the project, wait for graph indexing, then run **Verify demo**. Record the actual Jira key for the summary beginning with CHG-102. A mismatch in the second deployment is the expected outcome here.
- [ ] Run the quarter and reopen it. From Overview or **Changes → Release integrity → Mismatch**, confirm all four controls pass on CHG-102. Verify the IDs, event order and synthetic label against the table above. If evidence is unavailable, examine Jira history and the returned URLs, repository IDs and timestamps before filming.
- [ ] Restore the F01 review if the toggle was used. Check the F03 checkout failure separately. Compare two unchanged runs. The release verdict should be stable.
- [ ] Compare the latest run ID and release result with the output of **Avalon Auditor** and MCP `test_change`. Repeat as a user without access and confirm the change is hidden.
- [ ] Draw 10 changes with seed 2026. Open a new workpaper in a restricted test space. Verify the C1 failures and release mismatch across the run independently of the draw. Confirm the original sample remains unchanged. Check edit detection on a disposable test report.
- [ ] Save the run ID, Jira keys, local time zone and captures. Record the real 20-second comparison and 16.14-second report inserts. Recheck any older shots displaying different keys, results or run IDs.

## Outside this build

A real integration needs an approval-time snapshot of the authorised final revision and a trusted deployment receipt from the delivery system. Confirm the repository, release, deployment identity, time and permissions independently. Record push history separately if the evidence supports an activity claim. This version has no live provider adapter and does not block releases.

## Shared demo site

Use **Avalon Release Check settings** and **Avalon Release Check** for this test. The existing Avalon settings page belongs to the recorded demo. The two builds share the PLAT project, so test issues remain visible in Jira. Their labels and provider IDs keep them out of the original demo's default queries.

The feature workflow prepares an isolated build in its temporary checkout. It locks changes to `project = PLAT AND labels = avalon-release-check-change` and deployment candidates to `project = PLAT AND labels = avalon-release-check`. It reuses the existing approval field, leaves Jira screens alone and disables reset. No records are created by installation itself. Seeding and graph verification require an authenticated Jira user in the admin UI.

The deployment script requires `Deploy-Forge: release-check` in the commit trailers. Installation also requires `Install-Forge: release-check`. It accepts only the designated shared demo site, installs Jira first, connects Confluence and checks that they share a single installation. An unrecognised installation state stops the workflow without attempting an upgrade or uninstall.
