# Implementation Plan: Keep Resonance Card rendering off the main thread

**Branch**: `freebuff/dece1c60dd1c3fc86749913d` | **Date**: 2026-12-18 | **Spec**: `specs/318-resonance-card-worker-rendering/spec.md`

**Input**: Feature specification from `specs/318-resonance-card-worker-rendering/spec.md`

**Status**: Implemented and verified locally (2026-12-18); see `evidence/measurements.md`

## Summary

Repair the production freeze at its measured source. The card still currently renders Three.js and copies the WebGL canvas to the 2D card synchronously on the main thread; the WebGL→2D `drawImage` readback alone takes ~6.0 s in the local production profile and pushes the whole task to 6.76 s (8.2–22.7 s in production/throttled runs), so the existing 60 s timeout, AbortController, and Cancel/Close controls cannot run until the freeze ends.

Move the production Three.js still render and readback into a same-origin Web Worker using an `OffscreenCanvas` and the existing `createCreativeSurface`/`createLuckyMeterScene` still mode. The worker returns a transferred `ImageBitmap`; the main thread keeps owning fonts, card layout, Canvas 2D chrome composition, PNG encoding (`canvas.toBlob`), preview decoding, dialog state and sharing. Make still mode cheaper without changing the picture: in still mode build the environment once (artwork environment when available, otherwise procedural), and skip constructing the hidden result plaque/colour bar while keeping empty named groups. Keep the existing main-thread still path as a compatibility path for browsers without OffscreenCanvas WebGL. Terminate the worker on cancel/close/timeout; discard and close late bitmaps; preserve all existing error codes, personalization, preview/sharing semantics, visuals and tests.

## Technical Context

**Language/Version**: JavaScript / JSX on the existing Next.js App Router stack; repository runtime Node.js 26.x (workspace Node v24.22.1 used for local checks; recorded limitation)

**Primary Dependencies**: Existing React, Next.js (webpack build), Three.js, Canvas 2D/OffscreenCanvas, Web Workers, Vitest, Playwright, Sharp only; no dependency or lockfile change

**Storage**: No database or schema change. Saved readings remain in existing visitor Local Storage; no cross-visitor data

**Testing**: Vitest (`__tests__/lucky-meter-share-card*.test.js`, `resonance-card-share-dialog.test.jsx`, and new worker/unit coverage), Playwright (`tests/visual/lucky-meter-resonance-card.spec.ts`, `lucky-meter-resonance-card-fit.spec.ts`) on desktop, mobile-390 and mobile-412, SwiftShader/CPU-throttled regression runs

**Target Platform**: Cloudflare Workers / OpenNext via existing configuration; CSP already permits same-origin scripts (no `worker-src`; `script-src 'self'` fallback), so a webpack-emitted same-origin worker chunk loads without CSP changes or blob workers. No new dependency or service

**Project Type**: Single Next.js web application

**Performance Goals**: Remove the multi-second main-thread render/readback block. On the reference production build (headless Chromium, software WebGL), longest main-thread long task and max rAF gap during Share preparation should stay below 500 ms (pre-fix 6.76 s local, 8.2–22.7 s production/throttled). Worker still time is reduced by skipping hidden plaque/bar construction and one redundant PMREM environment build. Card output remains 1200 × 1500 PNG.

**Constraints**: Preserve exact production artwork/appearance and composition; preserve all personalization and existing sharing/save semantics; preserve Lucky Meter live reveal, animations, audio, navigation, seasonal artwork and unrelated features; no new renderer/preloader/dependency/service; production build strictly below 495 MiB; preserve QA checkers, thresholds and test hooks (adapt browser instrumentation to the worker path without weakening assertions).

**Scale/Scope**: Focused changes in `app/lib/lucky-meter/share-card.js`, `app/lib/lucky-meter/meter-scene.js`, new `app/lib/lucky-meter/resonance-still-worker.js`, worker-compat seams in `app/lib/graphics/stage.js` and `app/lib/graphics-capabilities.js`, plus tests, evidence, Memory Bank and Spec Kit artifacts. Dialog/share model/layout/visual styles unchanged unless a measured issue requires a small fix.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Single Source of Truth / Governance**: `AGENTS.md`, `PR_SUBMISSION.md`, Spec Kit templates and gate requirements inspected; one new feature directory `specs/318-resonance-card-worker-rendering/` with `spec.md`, `plan.md`, `tasks.md`; `.specify/feature.json` points to it. No protected governance/payment/auth/database/secrets changes.
- **Verify Before Acting**: Failure reproduced and measured on production and local production build (CPU profile, long tasks, rAF gaps, per-API timing). Design is grounded in the measured main-thread `drawImage`/render block and worker OffscreenCanvas probes.
- **Implementation Sequence**: Specify → plan → tasks → implement → test → double-check → report → PR. Only this defect is in scope.
- **Protected Systems / Preservation**: No changes to Lucky Meter reveal choreography, audio, seasonal palette/artwork, selection logic, sharing semantics, dependencies or unrelated UI. Existing graphics runtime/resource-readiness is extended, not replaced.
- **Resource Conservation**: Free existing services; no paid service; production build size monitored against 495 MiB.

## Project Structure

### Documentation (this feature)

```text
specs/318-resonance-card-worker-rendering/
├── spec.md                  # Feature specification
├── plan.md                  # This file
├── tasks.md                 # Ordered implementation and verification tasks
└── evidence/                # Small production-rendered cards + measurements.md
```

### Source and tests (affected existing paths)

```text
app/lib/lucky-meter/
├── resonance-still-worker.js   # NEW: worker entry: OffscreenCanvas still scene → ImageBitmap / typed error
├── share-card.js               # Worker orchestration, still-mode options, bitmap transfer/yield/cleanup
├── meter-scene.js              # OffscreenCanvas-safe texture canvases, banner bitmap option, still-mode
│                               #   environment reuse + hidden plaque/bar skip, window guards
├── share-card-model.js         # Unchanged error codes/reasons (reused)
app/lib/graphics/
├── stage.js                    # Accept OffscreenCanvas in createThreeStage/measureCanvas helpers
app/lib/graphics-capabilities.js# OffscreenCanvas probe fallback + supportsOffscreenWebGL capability
tests / __tests__/
├── __tests__/lucky-meter-share-card.test.js            # Worker orchestration/fallback/cancel/error unit tests
├── __tests__/lucky-meter-share-card-still.test.js      # Still-mode env/skip/OffscreenCanvas behavior
├── tests/visual/lucky-meter-resonance-card.spec.ts     # Responsive render/cancel/retry/cleanup/fresh journeys
```

## Phase 0: Research and design (completed in this planning pass)

### Verified findings

1. **Primary blocker measured**: local production Share long task 6.76 s; `CanvasRenderingContext2D.drawImage` of the 1200 × 1500 WebGL canvas = 6.00 s; pre-readback scene + render = ~0.56 s; post-readback 2D composition = ~0.03 s; `toBlob` call = ~0.17 s + off-thread encode callback ~0.53 s total; preview decode ~0.03 s. Production CPU profile confirms `drawImage` dominant (3.2 s self-time sample), with native GL/render work; production long tasks 8.2 s standard, 19–23 s throttled; Cancel unclickable during the task.
2. **OffscreenCanvas in worker is viable in this Chromium**: OffscreenCanvas WebGL2 works in a worker; `transferToImageBitmap()` on a 1200 × 1500 WebGL canvas took ~39 ms in worker and drawing the transferred `ImageBitmap` to a main-thread 2D canvas took ~6 ms, versus 6.00 s for main-thread WebGL-canvas `drawImage`.
3. **Worker-safe scene audit**: `meter-scene.js` uses `document.createElement('canvas')` only in 5 texture helpers and `window` only in ready watch / pointer listener / dispose; imported graphics modules guard `window`/`document`; `graphics-capabilities.js` probe needs OffscreenCanvas fallback; `stage.js` must accept OffscreenCanvas in `createThreeStage`/`measureCanvas`/`hasMeasurableCanvasBox`. `createEnvironment` currently builds procedural then artwork PMREM (twice); still mode can build once. Plaque/bar groups are hidden in still mode but currently constructed; update() references only plaque materials/glow, which can be guarded when skipped.
4. **Worker communication design**:
   - Main resolves quality (`cardStillQuality(getRenderQuality(...))`), prepares artwork bitmap (copies the readiness hub's already flipped `prepared.bitmap` without flipping again or detaching the shared live resource; for the `prepared.image` fallback, bakes the vertical flip via `createImageBitmap(..., { imageOrientation: 'flipY', premultiplyAlpha: 'none' })`) and banner engraving bitmap (same production canvas draw as live banner, baked flip), builds the existing `setState` payload, then posts one render request to a same-origin webpack worker (`new Worker(new URL('./resonance-still-worker.js', import.meta.url))`).
   - Worker creates `OffscreenCanvas(1200, 1500)`, calls `createLuckyMeterScene({ canvas, quality, artwork, still: { width, height, framing, hideResultPanels: true, bannerText }, ... })`, awaits `whenArtworkReady()`, applies state, calls `renderSettledFrame()`, transfers the frame with `canvas.transferToImageBitmap()`, disposes scene/resources, and posts `{ type: 'done', bitmap, timings }` transferring the bitmap; stage/progress and typed error messages included.
   - Main handles `done` by drawing the bitmap onto the 2D card canvas (closing the bitmap after), or rejects with an existing `ResonanceCardError` code/message/detail on error; abort/close/timeout terminates the worker and discards/closes late bitmaps. `worker.onerror` maps to `scene-create-failed`/`render-failed`.
   - Compatibility fallback: when `Worker`, OffscreenCanvas WebGL, or `createImageBitmap` is unavailable (or worker reports unavailable/unloadable in a way that is not a real render failure), the existing main-thread still path runs with the same still-mode optimizations and error semantics.
5. **Test/QAA constraints**: unit tests in jsdom mock `meter-scene` and expect main-thread path (no Worker/OffscreenCanvas in jsdom) — fallback preserves them. Playwright hooks main-thread 2D `fillText` and `toBlob`, which stay valid because composition/encoding remain on main thread. Context-loss and WebGL cleanup Playwright tests hooked main-thread canvases; adapt them to worker instrumentation (Playwright worker event/route shim or wrapped Worker message/stage observation) to verify real worker rendering failure, Retry, worker termination and cleanup without weakening assertions. Existing card spec remains in `tests/visual/impact-map.json`; shard plan untouched unless measured timing justifies a change.

## Phase 1: Implementation design

1. **Graphics seam (`graphics-capabilities.js`, `graphics/stage.js`)**
   - `createProbeCanvas` uses `document.createElement('canvas')` when `document` exists, else `OffscreenCanvas` when available.
   - Add cached `supportsOffscreenWebGL()` probe (temporary OffscreenCanvas WebGL2/WebGL, releases context) for worker-path selection.
   - `createThreeStage`: accept canvases with `getBoundingClientRect` or OffscreenCanvas. `measureCanvas`/`hasMeasurableCanvasBox`: for OffscreenCanvas use backing width/height and pixel ratio 1 (still quality caps at 1). Keep DOM measurement path byte-identical.

2. **Still scene (`meter-scene.js`)**
   - Add `createTextureCanvas(width, height)` helper: DOM canvas when `document` exists, else OffscreenCanvas; use in engraving/radial/beam/well/number texture helpers.
   - Allow still mode without `window` when canvas is OffscreenCanvas; allow WebGL when `WebGLRenderingContext` is absent but OffscreenCanvas exists (preserve existing unavailable test behavior in jsdom).
   - Guard `window` in `clearReadyWatch`/`noteProducedFrame`/`dispose`.
   - Extract/export a main-thread `createBannerEngravingCanvas()` that draws the same `'Lucky Meter'` banner options (1024 × 200, 138 px, spacing 2) with the loaded production font; still scene accepts `still.bannerText` (transferable ImageBitmap) and builds the banner texture from it (flipped bitmap, texture.flipY=false, sRGB, anisotropy 4). Without it (main-thread fallback/unit tests) uses existing `makeEngravingTexture`.
   - Still mode environment: build only once, after artwork resolves/is considered: artwork environment if texture exists, otherwise procedural; for constrained/reduced/no-artwork, build procedural once. If the caller's artwork deadline wins while artwork is still pending, `renderSettledFrame()` installs the procedural environment before rendering so the settled frame never has no environment map. Non-still path keeps existing procedural-then-rebuild behavior.
   - Still mode hidden groups: skip constructing plaque/bar children/materials/textures/engravings; add empty named hidden groups (`lucky-meter-plaque`, `lucky-meter-colour-bar`) so scene-graph expectations hold. Guard plaque-only update assignments when skipped. Dust stays (hidden, tiny) to preserve `lucky-meter-dust` expectation and avoid broad update changes; optional skip only if measured safe.

3. **Worker entry (`resonance-still-worker.js`)**
   - `self.onmessage` handles one render request; owns scene lifecycle; posts stage progress (`scene`, `artwork`, `render`, `readback`), then `done` with bitmap + timings; catches all errors, disposes scene in finally, posts `error` with code/message/detail (mapping context loss → `context-lost`, scene creation → `scene-create-failed`, state/render → `render-failed`, readback → `compose-failed`, WebGL unavailable → `webgl-unavailable`). No `window`/`document` usage. No bundled fonts needed.
   - Worker includes scene creation/artwork/render/readback timings (and optionally queue wait) for evidence and tests.

4. **Card generator (`share-card.js`)**
   - Keep `createResonanceCard` stages: validate model → load fonts/assets → create 2D canvas → layout → drawBackdrop/drawFrame/drawMasthead (yield between chrome sections) → `drawProductionStill` → drawMedallion/drawSpark/drawPlaques/drawFooter (yield between sections) → `toBlob` → File.
   - `drawProductionStill`: decide worker vs fallback. For worker: create host? No off-screen WebGL host canvas is needed on the main thread; keep the existing off-screen host/canvas only for the main-thread fallback, or create host for banner font? Banner rendering uses a detached canvas not appended. Tests expect `[data-resonance-card-host]` appended/removed on fallback; in browser worker path there is no WebGL host DOM, which improves cleanup. Ensure any test expecting host count 0 after run passes (it checks toHaveCount(0); during generation not asserted except cleanup).
   - Prepare artwork bitmap (lease/prepare resource as now; `createImageBitmap(image, { imageOrientation: 'flipY', premultiplyAlpha: 'none' })` catch → null), banner bitmap from exported banner canvas (same options), transfer; post request; await worker result with `raceAbort`; on success draw bitmap at 0,0 1200×1500 and close; on abort/error terminate worker, close pending bitmaps, release lease, clean listeners. Handle fallback path by running the existing code (with cheap still mode) and closing bitmap if any.
   - Return optional `timings` on the result? Prefer keep return shape plus non-breaking `timings` (worker + main stage durations) for measurement tests/evidence; verify no unit test deep-equals result.
   - Ensure worker creation is not attempted in jsdom (feature detection) so existing mocks/tests remain valid. Add unit tests with a mocked `Worker`/`OffscreenCanvas`/`createImageBitmap` to cover worker path success/error/abort/termination/late bitmap close, or rely on browser tests + small unit extraction.

5. **Dialog (`ResonanceCardShareDialog.jsx`)**
   - Unchanged unless needed: it already aborts on cleanup, ignores late results, revokes URLs, shows slow status, Retry, typed errors, and capability-based actions. If stage-specific error detail for worker errors needs `cause` text, the main error mapping supplies it.

6. **Tests (no weakened assertions)**
   - Unit: update/extend `lucky-meter-share-card.test.js` and `lucky-meter-share-card-still.test.js` for worker path (mock Worker/OffscreenCanvas/createImageBitmap), abort terminates worker + closes late bitmap, worker error mapping, fallback path; still mode single environment, skipped plaque/bar groups, banner bitmap, OffscreenCanvas scene support.
   - Playwright `tests/visual/lucky-meter-resonance-card.spec.ts`:
     - Keep all fresh-visitor journeys for desktop + mobile-390/412 and fit spec.
     - New regression: under deliberately expensive rendering (CDP CPU throttle and/or existing SwiftShader config), verify dialog opens immediately, main-thread rAF heartbeat max gap stays bounded (< 500 ms) and no long task over threshold, Cancel/Close work while worker is actively rendering (observed via wrapped Worker stage message), worker terminates, Home link navigates without refresh.
     - Adapt stage-failure/context-loss test to trigger real worker-side WebGL context loss/readback failure and verify typed error + Retry generates a valid card; adapt cleanup test to verify one worker per generation, worker termination after success/cancel, one preview object URL created/revoked, no host left.
     - Verify cancellation during actual rendering (not just font delay) and repeated share/open/close/reopen cleanup.
     - Keep supported/unsupported native share mocks, Save PNG hash equality, preview-before-actions, explicit Share as text.
   - Provide evidence under `specs/318-resonance-card-worker-rendering/evidence/` (e.g., two real fresh-visitor cards from different readings + `measurements.md` with before/after per-stage + main-thread block numbers). Do not overwrite Spec 316 evidence.

7. **Verification and submission**
   - Prettier on changed supported files, focused/full Vitest, `pnpm exec tsc --noEmit`, production build + `.next`/`public` size strictly < 495 MiB, targeted Playwright on production server (`CI=1` build) across desktop/mobile-390/mobile-412, SwiftShader/throttled responsiveness runs.
   - Review complete diff, update Memory Bank/Spec Kit status, remove temp diagnostic files, commit on branch, push, open regular non-draft PR per `PR_SUBMISSION.md` (current HEAD SHA, declarations, QA scope JSON, file_purposes, verification statuses), inspect consolidated report, leave open/unmerged.

## Implementation results (2026-12-18)

- **Worker entry and orchestration**: `app/lib/lucky-meter/resonance-still-worker.js` renders one still via the existing `createLuckyMeterScene` still mode on an OffscreenCanvas and transfers the frame as an `ImageBitmap`; `share-card.js` prepares flipped banner and artwork bitmaps, posts state, yields main composition sections, draws the returned bitmap, closes bitmaps, terminates the worker on every settlement path, maps stage errors and closes late bitmaps. If the worker script fails to start (error before any worker message), the existing main-thread still compatibility path runs instead of turning a load failure into a render error. `resonance-still-worker.js` is a same-origin webpack chunk under the existing CSP.
- **Still-mode savings**: still mode builds the PMREM environment once (artwork when available, otherwise procedural) and skips constructing the hidden plaque/colour-bar children/materials/textures while keeping empty named groups; the live scene path is unchanged. Banner lettering uses the loaded main-thread Cinzel face transferred as a bitmap.
- **Worker-reachable module fix found during implementation**: webpack folds a free `typeof window` guard in the browser/worker chunks; worker-reachable modules (`meter-scene.js`, `graphics-capabilities.js`, `stage.js`, `surface-density.js`) now read `globalThis.window` (or a local `hostWindow`) so the worker path does not assume a DOM window. Context-loss test instrumentation uses a microtask plus `WEBGL_lose_context.loseContext()` inside the worker route; verified in desktop and worker-path tests.
- **Measured result**: post-click main-thread long task 62 ms (pre-fix 6.76 s local, 8.2–22.7 s production/throttled); worker scene 281 ms, artwork 0.1 ms, render 405 ms, readback 2764 ms off-main; main `drawImage` 0 ms, PNG encode 71 ms, preview decode 54 ms; dialog visible 54 ms after click. Expensive-readback regression passes desktop/mobile-390/mobile-412 (latest desktop probe: open 47 ms, close 71 ms, cancel 80 ms, maxLongtask 97 ms, maxRenderGap 130.5 ms; the mobile-412 run exposed a test-only stale-worker poll race that was fixed by waiting for the second worker before waiting for its render stage, then passed on all three projects). Explicit SwiftShader config fresh-visitor and boundary mobile-390 tests pass; its expensive-readback test fails on pre-existing live-scene main-thread frames (~4.1–4.5 s under that explicit software config) unrelated to Share and documented in `evidence/measurements.md`.
- **Verification**: focused Vitest 4 files / 133 tests PASS; full Vitest 169 files / 2,195 tests PASS; `tsc --noEmit` PASS; Prettier check PASS; fresh production build 454,779,641 B (433.71 MiB, below 495 MiB); Playwright desktop card spec 12/12 PASS (7.2 m); mobile-390 + mobile-412 13 passed / 1 test-race failure fixed and rerun (10 desktop-only skipped); fit audit 3/3 PASS; final build expensive regression 3/3 PASS across all projects plus SwiftShader fresh/boundary 2/2 PASS; `SPEC_KIT_BASE_REF=6e669e20887d27d619f2f83a20565277545bb0da ./freebuff-verify.sh --pre-submit` PASS (exit 0; 445 Python checker tests; pre-existing unrelated advisory in `__tests__/hero.test.js`). Full results and limitations are in `specs/318-resonance-card-worker-rendering/evidence/measurements.md`.
- **Owner-authorized follow-up (PR #2206)**: fixed two validated external-review findings without changing live card behavior: `renderStillWithWorker()` now copies the hub's prepared `bitmap` payload (orientation preserved, shared resource not detached) instead of only accepting `prepared.image`, and `renderSettledFrame()` installs the procedural reflection room if the caller's artwork deadline wins with artwork still pending. Test instrumentation removes worker listeners on terminate and logs diagnostic context-loss injection errors instead of swallowing them. `tests/visual/shard-plan.json` restores the measured 1,151,200 ms Resonance Card weight so the two Visual QA shards balance at 2,376,100 ms each after the inflated weight caused shard 2 (without the card spec) to exceed 25 minutes. Details and re-verification are recorded in `evidence/measurements.md`.
