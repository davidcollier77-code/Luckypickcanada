# Implementation Plan: Lucky Meter Arrival, Breeze and Entry

## Summary

Rework the Lucky Meter's introduction into one calm, storyboard-owned sequence (settled pile → hold →
breeze → Start), acknowledge the home-page press on the frame it happens, add a breeze soundscape
through the existing Howler set with a gesture unlock, and move the arrival canvas onto the shared
Spec 281 frame loop. Investigate the compact widget without redesigning it, and remove two obsolete
tracked patch artifacts.

## Technical Context

- **Framework**: Next.js App Router (JavaScript + TypeScript components), React 19.
- **Existing systems reused**: `app/lib/adaptive-performance.js` (`createAdaptiveFrameLoop`,
  `getAdaptivePlan`, `allowSpeculativeAudio`), `app/lib/frame-cadence.js`, the resource-readiness hub,
  the Lucky Meter audio set and event-cue layers, and the storyboard.
- **Testing**: Vitest (pure modules, jsdom component tests), Playwright (desktop 1440×900,
  `mobile-390` 390×844, `mobile-412` 412×915).
- **Constraints**: no new dependency, no second scheduler, no duplicate timing constants, no visual
  baseline updates, production build below 495 MiB.

## Constitution Check

- One timing source: every arrival value is derived from `STORYBOARD_TIMING`; the removed assembly
  phase and its constant are gone, and the instrument's CSS entrance uses the new
  `meterSettleMs` from the same storyboard.
- One animation system per surface: the leaves remain the existing Canvas 2D layer, gated by the
  existing shared loop; the instrument keeps its CSS entrance; no GSAP or rAF loop is added.
- Audio architecture preserved: Howler, the shared sound set, the event-cue layer vocabulary and
  mute/preference handling are unchanged; the breeze is one new cue and one new source entry.
- Adaptive policy preserved: audio preload still obeys `allowSpeculativeAudio`; prefetch policy is
  untouched.
- Accessibility preserved: the canvas stays `aria-hidden`; the press exposes `aria-busy` and a polite
  status; reduced motion draws a still scene and skips the cue.

## The delay, measured before changing anything

- `navigator.connection` in the measurement browser reported `downlink 1.55`, `rtt 100`, so the shared
  plan classified the link as moderate and the prefetch policy as `strong-intent`. Hover therefore
  did not prefetch, and the delegated `pointerdown` handler fired the prefetch as designed.
- Measured press → arrival canvas: 565 ms (desktop, no hover), 1147 ms (desktop, 400 ms hover),
  707 ms (390 px), 1466 ms (412 px). The prefetch is not the defect; the route's chunk set plus RSC
  and hydration are the wait, and the press had no acknowledgment.
- Therefore the prefetch policy and `IntentPrefetchLink` are unchanged. The fix is feedback: a
  synchronous pressed state committed with `flushSync` inside the gesture, plus the audio unlock.
- A route-level `loading.js` shell was implemented and measured: it never appeared, because the
  route payload was already warm and the transition completed in 256–432 ms even with a 700 ms
  delay applied to the route's chunks and RSC. It was removed rather than shipped without evidence.

## Design

### Storyboard and arrival timeline

`STORYBOARD_TIMING` now carries `leafHoldMs: 2800`, `leafBreezeMs: 2800`,
`leafLiftSpreadMs: 900`, `startDelayMs: 700`, and `meterSettleMs: 900`. `ARRIVAL_TIMELINE` derives
`holdMs`, `settleMs`, `breezeMs`, `startDelayMs` and `totalMs`. `ARRIVAL_TOTAL_MS` remains
`totalMs + startDelayMs = 6300`.

### Leaves

`createArrivalLeaves` builds the same depth-sorted pile, now with `liftDelay` spread across the gust
and no assembly fields. `sampleArrivalLeaf` returns a settled state (`y = authored y`, alpha 1) until
the leaf's own lift time, then eases it out with drift, rise, spin, flutter and a fade over the last
48% of its flight. `getArrivalDurationMs` reports the longest leaf, capped at the storyboard's gust.

### Renderer

`LuckyMeterArrivalLeaves` creates the shared loop once, draws the first frame synchronously in
`resize()`, requests frames only while not complete, fires `onBreeze` once when `elapsed` reaches
`restMs`, cancels on hidden and re-requests on visible with `startedAt` shifted by the paused
elapsed, and disposes the loop and timers on unmount. Reduced motion draws one still frame and
finishes at `restMs` with a timer.

### Press acknowledgment and audio unlock

`HomePage` commits `openingMeter` with `flushSync` from `onPointerDown`/`onClick`, exposing
`data-opening`, `aria-busy`, a pressed transform and a polite status. `unlockAudioContext()` in
`app/lib/audio.js` dynamically imports the shared Howler module and resumes its context inside the
gesture; success is cached, refusal is not. Because the route change is a same-document client
navigation, the unlocked context is the one the arrival uses.

### Breeze cue

`arrivalBreeze` joins `SOUND_SOURCES` and the eager core set (reusing
`/sounds/mixkit-cinematic-whoosh.mp3`). `'arrival-breeze'` layers that whoosh at rate 0.58 with the
leaf recording at rate 1.24 as a dry rustle. `DailyResonance` warms the set when
`allowSpeculativeAudio()` permits, passes `onBreeze` only when motion is allowed, and plays the cue
once through the existing `playEventCue`.

### Widget

No change. Evidence and reasoning are recorded in `evidence.md` (FR-009).

### Obsolete artifacts

`components/DailyResonance.tsx.orig` and `.rej` were tracked, unreferenced and superseded by the
applied component; they are removed, and a guard test keeps them out.

## Preserved Behaviour

- Reveal choreography, storyboard stages after the introduction, message, celebration, spark, dock,
  persistence, sharing, the meter's WebGL design, seasonal palettes and artwork are unchanged.
- The tool's audio mix, mute handling, cue vocabulary and activation-gated deferred set are
  unchanged apart from the added breeze cue.
- Prefetch policy, route readiness and the shared frame loop's other consumers are untouched.
- Visual baselines: none exist for the arrival, so none are updated.

## Verification Order

1. Focused Vitest suites for the leaves, arrival canvas, breeze audio/unlock, audio delivery, event
   cues, transfer beam and the artifact guard.
2. `tsc --noEmit`.
3. Production build and the `.next` + `public` size measurement.
4. Production server plus the new Playwright entry spec on all three projects, and instrumented
   probes for the press, the breeze and reduced motion.
5. `./freebuff-verify.sh --pre-submit`, a full-diff review, then the PR handoff.
