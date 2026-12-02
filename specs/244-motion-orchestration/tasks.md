---
description: "Tasks for the site-wide Motion orchestration"
---

# Tasks: Site-wide Motion orchestration

**Input**: `/specs/244-motion-orchestration/spec.md` and `plan.md`

**Prerequisites**: The Motion 14 foundation from PR #2081 (`app/lib/motion.js`,
`motion/react` imports) is merged.

## Phase 1: Inspection and boundaries

- [X] T001 Read `AGENTS.md`, `PR_SUBMISSION.md`, `.docs/manifest.json`, the Memory Bank and the applicable `.freebuff/` task groups.
- [X] T002 Inspect `app/lib/motion.js`, `app/lib/graphics/timeline.js`, `experiences.js`, `runtime.js`, `use-creative-experience.js`, `resource-readiness.js`, the adaptive/frame-loop/audio-sync/reduced-motion systems and `docs/graphics-rendering-architecture.md`.
- [X] T003 Inspect every candidate experience: Lucky Meter (`DailyResonance.tsx`, `LuckyMeterStage.jsx`), Crystal Ball, the paid reveal and gift delivery, the Lucky Card reveal and the Lucky Map; confirm which properties each existing engine or CSS rule already owns.
- [X] T004 Confirm the active Spec Kit pointer was `specs/243-motion-integration` and that `specs/244-*` did not exist; no merged Spec 243 artifact was overwritten.
- [X] T005 Inspect the applicable QA checkers, the Spec Kit gate, Vitest configuration and Playwright requirements before implementation.

## Phase 2: Shared architecture

- [X] T006 Extend `app/lib/motion.js` with immutable tokens, validated `resolveMotionTransition`, safe `entranceMotion`/`exitMotion`, `staggerVariants`, `useMotionPreference` and `useSequencePhase`; an omitted duration resolves to 0.45 s and an invalid one throws.
- [X] T007 Add `app/lib/motion-sequence.js` with `createMotionSequence`, explicit milestones, `bindTimeline`, `resolveMilestonePhase` and per-property ownership claims; it starts no timer, loop or scheduler.
- [X] T008 Add `app/lib/lucky-meter/motion-presentation.js` that derives Meter Motion phases and milestone positions from the existing storyboard.
- [X] T009 Add focused unit tests for the shared contract, validation, reduced motion, sequence coordination, milestone binding and ownership.

## Phase 3: Experience integration

- [X] T010 Integrate the Lucky Meter: interface sequence mirror, `data-motion-phase`, result/tier-plate/dock entrances; keep the storyboard clock, rAF sampling, Three.js scene, cinematic stage, audio, persistence, fallbacks and the CSS Start-slot ownership untouched.
- [X] T011 Integrate the Crystal Ball: shared reduced-motion hook, interface sequence, reading-block entrance and follow-up prompt/panel/answer transitions; preserve typing, audio and daily allowance.
- [X] T012 Integrate the paid reveal: shared reduced-motion hook and overlay/dialog entrance; preserve authored number/card/shimmer animation, confetti and applause.
- [X] T013 Integrate the gift delivery page: Motion banner entrance/exit on the authored 0.45 s curve.
- [X] T014 Extend the Lucky Card reveal: interface sequence mirror, safe charging transition and `data-motion-phase`; keep the `useAnimate` timeline authoritative.
- [X] T015 Integrate the Lucky Map: interface sequence, province-panel and story-form modal transitions; keep the map artwork, marker CSS transforms, pagination and sharing.
- [X] T016 Audit the remaining site interfaces and record in the architecture document why the homepage hero/static sections, navigation, FAQ, footer, checkout modal and Turnstile field keep their CSS.
- [X] T017 Update `docs/graphics-rendering-architecture.md` and `app/lib/graphics/README.md` with the contract, ownership boundaries, sequence bridge and audit.
- [X] T018 Add integration tests for every affected experience and update the Lucky Card reveal's structural import guard without weakening it.

## Phase 4: Verification and handoff

- [X] T019 Run the focused Vitest files, the full suite, `tsc --noEmit` and `./freebuff-verify.sh`; record the actual results and the measured `.next + public` size. Result: full suite 118 files / 1,347 tests passed; `tsc --noEmit` exit 0; `./freebuff-verify.sh` exit 0; Spec Kit gate exit 0; measured `.next + public` 472,707,072 bytes (450.81 MiB) by the gate, with a preceding direct build at 425,525,248 bytes (405.80 MiB); both below 495 MiB.
- [X] T020 Review the full diff for scope, preserved artwork/palette/copy/layout/audio/timings, cleanup and security; confirm no new dependency or governance edit. Result: 12 modified files plus 5 new source/test modules and the Spec 244 record; no dependency, lockfile, workflow, baseline or `AGENTS.md` change.
- [ ] T021 Open one regular, non-draft pull request for owner review, with the complete PR_SUBMISSION declarations, Spec Kit/library/Memory Bank reporting and actual verification results. Leave it open and unmerged; do not enable auto-merge.

## Completion Summary

- **Scope**: the shared Motion contract, the coordination bridge, the Meter
  presentation map, six experience integrations, focused and integration tests,
  two technical documents, three Spec Kit artifacts and the Memory Bank.
- **Preserved**: every authored duration, delay and easing; Three.js, GSAP,
  Canvas/WebGL, confetti and audio ownership; storage, verification, email and
  allowance logic; reduced-motion and static fallbacks.
- **Not changed**: dependencies, visual baselines, workflows, protected
  governance files, the resource-readiness hub and the experience registry.

## Implementation Evidence

Filled by the verification stage; see the pull request for the authoritative
current-head results.
