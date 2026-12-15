# Graphics Rendering Architecture

Status: current architecture, verified 2026-11-15 on Chromium 156.0.8078.4 (no hardware GPU).
Scope: this document describes how the site renders today and the contract future graphics work must
follow. It does not introduce a feature, a renderer or a WebGPU requirement.

## Layer model

The site uses the cheapest layer that can produce the effect, and every layer has a defined fallback.

| Layer | Used for | Runs on | Required fallback |
| --- | --- | --- | --- |
| CSS / DOM | Layout, gradients, shadows, keyframes, transitions, hover and focus states, the page atmosphere | Browser compositor | Static styled state; `prefers-reduced-motion` removes animation |
| Canvas 2D | Starfields, card reveal particles, maple-leaf confetti, share-card raster composition | CPU rasteriser, GPU-accelerated where available | The underlying artwork and content stay visible without the canvas |
| WebGL 1/2 | Lucky Meter physical scene, Daily Resonance meteors, lightning and fireworks (shaders, additive blending, depth-ordered far/near surfaces) | GPU or software ANGLE (SwiftShader) | Complete CSS meter (wheel, pointer, leaf, vessel, beam) plus the existing completion timer; the reading remains fully usable |
| WebGPU | Not used in production. Investigated as a future optional backend only | — | The WebGL or Canvas 2D path already covers every current effect |

WebGPU is deliberately absent from the production render path. No feature may require it, detect it as
a gate, or replace a working WebGL/Canvas 2D path with it.

## Capability selection

`app/lib/graphics-capabilities.js` is the single capability layer. It is dependency-free and follows
these rules:

- **Probe, don't assume.** Canvas 2D, WebGL, Path2D and reduced-motion support are detected lazily and
  cached for the page lifetime. Nothing touches a canvas at import time, so server rendering and the
  first paint are unaffected.
- **No identity branching.** No user-agent, vendor, GPU-model or renderer-string checks. No
  `powerPreference` hint and no `failIfMajorPerformanceCaveat`, so the browser keeps its own renderer
  choice (including software rendering) instead of being forced onto a backend.
- **One assessment, explicit refresh.** `getDeviceAssessment()` classifies the coarse hardware hints
  and shares the result with the existing profile, quality and adaptive device-state readers. It is
  cached between adaptive-plan reassessments, which are the one explicit refresh boundary.
  `saveData` remains a live policy signal, not a hardware fact.
- **Missing hints are not weakness.** A browser that hides `deviceMemory` and `hardwareConcurrency`
  reports `balanced` capability with `confidence: none`; only known values at or below 2 produce
  `constrained`.
- **Two axes.** Device capability and display demand are reported separately. Backing-store cost is
  derived from the live viewport × DPR and never rewrites the capability classification.
- **A measured surface selects density, never detail.** The 3 MP backing-store gate and the
  coarse-pointer DPR-3 gate still decide every caller that does not measure a canvas. A bounded 3D
  scene passes its own CSS size as `renderSurface`; its density is then judged on the drawing buffer
  it will actually allocate, while the complete visual composition is granted on every screen. That
  is how one instrument appears on a phone, a tablet and a desktop: only scale and buffer density
  change. Diagnostics name `canvas-surface` for a surface path, or `surface`,
  `legacy-pointer-density` and `capability` for the viewport path, and an active gate is never
  hidden.
- **Bounded work.** Pixel ratio is capped per tier, particle counts and point batches are bounded, and
  the frame governor lowers resolution and budgets before it drops an optional layer.
- **Lifecycle-aware.** Reduced motion suppresses animation, hidden documents stop work, and WebGL
  context loss is observed (and cancelled where restoration is possible) with a safe teardown.

Renderers consume the resolved profile; they do not re-implement detection or choose a vendor path.

### Device capability, display demand and render budget (spec 215)

`getDeviceAssessment()` is the one page-lifetime capability read. `getDisplayDemand()` is separate
and live: it reports the CSS viewport, DPR, backing-pixel count and a `light`/`moderate`/`heavy`/
`extreme` band. `describeRenderBudget()` combines the unchanged render profile with both retained
gates and names the active limiter. The capability layer also exposes one lazy WebGL feature report
with WebGL1, WebGL2 and scalar limits; it never requests vendor, renderer or unmasked identity
strings.

The boundary is deliberate. Capability is classified now; the actual render budget still uses the
existing conservative gates. Removing them changes visual density and GPU work, so that remains
adaptive-rendering work informed by the observational monitor.

### Surface-aware render quality (spec 278)

`resolveRenderQuality({ renderSurface })` accepts the measured CSS size of the canvas a caller is
about to draw. Without it, every rule and result above are unchanged, including the constrained
floor and the legacy gates. Only the Lucky Meter scene passes one, because it owns a bounded
instrument on every screen; the cosmic stage, the Canvas 2D surfaces and the registry keep the
viewport path.

On the surface path:

- the measured canvas selects **density only**. Every caller receives the `high` profile's full
  geometry, materials, lighting rig, shadows, shaders, particles and effects; screen category,
  pointer type, memory hints, core count and canvas size never remove an element of the composition;
- `maxPixelRatio` is the highest step of `PIXEL_RATIO_STEPS` (`1, 1.25, 1.6, 2, 2.5, 3`) that fits
  the 2.2 MP surface budget, never above the device ratio or 3. That fitted buffer is the only
  adaptation. The runtime frame monitor records frame timing without changing the drawing-buffer
  density;
- the sound response keeps its separate device-based tier (`reactiveTier`). Visual detail is complete
  everywhere, so the promotion must not amplify the same cue on a formerly balanced or constrained
  device; reduced motion still disables the response entirely;
- Save-Data, the Device Memory hint, `hardwareConcurrency` and the legacy viewport gates are **not**
  consulted for visual detail, because none of them can change what the instrument is. They select
  only the sound-response scale. The constrained profile remains the viewport-path fallback for
  callers that do not measure a canvas.

The reviewed Galaxy A17 canvas is 331 × 436 CSS px: 1.30 MP at 3×, about half the 2.53 MP screen.
Judged by the viewport it was capped at 1.6× (a 1.875× upscale) and dropped to the balanced tier,
losing two of four lights, the well's clear coat and much of the geometry. It now resolves the
complete high tier at 3×, exactly like a tablet or a desktop at their own fitted density.

The runtime resolution governor and the MSAA change remain deferred until on-device frame-time
measurements exist; this phase changes selection and density only. A zero-sized canvas returns the
caller to the viewport path. The tier is fixed when the scene is created; a later change to the
effective density refits only the drawing-buffer density to the same 2.2 MP budget.

#### Live display density (spec 301)

A content-box `ResizeObserver` reports the canvas CSS box, not the device-pixel box. Browser zoom,
an operating-system display-scale change, a window move between monitors and some fullscreen
transitions can change `window.devicePixelRatio` while that CSS box stays the same. `stage.js` now
uses `app/lib/graphics/surface-density.js`, which forwards these signals to the existing
`handleResize`:

- `ResizeObserver` with `device-pixel-content-box` where supported, plus the content-box observer;
- `window.resize`, always registered;
- the `(resolution: <dpr>dppx)` media query, re-armed after every change;
- `visibilitychange`, `pageshow`, `fullscreenchange` and `orientationchange`;
- a ratio comparison on `focus` and `pointerdown` as the last-resort check.

No signal polls or reads the canvas per frame. A canvas with no layout box is ignored, so a density
event cannot collapse the buffer; that skipped measurement stays retry-eligible on the next focus or
pointerdown even when the reported ratio is unchanged. The tier is never re-resolved: only
`maxPixelRatio` and the drawing buffer move. If the post-processing composer finishes loading
after a live density change, `runtime.js` applies the latest `stage.size` to it while keeping the
tier's `resolutionScale`. Safari does not support `device-pixel-content-box`, and its resolution
media query does not update on zoom (WebKit bug 317839), so the window resize is its primary zoom
path. Pinch zoom does not change `devicePixelRatio` and therefore does not change the buffer.

### Seasonal liquid hue contract (specs 279–280)

`createLuckyMeterScene` receives the stored reading as `state.colour`. That colour is the one source
for the pour's visible hue; no material may keep a fixed competing cast once a reading exists.

- The liquid body, surface disc, meniscus, sheen, stream, stream glow, droplet, splash and spout
  channel copy `state.colour`, with only bounded saturation and lightness adjustments.
- The receiving crystal is a lens in front of the liquid, not a separate cool filter. The bowl
  shader's `uTint` and `uTintDeep`, the polished rim's tints, `vessel-glass-rim` and the high-tier
  `vessel-rim-light` follow the selected hue as well. Before Spec 279 these kept `#DFFCFF`,
  `#9FC6FF` and `#BFE8FF`, which made every reading look aqua regardless of the selected colour.
- Three.js stores these colour components linearly. A dark hue such as Evergreen has a linear HSL
  lightness near `0.05`, so a negative lightness offset clamps it to black. Deep crystal tints are
  therefore darkened multiplicatively (`.multiplyScalar`), which preserves the hue. Surface and
  meniscus lightness lifts are small, and additive sheen opacity is lowered, so a highlight can
  brighten the liquid without replacing its colour.
- Before a reading is applied, the bowl keeps its authored cool crystal finish. The selected result
  is available from the moment it is chosen so the wheel can land on it, but the vessel's ambient
  colour is blended from the authored finish to the selected hue by the existing `state.vesselFill`:
  zero fill is exactly authored and full fill is exactly selected. The crystal tints, polished rim,
  glass rim edge, rim light and `bowl-liquid-light` all use that blend; the liquid body and stream
  remain selected-hue paths and are hidden until their fill/pour begins. This keeps the empty bowl
  neutral through anticipation, generation, landing and the pre-liquid beat without adding a timer.
  Geometry, render order, material count, light count and draw passes are unchanged; this is a
  uniform/colour update only. An explicit cleared colour, such as the local-midnight reset, restores
  the authored crystal, rim-edge, rim-light and liquid-light colours and intensities so the empty
  READY bowl cannot keep yesterday's hue. The next ordinary-motion selection seeds the current colour
  at its new target, avoiding a first-frame blend back through the cleared hue.
- `VESSEL_COLOUR_TUNING` is the single production table for the selected-hue offsets, surface and
  meniscus opacity, and liquid-light intensity. The Creative Workbench replica imports it for its
  liquid, surface, meniscus, crystal, edge and rim-light preview instead of maintaining stale literals.
  The replica also imports `VESSEL_AUTHORED_LIGHTS`, `blendVesselColour` and `blendVesselIntensity`
  from `meter-scene.js`, so its empty READY bowl is the authored crystal, its liquid and rim lights
  reuse the same distance, decay, placement and fill-follow tuning, and its fill preview follows the
  same gate instead of keeping a private copy of the blend rule or light definitions.
- A historical reading is resolved through `getPaletteForStoredColour`. An exact id + HEX match with
  a retired winter record renders the retired twelve-colour palette read-only for that reading, so
  its stored colour remains in its original chamber. A retained id with a missing HEX is necessarily
  a historical payload (new readings always store one), so it falls back to the retired record. The
  active palette is still the new twelve winter colours; retired records are never selectable or
  merged into it.

The A17 performance decision is still gated. The approved measurement plan (revision 6) requires
physical SM-A176W frame-time, p95, long-frame ratio, thermal, first-composite and Samsung Internet
evidence before a runtime resolution governor or MSAA change. No such evidence exists in this
environment, and SwiftShader/emulated Chromium results do not represent Mali-G68 performance. The
production meter exposes only `data-meter-renderer`, `data-chamber-count` and `data-chamber-ids`;
`getPerformanceDiagnostics()` remains a development Workbench surface. No governor or MSAA code was
added. See `specs/279-winter-palette-liquid-hue/evidence.md` for the exact remaining evidence.

## Renderer inventory

| Surface | Layer | Fallback behaviour |
| --- | --- | --- |
| Homepage starfield | Canvas 2D | Static night-sky artwork remains |
| Lucky Meter physical meter | Three.js, built through `createCreativeSurface` (`app/lib/lucky-meter/meter-scene.js`) | The complete CSS meter and the full result panel remain; the scene is never required for the reading |
| Daily Resonance cinematic stage | WebGL, far surface plus optional near surface (`CosmicEventStage.jsx`, `cosmic-event-engine.js`) | Static gradient glow, existing safety timer still completes the sequence |
| Lucky Card reveal | Canvas 2D | Card content and reveal remain |
| Maple-leaf confetti | Canvas 2D with `Path2D` | Confetti is omitted |
| Share card image | Raster composition | Existing share error message; no WebGL dependency |
| Page chrome and transitions | CSS / DOM | Static styled state |

The cinematic stage is the most demanding path: two transparent additive surfaces, one behind and one
in front of the interface, real depth ordering rather than simulated depth, and additive light so the
Milky Way artwork underneath is never replaced or dimmed.

## Fallback ladder

1. WebGL context and programs created → full effect.
2. WebGL unavailable, or shader/program creation fails → static stage, UI stays interactive, the
   completion timer still fires.
3. Near surface unavailable (constrained tier, failed second context, or retired by the governor) →
   far surface only; foreground points fall back to it instead of being lost.
4. Canvas 2D unavailable → no canvas layer; artwork and content remain.
5. Reduced motion → animation suppressed, static composition.
6. Context lost → effect reported and disposed, UI continues; restoration is honoured where possible.
7. WebGPU absent → no change, because nothing depends on it.

No fallback may block the visitor's result, sharing, navigation or audio.

## Image delivery is separate

AVIF is the preferred modern image format with WebP as the fallback, delivered through the existing
image pipeline (`<picture>` / source sets and the current conversion outputs). This is independent of
canvas rendering:

- Images are decoded by the browser; they are not a substitute for CSS, Canvas 2D, WebGL or WebGPU.
- Canvas/WebGL work must not assume an AVIF decode path, and image work must not change renderer
  selection.
- Do not add conversions, re-encode artwork or change fallbacks as part of graphics changes.

## Testing modes

| Mode | What it represents | Measured on this host |
| --- | --- | --- |
| Standard (`playwright.config.ts`) | The visitor's normal path: the browser chooses hardware or software | Software WebGL via SwiftShader because the host has no GPU; WebGL/WebGL2 and Canvas 2D pass |
| SwiftShader (`playwright.swiftshader.config.ts`) | Explicit software rendering for graphics investigation | ANGLE/SwiftShader renderer; WebGL/WebGL2, shader link and pixel readback pass |
| WebGPU probe | Availability reporting only | `unavailable_software`; `navigator.gpu` undefined in every tested configuration |

Rules:

- Standard is the only configuration used by required QA and CI, and the only one that speaks for
  visitor experience.
- SwiftShader never gates a pull request, never updates visual baselines and never stands in for a
  physical-GPU benchmark.
- A launch flag is not evidence. Report only what the page and the browser's feature status observed.

## Requirements for future 3D work

The architecture can support richer 3D without changing its contract. A future 3D effect (for example
more realistic fireworks or lightning) must:

- Use WebGL 2 (with a WebGL 1 or Canvas 2D fallback) for perspective, depth testing, lighting,
  instancing and particle systems; shaders live beside the existing point pipeline rather than
  duplicating context handling.
- Keep work bounded: point/particle budgets, capped pixel ratio, and quality tiers from the existing
  capability layer.
- Provide a static or simplified fallback that preserves the result and completion timing.
- Keep WebGPU optional. If it is ever added, it must sit behind the same capability interface, be
  selected from an observed adapter rather than a flag, and leave the WebGL path intact.
- Avoid forcing a renderer, vendor or backend on visitors, and avoid adding a production dependency on
  a capability the browser may not have.

Explicit non-goals for this task: no new 3D effect, no visual redesign, no migration of existing
features to GPU, no AVIF/WebP conversion change, no production WebGPU requirement.

## Change control

- Production graphics detection, selection, quality and fallbacks are preserved as implemented; a
  change requires its own feature record and evidence.
- The SwiftShader configuration is investigation-only. Its guard test pins the exact arguments and
  rejects unjustified unsafe or experimental flags.
- Re-run the graphics probe before adding a Chromium flag, and record the renderer and feature status
  with the result.

## Lit meshes and the shared scene-light bus (spec 170)

The Lucky Meter's physical scene sits beside the additive point stage. Both
share the same capability detection, quality profile, visibility pausing and
context-loss handling. The meter adds a Three.js scene family through
`createCreativeSurface`; the background ornament and the tier celebrations keep
their hand-written lit-mesh engines.

- `app/lib/gpu-math.js` — the one effect camera. Depth is authored as a
  multiplier; `depthScale()` turns it into a screen scale (`FOCAL / (BASE /
  depth)`), so authoring a single number controls apparent size, speed and
  convergence together. `composeTrs`, `normalMatrixFromMat4` and
  `orthographicMat4` back both mesh renderers. `composeTrs` ping-pongs three
  module-level scratch matrices because `multiplyMat4` may not alias its output.
- `app/lib/gpu-geometry.js` — procedural geometry only, no mesh assets. A maple
  leaf silhouette is ear-clipped and extruded through a shared bevel profile;
  the medallion is a lathe over `MEDALLION_PROFILE`. Every band owns its own
  vertices so creases stay sharp.
- `app/lib/gpu-lighting.js` — one metallic shader (two-lobe Blinn-Phong, Schlick
  Fresnel, procedural environment reflection, hemisphere ambient, ACES tone map,
  sRGB) and one additive full-screen sky-light pass. Shaders live here and
  nowhere else; renderers own only their buffers and frame state.
- `app/lib/gpu-scene-light.js` — a fixed four-light bus. The effect stage
  publishes the strongest active lights each frame; the medallion, the leaves
  and the smoke read it. This is what makes an explosion light the gold beside
  it instead of sitting on top of it as a separate flat layer.
- `app/lib/lucky-meter/meter-scene.js` draws the whole meter — medallion,
  chambers, central leaf, pointer/arm/spout, vessel, stream and beam — as one
  Three.js scene on the shared creative surface. It owns no renderer: the
  surface supplies the frame loop, quality tier, reduced motion and context-loss
  handling. The retired medallion engine is gone; the CSS meter is both the
  first paint and the permanent fallback.
- `components/lucky-meter-ornament-engine.js` is retained as a tested legacy
  ornament renderer; it is not mounted by a production route. The meter's
  background leaves are drawn by the CSS/DOM composition and the current meter
  scene, so its `ornament` counts are diagnostics rather than live visuals.
- `components/cosmic-event-engine.js` keeps the pre-existing two-surface
  (far/near) additive stage and projects every effect through the shared camera.
  It also runs the sky-light pass and owns the timeline clock: the timeline
  follows wall time so a slow frame cannot stretch the event, while the physics
  step is capped so a long frame cannot teleport particles.

`resolveRenderQuality` supplies the tier, DPR cap, particle scale, near-layer
availability, haze and spark budget, and adds `meshSegments` and
`ornament: { far, near }` to the profile. Consumers resolve their budget when
they create a surface; the hardware assessment is cached while display demand is
live. The 3 MP backing-store gate and the coarse-pointer DPR-3 gate remain in
place for callers that do not measure their own canvas, and are named by
`describeRenderBudget()`; a scene that passes `renderSurface` is judged on the
drawing buffer it allocates instead, and the report names `canvas-surface` when
that budget is the limiter.

### Observational frame monitor (spec 215)

`recordFrameSample(timestamp, source, targetFps)` is called by the existing
shared animation loop (`adaptive-frame-loop`) and by the cosmic engine's
existing frame function (`cosmic-engine`). It uses rAF timestamps, so several
loops painting one frame collapse into one sample, and samples are kept per
rendering source inside the one monitor so a fast renderer cannot hide a slower
one. A source that declares its emitted cadence is judged against that target; a
source that does not keeps the active plan's nominal target. A deliberate 45 fps
stream is therefore healthy against 45 and remains strained against 60. The
60 fps policy keeps 50/28 fps and 28/70 ms, while a 30 fps target is healthy at
25 fps or better, strained below 25 fps and critical below 14 fps, with 56/140 ms
p95 and 100 ms long-frame budgets. Status is `warming`, `healthy`, `strained`, `critical`, `paused` (the
plan intentionally asks for no frames, for example a hidden page or reduced
motion) or `idle` (the plan expects frames but the observed source stopped
delivering them). `evidence` distinguishes `measured`, `insufficient`,
`unavailable`, `paused` and `stale`, so no evidence is reported as degradation.
The monitor uses a 1.5 s window after a 2 s warm-up, 250 ms evaluation, 1 s
status hysteresis and resets for hidden pages, interrupted delivery, target
changes, plan-target changes and manual diagnostics.

It adds no frame loop, timer or listener and never changes quality, cadence or
loading. The cosmic engine's local 42/18 fps quality step remains independent.
`getPerformanceDiagnostics()` returns the active plan, the monitor snapshot and
the device assessment together; the Creative Workbench exposes it through
`window.__creativeWorkbench.getState().diagnostics`. The PR verification
report's informational performance-health block reads the same snapshot only
when runtime evidence is supplied and reports `NOT ENOUGH DATA` otherwise; it is
outside the six checker categories and never changes the PR status.

## Adaptive performance layer

`app/lib/adaptive-performance.js` sits above the capability probes and answers
what the current device and connection can actually sustain. It does not replace
`graphics-capabilities`: probes, context acquisition and the cinematic quality
tiers stay there, and the adaptive layer composes with them.

- **Measurement over labels.** Downlink and RTT decide the network class.
  `effectiveType` is only a fallback when no measurement exists, and no label is
  read as 5G or 5G Advanced because the API does not identify either reliably.
- **Missing hints mean capable.** `deviceMemory`, `hardwareConcurrency` and the
  Network Information API are privacy-reduced or absent in several browsers.
  Absence never reduces a budget, and no cookie, storage or user-agent value is
  consulted for memory.
- **One plan, one subscription.** The plan carries tier, frame rate, animation
  budget, prefetch/audio/image policies, a parallel-request limit and a release
  flag, each with a `reasons` entry naming the signal that caused it. All
  consumers share one listener set (connection, resize, visibility, motion,
  online/offline, optional heap poll) and the last unsubscribe removes it.
- **Cadence, not removal.** `createAdaptiveFrameLoop` keeps the plan's nominal
  60 fps target, resolved to an even integer-vsync cadence of the measured
  display (60/45/60/48/55 at 60/90/120/144/165 Hz), steps constrained devices to
  30 fps, stops when the page is hidden or reduced motion is preferred, and
  resumes when conditions improve. Artwork, density, interactions and features
  are unchanged.
- **Deferred loading recovers.** Prefetch waits for strong intent on a moderate
  connection and is skipped on slow/Save-Data; speculative audio is skipped under
  constraint while every playback path loads on demand. Image delivery remains
  the approved native `srcset`/`sizes` ladders; `imageQuality` is a hint for
  future derivatives, not a rewrite of asserted markup.
- **Bounded memory.** `registerReleasableResource` runs best-effort releases once
  per pressure episode (for example unloading idle decoded audio) and never
  interrupts an active sound.

### Frame cadence (spec 281)

`app/lib/frame-cadence.js` resolves the plan's nominal target against the measured
display refresh. The divisor carries a 6% stability margin,
`ceil((refresh / target) × (1 − 0.06))`, and the emitted cadence is
`min(target, refresh / divisor)`, so an estimate a few percent above a divisor
boundary cannot step up and halve the cadence: a 60 fps plan paints 60 fps at 60
and 120 Hz, 45 at 90 Hz, 48 at 144 Hz and 55 at 165 Hz. A constrained 30 fps plan
paints 30/30/30/28.8/27.5. An uncommon 75 or 100 Hz panel resolves to 37.5 or 50 fps;
the even cadence is deliberate. The 60 fps path no longer uses a zero interval. The
refresh rate is estimated from rAF timestamp deltas with a lower-quartile interval,
so a dropped callback does not look like a faster panel, and snaps to the nearest
common rate within 8%, which absorbs whole-millisecond timestamp quantization
(60 Hz measures as 62.5 Hz) and ordinary jitter while leaving a steady 180 Hz
stream unsnapped at divisor 3 / 60 fps; fewer than four samples uses the nominal
target. The loop passes the paint timestamp and a
`{ delta, fps, refreshRate, divisor }` descriptor to the draw callback. The five
per-frame Canvas 2D surfaces scale their increments by `frameStepScale(delta)`,
preserving their authored 60 fps speed at 45/48/55 fps. The monitor records the emitted cadence per source, and the
`DailyResonance` storyboard keeps its elapsed-time values and timer-owned
completion while committing React state only when that cadence is due. The high
tier, 3x density, MSAA, materials, lights, geometry and artwork are unchanged; 2x
remains the first resolution fallback and 1.6x the lower fallback.

`docs/graphics-rendering-architecture.md` remains the rendering contract;
`specs/180-adaptive-performance-rendering/` holds the adaptive layer's
specification, plan, tasks and evidence, and `specs/281-adaptive-frame-cadence/`
holds this cadence work.

## Resource-readiness hub

`app/lib/resource-readiness.js` coordinates preparation for the experiences that
sit on top of these renderers. It is not a renderer and not a second adaptive
layer: it reads the existing plan and uses its parallel-request limit, prefetch
policy, audio policy and release registry.

- **Registration contract.** An experience declares its `id`, `version`, routes,
  dependencies and ordered resources. A resource is `{ kind, url | route,
  prepare? }`; the built-in adapters are `image` (load + decode), `code` (the Next
  router's prefetch) and `audio` (the existing Howler/Web Audio prepare function).
  A future Canvas, WebGL or WebGPU renderer registers its own adapter kind through
  `registerResourceAdapter`; no renderer migration is required today.
- **Preparation only.** The hub never plays a sound, draws a frame or runs
  business logic. Preparing audio does not unlock or start it; the activation
  path still owns autoplay rules.
- **Truthful readiness.** Resources report `fetched`, `initialized`, `ready`,
  `failed` or `skipped`, and an experience is ready only when its required
  resources are. A missing dependency, a cycle or a failed resource fails safely
  and can be retried without repeating ready work. A `skipped` resource is a
  policy decision, not a permanent cache entry: visitor-state skips such as the
  current route and plan-dependent audio skips are re-evaluated on the next
  preparation. A reported failure backs off briefly so intent events cannot
  issue a request per event; an explicit retry clears the backoff.
- **Bounded and deduplicated.** One URL shared by several experiences makes one
  request. Concurrency is `min(plan.maxParallelRequests, 3)`; queued background
  work pauses during an active reveal/cinematic, a hidden page or Save-Data and
  resumes through the shared plan subscription. Current-route and homepage
  preparation start only after `load` plus a quiet window measured from the last
  largest-contentful-paint and resource entries, so no hub request or main-thread
  work lands inside the load/LCP window; heavy assets (`background: false`) wait
  for the route or for intent. A committed caller that arrives while a background
  run is still in flight triggers one follow-up run at the higher priority, so
  the deferred heavy assets are prepared for that caller rather than inherited as
  a partial background result.
- **Caching.** The hub warms the exact URLs used in markup, so the existing
  immutable `Cache-Control` responses are reused. No service worker, storage
  layer or cache-busting query string is added, and nothing promises permanent
  retention: the browser may evict any entry.

`specs/186-resource-readiness-hub/` holds this hub's specification, plan, tasks
and evidence.

## Graphics and audio development layer (spec 193)

The site has a complete creative development layer for cinematic, realistic and
gaming-quality work. It is additive: no current artwork, sequence, timing or
sound changes, and the toolkit draws nothing unless a commissioned feature asks
it to. It is also automatic: a feature describes what it needs and the layer
selects the technology, derives the resources and hands preparation to the
existing readiness hub.

### Technology selection, not a single engine

`app/lib/graphics/technologies.js` is the selector. A descriptor declares
`dimension`, `renderer`, `postProcessing`, `particles`, `timeline` and `audio`;
the selector resolves the render technology from the shared capability probes and
the adaptive tier:

- `renderer: 'webgl'` means an existing hand-written engine keeps its frames.
  The Lucky Meter's tier celebrations stay on their hand-written WebGL engine.
  The physical meter is one Three.js scene registered as `lucky-meter` with
  `renderer: 'three'`, `dimension: '3d'`, particles and no post-processing.
  Its complete CSS meter is both the first paint and the permanent fallback.
- 3D or post-processing with WebGL available selects `three` (fallbacks Canvas 2D,
  then DOM). Without WebGL it resolves to Canvas 2D or DOM.
- A 2D particle layer selects the managed Canvas 2D surface.
- Atmosphere with no canvas need stays CSS/DOM.
- Reduced motion selects no motion technology but never downgrades the renderer;
  a timeline chooses GSAP, otherwise CSS.

Selection is deterministic and side-effect free, so an experience can render the
resolved plan in SSR-safe tests and on the server without touching a canvas.

### Automatic discovery and preparation

`app/lib/graphics/experiences.js` is the single registry of visual/audio
experiences. `creativeResourcesFor()` derives the readiness resources from a
descriptor: engine chunks, texture and model preflights, and audio prepare
functions. The manifest spreads that derived list into the experience's
registration, and `installCreativeExperiences()` installs the adapters and
registers any future visual experience that has no manifest entry.

The adapters extend the existing hub through its documented
`registerResourceAdapter` contract — no second preloader, scheduler, cache or
memory detector:

- `module` warms a heavy chunk through literal dynamic imports in
  `engine-chunks.js` (Three.js, GSAP, canvas-confetti, Howler) so nothing is
  executed and no chunk is downloaded until an experience asks for it.
- `texture` fetches and decodes into an `ImageBitmap` (or an `Image` fallback)
  with an explicit `dispose()`.
- `model` preflights a glTF/GLB into the HTTP cache; parsing stays lazy through
  `assets.js`.

Preparation inherits every hub guarantee: deduplication by kind + target +
version, `min(plan.maxParallelRequests, 3)` concurrency, pause for an active
experience or hidden page, Save-Data and slow-connection skips, a post-settle
start window, one automatic retry, truthful `fetched`/`initialized`/`ready`/
`failed`/`skipped` states and re-evaluated policy skips. The hub still never
plays a sound, draws a frame or runs business logic.

### Creative capability surface

| Module | Capability |
| --- | --- |
| `stage.js` | Lazy budgeted Three.js stage: scene, perspective camera, resize, reduced motion, context loss/restore, teardown |
| `effects.js` | Tiered composer: SMAA in linear space, HDR bloom, ACES + sRGB `OutputPass` last; runtime bloom tuning; `null` on failure |
| `materials.js` | Gold, enamel, glass and emissive presets; transmission and clear-coat only on the high tier |
| `lighting.js` | Tiered hemisphere/key/rim/fill rig with wall-time event pulses |
| `particles.js` | Seeded, bounded GPU point field with intensity control |
| `timeline.js` | Lazy GSAP timelines; reduced motion applies the final state without frames |
| `canvas-surface.js` | Managed Canvas 2D: capped DPR, adaptive frames, resize, context restore, clean teardown |
| `audio-sync.js` | Named sound cues bound to timeline positions, played once, never after teardown |
| `assets.js` / `resources.js` | Lazy glTF loading and best-effort GPU disposal |
| `runtime.js` | `createCreativeSurface()` — the automatic entry point returning one lifecycle for every renderer |
| `components/graphics/CreativeSurface.jsx` | React wrapper that builds, starts and disposes the selected surface |
| `app/lib/use-creative-experience.js` | React binding that resolves the plan and prepares the experience automatically |
| `examples/golden-motes.js` | Runnable worked example (not mounted) |
| `audio-reactivity.js` | Shared analyser on the existing Howler mix; smoothed envelope bound to lights, particles and numeric values |
| `workbench.js`, `workbench-runtime.js`, `components/graphics/CreativeWorkbench.jsx` | Development-only visual-QA sandbox with deterministic scenes and an inspection API |

### Integration of existing experiences

The Lucky Meter, its dimensional meter surface and the Lucky Card Reveal now
declare their renderer and cues in the registry. Their resources — including the
Lucky Meter sound set, the meter's Three.js chunk, the reveal sparkle, applause
and confetti pop, and the confetti chunk — are derived and prepared by the hub;
the components call `useCreativeExperience` and nothing about their artwork,
timing, playback or fallback changed. The Crystal
Ball, Lucky Map and Lucky Number Generator declare their capabilities the same
way. New features use `CreativeSurface` and the registry, so they get the same
budgets, lazy loading, cleanup and recovery without a new registration.

### Preserved contract

WebGL is still the render path, WebGPU stays probe-only and optional, the browser
still chooses its backend (no vendor branching, no `powerPreference`, no
`failIfMajorPerformanceCaveat`), and every effect keeps a static or Canvas 2D
fallback for a `null` stage. The build budget stays strictly below 495 MiB. The
engine chunks (Three.js, GSAP, confetti, Howler) exist only as async chunks
recorded in `react-loadable-manifest.json`; no page's initial JavaScript includes
them, and they are requested only when a descriptor asks for that chunk.

`specs/193-graphics-development-toolkit/` holds this toolkit's specification,
plan, research, tasks and evidence; `app/lib/graphics/README.md` is the usage
guide.

## React/DOM animation (Motion)

Motion 14 (`motion`, imported from `motion/react`) is the site's React/DOM
animation runtime. It is a presentation layer, not a renderer: Three.js keeps
the 3D scene, GSAP keeps complex cinematic timelines, Canvas 2D and the existing
WebGL engines keep their frames, and the existing Howler/Web Audio path keeps
sound-cue coordination. Motion adds no frame loop, scheduler, event bus,
resource loader or adaptive-performance system.

`app/lib/motion.js` is the shared contract:

- **Tokens.** `MOTION_DURATION`, `MOTION_EASE`, `MOTION_STAGGER` and
  `MOTION_TRANSITION` give every experience one timing and easing vocabulary.
  Each experience still chooses its own rhythm within it.
- **Validated transitions.** `resolveMotionTransition()` replaces a missing
  duration with `MOTION_DEFAULT_DURATION` (0.45 s) and rejects a supplied value
  that is not a finite, non-negative number. A shared helper can therefore never
  silently produce `duration: undefined`.
- **Reduced motion.** `useReducedMotionPreference()` normalises Motion's
  `null`-before-measurement value to `false`, matching the site's existing first
  paint. `entranceMotion()`, `exitMotion()` and `staggerVariants()` collapse to
  an immediate final state (duration and delay `0`, no spring, `initial: false`)
  when the preference is set. The visitor's OS preference is honoured without a
  second `matchMedia` probe.
- **Variants and controls.** `staggerVariants()` provides one parent/child
  stagger rhythm; components keep using Motion's `useAnimate`, `AnimatePresence`
  and component controls for their own sequences.
- **Sequence mirroring.** `useSequencePhase()` mirrors a shared sequence's phase
  into React state for presentation. It never advances the sequence.

### One timing authority

`app/lib/motion-sequence.js` is the explicit bridge between Motion and the
cinematic layer. A sequence has exactly one authoritative source of timing and
phase progression:

- The Lucky Meter reports milestones from its approved storyboard
  (`app/lib/lucky-meter/storyboard.js`) through
  `app/lib/lucky-meter/motion-presentation.js`. That storyboard already times
  the wheel, percentage, pour, transfer, message, celebration, Spark and dock;
  Motion only presents the corresponding interface phase.
- An experience that already owns a GSAP timeline binds it with
  `sequence.bindTimeline(timeline, milestones)`. The timeline keeps the clock;
  the bridge attaches `call()` callbacks at explicit positions so the DOM reacts
  to cinematic milestones. It works with the `createMotionTimeline()` wrapper and
  a raw GSAP timeline because both expose `call(callback, position)`.
- Any other experience maps its existing phase state to `sequence.enter()`.

The bridge starts no timer and no loop. `resolveMilestonePhase()` answers which
milestone is current for a timeline position without mutating anything.

### Animation ownership

Every animated target property has one owner, and `sequence.claim()` refuses a
second owner for the same `target.property`. The office rule is:

| Animated thing | Owner | Why |
| --- | --- | --- |
| Interface reveals, panels, overlays, dock arrival, result presentation | Motion | React/DOM presentation |
| Cinematic timelines, the meter's storyboard choreography and long multi-step sequences | GSAP / the storyboard | Existing complex choreography |
| The Lucky Meter's wheel, chambers, pour, beam, number plane and camera | Three.js (`meter-scene.js`) | Scene and GPU resource ownership |
| Daily Resonance meteors, lightning, fireworks | Existing WebGL engine (`cosmic-event-engine.js`) | Its own frames and quality governor |
| Starfields, confetti, canvas particles | Existing Canvas 2D surfaces | Their own frame loop |
| Sound cues and envelope | Existing audio modules and `audio-sync.js` | It is the source of sound-cue coordination |
| Lucky Map artwork and province-marker transforms | Existing CSS map | Preserve map rendering and its hover/focus transforms |
| The meter's Start-slot opacity | Existing CSS transition | Already owned; Motion must not duplicate it |
| The meter tier sentence and Spark typing | `LuckyMeterMessage` / `LuckyMeterSkyWriting` | Their authored character clocks |

A component must not animate a CSS property that an existing keyframe or
transition already drives. Where a working authored animation exists (the
reveal's number balls and result cards, the Crystal Ball's fortune-panel
entrance, the map marker transforms), it stays with its current owner.

### Experience integration and audit

| Experience | Motion owns | Preserved ownership |
| --- | --- | --- |
| Lucky Meter (`components/DailyResonance.tsx`) | Result readout and tier plate settling in, Home/countdown dock arrival, the `data-motion-phase` interface progression | Three.js meter scene, cinematic WebGL stage, storyboard timings, audio, persistence, fallbacks, reduced motion |
| Crystal Ball (`app/components/CrystalBall/CrystalBall.tsx`) | Reading block entrance, follow-up prompt/panel/answer transitions, interface phases | Greeting and reading character typing, ball artwork/glow CSS, audio, daily allowance |
| Paid Lucky Reveal (`app/lucky-reveal-popup.js`) | Overlay fade and dialog entrance | Authored number/card/shimmer/glow CSS, confetti celebration, applause, share |
| Gift delivery (`app/reveal/[revealId]/page.tsx`) | Gift banner slide/fade and dismissal | Reveal popup, verification, email state |
| Lucky Card Reveal (`app/lucky-card-reveal.js`) | The existing one-shot entrances, the shared safe charging transition, the interface phase mirror | The `useAnimate` card timeline, canvas particles, audio, tier presentation |
| Lucky Map (`app/lucky-map-of-canada/lucky-map-of-canada.js`) | Province panel entrance, story-form modal entrance/exit, interface phases | The Canada artwork, province markers, marker hover/focus transforms, pagination and sharing |

Audit of the remaining interfaces: the homepage hero, navigation, static
sections, FAQ, footer, checkout modal and Turnstile field keep their CSS. They
are either server-rendered, already transitioned by CSS, or have no state
transition Motion would genuinely improve; adding Motion there would add a
client component or a duplicate driver for no visitor benefit. Future
experiences should use this contract rather than inventing a local rhythm.

### Governance note

`AGENTS.md` still names the `framer-motion` package under "Animation and
image-delivery standards", while `package.json` declares `motion` 14 and every
import uses `motion/react`. `AGENTS.md` is protected governance and was not
edited by this work; aligning that wording needs its own authorized governance
change. The runtime contract above is the current, installed behaviour.

### Spec record

`specs/244-motion-orchestration/` holds the specification, plan, tasks and
verification for this integration. No dependency, renderer, baseline or
governance file changed.
