# Active Context — Lucky Meter gold CTA sheen (Spec 292)

**Updated:** 2026-12-12

**Base:** main at 704da7e (Spec 290, PR #2161, merged).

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
- `__tests__/gold-cta-sheen.test.js` guards the CSS, the four controls and the
  retained shared rule.

## Verified

- The CSS-only variant (wide `::after` plus `clip-path`) was rejected: at 4.2 s
  it differed by 1,423 pixels, all at the pill ends, max 42/255.
- Final A/B pixel diff at 0, 3.48, 4.2, 5.28 and 6.0 s on Start and Home:
  0 pixels above 8/255, max 2/255. DPR 2 at 4.2 s: max 2/255. Hover and
  pressed at 4.2 s: 0 pixels above 8/255, max 1/255 when cropped to the button.
- Focused Vitest 4/4 and `tsc --noEmit` pass. The production build and the
  combined size gate are recorded in `specs/292-gold-cta-sheen/evidence.md`.

## Scope

- No change to the label, layout, audio, arrival timing, renderer, seasonal
  palettes, CSP, Turnstile or third-party scripts.
- The shared sheen, Tip Jar and Suggestion effects stay as they are.

## Related open work

- PR #2162 (Spec 291 desktop sky crop) is open and unmerged. This branch is
  based on main `704da7e`, so it does not include that PR's changes.
