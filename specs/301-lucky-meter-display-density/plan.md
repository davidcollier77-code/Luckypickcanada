# Implementation Plan: The Lucky Meter follows the display's live pixel density

**Branch**: `fix/lucky-meter-display-density` | **Date**: 2026-12-15 | **Spec**:
`specs/301-lucky-meter-display-density/spec.md`

**Input**: Feature specification from `specs/301-lucky-meter-display-density/spec.md`

## Summary

Add one event-driven density watcher to the shared Three.js stage. It detects a display-density
change that a content-box `ResizeObserver` cannot see, then calls the existing `handleResize`.
`handleResize` already re-measures the canvas, refits the ratio with `resolveSurfacePixelRatio`
inside the 2.2 MP budget and re-renders. No geometry, material, light, shadow, shader, particle,
effect, palette or timing code changes. The quality tier is resolved once at creation and is never
re-resolved.

## Technical Context

**Language/Version**: JavaScript/TypeScript on Next.js 16.5.1 (App Router), React 19.3.1,
Three.js 0.187, Node.js 26.x, pnpm 10.30.3.

**Primary Dependencies**: The existing shared stage (`app/lib/graphics/stage.js`), the capability
layer (`app/lib/graphics-capabilities.js`), the adaptive frame loop
(`app/lib/adaptive-performance.js`), Vitest 5 and Playwright 1.65.

**Storage**: None. Local Storage, the palette, selection and persistence are not touched.

**Testing**: Vitest + Testing Library for the watcher and the stage; Playwright for the browser
path and the existing Lucky Meter visual suite.

**Target Platform**: Browsers supported by the repository's modern build target (Chrome/Edge 111+,
Firefox 111+, Safari 16.4+), including mobile and tablet browsers, on 1080p, 4K and high-DPI
displays.

**Project Type**: Single web application.

**Performance Goals**: No polling and no per-frame DPR read. One measurement per delivered signal,
deduplicated by the existing size and ratio comparison. The drawing buffer stays at or below
2.2 MP. Draw calls, triangles, programs and frame cadence are unchanged at a given density.

**Constraints**: The complete composition is non-negotiable. Only the drawing-buffer density may
adapt. The 2.2 MP budget, the ladder `[1, 1.25, 1.6, 2, 2.5, 3]` and the 3× ceiling remain the
baseline. The production build must stay strictly below 495 MiB. No visual-baseline change.

**Scale/Scope**: One new small module, one shared stage edit, two focused test files, one existing
Playwright spec extension, two contract documents and the Memory Bank.

## Constitution Check

*GATE: must pass before Phase 0 and again after design.*

- **AGENTS.md preservation**: the change alters only the canvas backing-store size. It adds no
  artwork, effect, dependency, renderer, preloader or route. **Pass.**
- **Complete experience (Spec 300)**: the tier is fixed at creation; no code path in this feature
  reads or assigns `quality.tier`, `particleScale`, lights, shadows or materials. **Pass.**
- **Graphics rules**: it extends the existing shared stage and capability layer. No competing
  renderer, registry, runtime or preloader. **Pass.**
- **Protected systems**: no payment, database, authentication, hosting, deployment, environment or
  secret change. **Pass.**
- **Build size**: no new dependency or asset; a small module and test text only. The actual build
  is measured during implementation. **Pass in principle; measure later.**
- **QA requirements**: focused Vitest plus the Playwright suite selected for `app/lib/graphics/**`.
  No checker, threshold or test is weakened. **Pass.**
- **Spec Kit sequence**: specify → plan → tasks → implement. This task stops after tasks. **Pass
  for this task.**
- **No silent limit change**: budget and ladder adjustments are collected below and need separate
  owner approval. **Pass.**

## Inspection findings (baseline)

- `app/lib/graphics/stage.js`:
  - `measureCanvas(canvas, cap, budgetPixels)` reads `getBoundingClientRect()` (falling back to
    `clientWidth`/`clientHeight`) and the live `window.devicePixelRatio`, and clamps the ratio to
    the fitted ladder step.
  - `handleResize()` re-measures, compares `width`, `height` and `pixelRatio`, applies only a real
    change, calls `onResize` and draws one frame when the loop is not scheduled.
  - The only trigger is `new ResizeObserver(handleResize)` on the canvas. `window.resize` is
    registered **only** when `ResizeObserver` is absent.
- `app/lib/lucky-meter/meter-scene.js`:
  - Measures the canvas once and resolves the complete `high` tier with a fitted `maxPixelRatio`.
  - Keeps a separate content-box `ResizeObserver` for camera framing (CSS size only).
- `app/lib/graphics-capabilities.js`:
  - `SURFACE_GATES.cinematic3dPixels = 2_200_000`; `SURFACE_GATES.maxPixelRatio = 3`;
    `PIXEL_RATIO_STEPS = [1, 1.25, 1.6, 2, 2.5, 3]`.
  - `resolveSurfacePixelRatio` returns the highest step not above `min(devicePixelRatio, 3)` whose
    pixels fit the budget, never below 1.
- The stage CSS cap is 280 px compact, 368 px at ≤ 360 px, 432 px for the base phone layout,
  480 px from 768 px and 544 px at ≥ 1024 px (short-landscape overrides reduce it further), so a density
  change often leaves the CSS box unchanged. Spec 300 captured 480 × 632 CSS px on tablet and
  desktop.
- Reported scene inventory baseline (Spec 289, unchanged by Spec 300): 136 draw calls,
  128,612 triangles, 19 programs.

## Design

### 1. New `app/lib/graphics/surface-density.js`

One small module owns the detection contract. It is DOM-aware but has no Three.js dependency, so
it is unit-testable without a GPU.

```js
watchSurfaceDensity({ windowObject, documentObject, target, onMeasure }) -> stop()
```

Sources, all funnelling into one idempotent callback:

| # | Source | Why | Guard |
| --- | --- | --- | --- |
| 1 | `ResizeObserver` with `box: 'device-pixel-content-box'` | Exact device-pixel change, including zoom where the device-pixel box changes | `try/catch`; Safari throws |
| 2 | `ResizeObserver` with the default content box | Current CSS-size behaviour, Safari support | Always registered |
| 3 | `window.resize` | Browser zoom, OS scale, monitor move, rotation, fullscreen | Always registered (not only as a fallback) |
| 4 | `matchMedia('(resolution: <dpr>dppx)').change` | Documented DPR-change signal for a monitor move | Re-armed after every change; `addEventListener` with an `addListener` fallback |
| 5 | `document.visibilitychange`, `window.pageshow` | Missed change while hidden; bfcache restore | Measurable box required |
| 6 | `document.fullscreenchange`, `window.orientationchange` | Transitions that may not change the CSS box | Measurable box required |
| 7 | `focus`, `pointerdown` ratio comparison | Last-resort check after a missed monitor move | Reads the ratio once; measures only if it differs from the last value |

Rules for the module:

- It never changes the quality plan and never knows about Three.js.
- It reads `window.devicePixelRatio` only in the ratio comparison for sources 7; the actual fit
  stays in `measureCanvas`.
- It removes every listener, disconnects both observers, cancels nothing else and is idempotent on
  `stop()`.
- Missing APIs are skipped, never thrown. A browser without `matchMedia` keeps sources 1–3.
- No `requestAnimationFrame` polling and no timer. ResizeObserver callbacks are already delivered
  after layout; window events are rare. Multiple signals for one change reach the idempotent
  handler and are absorbed by its equality check.
- The device-pixel observer is an extra trigger, not a new sizing rule: the buffer is still chosen
  by the ladder from the CSS box and the DPR, so the 2.2 MP budget remains authoritative.

### 2. `app/lib/graphics/stage.js`

- Replace the current resize block with one `watchSurfaceDensity` call that calls `handleResize`.
  Keep the existing `handleResize` comparison, `applySize`, `onResize` and the one-frame redraw.
- Add a measurement guard in `handleResize`: when `getBoundingClientRect().width` or `.height` is
  not greater than zero, return without changing `size`. Today `measureCanvas` clamps a missing
  box to 1 × 1, so a density or resize signal delivered while the canvas is hidden would collapse
  the buffer. Creation keeps its 1 × 1 clamp so Three.js can initialise.
- Do not re-resolve `resolvedQuality`, `pixelRatioCap`, `surfaceBudgetPixels` or `budget`. The
  complete composition and the budget are fixed for the life of the stage.
- Do not reset `timeSource`. The reveal and the scene keep their elapsed clock.
- Keep `render: draw` and `resize: handleResize` public signatures unchanged.
- Dispose the watcher in `dispose()` before releasing the renderer.

### 3. Unchanged files

- `app/lib/lucky-meter/meter-scene.js`: its framing observer already follows the CSS box. Density
  is owned by the shared stage. No edit is expected; add one only if a verification failure shows
  the framing and the buffer disagree after a rotation.
- `components/LuckyMeterStage.jsx`, `components/DailyResonance.tsx`: no change. Readiness,
  fallback retirement and the introduction gate keep the Spec 300 behaviour.
- `app/lib/graphics-capabilities.js`: no change to budgets, gates or profiles.
- Any palette, storyboard, material, lighting, particle, audio or asset file: no change.

### 4. Data flow for one density change

```text
browser reports new DPR (zoom / scale / monitor move)
  -> one or more watcher signals
  -> handleResize()
  -> measureCanvas(): CSS rect x live DPR
  -> resolveSurfacePixelRatio(): highest ladder step within 2.2 MP and <= min(DPR, 3)
  -> no change? return (no setPixelRatio, no draw)
  -> changed? renderer.setPixelRatio(); renderer.setSize(w, h, false)
  -> camera aspect / projection (unchanged CSS box => same aspect)
  -> onResize (composer, if any)
  -> draw one frame when the loop is not scheduled
```

## Browser compatibility

| API / event | Chromium / Edge | Firefox | Safari / iOS Safari | Use in this plan |
| --- | --- | --- | --- | --- |
| `window.resize` | Yes | Yes | Yes | Always registered |
| `matchMedia('(resolution: …dppx)')` + `change` | Yes | Yes | Partial; WebKit bug 317839 means it does not update on zoom | Re-armed signal; window resize covers Safari zoom |
| `MediaQueryList.addEventListener` | Chromium 39+ | Firefox 55+ | Safari 14+ | Used; `addListener` fallback for older engines |
| `ResizeObserver` content box | Chromium 64+ | Firefox 69+ | Safari 13.1+ | Always registered |
| `ResizeObserver` `device-pixel-content-box` | Chromium 84+ | Firefox 108+ | **No** | Try/catch; content box and window events remain |
| `visibilitychange`, `pageshow`, `fullscreenchange`, `orientationchange` | Yes | Yes | Yes | Safety re-checks |
| `visualViewport` | Yes | Yes | Yes | Not used: pinch zoom does not change CSS-to-device-pixel density |
| `screen.width` / advertised resolution | Yes | Yes | Yes | Not used: it does not describe effective density |

Safari note: Safari 26.4 is the first version that updates `devicePixelRatio` on page zoom. Older
Safari does not change density on zoom, so there is nothing to refit; the page magnifies. Where
Safari does change the ratio, the window resize is the primary trigger because its resolution
media query does not update on zoom.

## Regression tests

### Unit: new `__tests__/graphics-surface-density.test.js`

- A DPR change with an unchanged rectangle calls `onMeasure` once.
- Two successive changes both fire: the resolution query is re-armed each time.
- `window.resize`, `visibilitychange`, `pageshow`, `fullscreenchange`, `orientationchange`,
  `focus` and `pointerdown` each reach `onMeasure`.
- `focus` / `pointerdown` with an unchanged ratio do not call `onMeasure`.
- A missing `matchMedia`, a missing `ResizeObserver`, and a throwing `device-pixel-content-box`
  observation are safe; the content-box path still works.
- `stop()` removes every listener and observer, is idempotent, and no callback runs afterwards.

### Stage: new `__tests__/graphics-stage-density.test.js`

Reuse the minimal `three` mock from `__tests__/graphics-stage-context-restore.test.js`.

- 480 × 632 CSS at DPR 1 resolves 1×; change the stubbed ratio to 2, dispatch the density event,
  and assert `stage.size.pixelRatio === 2` and `setPixelRatio` received 2.
- 480 × 632 at DPR 3 resolves 2.5× (1.90 MP), never 3× (2.73 MP).
- A zero-size rectangle delivered by a density event leaves the buffer and ratio unchanged.
- An unchanged rectangle and ratio cause no second `setPixelRatio` and no extra `onFrame`.
- A viewport caller with no surface budget keeps its fixed tier cap on a density change.
- Reduced motion still produces one composed frame after a density change.
- `dispose()` stops further density callbacks.

### Existing focused Vitest

`__tests__/graphics-capabilities.test.js`, `__tests__/graphics-stage-context-restore.test.js`,
`__tests__/lucky-meter-stage.test.jsx`,
`__tests__/lucky-meter-dimensional-renderers.test.js` and
`__tests__/lucky-meter-cinematic-lifecycle.test.js` must keep passing. The last three guard the
composition, readiness and reveal contracts.

### Browser regression: extend `tests/visual/lucky-meter-a17-render-quality.spec.ts`

Add one test in its own context: load at 390 × 844 DPR 1, assert 1×, then define
`window.devicePixelRatio = 2` and dispatch `resize`, and assert the canvas doubles while
`data-meter-renderer="three"`, 12 chambers, no fallback and no overflow remain. This proves the
code path; it does **not** prove that a browser emits the event, because a live CDP DPR change
fires no JavaScript event. Report that limitation with the result.

### Selection and suites

`app/lib/graphics/**` maps to the full Playwright visual selection in `tests/visual/impact-map.json`.
The implementation must run the selected visual suite, not a narrowed one. No baseline changes.

## Performance considerations

- **No steady-state cost.** No timer, interval or per-frame DPR read. At rest the watcher adds no
  work; it runs only when the browser reports an event.
- **Duplicate signals are free.** One change can deliver a resolution query event, a window resize
  and a content-box/device-pixel callback. Each runs `getBoundingClientRect` plus arithmetic; only
  the first real change calls `setPixelRatio` and `setSize`.
- **Buffer reallocation.** Applying a new density allocates a new drawing buffer and can cost one
  long frame. That frame is a correctness cost, not a quality signal; the frame monitor may record
  it, but no code in this feature reads it to change density, detail or cadence.
- **Memory.** Approximate colour + depth storage at the 2.2 MP ceiling is 2.2M × 8 bytes ≈ 17.6 MB;
  at 480 × 632 and 2× it is ≈ 9.7 MB. The budget bounds the worst case. MSAA is unchanged.
- **Raster work follows the display.** Correctly matching a DPR 2 display doubles the rasterized
  pixels versus DPR 1; that is the intended, required outcome, not a regression. The budget caps it.
- **No scene cost.** Draw calls, triangles, programs, materials, lights, shadow maps, textures and
  particle counts do not change with density. The existing capture baseline is 136 draw calls and
  128,612 triangles.
- **Hidden pages.** Signals that arrive with no layout box are ignored; the buffer cannot collapse
  or allocate while hidden.

## Physical-device verification (required)

Automation cannot produce a real DPR change. Each row must be run on real hardware and reported
pass / fail / unverified with the measured values.

| Device family | Browser | Actions | Must confirm |
| --- | --- | --- | --- |
| Windows 11, 1080p at 100 % | Chrome, Edge, Firefox | Zoom 100 → 110 → 125 → 150 → 200 → 100; OS scale 100 % → 125 % → 100 % | Ratio follows the live DPR; buffer ≤ 2.2 MP; no reload; scene and reveal unchanged |
| Windows 11, 4K at 150 % and 200 % | Chrome, Edge, Firefox | Load, zoom, scale change | 150 % uses 1.25× today (owner decision A2); 200 % uses 2× on the measured stage |
| Two monitors with mixed scaling | Chrome, Edge, Firefox | Drag the window across both, back and forth | Buffer changes on each crossing without reload or a blank frame |
| macOS Retina + external 1080p | Safari 26.4+, Chrome, Firefox | Drag between displays; Safari page zoom (aA); fullscreen | Safari zoom reaches the resize path; ratio and framing correct |
| Samsung Galaxy A17 (360 × 780, DPR 3) | Chrome, Samsung Internet | Rotate; split screen; change display size; DeX on a 1080p display | 3× where the buffer fits; rotation refits; external display change refits |
| iPad | Safari | Rotate; Split View; Stage Manager external display; pinch zoom | Rotation refits; pinch zoom does not change the buffer |
| iPhone | Safari 26.4+ | Rotate; aA page zoom | Zoom follows the new ratio where Safari reports it; rotation refits |

For each run record: `window.devicePixelRatio`, canvas CSS width/height, `canvas.width`/`height`,
effective ratio, buffer megapixels, `data-meter-renderer`, chamber count, fallback count,
horizontal overflow, and the event(s) that fired (a temporary console probe, not production code).
Run one live reveal after each transition and compare the wheel angle, percentage, colour, chip,
number and elapsed timing with the stored reading.

## Proposed limit adjustments (owner approval required — NOT part of this feature)

The baseline is adequate for the current stage, but it is not native density at every modern
display. These are options, not planned changes.

| Stage CSS | DPR | Native buffer | Fits 2.2 MP? | Chosen today | Note |
| --- | --- | --- | --- | --- | --- |
| 359 × 472 (phone capture) | 3 | 1.53 MP | Yes | 3× | Native |
| 480 × 632 (measured tablet/desktop) | 2 | 1.21 MP | Yes | 2× | Native |
| 480 × 632 | 2.5 | 1.90 MP | Yes | 2.5× | Native |
| 480 × 632 | 3 | 2.73 MP | No | 2.5× (1.90 MP) | Soft on a 3× panel |
| 544 × 716 (CSS cap at ≥ 1024 px) | 2 | 1.56 MP | Yes | 2× | Native |
| 544 × 716 | 2.5 | 2.43 MP | No | 2× (1.56 MP) | Soft |
| 544 × 716 | 3 | 3.51 MP | No | 2× (1.56 MP) | Soft |
| 544 × 716 | 1.5 | 0.88 MP | Yes | 1.25× (0.61 MP) | Below native |

- **A1 (recommended): keep the 2.2 MP budget, the ladder and the 3× ceiling.** No change. The
  feature fixes detection only.
- **A2: add `1.5` to `PIXEL_RATIO_STEPS`.** Improves 150 % Windows desktops to native density.
  At 544 × 716 the buffer rises from 0.61 MP to 0.88 MP (+44 %); at 480 × 632 from 0.44 MP to
  0.68 MP. Still under the budget. Owner approval required.
- **A3: raise the surface budget to 2.8 MP.** Allows 3× on the 480 × 632 stage (2.73 MP) and 2.5×
  on the 544 × 716 stage (2.43 MP). The worst measured buffer rises from 1.90 MP to 2.73 MP
  (+44 %), with roughly +7 MB of buffer memory. It does not reach 3× on the 544 stage. Owner
  approval required.
- **A4: raise the 3× ceiling.** No evidence of a CSS DPR above 3 is available, and the ladder is
  already budget-bound, so this is not recommended. Owner decision if a future device requires it.

No task in `tasks.md` changes A2, A3 or A4. If approved, they get a separate change with their own
measurements.

## Risks and mitigations

- **A synthetic browser test can pass while a real browser misses the event.** Mitigation: the
  layered signals, the physical matrix above, and an explicit "unverified" report for every case
  not run on hardware.
- **A density event while hidden collapses the buffer.** Mitigation: the measurable-box guard in
  `handleResize`, with a dedicated test.
- **Safari's resolution query does not update on zoom.** Mitigation: `window.resize` is the primary
  Safari trigger; its zoom path is a required physical test.
- **Buffer reallocation during the reveal.** Mitigation: the clock is not reset, the tier is not
  re-resolved, and no scene code is touched; the reveal test compares the stored reading and
  timing after a mid-reveal change.
- **Duplicate signals cause repeated allocations.** Mitigation: the existing equality check; a
  test asserts no second `setPixelRatio` for an unchanged measurement.
- **The shared stage is used by more than the meter.** The watcher improves every stage, but the
  viewport callers keep their fixed tier cap, so no visual detail changes for them. Focused stage
  tests cover both paths.
- **Test or doc drift.** `docs/graphics-rendering-architecture.md` and `app/lib/graphics/README.md`
  record the resize contract; both are updated in the same change, and the Memory Bank records the
  verified facts after implementation.

## Expected files

| File | Change |
| --- | --- |
| `app/lib/graphics/surface-density.js` | New watcher module |
| `app/lib/graphics/stage.js` | Wire the watcher; add the unmeasured-box guard |
| `__tests__/graphics-surface-density.test.js` | New focused unit tests |
| `__tests__/graphics-stage-density.test.js` | New stage integration tests |
| `tests/visual/lucky-meter-a17-render-quality.spec.ts` | Extend with the synthetic density-change path |
| `docs/graphics-rendering-architecture.md` | Record the live-density contract |
| `app/lib/graphics/README.md` | Record the density watcher and its limits |
| `memory-bank/activeContext.md`, `memory-bank/techContext.md`, `memory-bank/progress.md` | Record the verified result after implementation |

No change is expected in `app/lib/lucky-meter/meter-scene.js`,
`components/LuckyMeterStage.jsx`, `components/DailyResonance.tsx`,
`app/lib/graphics-capabilities.js`, `package.json`, any asset or any palette file.

## Project structure (this feature)

```text
specs/301-lucky-meter-display-density/
├── spec.md
├── research.md
├── plan.md
├── checklists/requirements.md
└── tasks.md

app/lib/graphics/
├── surface-density.js   # new
└── stage.js             # edited

__tests__/
├── graphics-surface-density.test.js  # new
└── graphics-stage-density.test.js    # new

tests/visual/
└── lucky-meter-a17-render-quality.spec.ts  # extended
```

**Structure decision**: single Next.js application; the fix belongs in the existing shared graphics
layer, not in the page or the meter scene.

## Complexity Tracking

No constitutional violations. The new module is one file with no dependency. A simpler option — a
`window.resize` listener in `stage.js` alone — was rejected because it misses monitor moves with an
unchanged window and cannot cover Safari or a hidden tab.
