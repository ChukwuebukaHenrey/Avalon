# Brief for the video agent: Avalon demo film

You are the editor and motion designer for a hackathon demo film (Codegeist 2026, financial services). The judges are busy and may not know Jira. In the first 10 seconds they must understand the product: **Avalon tests every production change against four audit controls and shows the evidence.** Make it feel like a product launch film, not a screen recording.

## Read first (and only these)

1. `docs/video-shotlist.md`: design, shot table and build steps. Follow it unless this brief says otherwise.
2. `docs/voiceover.md`: the nine voice sections. The audio is `docs/ElevenLabs_2026-12-03T20_10_30_Max - Elearning and Documentary_pvc_s34_sim75_v4.mp3`.
3. `video/README.md`: notes on the shots. The shots are in `video/shots/S01–S22.png` (all 1920×1080) and the alternates are in `video/fallback/`.

Don't read the rest of the repo. Don't redeploy or touch the app.

## Tools

- Remotion 4.0.541 and React 19.3.1. Pin `remotion`, `@remotion/cli` 4.0.541 and `react`, `react-dom` 19.3.1. Build in `video/`.
- ffmpeg isn't on PATH. Use `npx remotion ffmpeg ...` for `silencedetect` (`-af silencedetect=noise=-35dB:d=0.35`) and to read the audio length.
- Render 1080p30 H.264 to `video/out/avalon-demo.mp4`.
- Use Sonnet for the build. This is a well-specified job.

## Length

- Measure the MP3. The shot list says it is 202 s, but `video/README.md` says the final cut must be at most 3:00. Devpost allows 5:00.
- **Default:** keep the full voice and land at about 3:25, under the Devpost limit.
- Only if Ebuka confirms the 3:00 cap: remove whole voice sentences at their pauses. Never speed up the voice.

## Creative direction

**Look**
- Use a near-black #0E0E0E canvas with one accent, Avalon yellow #E8FF36. Use red #E5484D only for "Fail".
- Use one sans-serif typeface (Inter or Geist), in two weights only.
- Keep everything else neutral.

**Rhythm**
- Cut on the voice pauses, never mid-word.
- Shots last 3–7 s. Never hold a static frame for more than 2 s: every shot drifts or pushes in.

**Camera language**
- Each shot opens framed wide inside a rounded browser frame (radius 18, soft shadow 0 40px 80px rgba(0,0,0,.5)).
- Then ease into the exact region the voice names. Scale to 1.6–2.4×, use `spring({damping: 200})` or a cubic-bezier(.2,.8,.2,1) curve, and take 0.8–1.2 s.
- The text at the target must end up at least 28 px tall on the canvas. If it would be smaller, zoom further. Readability beats elegance.

**Highlight**
- Draw a 3 px yellow rounded-rect ring that draws on via stroke-dashoffset over 0.4 s.
- Dim the rest of the frame to 55 %.
- Place a 2–4 word label in a yellow pill (black text) next to the ring. Example labels: "Approver = only reviewer", "Pass → Fail", "Same seed, same sample", "Can't overrule evidence".

**Hero moments.** Give each one 0.3 s more hold and a subtle 1.03× "settle" scale:
1. S01 band numbers count up 0 → 29 / 10 / 16 / 3, synced with the voice.
2. S05 C3 **Fail** chip, with a red ring and a tiny 2-frame shake.
3. S09 `PLAT-33579 Pass → Fail`.
4. S12 "Workpaper published" with the hash.
5. S17 Rovo refusing to change a verdict.
6. S20 the JSON `"C3": "fail"` line. Type it on line by line, like a live terminal.

**Transitions**
- Default to a 6-frame cross-blur.
- Use a match-cut when the same object appears again: S05 → S06 (same change), S07 → S08 (light → dark wipe sweeping left to right), S18 → S19.
- No spins, cubes or star wipes.

**Intro (at most 12 s)**
- Use kinetic type in three beats: "Every change." / "Four controls." / "Evidence, not opinions."
- Behind the type, run a 6-frame-per-cut montage of S04, S06, S09, S12 and S20 at 30 % opacity.
- End on the Avalon wordmark. Use `Avalon/static/main/src/assets/avalon-wordmark-yellow.png` (all paths in this brief are relative to the repo root).

**Chapter tags**
- Top-left, small caps, as in "01  THE PROBLEM".
- Slide in from the left over 8 frames.
- Keep them on screen for the whole chapter at 70 % opacity.

**Outro (6 s)**
- Show the wordmark, then one line: "Every change tested. Every verdict explained."
- Below it, small: "Built on Atlassian Forge · Jira · Confluence · Rovo".

**Sound**
- Voice at 0 dB.
- Add a soft whoosh (−24 dB) on the push-ins of the hero moments only.
- No music unless it is royalty-free, under the voice at −28 dB, and ducked.
- Don't add any sound file you can't license.

**Captions**
- Burn in captions from `docs/voiceover.md`, timed to the detected pauses.
- Show at most 2 lines at a time, at the bottom centre, white on 60 % black.
- Many judges watch with the sound off.

## Fixes the shots need (found in review)

1. **S02, bottom ("Newest exceptions"):** the reason line shows a raw account ID (`60ad301a5c…`). Blur that line or don't frame it.
2. **S21 and S22 are GitHub pages.** Project rule: don't show or name third-party products or logos. Crop out the GitHub header and toolbar and show only the document body. Never show a GitHub logo.
3. **S13 and S14 (Confluence):** the tables are narrow and wrap words ("Chang e", "Jennife r Evans").
   - S13: frame only the title and the summary table.
   - S14: push into the "Exceptions in the sample" table, on the Control, Verdict and Reason columns.
4. **S16 and S17 come from an older run** (`run-1796331443467`, "3 days old", "23 exceptions"), while S07 and S20 use `run-1796335138305`.
   - Don't zoom on those run IDs or counts.
   - Frame the table and the refusal text instead.
5. **S15** shows a Sample builder with size 24 and seed 38588973. Frame only the Rovo agent picker on the right.
6. **S05** doesn't show the C3.5 reason text. When the voice gives the reason, cut to `fallback/S05-C3-reason.png`. Check that it has no raw account ID; blur any you find.
7. **S07 and S08** show a small "DEV" badge next to "Avalon". That's acceptable, but don't centre on it.
8. Everywhere: the Jira notification badge ("9+") and the avatar are acceptable. Never show a browser URL bar.

The numbers on screen must match the voice: 29 / 10 / 16 / 3, CHG-118 (PLAT-33635) C3 fail, CHG-101 (PLAT-33579) C2 pass → fail, sample 10 with seed 2026, follow-up PLAT-33643.

## Quality bar (check before showing Ebuka)

- Export a frame sheet: one frame every 5 s, tiled. Check every frame for:
  - legible text at the zoom target;
  - no raw account IDs;
  - no third-party logos;
  - no URL bar.
- Watch the first 15 s as a stranger would: is the product clear?
- The render must be ≤ 5:00, 1080p30, with the audio in sync. Check that the last word of the voice lands before the outro.
- Report the length, the path and the frame sheet to Ebuka. **Don't commit** `video/out/`, the MP3, or anything in `assests/`. Ask Ebuka before committing source.
- Never add a Claude co-author trailer.
