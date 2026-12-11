# Active Context — One Lucky Meter preparation (Spec 288)

**Updated:** 2026-12-11

**Base:** main at 46e6807.

**Task branch:** freebuff/e98d6a2f5e27d7fc443546f5

**Spec Kit feature:** specs/288-lucky-meter-resource-preparation

## Current task

Make the Lucky Meter's mobile start faster and truthful in one coordinated change: move the
opening audio out of the initial document-load window, prepare the night-sky derivative the phone
actually renders, decode the artwork once and reuse that bitmap in Three.js, and report audio
readiness only after real load and decode. No visual or audio detail, volume, cue, sequence or
timing changes.

## Implemented

- **One preparation at the press.** The existing Resource-Readiness Hub already starts the
  `lucky-meter` intent at the homepage press. All six `Howl`s are now created with
  `preload: false`, and the hub's audio resource explicitly loads the opening cues and resolves on
  each real `load` event (Howler's `loaded` state means decoded). The mount-time eager audio call
  was removed from `DailyResonance`, so the destination document no longer starts audio in its
  load window. Start only activates the prepared set (`ensureRevealAudio` on the existing user
  gesture) and never shows a second preparation surface.
- **Responsive sky.** `LUCKY_METER_SKY` in `app/lib/resource-readiness-manifest.js` is now a real
  candidate set with `srcset`/`sizes`, and the sky is route/intent work (`background: false`)
  instead of a homepage idle warm-up. The screenshot evidence script measures the meter canvas
  with the authored 330 × 434 CSS size (390 × 844 viewport), so a DPR-3 phone selects `1400w`.
  `imageIdentity` is derivative-aware: a loaded file satisfies a request only when the URL matches
  or its width is at least the requested width, so stale readiness for a narrower file cannot
  return. The hub records the width a chosen URL actually has. `lucky-meter` is version 4.
- **One artwork decode.** The texture adapter decodes the prepared blob once with
  `createImageBitmap(blob, { imageOrientation: 'flipY' })` and reports `{ bitmap, orientation:
  'flip-y' }`. Three.js does not apply `UNPACK_FLIP_Y_WEBGL` to an `ImageBitmap`, so the flip is
  baked into the bitmap and the scene sets `flipY = false` for it; the `Image`/`TextureLoader`
  fallback still reports `image-element` and keeps the default flip. `LuckyMeterStage` prepares and
  leases the `lucky-meter-artwork` resource through the hub (`prepareResource`,
  `whenPreparedResource`, `leasePreparedResource`) and passes the promise into the scene, which
  uses it for both the texture and the environment map. The stage releases only that lease; audio
  stays independently invalidatable.
- **Truthful audio readiness.** `prepareLuckyMeterAudio` resolves only after every requested cue
  reports loaded, with per-cue failures and a 30 s bound (plus a 100 ms `state()` backstop for a
  browser that changes state without emitting the event). `releaseLuckyMeterAudio` unloads the set
  and calls `invalidatePreparedResource('lucky-meter', 'lucky-meter-audio')`.
  `getLuckyMeterAudioReadiness()` exposes `{ keys, loaded, failed, pending, ready }`.
  `DailyResonance` derives `data-audio-state`/`data-audio-ready` from the hub snapshot instead of
  keeping a second loading flag.

## Verified

- `pnpm exec tsc --noEmit` — pass.
- Full Vitest suite — 150 files / 1,859 tests passed.
- Production build — success; `.next + public` measured 479,938,416 bytes (457.70 MiB), below 495 MiB.
- `tests/visual/lucky-meter-arrival-entry.spec.ts` against the production build (CI mode, desktop
  project) — 8/8 passed, including the two new checks.
- Measurement probe (360 × 780, DPR 3, Chromium, production build, temporary script removed):
  - Homepage press: all six opening cues plus the 1400 w sky requested at ~321 ms, artwork once at
    ~411 ms, route navigation at ~504 ms. `renderer: three`, `data-audio-state: ready`,
    `data-arrival-ready-ms: 946–967`.
  - Baseline for the same path: 640 w sky and six cues at ~421 ms, artwork twice (hub at ~421 ms,
    `TextureLoader` at ~846 ms), navigation at ~625 ms, `data-arrival-ready-ms: 1,084`, no audio
    attribute.
  - Direct visit: sky at ~49 ms, artwork once at ~807 ms, audio starts at ~1.4–1.7 s (after
    `loadEventEnd`), `data-audio-state: ready`, `data-arrival-ready-ms: 921–1,010`.
  - Baseline direct visit: audio at ~828 ms inside the load window, artwork twice (image at
    ~990 ms, hub fetch at ~1,675 ms), arrival ~1,031 ms.

## Contract changes reported

- Spec 217's "opening six eager / celebration eight deferred" audio preload policy is replaced by
  the awaited hub preparation at the press. Celebration cues keep their Start-time deferral.
- Spec 187/189's image-reuse rule is narrowed: a loaded derivative is reused only when it is the
  same URL or at least as wide as the request. This is the stale-readiness fix; it is recorded in
  FR-008 and covered by tests.
- The second artwork request in the baseline is now one request by design; texture orientation and
  environment quality are unchanged.

## Verification still required / limitations

- No physical Galaxy A17 was available. Selection, request timing, single decode, audio readiness,
  arrival readiness and Three.js renderer identity were measured on a 360 × 780 DPR-3 Chromium
  context; frame time, thermals and first composite on Mali-G68 are not reproduced.
- No audio output device was available. Readiness was verified from real `load`/decode promises and
  observed network requests; the mix itself was not audibly reviewed. Volumes, rates, cue ids and
  envelopes are unchanged in the diff.
- PageSpeed 53 (December 10) is the historical reference. Lighthouse/PageSpeed was not rerun in
  this environment, so no after score is claimed; the request-timeline and readiness measurements
  above are reproduced lab results.
- WebGL rendering in this environment is software (SwiftShader); no visual screenshot was treated
  as proof of GPU quality. The arrival spec's existing composition checks still pass.
