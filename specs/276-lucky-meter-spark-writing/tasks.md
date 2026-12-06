# Spec 276 tasks

- [x] T001 Confirm the branch base is `main` at `1dccd882` (merged PR #2131, Spec 275).
- [x] T002 Record the baseline: current dust is `size 0.012`, seed 23, 38/18 motes, a 0.53 CSS px
      sprite at 1440 × 900 and 0.40 px at 390 × 844, and the scene sleeps 1.25 s after settling.
- [x] T003 Capture the current writing midpoint and hold at 1440 × 900 and 390 × 844.
- [x] T004 Add `spark-writing-dust.js` with the projected sprite size, writing pose, projected span
      and the authored thresholds.
- [x] T005 Give the existing dust material a runtime soft radial sprite and the writing pose, and
      add the wake and 2.8 s hold to the scene.
- [x] T006 Add the writing probe to the writer and route it through the stage and `DailyResonance`.
- [x] T007 Replace the glyph fade with the scoped 300 ms clip wipe and its clipped wet edge,
      leaving `app/globals.css` untouched.
- [x] T008 Add the focused dust, probe and stylesheet tests without weakening existing coverage.
- [x] T009 Re-capture the midpoint and hold at both viewports and measure the result.
- [x] T010 Update the Memory Bank with the new modules and this milestone.
- [ ] T011 Run the focused suites, TypeScript, the pre-submission gate, the full suite and the
      production build with its size check.
- [ ] T012 Review the complete diff, open the regular non-draft PR, inspect the reviewer findings
      and repair the valid ones.
- [ ] T013 Hand off the current-head PR report and leave the PR open and unmerged.
