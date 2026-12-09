# Implementation Plan: Lucky Meter Arrival Polish

**Branch**: `freebuff/540dc809b78f4bdc6741a9b4` | **Date**: 2026-12-09 | **Spec**: `specs/284-lucky-meter-arrival-polish/spec.md`

## Summary

Add one readiness gate around the existing Lucky Meter stage and leaf canvas so the first visible introduction frame is the complete instrument with all 34 leaves already resting. Remove the whole-scene CSS entrance but keep the light bloom. Replace the arrival whoosh with two genuine Mixkit woodland recordings, layered and faded through the existing Howler cue path. Add a route-scoped fixed-body scroll lock with scrollbar compensation, top reset and `history.scrollRestoration` restoration. Preserve every wheel, palette, selection, persistence and result behaviour.

## Technical Context

- **Framework**: Next.js App Router, React 19, JavaScript and TypeScript components.
- **Existing systems reused**: `LuckyMeterStage`, `LuckyMeterArrivalLeaves`, `arrival-leaves.js`, `storyboard.js`, `audio.js`, `event-audio.js`, the shared adaptive frame loop, the resource-readiness hub and the existing CSS fallback.
- **Audio**: Howler.js, the existing shared sound set and event-cue layers. Two new same-origin WAV derivatives; no new dependency.
- **Testing**: Vitest (pure modules and jsdom), Playwright (desktop 1440×900, 390×844, 412×915, plus a 360×780 check).
- **Constraints**: no new renderer, no new audio system, no duplicate timing source, no wheel changes, production build below 495 MiB.

## Constitution Check

- **One timing source**: the 2.8 s hold, 2.8 s breeze and 0.7 s Start beat remain in `STORYBOARD_TIMING`; the readiness gate adds no new introduction duration.
- **One renderer per surface**: the existing Three.js stage and Canvas 2D leaves remain; the CSS fallback remains the no-WebGL composition.
- **Audio architecture preserved**: Howler, the shared set, eager core loading and the event-cue vocabulary remain; only the arrival cue's sources and fade metadata change.
- **Preservation**: wheel choreography, percentage progression, synchronization, wheel cues, palettes, colour values, selection, tier rules, persistence and result behaviour are untouched.
- **Accessibility**: the leaf canvas stays `aria-hidden`; the Start gate, reduced motion, Home and Share remain functional; pinch zoom is preserved.
- **Build size**: two WAV derivatives add about 0.6 MiB; the build remains measured against the 495 MiB cap.

## Design

### Readiness gate

`DailyResonance` owns three states: `stageReady`, `leavesReady` and `arrivalReady`.

- `LuckyMeterStage` reports `onReady` when the complete 3D canvas is fully opaque, when the CSS fallback is the final renderer, or when the parent's bounded fallback locks the CSS composition.
- `LuckyMeterArrivalLeaves` draws the resting pile while hidden, reports `onReady` after that first draw, and starts its clock only when `active` becomes true.
- `arrivalReady` becomes true when both are ready. The experience root exposes `data-arrival-pending` and hides only the stage and leaf canvas with `visibility: hidden` until then. No opacity or transform entrance is used.
- The stage and leaves become visible together; the leaf clock starts in the same reveal. The light bloom starts with the reveal.
- Bounds: 5 s for the stage (then lock the complete CSS fallback) and 1.2 s for the leaf canvas. The measured wait is exposed as `data-arrival-ready-ms`.

### Stage readiness

`LuckyMeterStage` keeps the complete CSS fallback beneath the canvas until the canvas reaches full opacity, not merely above zero. The existing `onReady` from the scene means two frames were presented; the stage then waits for the 300 ms opacity transition to finish. If the scene stalls, the parent sets `forceFallback`, which keeps the complete CSS composition and prevents a late canvas swap.

### Arrival audio

Two new same-origin recordings:

- `lucky-meter-arrival-wind.wav`: a 3.0 s excerpt from Mixkit "Breeze through the trees" (2427), 4.0–7.0 s, raised-cosine 0.6 s fade-in and 0.8 s fade-out, 1.4× gain.
- `lucky-meter-arrival-rustle.wav`: a 0.6 s excerpt from Mixkit "Dry leaves sound" (2428), 0.04 s fade-in and 0.25 s fade-out, 2.2× gain.

`audio.js` replaces the `arrivalBreeze` key with `arrivalWind` and `arrivalRustle` in the eager core set. `event-audio.js` layers the wind at 0.50 and two short rustle accents at 0.28 and 0.18, with fade-in, fade-out and delay metadata. `DailyResonance` applies the fades and scheduled stops through the existing `playEventCue` path. The wind fades out by 5.6 s and the last rustle by 5.9 s, before the 6.3 s Start gate. `stopEventAudio` includes both keys, and `handleReveal` stops any remaining arrival audio. The whoosh file remains for `app/lucky-card-reveal.js`.

### Scroll lock

A new `lockExperienceScroll()` helper records the previous inline styles and `history.scrollRestoration`, sets `html` overflow hidden, fixes the body at the top with scrollbar compensation, preserves pinch zoom, resets to the top and marks the document with `data-lucky-meter-scroll-locked`. The cleanup restores every value and removes the marker. A thin `useExperienceScrollLock(active)` hook applies it only on the full route while `!dockReady`; the compact widget never locks.

`app/lucky-meter/layout.js` adds a small inline script that stores the original `history.scrollRestoration`, sets it to `manual` and scrolls to the top before hydration. The hook reads that stored value and restores it on leave. CSS scoped by the marker reinforces the overflow lock.

### Preserved behaviour

- The 2.8 s hold, 2.8 s breeze, 0.7 s quiet beat and Start gate are unchanged.
- The leaf composition, depth order, lift spread, drift, flutter and fade are unchanged.
- The wheel, percentage, pour, transfer, message, celebration, Spark, dock, persistence, sharing and seasonal palettes are unchanged.
- The existing wheel, pour, message, celebration and dock audio cues are unchanged.
- The compact widget is unchanged.

## Project Structure

```text
specs/284-lucky-meter-arrival-polish/
├── spec.md
├── plan.md
└── tasks.md

components/
├── DailyResonance.tsx
├── LuckyMeterStage.jsx
├── LuckyMeterArrivalLeaves.jsx
└── LuckyMeterArrival.module.css

app/
├── globals.css
├── lucky-meter/layout.js
└── lib/lucky-meter/
    ├── audio.js
    ├── event-audio.js
    ├── experience-scroll.js
    └── use-experience-scroll-lock.ts

public/sounds/
├── lucky-meter-arrival-wind.wav
├── lucky-meter-arrival-rustle.wav
└── lucky-meter-arrival-audio-sources.md

__tests__/
├── arrival-breeze-audio.test.js
├── lucky-meter-arrival-canvas.test.jsx
├── lucky-meter-audio-delivery.test.js
├── lucky-meter-event-audio-playback.test.jsx
├── lucky-meter-scroll-lock.test.js
└── lucky-meter-stage.test.jsx

tests/visual/
├── helpers/lucky-meter-state.ts
└── lucky-meter-arrival-entry.spec.ts
```

## Verification Order

1. Focused Vitest suites for the stage readiness, leaf readiness, arrival audio, audio delivery, event cue playback and scroll lock.
2. `tsc --noEmit`.
3. Production build and `.next` + `public` size measurement.
4. Production server plus the arrival Playwright spec at 1440×900, 390×844, 412×915 and 360×780.
5. `./freebuff-verify.sh --pre-submit`, full-diff review, Memory Bank update and one regular, non-draft PR.
