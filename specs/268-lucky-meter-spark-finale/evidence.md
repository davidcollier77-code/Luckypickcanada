# Evidence: The Little Spark Finale

## Base and branch

- `main` is `62d55c8927cb95be6871388df9867e737b618cb3` (`feat(lucky-meter): give the spout and vessel one finish family`, #2122). Verified locally before branching: `git rev-parse FETCH_HEAD` and `git rev-parse 62d55c89^{commit}` both returned that commit.
- The new branch is cut from it; the merged receptacle branch was left untouched.

## Browser verification of the current production font (before any change)

Measured in a real Chromium against `https://luckypickcanada.ca/lucky-meter` on 2026-12-04.

The finale's class and a probe using `var(--font-playfair)` were both inspected through
`CSS.getPlatformFontsForNode`, and the loaded face set was read from `document.fonts`.

| Node | Platform font | `isCustomFont` |
| --- | --- | --- |
| `.lucky-sky-writing__text` | `Playfair Display` / `PlayfairDisplay-Regular` | `true` |
| `var(--font-playfair)` probe | `Playfair Display` / `PlayfairDisplay-Regular` | `true` |
| deliberate Georgia probe | `Georgia` / `Georgia-BoldItalic` | `false` |

- Resolved `font-family`: `"Playfair Display", "Iowan Old Style", Georgia, serif`.
- `--font-playfair` resolved to `"Playfair Display","Playfair Display Fallback"`.
- **25** Playfair faces in `document.fonts`, **0** of them italic; the loaded Playfair faces were
  `Playfair Display | normal | 600` and `Playfair Display Fallback | normal | normal`.
- `italic 600 16px "Playfair Display"` resolved to the **regular** face, so italic was synthesised.

**Conclusion**: the loaded Playfair font *is* used and there is **no fallback to another serif**, so no
font-family change was made. The only justified font-policy change was loading the genuine italic cut.

## Built-output verification (after the change)

The production build (`pnpm run build --webpack`) was inspected directly:

- **24** Playfair `@font-face` rules with `font-style:italic` (weights 400–900 across subsets) beside
  **24** normal ones; the italic sources resolve to real files in `.next/static/media`, all present
  (for example `000030d1699f2fb3-s.woff2`, 9,548 bytes).
- The final line is declared once with the loaded family at the measured composition-safe size:
  `font-family: var(--font-playfair), "Playfair Display", "Iowan Old Style", Georgia, serif`,
  `font-size: clamp(1.05rem, 1.9vw, 1.42rem)`, `line-height: 1.55`, `font-style: italic`,
  `font-weight: 600`.
- The reduced-motion override for the line follows the base rule, so it now takes effect.
- The closing flourish is absolutely positioned: `position: absolute`, `left: 50%`,
  `bottom: .1rem`, `transform: translate(-50%) scaleX(0)`.
- The dead panel selectors (`__header`, `__label`, `__quote`, `__rule`) are gone from the built CSS.

## Review follow-up

- A single `lucky-spark-cursor` tip is rendered for the whole writing pass. Before the change the tip was
  attached to the last glyph of every fully revealed word, so `A small light is enough.` showed two tips at
  `data-revealed=6` and three later; the component now reserves the tip on the last started token only.
- `__tests__/lucky-meter-sky-writing.test.jsx` now asserts one tip at the start, after the finished word
  `A small` and mid-word in `A small light i`; all 14 focused tests pass.
- **The display-scale type was measured and reverted.** The first local Playwright run failed six composition
  tests on the earlier build: `desktop finished state` measured the plaque at 926.26 px against a 900 px
  viewport and `landscape phone` measured the colour panel at 414.38 px against 390 px. The line now keeps
  today's size (`clamp(1.05rem, 1.9vw, 1.42rem)`, 1.55 leading); after `pnpm build` the nine selected
  composition tests pass (`9 passed`).
- The first Playwright run served the prebuilt `.next` from before the CSS edit, so it measured stale CSS.
- `__tests__/hero.test.js` does not exist in the repository, its history or `origin/main`; the
  `it.only('runs alone')` text exists only as a fixture inside `.github/scripts/test_review_pr_changes.py`.

## Not verified

- **The new build's browser platform-font measurement was not run.** The workspace loopback server was
  started (`next start` answered HTTP 200 and served the stylesheets), but the automation browser cannot
  reach the workspace loopback (`ERR_CONNECTION_REFUSED`) and the platform preview host requires
  sign-in in that browser. The rendered check on the deployed build therefore belongs to CI Visual QA
  after merge.
- No Playwright suite was run locally; the PR-triggered Visual QA owns the layout and composition
  assertions, including the 320 px stage-above-Spark contract.
- No screenshots were taken or committed, and no visual baseline was updated: no committed baseline
  covers the Lucky Meter.

## Properties asserted before the change

- No completed glyph moves: every started word renders all of its glyphs, the pending ones hidden, so the
  word's final box is reserved from its first glyph.
- The flourish completes inside the existing 2 800 ms final hold (160 ms delay + 1 000 ms draw), well
  before the dock's 3 600 ms deadline, so no timing changed.
