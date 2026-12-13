# Active Context — Lucky Meter gold CTA sheen (Spec 292)

**Updated:** 2026-12-13

**Base:** main at 449963c (Spec 291, PR #2162, merged). This branch merged
main after PR #2162.

**Task branch:** freebuff/gold-cta-sheen

**Spec Kit feature:** specs/292-gold-cta-sheen

## Current task

Remove the desktop PageSpeed “non-composited animation” finding on
`https://luckypickcanada.ca/lucky-meter` without changing the gold skin, timing,
hover, press, glow or reduced-motion behaviour.

## Implemented

- The shared `.gold-3d-btn::after` sheen still animates `background-position`
  for every other gold CTA.
- The four Lucky Meter gold controls (Start, Home and both Share buttons) add
  `gold-sheen` and one `gold-sheen__clip` span. The span is button-sized,
  inherits the button radius and clips with `overflow: hidden`; its `::before`
  is a 260 % layer with the same 105 deg gradient.
- The layer moves from `translateX(-98.4615%)` to `translateX(36.9231%)` over
  the same 6 s ease-in-out cycle and the same 0–58 %, 58–88 %, 88–100 %
  holds. That path equals the old `background-position: 160% → -60%` at
  `background-size: 260%`.
- The reduced-motion block also stops and hides `.gold-sheen__clip::before`,
  and the focused test uses a depth-counting CSS block helper instead of a flat
  closing-brace search.

## Verified

- The CSS-only variant (wide `::after` plus `clip-path`) was rejected: at 4.2 s
  it differed by 1,423 pixels, all at the pill ends, max 42/255.
- Final A/B pixel diff at 0, 3.48, 4.2, 5.28 and 6.0 s on Start and Home:
  0 pixels above 8/255, max 2/255. DPR 2 at 4.2 s: max 2/255. Hover and
  pressed at 4.2 s: 0 pixels above 8/255, max 1/255 when cropped to the button.
- Focused Vitest 5/5 and `tsc --noEmit` pass after the review repair. The
  clean production build is 430,769,837 B = 410.82 MiB (limit 495 MiB).
- Reduced-motion browser check: `animation-name: none`, `opacity: 0`, and
  0 pixels > 8/255 (max 0) between 0 s and 4.2 s. Normal motion still reports
  `goldCtaSheenTransform` and moves (1,532 pixels > 8/255, max 23).

## Scope

- No change to the label, layout, audio, arrival timing, renderer, seasonal
  palettes, CSP, Turnstile or third-party scripts.
- The shared sheen, Tip Jar and Suggestion effects stay as they are.
- Spec 291's desktop night-sky crop is now present from main; this change does
  not alter it.

## Related work

- PR #2162 (Spec 291) merged as main `449963c`.
- PR #2163 is the current PR for this task.
