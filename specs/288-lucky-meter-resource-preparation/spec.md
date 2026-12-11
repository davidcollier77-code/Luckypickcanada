# Feature Specification: Lucky Meter resource preparation

**Feature Branch**: `freebuff/e98d6a2f5e27d7fc443546f5`

**Created**: 2026-12-11

**Status**: Approved for implementation

**Input**: Owner direction: improve Lucky Meter mobile performance through one coordinated implementation covering audio loading, responsive image preparation, duplicate artwork decoding and truthful resource readiness, while preserving the complete visual and audio experience. Deliver one preparation period at the homepage press, preserve every sound and visual, and use the existing resource-readiness, graphics, manifest and audio systems.

## Context

The December 10 mobile PageSpeed audit of `/lucky-meter` returned 53. The investigation that followed measured the production site and found four related preparation defects:

1. The Lucky Meter's six opening cues are created with Howler's eager preload, so their bytes start moving as soon as the set exists inside the destination document's load window, and readiness is reported when the Howlers are constructed rather than when the audio is decoded.
2. The readiness manifest registers only the 640 w night-sky derivative. `imageIdentity` treats every width as the same image, so a phone that displays the 1400 w file is reported ready for a file it will never use, and the prepared bytes are wasted.
3. The readiness hub already fetches and decodes the reference artwork, and the Three.js scene fetches and decodes the same file again through `TextureLoader`.
4. `DailyResonance` unloads the shared Howl set on unmount while the hub keeps a READY snapshot, so readiness can be stale on the next visit.

This feature fixes those four defects as one change. It does not change renderer quality, resolution, particle counts, lighting, reflections, animation cadence, cue mix, cue volume, cue sequence or cue timing.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - One preparation period at the homepage press (Priority: P1)

A visitor on the homepage presses "Check Luck Generator". While the client navigation runs, the site prepares everything the Lucky Meter needs - route bundle, Three.js engine, the night sky at the derivative the device will display, the reference artwork and the opening sounds. When the arrival appears and the visitor presses Start, no additional loading state appears and no preparation wait is added.

**Why this priority**: This is the owner's first overriding requirement and the largest perceived-performance risk. A second wait at Start would be a visible regression.

**Independent Test**: Open the homepage on a phone-shaped context, press the Lucky Meter link, and record every Lucky Meter asset request. All preparation requests must begin from the press, not from a second stage after Start. Start must remain clickable as soon as the authored arrival ends.

**Acceptance Scenarios**:

1. **Given** a hydrated homepage, **When** the visitor presses the Lucky Meter control, **Then** the route bundle, engine chunk, night sky, artwork and opening audio are prepared through the existing readiness hub while the route loads.
2. **Given** a prepared Lucky Meter, **When** the arrival ends, **Then** Start appears on the authored schedule with no additional loading indicator, modal or delay.
3. **Given** a direct visit to `/lucky-meter` with no press, **When** the document loads, **Then** the opening audio does not begin loading inside the document-load window; it is prepared through the hub after the page settles.
4. **Given** a Save-Data or slow connection, **When** the visitor opens the homepage, **Then** the existing adaptive policy still decides whether speculative preparation may run.

---

### User Story 2 - The prepared sky matches the displayed sky (Priority: P2)

A visitor on a high-density phone receives the night-sky derivative the browser actually selects for the screen, so preparation is not spent on a file the device will never display and readiness is not reported for a different file.

**Why this priority**: The sky is the largest image on the route and the current 640 w registration is provably wrong on the reviewed Galaxy A17 class of device.

**Independent Test**: Load `/lucky-meter` in a 360 x 780, device pixel ratio 3 context and compare the prepared derivative with the element's `currentSrc`.

**Acceptance Scenarios**:

1. **Given** a 360 CSS px viewport at device pixel ratio 3, **When** the hub prepares the night sky, **Then** it prepares the 1400 w derivative, which is the one the page displays.
2. **Given** a desktop viewport at device pixel ratio 1, **When** the hub prepares the night sky, **Then** it prepares the same derivative the browser selects for that viewport.
3. **Given** that a derivative of the same artwork is already loaded at an equal or larger width, **When** the hub prepares the image, **Then** it reuses the loaded derivative instead of downloading a second copy.
4. **Given** that only a smaller derivative is loaded, **When** the hub prepares the image, **Then** it does not report readiness for the smaller file; it prepares the selected derivative.

---

### User Story 3 - The scene reuses the prepared artwork (Priority: P3)

The Three.js meter uses the artwork bitmap the readiness hub already fetched and decoded. The visitor sees the same reflections and the same texture quality, with one fetch and one decode instead of two.

**Why this priority**: The duplicate is measurable and cheap to remove, and it delays the scene's environment rebuild on every visit.

**Independent Test**: Record the artwork requests during a Lucky Meter visit and count how many times the file is fetched or decoded.

**Acceptance Scenarios**:

1. **Given** a prepared artwork bitmap, **When** the scene builds its reflection environment, **Then** it creates the texture from that bitmap without another network request or decode.
2. **Given** that the artwork is not prepared or preparation failed, **When** the scene builds, **Then** it keeps the existing `TextureLoader` path so the reflection source is never lost.
3. **Given** a constrained or reduced-motion scene, **When** it builds, **Then** it still skips the artwork exactly as it does today.

---

### User Story 4 - Readiness means the sound is ready (Priority: P2)

The readiness report for Lucky Meter audio is true: a cue is ready only after its file has loaded and decoded. Leaving the route releases the sound set, and the hub does not keep reporting it ready.

**Why this priority**: The single preparation period depends on knowing when preparation is genuinely finished. A false READY hides the remaining work and can let a cue start late.

**Independent Test**: Prepare the audio through the hub, confirm the promise resolves only after every requested cue reports loaded, release the set, and confirm the hub reports the resource as not prepared.

**Acceptance Scenarios**:

1. **Given** an unprepared Lucky Meter, **When** its audio resource is prepared, **Then** the readiness state becomes ready only after every requested cue reports loaded, and a failed cue is reported as a failure rather than a ready resource.
2. **Given** a prepared sound set, **When** the visitor leaves the route and the set is unloaded, **Then** the hub no longer reports that audio resource as ready.
3. **Given** a visit that returns to the route, **When** the hub prepares again, **Then** it prepares the unloaded set again and reports its real state.
4. **Given** a cue that is still loading when Start is pressed, **Then** the visual storyboard is never blocked, and the existing cue schedule still owns playback.

### Edge Cases

- A browser without `createImageBitmap` keeps the decoded HTML image path for textures.
- A browser where `createImageBitmap` rejects the orientation option keeps the HTML image path and its normal orientation.
- A browser that reports a different derivative from the computed one is believed: readiness is recorded for the file it actually loaded.
- A `srcset` resource with no width descriptors, or a viewport-dependent `sizes` this feature does not model, falls back to the browser's own selection and records `currentSrc`.
- Audio that fails to load or times out is reported as failed after the existing retry, never as ready.
- The shared sound set is unloaded on route unmount, at local midnight and in tests; each release invalidates the hub record.
- Reduced motion still skips the artwork and the arrival cue exactly as it does today.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Lucky Meter opening cues MUST NOT start loading when the shared sound set is constructed. Construction MUST remain fetch-free.
- **FR-002**: The existing Resource-Readiness Hub MUST own Lucky Meter audio preparation. A prepared audio resource MUST resolve only after every requested cue has loaded and decoded.
- **FR-003**: The homepage press and hover/focus intent path MUST remain the trigger that prepares the Lucky Meter during navigation. No artwork, copy or navigation delay may be added to the press.
- **FR-004**: Start MUST NOT present a second loading screen, spinner or blocking wait. The authored arrival and the authored cue schedule MUST keep their exact durations.
- **FR-005**: Every Lucky Meter cue source, authored volume, rate, layer, delay, fade, sequence and synchronization MUST remain unchanged.
- **FR-006**: The browser's existing autoplay restrictions MUST keep their current behaviour: preparation never unlocks or plays; the homepage press still unlocks the shared context.
- **FR-007**: The night-sky registration MUST describe the responsive candidate set and MUST prepare the derivative the browser selects for the current viewport and device pixel ratio, including a high-density phone.
- **FR-008**: Responsive image reuse MUST require a loaded derivative at least as wide as the one the experience needs. A smaller loaded derivative MUST NOT be reported as prepared.
- **FR-009**: The shared artwork bitmap the hub prepared MUST be usable by the Three.js scene without a second fetch or decode, at the same intrinsic resolution, colour space and orientation.
- **FR-010**: When the prepared bitmap is unavailable, the scene MUST keep its existing texture-loading path.
- **FR-011**: Releasing the shared sound set MUST invalidate the hub's prepared audio record so a later preparation reports the truth.
- **FR-012**: No renderer quality, resolution, device pixel ratio, particle count, layer, light, reflection, material, animation cadence, visual effect or artwork may be reduced.
- **FR-013**: The change MUST use the existing hub, graphics registry, manifest and audio module. No second preloader, registry, renderer or audio system may be introduced.
- **FR-014**: Non-visual diagnostic state for the prepared audio MUST be available on the route for verification, without adding visible UI.

### Key Entities

- **Prepared resource**: One registered asset with a kind, an identity, a real readiness state, an optional retained payload and a byte weight.
- **Responsive image candidate**: One URL, its intrinsic width and the identity of the artwork it belongs to.
- **Sound cue**: A named recording with an authored volume, loaded through the shared Howler set and released with it.
- **Artwork bitmap**: The decoded reference image the hub retains for the renderer, with an orientation and an owner.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On a 360 x 780, device pixel ratio 3 context, the sky request that the hub prepares is the 1400 w derivative, and it matches the page's `currentSrc`.
- **SC-002**: A visit requests the reference artwork exactly once for preparation and zero additional times from the scene.
- **SC-003**: The Lucky Meter preparation begins from the homepage press: all four heavy resource classes have a request before the destination document commits.
- **SC-004**: No Lucky Meter audio request starts during the direct route's document-load window; on a direct visit, preparation follows the page settling.
- **SC-005**: Audio readiness reaches ready only after all six opening cues report loaded; a released set is no longer reported ready.
- **SC-006**: The measured `data-arrival-ready-ms` is not worse than the recorded baseline (1,084 ms from the homepage press and 1,031 ms direct, Chromium software rendering), and Start appears on the unchanged 6,300 ms gate.
- **SC-007**: The complete visual and audio experience is unchanged: the same scene, artwork, reflections, particles, lights, cadence, cue set, mix and timing.

## Assumptions

- The production assets and their byte sizes are the ones measured during the investigation: sky 61,326 / 164,418 / 390,334 bytes and artwork 80,935 bytes.
- The reviewed device class is the Samsung Galaxy A17 5G at 360 x 780 CSS px and device pixel ratio 3. No physical device is available in this environment; emulation verifies selection, not hardware frame time.
- The existing adaptive plan continues to decide whether speculative preparation runs on Save-Data or slow connections.
- The existing arrival, cue schedule and celebration timings are authoritative and are not retimed.
- The published PageSpeed score of 53 is a historical reference, not a target this feature promises to reproduce.

## Out of Scope

- Renderer tier, density, MSAA, material, light, particle and effect changes.
- Audio re-encoding, level changes or cue changes.
- Caching headers, Cloudflare configuration and unrelated homepage optimisation.
- Any second preloader, renderer, registry or audio system.
