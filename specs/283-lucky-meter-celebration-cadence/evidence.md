# Spec 283 evidence — celebration cadence, evidence view and reveal gate

**Date**: 2026-12-08

**Branch**: `freebuff/8edb3450686b5132c9bc94cd-spec283`

**Base**: `main` at `eb0deeb` (Spec 281 merged; Spec 282 remains a separate open PR)

**Delivery**: one regular, non-draft, unmerged pull request.

## What changed

### Celebration paint gate

- New `app/lib/lucky-meter/celebration-cadence.js`: pure `createCelebrationCadence()` with
  `step`, `reset` and `pendingMs`. It resolves the cadence from the plan's nominal rate and the
  measured refresh, returns `due` and the accumulated `paintDeltaMs` (clamped to the engine's
  existing 64 ms step), and clears itself at a visibility boundary.
- `components/cosmic-event-engine.js` keeps the raw callback for `observeRefreshTimestamp`,
  `trackPerformance`, elapsed time, spawning, cue dispatch, the finale and visibility handling. A
  non-due callback returns before `farBatch.reset`, surface clears, particle updates and WebGL
  draws. Due frames use `paint.paintDeltaMs / 1000` for simulation, record
  `recordFrameSample(timestamp, FRAME_SOURCES.COSMIC, paint.cadence.fps)` and publish three painted
  counters. Completion always forces a final paint before `finish()`.
- The local 42/18 FPS governor still measures raw callback delivery, so intentional cadence skips do
  not step it down and genuinely slow callbacks still do.

### Evidence view

- New `app/lib/lucky-meter/engine-diagnostics.js`: a plain, non-sensitive record of running state,
  event, quality step/scale, resolution scale, near/far surface state, context loss, CSS stage and
  canvas backing-store sizes, DPR, painted frames, painted cadence and last paint delta. Updated only
  at lifecycle/quality/resize boundaries plus three counters per painted frame; finished runs keep
  their final facts for inspection.
- New `components/LuckyMeterEvidence.jsx`: reads `?luckyMeterEvidence=1`; any other value and the
  normal route render nothing, start no timer and add no listener. When active it reads
  `getPerformanceDiagnostics()` plus engine state immediately and every 1,200 ms only while visible,
  stops on hidden, resumes on visible, and clears the interval and listener on unmount. It shows plan
  tier/nominal rate, measured refresh, resolved paint cadence/divisor, viewport/DPR, canvas geometry,
  the separate `cosmic-engine` monitor source (evidence status, FPS, p95, long-frame ratio, sample
  count, warnings), engine quality/surface state and painted cadence. Missing values render as
  `not measured`, `—` or a named warming/paused/stale/unavailable state.
- `app/lucky-meter-client/LuckyMeterClient.js` mounts the panel beside `DailyResonance`.

### Reveal gate

- `components/DailyResonance.tsx`: the elapsed-time read, the resolved cadence, `isFrameDue` and the
  `REVEAL_COMPLETE_MS` completion check still run on every callback. `sampleColourSpin`,
  `sampleGenerationPercentage`, the drain/pour/transfer derivation and `getChoreography` now run only
  inside the due branch, immediately before `setMotion`. `finish()` still commits the exact final
  state independently of paint availability.

## Deterministic tests

New files and results:

| File | Tests | Result |
| --- | --- | --- |
| `__tests__/celebration-cadence.test.js` | 15 | PASS |
| `__tests__/cosmic-event-engine-cadence.test.js` | 7 | PASS |
| `__tests__/daily-resonance-frame-gate.test.jsx` | 2 | PASS |
| `__tests__/lucky-meter-evidence.test.jsx` | 5 | PASS |

Coverage details:

- Cadence at 60, 90, 120, 144 and 165 Hz for the 60 FPS plan (60/45/60/48/55) and the constrained
  30 FPS plan (30/30/30/28.8/27.5), with raw callback counts held separate from painted counts.
- A paused cached plan (`frameRate 0`) resolves the constrained nominal 30 FPS fallback so a stale
  visibility read cannot freeze the finite celebration until completion.
- Accumulated paint delta (two 11.1 ms callbacks produce a 22.2 ms paint), the 64 ms clamp, and the
  visibility reset painting the first callback after resume.
- Twelve seconds across all five refresh rates: exactly one forced paint on the first callback at or
  after 12,000 ms, never early and never later than one callback period.
- The fake-WebGL engine harness drives the real engine: painted-only sampling, emitted target
  (45/30/28.8), accumulated paint delta, the governor staying at quality step 0 on a 90 Hz stream,
  completion at 12,000 ms with one forced final paint, and hidden/resume with a fresh delta.
- Reveal gate spies prove calculations skip on a non-due callback, run on a due callback, and
  completion between paints still commits the final percentage, vessel and choreography.
- Evidence panel: no read or DOM without the flag, no DOM for values other than `1`, all required
  content, honest warming/paused/stale/unavailable states (no measured zero), visible-only polling
  and full cleanup.

Existing tests updated only where the intended behaviour changed:

- `__tests__/performance-monitor.test.js` now asserts the painted-frame call carries the resolved
  cadence target and that the engine has a due-frame early return.
- `__tests__/playwright-smart-scheduling.test.js` discovers 20 committed specs instead of 19 and
  includes the new evidence spec.

## Verification actually run

| Check | Result | Evidence |
| --- | --- | --- |
| Focused new suites | PASS | 29 tests across 4 files |
| Full Vitest | PASS | 143 files / 1,775 tests in 78.27 s |
| `tsc --noEmit` | PASS | exit 0 |
| Clean production build (`rm -rf .next && pnpm build`) | PASS | exit 0 |
| `.next` + `public` size | PASS | 426,943,744 bytes = **407.17 MiB**, below 495 MiB |
| Playwright evidence spec (production build) | PASS | 12/12 on desktop, 390 px and 412 px, including 360 px check, 1.3 m |
| Playwright `lucky-reveal-selection.spec.ts` | PASS | included in the 18-test combined run |
| Playwright reveal timing (desktop, focused) | PASS | "stops the wheel at 6.3 s…" 35.3 s |
| Playwright celebration/dock (desktop, focused) | PASS | "clears the tier message before the celebration…" 1.0 m |
| `./freebuff-verify.sh --pre-submit` | PASS | exit 0; 435 checker tests OK; one pre-existing `it.only` advisory in `__tests__/hero.test.js`, not in this diff |
| Visual baselines | N/A | none changed or added |
| Dependency manifests / lockfile | N/A | unchanged |

The size measurement includes only a clean production build; `.next/cache` and `.next/dev` are dev
artifacts and were removed before the measurement. The 407.17 MiB result is 0.87 MiB above the
406.30 MiB recorded for `main` after Spec 281, consistent with the new component, modules and tests;
it remains 87.83 MiB below the hard cap.

## Not verified

- No physical phone, GPU, thermal, first-composite or Samsung Internet measurement was taken. The
  panel is the mechanism for the owner to collect that evidence; this task cannot produce it.
- The full six-test cinematic matrix was not rerun end-to-end after the change; the two reveal- and
  celebration-critical desktop tests passed, and CI runs the full matrix on the pull request.
- Visual QA, CodeQL, OpenNext/Wrangler validation and the PR verification report are PR-triggered and
  had not run when this record was written.
- The workspace runs Node 24.22.1 while the repository pins Node 26.x; install, tests, TypeScript and
  the build completed, and CI's pinned runtime remains authoritative.
- No screenshot was visually inspected; the Playwright checks are layout and DOM assertions.

## Preserved behaviour

- Celebration length is still exactly 12,000 ms for every tier, with the same tier selection, spawn
  plans, particle counts, effects, palettes, cues, final fade, reduced motion, visibility
  pause/resume, WebGL context-loss fallback, safety timer and cleanup.
- The meter's render tier, density, MSAA, materials and artwork are untouched.
- Reveal choreography, storyboard timings, selected values, wheel behaviour, persistence, phase
  hand-offs, audio and reduced motion are unchanged.
- Resource-readiness, audio delivery, palettes, result experience and unrelated routes are unchanged.
- No dependency, environment variable, secret, hosted resource or network reporting path was added.
