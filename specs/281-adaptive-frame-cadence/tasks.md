# Spec 281 tasks

- [x] T001 Confirm the task base, branch and clean worktree; re-read `AGENTS.md`, `PR_SUBMISSION.md`, the constitution, the frame loop and every shared consumer.
- [x] T002 Add the pure frame-cadence module with refresh estimation, common-rate snapping, integer-divisor cadence resolution and the clamped frame step scale.
- [x] T003 Enforce the resolved cadence in `createAdaptiveFrameLoop`, including the 60 FPS path, the 30 FPS path, interruption reset, delta supply and per-paint monitor target.
- [x] T004 Report the detected refresh rate and resolved cadence in the adaptive plan and diagnostics without changing the nominal `frameRate`.
- [x] T005 Teach the performance monitor to store and classify against a per-source expected cadence, and to reset on a cadence change.
- [x] T006 Delta-scale the per-frame increments in `Starfield`, `TwinklingStars`, `ShootingStars`, `Aurora` and `HomePage`.
- [x] T007 Gate the `DailyResonance` storyboard's React state update to the resolved cadence while preserving its elapsed-time values and completion path.
- [x] T008 Add the cadence/refresh/step unit suite and update the adaptive-loop and monitor suites for 60/90/120/144/165 and 30 FPS.
- [x] T009 Update the graphics architecture contract and the graphics README with the cadence rule.
- [x] T010 Run the focused suites and TypeScript; fix in-scope failures.
- [x] T011 Run the full Vitest suite and the pre-submission gate; record exact results.
- [x] T012 Run the production build and the combined `.next` + `public` size check; confirm it is below 495 MiB.
- [x] T013 Update the Memory Bank and write `evidence.md` with the deterministic measurements and limitations.
- [x] T014 Review the complete diff against the scope, protected-file, Spec Kit and QA checker requirements.
- [ ] T015 Open one regular, non-draft PR against `main`, leave it unmerged, and hand it off with the verification report.
