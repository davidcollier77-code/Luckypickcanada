# Active Context — Celebration cadence, evidence view and reveal gate (Spec 283)

**Updated:** 2026-12-08
**Base:** `main` at `5f308b9` (Spec 282 and its documentation updates merged).
**Task branch:** `freebuff/8edb3450686b5132c9bc94cd-spec283`
**Spec Kit feature:** `specs/283-lucky-meter-celebration-cadence`
**PR:** [#2142](https://github.com/davidcollier77-code/Luckypickcanada/pull/2142), regular, open and unmerged; review follow-up repairs applied on the source branch.

## Current task

Complete three Lucky Meter improvements as one coherent task:

1. Cap the 12-second cosmic celebration to the adaptive plan's resolved paint cadence, without
   changing its duration, events, cues, tiers, particles, colours or final fade.
2. Add a deliberately gated, on-device evidence overlay on the real `/lucky-meter` route, absent on
   normal visits, that reuses existing plan/monitor/engine state.
3. Move `DailyResonance`'s colour-spin, percentage, drain/pour/transfer and choreography calculations
   inside the due-frame branch while keeping elapsed time, completion and lifecycle on every callback.

## Implemented

- `app/lib/lucky-meter/celebration-cadence.js` is a pure gate: `step({timestamp, deltaMs, planFps,
  refreshRate, force})` resolves the cadence with `resolveFrameCadence`, accumulates the painted delta
  up to 64 ms, returns `{due, paintDeltaMs, cadence}`, and `reset()` starts a fresh interval. A paused
  cached plan (`frameRate 0`) resolves the constrained nominal 30 FPS fallback so a stale visibility
  read cannot freeze the finite celebration.
- `components/cosmic-event-engine.js` keeps the raw callback for `observeRefreshTimestamp`,
  `trackPerformance`, elapsed time, spawning, cues, the finale, the safety timer and visibility. A
  non-due callback returns before particle updates, buffer resets, surface clears and WebGL draws.
  Due frames simulate with `paint.paintDeltaMs / 1000`, record
  `recordFrameSample(timestamp, FRAME_SOURCES.COSMIC, paint.cadence.fps)` and publish painted
  counters. Completion always forces one final paint; the 42/18 FPS governor still measures raw
  callback delivery, so intentional skips do not step it down.
- `app/lib/lucky-meter/engine-diagnostics.js` stores only non-sensitive state: running/completed,
  event id, quality step/scale, resolution scale, near/far surface state, context loss, CSS stage and
  canvas sizes, DPR, painted frames, painted cadence and the last paint delta. It is updated at
  lifecycle boundaries and by three counters per painted frame; finished runs keep their final facts.
  A run token makes a superseded engine read-only if two stages ever overlap, and teardown preserves
  a completed or context-lost run instead of erasing the evidence the panel exists to show.
- `components/LuckyMeterEvidence.jsx` renders nothing — and starts no timer or listener — unless the
  URL has exactly `?luckyMeterEvidence=1`. When active it reads the plan, the separate
  `cosmic-engine` monitor source and engine state immediately and every 1,200 ms only while visible,
  pauses on hidden, resumes on visible and cleans up completely. It shows tier/refresh/cadence,
  viewport/DPR, canvas geometry, cosmic evidence status, FPS, p95, long-frame ratio, sample count,
  warnings, engine quality/surface state and painted cadence. Missing values are named states, never
  zeros or healthy claims.
- `components/DailyResonance.tsx` keeps the elapsed-time read, `isFrameDue`, `REVEAL_COMPLETE_MS` and
  lifecycle every callback, but runs `sampleColourSpin`, `sampleGenerationPercentage`, the
  drain/pour/transfer derivation and `getChoreography` only in the due branch.
- `app/lucky-meter-client/LuckyMeterClient.js` mounts the evidence panel beside `DailyResonance`.

## Tests

- New deterministic suites: `celebration-cadence` (15), `cosmic-event-engine-cadence` (11),
  `daily-resonance-frame-gate` (2), `lucky-meter-evidence` (5) — 33 tests.
- New `tests/visual/lucky-meter-evidence.spec.ts` (12 project-tests) covers the absent normal route,
  non-`1` values, content, compactness, legibility, pointer transparency and the 360 px check.
- Updated only behaviour-coupled assertions: `performance-monitor.test.js` now expects the paint
  cadence target and the due-frame return; `playwright-smart-scheduling.test.js` discovers all 21
  specs, including this task's evidence spec and Spec 282's arrival-entry spec.
- Impact map and shard plan include the new spec (`lucky-meter-evidence.spec.ts: 147500` ms), with the
  two shards still within 1.1×.

## Verified

- Focused new suites: **33 tests** across 4 files passed.
- Full Vitest on the merged `main`: **146 files / 1,797 tests** passed in 56.55 s.
- TypeScript `--noEmit`: exit 0.
- Clean production build (`rm -rf .next && pnpm build`): exit 0; `.next` + `public` =
  **426,902,538 bytes / 407.13 MiB**, below 495 MiB.
- Evidence Playwright spec against the production build: **12/12** passed on desktop, 390 px and
  412 px, including the 360 px assertion; reveal selection passed 9/9 in the 21-test combined run
  in 2.6 m.
- The two reveal-critical cinematic desktop tests passed on the merged tree (wheel at 6.3 s /
  percentage at 11.3 s; celebration and dock) in 1.6 m.
- `./freebuff-verify.sh --pre-submit`: exit 0; 435 checker tests OK. The single advisory is the
  pre-existing `it.only` in `__tests__/hero.test.js`, which is not in this diff.

## Review follow-up (2026-12-08)

- HeyDeer's low finding was valid: `destroy()` erased the diagnostics `finish()` had deliberately
  preserved, so the panel lost the completed run exactly when it is most useful. Teardown now calls
  `endEngineDiagnostics(token, { preserve: completed || contextLost })`; deterministic tests cover a
  completed run and a context-lost run surviving teardown.
- Amazon Q's singleton note was valid as a latent risk. The store now issues a run token from
  `beginEngineDiagnostics()`; only the newest token may publish state or painted counters, and the
  newest run alone owns the active count, so a second overlapping engine cannot corrupt the active
  run or strand its teardown record. Deterministic store tests cover the superseded writer and a
  newest-first teardown.
- Visual QA shard 2/2 failed on the evidence spec's desktop case: the panel mounts on hydration and
  the loaded shard exceeded the default action/test budget. The spec now navigates on
  `domcontentloaded`, waits up to 60 s for the opt-in panel (the hydration marker), and gives both
  hydration-dependent tests a 120 s budget. Re-run locally on a clean production build: 12/12 passed
  in 3.4 m under two-worker load.
- The two QA advisories were reviewed without change: the engine's rAF handle is stored in
  `animationFrame` and cancelled by `finish()`, `destroy()` and the hidden-tab path; the evidence
  test's `vi.mock` factories are file-scoped and their mutable controls are reset in `beforeEach`.

## Not verified

- No physical phone, GPU, thermal, first-composite or Samsung Internet measurement was taken; the
  evidence panel is the mechanism for collecting it.
- The full six-test cinematic matrix was not rerun end-to-end; CI runs it on the pull request.
- Visual QA, CodeQL, OpenNext/Wrangler and the PR verification report are PR-triggered.
- The workspace runs Node 24.22.1 while the repository pins Node 26.x; CI's pinned runtime remains
  authoritative.
- No screenshot was visually inspected; Playwright made DOM and geometry assertions.

## Preserved

- Celebration length is still exactly 12,000 ms with the same tiers, spawn plan, particle counts,
  effects, palette, cues, final fade, reduced motion, hidden pause/resume, context-loss fallback,
  safety completion and cleanup.
- The meter's tier, density, MSAA, materials and artwork are untouched.
- Reveal storyboard values, wheel, persistence, phase hand-offs, audio and reduced motion are
  unchanged. Resource readiness, palettes, results and unrelated routes are untouched.
- No dependency, environment variable, secret, hosted resource, analytics or network reporting was
  added.
- Spec 282's arrival, breeze, entry-press and audio work merged into `main`; its durable record is in
  `progress.md` and `specs/282-lucky-meter-arrival/`.

## Next

- Keep the Spec 283 PR open and unmerged for owner review.
- On a real 90 Hz/120 Hz phone, open `/lucky-meter?luckyMeterEvidence=1`, run the reading and record
  the plan, refresh, painted cadence, monitor source and engine quality step before and after the
  celebration.
