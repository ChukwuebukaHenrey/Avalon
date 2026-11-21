# Avalon control mapping (P2), 21 Nov 2026

This maps Avalon's four tests (`engine/CONTROLS.md` v0.2) to the frameworks an auditor uses for change management. **Avalon tests evidence for these criteria. It does not certify compliance**: the auditor still decides whether a control is designed and operating effectively.

**Source status.** SOC 2 rows are checked against the AICPA primary text [1]. Short quotes are attributed, and page numbers are from that PDF. In the 2017 TSC, CC5.1 and CC5.2 *are* COSO 2013 Principles 10 and 11, with COSO's own points of focus [1, p. 31–32], so those rows also give the COSO wording. The PCAOB rows (⚠) are not yet checked against the primary text, because pcaobus.org blocks automated fetch (see "To verify").

## Mapping

| Avalon test | What Avalon checks | SOC 2: AICPA 2017 TSC (revised PoF 2022) [1] | SOX ITGC: COSO 2013 via TSC [1] and PCAOB ⚠ | NIST SP 800-53 Rev. 5 [5] |
| --- | --- | --- | --- | --- |
| **C1** Approved before first production deploy | The change record is approved at or before its earliest production deployment. Emergency changes must be retro-approved within 72 h (configurable). | **CC8.1** PoF *Approves System Changes*: "A process is in place to approve system changes prior to implementation." PoF *Authorizes Changes*. PoF *Provides for Changes Necessary in Emergency Situations*: a process for "authorizing, designing, testing, approving, and implementing changes necessary in emergency situations" (p. 45–46). | **COSO Principle 11** (TSC CC5.2), PoF *Establishes Relevant Technology Acquisition, Development, and Maintenance Process Control Activities* (p. 32). ⚠ PCAOB program-change ITGC [2][3]. | **CM-3** Configuration Change Control |
| **C2** Every merged PR approved by a non-author | Each merged PR has at least one `APPROVED` reviewer who is a known identity, is not the author and is not a service account. An unresolved change request fails the PR. | **CC8.1** PoF *Deploys System Changes*: implement changes "with consideration of segregation of responsibilities (for example, restricting unilateral code development or testing and implementation by a single user) to prevent or detect unauthorized changes" (p. 46). PoF *Approves System Changes*. | **COSO Principle 10** (TSC CC5.1), PoF *Addresses Segregation of Duties* (p. 31). ⚠ PCAOB program-change ITGC [2][3]. | **CM-3**; **AC-5** Separation of Duties |
| **C3** Segregation of duties | The change approver is neither a builder (implementer or PR author) nor the only independent reviewer of any merged PR. | **CC5.1** PoF *Addresses Segregation of Duties*: "Management segregates incompatible duties and, where such segregation is not practical, management selects and develops alternative control activities" (p. 31). **CC8.1** PoF *Deploys System Changes* (p. 46). | **COSO Principle 10** (TSC CC5.1), same PoF (p. 31). | **AC-5**; **CM-5** Access Restrictions for Change |
| **C4** Production deployments traced to a change record | Each production deployment reaches at least one change record through its linked work items. A deployment with none is an orphan and fails. | **CC8.1** PoF *Tracks System Changes*: "A process is in place to track system changes prior to implementation" (p. 46). PoF *Deploys System Changes*: "to prevent or detect unauthorized changes" (p. 46). | **COSO Principle 11** (TSC CC5.2) (p. 32). ⚠ PCAOB program-change ITGC (completeness of changes to production) [2][3]. | **CM-3** |

## What the mapping does not cover

- **Change testing.** CC8.1 PoF *Tests System Changes* (p. 46). Avalon doesn't test this, because the graph exposes no test evidence.
- **Review timing.** Avalon checks that an approval exists, not when it was given (see Known limits in `engine/CONTROLS.md`). Branch protection covers timing.
- **Production access.** Who can deploy at all (CM-5, the logical-access ITGCs) is a separate ITGC domain. Avalon touches it only through C3.
- **Unlinked deployments.** C4 sees only deployments reported to Jira. A deployment that no tool reported is invisible.
- **Other CC8.1 points of focus.** Designs and Develops, Documents, Configures Software, Baseline Configuration, Patch Changes and the category-specific PoFs are out of scope.

## Notes for the auditor

- **Points of focus are guidance, not a checklist.** "Some points of focus may not be suitable or relevant to the entity or to the engagement to be performed" [1, TSP 100.05]. The auditor judges whether a control meets the criterion.
- **Proposed TSC revision.** The AICPA has proposed splitting change management by infrastructure, acquired software and internally developed software [6]. If it is adopted, the CC8.1 references above would need updating. This is a proposal, not the current standard.
- **Insufficient is not pass.** Where evidence is missing or hidden, Avalon reports `insufficient`. The auditor should follow it up the same way as a missing sample item.

## To verify before citing PCAOB in the README (⚠)

1. Find the PCAOB paragraph that lists IT general controls (program development, program changes, computer operations, access to programs and data). It is believed to be in AS 2110 Appendix B. Also check the IT paragraphs of AS 2201. Both pages block automated fetch, so open them in a browser, save them as PDF into `assests/` (never commit), and record the paragraph numbers.
2. Until then, the README cites the SOX side through COSO 2013 (via TSC CC5.1/CC5.2, which is checked) and links the PCAOB standards without paragraph numbers.

## Sources

1. AICPA, *TSP Section 100: 2017 Trust Services Criteria for Security, Availability, Processing Integrity, Confidentiality, and Privacy (With Revised Points of Focus — 2022)*. Free registration is needed to download it: https://www.aicpa-cima.com/resources/download/2017-trust-services-criteria-with-revised-points-of-focus-2022. Read from a local copy, which is not redistributed. Copyright AICPA; it is quoted briefly here for reference.
2. PCAOB, *AS 2201: An Audit of Internal Control Over Financial Reporting That Is Integrated with An Audit of Financial Statements*: https://pcaobus.org/oversight/standards/auditing-standards/details/AS2201
3. PCAOB, *AS 2110: Identifying and Assessing Risks of Material Misstatement*: https://pcaobus.org/oversight/standards/auditing-standards/details/AS2110
4. Varsity Tutors, CPA AUD "IT General Controls". This is a secondary source: program changes are "requested, approved, tested, and validated … before the implementation to the production environment". https://www.varsitytutors.com/practice/subjects/cpa-auditing-and-attestation-aud/lessons/it-general-controls
5. NIST, *SP 800-53 Rev. 5, Security and Privacy Controls for Information Systems and Organizations* (CM-3, CM-5, AC-5): https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final
6. A-LIGN, "Proposed SOC 2 Trust Services Criteria updates": https://www.a-lign.com/articles/proposed-soc-2-trust-services-criteria-updates-what-you-need-to-know
