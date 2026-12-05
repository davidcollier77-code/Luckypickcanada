# Active Context — The Little Spark Finale (Spec 268)

**Updated:** 2026-12-04
**Base:** `main` at `62d55c89` (PR #2122, the spout and vessel finish family), verified locally as
`FETCH_HEAD` before branching. The wheel phase (Spec 265, #2118) is in that base through the earlier
merge; the receptacle phase's own PR is merged as #2122 and left untouched.
**Task branch:** `freebuff/de975cee3a5a1fa1a3a9d487-spark-finale`
**Spec Kit feature:** `specs/268-lucky-meter-spark-finale`

## Current task

Phase 4 is the grand finale of the whole Lucky Meter refinement: the moment the Crystal Ball's
GoldenLeaf writes the Little Spark across the night sky. The line itself is the centrepiece — warm
illuminated italic gold in the loaded display face at the measured composition-safe size, arriving as written ink, in a sky
that never moves while the sentence is written into it, closed by a drawn gold flourish. The missing
flourish and the Sky Writing CSS cleanup are supporting work, not the definition.

The thirty Little Sparks, their selection (uniform, excluding only the newest), their one-entry daily
history, their punctuation weighting and the 3,800–5,200 ms writing window are frozen: the phase only
consumes them.

## Browser verification of the current font (gate, done)

Measured in real Chromium against the production `https://luckypickcanada.ca/lucky-meter` before any
change:

- The finale renders in the loaded **Playfair Display** (`PlayfairDisplay-Regular`, `isCustomFont: true`);
  **no fallback to Iowan Old Style or Georgia**, so the family declaration was left alone.
- Of 25 Playfair faces, **0 are italic**; italic text rendered from `PlayfairDisplay-Regular` — a
  synthesised oblique.

The font fix was therefore limited to requesting the genuine italic cut in `app/fonts.js`; the built CSS
now registers 24 italic Playfair faces with real woff2 files. The new build's browser measurement could
not run (workspace loopback unreachable from the automation browser, preview host requires sign-in), and
`evidence.md` records that limitation.

## Implemented

- **One sky-writing line declaration.** `.lucky-sky-writing__text` now holds the values that render today
  in the loaded family through `var(--font-playfair)`, at `clamp(1.05rem, 1.9vw, 1.42rem)` with a 1.55
  line-height. The larger display-scale trial was reverted after composition measurements showed overflow.
  The stale Cormorant duplicate is gone.
- **Written into still sky.** Every started word renders all its glyphs, revealed ones as
  `data-state="revealed"` and the rest as `data-state="pending"` with `visibility: hidden`, so the word's
  full box is reserved from its first glyph and no completed glyph can move. The finale exposes
  `data-revealed`, and the maple-leaf tip waits at the start of the line and then sits on the writing edge.
- **A short directional ink-in.** Each glyph arrives with 300 ms of opacity and `translateX`/`scaleX` from
  the writing edge, with no blur filter, while the storyboard's schedule and completion are untouched.
- **The closing stroke.** In the written state a decorative, unannounced gold flourish is drawn under the
  line; it is absolutely positioned so it adds no height to the finale or the meter, and it completes
  inside the existing 2,800 ms hold (160 ms delay + 1,000 ms), before Home and the countdown.
- **One reduced-motion block.** The sky-writing overrides now sit after every sky-writing base rule, so
  reduced motion actually presents the complete line and the complete flourish.
- **Sky Writing CSS cleanup.** The dead `__header`, `__rule`, `__label` and `__quote` rules and the
  stale duplicate `__text` are removed; `.lucky-sky-writing__ribbon` and the aurora/shaft layers are kept.

## Verification

With Node 26.14.0 and TypeScript 7.0.2:

- `pnpm exec vitest run __tests__/lucky-meter-sky-writing.test.jsx` — 14 passed.
- `pnpm run test` — 128 files, 1,560 tests passed.
- `pnpm exec tsc --noEmit` — clean.
- `SPEC_KIT_BASE_REF=62d55c89 ./freebuff-verify.sh --pre-submit` — passed; one pre-existing advisory
  focused-test finding in `__tests__/hero.test.js`, outside this diff.
- `pnpm run build` — succeeded; combined `.next` + `public` measured at 455.77 MiB (477,904,896 bytes),
  strictly below 495 MiB. The number includes this workspace's persistent build cache.

Not run locally: Playwright (CI Visual QA owns the layout, composition and rendered checks) and the new
build's browser platform-font measurement, for the reason above.

## Open handoff

- One regular, non-draft PR against `main`, left open and unmerged.
- `app/globals.css` is protected: the PR description carries the authorization attestation and needs the
  owner's `/approve-protected-files <digest>` for the final head and description.
- The merged receptacle branch and its history were not rewritten, and `specs/267-lucky-meter-receptacle-materials`
  was not touched.
