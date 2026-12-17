# Requirements Checklist: Resonance Card sharing

**Purpose**: Confirm the specification, plan and tasks are complete, measurable, implementation-ready and aligned with the approved concept and repository governance.
**Created**: 2026-12-17
**Feature**: [spec.md](../spec.md)
**Review Ownership**: Reviewer-owned requirements-quality review; markers record requirements review only, not implementation status.

## Scope and design foundation

- [x] The approved `design-concepts/resonance-card/resonance-card-low-5.png` is treated as visual direction only; it is not edited, shipped as the card, or used as a source of production sample values. The production flow must generate each card from the visitor's actual saved completed reading (percentage, Lucky Colour appearance/name/HEX, Lucky Number, Little Spark, season), never from a fixed 5% example, demo fixture, re-roll or previous visitor's state.
- [x] The gold frame, cosmic sky, red `LUCKY METER` banner, typography, lighting, Little Spark, result plaque arrangement, footer branding, `luckypickcanada.ca` URL and entertainment notice are explicitly retained; no promotion, invitation, badge or redesign is added.
- [x] The complete instrument requirement names all physical parts (twelve-chamber wheel, central medallion, fixed maple-leaf pointer, curved spout, cut-crystal receiving vessel/foot) and forbids a generic bowl, a 2D redraw or a second instrument scene.
- [x] Scene-native result plaque and colour bar are explicitly hidden so the approved card result panels are not duplicated; scene dust/stream/token/beam are excluded from the still.
- [x] Existing production assets were verified: `logo-official.svg` and `golden-maple-leaf.svg` match the concept assets byte-for-byte, the night-sky image matches, and Cinzel/Playfair/Manrope are existing `next/font` families. No new asset, dependency, renderer, scene, preloader or resource pipeline is required.

## Card and reading requirements

- [x] Card output is fixed and measurable: 1200 × 1500 PNG, frame/instrument bounds, Spark region, plaque rectangles, footer URL and notice, and no-overlap acceptance are stated.
- [x] The medallion is the only percentage location; actual percentage 5–100 and production tier labels are required. The 5% / 5 reading is a valid boundary fixture inside automated tests only, never a production default, fixed card or primary preview/evidence value.
- [x] Lucky Colour remains left and Lucky Number remains right; the left swatch reads the stored finish and palette/HEX, and the right plaque shows the actual stored number and 1–50 range.
- [x] `result.percentage` and `result.luckyNumber` are explicitly independent; no formula, tier, date, colour or Spark may derive one from the other.
- [x] Phone readability is measurable at 390 CSS px with floors for URL, colour name, percentage, Lucky Number, Spark and longest-value cases.
- [x] Text-fit helpers never truncate or ellipsize; failure falls back to text sharing rather than shipping a clipped card.

## Seasonal, historical and content-fit quality

- [x] Season resolution is `dateKey`-authoritative via `getSeasonForDateKey`, using the date's exact twelve colours from `getPaletteForSeasonKey`; new readings use the current season and historical readings keep their own date's season.
- [x] `getPaletteForStoredColour` and exact retired-winter id + HEX handling are required; the old vs new `winter-evergreen` distinction and preserved legacy colour index −1 case are specified without inventing palettes or mutating data.
- [x] Stored colour name, HEX, light flag and finish come from `normalizeStoredColour`; no manual recolouring or canonical overwrite is allowed.
- [x] Coverage is compact and complete: all 30 Sparks, all 48 colours, percentages 5–100, all Lucky Numbers 1–50, four seasons and leap/year boundaries via pure model/fit tests, with only a small representative Playwright render set (≤ 6 cards + phone preview).
- [x] The browser real-font fit audit uses production fonts and shared fit helpers without duplicating logic or rendering the cross product.

## Architecture, sharing and accessibility

- [x] The chosen approach uses the production Three.js scene in opt-in still mode plus the existing Canvas 2D raster layer for chrome; the live reveal path is unchanged when still mode is absent.
- [x] Still-mode requirements cover explicit 1200 × 1500 surface, 1× pixel ratio, production lighting/artwork reflection, settled state, one frame, no live loop, bounded readiness and full cleanup.
- [x] On-demand generation is explicit: no hidden pre-warming, one active WebGL context, abort on dialog close, no late preview, no leaked object URLs or offscreen hosts.
- [x] Preview dialog requirements cover loading, actual PNG preview, 4:5 phone/desktop layout, focus trap/inert/return focus, Escape/backdrop/Close, accessible names/alt text, status announcements and 44 px touch targets.
- [x] Sharing covers native image share via `navigator.canShare({files})`, Save PNG with exact filename/bytes, Copy text via existing `buildShareText`, unsupported-file text path, non-cancellation native failure fallback, WebGL/encode/timeout fallback to existing text share with a direct Share as text recovery when automatic fallback cannot complete, and truthful clipboard failure.
- [x] Cancellation preserves the existing rule: `AbortError` never copies text and never reports failure; the preview stays usable.
- [x] Existing `share.js` text payload, statuses and `__tests__/lucky-meter-share.test.js` compatibility are explicitly protected.

## QA, evidence and governance

- [x] QA plan names the existing suite: Vitest/Testing Library, typecheck, Prettier on changed files, Playwright desktop (1440 × 900), mobile-390 (390 × 844), mobile-412 (412 × 915) against a production build, real-font fit audit, production build below 495 MiB and repository pre-submit checks.
- [x] Impact-map registration and conditional shard-plan update are covered; existing baselines, reveal behaviour, unrelated routes and `design-concepts/` stay unchanged.
- [x] Evidence is bounded to six representative production cards (four real Start-to-Share visitor cards spanning all four seasons, plus retired-winter and High 100% / 50 boundary fixtures), one 390 px preview from the real Spring visitor and `measurements.md`, with explicit no-physical-phone/native-share-sheet limitations. Real-flow coverage verifies stored reading, preview text and downloaded PNG match for each fresh visitor, cards differ, and fresh browser contexts have empty storage before Start.
- [x] No genuine blockers remain; the scene camera override and explicit canvas surface are handled inside opt-in still mode without changing shared runtime behaviour.

## Notes

- This checklist records the 2026-12-17 planning review and the focused owner correction: the production share-card experience must always show the visitor's own completed reading, and the 5% / 5 concept/fixture must never be presented as the product card, default or primary evidence. The correction adds a real Start-to-Share browser journey and refreshes evidence/wording without changing reading logic, palettes, numbers, visuals or sharing capabilities.
- `.specify/feature.json` points to `specs/314-resonance-card-sharing`; the next feature number after Spec 313 is 314.
- Memory Bank was checked for stale facts during planning; implementation updates are assigned to T026 after verified work.
