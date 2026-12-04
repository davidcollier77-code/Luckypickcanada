# Implementation Plan: The Little Spark Finale

**Feature**: `specs/268-lucky-meter-spark-finale`

**Branch**: `freebuff/de975cee3a5a1fa1a3a9d487-spark-finale`

**Base**: `main` at `62d55c89` (`feat(lucky-meter): give the spout and vessel one finish family`, #2122, merged 2026-12-04 22:43 UTC). Verified locally before branching: `FETCH_HEAD` is `62d55c8927cb95be6871388df9867e737b618cb3` and `git rev-parse 62d55c89^{commit}` resolves to the same commit. The merged receptacle branch was left untouched.

## Summary

The finale becomes the written sentence it was always meant to be. The line keeps its content, its
schedule and its accessibility, and gains what it lacked: the loaded display face's genuine italic, a
directional ink-in for each glyph, a word whose final box is reserved from its first glyph so nothing
hops, display-scale type on large screens, and a drawn gold flourish that closes the line inside the hold.
The Sky Writing CSS becomes one rule set so it can be tuned in one place.

## Browser verification of the current font (gate)

Measured in a real Chromium against `https://luckypickcanada.ca/lucky-meter` on 2026-12-04, before any
change:

| Question | Result |
| --- | --- |
| Is the loaded Next.js Playfair font used? | **Yes.** `CSS.getPlatformFontsForNode` returns `Playfair Display` / `PlayfairDisplay-Regular`, `isCustomFont: true` for the finale class and for a probe using `var(--font-playfair)`. |
| Does `font-family` resolve to the family? | **Yes.** Resolved `"Playfair Display", "Iowan Old Style", Georgia, serif`; the build publishes `"Playfair Display"` and `"Playfair Display Fallback"`. |
| Is the italic face genuinely loaded? | **No.** 25 Playfair faces, **0** italic; `italic 600 16px` resolves to `PlayfairDisplay-Regular` — a synthesised oblique. |
| Is the browser falling back to another serif? | **No.** Georgia renders only in the deliberate Georgia probe. |

Consequence: no font-family change (the declaration is correct); the only justified font-policy change
is loading the genuine italic cut.

## Technical Context

**Framework**: Next.js 16.4.6 App Router, React 19.3.1, TypeScript 7.0.2 (dev).

**Fonts**: `next/font/google` in `app/fonts.js`; Playfair is `preload: false`, so the new italic face is
fetched only on routes that render the finale.

**Rendering**: DOM and CSS only; no Three.js, no WebGL, no canvas work in this phase.

**Testing**: Vitest with React Testing Library for the component contract, the CSS-source checks and the
name contracts; Playwright in CI Visual QA for the visual and layout contracts.

**Constraints**: production build strictly below 495 MiB; existing presets, palettes, audio, 3D scene,
selection maths, history and timings unchanged; no new dependency.

## Constitution Check

| Gate | Result |
| --- | --- |
| Single source of truth (`AGENTS.md`) | Pass — scoped to the owner's Phase 4 instruction and the D1–D4 approval. |
| Verify before acting | Pass — base `62d55c89` verified locally and through GitHub; font verified in a real browser first. |
| Spec Kit sequence | Pass — specify, plan, tasks precede implementation. |
| Protect core systems | Pass — no payment, auth, database, hosting, deployment or secret change. |
| Resource conservation | Pass — no new dependency; italic face measured against the build cap. |
| Preservation | Pass — messages, selection, weighting, history, palettes, audio, 3D, timings and accessibility untouched. |
| Protected file | `app/globals.css` is protected: the PR carries the authorization attestation and the owner's approval command. |

## Changes

| Area | Now | After | Why |
| --- | --- | --- | --- |
| Line face | Playfair Display 600 italic, **synthetic oblique** | Playfair Display 600 italic from the **loaded italic face** | The approved "beautiful illuminated italic"; the italic cut is the only missing piece. |
| Line size | `clamp(1.05rem, 1.9vw, 1.42rem)` (16.8–22.7 px) | `clamp(1.05rem, 2.4vw, 1.85rem)` (16.8–29.6 px), line-height 1.45 | Display scale for the centrepiece; the phone size is unchanged. |
| Line rules | two conflicting `__text` declarations; later wins | one declaration holding the values that render today plus the approved size | One place to tune the finale. |
| Glyph arrival | 520 ms fade from 0.3 em, 4 px blur, 1.4° rotate | 300 ms directional ink-in, opacity + transform only | Reads as written ink, not condensation; no blur filter at the climax. |
| Word layout | the current word re-wraps mid-word | every word reserves its full width from its first glyph | No completed word moves, no mid-word hop. |
| Closing beat | none; the tip vanishes at `written` | a drawn gold flourish under the line, completed inside the 2 800 ms hold | The "satisfying golden finish". |
| Reduced motion | sky-writing overrides ordered before later base rules | one block after every sky-writing base rule, so it takes effect | Reduced motion must actually apply. |
| Dead CSS | `__header`, `__rule`, `__label`, `__quote` unused | removed | Sky Writing CSS cleanup. |

## Design decisions (approved D1–D4)

- **D1 — line stability**: every started word renders all its glyphs, revealed ones with
  `data-state="revealed"` and the rest with `data-state="pending"` (`visibility: hidden`). The tip renders
  after the last revealed glyph. The finale exposes `data-revealed` (the revealed glyph count). One unit-test
  contract changes from "the visible text grows" to "the revealed count grows"; Playwright's contracts
  (`lucky-spark-message`, `lucky-spark-cursor`, `lucky-spark-finale`) are unchanged.
- **D2 — type**: load the genuine Playfair italic cut in `app/fonts.js`; keep the family declaration
  (browser-verified) but name the family through `var(--font-playfair)` first so the preview build resolves
  the same face.
- **D3 — scale**: step up to display size on large screens only; the compact phone size and the 320 px
  composition are unchanged; the message slot keeps its reserved height so the meter never shifts.
- **D4 — no effect soup**: no particles, no extra sound, no second renderer, no timing change; the writing
  tip still leaves when the line is promoted, and the flourish is the only new closing beat.

## Files

| File | Change |
| --- | --- |
| `app/fonts.js` | Request the genuine Playfair italic cut; preload policy unchanged. |
| `components/LuckyMeterSkyWriting.tsx` | Reveal each glyph by state, reserve each word's width, expose `data-revealed`, draw the flourish in the written state; schedule, completion and accessibility unchanged. |
| `app/globals.css` | One line declaration at display scale, glyph state rules and ink-in keyframes, absolute flourish and its keyframes, reduced-motion block ordered last, dead selectors removed. |
| `__tests__/lucky-meter-sky-writing.test.jsx` | Revealed-count contract, the reserved word (pending glyphs present but hidden), the flourish, the single line declaration and the loaded italic cut. |
| `specs/268-lucky-meter-spark-finale/{spec,plan,tasks,evidence}.md`, `checklists/requirements.md` | This task's artifacts. |
| `.specify/feature.json` | Points at this feature directory. |
| `memory-bank/activeContext.md`, `memory-bank/progress.md` | Current state and milestone. |

## Risks

- **Visual drift**: the size change is visible on large screens, which is the approved outcome; the phone
  layout is unchanged and the composition assertions must still pass.
- **Cascade order**: the reduced-motion overrides only work after the base rules, which is why they move; a
  CSS-source test pins the order.
- **Font payload**: the italic cut adds one family's worth of files but only to routes that render the finale;
  the build is measured against the cap.
- **No committed baseline**: no Lucky Meter screenshot baseline exists, so no baseline is updated and no
  capture is committed; the objective checks belong to CI Visual QA.

## Verification

- Browser verification (done): the platform-font measurement above is recorded in `evidence.md`.
- `pnpm exec vitest run __tests__/lucky-meter-sky-writing.test.jsx`.
- `pnpm run test` and `pnpm exec tsc --noEmit`.
- `SPEC_KIT_BASE_REF=62d55c89 ./freebuff-verify.sh --pre-submit`.
- `pnpm build` with the production size measured strictly below 495 MiB.
- CI owns both Visual QA shards, the 320 px composition suite and the Daily Resonance specs.

## Build order

1. Load the italic cut, then confirm in the browser that the italic platform font is the loaded italic face.
2. Merge the line into one declaration with the approved size and leading.
3. Reveal glyphs by state and reserve each word's width.
4. Draw the absolute flourish inside the hold.
5. Remove the dead selectors and order the reduced-motion block last.
6. Update the tests, then run every check.
7. Update the Memory Bank, then open one regular PR.
