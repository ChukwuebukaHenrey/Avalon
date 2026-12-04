# Demo video rebuild: shot list and design

## Why rebuild

The first cut (`Avalon/Avalon-demo.mp4`, 2:58) has these problems:

- It opens with 48 s of still slides.
- The app was captured at 1544×818, so its text is too small to read and blurs when zoomed.
- The same overview screen repeats.
- The key moments (the CHG-118 C3 fail, the comparison result, the Confluence page) are never shown large.
- The MCP section is a designed slide, not a real client.

The raw takes are in `%TEMP%\avalon-demo-fresh-1203\` (the `.mkv` and `.jpg` files) and can be reused only as a fallback.

## New design (Remotion)

- **Canvas:** black (#111) with a faint yellow (#e8ff36) glow. Each screenshot sits in a rounded browser frame with a soft shadow.
- **Camera:** each shot slowly pushes in to the region the voice is describing. A yellow ring highlights that region, and a 2–4 word label sits beside it (for example "Approver = only reviewer").
- **Chapter tag** at top left: "01 The problem", "02 Where the evidence lives", and so on.
- **Intro:** at most 12 s. Kinetic text over a fast montage of the app, not static cards.
- **Outro:** one 6 s end card.
- **Audio:** `docs/ElevenLabs_2026-12-03T20_10_30_Max - Elearning and Documentary_pvc_s34_sim75_v4.mp3` (202 s). Scene cuts follow its pauses.

## Screenshots to take (Ebuka)

How to take them:

- Chrome maximized on a 1920×1080 screen, browser zoom **125 %**.
- Light theme, except S08. Bookmarks bar and extensions hidden.
- Use the dev demo site (one-atlas-cznl) after a fresh Q4 2026 run.
- Full window, PNG, saved as `C:\Users\ADMIN\Avalon\video\shots\S01.png` and so on.

| # | Screen | Must be visible |
| --- | --- | --- |
| S01 | Avalon page, top | Band: 29 tested, 10 pass, 16 fail, 3 insufficient, Run test button |
| S02 | Avalon Overview, scrolled | Stat tiles incl. "Deployments with no change record = 1", Controls bars, verdict donut |
| S03 | Run in progress | Progress steps and bar |
| S04 | Changes tab | List with verdict lozenges |
| S05 | CHG-118 (PLAT-33635) detail, top | Control chips with C3 Fail, approver, reason C3.5 |
| S06 | CHG-118 detail, evidence chain | Approval card and PR card with reviewer names |
| S07 | Jira work item PLAT-33635 | Avalon panel on the right showing C3 Fail |
| S08 | Same as S07 in dark theme | Panel in dark mode |
| S09 | Runs → Compare result | CHG-101 C2 pass → fail row |
| S10 | CHG-101 detail | PR card "changes requested" |
| S11 | Workpapers preview | Sample table, size 10, seed 2026 |
| S12 | Workpapers after publish | "Workpaper published" banner, "Unchanged since publishing" |
| S13 | Confluence workpaper, top | Title, sample table |
| S14 | Confluence workpaper, lower | Exceptions with reasons, content hash |
| S15 | Rovo chat | Agent picker showing Avalon Auditor |
| S16 | Rovo answer | Exceptions list |
| S17 | Rovo refusal | "Change PLAT-33635's C3 to pass" and the refusal |
| S18 | Rovo follow-up | Confirmation card |
| S19 | Rovo done | "Created PLAT-xxxxx", ideally with the Jira item |
| S20 | MCP client | `test_change PLAT-33635` call and JSON (crop or blur the client's name) |
| S21 | README on GitHub | Fixtures "43 of 43" and the time-trial table |
| S22 | INSTALL.md on GitHub | Install steps |

The numbers on screen must match the voice-over: 29 / 10 / 16 / 3, CHG-118 C3 fail, CHG-101 C2 fail, sample of 10 with seed 2026.

## Build steps (Claude, next session)

1. Check that `video/shots/` has S01–S22, and list any that are missing.
2. Get the voice pauses with `ffmpeg silencedetect` and map them to the 9 voice sections (`docs/voiceover.md`).
3. Create the Remotion project in `C:\Users\ADMIN\Avalon\video\`, using the versions from `C:\Users\ADMIN\readback-video\package.json` (remotion 4.0.541, react 19.3.1). Build one `Scene` component (frame, push-in, ring, label), the intro, the outro and the chapter tags.
4. Render 1080p30 to `video/out/avalon-demo.mp4`. Check it is under 5:00, view a frame sheet, then show Ebuka.
5. Don't commit `video/node_modules` or `video/out`.
