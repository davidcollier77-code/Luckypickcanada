# Feature Specification: Prepared Lucky Meter entry

**Feature Branch**: `freebuff/505f0a2135003a2dc2c35586`

**Created**: 2026-12-13

**Status**: Approved and implemented on this branch. The baseline below was measured before any production file changed. The owner extended the scope to the complete reading: Start, reveal, celebration and finale.

**Input**: Owner direction: make the Lucky Meter entry seamless and premium. Preparation starts on the homepage Lucky Meter press and continues through navigation. A full-screen transition covers the entry while the complete experience is prepared, then the meter is revealed. Use the existing Resource-Readiness Hub, graphics registry, engine chunks and audio module. Prepare the 3D meter, arrival leaves, aurora, celebration effects and sound. Report real readiness only. Respect memory, network, decoding and main-thread limits. Do not change the meter, its artwork, timing, lighting, particles, audio or selection behaviour, and do not include the separate Spec 295 canvas-density work.

## Context

The Lucky Meter already prepares part of its experience at the homepage press. The delegated intent listener in `components/ResourceReadiness.jsx` starts `prepareExperience('lucky-meter')`, and the route, the night sky, the Three.js chunk, the reflection artwork and the six opening cues are prepared through `app/lib/resource-readiness.js`.

Three gaps remain.

1. **The celebration work is not prepared.** `CosmicEventStage` and `LuckyMeterSkyWriting` are `next/dynamic` imports mounted only after Start. Their chunks are requested after the visitor commits, so the celebration engine and the finale writer can still be arriving when they are due.
2. **The arrival hides one element at a time.** The destination document paints the night sky and the server-rendered CSS meter immediately, but `[data-arrival-pending='true']` hides the stage and the leaves until both renderers report ready. The visitor can see the page assembling: sky, then a gap, then the complete meter. Nothing hides the whole entry while it is prepared.
3. **There is no honest entry readiness.** Nothing shows what is prepared before entry, and nothing can hold the first visible frame until the complete composition is ready. `data-arrival-ready-ms` measures mount-to-reveal inside the destination only.

This feature adds one entry transition and one readiness gate on top of the existing systems. It does not add a preloader, resource registry, renderer or loading system.

## Scope boundaries

In scope:

- One full-screen entry transition, started by the homepage Lucky Meter press.
- Prepared resources for the complete Lucky Meter experience, through the existing hub and registry.
- Real readiness reporting for that transition.
- Failure handling, reduced motion, responsive layout and accessibility for the transition.
- Measurement and evidence for cold entry and repeat entry.

Out of scope:

- Any change to the 3D meter, its geometry, materials, textures, lights, particles, reflections, artwork, camera or render tier.
- Any change to the arrival storyboard, leaf composition, aurora visuals, celebration effects, reveal timing, audio sources, volumes, mix, cue schedule or selection behaviour.
- The separate Spec 295 canvas-density optimisation. Canvas density, DPR caps, MSAA and the render-surface budget are untouched.
- A new preloader, resource registry, renderer, frame loop, audio system or cache.
- A minimum display duration, an invented percentage or a timer that stands in for readiness.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The press opens one seamless transition (Priority: P1)

A visitor on the homepage presses "Check Luck Generator". The press is acknowledged at once. A full-screen transition in the Lucky Pick Canada identity appears while the route is prepared, covers the navigation and the destination's own setup, and then fades into the complete Lucky Meter. The visitor never sees the sky, the CSS meter, the 3D canvas or the leaf pile appear one by one.

**Why this priority**: This is the owner's main requirement. Entry is the first impression of the whole experience.

**Independent Test**: On a fresh browser context at 390 × 844, press the homepage Lucky Meter control. Exactly one full-screen transition appears, with the required wording, and the first visible Lucky Meter frame is the complete resting composition. The transition is never shown on a direct visit.

**Acceptance Scenarios**:

1. **Given** a hydrated homepage, **When** the visitor presses the Lucky Meter control, **Then** the transition is committed in the same gesture and the hub preparation starts before the destination document commits.
2. **Given** a prepared route, **When** the complete meter and the resting leaves are ready, **Then** the destination reveals them underneath the transition and the transition fades out.
3. **Given** a direct visit to `/lucky-meter`, **When** the document loads, **Then** no entry transition is shown; the existing arrival gate behaves exactly as it does today.
4. **Given** that the visitor leaves the route or opens a modified link, **When** the navigation does not happen, **Then** the transition ends and the homepage is usable again.

---

### User Story 2 - The complete experience is prepared, not part of it (Priority: P1)

Before the transition ends, the experience has prepared the route, the night sky the device paints, the Three.js engine, the reflection artwork, the celebration engine, the finale writer and the sound set the tier permits. On repeat entry, the browser cache and the retained hub records are reused and the transition is short.

**Why this priority**: The transition must not end on a partially prepared experience and then reveal work later.

**Independent Test**: Record every Lucky Meter request and hub state during a cold press entry. Every gated resource is requested after the press and settles before the transition ends, or is reported skipped, failed or not requested by policy.

**Acceptance Scenarios**:

1. **Given** a capable connection, **When** the visitor presses the control, **Then** the route, sky, Three.js chunk, artwork, celebration chunk, finale chunk and sound set are prepared through the existing hub.
2. **Given** a constrained device, Save-Data or a slow connection, **When** the visitor presses, **Then** the opening cues and the finale cue are prepared and the event-family cues stay deferred to Start, so no large decode competes with the entry.
3. **Given** a resource that is skipped by policy, **When** the transition computes readiness, **Then** the skipped resource is treated as settled and never reported as ready.
4. **Given** a repeat entry in the same document, **When** the visitor presses again, **Then** ready hub records and cached chunks are reused and only the released audio is prepared again.

---

### User Story 3 - Progress reflects real preparation (Priority: P2)

The transition shows a polished circular indicator. Its filled length is the share of gated resources that have actually settled. When readiness cannot be measured reliably, it shows an elegant indeterminate indicator instead. It never shows an invented percentage, a countdown or a timer-driven fill.

**Why this priority**: An honest indicator is the difference between a premium transition and a fake loading bar.

**Independent Test**: Hold one resource's request open and observe the indicator. The arc stops at the real settled share and does not advance on its own. Release the request and the arc advances. With the hub unavailable, the indicator is indeterminate.

**Acceptance Scenarios**:

1. **Given** a hub snapshot with seven gated resources and three settled, **When** the transition renders, **Then** the arc shows three sevenths and no numeric percentage is shown.
2. **Given** no reliable snapshot, **When** the transition renders, **Then** the indicator is indeterminate.
3. **Given** that preparation ends sooner than the first paint, **When** the visitor returns, **Then** no minimum duration is imposed and no invented wait appears.

---

### User Story 4 - Failure never traps the visitor (Priority: P2)

A missing, blocked or failed resource ends the preparation instead of holding the transition indefinitely. The destination's existing fallbacks apply: the complete CSS meter, the no-WebGL composition, optional audio and the authored completion timers.

**Why this priority**: A new full-screen surface must never be able to block the site.

**Independent Test**: Block the artwork request. The transition ends within the bounded wait and the CSS meter arrives complete. Block every Lucky Meter request. The transition still ends and the route remains usable.

**Acceptance Scenarios**:

1. **Given** a resource that reports failed, **When** the gate evaluates, **Then** the failure counts as settled and the transition may exit.
2. **Given** a preparation that never settles, **When** the bounded entry wait expires, **Then** the transition exits and the existing page-level fallbacks own the reveal.
3. **Given** a browser that is offline, **When** the press starts, **Then** the transition exits quickly and the route's normal fallback behaviour applies.

---

### User Story 5 - The transition works for every visitor (Priority: P3)

The transition fits phones, tablets and desktops, keeps the Milky Way atmosphere with restrained gold light and a subtle maple leaf, and respects reduced motion. Its status text is available to assistive technology without stealing focus or trapping it.

**Why this priority**: A full-screen surface is the most visible thing a visitor can meet; it must not become an accessibility or layout regression.

**Independent Test**: At 360 × 780, 390 × 844, 412 × 915, 820 × 1180, 1180 × 820 and 1440 × 900 the wording is readable, the ring stays centred, and nothing overflows. Under reduced motion, nothing rotates, pulses or fades.

**Acceptance Scenarios**:

1. **Given** a phone in landscape with a short viewport, **When** the transition shows, **Then** the label and ring fit without scrolling or clipping.
2. **Given** `prefers-reduced-motion: reduce`, **When** the transition shows, **Then** it is static and readiness still advances.
3. **Given** a keyboard user, **When** the transition is present, **Then** it announces the status politely and does not move or trap focus.

### Edge Cases

- The press is followed by a Back, a cancelled navigation or a modified link: the transition ends and no timer keeps running.
- The visitor presses twice: one entry run is shared; the second press does not duplicate work or restart the transition.
- The sky derivative changes between the press and the destination paint (rotation, resize, density change): the hub revalidates the selection, and the gate waits for the newly selected file.
- The artwork decode is slow: the transition stays, the scene is not created twice, and the first visible canvas frame is still the complete composition.
- The visitor prefers reduced motion: the leaves are still, the programmatic celebration is the existing calm composition, and the transition has no motion.
- The tab is hidden during entry: preparation pauses through the existing hub policy; the gate does not run an invented timer while hidden, and on return the transition resumes.
- A browser cannot decode AVIF: the existing WebP fallback is prepared by the same selection path.
- The route already reports ready before the transition's first paint: the transition is skipped, not shown for one frame.
- Audio is blocked by the browser: preparation still settles; the entry never waits for a play attempt, because preparation never plays.
- A failed audio cue: the entry ends; the existing optional-audio behaviour applies at Start.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The homepage Lucky Meter press MUST start preparation synchronously inside the same gesture, before the destination document commits.
- **FR-002**: The press MUST be a committed-intent preparation. The existing speculative hover policy MUST NOT suppress preparation for an explicit press.
- **FR-003**: One full-screen entry transition MUST cover the whole entry from the homepage press to the complete Lucky Meter reveal. It MUST be mounted once, outside the pages, so it survives the client navigation.
- **FR-004**: The transition MUST start no second preloader, resource registry, renderer, frame loop, audio system or cache. It MUST read the existing hub's readiness.
- **FR-005**: The gate MUST include every Lucky Meter resource that the existing registry can prepare: route, night sky, Three.js engine chunk, reflection artwork, celebration wrapper chunk, finale writer chunk, the Spark's display face and the prepared sound set.
- **FR-006**: The gate MUST also include the destination's own renderer signals: the complete meter is visible and the resting leaf composition has been drawn.
- **FR-007**: The transition MUST NOT end before the destination reveals the complete composition, so no partially initialised element is ever shown.
- **FR-008**: The transition MUST end as soon as the gate is satisfied. No minimum display duration may be added.
- **FR-009**: A repeat entry MUST reuse ready hub records and cached chunks, and MUST NOT repeat settled work.
- **FR-010**: The indicator MUST be determinate from real resource states only. Its filled share MUST equal settled gated resources divided by total gated resources. No invented percentage or timer-driven fill is permitted.
- **FR-011**: The indicator MUST be indeterminate when reliable progress cannot be measured. The choice between determinate and indeterminate MUST be explainable from the snapshot.
- **FR-012**: `ready`, `skipped` and `failed` MUST be treated as settled for the gate. `queued`, `preparing`, `fetched` and `initialized` MUST be treated as pending.
- **FR-013**: A failed resource MUST NOT block the transition indefinitely. The existing retry and failure reporting remain the only retry mechanism.
- **FR-014**: The transition MUST have a bounded maximum wait. On expiry it MUST exit and leave the reveal to the existing page-level bounds.
- **FR-015**: The transition MUST end when the visitor leaves the entry path, cancels the navigation or opens a modified link.
- **FR-016**: The transition MUST use the exact wording “Preparing your Lucky Meter…”.
- **FR-017**: The transition's visuals MUST stay in the existing identity: Milky Way atmosphere, restrained golden lighting and one subtle maple-leaf detail drawn from the existing shared maple silhouette.
- **FR-018**: The transition MUST NOT request a second copy of the night sky or any new image asset.
- **FR-019**: The transition MUST work at phone, tablet and desktop sizes and in landscape, using dynamic viewport units and safe-area insets.
- **FR-020**: The transition MUST respect `prefers-reduced-motion: reduce`: no rotation, pulse, fade or transform animation.
- **FR-021**: The transition MUST expose its status politely to assistive technology and MUST NOT move focus, trap focus or become a modal dialog.
- **FR-022**: Preparing the sound set MUST NOT change any cue source, volume, rate, layer, delay, fade, order, schedule or playback owner. Preparation still never plays or unlocks audio.
- **FR-023**: The sound set scope MAY depend on the adaptive plan, but only on the existing plan signals, and the prepared scope MUST be reported honestly. A committed press MUST be able to prepare its scoped set even when the plan defers speculative audio; background and hover runs MUST keep that deferral.
- **FR-027**: The entry MUST NOT create an extra WebGL surface or context to pre-compile the celebration's programs. The engine compiles them in its own context when the stage mounts, and a temporary surface was measured not to remove that work, so the earlier warm-up was removed. No additional context is created during entry.
- **FR-029**: The Spark's italic display face MUST be loaded before the finale on every tier. The warm-up MUST resolve the real generated family from the existing font variable, MUST never reject and MUST report skipped when it cannot load.
- **FR-030**: On a constrained device the six event-family cues MAY keep their existing Start activation. Both finale layers MUST be prepared during entry, because every reading ends with them.
- **FR-031**: After the entry transition ends, pressing Start MUST NOT start a new asset request on a capable device. On a constrained device the only Start-time requests MAY be the deferred event-family cues.
- **FR-024**: The complete meter, arrival leaves, aurora, celebration effects, reveal and selection behaviour MUST remain visually and behaviourally unchanged.
- **FR-025**: No renderer quality, resolution, density, device pixel ratio, MSAA, material, light, particle, reflection, shader or animation cadence may change. Spec 295 canvas density is not part of this task.
- **FR-026**: New diagnostic state for the entry MUST be non-visual and MUST NOT expose sensitive data.

### Key Entities

- **Entry transition**: One full-screen presentation state with a trigger, a start time, a phase and a reason for ending.
- **Gated resource**: A registered hub resource plus its real state, used to compute settled and pending counts.
- **Entry readiness**: The result of combining the hub snapshot, the selected resource scope and the destination's renderer signals into ready, pending, settled and failed sets.
- **Prepared sound scope**: The subset of the shared Lucky Meter cue set requested for preparation on the current tier.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On a cold press entry at 390 × 844, no Lucky Meter asset request starts after the destination document commits; every gated request starts from the press.
- **SC-002**: The first visible Lucky Meter frame is the complete resting composition in 10 of 10 cold entries, on the same page states the current arrival spec uses.
- **SC-003**: A repeat entry in the same document is measurably shorter than a cold entry, and no already-ready resource is requested again.
- **SC-004**: The indicator's arc matches the settled share at every sampled moment, with no autonomous advance when one resource is held.
- **SC-005**: Blocking any one gated resource still reaches the complete CSS meter, and blocking all of them still leaves the route usable.
- **SC-006**: The transition passes at 360 × 780, 390 × 844, 412 × 915, 820 × 1180, 1180 × 820 and 1440 × 900 with no overflow, clipped label or unreachable control.
- **SC-007**: Reduced motion shows no animation on the transition while readiness still advances.
- **SC-008**: The homepage's initial responsiveness does not regress beyond the recorded measurement tolerance, and the transition adds no long task on press.
- **SC-009**: The production build stays strictly below 495 MiB, and the added shared CSS and JavaScript are measured and reported.
- **SC-010**: The complete Lucky Meter experience is unchanged: same artwork, composition, leaves, aurora, effects, audio, timing and selection.

## Assumptions

- The existing hub, registry, engine-chunk registry and audio module remain the only preparation paths. No dependency is added.
- The current arrival reveal contract (`onReady`, `forceFallback`, the stage and leaf bounds) remains authoritative and is reused, not replaced.
- The measured entry baseline below replaces the Spec 288 estimate for this feature. It was recorded on the unchanged production build before any production file changed.
- No physical phone, hardware GPU or audible listening session is available in this environment; those remain unverified.
- The owner reviews this specification, plan and task list before any production file changes.

## Measured entry baseline (unchanged production build)

Recorded on 2026-12-13 before any production file changed: `pnpm run build`, `pnpm start`, and temporary Playwright probes at three viewports. The host renders Chromium in software with no GPU, so every duration is an upper bound. The in-page trace uses a `MutationObserver`; Playwright polling was blocked by the long task described below and is not used for the reveal time.

Build: `.next` 395,291,934 B + `public` 35,464,894 B = 410.802 MiB (limit 495 MiB).

Press-to-reveal, same document unless stated:

| Viewport | Entry | Route mount | Canvas in DOM | Reveal | `data-arrival-ready-ms` |
| --- | --- | --- | --- | --- | --- |
| 390 × 844 DPR 1 | cold | 263–355 ms | 383 ms | 1,305 ms | 974 ms |
| 390 × 844 DPR 1 | repeat | 124 ms | 224 ms | 954 ms | 817 ms |
| 360 × 780 DPR 3 | cold | — | — | — | 816 ms |
| 360 × 780 DPR 3 | repeat | — | — | — | 851 ms |
| 360 × 780 DPR 3 | repeat, new document | — | — | — | 760 ms |
| 1440 × 900 DPR 1 | cold | — | — | — | 1,557 ms |
| 1440 × 900 DPR 1 | repeat | — | — | — | 1,309 ms |
| 1440 × 900 DPR 1 | repeat, new document | — | — | — | 1,228 ms |

Direct visit, no press: `data-arrival-ready-ms` 1,021 ms at 390 × 844 and 1,394 ms at 360 × 780 DPR 3.

What follows the reveal is the decisive finding:

- A **7,121 ms** long task starts about 10 ms after the reveal at 390 × 844, and 8,177 ms on the repeat entry. Total blocking time is 7,379 ms.
- Press to a usable Start control is 8,708 ms cold and 9,477 ms on the repeat at 390 × 844; 8,125 / 8,007 / 7,786 ms at 360 × 780 DPR 3; 11,128 / 11,460 / 9,635 ms at 1440 × 900.
- Heap after arrival is about 17 MiB on the 390 × 844 cold entry.

Requests at the press, 390 × 844 cold entry:

- Night sky 640 w: 61,626 B. Artwork: 81,235 B. `button-click.wav`: 27,344 B.
- No Three.js request: it is already in the route chunk.
- No Lucky Meter audio request in this environment. `data-audio-state` was `skipped` on every run because `allowSpeculativeAudio()` returns false while the plan reports `audioPreload: 'intent'`. This is a measurement-environment fact, not a failure; the feature must still handle a real `skipped` honestly.

Effect on the plan: it holds, with one change. The reveal signal arrives at about 1 s, but the main thread is then blocked for 7–8 s, so a transition that exits on the readiness flag alone would freeze mid-fade. The exit must wait for a painted frame after the reveal (two `requestAnimationFrame` calls), with a wall-clock bound for a hidden tab. The 12 s bounded entry wait is above the measured worst case and still shorter than a visitor would tolerate; a slow or Save-Data connection uses 20 s. No measured number justifies a minimum display duration.

## Complete-experience preparation (owner extension)

The first implementation prepared the arrival. The owner then required the whole reading: Start, the reveal, the celebration and the finale. Inspection of the runtime found three remaining first-use costs, all measured on the unchanged implementation:

| Cost at Start | Evidence | Resolution |
| --- | --- | --- |
| 14 sound cues requested | The plan reported `audioPreload: 'intent'`, so the hub skipped audio and `ensureRevealAudio()` loaded every cue at Start. | A committed press may prepare its scoped set. On a capable connection that is all 14; on a constrained one it is the opening six plus both finale layers. |
| 1 script chunk requested | `CosmicEventStage` is its own 1.9 KB chunk even though the engine is shared. The old warm-up loaded only the engine. | The descriptor now warms the wrapper chunk as well. |
| 1 font file requested | The Spark's Playfair italic face is not preloaded and is first used at the finale. | A bounded font warm-up resolves the real generated family from `--font-playfair` and loads the italic cut. |
| Shader compile at the first celebration frame | The engine creates its point, haze and sky-light programs when its surface is created. | **Deliberately not prepared.** Measurement showed a temporary 1x1 surface does not remove the compile: the stage's own context still compiles all three programs. The warm-up was removed; see the measured section below. |

Measured on the production build at 390 × 844, from the Start press to the finished dock:

- Before: 14 audio files, 1 script chunk and 1 font file started after Start; the finale took 42.4 s.
- After, capable profile: **0** asset requests after Start; the finale took 44.0 s.
- After, constrained profile (Save-Data, 2 GB, 2 cores): only the six event-family cues started after Start; both finale layers and the font were already prepared; the finale took 41.7 s.
- The entry transition now counts eight resources: route, sky, artwork, audio, `three`, celebration wrapper, finale writer and Spark face.

### Celebration shader warm-up: measured and removed

An earlier revision compiled the celebration's point, haze and sky-light programs during entry on a temporary 1x1 WebGL surface and then released it. The claim was that a driver or browser program cache would make the stage's own compile a cache hit. It was measured, and it is false.

Measurement method: the warm-up record says Chromium 156, production build, desktop chromium project and a capable profile. The same `156.0.8078.4` label appears in `playwright.swiftshader.config.ts` as the original SwiftShader flag measurement's pin; that label is the older pin, not independent evidence of the warm-up browser. No original warm-up log, trace or retained test evidence was found. The repository's current Playwright 1.65.2 launches Chrome for Testing 159.0.8154.6. The warm-up run did not record its Playwright release, browser path or date. Every `compileShader`, `linkProgram` and `getProgramParameter(LINK_STATUS)` call was wrapped at context creation, attributed to its canvas (warm-up canvas, celebration stage, foreground stage or meter), and timed. Two runs used the same flow: entry → Start → celebration mount. Run A allowed the warm-up; run B made the 1x1 canvas return no WebGL context, so the warm-up reported skipped.

| Run | Warm-up shader calls (before Start) | Celebration shader calls at Start | Celebration compile time |
| --- | --- | --- | --- |
| A, warm-up enabled | 12 calls / 3 programs, 9 ms | **12 calls / 3 programs** (plus 4 foreground calls) | 1 ms |
| B, warm-up skipped | 0 | **12 calls / 3 programs** (plus 4 foreground calls) | 2 ms |

**Environment qualification.** The warm-up and the later first-draw probe are not a controlled comparison. The warm-up record says Chromium 156; no original log was found, so that browser version remains unconfirmed. The current repository browser is Chrome for Testing 159.0.8154.6 (Playwright 1.65.2, browser revision 1255); the later probe used 159.0.8154.6. The warm-up also used the desktop project, while the later probe used `mobile-390` at 390 × 844 DPR 1. The 1 ms and 2 ms compile values are single-run figures from that unconfirmed environment and are not evidence of a speed difference. The removal decision rests on the program counts: the stage compiled the same 12 calls / 3 programs at Start with and without the warm-up, and the later 159 probe independently recorded the same far-surface count (6 compiles, 3 links and 3 statuses) at Start with no warm-up.

The stage's own compile is unchanged: the same three programs are compiled and linked in its own context either way. A WebGL program is owned by the context that created it, and the released warm-up context cannot hand its programs to the stage. The warm-up therefore added a second surface, an extra context creation and a deliberate context loss during the entry, without removing the work it was meant to remove.

Outcome: `warmCosmicEventPrograms()` and the `celebrationWarm` resource were removed, and the remaining shader compile is recorded as a deliberate Start cost. The font warm-up, the wrapper chunk and the critical audio scope keep their measured benefit.

### Option: one shared WebGL context with the meter (investigated, not implemented)

The celebration still compiles its programs at Start: three on the far surface and one on the near. One way to remove that compile is to draw the celebration in the meter's WebGL context, which already exists when the visitor presses Start, so the programs are compiled once and reused.

**What exists today**

- The meter builds a Three.js `WebGLRenderer` on its own canvas (`data-testid="lucky-meter-canvas"`) inside the `z-20` stage. The canvas owns a **WebGL2** context. A probe confirmed that `getContext('webgl2')` on that canvas returns the same live context object on every call, and that `getContext('webgl')` returns `null` there.
- The celebration builds two raw **WebGL1** surfaces: a far canvas at `z-10` behind the meter and a near canvas at `z-40` above the meter and its panels. Each owns a context and compiles its own programs.
- A WebGL context belongs to one canvas. Sharing a context therefore means sharing one canvas and one stacking position.

**Feasibility**

- A shared meter canvas can hold only one of the two celebration layers. The far layer would draw on top of the 3D meter instead of behind it, and the near layer could not exist at `z-40` at all. The far/near sandwich is what lets near meteors and foreground lightning pass in front of the meter and panels, so collapsing it changes the authored effect this spec must preserve.
- The engine would have to request WebGL2 and save and restore the state that Three.js caches (viewport, scissor, blend, depth, program and buffers) around each celebration pass, and it would depend on the meter's renderer staying alive. The celebration has its own context-loss fallback today; a shared context couples the two.
- Keeping the two layers means at least one celebration context is still created at Start. Sharing can remove only the far context's setup, and the programs still have to be compiled once, during entry rather than at Start.

**Measured at Start**

Probe conditions: production build served by `pnpm start`; Chromium 159.0.8154.6 through the repository Playwright setup, `mobile-390` project; viewport **390 × 844 CSS px at device pixel ratio 1**; headless; capable profile (8 GB `deviceMemory`, 8 cores, 4g, Save-Data off, set by the probe's existing capability stub); no GPU. The WebGL renderer string is `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)` and the context reports `WebGL 1.0 (OpenGL ES 2.0 Chromium)`. Every duration is an upper bound for this software-rendered host, not a phone or desktop GPU result.

Four consecutive readings were measured, each in a fresh browser context: runs 1–3 with timestamped instrumentation only; run 4 with the same instrumentation plus a CDP performance trace. The reading selects its event; three runs were `fireworks` and one was `lightning` (duration 12,000 ms). No `meteor` reading was sampled.

| Work | Run 1 | Run 2 | Run 3 | Run 4 (traced) |
| --- | --- | --- | --- | --- |
| Event | fireworks | fireworks | lightning | fireworks |
| Far context creation | 6.5 ms | 4.5 ms | 6.2 ms | 6.9 ms |
| Far programs (point, haze, sky-light) | 5.3 ms | 0.4 ms | 0.4 ms | 0.8 ms |
| Near context creation | 9.9 ms | 3.5 ms | 3.4 ms | 10.3 ms |
| Near program (point only) | 0.2 ms | 0.1 ms | 0.2 ms | 0.5 ms |
| Celebration setup, far call to near programs done | **27.9 ms** | **10.6 ms** | **12.3 ms** | **23.2 ms** |
| First celebration clear after far context end | 30.3 ms | 18.7 ms | 9.6 ms | 33.8 ms |
| Far first draw after context end | 579.7 ms | 498.1 ms | 22.2 ms | 1,332.7 ms |
| Near first draw after context end | 1,757.5 ms | 1,334.3 ms | 1,418.6 ms | 2,298.3 ms |

Program calls were constant: the far surface compiled 6 shaders, linked 3 programs and read 3 link statuses (12 calls); the near surface compiled 2 shaders, linked 1 program and read 1 status (4 calls). This corrects the earlier description of the near surface: `createCosmicEventEngine` creates it with `haze: false` and `skyLight: false`, so it compiles the point program only.

The earlier single-run table recorded 5.6 ms far context, 9.3 ms far programs, 10.4 ms near context, 3.2 ms near programs and 28.5 ms total. Its heading said Chromium 156, but it stated no viewport, DPR, Playwright release, browser path or renderer string, and that version label is not verified. It is superseded by the table above. Its 1,489 ms and 3,503 ms first-draw values are **withdrawn**: they are not reproducible, and the probe that produced them cannot be reconstructed from the repository.

### Context-to-first-draw timeline (measured and corrected)

The probe recorded each `getContext('webgl')` call, each `compileShader`, `linkProgram` and `LINK_STATUS` call, every `clear` and `drawArrays` per celebration canvas, every `requestAnimationFrame` schedule and callback, and `PerformanceObserver` long tasks. Run 4 added a CDP trace (`devtools.timeline`, `blink.animations`, `viz`) with `console.timeStamp` markers at the context, first clear and first draw, so the trace and the page timestamps align.

What the evidence establishes:

- **Setup is small and bounded.** Context creation and both program sets finish 10.6–27.9 ms after the far context call starts. Shader compilation cannot account for a delay of one second or more.
- **The animation-frame stream is healthy.** The engine's first callback ran in the same frame as the first celebration paint in all four runs; first clear came 9.6–33.8 ms after context end. Callbacks continued to be delivered between the context and the first draw in every run.
- **The far delay is mostly main-thread commit work when it is long.** In the three fireworks runs, one (runs 1–2) or two (run 4) long tasks started 14–27 ms after the far context ended, and the first far draw followed the last block. The traced run attributes the 800.6 ms and 495.2 ms `RunTask` entries to a browser `Commit` child of 790.2 ms and 491.7 ms; the longest JavaScript call in that interval was 4.0 ms. The untraced runs measured 468 ms and 403 ms in the same position.
- **The far first draw is not always a particle.** In the lightning run no long task overlapped the far interval, and its first far draw was a six-vertex `TRIANGLES` quad (the haze pass: haze strength becomes non-zero on the first frames, and no active light exists yet for the sky-light pass) 22.2 ms after context creation. In the fireworks runs it was a one-point `POINTS` batch (the first firework rocket).
- **The engine's authored clock is clamped.** `wallDeltaMs` is `Math.min(120, …)`, so after a commit block the authored 180 ms firework beat still needs the following frames. This interacts with the block; it is not an independent cadence delay.
- **The near delay is the first near particle, not scheduling.** The near canvas was cleared and painted many times before its first draw (141 callbacks and 67 paints in run 1; 50 paints in run 4). Its point batch stayed empty until the choreography first created a particle with `near: true`: the first rocket's burst 0.8–1.2 s after the far draw in the fireworks runs, and a near-classified strike at 1,418.6 ms in the lightning run. After the blocks, frames continued at 13–43 ms intervals with a browser `Commit` on each frame; no missing callback or long task accounts for the remaining near delay.

What remains interpretation, not measurement:

- The long commits start at the React commit that inserts the two full-screen canvases, so compositing those layers on this software renderer is a plausible share of the work. The trace does not isolate which layer or which DOM change the commit spends its time on.
- It is not established why the long commit appears in the fireworks runs and not in the lightning run, or whether a hardware GPU shows it at all.
- The first frame **visibly presented** on the display was not measured. A draw call on a transparent additive canvas does not prove a visible change, and a main-thread `Commit` is not a presentation timestamp. That item stays unverified.

**Conclusion**

Not implemented. A shared context cannot preserve the far/near layering. In these four runs the whole celebration setup is 10.6–27.9 ms; a layering-preserving far-only share would remove 4.9–11.8 ms (far context plus far programs) and would still compile the programs during entry. Collapsing both layers into the meter's canvas would remove the whole 10.6–27.9 ms from Start but change the far/near effect. The earlier “at most about 15 ms” and “28.5 ms” figures are superseded. Revisit only with a rendering design that keeps both layers and reuses a live context without a per-frame copy.

What stays browser-managed: the night-sky derivatives the page already displays, the CSS meter, the aurora's own canvas, the arrival leaves, the tier message's Cinzel face and the event-family cues on a constrained device. None of them is a first-use cost on a capable device.

## Measured inputs for this specification

Recorded from the repository on 2026-12-13, so the resource budget is not a guess:

- Opening six cues: 1,238,507 B total.
- Complete fourteen-cue set: 3,589,613 B total.
- Reflection artwork: 80,935 B.
- Night sky: 61,326 B (640 w), 164,418 B (1024 w), 390,334 B (1400 w), 40,794 B (wide 1024 w), 91,430 B (wide 1400 w).
- `canvas-confetti` is not used by the Lucky Meter route. It belongs to the homepage and the paid reveal. This feature adds no confetti package or confetti chunk to the meter.
