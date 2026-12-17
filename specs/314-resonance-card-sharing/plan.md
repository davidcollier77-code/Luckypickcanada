# Implementation Plan: Resonance Card sharing

**Branch**: `314-resonance-card-sharing` | **Date**: 2026-12-17 | **Spec**: `specs/314-resonance-card-sharing/spec.md`

**Input**: Feature specification from `specs/314-resonance-card-sharing/spec.md`

**Status**: Implemented and verified on the production build (2026-12-17); evidence and measured limitations are in `evidence/measurements.md`.

## Summary

Extend the existing Lucky Meter Share button into an on-demand preview dialog that generates a 1200 × 1500 PNG Resonance Card. The instrument is rendered once by the production Three.js scene in a new optional still mode on a transparent 1200 × 1500 surface, so the twelve-chamber wheel, central medallion, fixed maple-leaf pointer, curved spout and actual cut-crystal vessel come from production geometry and materials. The existing Canvas 2D raster layer composes the approved card chrome around that still layer: cosmic sky, gold frame, masthead, production red `LUCKY METER` banner, medallion percentage/tier, Little Spark, established result plaques, footer, `luckypickcanada.ca` and the entertainment notice.

The card model derives the reading's season from its `dateKey` through `sparks-and-seasonal-colours.js`, reuses the date's twelve exact colours and `getPaletteForStoredColour` for retired winter readings, and keeps the stored colour name, HEX, finish, Spark, percentage and Lucky Number authoritative. Every card is built from the visitor's actual saved completed reading; no sample or fixture is a production default or primary preview. Canvas 2D measures every text block against fixed safe regions; a compact browser-font audit covers all 30 Sparks, 48 colours and both numeric ranges without a rendered cross product. Native image sharing is used when `navigator.canShare({ files: [file] })` accepts the PNG; Save PNG and Copy text are always available; the existing text share flow is the fallback on unsupported or failed generation, with cancellation semantics unchanged. A real Start-to-Share Playwright journey in fresh browser contexts verifies that percentages, colours, numbers, Sparks and season palettes match each visitor's own reading and that distinct visitors receive distinct cards with no carryover.

No new dependency, renderer, scene, asset pipeline, preloader or static seasonal wheel image is introduced. `design-concepts/` and the live reveal stay untouched.

## Technical Context

- **Language/Version**: JavaScript / TypeScript, Next.js App Router, existing pnpm/Node workspace (current VM Node 24.22.1); no package metadata change.
- **Primary Dependencies**: Existing React, production Three.js scene (`app/lib/lucky-meter/meter-scene.js`), existing `app/lib/graphics` surface/stage runtime, existing Canvas 2D share-image patterns, `next/font` Cinzel/Playfair Display/Manrope, existing `app/lib/focus-trap.js`, Web Share API when present. No new dependency or service.
- **Storage**: Existing Local Storage meter state only; no schema or persistence change. The card receives the already-validated `result`.
- **Testing**: Existing Vitest + Testing Library; new pure model/layout tests; new Playwright real-font fit audit and `tests/visual/lucky-meter-resonance-card.spec.ts` on desktop (1440 × 900), mobile-390 (390 × 844) and mobile-412 (412 × 915) against a production build.
- **Target Platform**: Modern desktop and mobile browsers with WebGL and Canvas 2D; browsers without WebGL or with unsupported native file sharing fall back to the existing text flow.
- **Project Type**: Single Next.js repository; pure Lucky Meter modules under `app/lib/lucky-meter/`, dialog under `components/`, focused styles in `app/globals.css`.
- **Performance Goals**: One 1200 × 1500 still frame per preview on demand at the high-quality profile, 1× pixel ratio, no animation loop, no prewarm, one active WebGL context, disposed immediately after composition. Existing page behaviour and bundle size remain essentially unchanged (the share modules and Three scene are loaded only when the instrument path already exists); production build stays strictly below 495 MiB.
- **Constraints**: Preserve the approved concept and live reveal; use production geometry/data; no new asset; no manual recolouring; no hard-coded Summer; no existing screenshot baseline changes; no payment/auth/database/deployment/workflow/dependency/lockfile changes.
- **Scale/Scope**: 3 new Lucky Meter modules, 1 new React dialog, 1 new Playwright spec plus 1 fit audit, extensions to the existing scene, share helper, DailyResonance, styles and tests, and a small evidence set (≤ 6 cards + 1 phone preview + measurements).

## Constitution Check

- **Single source of truth**: Instrument geometry/materials stay in `meter-scene.js` + `meter-layout.js`; geometry/visual values are imported or projected, never copied into card code. Seasons, 12-colour palettes, retired winter palette, date helpers and 30 Sparks stay in `sparks-and-seasonal-colours.js`. Ranges, tiers, labels, share URL and disclaimer stay in `config.js`. Validation/normalization stays in `selection.js`. Share text and fallback semantics stay in `share.js`. The card model only derives a view from those owners.
- **Verify before acting**: Live code was inspected, including scene API/lifecycle, canvas transparency, layout constants, bowl foot/scale, `stageFraming`, `createThreeStage` canvas measurement, `render()` availability, palette/retired helpers, share tests and visual QA selection. The concept seal and leaf match production files byte-for-byte; the concept sky matches `public/images/lucky-meter-night-sky.webp`.
- **Sequence**: specify → plan → tasks complete in this planning run; implementation follows only after approval. `.specify/feature.json` points to `specs/314-resonance-card-sharing`.
- **Protect core systems**: No changes to payments, auth, database, deployment, secrets, workflows, dependencies, lockfile, governance files or unrelated experiences. The live reveal path stays identical when still mode is absent; existing visual baselines are not updated.
- **Resource conservation**: Reuse existing assets, fonts, scene and 2D layer. Generate cards on demand only, with no hidden pre-warm or second scene. Temporary scene host/canvas/object URLs are disposed/revoked; evidence is limited to representative cards and measurements.
- **Accessibility**: Reuse `useFocusTrap` from `app/lib/focus-trap.js`; the dialog exposes proper semantics, focus return, keyboard close, 44 px actions on phone and honest status announcements.

## Project Structure

### Documentation (this feature)

```text
specs/314-resonance-card-sharing/
├── spec.md
├── plan.md
├── tasks.md
├── checklists/
│   └── requirements.md
└── evidence/                         # created during implementation
    ├── card-real-winter.png          # real Start-to-Share visitor: 73% / 16, Evergreen
    ├── card-real-spring.png          # real Start-to-Share visitor: 71% / 45, Blossom Blush
    ├── card-real-summer.png          # real Start-to-Share visitor: 15% / 26, Wildflower Gold
    ├── card-real-autumn.png          # real Start-to-Share visitor: 19% / 12, Maple Red
    ├── card-winter.png               # retired-winter fixture: 24% / 12, retired Evergreen
    ├── card-high-100.png             # boundary fixture: 100% / 50, Golden Citrine
    ├── preview-phone-390.png         # phone dialog from the real Start-to-Share Spring visitor
    └── measurements.md
```

`design-concepts/resonance-card/resonance-card-low-5.png` and the rest of `design-concepts/` are reference material only and are not edited or shipped by this feature.

### Source Code (repository root)

```text
app/lib/lucky-meter/share-card-layout.js       # new: fixed 1200×1500 layout, camera framing, track rects, text-fit helpers
app/lib/lucky-meter/share-card-model.js        # new: pure card model from a validated DailyResult
app/lib/lucky-meter/share-card.js              # new: on-demand Canvas 2D composition, asset/font readiness, PNG File export
app/lib/lucky-meter/meter-scene.js             # extend: optional still mode, explicit surface/camera, hidden panels/FX, settled one-frame render
app/lib/lucky-meter/share.js                   # extend: optional image file payload, copyShareText helper, unchanged text semantics
components/ResonanceCardShareDialog.jsx        # new: accessible preview/loading/actions dialog
components/DailyResonance.tsx                  # Share buttons open preview; existing text share retained as fallback
app/globals.css                                # scoped dialog/preview styles using existing tokens
__tests__/lucky-meter-share-card-model.test.js # new: seasons, boundaries, palettes, retired/legacy, all Sparks/colours/ranges, independence
__tests__/lucky-meter-share-card-layout.test.js# new: camera projection/bounds, layout rects, deterministic fit helpers
__tests__/lucky-meter-share-card-still.test.js # new: still contract, hidden panels, settled state, no live loop, disposal
__tests__/lucky-meter-share-card.test.js       # new: orchestrator/file output, timeout/abort/failure cleanup
__tests__/lucky-meter-share.test.js            # extend: file payload, canShare, cancellation, clipboard/text fallback; keep text tests
__tests__/resonance-card-share-dialog.test.jsx # new: loading/preview/actions/fallback/focus/status
tests/visual/lucky-meter-resonance-card.spec.ts     # new: production card preview/render, download, share branches, mobile/desktop
tests/visual/lucky-meter-resonance-card-fit.spec.ts # new: browser real-font content-fit audit
tests/visual/helpers/lucky-meter-state.ts      # extend only if needed for seeded seasonal card fixtures
tests/visual/impact-map.json                   # register new card specs for Lucky Meter changes
tests/visual/shard-plan.json                   # update weights only if measured runtime requires it
memory-bank/{activeContext,progress,techContext,decisionLog}.md # verified implementation facts/decisions
```

**Structure Decision**: Existing single Next.js app. Three small Lucky Meter modules separate pure layout, pure data mapping and browser rendering so geometry and seasonal rules are unit-testable without canvas/WebGL. The only instrument renderer remains the production Three.js scene; Canvas 2D remains the existing share-raster composition layer.

## Design Decisions

### 1. Card composition and fixed layout (`share-card-layout.js`)

All coordinates are in the 1200 × 1500 backing store. The existing concept metrics are carried forward rather than redesigned:

| Region | Fixed composition |
| --- | --- |
| Canvas / background | 1200 × 1500; full-bleed `public/images/lucky-meter-night-sky.webp` with cosmic depth, season accent glow and selected-colour ambient (≤ 12% alpha), vignette and bottom fade. Existing asset only. |
| Frame | Outer gold rounded rect x 24, y 24, w 1152, h 1452, r 44; inner hairline x 40, y 40, w 1120, h 1420, r 32; corner ornaments matching the approved concept. |
| Masthead | Official seal at (132, 107), radius 34 (`public/logo-official.svg`); `LUCKY PICK CANADA` baseline x 180, y 101 in Cinzel 34 px, tracking 5 px; `DAILY RESONANCE` beneath in Manrope 13 px, tracking 5 px; right-aligned `SEASON EDITION` in Cinzel 20 px and deterministic date + ordinal edition (for example `No. 206`) in Manrope 13 px at x 1100; top rule y 154, x 100–1100 with centre diamond. |
| Instrument still layer | Full 1200 × 1500 transparent scene draw. Framing target: wheel centre (600, 410), wheel lip diameter 420 px, banner top ≈160 px, vessel foot bottom ≈782 px. Complete instrument uncropped. |
| Medallion overlay | Centred on the production wheel well: centre (600, 410), projected well radius ≈89.4 px. Production maple-leaf relief remains visible at the top. Percentage in Playfair Display 700, close to the live hierarchy (max 64 px, floor 48 px, max width 136 px, `%` at 0.42 em raised); tier uppercase Cinzel 700 (max 12 px, floor 10 px, max width 136 px). No percentage anywhere else. |
| Little Spark | Label `LITTLE SPARK` Cinzel 700 14 px, tracking 5 px with rule/diamond ornaments at y ≈ 806 for one line or 798 for two lines, matching the approved concept; quote area x 130–1070, top ≈824, line height 47 px, max two lines, font 38 px Playfair Display italic 600, floor 32 px; ornament flourish fixed at y ≈ 940. Spark block stays within y 798–953. |
| Result plaques | Left x 84, y 974, w 500, h 202, r 22; right x 616, y 974, w 500, h 202, r 22. Established headings, gold borders, inner hairlines and corner dots. Left swatch circle centre (184, 1082), r 46, drawn with stored finish grain/sheen/highlight; colour name x 252, 42 px Playfair 700, single line, max width 304 px, floor 32 px; meta `${season.name} Palette · ${hex}` Manrope 12 px. Right number centred at x 866, 96 px Playfair 700 with starbursts and `1 – 50` beneath. |
| Footer | Divider y 1200; official seal + `LUCKY PICK CANADA` / `THE RESONANCE CARD`; 12-segment palette strip using the exact resolved palette (x 438–762, y 1288, h 5); `luckypickcanada.ca` in Playfair 700 48 px with flanking rules; uppercase entertainment notice in Manrope 600 11 px, tracking 2.5 px, derived from `ENTERTAINMENT_DISCLAIMER`. |

The deterministic camera framing is computed from production geometry instead of magic numbers:

- Read `METER_LAYOUT.wheel.y` (0.62) and `METER_LAYOUT.wheel.lipRadius` (1.116) from `meter-layout.js`.
- `pixelsPerUnit = 420 / (2 * lipRadius) = 188.172`.
- `verticalExtent = 1500 / pixelsPerUnit = 7.9714`.
- `lookY = wheel.y - (750 - 410) / pixelsPerUnit = -1.1869`.
- `lookX = 0`, `fov = 32` (same as live scene), `distance = verticalExtent / (2 * tan(fov / 2)) = 13.90`.
- Projected wheel centre is (600, 410), lip radius 210 px, well radius 0.475 × 188.172 = 89.4 px. Projected vessel foot bottom is y ≈ 782 and banner top y ≈ 160 using production world bounds. `share-card-layout.test.js` asserts these projections; the Playwright still test confirms actual scene `Box3`/pixel bounds within tolerance and allows camera `lookY` calibration only if real banner/vessel plane offsets need ≤ 8 px correction.

Text fit is deterministic and shared between renderer and tests:

- `fitSingleLine(measure, text, { maxWidth, maxSize, minSize, weight, family, tracking })` shrinks in 1 px steps and only lowers tracking within fixed bounds; it returns `{ size, tracking, width, fitted }` and never truncates.
- `wrapQuote(measure, text, style)` wraps on words into at most two lines within 940 px, shrinking from 38 px to a 32 px floor; returns `{ lines, size, lineHeight, fitted }`. Never splits a word or adds an ellipsis; failure is a generation error (text fallback), not a clipped card.
- `fitPercentage` and `fitTier` use the medallion safe width and floors above. All helpers accept an injected `measure(text, fontSpec)` so the renderer uses real Canvas 2D metrics and the Playwright fit audit bridges the same functions to real loaded browser fonts.
- No content is shortened, abbreviated or localised differently; the card uses production labels and `ENTERTAINMENT_DISCLAIMER` verbatim (upper-cased only where the approved concept already uses uppercase display).

### 2. Card model (`share-card-model.js`)

`buildResonanceCardModel(result)` is pure, synchronous and never touches DOM/canvas/storage:

1. Require a valid stored result shape (`validateDailyResult` rules without a random argument; a saved result must already match its own `dateKey`). Reject malformed input with a typed error so the dialog can fall back to text instead of inventing content.
2. Parse `dateKey` with `dateFromLocalKey`; resolve season with `getSeasonForDateKey(dateKey)` (authoritative, same as the live wheel). Invalid date/season rejects.
3. Resolve active palette with `getPaletteForSeasonKey(season.key)`; resolve display palette with `getPaletteForStoredColour(result.colour, activePalette)` so exact retired winter id + HEX gets `RETIRED_WINTER_COLOURS`. Normalize the stored colour with `normalizeStoredColour` and keep stored name/HEX/texture; never replace them with canonical palette values.
4. `selectedIndex = selectedChamberIndex(palette, colour.id)`; `wheelAngleDeg = selectedIndex >= 0 ? POINTER_ANGLE_DEGREES - selectedIndex * CHAMBER_DEGREES : 0`. A preserved legacy colour has index −1: wheel uses the date's season palette, no chamber is highlighted/drained, while vessel/swatch/plaque use the stored colour.
5. Derive masthead date (`en-US`, long month, local `dateKey` parts) and ordinal edition number from UTC components of the calendar date (avoids DST): `dayOfYear = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 86400000) + 1`. Display `No. 206` style without inventing a serial.
6. Keep `percentage`, production tier label, `luckyNumber`, `spark` and `colour` untouched as independent values. Resolve URL host from `new URL(SHARE_URL).host` (`luckypickcanada.ca`), labels from `config.js`, and `ENTERTAINMENT_DISCLAIMER` from config.
7. Return a frozen model with reading fields, season, palette array, palette label, colour (including `texture`), selected index, wheel angle, tier label, Spark, URL/notice and ambient colours (`season.accent` plus stored colour hex at low alpha).

The production reading flow always derives the card from the visitor's saved completed reading: `DailyResonance` passes `result` to `ResonanceCardShareDialog`, which calls `createResonanceCard(result)` and `buildResonanceCardModel(result)`; the dialog does not re-randomise or substitute a fixture. The 5% / Lucky Number 5 / Summer concept is design direction only; it is used inside automated tests as a boundary fixture (5% is a valid real reading, never the default, fixed card, primary preview or saved evidence). No production default reads `5` or `Summer`.

### 3. Production still mode (`meter-scene.js`)

Add one optional `still` option to `createLuckyMeterScene(options)`; with no `still` option the existing live path behaves exactly as today.

- **Explicit surface**: `share-card.js` creates a temporary fixed-position offscreen host (1200 × 1500 CSS px, `left: -20000px`, no pointer events, hidden from assistive tech) containing the WebGL canvas. This gives `createThreeStage` the measurable layout box it requires without altering the shared graphics runtime. Still mode resolves the existing render-quality helper for a 1200 × 1500 surface, forces `maxPixelRatio: 1`, and confirms the backing store is exactly 1200 × 1500 regardless of device DPR.
- **Camera**: `applyFraming` in still mode uses `getShareCardFraming()` from `share-card-layout.js` (`lookX`, `lookY`, `distance`, `fov`) and sets camera aspect 0.8; no `ResizeObserver` is attached.
- **Instrument content**: Reuse the same scene builder in place (no second scene definition). Keep banner, wheel, chambers, medallion/leaf, fixed pointer/arm, spout, vessel glass/foot/rim and static crystal glints. Hide `plaqueGroup` and `barGroup`; disable dust, stream, token, beam, celebration/leaf animations and number-plane content. Pass no number texture to the scene.
- **Lighting/reflection**: Use the production materials and environment at the high tier. Still mode awaits the existing artwork reflection source used by the live scene (within its existing readiness timeout); if unavailable, proceed with the authored procedural environment as the live scene does. Do not set `reducedMotion: true` for still mode because that path intentionally skips the artwork reflection and changes the look.
- **Settled state**: Apply the palette via `setChamberPalette(model.palette)`, selected index via `setSelectedIndex(model.selectedIndex)`, stored colour via `applyColour(model.colour.hex)`, and the settled state immediately (wheel angle landed, selected chamber drain 1 when an index exists, vessel fill 1, pour 0, beam 0, pointer/leaf visible, no number flight). The still path copies the target colour/state directly before rendering; it does not run the live lerp or start `surface.start()`.
- **One frame and cleanup**: Call `stage.render()` once after setup (through the existing surface wrapper), expose `renderSettledFrame()` plus `dispose()`, and leave the live frame loop, pointer wake, audio bindings, visibility handling and resize logic inactive. `dispose()` disposes the surface/renderer/geometries/materials/textures, removes observers/listeners and the offscreen host. If WebGL/Three/scene creation returns null or throws, reject a typed generation error so the dialog falls back to text.

### 4. Card composition and export (`share-card.js`)

`createResonanceCard(result, { signal } = {})` orchestrates one on-demand generation:

1. Build the model; create the 1200 × 1500 2D canvas with `{ alpha: false }`; set `ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'`.
2. Await fonts and existing images using the page's already-loaded production resources: `document.fonts.load` for the exact weights used (Cinzel 600/700, Playfair Display 600 italic + 700, Manrope 600/700/800) plus `document.fonts.ready`; load `public/images/lucky-meter-night-sky.webp`, `public/logo-official.svg` and `public/assets/golden-maple-leaf.svg` as images (browser cache; no new preloader). Font/image waits have bounded timeouts; if the background image cannot load, use the authored deep-space gradient fallback; missing fonts fail to text sharing rather than render substitute typography.
3. Draw the backdrop and ambient glow (season accent + stored colour), frame, masthead and top rule behind the instrument.
4. Create the still scene via `createLuckyMeterScene({ canvas, palette, selectedIndex, colorHex, still: { width: 1200, height: 1500, framing: getShareCardFraming(), hideResultPanels: true } })`, wait for ready/artwork readiness (bounded), call `renderSettledFrame()`, then draw the transparent scene canvas into the card at (0, 0) with `source-over`. Dispose the scene and remove the host in `finally`, even on abort/error.
5. Draw the medallion percentage/tier overlay, Little Spark, restore the approved layout for result plaques (left swatch with finish + name + palette/hex; right actual Lucky Number + range), footer brand row, exact 12-segment palette strip, URL and entertainment notice, and frame corner ornaments. Draw the current season's ambient accents only at low alpha so the cosmic sky/gold identity dominates.
6. Encode with `canvas.toBlob(..., 'image/png')`; reject if null or not `image/png`. Confirm the 2D canvas is 1200 × 1500. Wrap in `new File([blob], \`resonance-card-${model.dateKey}.png\`, { type: 'image/png' })` and return `{ file, blob, model, width: 1200, height: 1500, filename }`.
7. Support abort via `AbortSignal`: check between stages, reject an `AbortError` without producing a preview, never leave a live scene or offscreen host. An overall 15 s generation guard aborts and cleans up so the dialog can fall back to text.

The renderer is a composition function, not a second instrument renderer: it never draws wheel chambers, pointer, spout or bowl paths. If the still scene is unavailable, there is no 2D instrument substitute.

### 5. Sharing flow and fallback semantics (`share.js`, dialog, `DailyResonance.tsx`)

`share.js` keeps `buildShareText` byte-compatible and extends `shareDailyResult(result, options)` with optional `imageFile` and injectable navigator behaviour while preserving the existing default path:

- If `imageFile` is provided and `navigator.canShare({ files: [imageFile] })` returns true (wrap in try/catch; missing/throwing means false), attempt one `navigator.share({ files: [imageFile], title: SHARE_TITLE, text, url: SHARE_URL })`.
- If `canShare` rejects/misses, attempt the existing `navigator.share({ title, text, url })` exactly as today.
- On `AbortError` return `{ method: 'native', status: 'cancelled' }` and never touch the clipboard (applies to both file and text attempts).
- On a non-cancellation native error, fall through to the existing clipboard write and return its result. If clipboard is unavailable/fails, return the existing failed shape.
- Export `copyShareText(result, options)` for the dialog's explicit Copy text action using the same text and clipboard outcome shape, so the fallback and explicit copy share one implementation.
- Add `saveShareFile(file)` (browser anchor download with `URL.createObjectURL`, click, delayed revoke) either in `share.js` or the dialog module; it must be injected/mockable for tests.

`components/ResonanceCardShareDialog.jsx` is portal-mounted to `document.body`:

- **State machine**: `preparing` → `ready` | `failed`; actions `idle` / `sharing` / `saving` / `copying`; inline status for "Copied", "Text copied instead", "Couldn't copy text", `canShare` support. Each open mounts a fresh dialog session, starts exactly one `createResonanceCard(result, { signal })`, stores the object URL for the preview and revokes it on close/unmount; a previous preview or revoked URL cannot survive into the next open.
- **Preview**: render the actual `File` through an object URL in an `<img>` with `alt` summarising the reading (percentage, tier, colour name, Lucky Number, Spark, season); container respects 4:5, max viewport height on phone, and never crops. While preparing show a card-shaped gold loading state with text status. The image is the only preview, never a DOM recreation of the card.
- **Actions**: primary button label and behaviour are computed after the image is ready: "Share image" when `navigator.canShare({ files: [file] })` accepts it, otherwise "Share as text". Secondary buttons: "Save PNG" and "Copy text". Save and Copy are disabled until ready. Save downloads the exact `file`; Copy calls `copyShareText`. On successful image share close the dialog; on `cancelled` stay open with no error/copy; on `copied` fallback show "Image sharing unavailable — text copied instead." and keep the preview; on `failed` show the failure truthfully.
- **Failure and fallback**: If `createResonanceCard` fails, times out or is unavailable, call the existing Daily Resonance text-sharing handler so the visitor gets the current text share flow with unchanged status labels/timer and cancellation semantics; close the dialog when that flow completes or the share sheet is cancelled. If the automatic fallback cannot complete (for example a 15 s timeout expired the click activation and both native share and clipboard are blocked), keep the dialog open with a directly clickable Share as text action that runs the same flow from a fresh user activation. `DailyResonance` retains that old `handleShare` logic as `handleTextShare`; both Share buttons open the preview and pass the opener element for focus return, and midnight reset clears the preview flag and opener.
- **Accessibility and dismissal**: reuse `useFocusTrap` with `returnFocusElement`, `role="dialog"`, `aria-modal="true"`, labelled title, Escape/backdrop/Close dismissal, body scroll lock, `aria-live="polite"` status, 44 px touch targets on phone, and no focusable background. Closing during generation aborts the signal; late results are ignored and cleaned up. Rapid double activation is idempotent (no second dialog/context).
- **Responsive layout**: desktop dialog shows the preview alongside/beside actions within a max-height panel; phone (< 640 px) stacks a 4:5 preview above full-width 44 px buttons, with the panel scrollable if viewport height is short. Scoped `.resonance-share-*` CSS in `app/globals.css` uses existing gold/cosmic tokens; no global token changes.

**Fallback matrix**

| Condition | Behaviour |
| --- | --- |
| WebGL available, image ready, `canShare({files})` true, visitor confirms share | Native share receives `{ files: [file], title, text, url }`; close dialog on success. |
| Native image share cancelled (`AbortError`) | Stay in preview, no error, no clipboard write, preview remains usable. |
| `canShare` missing/false/throwing, native text share available | Primary action is Share as text; closes preview and uses existing native text payload; cancellation still copies nothing. |
| Native text/image share fails non-Abort, clipboard available | Existing clipboard text fallback copies `buildShareText`; dialog reports text copied instead. |
| Clipboard unavailable or rejects | Truthful failure status; preview and Save PNG remain available. |
| WebGL missing/fails, artwork timeout, `toBlob` empty, 15 s timeout, invalid result | Run existing text-sharing flow and close the preview when it completes; if automatic fallback cannot complete, keep the preview open with a direct Share as text action. Never render a substitute card. |
| Visitor closes/Escapes during preparation | Abort generation, discard late output, dispose scene/host, revoke URLs, no status change. |
| Any ready preview | Save PNG downloads exact `resonance-card-YYYY-MM-DD.png`; Copy text copies `buildShareText`; object URLs revoked after use/close. |

### 6. Text metrics and phone readability

The browser fit audit uses a single page load on the meter route where production fonts are already loaded. It reads the resolved font stacks from CSS variables/computed styles, measures each unique string once in the browser, and passes the measurements into the pure layout helpers imported by the Playwright test:

- **All 30 Sparks**: wrap at 38 px → 32 px floor in ≤ 2 lines within 940 px; verifies the Spark region y 798–953 and no plaque/vessel collision.
- **All 48 colour names**: single line at 42 px → 32 px floor within 304 px.
- **All percentages 5–100**: three tier labels and numeric fits (max width 136 px, floor 48 px); checks the longest `100%` and the three longest tier labels.
- **All Lucky Numbers 1–50**: fit at 96 px in the right plaque (single/double digit).
- **Masthead/footer/URL/notice**: season edition labels for all four seasons, longest deterministic date, `No. 366` (leap year), URL and disclaimer fit their regions.

This covers the content sets in one compact audit without rendering 30 × 48 × 96 variants. Playwright rendering is limited to a real Start-to-Share journey for fresh visitors across all four seasons (desktop; one visitor each on mobile projects) plus seeded deterministic seasonal/boundary fixtures: Spring, Autumn, Winter retired, High 100% / 50, Medium 31% / 1, and the 5% / 5 boundary fixture only as an internal test case. The primary phone preview and evidence cards come from the real Start-to-Share journey, never from a 5% fixture. Phone preview answers the 390 CSS px readability requirement (URL ≈ 15.6 px, colour floor ≈ 10.4 px, percentage floor ≈ 15.6 px, number ≈ 31 px, Spark floor ≈ 10.4 px).

### 7. Visual QA, evidence and measurements

- Update `tests/visual/impact-map.json` only to route Lucky Meter changes to the new card spec alongside existing lucky-meter specs; update `tests/visual/shard-plan.json` only if the measured spec runtime makes the existing weight inaccurate. Preserve all existing visual baselines and selectors.
- New Playwright spec runs on desktop, mobile-390 and mobile-412 against a production build (`CI=1` pattern used by existing visual specs). It drives the real Start → finish → Share → Save PNG journey in fresh browser contexts with empty Local Storage (deterministic draw values only for repeatable evidence; no production test hooks), and also seeds boundary/historical fixtures through existing visual helpers/clock controls. It checks:
  - stored reading, preview text and downloaded PNG match exactly for each fresh visitor, with four seasons producing four distinct cards on desktop and no carryover;
  - preview image decodes at 1200 × 1500; screenshot/export evidence from the real Spring visitor;
  - selected seasonal card samples and boundary readings render correctly;
  - Save PNG emits `resonance-card-YYYY-MM-DD.png` with PNG signature and 1200 × 1500 IHDR dimensions;
  - stubbed native image share receives file/title/text/url and cancellation leaves clipboard untouched;
  - unsupported file sharing uses Share as text; non-Abort failure copies text;
  - forced WebGL/`toBlob` failure triggers text fallback;
  - close/Escape restores focus and leaves no open dialog/offscreen host;
  - layout bounds, medallion, plaques, footer URL/notice and phone readability are visible and unclipped.
- Evidence under `specs/314-resonance-card-sharing/evidence/`: at most the six representative cards listed in Project Structure (four real Start-to-Share visitor cards plus retired-winter and 100% boundary fixtures), `preview-phone-390.png` from the real Spring visitor, and `measurements.md` recording stored-result/preview/PNG agreement, distinct cards, card dimensions/bytes, measured instrument bounds, font-fit results, sharing branch coverage, Playwright projects, production build size, and explicit limitations (no physical phone/native OS share sheet, no subjective review).

## Verification and QA Plan

- **Unit/component**: `pnpm exec vitest run` on the new and extended Lucky Meter suites; include existing `__tests__/lucky-meter-layout.test.js`, scene/material/receptacle tests, share tests, DailyResonance stage/share tests and the new model/layout/still/renderer/dialog suites. Full Vitest once the feature is complete.
- **Typecheck**: `pnpm exec tsc --noEmit` (or repository equivalent script).
- **Formatting**: Prettier only on changed supported files; `--write` then `--check`.
- **Browser fit audit**: `tests/visual/lucky-meter-resonance-card-fit.spec.ts` with production fonts; verifies all 30 Sparks/48 names/percentages/numbers without extra renders.
- **Playwright card spec**: `tests/visual/lucky-meter-resonance-card.spec.ts` on desktop, mobile-390, mobile-412 against a production build, plus verify visual selector picks it for `app/lib/lucky-meter/share-card*.js`, `components/ResonanceCardShareDialog.jsx`, `app/globals.css` and `DailyResonance.tsx`.
- **Build**: `pnpm build`; measure `.next` + `public` bytes after removing `.next/dev`; must be strictly below 495 MiB. New assets: none, so only small JS growth is expected.
- **Repository gate**: `SPEC_KIT_BASE_REF=<base> ./freebuff-verify.sh --pre-submit` (whitespace, Spec Kit artifact gate, Python QA suites).
- **Memory Bank**: record verified implementation facts, decisions and evidence links only after checks pass; note the current stale Spec 313 branch/PR-status line only if implementation touches Memory Bank.
- **No implementation claim**: planning checks are limited to artifact presence/JSON validity and the Spec Kit governance gate.

## Risks, Limitations and Blockers

- **Live reveal regression risk**: `meter-scene.js` is shared. Mitigation: still mode is opt-in; option-absent path preserved; existing scene/material/lifecycle tests must pass unchanged; no live camera/timing edits.
- **Still framing calibration**: production banner/vessel have small Z offsets, so measured pixel bounds can differ slightly from the Z = 0 projection. Mitigation: target bounds with ±8 px tolerance, verify actual `Box3`/pixel bounds in the still and Playwright tests, adjust only `lookY`/framing constants if needed.
- **Font metric variance**: fallback fonts must never ship. Mitigation: wait for production fonts and fail to text sharing if they are unavailable; browser fit audit uses real Chromium font metrics with floors and margin.
- **WebGL on limited devices**: the card uses the same production scene, so a device unable to run WebGL falls back to text. This is intentional; no generic bowl or 2D imitation is allowed.
- **No physical phone**: mobile layout, touch targets and 390 px readability are checked with Playwright viewports; actual OS share sheet and camera-roll behaviour remain owner verification. Headless environment has no physical device.

**Genuine blockers**: none identified.
