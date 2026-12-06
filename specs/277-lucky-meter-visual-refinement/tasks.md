# Spec 277 tasks

- [x] T001 Confirm the branch base is `main` at `e49479a` (merged PR #2132, Spec 276).
- [x] T002 Verify production before any artwork change: the 3D path renders the red enamel
      11-point maple at 390 × 844 and 1440 × 900; the fallback path (WebGL disabled) renders the
      20-point gold star, matching the owner's phone screenshot.
- [x] T003 Write `spec.md` and `plan.md` for the four workstreams.
- [ ] T004 Add `app/lib/lucky-meter/maple-clip.js`, derive the CSS polygon from
      `CANADIAN_MAPLE_OUTLINE`, and use it for the fallback centre leaf and pointer with the
      outline's true aspect.
- [ ] T005 Move the two intro-only durations into `STORYBOARD_TIMING`, derive every arrival
      duration from it, bound the leaf flight, and add `sampleArrivalInstrument`.
- [ ] T006 Add the scoped instrument arrival module (entrance, light bloom, reduced motion),
      wire it through `LuckyMeterStage` and `DailyResonance`, and lift Start into place.
- [ ] T007 Enlarge the gold colour plaque geometry and engraving, replace the inline DOM type
      with the scoped plaque module, and verify all 48 names at the narrow viewports.
- [ ] T008 Add `transfer-beam.js`, build the two additive ribbon meshes along
      `numberTransferPath`, and drive their length from `beam`.
- [ ] T009 Brighten and seat the travelling numeral, keep the plaque's placeholder until the
      token approaches, raise the plaque's light, and hand off to the DOM in one frame.
- [ ] T010 Improve the CSS fallback's beam so the no-WebGL composition also shows the transport,
      without adding a second renderer.
- [ ] T011 Add focused tests for the maple clip, arrival timeline, plaque layout, beam envelope,
      token hand-off and the stage/plaque DOM, without weakening existing coverage.
- [ ] T012 Capture the idle composition, intro beats and transfer at 320, 390, 412, 820,
      844 × 390 landscape and 1440 × 900, and record measurements in `evidence.md`.
- [ ] T013 Run the focused suites, `pnpm exec tsc --noEmit`, `pnpm run test`, the pre-submission
      gate and `pnpm build` with the combined size check.
- [ ] T014 Update the Memory Bank (active context, progress, technical context).
- [ ] T015 Review the complete diff, open one regular non-draft PR, inspect the consolidated
      current-head report and hand it off unmerged.
