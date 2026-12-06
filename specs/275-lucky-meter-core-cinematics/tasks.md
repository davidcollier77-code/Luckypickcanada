# Spec 275 tasks

- [x] T001 Confirm the branch base is `main` at `ef495a36` (merged PR #2130).
- [x] T002 Replace `dialEase` with a kinematic spin-up / sustained / decelerating profile and keep
      the exact endpoint.
- [x] T003 Add `motion-time.js`: clamped `frameDelta`, `damp`, `rateForPerFrame`, `dampPerFrame`.
- [x] T004 Assign the reveal's wheel angle and leaf-exit progress directly in the scene; move the
      remaining channels to time-based damping.
- [x] T005 Author `medallion.js`: the flag leaf's eleven points with a notch between each pair,
      outline-derived vein targets and the `medallionFlip` profile.
- [x] T006 Add the optional `outline` argument to `buildMapleLeafGeometry` without changing its
      default silhouette or its callers.
- [x] T007 Rebuild the medallion from the shared relief, the scaled enamel and the raised veins; tune
      `WHEEL_FINISHES.medallion` and drive its glint from the flip.
- [x] T008 Add `number-token.js` with the clearance-based numeral Z, plate/numeral budget and the
      flight presence curve.
- [x] T009 Redraw the numeral texture without a backing disc, fitted to the plate, and hold the
      plate's glow and halo below the numeral during flight.
- [x] T010 Add/strengthen the reveal, motion-time, medallion and number-token suites without
      weakening the transfer, wheel-material, tier-contract or lifecycle coverage.
- [x] T011 Update the Memory Bank with the new modules and this milestone.
- [ ] T012 Run the focused suites, TypeScript, the pre-submission gate, the full suite and the
      production build with its size check.
- [ ] T013 Review the complete diff, open the regular non-draft PR, inspect the reviewer findings
      and repair the valid ones.
- [ ] T014 Hand off the current-head PR report to the owner and leave PR 1 untouched while PR 2
      proceeds.
