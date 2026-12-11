# Implementation Plan: Lucky Meter render path and arrival bundle

**Branch**: `freebuff/e98d6a2f5e27d7fc443546f5` | **Date**: 2026-12-11 |
**Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/289-lucky-meter-performance/spec.md`

## Summary

Keep the authored arrival and the complete scene, but change when and how the route spends its
main thread and bytes:

1. let the server-rendered composition commit before creating the Three.js scene;
2. replace the Aurora's per-frame gradient construction with cached sprites at CSS resolution;
3. split the celebration and finale components out of the initial route bundle.

No renderer quality, resolution, particle, lighting, reflection, animation, audio, layout or copy
change is permitted. Preparation stays in the existing Resource-Readiness Hub; the frame loop stays
in the existing graphics runtime.

## Technical Context

**Language/Version**: JavaScript/TypeScript, Next.js 16.0.7, React 19, Three.js, Howler.

**Primary Dependencies**: next (`dynamic`), motion/react, Three.js, the existing graphics runtime
(`app/lib/graphics/runtime.js`), the Resource-Readiness Hub.

**Storage**: none.

**Testing**: Vitest (focused component and lifecycle tests), TypeScript, production build, local
Lighthouse 13.8 against the production server, Playwright flow/screenshot checks.

**Target Platform**: Cloudflare Workers through the existing OpenNext adapter; browsers on mobile
and desktop.

**Project Type**: Next.js App Router web application.

**Performance Goals**: Mobile Lighthouse median ≥ 63 from a 54 baseline, TBT ≤ 1.0 s, FCP ≤ 1.2 s,
initial scripts ≤ 500 KB, with the same scene and audio.

**Constraints**: Production build strictly below 495 MiB; one coordinated PR; no new renderer,
preloader, frame loop or audio system; no second wait at Start.

**Scale/Scope**: Three production files and one feature directory; no asset, route, API, data or
configuration change.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md` is absent; `AGENTS.md` is the authoritative governance document.
The gates applied here are its shared and Freebuff requirements:

- **Scope and preservation**: only timing and bundling of existing work changes. Artwork, layout,
  copy, audio, light, reflections, particles and cadence are untouched. PASS.
- **Graphics systems**: uses the existing `LuckyMeterStage`, the existing `Aurora` canvas and the
  existing Next.js code-splitting; no competing renderer, registry or runtime. PASS.
- **Audio**: no audio source, cue, volume or scheduling change; the hub remains the only
  preparation path. PASS.
- **Spec Kit workflow**: specify → plan → tasks → implement; one feature directory. PASS.
- **Build size**: no new dependency or asset; the build stays far below 495 MiB. PASS.
- **Security**: no auth, data, secret, network or permission change. PASS.

## Phase 0 — Research and baseline

- Reproduced the mobile baseline on the production build: Lighthouse 54/54, FCP 1.2 s, LCP 4.9–5.1 s,
  TBT 1.96–2.0 s, SI 1.8 s.
- Confirmed that the 3D canvas is the dominant remaining task: shrinking it to 1 × 1 in a throttled
  Playwright run reduced TBT from ~10 s to ~6.6 s; removing the Aurora or the leaves alone did not.
- Confirmed the first scene creation starts before the first contentful frame and runs as one long
  task; deferring it by two frames preserved the composition and cut TBT to ~730 ms.
- Confirmed the Aurora draws four full-screen radial gradients per frame at device DPR.
- Confirmed the celebration and finale are static imports but only mount after Start.

## Phase 1 — Design

### Change 1: defer scene creation (`components/LuckyMeterStage.jsx`)

Schedule `create` through two `requestAnimationFrame` callbacks, then a zero-delay timer. The first
two frames let the server-rendered composition and the resting leaves commit. Cancel both frames in
the effect cleanup, alongside the existing timer and scene disposal, so Strict Mode's first mount
cannot create a context.

### Change 2: Aurora sprite cache (`components/Aurora.tsx`)

Create one 256 × 256 offscreen canvas per wisp colour, with the same radial gradient stops
(1 / 0.4 / 0 endpoints) and the same 128 px radius. Draw with the frame transform and
`globalAlpha = opacity`; the old code used `rgba(..., opacity)` endpoints, which is mathematically
equivalent. Cap the Aurora backing store at ratio 1 for this soft layer only; sharp layers are not
touched.

### Change 3: route code split (`components/DailyResonance.tsx`)

Replace the static `CosmicEventStage` and `LuckyMeterSkyWriting` imports with `next/dynamic` and
`ssr: false`. Both are already conditionally mounted after Start; no render condition changes.
The celebration chunk loads when its stage mounts. The finale chunk is fetched as soon as a reading
exists, so its download overlaps the wheel and celebration, and the saved Spark start and
`spark-write` cue wait for that chunk before they begin. A slow download cannot play audio over an
empty slot or save progress the glyphs have not reached.

## Phase 2 — Verification

- Focused Vitest suites for the arrival leaves, daily-resonance lifecycle/frame gate and arrival
  canvas; TypeScript; production build.
- Local Lighthouse 13.8 mobile (`runtimeMobile`) and desktop (`preset=desktop`) against
  `pnpm run start`, with the same machine and flags for the baseline and final builds.
- Playwright: clean storage, confirm the resting leaves and hidden Start, press Start, confirm no
  loading screen, complete the reading, capture console errors.
- Visual spot-check of the arrival, breeze and finished states against baseline captures.
- Record build size; confirm no dependency, lockfile or configuration change.

## Project Structure

### Documentation

```text
specs/289-lucky-meter-performance/
├── spec.md
├── plan.md
├── tasks.md
├── evidence.md
└── checklists/requirements.md
```

### Source

```text
components/Aurora.tsx             # wisp sprite cache + CSS-resolution backing store
components/DailyResonance.tsx     # dynamic celebration/finale imports
components/LuckyMeterStage.jsx    # two-frame deferred scene creation
```

## Complexity Tracking

No constitutional violation. The only new mechanisms are a per-colour sprite map inside the
existing Aurora component and `next/dynamic`, both local to the files that already own the work.
