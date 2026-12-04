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
- The line is declared once with the loaded family and the approved display size:
  `font-family: var(--font-playfair), "Playfair Display", "Iowan Old Style", Georgia, serif`,
  `font-size: clamp(1.05rem, 2.4vw, 1.85rem)`, `line-height: 1.45`, `font-style: italic`,
  `font-weight: 600`.
- The reduced-motion override for the line follows the base rule, so it now takes effect.
- The closing flourish is absolutely positioned: `position: absolute`, `left: 50%`,
  `bottom: .1rem`, `transform: translate(-50%) scaleX(0)`.
- The dead panel selectors (`__header`, `__label`, `__quote`, `__rule`) are gone from the built CSS.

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
