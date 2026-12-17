# Feature Specification: Resonance Card sharing

**Feature Branch**: `314-resonance-card-sharing`

**Created**: 2026-12-17

**Status**: Implemented and verified — production still + Canvas 2D card, on-demand preview, sharing/fallbacks, fit audit and evidence complete (see `evidence/measurements.md`); PR handed off for owner review

**Input**: Owner direction (2026-12-17): turn the approved Summer 5% Resonance Card concept into one implementation-ready feature. Retain the approved gold frame, cosmic atmosphere, red LUCKY METER banner, typography, lighting, footer branding and composition while representing the complete production Lucky Meter instrument (twelve-chamber wheel, central percentage medallion, fixed maple-leaf pointer, curved spout and cut-crystal receiving vessel). Preserve independent percentage and Lucky Number data, real seasonal and historical palettes, phone readability, and the complete share flow with preview, native image sharing, PNG save, text fallback and existing cancellation behaviour.

## Context

The design foundation is `design-concepts/resonance-card/resonance-card-low-5.png` (1200 × 1500, Summer, 5%, Lucky Number 5, no invitation, 48 px URL). It keeps the gold frame, cosmic sky, red arched `LUCKY METER` plaque, Little Spark, Lucky Colour left / Lucky Number right, brand footer, `luckypickcanada.ca` URL and entertainment notice. That working concept is a visual reference only: it is not edited or shipped as the product card, and its sample values are never production defaults.

The approved concept stops at the wheel. The live Lucky Meter is one procedural Three.js instrument built in `app/lib/lucky-meter/meter-scene.js` from `METER_LAYOUT` in `app/lib/lucky-meter/meter-layout.js`: arched banner, twelve glass chambers in a gold wheel with a central maple-leaf medallion, fixed golden pointer and curved spout at 7:30, and a faceted cut-crystal bowl on a turned gold foot. The wheel, vessel, pointer, materials, lighting and artwork reflection are geometry, not static images. Static seasonal wheel artwork would drift from the live scene, duplicate the renderer and fail retired or historical palettes.

The safest fit for the existing architecture is therefore:

- Keep the production Three.js scene as the only instrument renderer. Add a controlled still mode that renders the complete settled instrument on a transparent 1200 × 1500 surface, with the scene's own result plaque and colour bar hidden so they do not duplicate the card's established 2D result plaques.
- Keep the existing Canvas 2D raster layer for card chrome and text. Canvas 2D already draws the site's share images (`app/lucky-reveal-share-image.js`, `app/lucky-card-share.js`). It composes the night-sky backdrop, gold frame, masthead, Little Spark, result plaques, footer and medallion text over the production instrument layer. It does not redraw the instrument.
- Reuse existing assets and data: `public/images/lucky-meter-night-sky.webp`, `public/logo-official.svg` (byte-identical to the concept seal), `public/assets/golden-maple-leaf.svg` (byte-identical to the concept leaf), the three `next/font` families in `app/fonts.js`, the 30 Sparks and four seasonal palettes in `app/lib/lucky-meter/sparks-and-seasonal-colours.js`, and the ranges, tiers, labels and notice in `app/lib/lucky-meter/config.js`.
- Extend the existing Share button into a lightweight preview dialog. The card is generated on demand, never pre-warmed by a hidden second renderer. The preview uses the actual generated PNG. Native image sharing is used when the browser accepts the file, Save PNG is always offered, and the existing text-sharing flow remains the fallback with the same cancellation rule: closing the native share sheet never copies text.

There is no new dependency, service, renderer, preloader, resource-preparation system or static seasonal asset set.

## User Scenarios & Testing _(mandatory)_

### User Story 1 — The Share button produces the complete Lucky Meter card preview (Priority: P1)

A visitor with a revealed reading taps Share. A lightweight dialog opens immediately, prepares the Resonance Card on demand, and shows the finished 1200 × 1500 card as the preview. The card looks like the approved concept and unmistakably contains the actual Lucky Meter instrument, not just its wheel.

**Why this priority**: This is the core deliverable. Without a faithful, complete card the sharing actions have nothing worth sharing.

**Independent Test**: Seed a valid Summer result (5%, Lucky Number 5, Prairie Sunflower, one Spark) in a browser, open the Share dialog, and inspect the preview's decoded image. Verify 1200 × 1500 pixels, the complete banner-to-vessel-foot instrument, both result plaques, the medallion percentage/tier, Spark, footer URL and notice, with no overlap, crop or duplicate result panels.

**Acceptance Scenarios**:

1. **Given** a valid revealed result, **When** the visitor activates either existing Share button, **Then** an accessible dialog opens immediately with a loading state, generates the card once on demand, and replaces the loading state with a preview of the actual 1200 × 1500 PNG.
2. **Given** the generated card, **When** the image is inspected, **Then** it retains the approved gold frame, cosmic sky, production red `LUCKY METER` banner, typography, lighting, footer branding, `luckypickcanada.ca` URL and entertainment-only notice; it adds no promotion, badge, invitation or redesign.
3. **Given** the generated card, **When** the instrument is inspected, **Then** the complete production instrument is visible and uncropped: twelve-chamber wheel, central medallion with the result's percentage and tier, fixed golden maple-leaf pointer at 7:30, curved pour spout, and the actual cut-crystal receiving vessel on its gold foot. No generic bowl or 2D imitation is present.
4. **Given** the settled reading, **When** the wheel is inspected, **Then** the selected seasonal chamber sits at the fixed pointer, is drained, and the receiving vessel holds the selected colour; no pour stream, dust, token, beam, scene plaque or scene colour bar is shown.
5. **Given** the result's values, **When** the card is inspected, **Then** the percentage and tier appear only in the central medallion, Lucky Colour is in the left plaque, Lucky Number is in the right plaque, and Little Spark is between the instrument and the plaques.
6. **Given** the card is displayed at 390 CSS px width, **When** the preview is read at phone size, **Then** the URL, percentage, colour name, Lucky Number and Spark remain legible without clipped, overlapping or truncated text; no approved region is crowded.

---

### User Story 2 — Every card is faithful to its saved reading, season and history (Priority: P1)

A visitor shares any saved reading, including an earlier seasonal reading. The card shows the real independent Lucky Number, the real percentage and tier, the stored colour name, hex and finish, the saved Spark, and the season and twelve-colour palette belonging to that reading's date. Nothing is derived from the percentage, recoloured by hand or replaced with a current-season default.

**Why this priority**: The card is a permanent shareable record. A wrong number, season or palette would misrepresent the visitor's reading and could overwrite historical identity.

**Independent Test**: Run the pure card model over every season boundary, all 30 Sparks, all 48 seasonal colours, the percentage tier boundaries, Lucky Number boundaries, a retired winter reading and a preserved legacy colour. Run a browser-font fit audit over the same content sets, then render a compact representative set of cards across all four seasons plus boundary values.

**Acceptance Scenarios**:

1. **Given** a valid result with dateKey in winter, spring, summer or autumn, **When** the card model resolves it, **Then** the season label, edition number, twelve-colour palette, palette strip and wheel palette come from `getSeasonForDateKey(dateKey)` exactly as the live wheel does, and no code path defaults to Summer.
2. **Given** a historical reading whose saved colour exactly matches a retired winter record, **When** its card is built, **Then** the date's winter season is retained and the twelve-colour retired winter palette is displayed through `getPaletteForStoredColour`; the stored colour name, hex and finish are used without manual recolouring or inventing a palette.
3. **Given** a preserved legacy colour that belongs to no seasonal palette, **When** its card is built, **Then** the wheel shows the reading date's twelve active seasonal colours with no chamber highlighted or drained, while the vessel, swatch and colour plaque still show the stored colour name, hex and finish; the palette is never modified.
4. **Given** `result.percentage` and `result.luckyNumber`, **When** any card is rendered, **Then** each displayed value is the stored value; `5% / 5` is only a test example, and `5% / 50`, `100% / 1` and every other valid pair remain independent with no arithmetic or tier-based derivation.
5. **Given** any of the 48 seasonal colours, **When** its card is generated, **Then** its wheel index, wheel angle, palette strip, colour name, hex, season palette label and finish all match the stored reading.
6. **Given** any of the 30 Little Sparks, **When** its card is laid out, **Then** the stored Spark is shown verbatim inside the Spark region in at most two lines at a font size no smaller than the content floor, with no clipping or collision with the vessel or plaques.
7. **Given** the percentage range 5–100 and Lucky Number range 1–50, **When** boundary values are laid out, **Then** every percentage and number fits its approved area; the tier label matches the production tier boundaries (5–30 Low, 31–65 Medium, 66–100 High).
8. **Given** a malformed or unverifiable result, **When** generation is attempted, **Then** the model rejects it instead of inventing a date, season, colour, number, Spark or percentage.

---

### User Story 3 — Visitors can share the image, save the PNG or fall back to text (Priority: P1)

From the preview dialog a visitor can use their device's native share sheet with the PNG where supported, save the exact PNG, or copy the existing text share. If native image sharing is unavailable or image generation fails, sharing still works gracefully through the existing text flow. Cancelling a share sheet never copies text.

**Why this priority**: The card must be shareable on modern and limited devices without breaking the current text-sharing path or surprising a visitor who cancels.

**Independent Test**: With the dialog open in a browser, stub `navigator.canShare`/`navigator.share` to verify the file payload, cancellation and failure branches; click Save PNG and verify the downloaded 1200 × 1500 PNG; click Copy text and verify `buildShareText`; force WebGL or `toBlob` failure and verify the old text-sharing flow runs; repeat on desktop and mobile viewports.

**Acceptance Scenarios**:

1. **Given** a ready preview and a browser whose `navigator.canShare({ files: [file] })` accepts the PNG, **When** the visitor activates the primary Share action, **Then** one synchronous native share call receives `{ files: [file], title, text, url }` with the same share text and URL as the existing text flow.
2. **Given** the native share sheet is cancelled with `AbortError`, **When** the promise rejects, **Then** the dialog stays open, no clipboard write occurs, no failure message is shown and the visitor can choose another action.
3. **Given** native file sharing is unsupported, **When** the preview is ready, **Then** the primary action becomes Share as text and uses the existing native-text-then-clipboard flow; Save PNG and Copy text remain available.
4. **Given** a native image share fails for a non-cancellation reason, **When** fallback is possible, **Then** the existing text is copied to the clipboard and the dialog reports that text was copied instead; if clipboard writing also fails, the failure is reported without closing the preview.
5. **Given** a ready preview, **When** the visitor chooses Save PNG, **Then** the browser downloads a file named `resonance-card-YYYY-MM-DD.png` containing the exact 1200 × 1500 PNG bytes shown in the preview.
6. **Given** WebGL is unavailable, scene setup fails, PNG encoding returns nothing, or generation exceeds the bounded wait, **When** the visitor opens Share, **Then** the preview closes after the existing text-sharing flow completes, preserving its native-share, clipboard and cancellation semantics; if that automatic fallback cannot complete (for example because a slow timeout expired the click's activation), the dialog stays open with a directly clickable Share as text action. No substitute bowl or non-production card is shown.
7. **Given** the visitor closes the dialog or presses Escape while the card is still being prepared, **When** generation finishes later, **Then** the late result is discarded, the temporary scene and host are disposed, no stale preview or status is shown, and at most one generation is active.
8. **Given** object URLs are created for preview or download, **When** the dialog closes or the download starts, **Then** every created URL is revoked and no WebGL context or offscreen host remains.

---

### User Story 4 — The owner can verify the card and sharing with compact, honest evidence (Priority: P2)

The owner can review production-rendered cards across the four seasons and boundary values, a phone-width preview, real-font content-fit results for all 30 Sparks and 48 colours, and recorded desktop/mobile verification without an enormous render matrix or altered baselines.

**Why this priority**: The card is a visual product. Automated checks must prove the content sets fit and the sharing branches work while leaving a small, reviewable evidence set.

**Independent Test**: Run the new Playwright card spec on the desktop, mobile-390 and mobile-412 projects against a production build, run the single-page browser font fit audit, and inspect the saved evidence cards and measurements. Confirm existing screenshot baselines are unchanged and the build remains below 495 MiB.

**Acceptance Scenarios**:

1. **Given** the implementation, **When** the fit audit runs in a browser with the production fonts, **Then** it checks all 30 Sparks, all 48 colour names, every percentage 5–100, all three tier labels and every Lucky Number 1–50 against the layout floors and safe widths without rendering the full cross product.
2. **Given** the Playwright projects `desktop` (1440 × 900), `mobile-390` (390 × 844) and `mobile-412` (412 × 915), **When** the card spec runs against the production build, **Then** the preview opens, the card image is 1200 × 1500, representative seasonal and boundary cards render, Save PNG downloads, native image sharing payloads and cancellation are verified, and the text fallback works.
3. **Given** the evidence folder `specs/314-resonance-card-sharing/evidence/`, **When** reviewed, **Then** it contains a small representative set of production-rendered cards (Summer 5% / 5 reference, one card from each other season, High 100% / 50 and Medium 31% / 1), a 390 CSS px preview capture, and `measurements.md` recording bounds, fit results, device coverage and the limitation that no physical phone was tested.
4. **Given** the repository, **When** final checks run, **Then** focused and full relevant tests, typecheck, formatting on changed files, production build below 495 MiB and the repository pre-submit checks pass, while existing visual baselines, the reveal experience and the approved concept files remain untouched.

---

### Edge Cases

- **Invalid result or dateKey**: reject in the card model; never guess a season, palette, date, edition number, tier, colour or Spark. The dialog uses the text-sharing fallback.
- **Retired winter id retained by a newer colour**: the stored HEX distinguishes old (#2C4A3B) from new (#145A32); `getPaletteForStoredColour` applies the retired twelve-colour palette only for the exact retired id + HEX.
- **Legacy colour outside every seasonal palette**: stored name/hex/finish stay authoritative on the vessel, swatch and colour plaque; the wheel uses the date's season palette with no selected chamber and no palette mutation.
- **Season boundaries and leap year**: 28 February, 29 February in a leap year, 1 March, 31 May, 1 June, 31 August, 1 September, 30 November, 1 and 31 December resolve through the existing local-calendar helpers, with no UTC shift.
- **Date display**: masthead date and ordinal edition number derive from the reading's local `dateKey`; formatting is deterministic and independent of the visitor's UI locale.
- **100% and two-digit Lucky Numbers**: `100%` and `50` fit the medallion and number plaque without shrinking below their content floors.
- **Longest Spark and longest colour name**: Spark 20 and Prairie Sunflower fit within their allocated regions at or above the floors; no ellipsis or truncation.
- **Share sheet cancellation**: `AbortError` never copies text, never marks the share as failed, and leaves the preview usable.
- **`navigator.canShare` missing or throwing**: treat as unsupported and offer Share as text; never throw from the click handler.
- **WebGL unavailable, context creation failure, artwork reflection timeout, `toBlob` null, overall generation timeout**: dispose everything and try the existing text share flow; if automatic fallback cannot complete after the click activation has expired, keep the dialog open with a directly clickable Share as text action.
- **Dialog closed during generation**: abort the generation token, ignore late completion, dispose the scene and revoke URLs.
- **Rapid double activation**: only one dialog/generation exists; repeated clicks do not create a second WebGL context.
- **Clipboard unavailable or rejecting**: report the failure truthfully; do not claim text was copied.
- **Reduced motion / high DPR phone**: the still uses the shared high-quality profile capped to a 1× 1200 × 1500 backing store and contains no animation; it does not depend on the device pixel ratio.
- **Object URL lifetime**: preview and download URLs are revoked on close or after the download click; no leaks across repeated opens.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: The card MUST preserve the approved Summer 5% foundation: a 1200 × 1500 4:5 portrait PNG with the cosmic night-sky atmosphere, gold corner-ornamented frame, red arched `LUCKY METER` banner, Cinzel/Playfair/Manrope typography, warm gold lighting, Little Spark treatment, established result plaques, footer branding, clearly visible `luckypickcanada.ca` and the entertainment-only notice. It MUST NOT add promotions, badges, invitations or a new design, and MUST NOT modify the approved files under `design-concepts/`.
- **FR-002**: The complete instrument MUST be rendered from the production Three.js scene's real geometry and materials: twelve-chamber seasonal wheel, central medallion, fixed golden maple-leaf pointer at 7:30, curved pour spout and the cut-crystal receiving vessel on its turned gold foot. The card MUST NOT redraw the instrument in 2D, substitute a generic bowl, create a second instrument scene or use static seasonal wheel images. Scene-native result plaque and colour bar MUST be hidden to avoid duplicate result panels; transient pour stream, dust, token and beam MUST not appear in the still.
- **FR-003**: The still frame MUST be the settled revealed reading: selected chamber at the fixed pointer, selected chamber drained, vessel filled with the selected colour, no pour, no animation loop and no accidental idle pose. Both the instrument and the card copy MUST fit the fixed 1200 × 1500 composition: wheel centre at (600, 410), wheel outer-lip diameter 420 ± 4 px, banner top 160 ± 8 px, vessel foot bottom 782 ± 8 px, instrument uncropped, Spark region y 798–953, result plaques y 974–1176, footer from y 1200 with URL and notice inside the frame. No element may overlap or collide.
- **FR-004**: The central percentage medallion MUST show the actual stored `result.percentage` (5–100) and its production tier label (Low Resonance 5–30, Medium Resonance 31–65, High Resonance 66–100) over the production medallion well, keeping the production maple-leaf relief visible. Digits are Playfair Display, tier is uppercase Cinzel; `5` is only an example. The percentage MUST appear only in the medallion and MUST fit at 100% without shrinking below the content floor.
- **FR-005**: Result plaques MUST keep the established arrangement: left panel for Lucky Colour (finish-aware swatch, stored colour name, season palette label and stored HEX) and right panel for Lucky Number (actual stored number and 1–50 range). Percentage and tier MUST NOT appear in either plaque. The left panel shows the stored finish through the swatch's grain/sheen/highlight rather than flattening every colour to a plain disc.
- **FR-006**: `result.percentage` and `result.luckyNumber` MUST remain independent. Every card MUST display the stored values exactly; Lucky Number MUST NEVER be computed from percentage, tier, date, colour or Spark. A validated result is required before generation; invalid input fails cleanly.
- **FR-007**: Seasonal resolution MUST reuse `sparks-and-seasonal-colours.js` and its date helpers. The reading's `dateKey` determines the season (`getSeasonForDateKey`) and its twelve exact colours (`getPaletteForSeasonKey`), matching the live wheel. New readings use the current season; historical readings retain the season, edition, palette and palette strip belonging to their reading date. Summer MUST NOT be hard-coded, old wheels MUST NOT be manually recoloured, and no palette may be invented or merged.
- **FR-008**: The stored colour MUST be resolved with `getPaletteForStoredColour(result.colour, activePalette)` so a retired winter reading keeps its retired twelve-colour palette and chamber index. The stored colour name, HEX, light flag and finish come from the normalized stored record. For a preserved legacy colour absent from the seasonal palette, the wheel uses the date's active palette with no highlighted/drained chamber while the vessel, swatch and plaque show the stored colour. No palette mutation is allowed.
- **FR-009**: The masthead MUST derive the season edition, date and ordinal day number from the reading's `dateKey` with deterministic formatting. The Little Spark MUST be the stored `result.spark.message`; all 30 Sparks MUST fit verbatim in at most two lines within the Spark region and at or above the font floor. All 48 colour names MUST fit on one line in the colour plaque at or above the floor. The URL MUST be derived from `SHARE_URL` as `luckypickcanada.ca`; the notice MUST use `ENTERTAINMENT_DISCLAIMER`; headings reuse production labels and established copy. No ellipsis or truncation is allowed.
- **FR-010**: The card architecture MUST keep one instrument renderer (production Three.js), one 2D composition layer (Canvas 2D), and one on-demand generation path. Reuse the existing night-sky image, official seal, golden maple-leaf asset, fonts, palette/Spark data and readiness/caching mechanisms. Add no dependency, lockfile change, external service, second renderer, hidden prewarming, duplicate share experience or separate resource-preparation pipeline.
- **FR-011**: `meter-scene.js` MUST gain an optional still mode that does not change the live reveal when absent. The still MUST use an explicit 1200 × 1500 surface and high-quality profile capped to a 1× pixel ratio, the shared card camera framing, the production materials/environment and existing artwork reflection, and MUST await existing readiness with a bounded fallback. It MUST hide scene result panels and transient effects, apply the settled state and selected colour immediately, render once, expose no frame loop/resize/pointer/audio behaviour, and dispose every owned resource, listener and host.
- **FR-012**: The existing Share buttons MUST open a lightweight accessible preview dialog. The card MUST be generated on demand when the dialog opens. The dialog shows a loading state, then the actual generated PNG fitted to 4:5 as the preview; it supports Close, Escape and backdrop dismissal, traps focus and marks the background inert through the existing `app/lib/focus-trap.js` pattern, restores focus to the opener, and fits desktop and phone viewports without hiding the actions. Only one generation may run at a time.
- **FR-013**: When the preview is ready, the primary action MUST use native image sharing when `navigator.canShare({ files: [file] })` accepts it, passing `{ files: [file], title, text, url }` with the existing share text and `SHARE_URL`. When file sharing is unsupported, the primary action MUST be Share as text using the existing flow. Save PNG MUST always download the exact 1200 × 1500 PNG as `resonance-card-YYYY-MM-DD.png`. Copy text MUST use `buildShareText` and report success or failure truthfully.
- **FR-014**: If card generation fails for any reason (no WebGL, scene error, missing asset fallback failure, `toBlob` empty, 15 s timeout), the dialog MUST invoke the existing text-sharing flow and close after that flow completes. Text sharing MUST keep its existing native-first, clipboard-on-unavailable-or-failure behaviour. If the automatic fallback cannot complete (for example because the 15 s timeout has expired the original click activation), the dialog MUST remain open with a directly clickable Share as text action that runs the same flow from a fresh user activation. A native share cancellation (`AbortError`) MUST NEVER copy text or report failure; the preview dialog stays open and usable. A non-cancellation native image-share failure falls back to copying the text and reports that outcome.
- **FR-015**: Share cancellation MUST preserve the existing semantics and payload compatibility. The text payload `{ title, text, url }`, `buildShareText` output, status labels and clipboard fallback behaviour MUST remain compatible with `__tests__/lucky-meter-share.test.js`. No image file may be sent when `canShare` rejects it or when generation failed.
- **FR-016**: The preview dialog MUST be accessible: `role="dialog"`, `aria-modal="true"`, labelled title, descriptive preview alt text containing the reading summary, keyboard-operable controls with visible focus, at least 44 px touch targets on phone, a polite status region for loading/copy/share outcomes, no background tab stops, and no focus leak on close. Dialog copy MUST not promise lottery outcomes.
- **FR-017**: Automated coverage MUST include: the pure card model over all four seasons, season/leap boundaries, retired winter, legacy colour, all 30 Sparks, all 48 colours, percentage tier boundaries 5/30/31/65/66/100, Lucky Number 1/5/50, independence and invalid input; layout projection/bounds and text-fit helpers; a real-font browser fit audit covering all 30 Sparks, all 48 names, percentages 5–100, tiers and numbers 1–50 without rendering the full cross product; still-mode scene contract and disposal; existing and new share payload/canShare/cancel/fallback tests; dialog component tests; and a Playwright card spec on desktop, mobile-390 and mobile-412 against a production build.
- **FR-018**: QA and delivery MUST register the new visual spec in the existing impact map/shard plan only as needed, leave existing screenshot baselines and the reveal experience unchanged, use Prettier only on changed supported files, run typecheck, focused and full relevant tests, the Playwright card spec, the production build (strictly below 495 MiB) and repository pre-submit checks, and update the Memory Bank with verified facts. No payment, auth, database, deployment, workflow, dependency or lockfile changes are allowed.

### Key Entities

- **DailyResult**: The already-validated saved reading from Local Storage: `dateKey`, `percentage`, `tier`, `colour` (id, name, hex, light, texture), `luckyNumber`, `spark` (id, message), `event` and `createdAt`. Its values are authoritative; the card never selects or derives them.
- **ResonanceCardModel**: Pure derived view for one card: reading date, season record, edition label and ordinal, resolved 12-colour palette (active or retired winter), stored colour and finish, selected chamber index and wheel angle, percentage, tier label, Lucky Number, Spark, URL, disclaimer and ambient accents.
- **StillInstrumentLayer**: The single settled render of the production Three.js instrument on a transparent 1200 × 1500 surface: production banner, wheel, medallion, pointer, spout and vessel; scene result panels and transient effects hidden; no live loop.
- **ResonanceCardCanvas**: The 1200 × 1500 Canvas 2D composition containing the cosmic backdrop, frame, still instrument layer, medallion overlay, masthead, Spark, result plaques and footer; encoded to a PNG `File` named `resonance-card-YYYY-MM-DD.png`.
- **ShareOutcome**: Existing `{ method: 'native' | 'clipboard' | 'none', status: 'shared' | 'cancelled' | 'copied' | 'failed' }` result, extended only with optional image payload handling and unchanged text-share semantics.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: Every generated card is a valid PNG of exactly 1200 × 1500 pixels (4:5), named `resonance-card-YYYY-MM-DD.png`, and contains the uncropped complete production instrument within the measured bounds (wheel centre 600, 410 ± 4 px; lip diameter 420 ± 4 px; banner top 160 ± 8 px; vessel foot bottom 782 ± 8 px). The frame, sky, red banner, Spark, plaques, footer URL and entertainment notice are present, with no overlapping regions.
- **SC-002**: At a 390 CSS px preview width, the URL renders at about 16 px, colour name at least 10 px, percentage at least 15 px, Lucky Number at least 31 px and Spark at least 10 px; no card text is clipped or ellipsised, including the worst-case 100%, 50, longest colour name and Spark 20.
- **SC-003**: The card model and fit audit cover 4 seasons, all season/leap boundaries, 48 seasonal colours, 30 Sparks, every percentage 5–100 and every Lucky Number 1–50 with no rendered cross-product: all 30 Sparks fit in ≤ 2 lines at or above the font floor; all 48 names fit one line; all percentages/tiers fit the medallion; all numbers fit the number plaque. Retired winter and legacy colour cases resolve as specified, and `result.percentage` / `result.luckyNumber` independence is proven by non-corresponding pairs.
- **SC-004**: Sharing matrices pass for all branches: native image share (accepted file payload), native image cancellation (no clipboard, no failure, dialog stays open), unsupported file sharing (Share as text), non-cancellation native failure (text copied instead), clipboard failure (reported), Save PNG exact file, Copy text exact text, and generation failure (existing text flow, with a direct Share as text action when automatic fallback cannot complete). No fallback path produces a generic or non-production card.
- **SC-005**: Focused and full relevant unit/component tests, real-font fit audit, Playwright card spec on desktop/mobile-390/mobile-412 against the production build, typecheck, Prettier checks on changed files, production build below 495 MiB and repository pre-submit checks pass. Evidence contains at most six representative production-rendered cards, one 390 px preview capture and `measurements.md`; existing visual baselines and `design-concepts/` are unchanged. No new runtime dependency or asset pipeline is added.

## Assumptions

- The Windows/Linux headless environment has browsers with WebGL and Canvas 2D for verification, but no physical phone or native share sheet; mobile checks use Playwright projects and a 390 CSS px preview, and native sharing is verified with injected browser stubs. Physical-device camera-roll and OS share-sheet checks remain an owner verification step.
- Production fonts, night-sky image, official seal and golden maple-leaf SVG remain available through the existing `next/font` and `public/` mechanisms. The still awaits the same readiness sources used by the live page and falls back to text if card generation cannot complete within 15 seconds.
- The reading passed to the card is already loaded and validated by the existing Daily Resonance storage path; no server call, upload, account or new persistence is introduced.
- The approved `design-concepts/resonance-card/resonance-card-low-5.png` is a visual reference only. The product card always generates from the actual saved result and production data, and the concept directory remains untouched.
- Existing Web Share API level 2 support varies by browser. `navigator.canShare({ files: [file] })` is the single capability check; if it is missing, throws or returns false, the dialog offers the existing text share flow and always offers Save PNG.
- No genuine blockers were found. The live scene has no public camera override and measures its canvas CSS box, both addressed by the optional still mode and explicit 1200 × 1500 surface in the plan without changing the live path.
