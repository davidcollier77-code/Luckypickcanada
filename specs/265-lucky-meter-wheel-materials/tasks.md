# Tasks: Lucky Meter Wheel and Material Language

**Feature**: `specs/265-lucky-meter-wheel-materials`

## Phase 1 — Shared material library

- [x] T001 Read the current library and its consumers; record the four metal presets the wheel uses inline.
- [x] T002 Add `WHEEL_FINISHES` and the wheel finish family (`metal`, `coated`, `cellGlass`, `capabilities`) without changing the existing presets.
- [x] T003 Confirm `gold`, `enamel`, `glass` and `glow` behaviour is untouched by diffing their defaults in a unit test.

## Phase 2 — Production wheel

- [x] T004 Replace the inline wheel metals, gasket, well and enamel inlay with the finish family.
- [x] T005 Gate the well and enamel inlay to standard materials off the high tier.
- [x] T006 Build the cell fill and glass shaders in full and reduced variants; select by tier.
- [x] T007 Name the compartment band and the housing lip in `meter-layout.js` with identical values.
- [x] T008 Name the wheel meshes the tests inspect (`wheel-well`, `wheel-medallion-inlay`).

## Phase 3 — Workbench replica

- [x] T009 Add the development-only replica builder for the twelve-chamber wheel.
- [x] T010 Register the replica scene, its studies and its palette control in the catalogue and state rules.
- [x] T011 Dispatch the replica in `workbench-runtime.js`; keep the production scene unconnected.
- [x] T012 Confirm the replica is absent from the visitor route graph.

## Phase 4 — Evaluation

- [x] T013 Capture the finish studies at the high tier and choose the adopted values — polished adopted; classic merged the case and bezel, deep flattened the housing face.
- [x] T014 Capture all four palettes at both tiers with twelve chambers visible — eight captures in `evidence/`.
- [x] T015 Inspect the wheel's landing behaviour at both tiers — chamber 8 held under the spout at high and constrained.

## Phase 5 — Verification

- [x] T016 Add unit checks for all 48 colours across both tiers.
- [x] T017 Add unit checks for the constrained tier's material class, absent keys and reduced shader source.
- [x] T018 Run the full unit suite and `tsc --noEmit`.
- [x] T019 Run `./freebuff-verify.sh --pre-submit`.
- [x] T020 Build, measure the production output below 495 MiB and run the affected Playwright suites.
