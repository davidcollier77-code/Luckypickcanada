# Spec 279 tasks

- [x] T001 Confirm the task base is the merged Phase 1 commit `556a025`, re-read `AGENTS.md`, `PR_SUBMISSION.md`, the graphics contract and the approved measurement plan revision 6.
- [x] T002 Write `specs/279-winter-palette-liquid-hue/spec.md`, `plan.md`, `tasks.md` and `checklists/requirements.md`; point `.specify/feature.json` at feature 279.
- [x] T003 Replace `WINTER_COLOURS` in `app/lib/lucky-meter/sparks-and-seasonal-colours.js` with the exact twelve approved names and HEX values in order; retain `winter-evergreen` and `winter-cranberry`, add the ten new IDs and update the winter accent.
- [x] T004 Add the retired winter records, recognition path and historical display resolver without adding them to the selectable palette; update `normalizeStoredColour` in `app/lib/lucky-meter/selection.js` and the `DailyResonance.tsx` palette/spin paths to preserve historical IDs, wheel positions and stored values.
- [x] T005 Extend `__tests__/lucky-meter-seasonal-colours.test.js` with the exact winter values, exact spring/summer/autumn values, repeated winter activation and date/leap-year cases.
- [x] T006 Extend `__tests__/lucky-meter-selection.test.js` and `__tests__/lucky-meter-reveal.test.js` with retired-result preservation, old Evergreen HEX preservation, historical wheel/chamber resolution and new-palette-only draws; update winter IDs used by existing cases.
- [x] T007 Update `__tests__/lucky-meter-wheel-materials.test.js` to the new winter values and verify all twelve reach the fill and glass at both tiers.
- [x] T008 Update `app/lib/lucky-meter/meter-scene.js` so selected hue drives the liquid body, surface, meniscus, sheen, stream, glow, droplet, splash, spout channel, crystal tint/deep tint, rim tints, rim light and liquid light; remove the fixed cyan cast without shifting hue.
- [x] T009 Extend `__tests__/lucky-meter-dimensional-renderers.test.js` with the full liquid/crystal hue contract at high and constrained tiers, including HSL-hue preservation and the old fixed cyan values being absent.
- [x] T010 Extend `tests/visual/lucky-meter-daily-resonance.spec.ts` with deterministic winter-palette presentation coverage; keep the fail-closed impact map and existing storyboard/fallback checks intact.
- [x] T011 Record the winter-only supersession in Spec 279 itself, naming Spec 265 FR-005 and Spec 277 FR-012; leave those historical feature files unchanged to preserve their decision text and the one-feature-directory gate.
- [x] T012 Update `docs/graphics-rendering-architecture.md` and the Memory Bank (`activeContext.md`, `progress.md`, `techContext.md`) with the verified palette/liquid result and the A17 evidence blocker.
- [x] T013 Run the focused Vitest files, the full Vitest suite, `tsc --noEmit`, `./freebuff-verify.sh --pre-submit`, a production build and the combined build-size check.
- [x] T014 Run the affected Playwright visual specs, including the winter coverage and the retired-winter resume case, against the production build; record exact results or the environment blocker.
- [x] T015 Record the actual A17 performance evidence available, the unmeasured plan criteria and the exact evidence required; confirm no governor/MSAA code changed.
- [x] T016 Review the complete diff against every applicable checker, write `evidence.md`, open one regular non-draft PR and hand it off unmerged.
- [x] T017 Resolve the valid reviewer findings: restore the authored empty-vessel finish on an explicit cleared colour, use the retired record when a reused id has no stored HEX, and share the vessel tint tuning with the Workbench replica.
- [x] T018 Resolve the second review pass: share the surface/meniscus opacity and liquid-light tuning with the Workbench, restore the liquid light on a clear, and snap the first selection after a clear so it cannot blend from yesterday's hue.
