# Implementation Plan: Lucky Meter resource preparation

**Branch**: `freebuff/e98d6a2f5e27d7fc443546f5` | **Date**: 2026-12-11 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/288-lucky-meter-resource-preparation/spec.md`

## Summary

Move Lucky Meter audio from Howler's eager construction-time preload to a real, awaited load through the existing Resource-Readiness Hub; add a responsive-image descriptor and derivative-aware reuse to that hub so the night sky prepared for a phone is the 1400 w file the browser displays; let the Three.js scene consume the hub's already-decoded artwork bitmap instead of decoding it twice; and invalidate the hub's prepared audio record when the shared set is unloaded. Visual and audio output are preserved exactly.

## Technical Context

**Language/Version**: JavaScript / TypeScript on Node.js 26.x, React 19.3.1, Next.js 16.4.6.

**Primary Dependencies**: Existing Three.js 0.187, Howler 2.2.4, the site-wide Resource-Readiness Hub and the graphics experience registry. No new dependency.

**Storage**: None. The hub retains owned payloads in memory only; browser HTTP cache stays the only persistent store.

**Testing**: Vitest unit/component tests, TypeScript check, production build, and Playwright against the production build. One focused Playwright measurement script records the before/after request timeline with a 360 x 780 DPR-3 context.

**Target Platform**: Cloudflare Workers through the existing OpenNext adapter; browsers on desktop and mobile, with the Galaxy A17 5G (360 x 780 CSS px, DPR 3) as the reviewed device class.

**Project Type**: Web application (Next.js App Router, client-side experiences).

**Performance Goals**: One preparation period started by the homepage press; no added wait at Start; the sky request matches the displayed derivative; one artwork fetch and decode per visit; truthful audio readiness. Preserve the measured arrival readiness (1,084 ms from the press, 1,031 ms direct, software-rendered Chromium).

**Constraints**: Do not reduce renderer quality, resolution, density, particles, lights, reflections, effects or cadence. Do not change cue sources, volumes, rates, layers, sequence or timing. No new preloader, registry, renderer or audio system. Production build strictly below 495 MiB.

**Scale/Scope**: Four files of production logic plus one adapter, one manifest entry and one scene option; no route, asset, API or data change.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md` is not present in this repository; `AGENTS.md` is the authoritative governance document. The gates applied here are its shared and Freebuff requirements:

- **Scope and preservation**: the change is limited to the four approved preparation defects. Artwork, visuals, layout, copy, audio mix and timing are untouched. PASS.
- **Graphics systems**: extends `app/lib/resource-readiness.js`, the graphics registry and `app/lib/lucky-meter/audio.js`; no competing system. PASS.
- **Audio**: preparation only changes; playback remains owned by the experience, and the homepage press keeps the existing context unlock. PASS.
- **Spec Kit workflow**: spec → plan → tasks → implement, with one feature directory. PASS.
- **QA requirements**: `components/ResourceReadiness.jsx`, `app/homepage/**`, `app/lib/resource-readiness.js` and `app/lib/lucky-meter/**` are already mapped to the applicable Playwright specs; no new spec file, shard weight or discovered count changes. The existing arrival spec is extended for the new browser-measurable behaviour. PASS.
- **Production build limit**: measured after implementation; must stay below 495 MiB. PASS (verified below).
- **Security and secrets**: no secret, endpoint, authentication, payment or data boundary is touched. PASS.

No constitution violations require justification. No Complexity Tracking table is needed.

## Project Structure

### Documentation (this feature)

```text
specs/288-lucky-meter-resource-preparation/
├── spec.md
├── plan.md
├── tasks.md
└── checklists/requirements.md
```

No `research.md`, `data-model.md`, `contracts/` or `quickstart.md` is warranted: the unknowns were resolved by direct measurement before specification, there is no persisted entity or external interface, and the verification is a set of exact commands and browser checks recorded in `tasks.md`.

### Source Code (repository root)

```text
app/lib/resource-readiness.js             responsive image descriptor, derivative-aware
                                          reuse, single-resource preparation, prepared
                                          result lookup, prepared-resource invalidation
app/lib/graphics/adapters.js              texture adapter keeps an upload-ready,
                                          correctly oriented bitmap contract
app/lib/resource-readiness-manifest.js    responsive night-sky registration; lucky-meter v4
app/lib/lucky-meter/audio.js              fetch-free construction, awaited load,
                                          per-cue readiness, release invalidation
components/DailyResonance.tsx             no mount-time eager audio; diagnostic audio
                                          readiness attributes
components/LuckyMeterStage.jsx            requests and leases the prepared artwork
app/lib/lucky-meter/meter-scene.js        texture from the prepared bitmap, existing
                                          TextureLoader kept as fallback
__tests__/resource-readiness-*.test.js    responsive selection, reuse and invalidation
__tests__/lucky-meter-audio-delivery...   awaited readiness and release semantics
__tests__/lucky-meter-artwork-texture...  prepared-bitmap reuse in the scene
tests/visual/lucky-meter-arrival-entry... browser proof of selection, one fetch and
                                          press-time preparation
```

**Structure Decision**: Single Next.js application; the change stays inside the existing hub, manifest, graphics adapter, audio module and meter components.

## Design

### 1. Audio: fetch-free construction, awaited readiness, real ownership

`app/lib/lucky-meter/audio.js`:

- Every `Howl` is created with `preload: false`. Constructing the set performs no request. This is what removes the eager bytes from the destination document's load window.
- `prepareLuckyMeterAudio({ loadEventCues })` creates the set if needed, then loads the requested keys explicitly and resolves only when each one reports `state() === 'loaded'`. Howler decodes inside its load path, so `loaded` means decoded and playable. Load failures and a bounded timeout reject with a message that names the cue, so the hub reports a real failure instead of a false ready.
- The requested set is the six opening cues by default and the six plus the eight celebration cues when `loadEventCues` is true (the Start activation path). Already-loaded keys are never reloaded; a release clears the record.
- `releaseLuckyMeterAudio()` unloads the set as it does today and then invalidates the hub's `lucky-meter-audio` record, so the next preparation reports the truth.
- A new `getLuckyMeterAudioReadiness()` reports `{ keys, loaded, failed, pending, ready }` for diagnostics and tests. Sources, volumes, rates, layers, fades, delays and the exported maps are unchanged.

`components/DailyResonance.tsx`:

- Removes the mount-time `prepareLuckyMeterAudio()` effect. The hub now owns preparation on both entry paths.
- Keeps `ensureRevealAudio()` on Start, which is already non-blocking and now waits for the celebration cues to be genuinely loaded before they are due many seconds later.
- Derives `data-audio-state` and `data-audio-ready` from the existing `useCreativeExperience('lucky-meter')` readiness snapshot for verification. No visible UI change.

On the press path the hub's intent preparation starts the audio load during navigation. On a direct visit the hub's route preparation starts after the page settles. Autoplay behaviour is untouched: preparation never unlocks or plays, and the homepage press still resumes the shared context.

### 2. Responsive sky preparation

`app/lib/resource-readiness.js`:

- `prepareImageResource` accepts an optional responsive descriptor: `srcset` as an array of `{ url, width }` (or a string), `sizes`, and `url`/`src` as the fallback. It builds the `srcset` attribute and lets the browser own the final choice.
- The expected derivative is computed the way the browser computes it for `sizes="100vw"`: the smallest candidate whose width is at least `viewport width x devicePixelRatio`, or the largest candidate. The actual `currentSrc` after load is authoritative and is what the hub records.
- Reuse becomes derivative-aware. A loaded derivative satisfies a request only when its URL matches exactly, or when its intrinsic/declared width is at least the width the experience needs. A narrower derivative is never reported as prepared; this is the defect that made a phone appear ready while its 1400 w file was still missing.
- Newly loaded URLs and their widths are recorded for later reuse, replacing the identity-wide `loadedImageIdentities` set for width-sensitive decisions.
- Rendered `<img>` elements and resource-timing entries stay in the reuse search, because a route that already painted the right derivative must not download it again.

`app/lib/resource-readiness-manifest.js`:

- The night-sky resource declares all three AVIF candidates and `sizes: '100vw'`, and keeps `url` pointing at the base 1400 w file so the existing asset-existence and byte-size tests remain meaningful.
- The sky becomes route/intent work (`background: false`): the exact derivative for a phone is up to 390 KB, which must not be fetched in the homepage's idle budget. It is prepared at the press and on the route.
- `lucky-meter` moves to version 4 so any previously prepared state is invalidated.

### 3. Artwork reuse in the Three.js scene

`app/lib/graphics/adapters.js`:

- The texture adapter decodes with `createImageBitmap(blob, { imageOrientation: 'flipY', premultiplyAlpha: 'none' })` and reports `{ bitmap, orientation: 'flip-y' }`. Three.js does not apply `UNPACK_FLIP_Y` to an `ImageBitmap`, so the flip is baked into the bitmap to match the texture the scene produced before. When the option is unsupported, the adapter keeps the `Image` fallback and reports `orientation: 'image-element'`.

`app/lib/resource-readiness.js`:

- `prepareResource(experienceId, resourceId, { priority })` requests one registered resource through the same queue, admission, adapter and readiness records; the priority defaults to critical, so the stage passes only the two ids. This is what lets the scene prepare only its texture without dragging audio into the scene's mount.
- `getPreparedResourceResult(experienceId, resourceId)` returns the retained payload only when its record is READY, and `whenPreparedResource(...)` resolves after an in-flight request settles. Both use the existing records; no new store.

`components/LuckyMeterStage.jsx`:

- On mount, requests the artwork resource through `prepareResource('lucky-meter', 'lucky-meter-artwork')` and takes a single-resource lease with `leasePreparedResource('lucky-meter', 'lucky-meter-artwork')` for the stage's lifetime, so memory pressure and release cannot dispose the bitmap underneath the scene.
- Passes the prepared promise to `createLuckyMeterScene`.

`app/lib/lucky-meter/meter-scene.js`:

- `createLuckyMeterScene` accepts `artwork`. When it resolves to a prepared bitmap, the scene creates a `THREE.Texture` from it with the same `SRGBColorSpace` and anisotropy, and `flipY = !prepared` is only relevant for an `Image` fallback.
- Otherwise the existing `TextureLoader` path runs unchanged. The scene still disposes its own texture on unmount and never closes the hub-owned bitmap.

### 4. Truthful readiness and ownership

- Audio readiness is resolved by real `load` events (Section 1), so the hub's READY state has the same meaning as every other resource.
- The hub keeps the only prepared-state record. `invalidatePreparedResource` removes the record and the experience snapshot after a release, so a later `prepareExperience` re-prepares instead of returning stale readiness.
- The scene's lease keeps the texture alive while it is in use; the existing release registry still disposes hub-owned payloads on memory pressure once no lease remains.

## Risks and Mitigations

| Risk | Mitigation |
|------|------------|
| Howler's `load()` never emits `load` on a broken file and leaves the hub waiting | A bounded per-cue timeout rejects the preparation and the hub reports a real failure after its existing retry. |
| `createImageBitmap` orientation option unsupported | The adapter falls back to the decoded `Image` and reports its orientation; the scene keeps the matching flip behaviour. |
| The browser selects a different derivative than the computed candidate | The recorded `currentSrc` is authoritative; selection is never assumed. |
| Delaying scene creation to wait for the bitmap | The scene is created immediately; only the reflection rebuild waits, exactly as the existing async artwork did. |
| A release invalidates readiness while the visitor is on the route | Invalidation happens only in `releaseLuckyMeterAudio`, which is called on unmount, by the Workbench audio panel and in tests. |
| Homepage loses the small 640 w warm-up | The sky is now prepared only at press/route, with the derivative the device needs; this is less speculative work on the homepage, not more. |

## Baseline and Verification Plan

Baseline (production build, Chromium software rendering, 360 x 780 DPR 3):

- Press at 340 ms; navigation at 625 ms.
- At the press: 640 w sky, six opening audio files, artwork fetch.
- After navigation: 1400 w sky from the page, a second artwork request from `TextureLoader`.
- Direct visit: sky at 58 ms, six opening audio files at ~828 ms from the mount effect, artwork image at 990 ms and a second hub fetch at 1,675 ms.
- `data-arrival-ready-ms`: 1,084 ms press path, 1,031 ms direct.
- No audio readiness attribute existed.

After implementation, the same probe must show:

- Press path: all four heavy classes requested from the press, before the destination document commits.
- Direct path: no audio request in the document-load window.
- One artwork request only.
- The sky request matching `currentSrc` (1400 w on DPR 3).
- `data-audio-ready` becomes true only when the opening cues are loaded.
- `data-arrival-ready-ms` not worse than baseline.

The Playwright arrival spec additionally asserts the selection and the single artwork fetch in a DPR-3 context. Vitest covers derivative selection, reuse rules, the awaited audio readiness, release invalidation and the scene's texture reuse. TypeScript, the full unit suite, the production build and its size are checked before hand-off.
