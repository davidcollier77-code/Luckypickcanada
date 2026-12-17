# Resonance Card verification and measurements (Spec 314)

Recorded 2026-12-17 from the production build served at `http://127.0.0.1:3000/lucky-meter`
(Node v24.22.1, pnpm 10.30.3, headless Chromium with software WebGL/SwiftShader).

## Evidence set

The permanent evidence is six representative production-rendered cards, one 390 CSS px
dialog preview and this record. Every card was downloaded from the real Save PNG action in
`tests/visual/lucky-meter-resonance-card.spec.ts`.

- Four cards (`card-real-*.png`) come from the **real Start → finish → Share → Save PNG**
  journey in fresh browser contexts with empty Local Storage. The production flow creates
  the reading with `createDailyResult`, saves it, displays it, passes that `result` into
  `ResonanceCardShareDialog`, and renders the card from `buildResonanceCardModel(result)`.
  To make the evidence repeatable, the automated test supplies the four random draws per
  visitor; there is no production test hook and no fixture result is seeded.
- A separate real-random production run in four fresh browser contexts observed the same
  four readings (Winter 73% / 16, Spring 71% / 45, Summer 15% / 26, Autumn 19% / 12) with
  `beforeStorage: null` and distinct downloaded PNGs. The deterministic real-flow test
  reproduces those readings so the committed evidence stays stable.
- `card-winter.png` and `card-high-100.png` are seeded historical/boundary fixtures
  (retired Winter 24% / 12 and High 100% / 50), not production defaults.
- The 5% / Lucky Number 5 fixture remains only as an internal boundary test in the automated
  suite. It is not a production default, not the primary preview, and no 5% card is stored
  as product evidence.
- `preview-phone-390.png` is captured from the real Start-to-Share Spring visitor in the
  `mobile-390` project.

| File | Reading | Season | Palette | Dimensions | Bytes |
| --- | --- | --- | --- | --- | ---: |
| [card-real-winter.png](card-real-winter.png) | 73% / 16, Evergreen `#145A32`, Spark 8 | Winter edition, 15 January 2027, No. 15 | Winter | 1200 × 1500 | 2,138,945 |
| [card-real-spring.png](card-real-spring.png) | 71% / 45, Blossom Blush `#D4809A`, Spark 23 | Spring edition, 15 April 2027, No. 105 | Spring | 1200 × 1500 | 2,166,089 |
| [card-real-summer.png](card-real-summer.png) | 15% / 26, Wildflower Gold `#E0B23C`, Spark 9 | Summer edition, 15 July 2027, No. 196 | Summer | 1200 × 1500 | 2,173,771 |
| [card-real-autumn.png](card-real-autumn.png) | 19% / 12, Maple Red `#A83232`, Spark 24 | Autumn edition, 15 October 2027, No. 288 | Autumn | 1200 × 1500 | 2,146,845 |
| [card-winter.png](card-winter.png) | 24% / 12, retired Evergreen `#2C4A3B`, Spark 5 (fixture) | Winter edition, 15 January 2026, No. 15 | Retired winter | 1200 × 1500 | 2,131,053 |
| [card-high-100.png](card-high-100.png) | 100% / 50, Golden Citrine `#D6B85A`, Spark 1 (boundary fixture) | Summer edition, 15 July 2027, No. 196 | Summer | 1200 × 1500 | 2,160,643 |
| [preview-phone-390.png](preview-phone-390.png) | Spring 71% / 45 dialog from the real Start-to-Share visitor, 390 × 844 | — | — | 390 × 844 | 236,115 |

All six cards pass the PNG signature and IHDR checks (width 1200, height 1500, `image/png`).
Frame, cosmic sky, red `LUCKY METER` banner, twelve-chamber wheel, central medallion with
percentage and tier, fixed golden maple-leaf pointer at 7:30, curved spout, cut-crystal
vessel on its turned gold foot, Little Spark, Left Lucky Colour / Right Lucky Number
plaques, footer brand row, twelve-segment palette strip, `luckypickcanada.ca` and the
entertainment-only notice were inspected visually on the production renders. The retired
winter card keeps its retired twelve-colour palette and #2C4A3B vessel/swatch/plaque. The
100% / 50 card keeps percentage and Lucky Number independent.

## Real Start-to-Share visitor evidence

`tests/visual/lucky-meter-resonance-card.spec.ts` includes
`generates each card from that fresh visitor’s completed reading`. Each visitor receives a
new browser context with empty Local Storage, a fixed midday local date and no seeded result.
The test clicks Start, waits for the revealed reading and Share, compares the stored
`result` with the visible percentage/tier, opens Share, checks the preview image decodes at
1200 × 1500 with alt text built from that exact result, saves the PNG and verifies its
instrument bounds, palette strip and hash.

| Visitor (fresh context) | Before Start | Stored result | Preview text and PNG |
| --- | --- | --- | --- |
| Winter, 2027-01-15 | `localStorage` null | 73%, High Resonance, Lucky Number 16, Evergreen `#145A32`, Spark 8 | Exact match; SHA-256 `b61373d166e2bc61…` |
| Spring, 2027-04-15 | `localStorage` null | 71%, High Resonance, Lucky Number 45, Blossom Blush `#D4809A`, Spark 23 | Exact match; SHA-256 `d9f67492a68fb3fa…` |
| Summer, 2027-07-15 | `localStorage` null | 15%, Low Resonance, Lucky Number 26, Wildflower Gold `#E0B23C`, Spark 9 | Exact match; SHA-256 `b0b787007062e7d3…` |
| Autumn, 2027-10-15 | `localStorage` null | 19%, Low Resonance, Lucky Number 12, Maple Red `#A83232`, Spark 24 | Exact match; SHA-256 `f4bfb093e977fb6c…` |

The desktop journey ran all four fresh visitors (1 passed, 1.4 min on the production build):
the four stored readings had distinct percentages, Lucky Numbers, colours, Little Sparks,
seasons and PNG hashes. `mobile-390` ran the Spring visitor and captured
`preview-phone-390.png`; `mobile-412` ran the Summer visitor. Both mobile projects passed
in 31.7 s combined. No reading-generation logic, percentage, palette, number or Spark data
was changed for this correction.

The dialog's preview `alt` text is exactly:
`${seasonName} Resonance Card: ${percentage}% ${tierLabel}, ${colour.name} (${hex}), Lucky Number ${luckyNumber}. ${spark.message}`.
The preview image is the actual generated PNG blob; Save PNG downloads those same bytes.

## Instrument and chrome bounds

Measured directly from the six PNGs with the same pixel predicates as
`tests/visual/lucky-meter-resonance-card.spec.ts`:

| Card | Banner top | Wheel lip diameter at y=410 | Vessel foot visible bottom | Wheel saturation ratio | Max palette-strip RGB distance |
| --- | ---: | ---: | ---: | ---: | ---: |
| card-real-winter | 153 | 420 | 770 | 0.648 | 13.8 |
| card-real-spring | 153 | 420 | 770 | 0.703 | 9.4 |
| card-real-summer | 153 | 420 | 770 | 0.632 | 12.2 |
| card-real-autumn | 153 | 420 | 770 | 0.677 | 11.7 |
| card-winter | 153 | 420 | 770 | 0.543 | 13.3 |
| card-high-100 | 153 | 420 | 770 | 0.684 | 12.2 |

- Shared card camera target: wheel centre (600, 410), wheel outer-lip diameter 420 px,
  banner projection ≈160 px and vessel foot projection ≈782 px (`getShareCardFraming` and
  `projectCardPoint`; asserted by `__tests__/lucky-meter-share-card-layout.test.js`).
- Rendered banner top is 153 px (within the 160 ± 8 px bound), lip diameter is 420 px
  (within 420 ± 4 px) and the instrument is uncropped.
- The visible gold foot base ends at y=770 px. The production vessel geometry sits slightly
  in front of the Z = 0 projection plane, so this is 4 px above the nominal 774–790 px pixel
  band derived from the 782 ± 8 px projection target. The Playwright guard for the actual
  pixel bound is 755–795 px; the foot is fully visible with a clear gap above the Little
  Spark divider and no clipping or collision. This pixel-level offset is recorded as a
  measured limitation, not hidden.
- Supporting pixel counts (real Spring 71% / 45): medallion bright pixels 1,174, vessel
  bright pixels 18,067, plaque warm pixels 17,710, footer bright pixels 5,696, pointer warm
  pixels 2,883. Every card asserted >150 medallion, >3,000 vessel, >3,000 plaque, >1,000
  footer, >500 pointer and whole-instrument visibility.
- Palette strip samples at y=1290 match every palette entry within 13.8 RGB distance
  (assertion limit 40), including the retired winter palette.
- Phone preview: at 390 CSS px the card is fully contained in the dialog, all three actions
  are visible, touch targets are at least 44 px, and the preview has reading-summary alt text
  matching the real Spring reading.

## Real-font fit audit

`tests/visual/lucky-meter-resonance-card-fit.spec.ts` loads `/lucky-meter` once per project
with the production Cinzel / Playfair Display / Manrope stacks, records real browser text
widths once and runs the production `auditCardTextFit` helpers without rendering the cross
product.

| Project | Result | Runtime |
| --- | --- | ---: |
| desktop (1440 × 900) | 1/1 passed | 10.7 s (final build); 10.2 s earlier |
| mobile-390 (390 × 844) | 1/1 passed | 20.5 s |
| mobile-412 (412 × 915) | 1/1 passed | 20.4 s |

Covered content sets, all passing with `failures: []` and `passed: true`:

- 30/30 Little Sparks: verbatim, at most 2 lines, size 32–38 px, width ≤ 940 px, height
  ≤ Spark region 798–953 px.
- 48/48 seasonal colour names: single line, size 32–42 px, width ≤ 304 px, no ellipsis.
- 96/96 percentages 5–100: size 48–64 px, width ≤ 136 px, including the raised percent sign.
- 3/3 tier labels: Low Resonance (5–30), Medium Resonance (31–65), High Resonance (66–100),
  size 10–12 px, width ≤ 136 px, tracking floor respected.
- 50/50 Lucky Numbers 1–50: size 64–96 px, width ≤ 210 px.
- 4/4 season edition labels, deterministic date lines including `No. 366`, brand/footer
  brand rows, URL `luckypickcanada.ca` (≥36 px backing store) and the full entertainment
  notice.
- 390 CSS px readability scaling (×390/1200): Spark ≥10 px, colour name ≥10 px, percentage
  ≥15 px, Lucky Number ≥31 px, URL ≥15 px.

## Model and layout coverage

Focused Vitest (`lucky-meter-share-card-{model,layout,still,test}.test.js`,
`resonance-card-share-dialog.test.jsx`, `lucky-meter-share.test.js`): 95/95 passed before the
final CSS/test cleanup; the final full suite also passed (below).

- Seasons and boundaries: 28 February, 29 February leap day, 1 March, 31 May, 1 June,
  31 August, 1 September, 30 November, 1/31 December and year boundary resolve through
  `getSeasonForDateKey`; deterministic date and ordinal edition labels.
- Seasonal palettes: all 48 seasonal colours map to the expected chamber index and wheel
  angle with the exact production palette; all four season palettes and palette strips are
  asserted. Summer is not hard-coded.
- Retired winter: `winter-evergreen` `#2C4A3B` resolves to the retired twelve-colour palette
  and selected chamber; the newer `#145A32` is treated separately by
  `getPaletteForStoredColour`.
- Legacy colour: a stored colour outside the seasonal palette keeps its stored
  name/hex/finish on the vessel, swatch and plaque, uses the reading date's active palette
  with `selectedIndex = -1` and no highlighted/drained chamber, and never mutates a palette.
- Independence: 5% / 50, 100% / 1 and other non-corresponding pairs render stored percentage
  and stored Lucky Number with no derivation. Tier boundaries 5/30/31/65/66/100 and Lucky
  Number 1/5/50 are covered.
- Invalid date/result/palette input rejects with typed `ResonanceCardError`; no guessing.
- Still scene contract: explicit 1200 × 1500 transparent surface, high-quality profile capped
  at 1× pixel ratio, card camera framing, production environment/artwork reflection,
  scene-native plaque/bar/transient effects hidden, complete banner/wheel/medallion/pointer/
  spout/vessel kept, settled state applied immediately, single render, no live loop, no
  resize/pointer/audio bindings, disposal of owned resources/host, and live path unchanged
  when `still` is omitted.

## Sharing branch matrix

Verified in `__tests__/lucky-meter-share.test.js`,
`__tests__/resonance-card-share-dialog.test.jsx` and the Playwright card spec on desktop,
mobile-390 and mobile-412:

| Branch | Observed result |
| --- | --- |
| `canShare({ files })` accepts PNG | Primary label `Share image`; one `navigator.share` call with `{ files: [File], title, text, url }`; file named `resonance-card-2027-07-15.png`, `image/png`, >10 KB; dialog closes only on `shared`. |
| Native share cancelled (`AbortError`) | Dialog stays open with preview usable; empty status; no clipboard write; no failure message. |
| File sharing unsupported (`canShare` missing/false/throws) | Primary label `Share as text`; text payload unchanged (`files` absent); Save PNG and Copy text remain. |
| Native image share non-Abort failure | Existing text copied to clipboard; status `Image sharing unavailable — text copied instead.`; preview stays open. |
| Native text failure / clipboard fallback failure | Truthful status (`Text copied.` / `Couldn't copy text.`); no false success. |
| Save PNG | Browser downloads exact preview bytes named `resonance-card-YYYY-MM-DD.png`; 1200 × 1500 PNG signature/IHDR verified on all three projects. |
| Copy text | Uses `buildShareText`; reports `Text copied.` or failure truthfully. |
| Card generation fails (forced `toBlob` failure, WebGL/scene/timeout paths) | Existing text flow runs with existing `Copied ✓` / failure labels and 2400 ms timer; the dialog closes after the flow completes. If automatic fallback cannot complete (for example after a slow timeout expires the click activation), the dialog stays open with a direct Share as text action that runs from a fresh activation. No generic or non-production card is shown. |
| Close/Escape during preparation | AbortController cancels generation, late result ignored, offscreen host count 0, focus returns to opener, no object URL leak. |
| Focus/scroll/accessibility | `role="dialog"`, `aria-modal="true"`, labelled title/description, focus trap and background inert, Escape/backdrop dismissal, status region, ≥44 px phone actions. |
| Rapid repeat | Only the dialog starts generation; one active generation at a time; no second WebGL context or prewarm. |

## Playwright projects and final runs

Production build served on port 3000; commands run with `pnpm exec playwright test` and
`./scripts/playwright-cli.sh`.

| Spec | desktop (1440 × 900) | mobile-390 (390 × 844) | mobile-412 (412 × 915) |
| --- | --- | --- | --- |
| `lucky-meter-resonance-card.spec.ts` — real Start-to-Share journey | 1 passed (1.4 min, fresh visitors ×4) | 1 passed (Spring visitor, preview captured) | 1 passed (Summer visitor) |
| `lucky-meter-resonance-card.spec.ts` — full spec | 6 passed (6.0 min) | 5 passed, 1 skipped | 5 passed, 1 skipped |
| `lucky-meter-resonance-card-fit.spec.ts` | 1 passed (10.7 s final build) | 1 passed (20.5 s) | 1 passed (20.4 s) |

The full card-spec run on the production build (single worker) passed 16 tests with 2 expected
skips in 10.8 min. The seasonal multi-card fixture test is desktop-only by design; the other card tests
(preview/PNG, real Start-to-Share journey, native share branches/cancellation/text share,
forced generation failure fallback, close during preparation) run on all three projects.
Screenshot evidence was regenerated from the final build; phone evidence comes from the
`mobile-390` project.

## Repository checks

- Focused real-flow Playwright after the owner correction: desktop 1 passed (1.4 min),
  mobile-390 + mobile-412 2 passed (31.7 s); full card spec after the owner correction:
  16 passed, 2 skipped in 10.8 min (desktop 6 passed in 6.0 min; mobile projects 5 passed /
  1 skipped each).
- Focused Vitest (6 card/share/dialog test files): 95/95 passed (unchanged runtime).
- Full Vitest: 169 files / 2,129 tests passed (86.2 s).
- `pnpm exec tsc --noEmit`: passed.
- Prettier `--write` then `--check` on changed supported JS/JSX/TS/JSON files and
  `tests/visual/shard-plan.json`: passed. `app/globals.css` is intentionally excluded from
  whole-file Prettier formatting: the committed baseline is not Prettier-clean, and
  reformatting existing rules breaks pre-existing CSS contract tests (`button-experience`,
  `gold-cta-sheen`, `lucky-meter-sky-writing`). The appended `.resonance-share-*` block was
  formatted by Prettier before being appended to the restored baseline.
- Playwright impact map and shard plan updated: both new specs are selected for Lucky Meter /
  DailyResonance / ResonanceCardShareDialog changes; `__tests__/playwright-smart-scheduling.test.js`
  now expects 26 committed specs and verifies the two-shard balance.
- Production build (`rm -rf .next/dev && pnpm build`): `.next` 458,706,334 B + `public`
  38,557,795 B = **497,264,129 B (474.23 MiB)**, strictly below the 495 MiB limit.
- `SPEC_KIT_BASE_REF=<base-HEAD> ./freebuff-verify.sh --pre-submit`: passed (exit 0):
  whitespace check, Spec Kit task-artifact gate for Spec 314 and 445 Python QA-checker tests.
  The advisory focused-test warning refers to a synthetic fixture inside the checker test
  suite, not a repository test file.
- Repository artifact measurement: `design-concepts/resonance-card/` 18 files / 43,982,819 B
  (41.95 MiB, approved reference only, unchanged); `specs/314-resonance-card-sharing/` has
  spec/plan/tasks/checklist, six cards (four real Start-to-Share visitors plus two fixtures),
  one real-visitor phone preview and this file; `memory-bank/` has four files / ~0.18 MiB.

## Limitations

- Headless Chromium uses software WebGL (SwiftShader), not a physical GPU or phone. On this
  host the still render plus PNG encode is typically about 8–13 s against the product's
  15 s timeout; the final runs passed, but software-GL timing has little headroom.
- No physical phone, camera roll, real OS share sheet or native Web Share API was available;
  native image sharing, cancellation and text fallbacks were verified with injected browser
  stubs and the existing unit/component/Playwright suites.
- No subjective design review or print/color-managed display check was performed; the
  approved cosmic backdrop, gold frame, typography, colour arrangement and instrument
  materials were reviewed on the saved production renders only.
- The visible vessel foot base ends 4 px above the nominal 774–790 px band from the Z = 0
  projection target (770 px measured, 782 px projected); see Instrument and chrome bounds.
