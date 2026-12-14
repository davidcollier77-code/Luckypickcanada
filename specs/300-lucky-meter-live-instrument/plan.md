# Implementation Plan: The complete live Lucky Meter on every screen

**Branch**: `fix/lucky-meter-live-instrument` | **Spec**: `specs/300-lucky-meter-live-instrument/spec.md`

## Summary

Delete the two elapsed-time paths that can substitute the CSS meter, keep readiness tied to a
produced and presented frame, keep genuine-failure fallbacks, and make the surface path choose
density only so phone, tablet and desktop receive one complete composition.

## Technical context

- Next.js 16 App Router, React 19, Three.js 0.187, the shared Resource-Readiness Hub, the shared
  adaptive frame loop and the existing seasonal palette and storyboard modules.
- No new dependency, renderer, preloader or animation clock.

## Constitution and repository gates

- `AGENTS.md`: preserve the instrument, palettes, audio, persistence and accessibility; keep the
  production build below 495 MiB; no visual-baseline change.
- `app/lib/graphics/README.md` and `docs/graphics-rendering-architecture.md`: the bounded-work
  contract is updated to the corrected density-only surface policy.
- Resource-Readiness Hub remains the only preparation system: the stage still leases the prepared
  reflection artwork.

## Implementation

1. `app/lib/lucky-meter/meter-scene.js`
   - Remove `READY_WATCHDOG_MS`, `armReadyWatchdog`, `readyWatchdog` and the watchdog-stopped
     restart path.
   - Keep `noteProducedFrame`: a produced frame, then two animation frames, then `onReady`.
   - Context loss clears any pending announcement, reports the failure and resets readiness.
   - A restored context re-announces only through the next produced frame; a stopped surface is not
     woken by the restore event alone.
2. `components/LuckyMeterStage.jsx`
   - Remove the `forceFallback` prop and its branches; the scene is created once per mount and only
     a genuine failure hands the meter to the CSS composition.
   - Remove the retirement polling's elapsed bound: the poll follows the canvas's real opacity and
     stops with the document.
   - A restore event no longer switches the render mode; the scene's next ready signal does.
3. `components/DailyResonance.tsx`
   - Remove `stageFallbackLocked`, the 5 s effect and the prop passed to the stage.
   - Keep the stage/leaves reveal gate, the entry-phase gate and the authored Start fallback.
4. `app/lib/graphics-capabilities.js`
   - Evaluate `renderSurface` before the constrained floor and return the full `high` profile with
     the fitted `maxPixelRatio`. Remove capability and policy causes from the surface path's
     diagnostics.
5. Tests
   - `__tests__/lucky-meter-dimensional-renderers.test.js`: replace the watchdog expectations with
     "no elapsed-time fallback" and "re-announce only after a restored frame".
   - `__tests__/lucky-meter-stage.test.jsx`: remove the forced-fallback test, add the
     still-initializing state, and require a second ready before the canvas returns after a restore.
   - `__tests__/graphics-capabilities.test.js`: surface matrix now asserts one detail tier and
     density-only variation; diagnostics name only the measured canvas.
6. Documents and Memory Bank: graphics contract, current technical context and the progress entry.

## Risks and mitigations

- **A scene that never signals anything now leaves the introduction waiting.** That state requires
  `createLuckyMeterScene` to neither resolve nor reject while the shared loop runs; the creation
  path returns `null` on every genuine inability, and the old timers did not repair a hung import
  either. The measured 13 s start proves the waiting path is the correct one on a slow host.
- **Higher density/detail on weak phones.** The measurement is the canvas budget and the existing
  frame monitor; the owner requires detail parity and allows density and pacing adaptation.
- **Tests that pinned the old contract.** They are updated to the new contract rather than weakened;
  no assertion about genuine failure or the CSS fallback is removed.
