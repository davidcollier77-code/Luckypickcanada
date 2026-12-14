# Implementation Plan: Lucky Meter instrument and arrival restoration

**Branch**: `freebuff/53fef8a6b80af1a57e01d1d3` | **Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/298-lucky-meter-instrument-arrival/spec.md`

**Status**: Implemented and verified locally on 2026-12-14. Physical Galaxy A17 verification remains outstanding. See [tasks.md](./tasks.md) for the evidence record.

## Summary

Keep the complete 3D instrument and make the renderer decision honest. The CSS fallback is the simplified wheel in the newer recording, not a deleted or partially built 3D scene. Two false-timeout paths can select it permanently: the destination’s five-second lock and the scene’s three-second first-frame watchdog. The arrival also starts when the entry phase becomes `revealing`, before the fade has actually painted, so a long task can consume the whole introduction behind an opaque layer.

The correction is small and stays inside the existing architecture:

1. The destination no longer decides the renderer while the entry covers the page. The entry’s existing outer bound owns the covered preparation. If the cover leaves and the stage is not ready, the complete CSS composition is used; otherwise the 3D scene is shown.
2. A direct visit gets one bounded wait for a renderer to start. The bound is cancelled when the scene reports that its surface exists. After that, the scene’s own first-frame watchdog is the only first-frame bound.
3. The scene watchdog is disarmed by the first produced frame, so a slow shader compile cannot look like “no frame”.
4. The arrival starts when the entry layer is removed (`idle`), not when its fade begins (`revealing`). The existing storyboard timing is unchanged.
5. The leaf resting composition is tightened into one settled mound, and the breeze becomes one gust crossing that mound in a primary direction. The leaf canvas, palette, artwork, count, timing source, reduced-motion path and audio cues stay.

No geometry, material, lighting, reflection, quality tier, renderer, preloader, clock or dependency changes.

## Technical Context

**Language/Version**: JavaScript / TypeScript, React 19.3.1, Next.js 16.5.1, Three.js (existing).

**Primary Dependencies**: Existing `createCreativeSurface`, `LuckyMeterStage`, `DailyResonance`, `entry-transition`, `storyboard`, `arrival-leaves`. No new dependency.

**Storage**: None.

**Testing**: Vitest and Testing Library for the pure models and lifecycle; Playwright Test for the A17-class profile, the 390/412 mobile projects and desktop; the existing Visual QA selection.

**Target Platform**: Mobile phones first, then tablets and desktop. Reviewed phone class 360 × 780 at DPR 3 (Galaxy A17 5G / SM-A176W) and the committed 390 × 844 and 412 × 915 projects.

**Constraints**: Preserve `AGENTS.md` rules, the Resource-Readiness Hub, the graphics runtime, the renderer, the entry layer, the artwork and the storyboard. Production build strictly below 495 MiB. No baseline change without owner approval.

**Scale/Scope**: Three production files in the instrument path, one pure leaf module, one entry-cap helper, focused tests and the Spec Kit/Memory Bank records.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md` is complementary to `AGENTS.md`. Applied gates:

- **Single source of truth / verify before acting**: the production build was inspected, the fallback art was reproduced and compared, the geometry was audited, and the timing sequence was measured before any recommendation. PASS.
- **Scope and preservation**: the change is limited to readiness decisions, the arrival gate and the leaf model. The 3D geometry, materials, lighting, reflections, quality, audio, reading and result flow are untouched. PASS.
- **Smallest safe restoration**: no revert of #2157, #2167 or #2168; no second renderer or preloader; no blanket timeout increase; the existing scene watchdog and storyboard are reused. PASS.
- **Evidence before claims**: the confirmed causes are separate from the hypotheses. Implementation is not claimed. Physical A17 verification remains outstanding. PASS.

## Investigation evidence

All timestamps are milliseconds from the production page’s probe start. The probes used the live site `https://luckypickcanada.ca/lucky-meter` and the current `main` implementation (post-#2168). Conditions are stated per run.

### Run A — permanent fallback reproduced (direct visit)

Conditions: 360 × 780 CSS px, DPR 3, 20× CPU throttle, warm cache, 1 MiB/s, 50 ms latency, Chromium with an Intel Iris Xe WebGL renderer.

| Event | Time (ms) |
| --- | --- |
| React mount / five-second timer scheduled | 2,165 |
| Canvas element added | 3,023 |
| WebGL2 context created (surface) | 3,613 |
| Scene construction task | 3,520–5,193 (1,673 ms) |
| Construction/first-render task | 5,719–7,160 (1,441 ms) |
| Scene first-frame watchdog armed | 5,181 |
| Five-second lock deadline | 7,165 |
| First-frame work | 7,161–7,557 (396 ms) and 8,208–15,879 (7,671 ms) |
| Renderer observed as `fallback` | 8,066 |
| Canvas host opacity | 0 for the whole run |
| Canvas removed | ~15,917 |
| `data-arrival-ready-ms` | 13,708 |
| `onReady` as `three` | Never |

The five-second lock fired before any visible frame. The first frame never reached the visitor. The page then declared itself ready with the CSS fallback. This is the exact simplified instrument in the newer recording.

The scene’s three-second watchdog was armed at 5,181 (deadline 8,181). The parent lock had already decided at ~7,165, and the watchdog also ends in `fallback`. This run cannot separate the two after the parent lock, but it proves the parent race.

### Run B — the five-second window includes the chunk fetch (direct visit)

Conditions: 360 × 780, DPR 3, 16× CPU throttle, cold cache, 120 KB/s, 250 ms latency.

| Event | Time (ms) |
| --- | --- |
| React mount / five-second timer scheduled | 34,008 |
| Canvas element added | ~34,400 |
| Five-second lock observed | ~39,100 |
| WebGL2 context created | 61,233 |
| Scene watchdog armed | 62,534 |
| Any frame | None |

The lock fired 22 seconds before the renderer surface existed. The scene was still awaiting its chunk. This is not a “stalled renderer”; it is a slow network and a timer that starts too early.

### Run C — the arrival ran behind the entry (homepage press)

Conditions: 390 × 844, DPR 2, 6× CPU throttle, 500 KB/s, 250 ms latency, Chromium with hardware WebGL.

| Event | Time (ms) |
| --- | --- |
| Entry layer fully opaque | ~5,733 |
| Destination mount / five-second timer scheduled | ~5,540 / 5,639 |
| Canvas element added | 6,484 |
| Renderer `three` | 7,293 |
| Canvas fully opaque | 8,036 |
| `data-arrival-ready` / `data-arrival` true | 8,658 |
| Main-thread block | 8,652–18,783 (10,131 ms) |
| Entry fade first sampled | 19,639 (opacity 0.53) |
| Entry removed | ~20,123 |
| Leaves gone / Start ready | ~25,250 |

The instrument was `three` in this run, so the arrival defect is independent of the fallback. The leaf clock started at 8,658 while the entry layer was still opaque. The 10-second block consumed the hold and the breeze. The first visible frames after the fade were the aftermath.

### Run D — WebGL unavailable remains safe

Conditions: 390 × 844, DPR 2, no throttling, `getContext('webgl')` and `getContext('webgl2')` forced to `null`.

- Renderer `fallback` at ~1.0 s.
- The complete CSS composition and the resting leaves were present.
- Start became ready at ~10.0 s.
- No console messages or errors.

### Run E — the complete 3D composition is intact

Conditions: 390 × 844, DPR 2, hardware WebGL, direct visit.

- Renderer `three`.
- Canvas 718 × 944 backing store, 359 × 472 CSS px, ratio 2.
- `data-arrival-ready-ms` 1,307.
- The capture shows the ornate gold housing, the curved red “LUCKY METER” banner, the twelve individually rendered glass chambers, the central gold maple-leaf medallion, the fixed pointer/arm/spout, the crystal receiving bowl, the Lucky Number plaque and the lower gold colour panel.

### What the PRs changed

- **#2157 (Spec 289)** deferred scene creation by two `requestAnimationFrame` callbacks and a zero-delay timer, cached the Aurora wisps as sprites, split the celebration/finale chunks and preloaded the finale. It did not touch `meter-scene.js` and removed no geometry. It moved the scene start later, reducing the headroom under the already-existing five-second lock.
- **#2167 (Spec 296)** added the full-screen entry transition, the hub’s critical preparation, the route reveal report and the root-layout mount. It did not change the five-second lock or the scene. Its new interaction is that the lock’s five seconds now run while the destination is covered by an opaque layer.
- **#2168 (Spec 297)** gated the leaf clock, bloom and Start fallback on the entry phase. It starts them at `revealing`, which is published after two animation frames but before the CSS fade is guaranteed to paint. It did not change the instrument. The measured Run C shows the remaining gap.
- The five-second lock itself dates from **#2145 (Spec 284)**. The scene watchdog predates the recorded history and is documented in `__tests__/lucky-meter-dimensional-renderers.test.js`.

### Geometry audit

`app/lib/lucky-meter/meter-scene.js` still constructs the arched banner (from line 2836), the twelve seasonal chambers (from line 1936), the colour bar (from line 3245), the medallion, the spout, the vessel and the plaque. Neither #2157, #2167 nor #2168 changed this file. The simplified recording matches the CSS fallback in `components/LuckyMeterStage.jsx` and `app/globals.css`, not a partial 3D scene.

### Confirmed causes

1. **The five-second destination lock can permanently select the CSS fallback before the first visible frame.** Runs A and B reproduce it on the production build. The lock starts at mount and includes the entry cover, the chunk fetch, construction, the first render and the 300 ms canvas fade.
2. **The three-second scene watchdog is armed before the first frame and is not disarmed by it.** It remains armed until two animation frames after the first `onFrame`. A first frame that spends more than three seconds in shader compilation or upload can let the watchdog stop the surface. This is code-confirmed; it is not separately reproduced on a physical device.
3. **The arrival starts before the entry fade has painted.** Run C measures the arrival at 8.658 s and the first visible fade at 19.639 s after a 10.1 s block. #2168’s phase is an intent signal, not a painted-frame signal.
4. **The leaf resting composition reads as scattered confetti.** The no-WebGL capture at 390 × 844 shows 34 small leaves spread across six wide bands from x ≈ 0.03 to 0.97 and y ≈ 0.70 to 0.93. They do not form a mound around the instrument. The owner’s critique is confirmed visually, independently of the timing defects.

### Hypotheses / not confirmed

- Which trigger produced the owner’s specific newer recording: the destination lock, the scene watchdog, a context/creation failure, or a combination. The new reason diagnostic is required to tell them apart in the field.
- The Galaxy A17’s actual first-frame shader-compile time, GPU frame time, thermal state and Samsung Internet context behaviour. No physical device is available here.
- The exact cause of the 10.1 s main-thread block in Run C. It coincides with the arrival start and the entry fade, but it is not attributed to one handler. The corrected gate makes the arrival wait until after the block, so the attribution is not required for the fix.
- Whether the owner’s device had WebGL unavailable. This is unlikely because the older recording shows the 3D instrument, but it is not verified.

### WebGL, context, shaders, dimensions and quality

- WebGL2 context creation succeeded in every measured capable run. The renderer was `ANGLE (Intel, Intel(R) Iris(R) Xe Graphics …, D3D11)`.
- No shader compile or link errors were logged. The scene’s `onError` warning did not appear.
- No context loss was observed.
- Canvas sizing was correct: 718 × 944 backing store for 359 × 472 CSS px at DPR 2, and a 300 × 150 default before the first resize.
- The resolved tier was high on the A17-class surface (the existing A17 spec already asserts ≥ 2.4× density). The fallback was not caused by a quality-tier downgrade.
- The measured failure is a readiness decision, not a rendering capability failure.

## Design

### 1. Instrument readiness — two honest bounds

Replace the single five-second permanent lock with two different facts:

| Situation | Bound | Reason on expiry |
| --- | --- | --- |
| Entry phase `preparing` | None from the destination. The entry transition’s existing 12 s / 20 s outer bound owns the covered preparation. | — |
| Entry phase leaves `preparing` and the stage is not ready | No new timer. The page is about to be visible, so the complete CSS fallback is used immediately. | `entry-exit` |
| Direct visit, no surface yet | One start bound from mount: the same 12 s / 20 s outer bound the entry uses. Cancelled when the scene reports its surface. | `start-bound` |
| Direct visit, surface exists | No parent timer. The scene’s first-frame watchdog owns the wait. | `frame-watchdog` |
| WebGL unavailable, surface failure, context loss, frame error | Immediate. | `webgl-unavailable`, `surface-unavailable`, `context-lost`, `frame-error` |

This is not a blanket timeout increase. The covered preparation no longer counts against a renderer decision, and the normal path after the surface has no parent timeout at all. The five-second number disappears from the destination.

### 2. Scene progress signals

`app/lib/lucky-meter/meter-scene.js`:

- After `createCreativeSurface` returns a usable Three surface, call a new optional `onSurfaceReady()` once. This is progress, not readiness: the scene still has to construct and paint.
- In `noteProducedFrame()`, clear the ready watchdog on the **first** produced frame. The two-rAF presentation confirmation remains. The watchdog then means exactly what its test says: no frame was produced.
- Pass a non-sensitive reason to `onUnavailable(reason)`:
  - `webgl-unavailable` — no WebGL constructor or no surface.
  - `surface-unavailable` — the creative surface returned null or not Three.
  - `frame-watchdog` — no frame inside the watchdog.
  - `frame-error` — a frame exception stopped the loop.
  - `context-lost` — the context was lost.
- Keep the existing context-restore, teardown, adaptive loop, quality and diagnostics unchanged.

`components/LuckyMeterStage.jsx`:

- Accept `onSurfaceReady` and pass it to `createLuckyMeterScene`.
- Store the failure reason from `onUnavailable(reason)`.
- Accept `fallbackReason` for a parent-locked fallback.
- Expose `data-meter-renderer-reason` on the ring: the parent reason when `forceFallback`, otherwise the scene’s failure reason, otherwise absent while `pending` or `three`.
- Keep `onReady` semantics exactly: the 3D canvas is opaque, the CSS fallback is final, or the parent has locked the fallback.
- Keep the existing fallback-retire opacity polling, context-loss recovery and cleanup.

### 3. Destination gate — `components/DailyResonance.tsx`

- Track `stageSurfaceReady` from the new stage callback.
- Track `entryWasActiveRef`: true when the route mounted during an entry or the phase became non-idle.
- Replace the five-second lock effect with:
  - If compact, result or `stageReady`: no work.
  - If the entry is `preparing`: no timer; mark the entry as active.
  - If the entry is `revealing` or `idle` and the entry was active and the stage is not ready: lock the CSS fallback and set `stageReady`. Reason `entry-exit`.
  - Otherwise (direct visit) and not `stageSurfaceReady`: set one start-bound timer using the shared 12 s / 20 s outer bound. Reason `start-bound`.
  - When `stageSurfaceReady` becomes true, cancel the start-bound timer.
- Keep `forceFallback` and the existing `onReady` path.
- Pass `fallbackReason` to the stage.

The shared outer bound should have one source. Export the existing cap helper from the entry module (or a small shared module) and use it in both the transition and the destination. This is a helper move, not a change to the entry’s appearance, fade, wording or readiness classification.

### 4. Arrival gate — `components/DailyResonance.tsx`

- Keep the entry subscription and the post-subscribe re-read.
- Replace `entryCovering = !isCompact && entryPhase === 'preparing'` with an **entry-removed** gate: `entryVeiled = !isCompact && entryPhase !== 'idle'`.
- `arrivalVisible = isCompact || (arrivalReady && !entryVeiled)` remains the only switch for the leaves’ `active`, the stage’s `arrival` and the `ARRIVAL_TOTAL_MS` fallback.
- Keep `setArrivalReady`, `reportLuckyMeterEntryRoute`, `data-arrival-pending`, `data-arrival-ready`, the CSS reveal rule and the entry layer untouched.
- The cost is one 340 ms fade of a static complete instrument and a still pile before the leaf clock starts. The benefit is that the introduction cannot be consumed while the cover is opaque.

### 5. Leaf composition and gust — `app/lib/lucky-meter/arrival-leaves.js`

Keep the pure model, the leaf artwork, the palette, the 34-leaf count, the canvas renderer, the adaptive loop, the reduced-motion path, the audio cues and `STORYBOARD_TIMING`.

**Resting mound.** Replace the six wide bands with a compact mound centred on the instrument base:

```text
PILE_LAYERS (back to front, as built)
  x 0.45–0.55, y 0.675–0.705, size 24–32, depth 0.50–0.66, weight 6
  x 0.42–0.58, y 0.705–0.740, size 30–40, depth 0.62–0.80, weight 9
  x 0.39–0.61, y 0.740–0.785, size 36–48, depth 0.76–0.92, weight 9
  x 0.34–0.66, y 0.785–0.845, size 42–56, depth 0.88–1.00, weight 8, uniform x
FLANK_BANDS (one leaf each, overlapping the base)
  x 0.33–0.39, y 0.76–0.82, size 30–40, depth 0.55–0.90
  x 0.61–0.67, y 0.76–0.82, size 30–40, depth 0.55–0.90
```

- Bias the crown, back and middle bands toward the centre (a triangular sample). The base fills its full width uniformly, which joins the side leaves into one mound instead of leaving edge confetti.
- Keep the mobile scale (0.68× size). Raise the mobile y floor from 0.72 to 0.70 and cap it at 0.90 so the back layer is not flattened into the next band and the pile stays clear of the Start slot.
- On tablet/desktop, apply a viewport-aware size lift of 1.0–1.35× so the same 34 leaves still overlap across the wider scene.
- Keep the depth sort, colours, tilt, sway and breath.

**One gust.** Replace the alternating `driftSign` with one primary direction and a visible crossing front:

- Compute `front = (x - 0.24) / (0.52)` in 0–1.
- `liftDelay = front × liftSpreadMs × 0.72 + jitter × liftSpreadMs × 0.28`, with a small y contribution. The left edge lifts first; the gust crosses to the right.
- Use a positive primary `driftBias` (0.85–1.15) for every leaf. A small variation gives depth; it does not split the pile outward.
- Keep the shared `sampleWindField` for the gust/cross modulation, the per-leaf spin/flutter and the existing fade window (`holdFraction` 0.52).
- Keep `getArrivalDurationMs` and the storyboard ceiling. No leaf moves before `restMs`.

**Tests.** Update `__tests__/lucky-meter-arrival-leaves.test.js`:

- Keep the settled-pose, no-assembly, hold, soft-start, late-leaf, fade and duration tests.
- Replace the left/right split test with a one-direction test and a lift-front test.
- Add mound metrics: at least 80 % within x 0.20–0.80, at least 60 % within x 0.30–0.70, a narrower crown than base, and at least 60 % bounding-box overlap using a seeded random source.
- Keep determinism with a fixed random source.

### 6. Fallback reason diagnostic

- `data-meter-renderer-reason` on the ring, values listed above.
- No percentage, personal data or internal path. It is a short diagnostic for tests and the owner’s device.
- Do not change `data-meter-renderer` itself.

## Project structure

```text
components/DailyResonance.tsx                         # bounds, entry gate, reason prop
components/LuckyMeterStage.jsx                        # surface signal, reason, watchdog reason
app/lib/lucky-meter/meter-scene.js                    # surface callback, watchdog disarm, reasons
app/lib/lucky-meter/arrival-leaves.js                 # mound and coherent gust
app/lib/lucky-meter/entry-transition.js               # shared outer-bound helper only
components/LuckyMeterEntryTransition.jsx              # import the shared helper; no visual change
__tests__/lucky-meter-stage.test.jsx                  # readiness and reason tests
__tests__/lucky-meter-dimensional-renderers.test.js   # watchdog disarm test
__tests__/lucky-meter-arrival-entry-cover.test.jsx    # idle gate tests
__tests__/lucky-meter-arrival-leaves.test.js          # mound and gust tests
tests/visual/lucky-meter-arrival-entry.spec.ts        # first visible frame, entry press, direct
tests/visual/lucky-meter-a17-render-quality.spec.ts   # A17 profile still three
tests/visual/lucky-meter-daily-resonance-resume.spec.ts # no-WebGL fallback (existing)
specs/298-lucky-meter-instrument-arrival/              # this plan, spec, tasks
memory-bank/*                                          # implementation-phase update only
```

No change to `app/lib/resource-readiness.js`, `app/lib/graphics/**`, `app/lib/graphics-capabilities.js`, `app/globals.css`, the meter geometry, materials or shaders.

## Implementation steps

1. **Shared outer bound.** Export the existing 12 s / 20 s cap from the entry module and use it in the transition and the destination. No visual change.
2. **Scene signals.** Add `onSurfaceReady` after the usable `createCreativeSurface`. Disarm the watchdog in `noteProducedFrame`. Add the reason argument to `onUnavailable`.
3. **Stage.** Pass `onSurfaceReady`, store the reason, accept `fallbackReason`, expose `data-meter-renderer-reason`.
4. **Destination bounds.** Replace the five-second lock with the entry-aware rule and the direct start bound. Cancel the bound on `onSurfaceReady`. Lock at the cover exit when the stage is not ready.
5. **Arrival gate.** Change `entryCovering` to the entry-removed gate. Keep every other arrival consumer and the CSS reveal rule.
6. **Leaves.** Apply the mound bands, triangular centre bias and the one-direction gust front. Keep the timing and renderer.
7. **Tests.** Update the focused unit suites first, then the Playwright specs.
8. **Memory Bank and PR.** Update `memory-bank/activeContext.md`, `techContext.md` and `progress.md` only after verification. Follow `PR_SUBMISSION.md` for the implementation PR.

## Testing and verification strategy

### Mobile first

1. **A17-class profile** — 360 × 780, DPR 3, 4 GB, eight cores, coarse pointer. Assert `data-meter-renderer="three"` and no fallback after the arrival. Record `data-meter-renderer-reason` on any fallback.
2. **390 × 844 and 412 × 915** — the committed mobile projects. Homepage entry and direct visit. Assert the first frame after `data-entry-state="idle"` has the resting leaves, `data-arrival="true"`, and the complete stage. Assert `resting → lifting → gone` and Start at 6,300 ms ± 250 ms.
3. **Slow profile** — 6× CPU throttle, 500 KB/s, entry press. The fallback lock must not fire while `data-entry-state="preparing"`. If the entry reaches its bound, the CSS fallback must be final only once the cover leaves.
4. **Reduced motion** — the still pile holds for 2,800 ms, no breeze cue, then clears; Start appears.
5. **No WebGL** — force `getContext('webgl*')` to null. The CSS composition, leaves and Start work; no console errors; the reading completes.

### Tablet and desktop

6. **Tablet** — 768 × 1024 DPR 2 (and 820 × 1180 where useful). The mound is centred on the instrument, the complete instrument is visible, and the stage is not clipped.
7. **Desktop** — 1440 × 900 DPR 1. The complete instrument, the mound and the breeze. The three committed homepage baselines are unchanged.

### Automated checks

- `pnpm exec tsc --noEmit`.
- Focused Vitest: stage readiness/reason, scene watchdog, arrival gate, leaf model, entry cap.
- The existing Lucky Meter suites: `lucky-meter-stage`, `lucky-meter-dimensional-renderers`, `lucky-meter-cinematic-lifecycle`, `lucky-meter-arrival-entry-cover`, `lucky-meter-arrival-leaves`, `lucky-meter-entry-transition`.
- Playwright: `lucky-meter-arrival-entry.spec.ts`, `lucky-meter-complete-entry.spec.ts`, `lucky-meter-a17-render-quality.spec.ts`, `lucky-meter-daily-resonance.spec.ts`, `lucky-meter-daily-resonance-resume.spec.ts`, `lucky-meter-responsive-composition.spec.ts`. The impact map already routes these for the changed files.
- `./freebuff-verify.sh --pre-submit` before the PR.
- Production build and the 495 MiB gate: **PASS locally** on Node 24.22.1 with the repository’s pinned pnpm. Clean `.next + public` = 434,974,754 bytes = 414.82 MiB, strictly below 495 MiB. Node 24.22.1 is a local-runtime deviation from `engines.node: 26.x`, so this size is corroborating evidence only; CI’s `Validate OpenNext build artifacts` job runs Node 26 and is authoritative for the OpenNext artifact.

### Post-review repair (PR #2169)

- **Midnight rollover:** a date-change effect clears `stageFallbackLocked`, `stageFallbackReason` and `entryWasActiveRef` even when no reading was started. Keep `stageReady` and `stageSurfaceReady`, which describe the still-mounted scene; resetting them would arm a bound the complete scene cannot cancel. Component tests cover the unlock with and without a reading.
- **Fallback release:** `LuckyMeterStage` holds the complete CSS composition when a forced fallback is released, until the replacement scene reports ready. The old `three`/retired state describes the disposed canvas and must not expose an empty, `is-ready` host. A stage test covers the hold.
- **Arrival assertions:** the entry-cover Playwright check now fails if the first arrival is observed while the entry layer is present, requires the lift at 2,700 ms or later, and bounds Start at 6,300 ms ± 250 ms, with the 100 ms sampling allowance stated in the test.
- **CI timing observation:** the arrival writes `performance.mark('lucky-meter-arrival-start')` before the long first-render task, and the Playwright check measures the authored beats from that mark. The audio check waits up to 90 s for a starved start gate inside its 180 s budget, and the trace interval clears on `pagehide`.
- **First-arrival evidence:** the tablet/desktop capture counts painted pixels on the leaf canvas, so a blank canvas with `resting` and `34` cannot pass.
- **A17 diagnostics:** the renderer and `data-meter-renderer-reason` are polled together, so a failed hand-off reports its fallback path.
- **Not changed:** the audio-tier note. `lucky-meter-tier-contract.md` says sound is high-only, but Spec 273 (#2129) intentionally made every 3D tier answer the sound and the dimensional-renderer test pins it; the contract needs a separate correction. The `entry-exit` lock at `revealing` remains the documented trade-off that keeps the complete fallback ready when the cover leaves.

### Visual review

- Captured the resting pile at 390 × 844, 768 × 1024 and 1440 × 900, and the first lift and cleared Start at 390 × 844 and 1440 × 900, on the WebGL-unavailable path. The 3D instrument was captured separately at all three viewports.
- The live 3D page’s combined first frame could not be screenshotted on this software host: the screenshot call blocks for ~8–9 s while the 2.8 s hold expires. The DOM and canvas pixels confirm the complete stage and the resting 34-leaf layer at `data-arrival="true"`.
- Do not commit transient captures. No baseline was changed.

## Regression risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Waiting for `idle` adds one 340 ms fade before the leaf clock. | This is intended: the first visible frame is the resting pile. Update the Spec 297 gate tests to the new phase. The storyboard durations are unchanged. |
| A direct visit with a cold chunk can wait up to 12 s / 20 s before the start bound. | This is the same outer bound the entry already uses. The surface signal cancels it; the common path is unaffected. The CSS fallback is revealed only after a genuine start failure. |
| Removing the parent five-second lock changes jsdom tests that advance 5,000 ms to force the fallback. | Update those tests to the new bound or to `forceFallback`. Keep the `forceFallback` behaviour test. |
| Disarming the watchdog on the first frame could hide a surface that never presents. | The two-rAF presentation confirmation still gates `onReady`; `onError` still handles a frame exception. The zero-frame watchdog test remains. |
| The leaf model change breaks existing pure tests. | Update only the leaf composition/motion tests. Keep the settled-pose, hold, fade and duration assertions. The renderer and palette are unchanged. |
| The mound looks wrong on a tablet or desktop because it uses viewport fractions. | Review at 768 × 1024 and 1440 × 900. The mound is centred and bounded; adjust only the band ranges if needed, not the renderer. |
| A new reason attribute leaks internals. | Use a short enum only. No paths, URLs, user data or device identity. |
| Visual baselines change. | Do not update baselines. The three committed baselines are homepage-only and should remain identical. |

## Rollout

- One regular, non-draft PR, open and unmerged, targeting `main`.
- Spec Kit artifacts, focused tests, Playwright specs, Memory Bank updates and the full diff in the same PR.
- No production deployment in this task.
- The owner reviews the visual result on the physical A17 before merge. The PR must not claim physical-device verification.

## Outstanding verification

- Physical Galaxy A17 5G / SM-A176W, Samsung Internet, cold cache, Save-Data 2G: fallback reason, first visible frame, frame time, p95, long frames, thermal state.
- Owner visual review of the tablet and desktop captures; the local captures are not committed.
- CI’s full visual suite and OpenNext/Wrangler validation. The local production build is 414.82 MiB and the selected Playwright checks pass.
- The reason diagnostic is implemented and unit-tested; the physical-device capture is still needed to identify the owner’s newer recording trigger.
