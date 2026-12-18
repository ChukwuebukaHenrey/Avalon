# Avalon Privacy Policy

**Effective 18 December 2026**

Ebukalabs provides Avalon, an Atlassian Forge app for reviewing production changes in Jira and publishing audit reports in Confluence. This policy explains how Avalon handles information about people who use the app or appear in the records it reviews.

## What Avalon uses and why

| Information | Purpose |
| --- | --- |
| Jira work item keys, summaries, statuses, links, assignees, approval history and timestamps | Identify changes in scope and determine who approved them and when. |
| Pull request identifiers, authors, reviewers, review decisions, deployment details, environments and timestamps | Compare approvals with deployments, check independent review and trace deployments to change records. |
| Atlassian account IDs, display names, service accounts and external developer identifiers | Match people across tools. Identity mappings or development records can include usernames, names or email addresses when supplied. |
| Search filters, rule settings, snapshots of evidence, verdicts, reasons, exceptions, notes and follow-up links | Explain each decision, compare reviews and track follow-up work. |
| Who ran a test, changed an exception, drew a sample or published a report, together with times, sample selections, page identifiers, versions and content fingerprints | Reproduce a review and check whether a published report has changed. |

Avalon reads information from Jira, Atlassian Teamwork Graph and, when connected, Confluence. It also uses settings and notes entered by users. To check a workpaper, Avalon reads the Confluence page and compares its version and content fingerprint with the publication record. A rules engine determines the verdicts.

**Demo data.** The scenarios are simulated, but the demo setup can assign roles to real users on your site and store their account IDs and display names. Use a test site with appropriate accounts for demonstrations. The release integrity demo pairs the Jira approval event ID, approver, time and change with synthetic commit IDs, deployment records and a push event. Forge stores the active demo record with its seed and saves a snapshot with the run. The demo does not read your repository’s commit history.

## Storage and access

Avalon uses Forge SQL and the Forge key-value store for the installation. Jira and connected Confluence features share that storage. Technical errors may appear in Forge logs for troubleshooting.

Avalon checks Jira permissions before displaying detailed change results. Run totals, report metadata and issue keys in a sample may still be visible when the underlying details are hidden. A person who can view a change may see information about other people involved in it.

## When information is shared

- **Jira and Confluence.** Creating a follow-up or publishing a workpaper copies selected information into the destination project or space. Its permissions determine who can read the copy. Check the audience before publishing, especially if the report names people or includes restricted work.
- **Rovo and connected tools.** When you use Avalon Auditor or an enabled Model Context Protocol (MCP) client, the requested results can include issue keys, names, findings and notes. An external client can receive and retain those results under its own terms. Check your organisation’s policies before connecting a tool.
- **Exports.** A downloaded CSV is a separate copy. The person or organisation holding the file controls further sharing.
- **Support.** If you email us, we receive your address, message and any attachments to handle your request. Do not send passwords, access tokens or full audit reports.

See [Atlassian’s privacy policy](https://www.atlassian.com/legal/privacy-policy) for information about its services.

## Retention and deletion

Avalon keeps saved runs and their evidence for historical comparison. There is currently no automatic expiry for saved runs while the app remains installed. Updating an identity mapping or resetting the demo does not erase earlier snapshots.

After uninstallation, Atlassian’s [Forge storage policy](https://developer.atlassian.com/platform/forge/storage-reference/) applies. Atlassian currently retains Forge-hosted app data for 28 days after uninstall. Jira follow-ups, published Confluence pages, exports and copies held by connected tools have separate retention and deletion controls.

## Questions and requests

To ask about access, correction or deletion, contact your site administrator or email [Ebukalabs support](mailto:ebukahlove@gmail.com). Include the site name and enough detail to locate the record. We may need to verify your identity and work with your administrator to handle the request. If a record originated in another tool, its administrator may also need to correct it there.

We will update this page and its effective date when the policy changes.
