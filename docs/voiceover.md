# Voice-over for ElevenLabs (matches docs/video-script.md)

Generate **one clip per beat** so each screen beat can be cut to its clip's length. Name the files `vo-01.mp3` … `vo-09.mp3`.

Settings: model **Eleven v3** (the audio tags in square brackets only work on v3). Pick one calm, clear voice and keep it for every clip. Stability around "Natural". If a clip runs long, regenerate it at a slightly higher speed before cutting words.

Tags used: `[calm]`, `[serious]`, `[curious]`, `[confident]`, `[warm]`, `[short pause]`, `[long pause]`. Tags are not spoken. Times are the target length of each clip.

---

### vo-01: The problem (target 30 s)

[calm] Every time a company changes the software that runs its business, someone has to prove the change was done safely. [short pause] Approved before it went live. Checked by a second person. And never controlled by one person alone. [short pause] [serious] Public companies must prove this for SOX, the US law on financial reporting. Software companies prove it to customers in SOC 2 reports. [short pause] Today, auditors prove it by hand, a sample at a time, and it takes days.

### vo-02: Where the evidence lives (target 25 s)

[warm] In many teams, the evidence already sits in Atlassian. [short pause] Jira holds the change requests and the work. Code reviews and releases are linked to that work, and Atlassian's Teamwork Graph connects all of it in one place. [short pause] [confident] Avalon is an app built on Forge, Atlassian's app platform. So it runs inside Atlassian, reads only what the signed-in person is allowed to see, and no data leaves.

### vo-03: Run the test (target 35 s)

[confident] One click tests every change that reached production this quarter. [short pause] For each one, Avalon follows the Teamwork Graph from the change request to its code reviews, its reviewers, and its releases. Then it checks four rules: [short pause] approved before release, reviewed by someone other than the author, no one person holding both gates, and every release traced back to an approved change. [short pause] It even finds releases that have no change request at all. [serious] A fixed rules engine decides each verdict, not an AI model, so the same evidence always gives the same answer. [short pause] If evidence is missing, the verdict is "insufficient", never a quiet pass.

### vo-04: The failure a person would miss (target 35 s)

[curious] Here's one a manual review usually misses. [short pause] The change was approved, so that record looks fine. The code was reviewed by someone other than its author, so that looks fine too. [short pause] [serious] Only when you join the two records do you see that the same person approved the change and was its only independent reviewer. [long pause] [confident] Avalon flags it, with the exact reason, right inside the Jira work item.

### vo-05: Change the evidence (target 25 s)

[confident] These results aren't canned. [short pause] A reviewer withdrew their approval. The Teamwork Graph picked up the new evidence, the next run failed that one change, [short pause] and the comparison shows exactly what moved, and why.

### vo-06: Sample and workpaper (target 30 s)

[calm] Auditors work from samples. [short pause] Avalon draws one that anyone can redraw and get the same ten changes, and publishes the workpaper to Confluence, the team's shared wiki, with every exception and its reason. [short pause] [serious] The page carries a fingerprint, so if anyone edits it later, Avalon says so.

### vo-07: Ask Rovo (target 40 s)

[warm] Rovo is Atlassian's AI assistant, and Avalon adds an auditor agent to it. [short pause] Ask in plain language, and it answers from the stored results. [short pause] [serious] Ask it to change a verdict, and it refuses. Only new evidence can do that. [short pause] [warm] It can raise follow-up work in Jira, and it asks first.

### vo-08: Your own AI tools (target 20 s)

[calm] Through Atlassian's support for MCP, an auditor's own AI tools get the same answers: [short pause] the same verdict, the same run, and the same evidence fingerprint.

### vo-09: Why trust it, and how to try it (target 35 s)

[confident] The rules are written down and tested against forty-three hand-labelled cases, and they're mapped to SOX and SOC 2. [short pause] Checking three changes by hand took over five minutes. Avalon tested all thirty in about a minute. [short pause] [calm] The demo uses synthetic data only. Install it from the sharing link and try it in about fifteen minutes. [long pause] [warm] Avalon: every production change, tested.

---

## After generating

Check each clip's length (ffmpeg is in the tools folder):

```
for f in vo-*.mp3; do ffprobe -v error -show_entries format=duration -of csv=p=0 "$f"; done
```

The nine targets add up to 4:35. If the total is over 4:45, trim pauses first, then words.
