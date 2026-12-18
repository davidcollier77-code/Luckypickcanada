# Feature Specification: Keep Resonance Card rendering off the main thread

**Feature Branch**: `freebuff/dece1c60dd1c3fc86749913d`

**Created**: 2026-12-18

**Status**: Implemented and verified locally (2026-12-18); see `evidence/measurements.md`

**Input**: Owner report: on the production website, pressing Share on the completed Lucky Meter reading plays the click sound but never produces a usable preview; after roughly 45–60 seconds the page becomes unresponsive and Home cannot be reached until refresh. Spec 316 (PR #2197) is merged; this task must diagnose the remaining production failure and repair it without repeating Spec 316.

## Observed failure and measurement basis (2026-12-18)

- **Production CPU profile (headless Chromium, `https://luckypickcanada.ca/lucky-meter`, seeded saved reading, fixed date `2027-07-15`):** Share starts one uninterruptible main-thread task that ends only when the still copy finishes. `CanvasRenderingContext2D.drawImage` from the off-screen WebGL canvas accounts for ~3.2 s of sampled self time; `toBlob` callback ~0.12 s; shader/program compilation logs ~0.2 s. The rest of the task is native WebGL/render work and GPU readback.
- **Production long tasks (same seeded reading):** standard headless ~8.2 s (`maxGap` ~8.3 s); SwiftShader + 4× CPU throttle 19.4–20.9 s; SwiftShader + 8× throttle ~22.7 s. Dialog content became visible only after the long task ended; Cancel clicks at +1.5 s timed out after 5 s because the main thread was blocked.
- **Local production build (`127.0.0.1:3000`, seeded summer 15% reading):** the Share task blocked the main thread for 6.76 s. Timeline: off-screen host appended ~0.54 s after click; scene creation + still render + GPU readback + composition + `toBlob` call all ran in that single task; `drawImage` of the 1200 × 1500 WebGL canvas alone took **6.00 s**; post-readback 2D chrome composition took ~0.03 s; `toBlob` call blocked ~0.17 s before encoding completed off-thread ~0.53 s later; preview `Image.decode()` took ~0.03 s. The rAF heartbeat gap was 6.77 s.
- **Mechanism:** `createResonanceCard` → `drawProductionStill` → `scene.renderSettledFrame()` → `surface.render()` → `renderer.render(scene, camera)` and the immediate `ctx.drawImage(webglCanvas, …)` execute synchronously on the main thread. A 60 s `setTimeout`/`AbortController` cannot interrupt synchronous rendering or GPU readback; on slower devices the single task reaches the reported 45–60 s window, then the timeout handler can only run after the freeze, leaving Close/Cancel/Home unusable.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Card preparation never freezes the page (Priority: P1)

A visitor opens Share on their completed reading. The dialog and its Close/Cancel actions appear immediately and stay responsive while the card is prepared. The visitor can cancel or close during preparation, or return Home, without a refresh.

**Why this priority**: This is the production failure: a single blocking render/readback task freezes all controls and navigation.

**Independent Test**: On the production build with the saved reading seeded, start Share, observe main-thread long tasks and rAF gaps while the real WebGL still renders, click Cancel/Close during the render, and confirm the dialog closes promptly, the page remains interactive, the worker is terminated, and Home navigation succeeds without a reload.

**Acceptance Scenarios**:

1. **Given** a completed saved reading, **When** the visitor presses Share, **Then** the dialog opens promptly and the main thread stays responsive while the production still renders.
2. **Given** card preparation is still rendering, **When** the visitor presses Cancel or Close, **Then** the dialog closes promptly, outstanding worker work is terminated, and no card or host is left behind.
3. **Given** a card attempt succeeded, failed, or was cancelled, **When** the visitor uses the Home link, **Then** navigation succeeds without refreshing the page.
4. **Given** the production build is run under the reference expensive rendering scenario (software WebGL and/or CPU throttling), **When** Share is triggered, **Then** no single main-thread block comparable to the pre-fix multi-second freeze occurs.

### User Story 2 - The personalized production card is preserved (Priority: P1)

Every generated 1200 × 1500 PNG still shows the real Lucky Meter instrument and the visitor's actual saved reading: percentage and tier, lucky colour, lucky number, Little Spark message, date and seasonal edition, branding, and website address.

**Why this priority**: A fast or off-thread card that changes the artwork, composition, or personalization is not an acceptable repair.

**Independent Test**: Generate cards for at least two materially different fresh-visitor readings and compare saved PNGs and preview text with the stored result; run the existing pixel/geometry checks for the production instrument, palette strip, swatch, banner, vessel, medallion, and pointer.

**Acceptance Scenarios**:

1. **Given** a fresh visitor completes a reading, **When** they press Share, **Then** the preview shows their real 1200 × 1500 PNG and Save PNG downloads the exact same bytes.
2. **Given** two readings with different percentages, tiers, colours, numbers, and Sparks, **When** each card is generated, **Then** the card content differs accordingly and matches each stored reading.
3. **Given** the worker-rendered still is composited, **When** the existing card pixel checks run, **Then** the meter's production appearance (artwork reflection, banner, wheel, medallion, vessel, pointer, plaques, footer) is preserved.

### User Story 3 - Cancellation, retry, failures, and cleanup are reliable (Priority: P1)

Closing, cancelling, or timing out stops outstanding work as early as possible. A genuine rendering failure shows an actionable stage-specific error; Retry starts one clean attempt and can succeed. Repeated Share, close, and reopen cycles leave no stale results, leaked object URLs, orphaned hosts, or undisposed WebGL resources.

**Why this priority**: Off-main-thread work must not trade a freeze for leaked workers, stale previews, or unrecoverable errors.

**Independent Test**: Cancel while the worker is actually rendering; inject a real WebGL context loss/render failure and retry; repeat open/close cycles; inspect hosts, object URLs, worker termination, and rendered previews.

**Acceptance Scenarios**:

1. **Given** the worker is rendering the still, **When** the attempt is cancelled, timed out, or the dialog closes/unmounts, **Then** the worker is terminated, the in-flight promise settles, and late results/bitmaps are discarded and closed.
2. **Given** the production still renderer fails (for example context loss or readback failure), **When** the failure occurs, **Then** the dialog shows the matching stage-specific error with Retry and explicit Share as text, and no preview is shown.
3. **Given** a failed attempt, **When** the visitor selects Retry, **Then** exactly one fresh worker/scene attempt runs and the card can succeed normally.
4. **Given** repeated Share activations, closing, and reopening, **When** each attempt completes, **Then** there is at most one active generation, all temporary hosts and workers are released, and every preview object URL is revoked.
5. **Given** a legacy browser without OffscreenCanvas WebGL, **When** Share runs, **Then** the existing architecture-preserving main-thread still path is used with the cheaper still-mode construction and remains stage-error/cleanup safe.

### User Story 4 - Sharing behaviour stays intact (Priority: P2)

The generated PNG is previewed before the visitor chooses Share or Save. Native image sharing is offered only when genuinely supported; Save PNG is always available for a valid card; Share as text remains a separate explicit action.

**Why this priority**: Spec 316's sharing semantics are correct and must not regress while the execution strategy changes.

**Independent Test**: Run the existing supported/unsupported/capability-failure native share scenarios, Save PNG byte comparison, preview-before-actions, and explicit text-share tests on desktop and mobile projects.

**Acceptance Scenarios**:

1. **Given** a generated card on a browser that supports sharing this image file, **When** the visitor activates Share image, **Then** the same generated file is passed to native sharing.
2. **Given** a browser that does not support image sharing, **When** a card is ready, **Then** Save PNG remains available and Share image is not offered; Share as text stays separate.
3. **Given** sharing or saving fails, **When** the error is reported, **Then** the preview stays usable and no automatic text/clipboard fallback occurs.

### Edge Cases

- The prepared artwork resource is already an `HTMLImageElement` on the main thread; the worker cannot receive a DOM node, so the reflection source must be transferred as a bitmap without changing the live scene's texture. If bitmap creation or the resource fails, the still must still render with the procedural environment rather than fail the card.
- The banner lettering needs the production Cinzel face; the worker has no page DOM or preloaded document fonts. The banner texture must match the production lettering without a silent fallback font.
- OffscreenCanvas WebGL is unavailable (older Safari/Firefox) or a worker fails to load; the existing main-thread still path remains available and must still produce a real card.
- The attempt is cancelled before the worker starts, while the scene builds, during rendering, during readback, or after the result arrives but before composition.
- The overall timeout fires while the worker is blocked; the worker must be terminated so the timeout is not merely a post-freeze handler.
- `transferToImageBitmap` or `createImageBitmap` fails, the worker emits an error, returns a non-bitmap, or terminates unexpectedly; each maps to the correct existing card error stage.
- Canvas 2D composition and PNG encoding still run on the main thread; their synchronous portions must be bounded and must not recreate a long freeze.
- Hidden still-mode scene groups (result plaque, colour bar) must remain absent from the visible card and must not cost geometry/texture/shader work; empty named groups keep scene-graph expectations for tests.
- Repeated attempts, stale worker messages/bitmaps, object URL revocation, and Home navigation after failure/cancel must all stay correct.
- The production build must remain strictly below 495 MiB; the worker chunk must load under the existing same-origin CSP without adding a new dependency or service.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The production still render (`renderer.render(scene, camera)`) and WebGL readback MUST run off the main thread in a dedicated Web Worker using an `OffscreenCanvas` and the existing Three.js runtime/scene (`createCreativeSurface`/`createLuckyMeterScene` still mode), not a new renderer or substitute illustration.
- **FR-002**: The worker MUST return the rendered still to the main thread as a transferable bitmap; the main thread MUST composite it with the existing Canvas 2D chrome, layout, assets, and production fonts to produce the same 1200 × 1500 PNG.
- **FR-003**: The dedicated still mode MUST be made cheaper without changing the rendered result: in still mode build the environment once (with the prepared artwork when available, otherwise the procedural environment) instead of always building and replacing it, and skip building the hidden result plaque and colour-bar geometry/materials/textures while preserving named hidden groups and scene-graph behavior.
- **FR-004**: The worker-rendered still MUST receive the same reflection artwork and production banner lettering as the main-thread still path. The banner engraving is rendered on the main thread with the loaded production font and transferred as a bitmap; the prepared artwork is transferred as an appropriately oriented bitmap without mutating or detaching the shared live resource.
- **FR-005**: Shared graphics infrastructure (`graphics/stage.js`, `graphics-capabilities.js`, `meter-scene.js`) MUST support an OffscreenCanvas worker surface only where required for the still path, leaving the live Lucky Meter reveal, animation loop, resize/density handling, pointer wake, audio reactivity, reduced motion, and visual behavior unchanged on the main thread.
- **FR-006**: Main-thread card composition MUST yield between bounded drawing sections so controls can process input during composition; no card-preparation step may hold the main thread for an extended period. PNG encoding/finalization may remain asynchronous on the main thread through the existing `canvas.toBlob` path.
- **FR-007**: Cancellation, close/unmount, and timeout during worker rendering, scene creation, or readback MUST terminate the worker synchronously from the main thread, reject with the existing abort/timeout error semantics, discard/close any late bitmap, and leave no `[data-resonance-card-host]`, worker, listener, or resource leak.
- **FR-008**: Worker creation, module loading, scene creation, artwork readiness, state application, rendering, readback, and unexpected worker errors MUST map to the existing actionable `ResonanceCardError` codes/stages (`webgl-unavailable`, `scene-create-failed`, `context-lost`, `render-failed`, `compose-failed`, etc.) and surface the underlying detail; no silent success or endless spinner is allowed.
- **FR-009**: If OffscreenCanvas WebGL or Worker is not supported or fails capability detection, the existing main-thread still path MUST remain as a compatibility path, still using the cheaper still-mode construction and all existing typed-error/cleanup behavior.
- **FR-010**: All personalization rules from Spec 316 MUST remain: actual saved percentage/tier, lucky colour, lucky number, Little Spark, date/season, branding/URL; no fixture, demo, QA seed, or prior reading substitution; distinct readings produce distinct card content.
- **FR-011**: Sharing semantics from Spec 316 MUST remain: preview the generated PNG before actions; native image sharing only when `navigator.share` exists and `navigator.canShare({ files: [file] }) === true`; Save PNG always available; Share as text separate/explicit; no automatic clipboard/text fallback on failure.
- **FR-012**: Retry MUST start exactly one fresh attempt after a failure, and repeated Share activation or reopening MUST not run duplicate generation or show stale results.
- **FR-013**: No new dependencies, preloaders, competing renderers, browser-testing systems, paid services, or unrelated changes to the Lucky Meter reveal, audio, seasonal artwork, selection logic, or navigation.
- **FR-014**: The production build (`pnpm run build`, `.next` + `public`) MUST remain strictly below 495 MiB, and the worker must load under the existing CSP using same-origin script assets (no blob worker requirement).
- **FR-015**: Existing QA test infrastructure and hooks MUST be preserved. Browser tests that instrument the main-thread WebGL canvas for context loss/cleanup MUST be adapted to verify the worker path's real behavior (worker termination, worker-side context handling where testable, cleanup, retry) without weakening assertions. The card spec remains registered in the visual impact map; shard weights change only if measured timing justifies it.

### Key Entities

- **Saved Daily Resonance reading**: Immutable visitor result (dateKey, season, percentage, tier, event, lucky number, colour, Spark) validated into the existing card model.
- **Still render request/result**: Internal worker messages carrying width/height, framing, quality, still options (banner bitmap), prepared artwork bitmap or null, and the fully built scene state; result carries the rendered `ImageBitmap` (or typed error code/message/detail) and optional stage timings.
- **ResonanceCardError**: Existing typed error contract (`code`, `stage`, `message`, optional `cause`) mapped by `share-card-model.js` and shown by the dialog with Retry and explicit Share as text.
- **Card preview/file**: The single generated 1200 × 1500 PNG `Blob`/`File` shared by preview, native share, and Save PNG.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On the reference production build (headless Chromium, software WebGL, seeded saved reading), the longest single main-thread long task during Share preparation and the maximum rAF heartbeat gap while the still is rendering are each below 500 ms (pre-fix: 6.76 s local; 8.2–22.7 s production/throttled), and dialog visibility is no longer gated on render completion.
- **SC-002**: During a deliberately expensive still-render scenario (software WebGL and/or CPU throttling), Cancel and Close clicks complete promptly (well under 1 s) while the worker is actively rendering; the dialog closes, the worker is terminated, and Home navigation works without a refresh after cancel, close, or failure.
- **SC-003**: Stage measurements record scene creation, artwork readiness, settled-frame render, readback, main-thread composition, PNG encode, and preview decode separately for the repaired path, demonstrating that the expensive render/readback work runs off the main thread and still mode is cheaper than before.
- **SC-004**: Fresh-visitor Start → complete reading → Share → generate → preview → Save PNG passes on desktop and mobile projects with the saved PNG containing the real completed reading; at least two materially different readings produce matching distinct cards and pass all existing pixel/geometry assertions.
- **SC-005**: Cancellation during actual worker rendering, genuine worker render/context failure followed by successful Retry, repeated Share/open/close/reopen cycles, and supported/unsupported native image sharing all pass without duplicate generation, stale previews, unrevoked object URLs, orphaned hosts, or undisposed card workers.
- **SC-006**: Focused and full Vitest, TypeScript, Prettier, production build size strictly below 495 MiB, production Playwright desktop/mobile runs, and the Spec Kit pre-submit gate pass; no existing test, checker rule, threshold, or unrelated behaviour is weakened.

## Assumptions

- The production still rendering is expensive mainly because Three.js WebGL rendering and GPU→2D readback run synchronously on the main thread; moving that work to the existing Three.js scene inside a same-origin Web Worker with OffscreenCanvas is compatible with the existing graphics architecture, CSP, and build pipeline.
- Modern supported browsers (Chrome/Edge 69+, Firefox 105+, Safari 17+) support OffscreenCanvas WebGL in workers; older browsers keep the existing main-thread still path.
- Playwright/Chromium can observe worker creation/termination and messages from the main page, and can intercept/instrument the worker or use real runtime failures for the regression tests.
- Local verification uses headless Chromium with software WebGL on Node v24.22.1 while CI uses Node 26.x; no physical device, hardware GPU, or real OS share sheet is available, so physical-device claims will not be made.
