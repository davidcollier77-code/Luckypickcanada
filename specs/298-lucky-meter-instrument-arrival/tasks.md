# Tasks: Lucky Meter instrument and arrival restoration

**Feature**: `298-lucky-meter-instrument-arrival` | **Plan**: [plan.md](./plan.md) | **Spec**: [spec.md](./spec.md)

**Status**: Implemented and verified locally on 2026-12-14. Physical Galaxy A17 verification remains outstanding. See the verification record below.

**Input**: Design documents from `/specs/298-lucky-meter-instrument-arrival/`

**Prerequisites**: `plan.md`, `spec.md`, `AGENTS.md`, Node 26.x with `pnpm` for the build checks.

**Tests**: The plan requires focused unit and Playwright coverage for every changed behaviour. No new test framework.

## Phase 1: Investigation and evidence (complete)

- [x] T001 Record the production timeline for a direct visit under 20× CPU and the homepage entry under 6× CPU: mount, five-second timer, canvas, surface, construction, first frame, watchdog, `onReady`, fallback and arrival readiness. Store the numbers in `plan.md`.
- [x] T002 Audit `app/lib/lucky-meter/meter-scene.js` and confirm the banner, twelve chambers, colour bar, medallion, spout, vessel and plaque still exist. Confirm #2157, #2167 and #2168 did not remove geometry.
- [x] T003 Compare PR #2157 (Spec 289), #2167 (Spec 296) and #2168 (Spec 297): two-rAF deferral, entry cover and phase gate. Identify the pre-existing five-second lock and three-second watchdog.
- [x] T004 Reproduce the simplified instrument on the production build and match it to the forced no-WebGL CSS fallback. Capture the complete 3D instrument and the fallback.
- [x] T005 Review the resting leaf composition in the no-WebGL mobile capture. Confirm the scattered, isolated-leaf look and define the mound metrics.

## Phase 2: Shared outer bound

- [x] T006 Export the existing 12 s / 20 s entry outer-bound helper from `app/lib/lucky-meter/entry-transition.js` and import it in `components/LuckyMeterEntryTransition.jsx`. No change to the layer, wording, fade, readiness classification or duration.
- [x] T007 Add a focused test that the shared helper returns the same values the entry transition uses for the normal and slow plans.

## Phase 3: Scene progress signals

- [x] T008 In `app/lib/lucky-meter/meter-scene.js`, call an optional `onSurfaceReady()` once after a usable Three surface exists.
- [x] T009 In `app/lib/lucky-meter/meter-scene.js`, clear the first-frame watchdog in `noteProducedFrame()` on the first produced frame. Keep the two-rAF presentation confirmation.
- [x] T010 In `app/lib/lucky-meter/meter-scene.js`, pass one reason to `onUnavailable(reason)`: `webgl-unavailable`, `surface-unavailable`, `frame-watchdog`, `frame-error` or `context-lost`.
- [x] T011 In `components/LuckyMeterStage.jsx`, accept and forward `onSurfaceReady`, store the failure reason, accept `fallbackReason`, and expose `data-meter-renderer-reason` on the ring.
- [x] T012 Extend `__tests__/lucky-meter-dimensional-renderers.test.js`: a produced frame disarms the watchdog; a watchdog with no frame still reports `frame-watchdog`; the existing zero-frame and recovery tests still pass.
- [x] T013 Extend `__tests__/lucky-meter-stage.test.jsx`: the surface signal is forwarded; the fallback reason is rendered; `onReady` still requires the opaque canvas or a final fallback.

## Phase 4: Destination readiness

- [x] T014 In `components/DailyResonance.tsx`, track `stageSurfaceReady` and `entryWasActiveRef`.
- [x] T015 Replace the five-second lock effect: no lock during `preparing`; lock once at `revealing`/`idle` if the entry was active and the stage is not ready; otherwise use one start bound for a direct visit and cancel it when the surface is ready.
- [x] T016 Pass `fallbackReason` to `LuckyMeterStage` and keep the existing `forceFallback`, `onReady`, reveal report and `data-arrival-pending` behaviour.
- [x] T017 Extend the stage/arrival tests: a stage ready at 6 s under the entry is not locked at 5 s; a stage not ready when the cover leaves is locked as `entry-exit`; a direct visit whose surface arrives after 5 s is not locked; the start bound locks as `start-bound`; the surface signal cancels the bound.
- [x] T018 Update the jsdom tests that advance 5,000 ms to force the fallback. Keep a `forceFallback` test.

## Phase 5: Arrival gate

- [x] T019 In `components/DailyResonance.tsx`, change the entry gate from `preparing` to “entry not removed” (`entryPhase !== 'idle'`) for the non-compact route. Keep the compact path unchanged.
- [x] T020 Extend `__tests__/lucky-meter-arrival-entry-cover.test.jsx`: no arrival during `preparing`; no arrival during `revealing`; arrival on `idle`; direct visit unchanged; an entry that never started is unaffected; the introduction is not restarted when the phase changes.
- [x] T021 Keep the existing `data-arrival-pending`, CSS reveal rule, `setArrivalReady` and route report. Do not add a new phase or a second gate.

## Phase 6: Leaf mound and gust

- [x] T022 In `app/lib/lucky-meter/arrival-leaves.js`, replace the wide pile/flank bands with the compact four-layer mound and two close flanks from `plan.md`.
- [x] T023 Bias the mound sample toward the band centre, keep the 34 leaves, keep the depth sort, and set the mobile y floor to 0.70 and the cap to 0.90.
- [x] T024 Replace the alternating `driftSign` with one primary drift direction and a crossing `liftDelay` front computed from x, with bounded per-leaf variation. Keep the shared wind field, spin, flutter and fade.
- [x] T025 Update `__tests__/lucky-meter-arrival-leaves.test.js`: mound distribution, crown/base width, overlap, one drift direction, lift-front order, no movement before the hold, settled pose, fade and the storyboard ceiling.
- [x] T026 Confirm reduced motion keeps the still pile for the authored hold, plays no breeze cue, then clears; no new reduced-motion code path.

## Phase 7: Browser and visual QA

- [x] T027 Update `tests/visual/lucky-meter-a17-render-quality.spec.ts` to assert `data-meter-renderer="three"` and no fallback after the arrival, and to record `data-meter-renderer-reason` when a fallback is legitimate.
- [x] T028 Update `tests/visual/lucky-meter-arrival-entry.spec.ts`: homepage press, the first frame after `data-entry-state="idle"` has the resting leaves and `data-arrival="true"`, the hold, the lift and Start at 6,300 ms ± 250 ms; direct visit.
- [x] T029 Update `tests/visual/lucky-meter-complete-entry.spec.ts` and `lucky-meter-daily-resonance.spec.ts` for the new bound and the unchanged reading flow.
- [x] T030 Confirm the no-WebGL spec (`lucky-meter-daily-resonance-resume.spec.ts` or its equivalent) still shows the complete CSS composition, the resting leaves, Start and a completed reading.
- [x] T031 Check reduced motion at 390 × 844 and desktop: still pile, no breeze, Start.
- [x] T032 Check the responsive composition at 390 × 844, 412 × 915, 768 × 1024 and 1440 × 900. No clipping, no blank stage, the mound centred.
- [x] T033 Captured the resting pile at 390 × 844, 768 × 1024 and 1440 × 900, and the first lift and cleared Start at 390 × 844 and 1440 × 900, on the WebGL-unavailable path. The live 3D page’s combined first frame could not be screenshotted on this software host: the screenshot call blocks for ~8–9 s while the 2.8 s hold expires. The 3D instrument was captured separately at all three viewports; the leaf canvas reported 38,003 painted pixels and `data-phase="resting"` at the first arrival. No baseline was changed.

## Phase 8: Verification and hand-off

- [x] T034 Run `pnpm exec tsc --noEmit`.
- [x] T035 Run the focused unit suites: stage, dimensional renderers, arrival leaves, arrival entry cover, cinematic lifecycle, entry transition.
- [x] T036 Run the selected Playwright specs from the impact map.
- [x] T037 Run `./freebuff-verify.sh --pre-submit`: pass (Spec Kit task gate, 435 Python QA-checker tests, staged/unstaged whitespace).
- [x] T038 Clean production build passed locally on Node 24.22.1 with the repository’s pinned pnpm: 434,974,754 bytes = 414.82 MiB for `.next + public`, strictly below 495 MiB. (An earlier 707 MiB reading included the `.next/dev` cache from a local dev-server run; the clean build is the gate.) Node 24.22.1 is a deviation from the repository’s Node 26.x requirement, so the local size is corroborating evidence only. CI’s `Validate OpenNext build artifacts` job runs Node 26 and passed the 495 MiB gate for head `4f633b7`.
- [ ] T039 Physical Galaxy A17 5G / SM-A176W, Samsung Internet: cold cache, Save-Data 2G, check `data-meter-renderer` and `data-meter-renderer-reason`, the first visible frame, frame time, p95 and thermals. **Outstanding**: no device in this environment.
- [x] T040 Update `memory-bank/activeContext.md`, `memory-bank/techContext.md`, `memory-bank/progress.md` and this feature’s status after verification.
- [x] T041 Open one regular, non-draft PR targeting `main` with the spec, plan, tasks, code, tests and Memory Bank changes. Do not merge or deploy. PR #2169 is open and unmerged.

## Verification record (2026-12-14)

- `corepack pnpm exec tsc --noEmit`: pass.
- Focused Vitest: 7 files / 130 tests pass (stage, dimensional renderers, arrival leaves, arrival canvas, arrival entry cover, cinematic lifecycle, entry transition). After the final leaf adjustment, the leaf and canvas suites pass 25/25.
- Playwright against the production build (`CI=1`):
  - A17-class 360 × 780 DPR 3: pass; `data-meter-renderer="three"`, no fallback, no reason.
  - Tablet 768 × 1024 and desktop 1440 × 900 first arrival: pass; 34 leaves, `resting`, complete stage.
  - Mobile 390 × 844 and 412 × 915 entry hold: pass; no lift while the entry layer is present; Start after the hold.
  - Homepage press, prepared entry and direct visit: pass on mobile-390.
  - 360 × 780 complete scene: pass on desktop.
  - Daily Resonance arrival/Start and CSS-to-canvas hand-off: 2/2 pass on mobile-390; remaining audio, winter palette, wheel and dock checks 4/4 pass.
  - Resume/fallback suite: 3/3 mobile fallback/reduced-motion/WebGL checks pass; 7/7 desktop stored-state/resume checks pass.
  - Responsive composition: 4/4 pass (1440 × 900, 820 × 1180, 844 × 390, 320 × 568).
  - Complete entry: 2 passed, 2 skipped on desktop (the tablet and constrained-device cases are project-gated).
- Visual captures (not committed): 390 × 844, 768 × 1024 and 1440 × 900 resting pile; 390 × 844 and 1440 × 900 first lift and cleared Start; 3D instrument at all three viewports. The combined 3D+leaf first frame could not be captured on this software host because the screenshot blocks for ~8–9 s while the 2.8 s hold expires. The DOM and canvas pixels confirm both layers are present at `data-arrival="true"`.
- `./freebuff-verify.sh --pre-submit`: pass (Spec Kit task gate, 435 Python QA-checker tests, staged/unstaged whitespace).
- Physical Galaxy A17 / SM-A176W, Samsung Internet, thermals, frame time and audible review: outstanding; no device in this environment.

## Post-review repairs (2026-12-14)

- Reviewed the seven inline findings from Amazon Q, HeyDeer and Pullfrog on PR #2169. Fixed the valid ones and recorded the dispositions.
- **Fixed:** a local-midnight rollover now clears the day-bound fallback lock, reason and entry coverage through a date-change effect that also runs when no reading was started. The mounted scene’s readiness is kept, because resetting it would arm a start bound that the complete scene cannot cancel. Component tests cover the unlock with and without a reading.
- **Fixed:** `LuckyMeterStage` keeps the complete CSS fallback visible when a forced fallback is released, until the replacement scene reports ready. It no longer exposes an empty `is-ready` host from the disposed scene’s stale `three` state. A stage test covers the hold.
- **Fixed:** the entry-hold Playwright check now fails when the first arrival is observed while the entry layer is present, requires the lift at 2,700 ms or later, and bounds Start at 6,300 ms ± 250 ms with the 100 ms sampling allowance stated. The first-arrival capture also counts painted leaf pixels, and the A17 check polls the renderer and reason together.
- **Fixed on CI feedback:** Visual QA shard 2/2 exposed a 60 s start-gate starvation in the audio check and a 30 ms Start lower-bound shortfall. The arrival now writes a `lucky-meter-arrival-start` performance mark before the long render task; the spec measures the authored beats from it, the audio check waits 90 s within its 180 s budget, and the trace interval clears on `pagehide`.
- **No change — audio tier:** `.agents/checks/lucky-meter-tier-contract.md` says sound is high-only, but Spec 273 (#2129) intentionally made every 3D tier answer the sound, and `lucky-meter-dimensional-renderers.test.js` pins that behaviour. The contract document predates that decision and needs a separate correction; changing the gate here would reverse a shipped feature.
- **No change — entry-exit lock timing:** locking at `revealing` is the documented trade-off that keeps the complete CSS fallback ready when the cover leaves. Moving the lock to `idle` would let a late scene race the removal and risk an incomplete frame.
- **Records corrected:** the local build evidence now states the Node 24.22.1 deviation and relies on CI’s Node 26 build check for the size gate.

## Dependencies and parallel work

- T006–T007 (shared bound) can run in parallel with T008–T013 (scene/stage signals) once the owner authorizes.
- T014–T018 depend on T006–T013.
- T019–T021 depend on the entry phase tests but can run in parallel with T022–T026.
- T027–T033 depend on T014–T026.
- T034–T041 depend on all implementation and browser work.
- No file is shared by two parallel workers without sequencing: `DailyResonance.tsx` is one owner; `arrival-leaves.js` is another.

## Implementation strategy

1. **Smallest vertical slice**: shared bound → scene surface signal and watchdog disarm → destination bounds → gate. This fixes the false fallback and the consumed introduction before the leaf polish.
2. **Leaf slice**: mound → gust → pure tests. The renderer, palette and timing stay.
3. **Verification**: unit first, then mobile Playwright, then tablet/desktop visual review, then the build gate.
4. **Stop**: if the A17 or the owner’s visual review shows a mismatch, adjust the smallest band/front value or the smallest bound. Do not add a second clock or renderer.
