# Handoff
Last updated: 2026-12-11 · work on branch `dev` · version 1.0.4 (on main, not yet published to the Chrome Web Store)

**Branches (from 2026-12-11):** `main` = production (the release zip refreshes on every push to it; the store publishes only from it). `dev` = work in progress: "push" means push `dev`; "release" means test, bump the version, merge `dev` into `main`, push, then run the store publish. Turn on branch protection for `main` on GitHub (Antony), and aliciaa-20 should work on `dev` too.

## State in one paragraph
leavemealone is a buildless MV3 Chrome/Edge extension for the CUE portal, live on the Chrome Web Store (listing `komhapklhkoicjaklcanacmnfgcffceb`). The portal now opens Attendance on Calendar View, so the extension reads Course Overview by flipping to it and back (or opens it and stays, on a first run). 1.0.4 collects everything since 1.0.3: the tour rework, issue #7 and #8 fixes, marks counting on courses the portal still shows as 0 / 0, the pinned "With your marks" bar, the review reminder, and a cleanup pass. How everything works: `CLAUDE.md`; the maths: `docs/attendance_rules.md`.

## Since 1.0.3 (verified with `node --check` and Node tests on invented data; UI not seen by Claude in a browser)
- Calendar View: reads Course Overview by a quick tab flip when the summary card's hours differ from the saved read; first run and the popup's Open CUE / Plan on CUE open Course Overview and stay. The "couldn't read" panel waits for the portal's own loader.
- Tour: branded welcome step, minimum slider (74.5-100, soft snap at 75/80/85/90/95), coloured A/C/M/L, gold control names (not red underlines), three end choices ("Let's sort my absent hours first only" / "Come, let's put a bunk" / "Bidbidi bro, I'll only see"), the Put a bunk demo pick always removed at the end, every tour closed on a page change.
- #7: the daily alert counts hours the portal labelled co-curricular / medical, says "Below 75% in N courses" (no slang tag), and points to unmarked hours.
- #8: completed semesters ("[Semester Completed]", accordion layout) are read (`parsePast`).
- Marks on a course the portal table shows as 0 / 0 (a new elective) now count in the overall; before, every such mark counted for nothing. Node test: 75.00% -> 75.61% (portal C) -> 76.19% (your C).
- Absence drawer: the "With your marks" numbers are pinned while the hours scroll.
- Popup: review reminder at 2 days, 1 week and 2 weeks after install, a permanent "Leave a review" row, the Reclassified card now lists 0 / 0 courses and no-course hours.
- Fixes from the review pass: switching Put a bunk to "Before MSE" no longer deletes later picks; a Best day adds to the plan instead of replacing it; fractional hour totals use `fmt`; the daily alarm is no longer re-created (and fired) on every update. Stale CSS, exports, comments and docs removed.

## Open threads
1. 1.0.4 is already on `main` (pushed before the branch split), so the release zip has it. Test it on the live portal (reload the extension and the tab): the Calendar View flip, the first-run tour end to end, the slider's snap (`ZONE`/`SLOW` in `UI.slider` if it feels off), marking on HUMAN CENTRED AI, the pinned bar, the end choices. Then run **Publish to Chrome Web Store**.
2. Issues #7 and #8 were probably auto-closed by the "Fix #7 / Fix #8" commit message before being tested. Reopen if needed; Sanjay (#7) hasn't answered the screenshot request.
3. Never confirmed in Chrome: profiles with a second real login, the Import file picker on Windows, grid view for a semester with a Co-curricular column.
4. Known and left as is (decided 2026-12-11): "Pick the ones I can bunk" picks classes that are each safe alone; students know every hour is counted, even in the same subject.
5. The popup's what-if and best days start from tomorrow; the drawer counts today's remaining classes. Small inconsistency, not fixed.

## User decisions and preferences to respect
- "Bunk", not "skip". Bangalore college voice, short and not salesy; give copy options when asked.
- Slang tags on fixed lines (75 / 80 / 85), quieter than the can-bunk / attend chips; never in a notification title.
- Publisher **Alicia & Antony Co.**; always "Unofficial, not affiliated with CHRIST (Deemed to be University)".
- Medical counts per course in full until the MSE window ends; the overall always uses the 74.5-84.49% band.
- Profiles are automatic from the portal login; settings are shared; no profile switch in the popup.
- Commit and **push only when Antony says "push"**. Claude Pro plan: no subagents unless asked.

## Watch out for
- `Pages/` (gitignored) holds real portal HTML with a student's name and attendance: never commit it. It has `main-calendar-view.html`, `main-absence-page.html` and `semester-4.html` for selector work.
- A new per-person storage key goes in `Profile.DATA` and the popup's backup `KEYS`.
- Every `Calc.actual` caller passes `{ medInCourse: Plan.medInCourse(medBeforeMse) }`.
- A commit message starting "Fix #N" closes issue N on push.
- No `gh` CLI on this laptop; the GitHub API works from PowerShell's `Invoke-RestMethod`.
- Contributor aliciaa-20 also pushes (e.g. version bumps): `git pull --rebase` before pushing. Work goes to `dev`, never straight to `main`.
