# P7 practitioner review: outreach kit

Goal (brief §P7): two or three IT audit or GRC practitioners review one generated workpaper and answer two questions:

- Would you accept this as evidence?
- What's missing?

We need at least two written replies. Quote a reply only with its author's permission, and feed every gap they raise back into the build. **Send by 1 Dec**, so replies arrive by about 10 Dec.

## What reviewers get

1. **The workpaper as a PDF.**
   - Publish a fresh workpaper after the reseed.
   - In Confluence: **•••** → **Export** → **PDF**.
   - Name it `Avalon-sample-workpaper.pdf`.
   - It holds synthetic data only, so it's safe to share.
2. **A one-paragraph explainer.** It's in the messages below.
3. **The questions** (below). Keep them short, because busy people answer short asks.

Don't attach screenshots that show other apps from the Jira sidebar. Brief rule: no third-party products or logos.

## Where to find reviewers (about 30 min on X)

You need to be signed in to search X. Paste these into the X search box and open the **Latest** tab:

- `"ITGC" ("change management" OR "change control") -job -hiring`
- `"SOC 2" auditor ("change management" OR "CC8.1")`
- `"SOX" "IT audit" (testing OR walkthrough) -job`
- `#ITAudit` · `#GRC` · `#SOX` · `#SOC2` · `#ISACA`

Add someone to the shortlist only if all of these hold:

- they post about doing audit or GRC work themselves (not vendor marketing);
- they posted in the last 3 months;
- their DMs are open, or their bio invites contact.

Pick 6–8 people, because you'll need about 3 replies.

Two other places are often better than cold DMs:

- **The ISACA Engage community** (engage.isaca.org). It's free with an ISACA account. Post Message A there as a question.
- **LinkedIn.** Post Message A under the same hashtags.

A public post lets people opt in themselves, so start there.

## Message A: public post on X

Post from your account. Pin it if you can. Read it through before posting: it goes out under your name.

> IT auditors / GRC folks: I'd value 10 minutes of your eye.
>
> I'm building a Jira app that tests every production change against 4 change-management controls (approval before deploy, non-author PR review, segregation of duties, deploy-to-change traceability) and writes the result up as a workpaper.
>
> Looking for 2–3 practitioners (SOX ITGC / SOC 2) to look at one sample workpaper (synthetic data, PDF) and tell me:
> 1. Would you accept this as evidence?
> 2. What's missing?
>
> Reply or DM. Credited only if you want to be.

If it gets no replies within 3 days, reply to your own post with one screenshot of the workpaper's results table, then send Message B to the people on the shortlist.

## Message B: direct message (one person)

Change the bracketed parts for each person. Mention something specific they posted, so the message isn't generic.

> Hi [name], I saw your post on [topic, e.g. testing change management for SOC 2]. I'm building a Jira app that tests each production change against four ITGC change controls and produces an audit workpaper. Would you be open to spending ~10 minutes on one sample workpaper (synthetic data, a short PDF) and telling me (1) whether you'd accept it as evidence and (2) what's missing? Blunt is good. I'd quote you only with your permission, and I'm happy to credit you or keep it anonymous. Thanks either way.

## Message C: follow-up (once, after 4 days)

> Hi [name], a gentle nudge on this, no worries if it's not a fit. Even a one-line "I'd reject it because X" would help a lot.

## The review questions (send with the PDF)

1. Would you accept this workpaper as evidence for a change-management ITGC (SOX) or for SOC 2 CC8.1? Answer yes, yes with changes, or no.
2. What's missing, or what would you push back on?
3. The sample is drawn with a published seed, so anyone can redraw it. Is that enough for you to rely on the sample?
4. Is anything here a test you would never do this way?
5. May we quote your answer in our project write-up? Choose one: named, anonymous ("an IT audit manager"), or not at all.

## Rules

- Message only people who invite contact in public (open DMs, or a "DM me" in their bio or post). Send no more than one follow-up.
- Never imply they endorse Avalon. A review is not an endorsement.
- Keep their replies out of the repo unless they agree to be quoted. When they agree, paste only the approved quote into README §7.
- Send Claude each reply, with its permission level. Claude then writes README §7 and turns the gaps into tasks.
