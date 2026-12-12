# Evidence — Spec 292

## CSS-only attempt (rejected)

The shared rule was tested on the homepage's `gold-3d-btn` CTA at 1350 × 940,
DPR 1. The `::after` became a 260 % layer with a pill `clip-path` and a
transform. Phases are milliseconds into the 6 s cycle.

| Phase | Pixels > 8/255 | In the end quarters | Max delta |
| --- | --- | --- | --- |
| 0 | 0 | 0 | 1 |
| 3,480 | 0 | 0 | 1 |
| 4,200 | 1,423 | 1,423 | 42 |
| 5,280 | 0 | 0 | 1 |
| 6,000 | 0 | 0 | 1 |

At 4.2 s the sweep is visible and every difference is at the pill ends. The
wide layer's own clip cannot follow the button's rounded ends. The variant was
not kept.

## Final clipped-span A/B

The production build of `/lucky-meter` was captured with the shared `::after`
sheen (old) and the clipped span (new) on the same page. The region includes
the whole control and 24 px of padding. DPR 1.

| Phase | Start, pixels > 8 | Start max | Home, pixels > 8 | Home max |
| --- | --- | --- | --- | --- |
| 0 | 0 | 1 | 0 | 0 |
| 3,480 | 0 | 1 | 0 | 0 |
| 4,200 | 0 | 2 | 0 | 2 |
| 5,280 | 0 | 1 | 0 | 0 |
| 6,000 | 0 | 1 | 0 | 0 |

DPR 2 at 4.2 s: Start 0 pixels > 8, max 2; Home 0 pixels > 8, max 2.

Hover at 4.2 s, cropped to the button: 0 pixels > 8, max 0. Pressed at 4.2 s:
0 pixels > 8, max 3 with padding. The button's own hover/pressed pixels are
unchanged.

The Start control reported `goldCtaPulse` and `goldCtaSheenTransform`; it no
longer reports `goldCtaSheen`.

## Checks

| Check | Result |
| --- | --- |
| Focused Vitest `__tests__/gold-cta-sheen.test.js` | 4/4 passed |
| `tsc --noEmit` | passed |
| Production build | passed |
| Combined `.next` + `public` | 479,565,088 B = 457.35 MiB (limit 495 MiB) |
| Built stylesheet contains `gold-sheen__clip` | passed |

## Limits

- Lighthouse's `non-composited-animations` audit was not run in this session.
  The animation property is now `transform`, and the old `background-position`
  animation is absent from the four controls; the live audit needs the deploy.
- The two Share controls are covered by the focused test and the shared CSS,
  but only Start and Home were captured. They appear after the reading.
- The browser uses software rendering on this VM. The diff proves geometry and
  colour, not GPU cost.
- No PageSpeed score is claimed. The report can only be re-measured after this
  change is deployed.
