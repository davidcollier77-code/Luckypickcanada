---
description: "Implementation task list for Resonance Card sharing"
---

# Tasks: Resonance Card sharing

**Input**: Design documents from `/specs/314-resonance-card-sharing/`

**Prerequisites**: `plan.md`, `spec.md`, `checklists/requirements.md`

**Tests**: Requested in the feature specification. Write or extend the named tests with the implementation and make them pass before claiming the task complete. Existing share, scene and visual tests must remain compatible.

**Organization**: Tasks are grouped by user story so each story is independently verifiable. US1 delivers a complete preview of the finished card (MVP); US2 locks seasonal/data truth; US3 adds all sharing actions and fallbacks; US4 produces compact QA evidence and final verification.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel with other tasks on different files after its prerequisites.
- **[Story]**: `[US1]`, `[US2]`, `[US3]`, `[US4]`.
- All paths are from the repository root.

---

## Phase 1: Setup

**Purpose**: Confirm the planning handoff and the unchanged baseline before implementation starts.

- [x] T001 Confirm `specs/314-resonance-card-sharing/{spec.md,plan.md,tasks.md,checklists/requirements.md}` and `.specify/feature.json` point to `specs/314-resonance-card-sharing`; record that `design-concepts/` is reference-only, no new dependency/asset is introduced, and the existing working card remains untouched.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Pure layout and card model shared by every user story. No DOM, canvas, WebGL or React in either module.

- [x] T002 [US1] Create `app/lib/lucky-meter/share-card-layout.js` with the 1200 × 1500 constants and region rectangles from plan §1 (frame, masthead, Spark, plaques, footer, medallion safe area); `getShareCardFraming()` computed from `METER_LAYOUT.wheel.y`/`lipRadius`; projection helpers; and injected-measure text helpers `fitSingleLine`, `wrapQuote`, `fitPercentage`, `fitTier` and `auditCardTextFit` with the specified floors (Spark 38→32 px/≤2 lines/940 px; colour 42→32 px/304 px; percentage 64→48 px/136 px; tier 12→10 px/136 px). Helpers never truncate or ellipsize.
- [x] T003 [US2] Create `app/lib/lucky-meter/share-card-model.js` implementing `buildResonanceCardModel(result)` per plan §2: validation without random draw, `dateKey`-authoritative season via `getSeasonForDateKey`, active 12-colour palette, `getPaletteForStoredColour` retired-winter resolution, `normalizeStoredColour`, `selectedChamberIndex`, wheel angle, deterministic date/edition formatting, independent percentage/number/Spark, URL host from `SHARE_URL`, notice from `ENTERTAINMENT_DISCLAIMER`, ambient colours and typed rejection errors. No production sample constants.

---

## Phase 3: User Story 1 — Complete Lucky Meter card preview (Priority: P1) 🎯 MVP

**Goal**: Share opens a lightweight dialog that prepares the actual finished 1200 × 1500 PNG on demand and previews the complete production instrument plus approved card chrome.

**Independent Test**: Start fresh browser visits with empty Local Storage, complete each Lucky Meter reading through the real Start flow, choose Share, verify the preview decodes at 1200 × 1500 with the complete banner-to-vessel-foot instrument, both result plaques, medallion percentage/tier, Spark, footer URL and notice, and confirm stored reading, preview text and PNG match exactly for each visitor and differ between visitors. Seeded fixtures, including 5% / 5, remain internal boundary checks only — never a production default, primary preview or saved evidence card.

### Implementation for User Story 1

- [x] T004 [US1] Extend `app/lib/lucky-meter/meter-scene.js` with the optional `still` mode from plan §3: explicit 1200 × 1500 high-quality surface capped at 1× pixel ratio, `getShareCardFraming()` camera with aspect 0.8 and no resize observer, hide `plaqueGroup`/`barGroup` and transient dust/stream/token/beam/number, keep production banner/wheel/medallion/pointer/spout/vessel and high-tier environment/artwork reflection, apply palette/selected index/colour and settled state immediately, render one frame, expose `renderSettledFrame`/`dispose`, and leave the live path unchanged when `still` is absent.
- [x] T005 [US1] Create the Canvas 2D chrome portion of `app/lib/lucky-meter/share-card.js`: draw the approved cosmic backdrop from `public/images/lucky-meter-night-sky.webp` with season/selected-colour ambient at low alpha, gold frame and corner ornaments, masthead using `public/logo-official.svg` and deterministic season/date/edition, Little Spark using stored message, established result plaques (left finish-aware swatch/name/season palette/HEX, right independent number/range), footer brand row, exact 12-segment palette strip, URL host from model and `ENTERTAINMENT_DISCLAIMER`. Use production Cinzel/Playfair/Manrope stacks resolved from `next/font`; no instrument paths drawn in 2D.
- [x] T006 [US1] Complete the on-demand orchestration in `app/lib/lucky-meter/share-card.js`: create the 1200 × 1500 canvas, await production fonts and existing images with bounded waits, create the temporary offscreen 1200 × 1500 host + canvas, call `createLuckyMeterScene` in still mode, await existing readiness/artwork reflection, render the still once and draw it with `source-over`, draw medallion percentage/tier, encode `toBlob('image/png')`, return `{ file, blob, model, width, height, filename }` named `resonance-card-YYYY-MM-DD.png`, and guarantee abort checks, 15 s timeout, scene disposal and host removal in `finally`.
- [x] T007 [US1] Create `components/ResonanceCardShareDialog.jsx` and scoped `.resonance-share-*` styles in `app/globals.css` for the preview shell: portal dialog with `role="dialog"`, `aria-modal`, labelled title, loading card state, actual PNG preview `<img>` with reading-summary alt text, responsive 4:5 phone/desktop layout, Close/Escape/backdrop dismissal, body scroll lock and `useFocusTrap`/focus return. Actions and failure fallback are completed in US3.
- [x] T008 [US1] Update `components/DailyResonance.tsx` so both existing Share buttons open `ResonanceCardShareDialog` for the revealed result and pass the opener element for focus return; keep the old text-share outcome/status timer logic in a reusable `handleTextShare` for fallback. Do not change reveal, storage, countdown, audio or stage behaviour.
- [x] T009 [P] [US1] Create `__tests__/lucky-meter-share-card-still.test.js` covering the still contract: explicit surface/quality, custom camera, hidden scene plaque/bar and transient groups, kept banner/wheel/medallion/pointer/spout/vessel, immediate settled state and palette application, single render, no live loop/resize/audio/pointer bindings, disposal of owned resources/host, null/failed scene behaviour, and live-path regression when `still` is omitted.
- [x] T010 [P] [US1] Create `__tests__/lucky-meter-share-card.test.js` covering the renderer/orchestrator with mocked scene/canvas and injectable assets: exact 1200 × 1500 output and `image/png` `File` name, abort between stages, timeout, missing scene, `toBlob` null/throw, host/scene cleanup on every path, only one active generation and no leftover object/global resources.
- [x] T011 [US1] Create `tests/visual/lucky-meter-resonance-card.spec.ts` with the preview/PNG/layout tests: Share opens the dialog, loading ends, the preview image decodes at 1200 × 1500, and the complete instrument and card regions are visible without overlap. Deterministic seeded readings are used only for boundary/seasonal fixture checks (including the 5% / 5 boundary fixture), never as production defaults or primary evidence; mobile projects and other seeds are added in US3/US4.

**Checkpoint**: The complete production-instrument card is generated on demand and previewed from the existing Share button.

---

## Phase 4: User Story 2 — Truthful reading, season and history (Priority: P1)

**Goal**: Every card shows the real independent values, the exact date-season palette (including retired winter and legacy colours), the stored finish and Spark; all content sets fit without an enormous rendered matrix.

**Independent Test**: Run the model and layout unit suites, then the browser real-font fit audit. Confirm all 30 Sparks, 48 colours, 5–100 percentages, 1–50 numbers, four seasons, leap boundaries, retired winter and legacy cases resolve and fit as specified.

### Tests and implementation for User Story 2

- [x] T012 [P] [US2] Create `__tests__/lucky-meter-share-card-model.test.js`: season boundaries (28 Feb, 29 Feb leap, 1 Mar, 31 May, 1 Jun, 31 Aug, 1 Sep, 30 Nov, 1/31 Dec, year boundary), deterministic date/ordinal edition, all 48 seasonal colours mapping to chamber index/angle and exact palette, all 30 Sparks verbatim, percentage boundaries 5/30/31/65/66/100 with exact tier labels, Lucky Number 1/5/50, non-corresponding independence pairs (5/50, 100/1), retired winter old `winter-evergreen` #2C4A3B vs new #145A32, preserved legacy colour index −1, invalid date/result rejection, URL host/notice, and frozen model with no mutation of inputs/palettes.
- [x] T013 [P] [US2] Create `__tests__/lucky-meter-share-card-layout.test.js`: projection from `METER_LAYOUT` produces wheel centre (600, 410), 420 px lip diameter, well radius ≈89.4 px, banner top ≈160 px and vessel foot bottom ≈782 px within tolerances; fixed regions stay inside the frame and non-overlapping; fit helpers shrink only within floors, wrap longest Spark into ≤2 lines, return `fitted: false` rather than truncating, and respect tracking bounds.
- [x] T014 [US2] Create `tests/visual/lucky-meter-resonance-card-fit.spec.ts` real-font audit: load the meter route once with production fonts, read resolved Cinzel/Playfair/Manrope stacks, collect browser text widths once, and run the production `auditCardTextFit` helpers over all 30 Sparks, all 48 colour names, every percentage 5–100 with tier labels, every Lucky Number 1–50, four season edition labels, longest deterministic date/`No. 366`, URL and notice. Assert the Spark ≤2-line/floor, colour single-line/floor, medallion, number-plaque and 390 CSS px readability thresholds. Do not render the cross product or duplicate fit logic.
- [x] T015 [US2] Update `app/lib/lucky-meter/share-card.js` to consume every model-derived value from T003 (season edition/date, resolved palette and strip, retired/legacy palette handling, stored finish grain/sheen/highlight on the swatch, stored Spark, independent number, URL/notice, ambient accents) with no hard-coded Summer, date, colour, percentage, number or Spark text; extend `__tests__/lucky-meter-share-card.test.js` to assert the render calls/interactions for a winter retired reading, a legacy colour, a non-summer season and stored finish.
- [x] T016 [US2] Extend `tests/visual/lucky-meter-resonance-card.spec.ts` with seeded reading checks on desktop for Spring, Autumn and Winter (including a retired winter reading if seedable through existing storage helper), High 100% / 50 and Medium 31% / 1; assert season edition/date text is visible, palette strip/wheel respond to the season, 100% and 50 fit, and percentage and Lucky Number remain independent. Keep these seeds limited to the representative set.

**Checkpoint**: Seasonal, historical, finish, Spark and range content are correct and proven fit without a combinatorial render matrix.

---

## Phase 5: User Story 3 — Share image, save PNG, copy text and graceful fallbacks (Priority: P1)

**Goal**: The preview dialog provides native image sharing where accepted, Save PNG, Copy text, text fallback when file sharing is unsupported, and the existing text flow when card generation fails, with cancellation semantics preserved.

**Independent Test**: Stub `navigator.canShare`/`navigator.share` and clipboard paths, save and inspect the downloaded PNG, force WebGL/`toBlob` failure, and close during generation. Verify every branch in the plan's fallback matrix and all three Playwright projects.

### Tests and implementation for User Story 3

- [x] T017 [US3] Extend `app/lib/lucky-meter/share.js`: add optional `imageFile` handling to `shareDailyResult`, one `navigator.canShare({ files: [imageFile] })` capability check wrapped safely, native image payload `{ files, title, text, url }`, unchanged text payload fallback, `AbortError` cancellation returning `cancelled` with no clipboard, non-Abort fallback to clipboard, and exported `copyShareText(result, options)` plus testable `saveShareFile(file)`. Keep `buildShareText` output byte-compatible.
- [x] T018 [P] [US3] Extend `__tests__/lucky-meter-share.test.js` for image payload/canShare true/missing/throw, file rejection without leak, cancellation for file and text share with no clipboard, non-Abort native failure copying text, clipboard failure shape, `copyShareText`, and `saveShareFile` download/URL revoke. Preserve every existing text-share assertion unchanged.
- [x] T019 [US3] Complete `components/ResonanceCardShareDialog.jsx` actions and statuses from plan §5: evaluate `canShare` after readiness and show Share image or Share as text; call `shareDailyResult` with the file when supported; Save PNG downloads exact `file`; Copy text uses `copyShareText`; cancellation keeps the dialog open with no error/copy; non-Abort failure reports text copied instead; clipboard failure reports truthfully; close/Escape during generation aborts and ignores late results; URL cleanup on close/unmount. Add the fallback bridge in `components/DailyResonance.tsx` so generation failure closes the dialog and runs `handleTextShare` with the existing status labels/timer unchanged. Add scoped button/status styles in `app/globals.css`.
- [x] T020 [P] [US3] Create `__tests__/resonance-card-share-dialog.test.jsx` and update the relevant `DailyResonance` share tests: loading→preview, canShare supported/unsupported label, native image share call, cancellation no clipboard/no failure/stays open, Share as text fallback, non-Abort text-copied fallback, clipboard failure, Save PNG download and filename, Copy text, generation failure/timeout/WebGL fallback to existing text flow, close mid-generation abort/late result ignored, focus trap/inert/return focus, Escape/backdrop, aria labels/status, no object URL leak, and existing share status labels/timer for fallback.
- [x] T021 [US3] Extend `tests/visual/lucky-meter-resonance-card.spec.ts` across desktop, mobile-390 and mobile-412: preview/loading, Save PNG download (PNG signature, 1200 × 1500 IHDR, expected filename), stubbed `navigator.canShare`/`navigator.share` file payload, cancellation leaves clipboard untouched and dialog open, unsupported file share → Share as text, forced WebGL/`toBlob` failure → existing text flow, dialog close/Escape restores focus and leaves no offscreen host. Verify touch target sizing and phone-fit preview.

**Checkpoint**: Every sharing action and fallback branch works on desktop and both mobile projects, with the existing text flow and cancellation rules preserved.

---

## Phase 6: User Story 4 — Compact QA evidence and delivery checks (Priority: P2)

**Goal**: Leave reviewable production evidence, QA routing and verified checks without bloating the matrix, changing existing baselines or adding dependencies.

**Independent Test**: Inspect the six or fewer evidence cards, phone preview and `measurements.md`; run the full verification list and confirm the build is below 495 MiB, the Spec Kit gate passes and the working concept files are unchanged.

### Verification, evidence and cleanup

- [x] T022 [P] [US4] Register the new `tests/visual/lucky-meter-resonance-card.spec.ts` and fit audit as appropriate in `tests/visual/impact-map.json` so Lucky Meter/card/share changes select them; verify the selector includes them for changed runtime paths. Update `tests/visual/shard-plan.json` only if measured spec runtime makes the existing weight inaccurate. Do not alter existing baselines or unrelated routes.
- [x] T023 [US4] Produce the representative evidence under `specs/314-resonance-card-sharing/evidence/`: four real Start-to-Share visitor cards from fresh browser contexts (`card-real-winter.png`, `card-real-spring.png`, `card-real-summer.png`, `card-real-autumn.png`), the historical retired-winter fixture (`card-winter.png`), the High 100% / 50 boundary fixture (`card-high-100.png`), and `preview-phone-390.png` from the real Start-to-Share Spring visitor at 390 CSS px. Verify each card's PNG dimensions/bytes, instrument bounds, medallion/plaques/footer readability and absence of clipping; do not add extra cards to the permanent evidence and do not present the 5% / 5 fixture as primary product evidence.
- [x] T024 [US4] Write `specs/314-resonance-card-sharing/evidence/measurements.md` recording real Start-to-Share readings matching stored result, preview text and downloaded PNG, distinct cards and fresh-storage isolation, card dimensions/bytes, measured instrument bounds (centre, lip diameter, banner top, vessel foot bottom), real-font fit-audit results for all 30 Sparks/48 colours/percentages 5–100/numbers 1–50, seasonal/retired/legacy coverage, sharing branch matrix, desktop/mobile-390/mobile-412 projects, production build size, and explicit limitations (no physical phone/OS share sheet or subjective review).
- [x] T025 [US4] Run verification: Prettier `--write` then `--check` on changed supported files only; focused Vitest suites plus full Vitest; `pnpm exec tsc --noEmit`; Playwright fit audit and card spec on desktop/mobile-390/mobile-412 against a production build, including the real Start-to-Share journey in fresh browser contexts; `pnpm build` with `.next` + `public` measured strictly below 495 MiB after removing `.next/dev`; `SPEC_KIT_BASE_REF=<base> ./freebuff-verify.sh --pre-submit`. Record exact observed results in `measurements.md` and the feature artifacts; fix causes rather than weakening checks.
- [x] T026 [US4] Update `memory-bank/{activeContext,progress,techContext,decisionLog}.md` with only verified implementation facts, evidence links, decisions (production still + Canvas 2D composition, on-demand generation, fallback semantics, no blockers) and the Spec 314 milestone; confirm spec/plan/tasks status is truthful.
- [x] T027 [US4] Final review of the diff against every FR: only expected files changed; no new dependency/lockfile/workflow/secrets; `design-concepts/` untouched; existing visual baselines untouched; no test-only production hooks or sample constants; no leftover temp hosts/files/object URLs; handoff ready for implementation approval.
- [x] T028 [US1] Add the real Start-to-Share Playwright journey in `tests/visual/lucky-meter-resonance-card.spec.ts`: each visitor gets a fresh browser context and empty Local Storage, a fixed midday date and deterministic production reading draws, clicks Start, waits for the revealed reading and Share, compares the stored result with the visible percentage/tier, preview alt text and downloaded 1200 × 1500 PNG, and verifies four desktop seasons produce distinct card hashes, percentages, numbers, colours and Sparks. Mobile projects exercise one real visitor each; the `mobile-390` run captures `preview-phone-390.png` from the real dialog. Keep the 5% / 5 seed only as an internal boundary fixture.
- [x] T029 [US4] Correct the 5% misunderstanding in the feature wording and evidence: distinguish the visual concept and internal boundary fixture from the production card, replace the 5% primary preview/card with real Start-to-Share evidence across four seasons, keep historical retired-winter and 100% boundary fixtures, and update spec, plan, tasks, checklist, measurements, Memory Bank and PR description to state that every card comes from the visitor's completed reading with no fixed default or cross-visitor carryover.
- [x] T030 [US4] Re-run the focused real-flow Playwright journey on desktop/mobile projects, typecheck and pre-submit checks after the correction, update `tests/visual/shard-plan.json` if measured card-spec runtime increased, commit and push, refresh the PR description and report the new protected-file approval command needed for the updated head/description.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies.
- **Foundational (Phase 2)**: T002 and T003 can run in parallel; they block every story that imports layout/model.
- **US1 (Phase 3)**: T004 and T005 can run in parallel after T002; T006 depends on T003/T004/T005; T007 depends on T002/T003; T008 depends on T007; T009 depends on T004; T010 depends on T006; T011 depends on T006/T008 and existing visual seeding helpers.
- **US2 (Phase 4)**: T012 depends on T003; T013 depends on T002; T014 depends on T002/T003; T015 depends on T006/T003; T016 depends on T008/T011 plus T015.
- **US3 (Phase 5)**: T017 is independent of US1 rendering; T018 depends on T017; T019 depends on T006/T007/T008/T017; T020 depends on T019; T021 depends on T008/T019.
- **US4 (Phase 6)**: T022 can run once spec files exist; T023/T024 depend on T016/T021; T025 depends on all implementation; T026/T027 depend on T025 passing.

### Parallel Opportunities

- Start T002 and T003 together; then T004 (scene still) and T005 (2D chrome) together on different files.
- T009, T010 and unit test tasks T012/T013 can be drafted alongside their modules; T018 can proceed while US1 UI work runs because it only touches `share.js` and its test.
- T022 (impact map) is independent of the component work.
- No parallel work on the same file: `share-card.js` tasks T005→T006→T015 are sequential; `ResonanceCardShareDialog.jsx` T007→T019 sequential; `lucky-meter-resonance-card.spec.ts` T011→T016→T021→T023 sequential.

### Within Each Story

- Tests must fail before the corresponding implementation when practical; existing tests must remain passing.
- Pure layout/model first, then scene/renderer, then dialog/integration, then visual evidence.
- Do not expand Playwright renders into a full Sparks × colours × percentages × numbers matrix; the browser fit audit covers all strings numerically in one page load.
- Stop at each checkpoint and verify the story independently before moving on.

---

## Implementation Strategy

### MVP First (US1)

1. Complete T001–T003.
2. Complete T004–T011: the Share button opens a dialog and previews the actual complete-instrument 1200 × 1500 card.
3. Validate T009–T011 and the real Start-to-Share preview (with the 5% / 5 seed retained only as an internal boundary fixture). This is the demonstrable MVP.

### Incremental Delivery

1. **US1**: Complete production-instrument card preview.
2. **US2**: Lock seasonal/historical truth and real-font fit across all content sets; render representative seasonal seeds.
3. **US3**: Add native image share, Save PNG, Copy text, cancellation, fallbacks and mobile/desktop E2E.
4. **US4**: Add compact evidence, impact-map registration, full checks, Memory Bank facts and final diff review.

### Notes

- `[P]` means different files and no dependency on another in-flight task.
- Use Prettier only on changed supported files; never format the repository wholesale.
- Never commit generated `.next`, temporary host HTML, object URLs, or intermediate test artifacts.
- Keep `design-concepts/resonance-card/resonance-card-low-5.png` intact; evidence cards are production renders in the feature evidence folder.
- Record limitations honestly: this headless environment cannot exercise a physical phone, real OS share sheet or camera roll.
