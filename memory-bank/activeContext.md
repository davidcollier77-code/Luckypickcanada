# Active Context — Lucky Meter instrument and arrival restoration (Spec 298)

**Updated:** 2026-12-14

**Branch:** `freebuff/53fef8a6b80af1a57e01d1d3`

**Spec Kit feature:** `specs/298-lucky-meter-instrument-arrival/`

## Current task

Restore the complete 3D Lucky Meter and the calm maple-leaf arrival on phones,
tablets and desktop. The five-second destination lock and the scene’s
first-frame watchdog could force the CSS fallback before the 3D scene presented;
the arrival also started while the entry layer still covered it. The leaf pile
was too scattered.

## Implemented

- `getLuckyMeterEntryCapMs(plan)` is the one 12 s / 20 s outer bound. The entry
transition imports it, and `DailyResonance` uses it for the direct-visit start
bound.
- `DailyResonance` no longer locks a fallback during `preparing`. An active
  entry that leaves `preparing` without a ready stage locks the complete CSS
  fallback as `entry-exit`; a direct visit’s start bound is cancelled by
  `onSurfaceReady` and locks as `start-bound` only if no surface appears.
- `createLuckyMeterScene` reports `onSurfaceReady` after a usable Three surface,
  disarms the startup watchdog in `noteProducedFrame`, and passes one reason to
  `onUnavailable`. The two-rAF presentation confirmation, frame-error handling
  and context-loss recovery remain.
- `LuckyMeterStage` exposes `data-meter-renderer-reason` only on a final
  fallback, with the seven documented values. A successful `three` render has
  no reason.
- The arrival starts only at entry phase `idle`. The 34 leaves form a compact
  mound with a uniformly filled base and low flanks; the gust has one primary
  direction and an x-based lift front. The leaf canvas, palette, artwork,
  reduced-motion path, audio and `STORYBOARD_TIMING` are unchanged.

## Verified

- `tsc --noEmit` passes. Focused Vitest: 7 files / 130 tests pass; the final
  leaf and canvas suites pass 25/25.
- Production-build Playwright: A17-class 360 × 780 DPR 3 pass; tablet
  768 × 1024 and desktop 1440 × 900 first arrival pass; mobile 390 and 412
  entry-hold pass; homepage press, prepared entry and direct visit pass;
  360 × 780 complete scene pass; Daily Resonance 2/2 + 4/4 pass; resume
  fallback/reduced-motion 3/3 and stored-state 7/7 pass; responsive
  composition 4/4 pass; complete entry 2 pass / 2 project-gated skips.
- Clean production build: 434,974,754 bytes = 414.82 MiB for `.next + public`,
  strictly below 495 MiB.
- Visual captures at 390 × 844, 768 × 1024 and 1440 × 900 show the complete 3D
  instrument and the resting 34-leaf layer. The combined live 3D+leaf first
  frame could not be screenshotted on this software host because the screenshot
  blocks for ~8–9 s while the 2.8 s hold expires; the DOM and canvas pixels
  confirm both layers at `data-arrival="true"`.

## Post-review repair (PR #2169)

- Reviewed the seven inline findings from Amazon Q, HeyDeer and Pullfrog on
  PR #2169 and repaired the valid ones.
- A local-midnight date change clears `stageFallbackLocked`,
  `stageFallbackReason` and `entryWasActiveRef` even when no reading was
  started. It keeps `stageReady` and `stageSurfaceReady`, which describe the
  still-mounted scene; resetting them would arm a start bound the complete scene
  cannot cancel. Component tests cover the unlock with and without a reading.
- Releasing a forced fallback now keeps the complete CSS composition visible
  until the replacement scene reports ready. The stage no longer trusts the
  disposed scene’s stale `three` state and exposes an empty `is-ready` host.
  A stage test covers the hold.
- The arrival-entry Playwright check now enforces the authored beats (lift at
  2,700 ms or later, Start at 6,300 ms ± 250 ms), fails if the first arrival is
  sampled while the entry layer is present, and counts painted pixels on the
  leaf canvas. The A17 check polls the renderer and its reason together.
- CI Visual QA shard 2/2 exposed two retry-only flakes: a 60 s start-gate
  starvation in the audio check and a 30 ms Start lower-bound shortfall. The
  arrival now writes `performance.mark('lucky-meter-arrival-start')` before the
  long render task; the spec measures from that mark, the audio check waits 90 s
  within its 180 s budget, and the trace interval clears on `pagehide`.
- The audio gate was not changed. Spec 273 (#2129) intentionally made every 3D
  tier answer the sound, and `lucky-meter-dimensional-renderers.test.js` pins
  it; the `lucky-meter-tier-contract.md` high-only note is stale and needs a
  separate correction.
- The `entry-exit` lock at `revealing` was not moved. It is the documented
  trade-off that keeps the complete CSS fallback ready when the cover leaves.
- Local build evidence is Node 24.22.1; CI’s Node 26
  `Validate OpenNext build artifacts` check is the size authority.
- Local repair check: `tsc --noEmit` passes, the seven focused suites pass
  133/133, and the fresh production build plus the two previously failing
  arrival checks pass on the first attempt (desktop 32.9 s, mobile-390 29.5 s).

## Limitations

- No physical Galaxy A17 5G / SM-A176W, Samsung Internet, thermal, frame-time or
  audible review. Browser emulation is not physical-device proof.
- CI remains authoritative for the full visual suite and OpenNext/Wrangler.
- `./freebuff-verify.sh --pre-submit` passes (Spec Kit task gate, 435 Python QA-checker tests, staged/unstaged whitespace).

## Previous task — Arrival after the entry layer (Spec 297)

**Updated:** 2026-12-14

**Base:** main at 6beebf4. Task branch `fix/lucky-meter-arrival-under-entry`.

**Spec Kit feature:** `specs/297-lucky-meter-arrival-under-entry/`

## Current task

Make the Lucky Meter arrival presentation wait until the entry transition starts
to leave. The destination reported its reveal from the stage and the leaves
alone, so on a slow phone the whole introduction ran behind #2167's opaque
layer. The visitor's first visible frame was the settled pile, an empty breeze
and the Start gate.

**Measured baseline** (production build, 390 × 844, DPR 2, Save-Data 2G,
120 KB/s, 250 ms): reveal 9.8 s, breeze 10.6 s, leaves gone 13.1 s, Start
13.8 s, layer exit 17.0 s (`exit=timeout`, 6 of 8 settled).

## Implemented

- `components/DailyResonance.tsx` subscribes to `subscribeLuckyMeterEntry` and
  seeds the phase from `getLuckyMeterEntryState`. `entryCovering` is
  `!isCompact && phase === 'preparing'`; `arrivalVisible` is
  `isCompact || (arrivalReady && !entryCovering)`.
- `arrivalVisible` drives the leaves' `active`, the stage's `arrival` and the
  `ARRIVAL_TOTAL_MS` Start fallback. The introduction starts from its first
  frame when the layer begins its 340 ms fade.
- Untouched: the layer, its appearance and fade, `entry-readiness.js`,
  `entry-transition.js`, `reportLuckyMeterEntryRoute`, `setArrivalReady`,
  `data-arrival-pending`, the CSS reveal rule and every authored beat.
- Focused test `__tests__/lucky-meter-arrival-entry-cover.test.jsx` (4 tests):
  hold while `preparing`, start at `revealing`, direct visit at `idle`, and no
  revive when the entry ends.

## Previous task — Prepared Lucky Meter entry (Spec 296)

Make the Lucky Meter entry seamless and premium. Preparation starts on the
homepage Lucky Meter press, continues through the client navigation, and one
full-screen transition covers the entry until the complete experience is
prepared. The existing Resource-Readiness Hub stays the only preparation
system; the meter, its artwork, timing, lighting, particles, audio and
selection behaviour stay unchanged.

**Owner extension:** the entry must prepare the whole reading, not only the
arrival. Start, the reveal, the celebration and the finale must not trigger
avoidable first-use loading, decoding, compilation or initialization. The
complete-experience work is recorded below and in `spec.md`.

## Implemented

- `components/LuckyMeterEntryTransition.jsx` + CSS module: one fixed, opaque
  indigo/star-field layer with a restrained gold ring and one maple leaf from
  `mapleClipPath()`, mounted once in `app/layout.js`. Wording is exactly
  “Preparing your Lucky Meter…”. Progress is the settled share of the hub's
  Lucky Meter resources; with no snapshot it is indeterminate. No percentage,
  no minimum duration. The exit waits for two animation frames after the reveal,
  then fades over 340 ms, with a 1.5 s wall-clock bound.
- The ring is `aria-hidden`; a polite `role="status"` carries the wording. The
  layer has no focusable element. On the page being left it is
  `pointer-events: none`, because a layer inserted under the cursor at
  pointerdown would swallow the pointerup and cancel the link. On
  `/lucky-meter` it captures input.
- `app/lib/lucky-meter/entry-transition.js` owns presentation state only:
  `beginLuckyMeterEntry` starts `prepareExperience('lucky-meter', { priority:
  'critical', trigger: 'entry:<trigger>' })` inside the press;
  `reportLuckyMeterEntryRoute({ revealed: true })` records the destination's
  reveal; `endLuckyMeterEntry` clears everything.
- `app/lib/lucky-meter/entry-readiness.js` is pure. `ready` requires the hub
  run to have ended (`ready` or `failed`) with no pending resource, plus the
  route's reveal. `ready`, `skipped` and `failed` are settled.
- `app/lib/resource-readiness.js` gains `subscribeToExperienceReadiness(id,
  listener)`, fired on snapshot publication and on each resource state change.
  It notifies only; it never prepares.
- `app/lib/graphics/engine-chunks.js` gains `cosmic` and `skyWriting` loaders;
  the `lucky-meter` descriptor lists `['three', 'cosmic', 'skyWriting']`, so
  the hub derives the two chunk resources. Both are `background: false`.
- `app/lib/lucky-meter/audio.js` gains `getLuckyMeterEntrySoundKeys` and
  `prepareLuckyMeterEntryAudio`: the full fourteen cues on a capable
  connection, the opening six plus `finaleBoom` on a constrained tier,
  Save-Data, `prefetch: 'none'` or `audioPreload: 'intent'`. Cue sources,
  volumes, rates, layers, fades, sequence and the Start activation are
  unchanged.
- The derived `lucky-meter-audio` resource declares its real widest-scope
  weight (3,589,613 B). The manifest version moves 4 → 5.
- `HomePage.beginLuckMeterArrival` starts the entry inside the existing
  `flushSync`. `ResourceReadiness` starts the same entry for homepage links to
  `/lucky-meter` from a delegated press and click. `DailyResonance` reports the
  reveal once, for the full route only.
- The transition's outer bound is 12 s, or 20 s under Save-Data. The route's
  existing 5 s stage and 1.2 s leaf bounds remain authoritative.

## Measured baseline (unchanged build)

Recorded before any production edit, on a production build in software-rendered
Chromium: press→reveal 954–1,305 ms at 390 × 844; `data-arrival-ready-ms`
760–1,557 ms at 390 × 844, 360 × 780 DPR 3 and 1440 × 900; press→Start
7,786–11,460 ms. A 7,121–8,177 ms long task starts about 10 ms after the reveal,
which is why the exit waits for a painted frame. Audio reported `skipped` in
that environment because `allowSpeculativeAudio()` is false under the recorded
plan; that is an environment fact, not a failure. Build was 410.802 MiB.

## Verified

- `pnpm exec tsc --noEmit` passes.
- New focused tests pass: entry-readiness 5/5, entry-transition 6/6,
  entry-audio 4/4, plus the manifest suite 10/10.
- Full Vitest: 1,890 passed, 4 failed. All four failures reproduce on HEAD with
  the production changes stashed (jsdom graphics profile reports `constrained`
  and DPR 1.5 in this container, the frame-gate test expects 2 calls, and the
  audio readiness test expects a prepared audio record). They are
  environment-dependent and not caused by this change.
- Focused Playwright on the production build: the press entry shows the
  transition with the exact wording, covers the viewport, reaches the Start
  gate, and the direct visit shows none. Both tests pass on desktop.
- A diagnostic probe recorded the full sequence: overlay first seen while still
  on `/`, hub states 0/7 → 2/7 → 5/7 → 6/7 → 7/7, `data-entry-ready-ms` 2,035,
  `revealing` after the post-reveal long task, and the element removed after
  the fade. No console errors.

## Complete-experience extension

- The hub's audio adapter now lets a **critical** run prepare its scoped set even
  when `allowSpeculativeAudio()` is false. Background and hover runs keep the
  deferral. The audio module's own scope still applies the device budget.
- The constrained entry scope is the opening six cues plus **both** finale
  layers (`finaleBoom` and `fireworkBurst`). The six event-family cues keep their
  existing Start activation.
- The descriptor warms four chunks: `three`, `celebrationStage` (the 1.9 KB
  wrapper chunk), `skyWriting` and `sparkFont`.
- The celebration shader warm-up was measured and removed. With and without it
  the stage compiles the same three programs at Start: 12 shader calls and 3
  links, about 1–2 ms each run on this host. A WebGL program belongs to the
  context that created it, so a released 1x1 surface cannot hand its programs
  to the stage. Entry creates no extra WebGL surface or context.
- `warmSparkFont()` resolves the real generated Playfair family from
  `--font-playfair` and loads `italic 600`. It is bounded and never rejects.
- A chunk module may export `prepareForExperience()`; the module adapter awaits
  it, so the hub reports ready only after the extra work.
- The transition reports the labels a settled entry skipped, so the full-flow
  test can require the Spark face to be ready instead of counting a skip as a
  real warm-up.
- Manifest version 7. The entry transition now counts eight resources.

## Complete-experience measurement

At 390 × 844, Start to the finished dock, production build:

- Before: 14 audio files, 1 script chunk and 1 font file started after Start;
  finale 42.4 s.
- After, capable profile: **0** asset requests after Start; finale 44.0 s.
- After, constrained profile (Save-Data, 2 GB, 2 cores): only the six
  event-family cues started after Start; both finale layers and the font were
  already prepared; finale 41.7 s.

## Limitations

- The six-viewport and reduced-motion visual checks were not run; only desktop
  was exercised. T029 and T030 stay open in `tasks.md`.
- No physical phone, hardware GPU, thermal state or audible review is available.
- The first-load JS/CSS delta for the shared overlay was not measured (T039).
- CI remains authoritative for the full visual suite, the OpenNext build and the
  495 MiB limit; the local build measured 410.802 MiB before the change and
  the shipped output after it is measured in the PR record.
