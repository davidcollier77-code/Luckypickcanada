# Evidence: Lucky Meter Page Composition and Containers

**Date**: 2026-12-04

**Build**: clean production build, measured at 398.16 MiB (`.next` + `public`,
417,495,833 bytes)

**Renderer**: production build served by `next start`; Chromium through
`./scripts/playwright-cli.sh` (WebGL active, canvas host ready at every measured size).

## Rendered captures

- [Phone 390 × 844](evidence/phone-390.png) — finished reading
- [Desktop 1440 × 900](evidence/desktop-1440.png) — finished reading

## Measured composition (CSS pixels, finished reading)

| Block | Before 390 | After 390 | Before 320 | After 320 | Before 1440 | After 1440 |
| --- | --- | --- | --- | --- | --- | --- |
| Content top | 120 | 128 | 120 | 105 | 88 | 88 |
| Stage top / bottom | 226 / 698 | 233 / 705 | 222 / 604 | 204 / 558 | 214 / 846 | 226 / 858 |
| Stage width | 359 | 359 | 290 | 269 | 480 | 480 |
| Colour bar bottom | 670 | 676 | 583 | 539 | 804 | 817 |
| Lucky Number bottom | 615 | 621 | 537 | 496 | 736 | 749 |
| Corner controls height | 103 | 96 | 97 | 93 | 94 | 116 |
| Horizontal overflow | none | none | none | none | none | none |

The 320 × 568 result is the material change: the colour bar previously ended
15 px below the fold and now ends 29 px above it, with the Lucky Number 72 px
above it. The composition at 390 and 1440 sits 7 px and 12 px lower, keeping
the reserved band above the instrument.

## Automated verification actually run

- `pnpm run test` — 126 files, 1,529 tests passed.
- `pnpm exec tsc --noEmit` — clean.
- `CI=1 ./scripts/playwright-cli.sh test tests/visual/lucky-meter-responsive-composition.spec.ts --project=desktop`
  — 8 passed, 2 opt-in evidence tests skipped (1.8 min). The project runs each
  test at its own viewport, so it covers desktop, tablet, landscape phone,
  320 px and the four phone widths.
- `pnpm build` — succeeded; 408.35 MiB, strictly below the 495 MiB limit.

## Reviewer repairs

Pullfrog's review found two CSS cascade conflicts in the new Spec 264
section. Both were real and are now repaired:

- The countdown chip's padding and value type were declared in Spec 264 and then
declared again in the later Spec 227 block, so the Spec 227 values were the ones
rendering. The chip is now declared once, in the Spec 264 container family; the
Spec 227 block keeps only the dock clock's icon.
- The new `.lucky-finish-controls` row spacing was declared after the
short-landscape and ≤360 px safeguards, so equal specificity made it override
their tighter padding and gap. Those two adjustments are now restated after the
Spec 264 rule, so the narrow and short layouts keep their intended spacing.

The result was unchanged at 390, 1440 and the 320 px fold (the chip previously
rendered with the Spec 227 values), and re-verified after the repair:
`CI=1 ./scripts/playwright-cli.sh test tests/visual/lucky-meter-responsive-composition.spec.ts --project=desktop`
— 8 passed, 2 opt-in evidence tests skipped (5.0 min), and the full suite —
126 files, 1,529 tests passed. The clean build after the repair measured
398.16 MiB.

## Limitations

- The committed captures are the finished reading only; the idle and mid-run
  compositions were measured but not committed.
- The evidence pack shows the current local date's season (winter); no palette
  was changed, so other seasons follow the same CSS.
