# Implementation Plan: Lucky Card Reveal magical plasma capture choreography

**Branch**: `freebuff/d648d98b3d0d44af234b5860` | **Date**: 2026-12-21 | **Spec**: `specs/329-lucky-card-plasma-capture/spec.md`

## Summary

Extend the existing `app/lucky-card-reveal.js` component only: keep the Spec 327/328 3D card, lighting overlays, Motion keyframes, tier identities, artwork and lifecycle. Add live-frame shadowed Canvas helpers for a persistent plasma gather (core, orbital filaments, probing tendrils), live-perimeter capture attachments (12 ordered sites, hooks, tethers, outline tracer, tension response) and brief bounded surface washes; restructure pre-flip Canvas timing so each beam touches the card at the existing 0.4 s contact, follow the real card box/projected width through the final grip and 3D flip, and add a short post-flip release/transfer before the unchanged molten aftermath. Refine audio scheduling to the measured asset envelopes and add one locally bundled Mixkit plasma-charge bed through the existing Web Audio/Howler system. Extend structural and real-flow Chromium coverage.

## Technical Context

- **Stack**: Next.js 16.5.1 App Router, React 19.3.1, Motion (`useAnimate`), Howler + Web Audio, Canvas 2D, Tailwind/inline CSS, Node v26.15.1, pnpm 10.30.3.
- **Dependencies**: none added. Existing helpers only: `getGraphicsProfile`, `getCanvas2DContext`, `watchContextLoss`, `onVisibilityChange`, `useAnimate`.
- **Assets**: one new local audio file from Mixkit Sound Effects Free License (Mixkit 904 "Electricity reactor buzz", 12.06 s mp3 preview asset, ~375 KB), documented in `public/sounds/lucky-card-audio-sources.md`. Card artwork untouched.
- **Testing**: Vitest structural guards (`__tests__/lucky-card-reveal-presentation.test.js`, `__tests__/reveal-audio-delivery.test.js`), Playwright real-flow spec `tests/visual/lucky-card-reveal-vfx.spec.ts` on desktop 1440×900 + mobile-390 + mobile-412, `tsc --noEmit`, Prettier, clean production build/budget check.
- **Constraints**: no new renderer/clock/timeline/preloader/registry/audio system/dependency/route/DOM lighting marker; timings, hit counts, selection, storage, wording, sharing and navigation unchanged; reduced motion mounts zero canvases; production output strictly below 495 MiB.

## Constitution Check

- **Single source of truth**: reuse the existing component, Canvas passes, `ELECTRIC`/`TIER_METAL` palettes, `particlesRef` state, Motion sequence and audio schedulers. Pass.
- **Verify before acting**: inspected live production `/reveal`, local dev `/reveal`, the full component, measurement probe for assets, guards and Playwright spec. Pass.
- **Implementation sequence**: spec → plan → tasks → implement, then test and review. Pass.
- **Protected systems**: no payment, auth, database, deployment, secrets or governance changes. Pass.
- **Resource conservation**: one runtime file, one small local audio asset (~0.36 MiB), bounded Canvas work; build size measured. Pass.

## Design decisions

1. **Live card frame each rendered frame** (`readCardMetrics(cardRef.current)` + `readProjectedCardWidth(live.w, cardFlipRef.current)`): one read per frame shared by strike lighting, capture geometry and final flip tracking. Pre-flip strikes use live centre; post-flip continues to use `postFlipMetrics`. Depth/bounds are unchanged.
2. **Pre-flip Canvas timeline** (existing Motion/audio milestones unchanged): non-final hit approach 0→0.4 s to the live perimeter point facing the beam corner (optional `approachX/approachY` on `drawElectricalStrike`), wrap/hold/fade ring 0.4→1.4 s around the live card box with perimeter-fitting `ringSquash` and `minRadius`; final hit advances the same way (0→0.4 approach, 0.4→0.6 grip/latch, 0.6→1.8 flip tracking). Sparks continue to originate from contact at 0.4 s.
3. **`drawPlasmaGather`**: continuous background core on the beam side (layered radial gradients, pulse, short rays), clockwise orbital plasma filaments (5–7 desktop, fewer on detail, split between background and foreground near-side segments), and 2–4 probing tendrils that reach to the next un-captured perimeter site and withdraw before contact. Strength scales with `gatherProgress = elapsed / finalContactAbs` and `tierPower`.
4. **`drawPlasmaCapture`**: 12 module-level perimeter sites clockwise from top-left (`PLASMA_CAPTURE_SITES`), `captureLevel = (hitIndex + smoothstep(0.26, 0.52, hitLocalTime)) / totalHits` (clamped; stays 1 through final flip). For each gripped site (`grip = clamp01(captureLevel * 12 - index)`): perimeter hook coil on background + foreground, corner/edge curl fingers, contact glint, and a taut curved tether to the beam-side plasma core. A perimeter thread grows with `captureLevel`; a controlled outline tracer runs around the perimeter and is brighter on captured segments. A `cardPerimeterPoint(p, frame)` helper follows live centre, height, scale and projected width (collapses onto the edge-on card mid-flip). Final grip adds constriction rings collapsing onto the perimeter and a pulled-in core.
5. **Manifestation wash**: inside `drawPlasmaCapture`, a bounded `screen`-blended diagonal gradient band clipped to the live rounded card path, 0–0.34 s after each contact (final grip ≤0.8 s), max alpha ≤0.22, skipped once the card is near edge-on. No artwork or DOM overlay changes.
6. **`drawCaptureRelease`**: first 0.55 s of the post-flip window draws residual outline, detaching tethers and edge sparks on both passes before the unchanged `drawMoltenBurnout`, handing captured energy into the tier metal ignition points.
7. **Audio sync**: extend `scheduleWebAudio` with an optional `ramp` (`{to, duration}`) gain ramp. Re-time existing cues to measured envelopes: impact delay `contact - 0.02`, seek `0.24`, duration `1.2`, fade `0.85`; card shake `contact - 0.03`, duration `0.62`, fade `0.35`; final lock `contact - 0.04`, duration `0.85`, fade `0.15`; final discharge at flip start with seek `1.45`, duration `2.7`, fade `1.5`; reveal snap at `flipEnd - 0.62`, seek `0.6`, duration `0.85`, fade `0.25`. Mirror in Howler fallback with scheduled fades/stops. Add `plasmaCharge` (`/sounds/lucky-card-plasma-charge.mp3`, Mixkit 904) to the single preload-fetch map, `createStandardHowls`, `requiredKeys`, the ramp schedule (0.05 → tier peak 0.46/0.52/0.58 at final contact; fade 1.6 s ending flip end + 0.4 s) and the Howler fallback. Existing cues, files, Howl volumes, flickers and post-flip arc remain.
8. **Guards and QA**: keep every Spec 327/328 guard string and threshold. Extend `lucky-card-reveal-presentation.test.js` with a plasma-capture/audio-sync contract block; extend `reveal-audio-delivery.test.js` for the new cue; add real-flow Playwright tests sampling gather presence, contact tracking, persistent progressive perimeter capture, bounded interior wash, final grip/flip tracking, post-flip transfer and instrumented Web Audio schedule offsets. Review captures for all tiers/desktop/mobile.

## Project Structure

```text
specs/329-lucky-card-plasma-capture/
├── spec.md
├── plan.md
├── research.md
├── tasks.md
├── checklists/requirements.md
└── evidence/measurements.md          # written during verification

app/lucky-card-reveal.js              # capture helpers, navigation, timeline, audio sync
public/sounds/lucky-card-plasma-charge.mp3
public/sounds/lucky-card-audio-sources.md
__tests__/lucky-card-reveal-presentation.test.js
__tests__/reveal-audio-delivery.test.js
tests/visual/lucky-card-reveal-vfx.spec.ts
memory-bank/{activeContext,techContext,progress}.md
.specify/feature.json
```

## Verification

- Focused Vitest: reveal presentation, audio delivery, tier presentation, collection, smart scheduling, motion integration, graphics capabilities, mobile accessibility.
- `pnpm exec tsc --noEmit`, Prettier write/check on changed supported files, `git diff --check`.
- Clean production build (`rm -rf .next && pnpm run build`), combined `.next` + `public` size strictly below 495 MiB.
- Production Playwright `tests/visual/lucky-card-reveal-vfx.spec.ts` on all three projects + adjacent `lucky-reveal-selection.spec.ts`; capture review of gather, strike/contact, progressive grip, final latch, mid-flip and completed reveal on desktop and mobile for all tiers; remove temporary captures.
- `./freebuff-verify.sh --pre-submit`; evidence and Memory Bank; commit, push and regular PR per `PR_SUBMISSION.md`.
