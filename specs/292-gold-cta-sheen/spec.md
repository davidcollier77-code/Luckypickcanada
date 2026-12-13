# Spec 292 — Lucky Meter gold CTA sheen

**Task group:** performance (`.freebuff/deep-dive.md`, `.freebuff/testing.md`)

## Problem

PageSpeed desktop reports one non-composited animation on
`https://luckypickcanada.ca/lucky-meter`. The shared gold CTA sheen animates
`background-position` on `.gold-3d-btn::after`, a paint-only property. On the
Lucky Meter the Start, Home and both Share controls use that sheen.

## Evidence

The first attempt kept the shared pseudo-element and moved the same 2.6×
gradient with a transform inside a pill `clip-path`. A frame-by-frame pixel
diff at 1350 × 940 found **1,423 differing pixels at 4.2 s**, all in the outer
quarter of the button, maximum channel delta **42/255**. A wide layer's own
rounded clip cannot follow the button's rounded ends. The CSS-only version is
rejected.

## Scope

- Give the four `/lucky-meter` gold controls a button-sized clipping span with
  a 2.6× gradient layer inside. Move the layer with `transform`.
- Disable the shared `::after` sheen for these controls only.
- Keep the shared rule for every other gold CTA on the site.
- Keep the gradient, 6 s ease-in-out timing, 58 %/88 % holds, hover, press,
  glow and reduced-motion behaviour unchanged.

## Out of scope

No change to the label, layout, audio, arrival timing, renderer, seasonal
palettes, CSP or Turnstile. No change to Tip Jar / Suggestion
(`.gold-btn-glow`), which already use their own shimmer.

## Acceptance criteria

1. The sheen moves with a transform inside a clipped layer; no
   `background-position` animation remains on the four controls.
2. Pixel diff at 0, 3.48, 4.2, 5.28 and 6.0 s: no pixel differs by more than
   8/255, maximum delta ≤ 2, checked on the Start and Home controls.
3. Hover and pressed states match the old sheen.
4. The shared `::after` sheen remains for every other gold CTA.
5. Under `prefers-reduced-motion: reduce`, the clipped sheen is hidden and
   does not animate; a focused test guards it.
6. A focused test, TypeScript, the production build and the 495 MiB gate pass.
