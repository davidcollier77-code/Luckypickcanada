# Spec 278 tasks

- [x] T001 Confirm the task base and branch, and re-read `AGENTS.md`, `PR_SUBMISSION.md`, the graphics contract and the visual-suite checkers.
- [x] T002 Add `SURFACE_GATES`, `PIXEL_RATIO_STEPS`, `resolveSurfacePixelRatio` and the optional `renderSurface` path to `app/lib/graphics-capabilities.js`, leaving the viewport path unchanged.
- [x] T003 Extend `describeRenderBudget` with the canvas-surface gate and the `canvas-surface` limiter.
- [x] T004 Pass the measured canvas from `createLuckyMeterScene` in `app/lib/lucky-meter/meter-scene.js`, with a zero-size fallback.
- [x] T005 Add the surface resolver, A17 profile, ladder-boundary, large-canvas and diagnostics cases to `__tests__/graphics-capabilities.test.js`, and keep every viewport-path assertion.
- [x] T006 Add `tests/visual/lucky-meter-a17-render-quality.spec.ts` with its own 360 × 780 / DPR 3 / coarse-pointer / 4 GB / 8-core context.
- [x] T007 Mark the new spec desktop-only in `playwright.config.ts` and update the list's comment.
- [x] T008 Add the spec to the Lucky Meter rule and `app/lib/graphics-capabilities.js` to the shared-module rule in `tests/visual/impact-map.json`.
- [x] T009 Add the estimated weight to `tests/visual/shard-plan.json` and update its note.
- [x] T010 Update the discovered-spec count in `__tests__/playwright-smart-scheduling.test.js` from 18 to 19.
- [x] T011 Update `docs/graphics-rendering-architecture.md` and `app/lib/graphics/README.md`.
- [x] T012 Run the focused suites, TypeScript, the pre-submission gate and the production build with the combined size check.
- [x] T013 Run the A17 Playwright spec if the local Chromium and server prerequisites are available; otherwise record the exact blocker.
- [x] T014 Update the Memory Bank (`activeContext.md`, `progress.md`, `techContext.md`) and write `evidence.md`.
- [x] T016 After the HeyDeer review finding: keep the balanced profile's 1.6× density cap when the surface path fails the high-tier core gate, extend the unit tests, and rerun the suite, build, gate and A17 check.
- [x] T017 After the follow-up review: name `capability` alongside `canvas-surface` when sub-six-core hardware also applies, correct the pixel-cost ratio in the source and architecture comments, add the unit case and rerun verification.
- [ ] T015 Review the complete diff against every applicable checker, open one regular non-draft PR and hand it off unmerged.
