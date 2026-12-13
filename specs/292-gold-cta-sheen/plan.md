# Plan — Spec 292

## Approach

1. Keep the shared `.gold-3d-btn:not(.gold-btn-glow)::after` rule and keyframes
   for every page that is not the Lucky Meter.
2. Add a `.gold-sheen` modifier that turns off the shared `::after` background
   and animation on the four Lucky Meter gold controls.
3. Add one `<span class="gold-sheen__clip" aria-hidden="true">` as the last
   child of each control. The span is `position: absolute; inset: 0;
   border-radius: inherit; overflow: hidden; pointer-events: none`.
4. Give that span a `::before` layer that is 260 % of the button width, holds
   the existing 105 deg gradient and moves with `transform: translateX()`.
5. The old background-position 160 % → −60 % on a 260 % image is the same path
   as `translateX(-98.4615%)` → `translateX(36.9231%)` of the 260 % layer.
6. Keep `6s ease-in-out infinite` and the 0–58 %, 58–88 %, 88–100 % keyframe
   percentages.
7. Add `__tests__/gold-cta-sheen.test.js` to guard the CSS, the four controls
   and the retained shared rule.
8. Under `prefers-reduced-motion: reduce`, stop and hide
   `.gold-sheen__clip::before`, matching the shared `::after`.
9. Use a depth-counting CSS block extractor in the guard so nested keyframe
   braces cannot truncate the inspected block.

## Files

- `app/globals.css`: new modifier, clip span and transform keyframes.
- `components/ResonanceButton.tsx`: class and span for Start.
- `components/DailyResonance.tsx`: class and span for Home and both Share
  controls.
- `__tests__/gold-cta-sheen.test.js`: focused guard.
- `specs/292-gold-cta-sheen/`: this record.

## Preservation

- Same artwork, gradient, speed, phase, hover, press, glow and reduced-motion
  behaviour.
- No JS behaviour, audio, timing, layout, CSP or third-party change.
- Other gold CTAs keep the shared sheen and its current look.

## Verification

- A/B pixel diff on the production build: old `::after` sheen versus the new
  clipped layer at five frozen phases, with the pill ends in view. Pass only
  with no pixel > 8/255 and maximum delta ≤ 2.
- Hover and pressed captures at 4.2 s.
- Focused Vitest, `tsc --noEmit`, production build, size gate.
- Local Lighthouse desktop: the sheen animation is composited; no score claim.
