# Tasks: Lucky Card Reveal physical depth and realism

**Input**: [spec.md](spec.md) and [plan.md](plan.md)

**Prerequisites**: `spec.md`, `plan.md`

## Phase 1: Setup and specification

- [X] T001 Inspect `app/lucky-card-reveal.js` (card JSX, Motion sequence, particle seeding, electrical strike, `drawMoltenBurnout`, render loop), structural guards, Playwright reveal spec, impact map, shard plan, workflows and PR rules.
- [X] T002 Write `specs/327-lucky-card-reveal-depth-realism/spec.md`, `plan.md`, `tasks.md`, `checklists/requirements.md` and update `.specify/feature.json` before runtime edits.

## Phase 2: Card body, lighting, shadows and reactions (DOM/Motion)

- [X] T003 Add `CARD_THICKNESS_PX`, `CARD_EDGE_SLICES`, face transform constants, `getCardEdgeSliceStyle`, `getBeamLightDirection` and `getCardPlasmaLightStyles` in `app/lucky-card-reveal.js`.
- [X] T004 Render the edge stack, face `translateZ` transforms, flip perspective wrapper, back/front shade and plasma overlays, front molten overlay, contact shadow and revealed tier reflection without changing card artwork, `CardFinish`, frames' border or tier ring.
- [X] T005 Derive directional knock/grip/tilt keyframes for non-final hits and the final impact from each hit's beam corner, reset offsets on throw/relax, keep every timing, and push overlay/shadow Motion entries onto the existing sequence; update the `executeRevealState` fallback front transform.

## Phase 3: Discharges, environmental lighting and molten interaction (Canvas 2D)

- [X] T006 Rewrite `strokeElectricalPoints` as tapered variable-width ribbon fills with layered glow/body/hot/white passes and tapered branches.
- [X] T007 Add `traceRoundedRectPath` and `drawCardStrikeLighting`; call it for active non-final and final strikes with the card's current viewport box.
- [X] T008 Add rear/near arc and spark depth separation, front arc attachment glints, seeded `metalArcs` with contact glints and tier re-ignition, plasma-lit highlights on ribbons and pools, card molten under-spill and lower rim, and the rear elliptical floor reflection pool.

## Phase 4: Guards and real-flow QA

- [X] T009 Extend `__tests__/lucky-card-reveal-presentation.test.js` with a depth contract block without weakening existing assertions.
- [X] T010 Add a real-flow Playwright depth test in `tests/visual/lucky-card-reveal-vfx.spec.ts` covering the thickness stack, perspective/backfaces, face shades, plasma and molten overlays, contact-shadow lift, tier reflection and clean completion.

## Phase 5: Verification, evidence and delivery

- [X] T011 Run Prettier write/check on changed supported files, focused Vitest guards, `tsc --noEmit`, clean production build with size measurement below 495 MiB, the full production Lucky Card reveal Playwright spec and a real capture review.
- [X] T012 Run `./freebuff-verify.sh --pre-submit`, update `evidence/measurements.md` and Memory Bank records, review the full diff, commit, push the branch, open one regular non-draft PR per `PR_SUBMISSION.md` and hand off the current-head report.

## Phase 6: Reviewer follow-up (PR #2219)

- [X] T013 Fix the verified review findings in `app/lucky-card-reveal.js`: unmirrored screen-space front plasma angle, foreground strike rim following projected flip width via `readProjectedCardWidth`, upward Flagship final kick, back-plasma ending at 0, replay baseline resets for animated card/overlay/shadow properties, and removal of the dead `currentTime` variable.
- [X] T014 Extend the depth contract guard and the Playwright depth test (final back-plasma opacity and both plasma face angles on Premium) without weakening assertions.
- [X] T015 Update spec/plan/evidence and Memory Bank records; run Prettier, focused Vitest, TypeScript, clean production build and size check, production Playwright on desktop/mobile-390/mobile-412 and `freebuff-verify.sh --pre-submit`; commit and push the follow-up to PR #2219 and refresh the current-head report.

## Phase 7: Focused follow-up after PR #2219 merge

- [X] T016 Add User Story 7, FR-016..FR-019 and SC-006..SC-009 to the Spec Kit records and record the floating-point final-impact hazard before runtime edits.
- [X] T017 Consolidate genuinely shared lighting definitions in `app/lucky-card-reveal.js` (`ELECTRIC` at module scope, plasma gradient stops from the palette, shared blue RGB, overlay styles, floor ellipse squash, lighting keyframes and post-flip fade offsets) with identical computed values, and update the depth contract guard.
- [X] T018 Extend the reduced-motion Playwright test with the five-overlay opacity sampler, zero-canvas/zero-2D-context proof and static shadow/reflection checks.
- [X] T019 Add the next-day replay Playwright test (reset baseline plus complete second reveal) and extend the per-tier loop with rendered geometry, plasma angle and stop, kick-direction and revealed reflection checks; apply the owner-approved bit-identical final-impact timing alignment so Premium/Flagship keep their authored kick.
- [X] T020 Investigate WebKit availability/usefulness; delete temporary probes; run Prettier, focused Vitest, TypeScript, clean production build and size check, production Playwright on desktop/mobile-390/mobile-412 and `freebuff-verify.sh --pre-submit`; update evidence/Memory Bank, commit, push and open the follow-up PR.
