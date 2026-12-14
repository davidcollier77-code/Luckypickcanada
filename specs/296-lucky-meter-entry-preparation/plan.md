# Implementation Plan: Prepared Lucky Meter entry

**Branch**: `freebuff/505f0a2135003a2dc2c35586` | **Date**: 2026-12-13 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/296-lucky-meter-entry-preparation/spec.md`

**Status**: Approved and implemented. The measured baseline in `spec.md` was recorded on the unchanged production build first. The owner extended the scope to the complete reading; the extension is recorded below and in `spec.md`.

## Summary

Add one full-screen entry transition that is started by the homepage Lucky Meter press, mount it once in the root layout so it survives the client navigation, and end it only when the existing hub and the destination's own reveal signal say the complete experience is ready. Extend the existing preparation to cover the two celebration chunks that are still loaded after Start, and prepare the sound set to a tier-scoped depth. Everything is read from, and prepared by, the existing Resource-Readiness Hub, graphics registry, engine-chunk registry and audio module. The meter, its artwork, timing, lighting, particles, audio and selection behaviour are untouched.

## Technical Context

**Language/Version**: JavaScript / TypeScript on Node.js 26.x, React 19.3.1, Next.js 16.4.6.

**Primary Dependencies**: Existing Three.js, Howler, the Resource-Readiness Hub, the graphics experience registry and `engine-chunks.js`. No new dependency.

**Storage**: None. Preparation state lives in memory; the browser HTTP cache remains the only persistent store.

**Testing**: Vitest unit and component tests, TypeScript, production build, and Playwright against the production build. One temporary measurement probe records cold and repeat entry timelines in `/tmp` and is removed before hand-off.

**Target Platform**: Cloudflare Workers through the existing OpenNext adapter. Browsers on phones, tablets and desktops. The reviewed phone class remains 360 × 780 CSS px at device pixel ratio 3.

**Project Type**: Web application (Next.js App Router, client-side experiences).

**Performance Goals**: Zero added long tasks on press; the transition is DOM/CSS only; every gated request starts from the press; the reported reveal stays within the measured baseline; repeat entry reuses ready work; no second decode, no second sky fetch, no second renderer.

**Constraints**: Do not change renderer quality, density, DPR cap, MSAA, materials, lights, geometry, particles, reflections, effects, artwork, animation timing, audio sources, volumes, mix or cue schedule. No new preloader, registry, renderer, frame loop or audio system. Production build strictly below 495 MiB. Spec 295 canvas density is excluded.

**Scale/Scope**: Four production areas touched — one new layout-level component, one new presentation-state module, one new pure readiness module, and small additions to the hub, chunk registry, experience descriptor, audio module and manifest. No route, API, asset or data change.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md` exists and is complementary to `AGENTS.md`. The applied gates:

- **Single source of truth / verify before acting**: this plan is based on live inspection of the hub, registry, manifest, audio module, stage, arrival leaves, aurora, celebration stage, layout and homepage press path. No remembered behaviour is assumed. PASS.
- **Scope and preservation**: the change adds an entry surface and preparation coverage. It does not retime, redraw or re-mix the experience. PASS.
- **Protect core systems**: no payment, database, authentication, hosting, environment or secret change. PASS.
- **Graphics systems**: extends `app/lib/resource-readiness.js`, `app/lib/graphics/experiences.js`, `engine-chunks.js` and `app/lib/lucky-meter/audio.js`; no competing system. PASS.
- **Spec Kit workflow**: specify → plan → tasks, with one feature directory, executed once, then a separate implement stage after approval. PASS.
- **QA requirements**: the touched paths already fail closed to the full visual suite (`app/lib/resource-readiness.js`, `app/lib/graphics/**`, root layout). New `app/lib/lucky-meter/entry-*.js` paths are unmapped, so the impact map's existing fail-closed rule keeps full Visual QA required. No checker is changed. PASS.
- **Production build limit**: measured after implementation; must stay below 495 MiB. The shared layout bundle must also be measured for the new overlay. PASS (to verify).
- **Security and secrets**: no secret, endpoint, authentication, payment or data boundary is touched. PASS.

No violation needs a Complexity Tracking entry.

## Project Structure

### Documentation (this feature)

```text
specs/296-lucky-meter-entry-preparation/
├── spec.md
├── plan.md
├── tasks.md
└── checklists/requirements.md
```

No `research.md`, `data-model.md`, `contracts/` or `quickstart.md`. The unknowns were resolved by repository inspection and the measurements in `spec.md`; there is no persisted entity and no external interface. The verification commands and browser checks are recorded in `tasks.md`.

### Source Code (repository root)

```text
app/layout.js                                   mounts the one entry transition
components/LuckyMeterEntryTransition.jsx        the full-screen transition (new)
components/LuckyMeterEntryTransition.module.css identity, ring, responsive, reduced motion (new)
app/lib/lucky-meter/entry-transition.js         presentation state and entry start (new)
app/lib/lucky-meter/entry-readiness.js          pure gate and progress classification (new)
app/homepage/HomePage.js                        starts the entry inside the existing press
components/ResourceReadiness.jsx                starts the entry for homepage links to the meter
app/lib/resource-readiness.js                   readiness subscription for the entry gate
app/lib/resource-readiness-manifest.js          lucky-meter version bump, real audio weight
app/lib/graphics/experiences.js                 celebration and finale chunks in the descriptor
app/lib/graphics/engine-chunks.js               loaders for the celebration and finale chunks
app/lib/lucky-meter/audio.js                    scope-aware sound-set preparation
components/DailyResonance.tsx                   reports the route's reveal to the entry gate
__tests__/lucky-meter-entry-*.test.*            gate, store, overlay and chunk coverage
__tests__/lucky-meter-audio-delivery.test.js    scope and unchanged playback assertions
__tests__/resource-readiness-manifest.test.js   derived resources and version
tests/visual/lucky-meter-arrival-entry.spec.ts  press-entry transition and no-partial-reveal proof
```

**Structure Decision**: Single Next.js application. The overlay belongs in the root layout because a page-level component is destroyed by the client navigation it must cover. The state module belongs beside the Lucky Meter modules because only that entry uses it.

## Design

### 1. Readiness sequence

| Step | Trigger | What happens | Why |
| --- | --- | --- | --- |
| 1 | Homepage Lucky Meter press (pointerdown, click, keyboard activation) | `beginLuckyMeterEntry()` records the entry, then calls `prepareExperience('lucky-meter', { priority: 'critical', trigger: 'entry:<trigger>' })` synchronously inside the gesture. `HomePage.js` keeps its existing `flushSync` acknowledgement and audio-context unlock. | Preparation must begin at the press, and a press is a commitment, not a guess. |
| 2 | Same press, same commit | The root-layout transition renders. It reads the entry state from the shared module. | One mounted surface survives the navigation. |
| 3 | Client navigation | The destination mounts. The server-rendered sky and CSS meter paint underneath the opaque transition. `LuckyMeterStage` keeps its two-frame delay, then creates the scene; the leaves paint their hidden resting frame; the aurora paints its first frames. | The existing render path and the existing arrival gate are unchanged. |
| 4 | Hub run | Route, sky, Three.js chunk, celebration chunk, finale chunk, artwork and audio prepare through the existing queue, concurrency and adapters. Audio is last because it is the heaviest main-thread decode. | One preparation system, in the safest order. |
| 5 | Destination reveal | `DailyResonance` sets `arrivalReady` exactly as today and reports the reveal to the entry module. | The route, not the overlay, owns when its complete composition is visible. |
| 6 | Gate | Ready when every gated resource is settled and the route has reported its reveal. Failed and skipped count as settled. | No false ready, no permanent block. |
| 7 | Exit | Two `requestAnimationFrame` calls wait for a painted frame after the reveal (the measured 7–8 s scene task otherwise freezes the fade), then the transition fades over 340 ms. The reveal underneath is already complete. The entry state returns to idle and all timers stop. | The first visible Lucky Meter frame is the complete composition. |
| 8 | Direct visit | No entry state exists; the transition renders nothing and the existing arrival gate behaves as it does today. | Direct visits are unchanged. |

The two existing page-level bounds stay authoritative: the 5 s stage hand-off lock and the 1.2 s leaf bound. The entry adds one outer bound (12 s normal, 20 s when the plan reports a slow or Save-Data connection) so a new full-screen surface can never outlive the page's own fallbacks.

### 2. Resource dependencies

| Gate member | Hub id | Kind | Prepared today | Added work |
| --- | --- | --- | --- | --- |
| Route | `lucky-meter-route` | code | yes, at intent | none |
| Night sky | `lucky-meter-sky` | image | yes, art-direction aware | none |
| Three.js engine | `lucky-meter-three-chunk` | module | yes, at intent | none |
| Reflection artwork | `lucky-meter-artwork` | texture | yes, at intent | none |
| Celebration wrapper | `lucky-meter-celebrationStage-chunk` | module | **no** — dynamic import after Start | new loader for the 1.9 KB `CosmicEventStage` chunk |
| Celebration programs | none | — | **no** — compiled at the first celebration frame | **not prepared**: a temporary surface was measured not to remove the stage's own compile, so it was removed; the compile stays a deliberate Start cost |
| Finale writer | `lucky-meter-skyWriting-chunk` | module | **no** — dynamic import after Start | new loader, added to the descriptor |
| Spark face | `lucky-meter-sparkFont-chunk` | module | **no** — first used at the finale | bounded warm-up of the generated Playfair italic family |
| Sound set | `lucky-meter-audio` | audio | six opening cues | full set on capable; opening six plus both finale layers on constrained; real declared weight |
| Complete meter | destination signal | — | stage `onReady` | reported to the entry module |
| Resting leaves | destination signal | — | leaves `onReady` | already covered by the reveal signal |
| Aurora | none | — | mounted and painting from first render | not gated; see decision D3 |
| CSS meter fallback | none | — | server-rendered | not gated; it is the guaranteed first paint |

`canvas-confetti` is not part of the Lucky Meter route. The celebration is the existing WebGL meteor, lightning and fireworks engine; the reveal confetti belongs to the paid reveal. This plan adds no confetti chunk to the meter.

### 3. Loading-screen behaviour

- **Surface**: one fixed, full-viewport layer above the dock and the stage. `100dvh` with `100svh` fallback, safe-area insets, `overflow: hidden`, `overscroll-behavior: contain`. It captures pointer events but contains no control and no focusable element.
- **Atmosphere**: the route's own Milky Way is already painted beneath. The overlay adds a near-opaque indigo veil, one soft Milky Way band built from two radial gradients, and a CSS star field. No second image request, no new artwork, no decode.
- **Gold lighting**: one warm radial glow at low opacity behind the ring, a thin gold track and one gold arc. Nothing else is lit.
- **Maple detail**: one small leaf behind the ring at low opacity, using `mapleClipPath()` from `app/lib/lucky-meter/maple-clip.js`. The shared flag silhouette stays the single source.
- **Wording**: “Preparing your Lucky Meter…” exactly, in the existing heading face, on one line where it fits and two where it does not.
- **Indicator**: a 112 px ring. Determinate: the arc is the settled share of gated resources. Indeterminate: a slow rotating arc with a gold head. The ring is `aria-hidden`; the status text is the announced content.
- **Progress source**: `app/lib/lucky-meter/entry-readiness.js` receives the hub snapshot, the gated id list and the two destination signals, and returns `{ ready, settled, pending, failed, skipped, total, determinate }`. No byte estimates, no elapsed time, no percentage text.
- **Determinate rule**: determinate while a snapshot exists and `total > 0`. Indeterminate when the snapshot is missing, the experience is not registered, or the browser cannot report resource states. The transition never invents intermediate progress between two real states.
- **Entry and exit**: opacity-only fade-in over 160 ms, gold arc transition 220 ms, exit over 340 ms. The exit is scheduled only after a painted frame following the reveal, because the measured scene task blocks the main thread for 7–8 s immediately after it; a 1.5 s wall-clock bound covers a hidden tab. If the gate is already satisfied before the first paint, the transition is skipped entirely. If the exit arrives during the fade-in, it exits from the current opacity. No hold, no minimum duration.
- **Reduced motion**: no rotation, no pulse, no fade, no transform. The arc still updates in steps without a CSS transition, and the wording is unchanged.
- **Failure**: failed resources count as settled for readiness. The transition exits and leaves the reveal to the page. No error copy is added to the transition; the existing page fallbacks already carry the experience.

### 4. Preparation depth and memory safeguards

- **Chunks**: `engine-chunks.js` gains literal dynamic imports for `celebrationStage`, `skyWriting` and `sparkFont`. `experiences.js` adds them to the `lucky-meter` descriptor, so `creativeResourcesFor` derives `lucky-meter-celebrationStage-chunk`, `lucky-meter-skyWriting-chunk` and `lucky-meter-sparkFont-chunk` automatically. They stay `background: false`, so homepage idle preparation still defers them and only a route or a committed press prepares them.
- **Audio scope**: `app/lib/lucky-meter/audio.js` gains one entry-preparation function. On a capable connection it requests all fourteen cues. On a constrained tier, Save-Data or a slow connection it requests the six opening cues plus both finale layers (`finaleBoom` and `fireworkBurst`), and the six event-family cues keep their existing Start activation. The rule reads only `getAdaptivePlan()` signals. Cue sources, volumes, rates, layers, delays, fades, sequence and playback owner are unchanged. Preparation still never plays or unlocks anything.
- **Committed audio**: the hub's audio adapter previously skipped whenever `allowSpeculativeAudio()` was false, even for a critical press. A critical run now prepares the scoped set; background and hover runs keep the deferral. The scope function still applies the device budget, so this is not a licence to load everything.
- **Celebration programs are not warmed**: a temporary 1x1 surface was measured to leave the stage's own compile unchanged (12 shader calls and three program links at Start, with and without it). A WebGL program belongs to the context that created it, so the released warm-up context cannot hand its programs to the stage. The warm-up was removed. The three program compiles stay a deliberate Start cost; see `spec.md` for the measurement.
- **Spark face**: `warmSparkFont()` resolves the real generated family from `--font-playfair` (the literal "Playfair Display" is only a fallback in the stack) and loads `italic 600`. It is bounded and never rejects. The existing start gate is unchanged; this only makes its face present earlier.
- **Chunk warm-up hook**: a chunk module may export `prepareForExperience()`. The module adapter awaits it, so the hub reports ready only after the extra work. Plain engine chunks are unaffected.
- **Decode cost**: the full set is 3,589,613 B compressed; the opening six are 1,238,507 B. Howler decodes to PCM, so the full set is the largest main-thread preparation cost. Requesting it last, and only on a capable connection, keeps it off the press's critical work and out of a constrained device's budget.
- **Hub budget**: the audio resource declares its real widest-scope bytes instead of the 96 KB default, so the hub's existing weight budget accounts for it honestly. The two module resources keep the hub's module estimate. No budget constant is changed.
- **No new long task**: the overlay is layout, paint and one CSS animation on `transform` and `opacity`. It creates no canvas, no WebGL context, no image decode and no frame loop. The scene's one long creation task stays where it is and stays behind the overlay.
- **No duplicate work**: the hub deduplicates by kind + target + version; the route's own automatic run and the press run share one experience run; the artwork is still fetched and decoded once; the sky is still prepared once at the selected derivative.
- **Repeat entry**: ready hub records and cached chunks are reused. `releaseLuckyMeterAudio()` still unloads the set on unmount and invalidates its record, so repeat entry re-prepares the audio from the HTTP cache. This plan keeps that memory-honest behaviour and measures the re-decode cost rather than retaining the set silently. Retaining it would be a separate, owner-approved audio-memory change.

### 5. Entry state, not a second preparation system

`app/lib/lucky-meter/entry-transition.js` holds presentation state only:

- `beginLuckyMeterEntry({ trigger, navigate })` records start time and trigger, starts the hub run, and marks the entry active.
- `reportLuckyMeterEntryRoute({ mounted, revealed })` records the destination's signals.
- `endLuckyMeterEntry(reason)` clears state and notifies listeners.
- `subscribeLuckyMeterEntry(listener)` and `getLuckyMeterEntryState()`.
- A `wasActive` guard so a stale press cannot reopen the transition on a later page.

It owns no queue, no fetch, no adapter, no timer and no cache. The single timer it starts is the bounded wait, and it is cleared on end, on unmount and on visibility change.

`app/lib/resource-readiness.js` gains one exported `subscribeToExperienceReadiness(id, listener)` that fires when a snapshot is published and when one of that experience's resource states changes. The entry gate uses it instead of polling. It is the hub's own readiness surface, matching the existing `subscribeToAdaptivePlan` precedent, not a new event bus.

### 6. What is ready at the moment of reveal

At the moment the transition exits, the following are true by construction, and the probe in `tasks.md` records them:

- The route bundle and every gated engine chunk are evaluated or cached.
- The night sky is loaded, decoded and painted at the derivative the page selected.
- The reflection artwork is fetched and decoded once, and the scene has built its texture and environment from it.
- The Three.js scene has presented at least one opaque frame, and the complete CSS meter has been retired underneath it, or the CSS fallback is final.
- The 34-leaf resting composition has been drawn and is visible with the stage.
- The aurora has been painting since mount, so its first frames are behind the transition.
- The celebration and finale chunks are present in the module cache; nothing has executed them.
- The prepared sound cues have reached Howler's decoded `loaded` state. Skipped cues remain deferred by policy.
- The arrival clock starts at the reveal and its authored timing is untouched.
- The reading has not started; Start is not pressed and no cue has played.

### 7. Decisions

- **D1 — One overlay, root layout.** A page-level overlay would be destroyed by the navigation it must cover. The root layout is the only mount point that survives.
- **D2 — The route owns its reveal.** The overlay waits for `DailyResonance`'s existing reveal rather than deciding readiness itself. This guarantees the first visible frame is the complete composition and keeps one reveal contract.
- **D3 — The aurora is not gated.** It has no readiness contract today and paints from its first frames; adding a gate would be an invented signal. It is measured, not gated. If measurement shows its first paint lands after the reveal, a first-frame signal is a follow-up, not part of this change.
- **D4 — A press is committed intent.** The existing hover/focus policy stays as it is. The press starts a critical run directly, because the visitor has committed to the experience. This is the only way to guarantee "preparation begins immediately on the homepage button press" on a Save-Data or slow connection.
- **D5 — Tier-scoped audio.** The full set is prepared on a capable connection; a constrained device prepares the cues it can actually reach before Start and keeps the rest on the existing activation path. This is the explicit memory safeguard the spec asks for.
- **D6 — No confetti chunk.** The meter does not use `canvas-confetti`; adding it would prepare a resource the experience never loads.
- **D7 — Section 295 stays out.** No density, DPR, MSAA or render-surface change.
- **D8 — Do not warm the programs with a second surface.** Measured: the celebration still compiles its three programs at Start with the warm-up enabled. The warm-up record says Chromium 156 (unconfirmed; no original log was found); the later first-draw probe used Chrome for Testing 159.0.8154.6, so only the program counts are compared, not the millisecond values. The programs are owned by the stage's context, so a temporary surface only adds a context creation and a context loss. `warmCosmicEventPrograms()` and its resource were removed and the remaining compile is documented as a real Start cost.
- **D9 — A press is committed intent for audio too.** The audio adapter's speculative gate now exempts a critical run. The audio module's own scope still limits a constrained device to the opening cues and both finale layers.
- **D10 — Warm the real font family.** `next/font` emits a generated family; the warm-up reads it from the CSS variable instead of asking for the literal display name, which would not load the emitted face.
- **D11 — Do not share the meter's WebGL context.** Investigated, not implemented. The meter's canvas owns a WebGL2 context, and one context can serve only one canvas and one stacking position. The celebration needs a far layer at `z-10` and a near layer at `z-40`; sharing the meter's `z-20` canvas would move the far effects in front of the meter and remove the near layer. Four production-build runs at 390 × 844 DPR 1 measured the whole celebration setup at 10.6–27.9 ms; a layering-preserving far-only share would remove 4.9–11.8 ms and move the compile into entry. See `spec.md` for the environment and the corrected first-draw timeline.

## Risks and Mitigations

| Risk | Mitigation |
| --- | --- |
| A full-screen surface traps the visitor if preparation never settles | Per-resource hub failures count as settled; one outer bound exits the transition; the page's existing 5 s and 1.2 s bounds remain. |
| The overlay is destroyed by the client navigation | It is mounted once in the root layout, outside the route subtree. |
| A stale press reopens the overlay on a later page | `wasActive` guard plus a pathname check: the entry ends if the path is not the meter and not the homepage during the navigation window. |
| Adding the overlay to the layout grows every route's first-load CSS and JS | The component ships one small CSS module and one small pure module. Measure first-load JS and CSS; if the added gzip cost exceeds 4 KiB JS or 3 KiB CSS, load the overlay as an intent-preloaded dynamic chunk instead. |
| Preparing the full audio set causes jank or memory pressure on a phone | Request it last, scope it by the adaptive plan, declare real bytes, and measure decode, long tasks and heap. |
| The audio resource's existing 5 s failure cooldown hides a retry during entry | The entry uses the hub's reported state; a failed cue is settled, not pending. The explicit retry path remains available to the route. |
| A failed celebration chunk would previously surface only after Start | It is now prepared early and reported as failed before entry; the existing safety timer and static glow fallback still complete the run. |
| Repeat entry feels slower than the first | Repeat reuses chunks and hub records; only released audio is re-decoded. Measure it, report it, and treat retention as a separate approved change. |
| Two entry paths (CTA and hero nav link) behave differently | Both start the same entry: the CTA calls it directly, and the delegated homepage press handler starts it for any `/lucky-meter` link while the path is `/`. |
| Reduced motion still animates | All motion is inside one reduced-motion block; the gate and progress logic are motion-independent. |
| The celebration compiles its shader programs at Start | Measured: a temporary surface cannot hand programs to the stage's own context, so the compile stays a deliberate Start cost and entry creates no extra WebGL surface. |
| The font warm-up delays the entry | It is bounded at 1.2 s and reports skipped on timeout; the entry's own bound still applies. |
| A warm-up failure blocks the reading | A skipped or failed warm-up is settled for the gate; the existing fallbacks (static glow, swap face, Start activation) remain. |

## Measurement Plan

Configuration: production build, standard Playwright Chromium, software rendering on this host, viewports 390 × 844, 360 × 780 DPR 3 and 1440 × 900. Cold entry uses a fresh context with cache disabled; repeat entry presses again in the same context.

Record per run:

1. press timestamp; overlay first paint; navigation commit; hub start; each gated resource's start and settle; route mount; stage ready; leaves ready; reveal; overlay exit.
2. `data-arrival-ready-ms` and the new non-visual entry attributes.
3. Requests: every Lucky Meter asset URL with start time, transfer size and cache state.
4. Main thread: long tasks over 50 ms and total blocking time in the press window, plus CDP `ScriptDuration` and `TaskDuration` deltas.
5. Memory: CDP `JSHeapUsedSize` and `Runtime.getHeapUsage` before the press, after the hub settles and after the reveal.
6. What is ready at reveal, from the gate's settled set, as a list rather than a claim.
7. Homepage responsiveness: interaction latency for the press and the next-frame delay; compare with the same probe on the unchanged build.

The recorded baseline is in `spec.md` under "Measured entry baseline": press-to-reveal 954–1,305 ms at 390 × 844, `data-arrival-ready-ms` 760–1,557 ms across the three viewports, a 7,121–8,177 ms long task starting about 10 ms after the reveal, and press-to-Start 7,786–11,460 ms. Those durations are upper bounds on a software-rendered host. The plan holds after measuring, with the painted-frame exit above as its one adjustment.

The complete-experience extension adds one measurement: every request that starts after the Start press, from Start to the finished dock. On the unchanged implementation that was 14 audio files, one script chunk and one font file. After the extension a capable profile starts the reading with zero new requests, and a constrained profile starts only the six deferred event-family cues. The entry transition reports eight resources, and the finale still completes in about 42–44 s on this host. The celebration's shader compile stays at Start; the temporary-surface warm-up was measured not to remove it and was deleted.

## Verification Approach

- **Unit/component**: gate classification for every resource state, determinate/indeterminate rules, store transitions and guards, overlay wording, reduced-motion rendering, no minimum duration, bounded exit, manifest-derived chunks, audio scope, unchanged cue map.
- **Browser**: extend the existing arrival spec with press-entry coverage at desktop, mobile-390 and mobile-412: transition visible with the exact wording, covers the viewport, no partial element visible during entry, reveal underneath, overlay exit, direct visit unchanged, reduced motion static, blocked-resource exit, repeat entry shorter than cold. The existing arrival and reveal assertions must keep passing unchanged.
- **Accessibility**: the existing mobile accessibility suite runs over the changed routes; the overlay adds one polite status region and no focusable element.
- **Build**: `pnpm exec tsc --noEmit`, `pnpm test`, `pnpm run build`; measure `.next` plus `public` strictly below 495 MiB; measure the first-load JS and CSS delta for `/` and `/lucky-meter`.
- **Repository checks**: `./freebuff-verify.sh --pre-submit` before a PR, per `AGENTS.md`. GitHub Actions remains the authority for the per-PR application, Spec Kit and visual checks.
- **Unavailable here**: physical Galaxy A17 frame times, hardware GPU behaviour, thermal state and audible review. These stay unverified and are reported as such.
