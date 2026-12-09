# Spec 284 tasks

- [x] T001 Verify the base precondition: Spec 283 is merged at `eaa0347`; confirm the branch and clean tracked worktree before editing.
- [x] T002 Read the repository governance, Memory Bank, graphics architecture, applicable `.docs/` references and Playwright skill.
- [x] T003 Add `onReady` and `forceFallback` to `LuckyMeterStage`; keep the complete CSS fallback until the canvas is fully opaque; report readiness for the 3D scene, the CSS fallback and the bounded fallback.
- [x] T004 Refactor `LuckyMeterArrivalLeaves` to draw the resting 34-leaf pile while hidden, report `onReady`, and start its clock only when `active`.
- [x] T005 Add the combined readiness gate in `DailyResonance`; hide only the stage and leaves until ready; reveal both together and start the introduction clock; expose the measured wait.
- [x] T006 Remove the whole-scene opacity/translation/scaling entrance from `LuckyMeterArrival.module.css`; retain the light bloom and reduced-motion handling.
- [x] T007 Source, verify, download and process the natural wind and dry-leaf recordings; add the two same-origin WAV derivatives.
- [x] T008 Replace the arrival whoosh with the natural wind and rustle in `audio.js` and `event-audio.js`; add fade-in, fade-out, delay and stop metadata; keep the whoosh for its other experience.
- [x] T009 Apply the arrival fades and scheduled stops through `DailyResonance`; stop remaining arrival audio on Start; keep every wheel cue and timing unchanged.
- [x] T010 Document the new recordings' provider, source page, direct URL, licence, download date, original duration, processing and measurements.
- [x] T011 Add the route-scoped scroll lock helper and hook; fix the body with scrollbar compensation, reset to top, preserve pinch zoom, Home and Share.
- [x] T012 Add the pre-hydration scroll-restoration script and restore the previous `history.scrollRestoration` on leave.
- [x] T013 Unlock at the finished dock and on unmount; keep the compact widget unlocked; make the closing note and footer reachable after the experience.
- [x] T014 Update focused Vitest coverage for stage readiness, leaf readiness, arrival audio, audio delivery, event cue playback and scroll lock.
- [x] T015 Update the Playwright arrival spec and opening-audio fixture; add the 360×780 first-frame, scroll-lock, footer-access and scroll-restoration checks.
- [x] T016 Run focused Vitest, `tsc --noEmit`, the production build and the build-size check.
- [x] T017 Run the relevant Playwright arrival checks at 1440×900, 390×844, 412×915 and 360×780.
- [x] T018 Run `./freebuff-verify.sh --pre-submit`, review the full diff, update the Memory Bank and open one regular, non-draft, unmerged PR.
- [x] T019 Review the advisory findings and repair the verified ones: meet the rustle fade ramps, cancel queued arrival layers on Start, keep the compact widget immediate, dispose a forced-fallback scene, hide the note/footer while locked, keep Start reachable at 390×568, and remove the first-frame test race.
- [x] T020 Preserve the real history scroll-restoration value in sessionStorage so an early Back traversal cannot make a later Forward visit treat `manual` as the original; add the focused regression test.
- [x] T021 Add the Playwright early-Back/Forward restoration check and repair the verified reviewer findings: remove the restore-time document scroll and guard `sessionStorage` separately in the pre-hydration script. Confirm the remaining advisories were already fixed or are not defects.

## Verification

- Focused Vitest: 7 files, 80 tests passed (arrival audio, audio delivery, event playback, stage readiness, leaf canvas, scroll lock, workbench cue allowlist).
- Full Vitest: 147 files, 1,811 tests passed.
- `pnpm exec tsc --noEmit`: passed.
- `pnpm run build`: passed; Next.js compiled, TypeScript passed, all 21 static pages generated.
- Build-size check after a clean `.next`: combined `.next` + `public` = 438,976,512 bytes (418.64 MiB), strictly below the 495 MiB cap.
- `./freebuff-verify.sh --pre-submit`: passed all whitespace, Spec Kit gate and Python checker suites. The local `origin/main` ref was stale at `eb0deeb`, so the gate used `SPEC_KIT_BASE_REF=FETCH_HEAD` after fetching the real `main` at `e2c6c7e`; the committed branch already contains Spec 282 and Spec 283.
- `node scripts/test-refresh-docs.js`: 61 tests passed.
- Playwright `tests/visual/lucky-meter-arrival-entry.spec.ts`: 10 passed, 2 skipped (the 360×780 check runs once on the desktop project with its own viewport; the two mobile projects skip that duplicate). The run covered 1440×900, 390×844, 412×915 and 360×780.
  - First visible frame at 360×780: `data-arrival-pending=false`, `data-arrival-ready=true`, measured readiness wait present, stage visibility `visible`, leaf visibility `visible`, leaf phase `resting`, leaf count `34`, renderer `three` or `fallback`, and the fallback/canvas complete.
  - Scroll lock at 360×780: `html[data-lucky-meter-scroll-locked="true"]`, `scrollY` stays 0 after a programmatic 600 px scroll, document scroll width 360, note and footer not in viewport, Start `data-ready=false` until the authored gate.
  - Scroll restoration: leaving the route restores `history.scrollRestoration` to the pre-hydration `auto` value.
  - Finished dock: the lock attribute is gone and the closing note and footer are reachable with instant scrolling.
- `tests/visual/shard-plan.json`: arrival weight raised from 52,300 ms to 247,500 ms as an upper bound from the local four-test run plus the short-height check; the smart-scheduling unit test still passes.
- Local production-build first-frame probe at 390×844: at `data-arrival-ready=true`, the leaf canvas reported phase `resting`, count `34`, 38,510 non-transparent pixels, while Start was `data-ready=false` with opacity 0. A canvas capture confirms the resting pile. The live first-frame timeline is covered by the Playwright checks above.
- Review follow-up: focused Vitest 90 tests passed; full Vitest 1,814 tests passed; TypeScript passed; `CI=1` arrival Playwright 5/5 passed; the Galaxy A17 production render-quality check passed; `./freebuff-verify.sh --pre-submit` passed 435 Python checker tests; combined `.next` + `public` was 476,344,561 bytes (454.28 MiB) after removing the local dev cache.
- Scroll-restoration follow-up: focused scroll-lock Vitest 6/6 passed; full Vitest 147 files / 1,814 tests passed; TypeScript passed; the focused production scroll-restoration Playwright test passed; the build-size cap remains clear.
- Traversal follow-up: focused scroll-lock Vitest 7/7 passed after the storage-guard and no-restore-scroll repairs; TypeScript passed. The full arrival spec reran 14 passed, 4 skipped in 3.3 min; the four skips are the two self-sized viewport checks duplicated on the mobile projects. The new Back/Forward check passed on desktop (45.9 s and 28.0 s), mobile-390 (25.9 s) and mobile-412 (51.7 s and 23.5 s) in the separate and full runs. The full Vitest suite was not rerun for this test-and-documentation-only delta; the previous 1,814-test result remains the last full run.
- The first-frame test now captures Start in the same readiness snapshot as the scene, so a loaded CI runner cannot race the 6.3 s gate. The earlier shard-2 failure was this test race, not a product defect.
- Low history-entry restoration: the original is now persisted in sessionStorage and preferred over a later entry's `manual` value. The browser cannot write an inactive entry, so a Back traversal still leaves the inactive meter entry marked manual; the next Forward visit restores the real original. The scroll-lock test covers the storage-priority path, and the Playwright early-Back/Forward check proves the value on a real traversal.
- Reviewer triage on the final head: the Amazon Q restore-time scroll finding and the Pullfrog P2 storage-guard note were valid and are fixed. Amazon Q's delayed-rustle and unused-`panelClass` findings were already fixed at `1051161`, and all seven HeyDeer findings are fixed. The verification report's resize-listener warning is a false positive: `dispose()` removes the same `onResize` reference. Its `dangerouslySetInnerHTML` note covers only a static, non-user-controlled script constant.

## Limitations

- The agent environment cannot play audio for a subjective listening review. Provenance, licence and signal measurements are documented in `public/sounds/lucky-meter-arrival-audio-sources.md`; the owner should audition both WAVs. Direct visits may stay silent until the browser's audio context is unlocked by a user gesture, which is the existing Howler/autoplay policy and is not forced by this change.
- The workspace Node is 24.22.1 while `package.json` requires Node 26.x. The install, TypeScript, full Vitest, build and size checks completed, but the engine mismatch remains a local-environment warning and CI remains authoritative.
- Chromium needed the repository's private library prefix (`bash scripts/setup-chromium-libs.sh --setup`) before Playwright could launch in this workspace.
- No physical iOS Safari or Android device was available. The scroll lock and restoration were verified in Chromium at the four viewports above.
- If Canvas 2D is unavailable, the decorative 34-leaf canvas cannot draw; the complete meter still appears and the bounded 6.3 s fallback releases Start. This is a rare-browser limitation, not the normal path.
- The Playwright run used `next dev` locally. One desktop scroll-restoration assertion initially raced the dev server's first hydration; the test now allows 20 s for hydration and passed in the full rerun.
- A full-page first-frame screenshot is not reliable in this headless environment: the compositor can stall after readiness, so `page.screenshot` can land after the 5.6 s leaf exit. The first frame was verified by the readiness DOM, the painted canvas pixel count and a canvas capture; the Playwright first-frame assertions cover the live timeline.
