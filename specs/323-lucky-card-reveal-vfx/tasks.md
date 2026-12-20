# Tasks: Lucky Card Reveal electrical-plasma strike and molten-metal runoff

**Input**: Design documents from `specs/323-lucky-card-reveal-vfx/`

**Prerequisites**: `spec.md`, `plan.md`

**Tests**: Required — new real-flow Playwright coverage plus focused structural/lifecycle/scheduling updates; no existing checks weakened.

## Phase 1: Setup, investigation and specification

- [x] T001 Inspect the live production `/reveal` sequence for Standard, Premium and Flagship on desktop and mobile, record before videos/frames, and inspect source/tests/QA workflow and context-loss/motion/readiness helpers.
- [x] T002 Verify the specific leads: unused `rimFlows`/`pools`/`drips`, pink alternate hits, tier-colored final beam, missing post-flip molten material, and lifecycle gaps (reduced motion, missing context, context loss, exceptions, fallback timer placement, dev Strict Mode stall).
- [x] T003 Write `specs/323-lucky-card-reveal-vfx/spec.md`, `plan.md`, `tasks.md`, `checklists/requirements.md` and update `.specify/feature.json` before source edits.

## Phase 2: Foundational lifecycle and completion primitives (US3)

- [x] T004 In `app/lucky-card-reveal.js`, restore mounted state and a usable motion sequence on mount-effect setup so Strict Mode setup → cleanup → setup works, deferring disposal of a superseded sequence without breaking real unmount cleanup.
- [x] T005 Add transaction-guarded idempotent `revealResult` and `finishReveal` primitives: reveal/stage once, persist daily/collection once, clear generating/canvases/active-experience hold/listeners/RAF/timers safely, and never double-complete on stale or repeated callbacks.
- [x] T006 Establish reveal-deadline and completion-deadline timers at draw start keyed to existing tier/flip timing; reconcile `visibilitychange`, guard RAF/frame work with error handling, and fail open for missing background/foreground contexts, draw exceptions, and context loss (before/after reveal) without restarting completed draws on `contextrestored`.
- [x] T007 Fix reduced-motion draw path to reveal immediately and finish/clear generating/canvases/active hold exactly once; guard async audio continuations and unmount/stopAll cleanup so stale timers/audio/RAF cannot act after teardown; preserve all audio scheduling/timing/cues.

## Phase 3: Blue-white electrical strike and impact consequences (US1)

- [x] T008 Remove pink/tier-colored electrical use in `app/lucky-card-reveal.js`; keep electrical beam/wrap/flash/afterglow blue-white with tier escalation from intensity/detail/count.
- [x] T009 Rework pre-flip beam/wrap drawing into flickering jagged lightning with branching tendrils, perimeter currents, a concentrated contact core, directional contact sparks and secondary ring/arc bursts while preserving all hit/contact/flip timings and audio sync.
- [x] T010 Rebuild post-flip electrical aftermath from charged card edges as flickering jagged arcs/branches and impact sparks, split across background (rear) and foreground (near/edge) passes, fading out inside the existing window.

## Phase 4: Tier-colored molten-metal runoff (US2)

- [x] T011 Redesign particle/effect seeding to produce meaningful `rimFlows`, `pools`, `drips`, strike/impact nodes, electric arcs/sparks and sparse molten splashes anchored to card metrics, scaled by tier and existing graphics profile via `getGraphicsProfile()`.
- [x] T012 Implement thick liquid-metal rendering: layered edge ribbons flowing down both sides (weighted, viscous, tapered, attached), connected lower-edge pool lobes, one or two substantial attached bulb drips with necks/highlights/contact shadows, hot-to-tier cooling and fade across the 4.2 s post-flip window using linear elapsed seconds; background soft tier spill and foreground body layers.
- [x] T013 Verify tier identity/escalation Standard bronze < Premium silver/pewter < Flagship gold, unknown-tier Standard fallback, bounded viewport-safe drawing, no full-screen gradients and preserved bg/fg/card z-index layering.

## Phase 5: Focused QA, impact mapping and guards (US4)

- [x] T014 Add `tests/visual/lucky-card-reveal-vfx.spec.ts`: deterministic real reveal for all three tiers on configured projects, asserting canvas layering, post-flip foreground/background electric-blue and tier-metal painted pixels, reveal stage, once-only storage/collection writes, generating reset/canvas removal; reduced-motion, unavailable Canvas 2D and context-loss real-flow fallbacks.
- [x] T015 Add a dedicated Lucky Card reveal rule to `tests/visual/impact-map.json` matching the reveal implementation and selecting the new spec plus `lucky-reveal-selection.spec.ts`; add `lucky-card-reveal-vfx.spec.ts` weight to `tests/visual/shard-plan.json` so shards stay balanced below 1.1.
- [x] T016 Update `__tests__/playwright-smart-scheduling.test.js` for the new spec count, weight key coverage, impact rule selection and shard balance; update `__tests__/lucky-card-reveal-presentation.test.js` declared imports for `getGraphicsProfile`; add focused structural/lifecycle guards only where they protect proven completion/cleanup/color contracts without weakening existing assertions.

## Phase 6: Verification, evidence and submission

- [x] T017 Run focused and full Vitest suites, relevant lifecycle/structural tests, Playwright reveal spec against a clean production build on all projects (24/24), adjacent reveal Playwright specs (13/13), and a dev Strict Mode smoke check (PASS); updated whitespace-sensitive source guards to Prettier-formatted equivalents without weakening assertions.
- [x] T018 Build production, capture and inspect desktop/mobile frames for Standard/Premium/Flagship across the post-flip window, exercise reduced-motion/Canvas-unavailable/rendering-exception/context-loss paths in the real browser, iterate on visual quality until electrical and molten material read as requested, and record measurements/evidence in `specs/323-lucky-card-reveal-vfx/evidence/measurements.md` (temporary media kept in ignored local storage and removed before commit).
- [x] T019 Run Prettier write/check on changed supported files (PASS), TypeScript check (PASS), full Vitest 169 files / 2,219 tests (PASS), clean production build 458,828,861 B = 437.57 MiB (< 495 MiB), and `SPEC_KIT_BASE_REF=3b1f9b75caa688a362ab75a54c86b25832b14810 ./freebuff-verify.sh --pre-submit` (PASS); exact results recorded in evidence/measurements.md.
- [x] T020 Update spec/plan/tasks/checklist status and Memory Bank (`activeContext.md`, `progress.md`, `techContext.md`), review full diff for preserved behavior and scope, re-read `PR_SUBMISSION.md`, clean temporary captures, commit and push the branch, and open one regular non-draft PR with the required QA scope JSON and evidence links.
- [x] T021 PR #2212 review follow-up: independently verify all six external inline findings, the CI listener cleanup advisory and Pullfrog's non-blocking note; restore test globals/listeners and remove unused `__revealConsoleErrors`; route foreground-only 2D-context failure through `handleRevealFailure`; re-anchor normal reveal/completion deadlines to the actual animation start after audio preparation while keeping the click-time bounded fallback and completing late continuations instead of restarting; anchor post-flip drawing to the card's current viewport box after countdown insertion and scroll; add focused guards and re-verify with focused Vitest, `tsc --noEmit`, Prettier, clean production build, production Playwright 24/24, temporary geometry/late-audio probes, updated shard weight and the pre-submit gate; keep PR #2212 open and unmerged.

## Phase 7: Follow-up permanent regression coverage for PR #2212 review fixes

- [x] T022 Add a permanent Playwright regression test in `tests/visual/lucky-card-reveal-vfx.spec.ts` that holds Standard audio past the click-time reveal fallback, verifies the card reveals while audio remains held, releases the audio and verifies the late continuation clears generating/canvases without restarting the animation, with once-only storage and no page errors.
- [x] T023 Add a permanent Playwright regression test that after the reflected countdown appears, samples foreground Standard molten-metal pixels and asserts their bounds/centroid track the card's current viewport box; then scrolls the real page, waits for rendered frames and asserts the metal moves with the card by the same shift.
- [x] T024 Add a permanent Playwright regression test that temporarily overrides `document.visibilityState` and advances `performance.now` in the page to reproduce hidden-tab deadlines: while hidden nothing reconciles, returning past the reveal deadline reveals once while generating/canvases remain, and returning past the completion deadline finishes once with one storage write and no errors; restore all test globals in cleanup.
- [x] T025 Run Prettier on changed supported files, focused Vitest and TypeScript checks, a clean production build and size measurement, and the production Playwright reveal spec across desktop/mobile-390/mobile-412 with JSON timing; update `tests/visual/shard-plan.json` weight/provenance and verify shard balance and existing scheduling tests without changing runtime behavior.
- [x] T026 Update `specs/323-lucky-card-reveal-vfx/{spec.md,plan.md,tasks.md,checklist/requirements.md,evidence/measurements.md}` and the Memory Bank with merged PR #2212 facts, new regression coverage and measured results; review the complete diff, clean temporary probes/output, run `./freebuff-verify.sh --pre-submit`, commit and push, and open one regular non-draft PR for the follow-up.

## Phase 8: PR #2213 current-head Visual QA timeout repair

- [x] T027 Investigate Visual QA run `50518726796`: logs showed `SELECTION_MODE: all` for all 27 specs (13 per shard; estimates 2,465,540 / 2,465,200 ms) because `tests/visual/shard-plan.json` matched no impact-map rule; both shard jobs hit the 25m0s timeout.
- [x] T028 Add an explicit `tests/visual/shard-plan.json` rule with `specs: []` to `tests/visual/impact-map.json` and a smart-scheduling regression test for shard-plan plus reveal-spec selection and plan-only selection; keep `tests/visual/shard-plan.json` weight/provenance, existing tests and fail-closed cases unchanged; verify selection is 4/27 and shard estimates stay well below 25 minutes.
- [x] T029 Resolve the `animation-frame-without-cancel` advisory by cancelling both animation-frame handles in the post-flip scroll wait, confirm the local performance check returns 0 findings, rerun the required local checks, update evidence/Memory Bank and the PR description, commit/push, and keep PR #2213 open and unmerged.

## Phase 9: Node 26 runtime correction and PR #2213 re-verification

- [x] T030 Diagnose why local verification resolved Node v24.22.1: the non-interactive Freebuff tool shell reads no profile or `BASH_ENV`, the earlier setup skipped `scripts/bootstrap-node.sh`, and the bootstrap's PATH export did not reach later shells; run the existing Node 26 bootstrap, expose its validated `node`/`npm`/`npx` through the existing `$HOME/.local/bin` PATH entry, verify fresh shells and the full documented startup chain remain on Node v26.15.1, then rerun Prettier, focused and full Vitest, TypeScript, clean production build, production Playwright reveal spec and pre-submit gate under Node 26 and update PR evidence/limitations without changing test code or shard weight.
