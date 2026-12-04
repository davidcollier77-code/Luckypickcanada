# Implementation Plan: Lucky Meter Page Composition and Containers

**Feature**: `specs/264-lucky-meter-composition`

**Branch**: `freebuff/de975cee3a5a1fa1a3a9d487`

## Summary

Two files hold the page composition and every container: `app/globals.css` (the responsive shell,
the corner controls and the closing-note panel) and `app/lucky-meter-client/LuckyMeterClient.js`
(one added class on the existing closing block). The instrument, its geometry, the palettes, the
selection behaviour and every hook stay untouched.

## Technical Context

- Next.js 16 App Router, React 19, Tailwind CSS 4, the existing CSS cascade in `app/globals.css`.
- The page shell is `.lucky-meter-experience`; the content padding lives on its
  `.relative.z-20` child and is set by Tailwind classes.
- The corner controls are `.lucky-finish-controls`, `.lucky-countdown--dock`,
  `.lucky-home-btn` and `.lucky-share-btn--dock`; the new material is CSS only.
- The closing note is the block below the meter; it gains the `lucky-meter-note` class.
- Browser verification uses the repository Playwright wrapper against the production build.

## Constraints

- Preserve the DOM: only one class is added, and no element, hook or text changes.
- Preserve the Milky Way picture, the Aurora, the seasonal palettes, the audio and the lifecycle.
- Do not touch `meter-layout.js`, `meter-scene.js`, `app/lib/lucky-meter/**` or the storyboard.
- The reserve above the instrument is expressed in viewport height, not a fixed pixel value, so a
  short phone gives the band less room instead of clipping a destination.

## Composition contract

| Block | Phone | Tablet / desktop | Container |
| --- | --- | --- | --- |
| Corner controls | 2.15 rem chips | unchanged chips, wider padding | gold hairline on dark enamel |
| Written band | viewport-derived padding, soft field | same field, wider instrument | boxless radial field |
| Instrument | 92 vw, 84 vw under 701 px height | existing growth | none (scene supplies it) |
| Destinations | unchanged anchors | unchanged anchors | unchanged |
| Closing note | rounded panel | same panel, wider | gold hairline on dark enamel |

## Build order

1. Add the Spec 264 CSS section: rhythm variables, written band, corner controls, closing note,
   phone composition from viewport height and the short-phone instrument scale.
2. Add the `lucky-meter-note` class to the existing closing block.
3. Update the responsive composition suite with the short-phone fold assertions.
4. Rebuild, measure the production output, and re-render the composition at 320, 390 and 1440.

## Verification

- `pnpm run test` (full Vitest suite) and `pnpm exec tsc --noEmit`.
- `./freebuff-verify.sh --pre-submit` (whitespace, Spec Kit gate, Python checkers).
- `CI=1 ./scripts/playwright-cli.sh test tests/visual/lucky-meter-responsive-composition.spec.ts`.
- Production build measured with the repository's 495 MiB rule.
- Rendered evidence captured at 320 × 568, 390 × 844 and 1440 × 900 and inspected.
