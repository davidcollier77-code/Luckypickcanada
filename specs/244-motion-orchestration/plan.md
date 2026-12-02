# Implementation Plan: Site-wide Motion orchestration

**Feature**: `specs/244-motion-orchestration/spec.md`

**Branch**: `244-motion-orchestration`

**Created**: 2026-11-30

## Summary

Extend the Motion foundation delivered by PR #2081 into one shared contract and
one coordination bridge, then adopt it in every suitable React/DOM experience
without changing the renderers, cinematic engines, audio, artwork or authored
timings that already own those experiences.

Motion 14.14.0 is already installed and imported from `motion/react`; this work
adds no dependency.

## Technical Context

- **Runtime**: Next.js 16.4.6 App Router, React 19.3.1, Node.js 26.x, pnpm 10.30.3.
- **Platform**: Cloudflare Workers through the OpenNext adapter; production build
  must stay strictly below 495 MiB.
- **Animation stack**: Motion 14 (`motion/react`), GSAP via
  `app/lib/graphics/timeline.js`, Three.js via
  `app/lib/lucky-meter/meter-scene.js` and the creative runtime, Canvas 2D, the
  existing additive WebGL cinematic stage, Howler/Web Audio and canvas-confetti.
- **Existing integration points**: `app/lib/graphics/experiences.js`,
  `app/lib/graphics/runtime.js`, `app/lib/use-creative-experience.js`,
  `app/lib/resource-readiness.js`, `app/lib/adaptive-performance.js`,
  `components/graphics/CreativeSurface.jsx`.
- **Testing**: Vitest + testing-library, Playwright visual QA in CI.

## Architecture

### 1. Shared contract — `app/lib/motion.js`

- Immutable `MOTION_DURATION`, `MOTION_EASE`, `MOTION_STAGGER`, `MOTION_TRANSITION`.
- `resolveMotionTransition(options, { reducedMotion })`: missing duration resolves
  to `MOTION_DEFAULT_DURATION`; supplied invalid durations, delays and easings
  throw; reduced motion returns an immediate final state.
- `entranceMotion`, `exitMotion`, `staggerVariants`.
- `useReducedMotionPreference`, `useMotionPreference`, `useSequencePhase`.

### 2. Coordination bridge — `app/lib/motion-sequence.js`

- `createMotionSequence({ phases, initialPhase, reducedMotion, onMilestone, ownership })`.
- `enter()` records a milestone and notifies subscribers idempotently; unknown
  phases are ignored; disposed sequences are inert.
- `bindTimeline(timeline, milestones)` attaches callbacks at explicit GSAP
  positions and returns an unbind; it never creates or advances a timeline.
- `claim()`/`ownerOf()` enforce `ANIMATION_OWNER` ownership per target property.
- `resolveMilestonePhase()` answers the phase for a timeline position.

### 3. Lucky Meter presentation — `app/lib/lucky-meter/motion-presentation.js`

- Phase list and `deriveMeterMotionPhase()` from the existing `stage`,
  `vesselPhase`, message, Spark, celebration and dock state.
- `buildMeterMilestones()` reads the fixed positions from `storyboard.js`.
- `METER_MOTION_PRESETS` and `meterEntrance()` for the result, tier plate and dock.
- Three.js, the cinematic engine, audio and the storyboard remain untouched.

### 4. Experience adoption

| File | Change | Preserved |
| --- | --- | --- |
| `components/DailyResonance.tsx` | Sequence mirror, `data-motion-phase`, Motion result/tier plate/dock | Storyboard, rAF sampling, Three.js scene, cosmic stage, audio, storage, reduced motion, Start-slot CSS |
| `app/components/CrystalBall/CrystalBall.tsx` | Shared preference hook, sequence mirror, reading block and follow-up transitions | Greeting/reading typing, ball CSS, audio, allowance, scroll/focus behaviour |
| `app/lucky-reveal-popup.js` | Shared preference hook, overlay and dialog entrance | Authored number/card/shimmer CSS, confetti, applause, audio session |
| `app/reveal/[revealId]/page.tsx` | Motion gift banner entrance/exit with the authored curve | Reveal popup, verification and delivery state |
| `app/lucky-card-reveal.js` | Sequence mirror, safe charging transition, `data-motion-phase` | `useAnimate` card timeline, canvas, audio, tier presentation |
| `app/lucky-map-of-canada/lucky-map-of-canada.js` | Sequence mirror, province panel and modal transitions | Map artwork, marker transforms, pagination, reactions, sharing |

### 5. Documentation

`docs/graphics-rendering-architecture.md` gains the ownership model, one-timing-
authority rule, the integration/audit table and the governance note.
`app/lib/graphics/README.md` gains the developer usage guide.

## Constraints and decisions

- **No competing runtime**: the bridge holds no clock; existing storyboard
  timers, GSAP timelines and phase state remain authoritative.
- **No competing renderer**: Three.js and the cinematic WebGL stage are untouched;
  no scene value is put through React state.
- **Ownership first**: where an authored CSS animation already owns a property
  (meter Start slot, reveal number/card animation, Crystal Ball fortune panel,
  map marker transforms), Motion does not duplicate it.
- **Reduced motion**: all new animation uses the shared reduced-motion-safe
  helpers and hooks; no new `matchMedia` listener is added.
- **Lifecycle**: every sequence subscription is disposed on unmount; every
  conditional Motion surface mounts no extra timer.
- **No new dependency, no baseline change, no governance edit.**

## Verification plan

1. `pnpm run test` (full Vitest suite) and `pnpm exec tsc --noEmit`.
2. `./freebuff-verify.sh` (frozen install, Spec Kit gate, checker suites, type
   check, full tests, Next.js build, 495 MiB size cap, docs tests).
3. `scripts/verify-speckit-task.sh`.
4. Measure `.next + public` and record the size.
5. Playwright visual QA runs after PR creation; baselines are not updated.

## Risks

- A Motion wrapper around an existing element can change layout if it is not a
  neutral block; each wrapper was checked against its parent layout.
- `DailyResonance` already uses `motion` as a state name, so the Motion factory is
  imported as `motionComponent`.
- AnimatePresence cannot animate an exit when the parent unmounts the whole
  popup; the reveal therefore animates entrance only, and the gift banner (which
  stays mounted) animates both.
