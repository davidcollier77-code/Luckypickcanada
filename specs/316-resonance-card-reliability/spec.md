# Feature Specification: Resonance Card reliable preparation, preview and sharing

**Feature Branch**: `freebuff/b9af85bf267ff58cf8277f99`

**Created**: 2026-12-18

**Status**: Implemented and verified locally (2026-12-18); see `evidence/measurements.md`

**Input**: Owner request: make the Lucky Meter Resonance Card reliably generate as a polished, personalized 1200 × 1500 PNG that visitors can preview, share or save after completing their reading; fix the observed preparation failure, raise the bounded preparation window, remove visible HEX text from the card, apply capability-based sharing/error UX, and create one focused Spec Kit follow-up without rebuilding the card or changing unrelated Lucky Meter behaviour.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The Resonance Card finishes preparing and shows truthful status (Priority: P1)

A visitor completes a reading and taps Share. The production Three.js Lucky Meter still is rendered into the approved Canvas 2D chrome. The card may take longer on slow devices, but it keeps preparing inside a bounded window, shows a truthful slow status after 15 seconds, can be cancelled, and reports the actual failing stage if it cannot finish.

**Why this priority**: The reported failure left the dialog on its loading state and then showed a generic preview error, with text sharing offered instead of the intended card image.

**Independent Test**: Render a card through `createResonanceCard` and the share dialog. Confirm a pending generation displays `Still preparing your Resonance Card…` after 15 seconds with no percentage, succeeds before 60 seconds, cancels cleanly, and rejects with stage-specific typed errors for each failure stage.

**Acceptance Scenarios**:

1. **Given** a valid saved reading, **When** preparation runs longer than 15 seconds but finishes within the initial bounded window, **Then** the dialog keeps working, shows `Still preparing your Resonance Card…` without a progress percentage, and then shows the finished PNG preview.
2. **Given** preparation exceeds the bounded window, **When** the timeout fires, **Then** generation aborts with a timeout stage error, all resources are released, and no preview is shown.
3. **Given** a failure in fonts, assets, Canvas, WebGL, scene creation, context loss, still rendering, Canvas composition, PNG encoding, File creation, object URL creation or preview decoding, **When** it occurs, **Then** the dialog reports that specific failure stage and retains the underlying error for diagnostics instead of showing only a generic preview error.
4. **Given** a pending card, **When** the visitor closes the dialog or presses Cancel, **Then** generation aborts, the temporary render host and WebGL resources are disposed, listeners and object URLs are cleaned up, and a late result is ignored.
5. **Given** multiple clicks or a stale result while preparing, **When** an attempt is superseded, **Then** only the current attempt can produce a preview and earlier work is cleaned up.

---

### User Story 2 - The card is exact, personalized and free of visible HEX (Priority: P1)

The card is generated once from the visitor's exact saved completed reading. Its percentage, tier, Lucky Colour name and internal HEX, independent Lucky Number, Little Spark, season and palette match that stored result. The finished image shows the actual colour and its name without printing the raw HEX code anywhere.

**Why this priority**: The card is a shareable record of the visitor's reading, not a demo or a generic template, and the owner explicitly corrected the visible HEX text.

**Independent Test**: In fresh browser contexts with empty Local Storage, complete different real readings from Start, open Share, decode the preview, save the PNG, and compare stored reading, preview text, PNG dimensions and bytes. Confirm the colour swatch matches the stored colour internally, the colour name is correct, and no rendered text contains a HEX code.

**Acceptance Scenarios**:

1. **Given** four fresh desktop visitors and the mobile-390 and mobile-412 visitors, **When** each completes a different reading and opens Share, **Then** each preview matches that visitor's stored reading and no visitor receives a previous visitor's result.
2. **Given** a finished card, **When** its preview is shown, shared natively or saved, **Then** all three use the exact same generated PNG bytes.
3. **Given** any valid reading, **When** the card is drawn, **Then** the colour swatch and palette strip use the stored HEX internally, the correct colour name is displayed, and no raw HEX string appears on the card or in its preview description.
4. **Given** the approved card artwork, **When** it is generated, **Then** the output remains 1200 × 1500 with the complete uncropped production instrument, approved background, frame, banner, medallion, pointer, spout, receiving vessel, Little Spark, plaques, palette strip, branding and notice.

---

### User Story 3 - Sharing and saving reflect real browser capabilities (Priority: P1)

After the preview is ready, the dialog offers actions that match what the browser actually supports. Native image sharing is used only when the browser confirms it accepts the generated PNG, Save PNG is always available for a valid card, and text sharing is explicit and separately labelled.

**Why this priority**: Visitors must not be told an image was shared or have text sharing silently substituted when image sharing or generation fails.

**Independent Test**: Exercise the dialog with native image sharing supported, unsupported, throwing a capability check, failing and cancelled; with text sharing and clipboard variants; and saving the PNG. Confirm actions, status messages, preview retention and clipboard writes match each case.

**Acceptance Scenarios**:

1. **Given** the browser confirms `navigator.canShare({ files: [file] })`, **When** the visitor activates Share image, **Then** native sharing is invoked directly from that activation with the exact generated PNG file and unchanged title, text and URL.
2. **Given** the browser does not accept image files or the capability check throws, **When** the preview is ready, **Then** the dialog offers a clear Save PNG action and a separately labelled Share as text action.
3. **Given** a valid card, **When** image sharing fails for a non-cancellation reason, **Then** the preview stays usable, the actual failure is reported, Save PNG remains available, no clipboard write occurs, and text sharing is not started automatically or implied to have happened.
4. **Given** a valid card, **When** native sharing is cancelled with `AbortError`, **Then** the preview stays open with no error and no clipboard write.
5. **Given** a valid card, **When** the visitor activates Share as text, **Then** the text payload is shared or copied according to the existing text flow and the result is reported truthfully; cancellation keeps the preview open without writing to the clipboard.
6. **Given** card generation or preview decoding fails, **When** the error state is shown, **Then** it offers Retry and a distinct Share as text option and never switches to text sharing automatically.

---

### User Story 4 - Focused verification and preserved boundaries (Priority: P1)

The change stays limited to card generation, preview, image sharing, PNG saving, the visible HEX correction and their tests and evidence. Existing fit checks, impact-map registration and unrelated Lucky Meter behaviour stay intact.

**Why this priority**: The card fix must not alter the normal reading experience, audio, celebration, selection logic or historical Spec 314 artifacts.

**Independent Test**: Review the diff and run focused unit/component tests, the Resonance Card Playwright specs across desktop, mobile-390 and mobile-412, the production-font fit spec, TypeScript, Prettier on changed supported files, production build size, and pre-submit verification.

**Acceptance Scenarios**:

1. **Given** the existing production-font fit audit, **When** verification runs, **Then** all 30 Sparks, all 48 colour names, percentages, tiers and Lucky Numbers are still checked.
2. **Given** changed Lucky Meter/card files, **When** visual QA is planned, **Then** both Resonance Card specs remain registered in the impact map and shard plan.
3. **Given** the final evidence set, **When** it is reviewed, **Then** it contains only a small justified set of production-rendered cards and measurements under Spec 316, while merged Spec 314 evidence and artifacts remain untouched.
4. **Given** the complete diff, **When** reviewed, **Then** Lucky Meter audio, sound files, sound timing, celebration effects, percentage generation, Lucky Number generation, seasonal selection logic, dependencies and unrelated site features are unchanged.

---

### Edge Cases

- Preparation passes 15 seconds during a blocking main-thread render or PNG encode and later succeeds within 60 seconds; the slow status must appear as soon as the UI can paint, with no fabricated percentage.
- Preview object URL creation succeeds but image decoding fails, times out or is aborted; the URL must be revoked and the stage reported.
- Native `canShare` throws, changes between readiness and activation, or returns a non-boolean truthy value; only explicit `true` accepts the file.
- `navigator.share` rejects with an `AbortError` or a real error during image or text sharing; only cancellation is silent, and neither writes to the clipboard for image sharing.
- Fonts, sky/seal artwork or scene dependencies fail; the card fails at the correct stage and the dialog offers Retry and explicit Share as text.
- WebGL is missing, scene creation throws or returns unavailable, the context is lost before/during the still render, or the still frame returns false; the scene host and any late scene are disposed.
- `canvas.toBlob` returns null, returns a non-PNG blob or throws; `File` construction throws; cleanup still runs.
- Retry after failure starts a fresh single attempt; closing, reopening or changing the result cannot display a stale preview.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Preparation MUST use an initial bounded window of approximately 60 seconds, keep working past 15 seconds with a truthful slow status such as `Still preparing your Resonance Card…`, show no fabricated progress percentage, and keep a working Cancel action.
- **FR-002**: Generation MUST identify the failing stage (environment, fonts, assets, Canvas, WebGL, scene creation, context loss, still render, Canvas composition, PNG encoding, timeout, File creation) and preview preparation MUST identify object URL and preview decoding failures, retaining the underlying error/cause for diagnostics.
- **FR-003**: The card MUST keep using the production Three.js Lucky Meter still mode plus the existing Canvas 2D chrome, produce a 1200 × 1500 4:5 PNG, and preserve the complete uncropped instrument, approved artwork, typography, lighting, plaques, palette strip, branding and notice; no renderer, preloader or dependency may be added.
- **FR-004**: Card data MUST come only from the visitor's exact saved completed reading; values MUST NOT be re-rolled, derived, replaced by demo readings, stale, or carried between visitors.
- **FR-005**: The finished image MUST NOT display a raw HEX code anywhere; the exact stored HEX MUST continue to drive the swatch, vessel, materials and seasonal matching internally, and the colour name MUST be displayed accurately.
- **FR-006**: The PNG MUST be generated once and the exact same bytes MUST be reused for preview, native sharing and download; the preview MUST be decoded before it is shown as ready.
- **FR-007**: Native image sharing MUST be used only when `navigator.canShare({ files: [file] })` returns explicit `true`, and MUST be invoked directly from the visitor's button activation.
- **FR-008**: Save PNG MUST remain available whenever a valid card exists. When image sharing is unsupported or its capability check fails, the dialog MUST present a clear Save PNG action and a separately labelled Share as text action.
- **FR-009**: On image-sharing failure, the preview MUST stay usable and the actual outcome MUST be reported; on `AbortError` cancellation, the preview MUST stay open and nothing may be written to the clipboard.
- **FR-010**: Generation or preview failure MUST NOT automatically start text sharing, close the dialog or imply an image was shared; the error state MUST include a stage-specific reason, Retry and a distinct Share as text action.
- **FR-011**: Cancellation, timeout, failure, close and superseding attempts MUST clean up WebGL contexts/scenes, temporary render hosts, listeners/leases and object URLs, and MUST ignore late results so stale previews and duplicate generation do not leak resources or appear.
- **FR-012**: Existing desktop, mobile-390 and mobile-412 coverage MUST be retained, and fresh-context Start → completed reading → Share → decoded preview → Save PNG journeys plus failure, capability, sharing, cancellation, slow-preparation, duplicate, stale, HEX and cleanup tests MUST be added or updated without weakening unrelated assertions; production-font fit checks for all 30 Sparks, 48 colour names, percentages, tiers and Lucky Numbers MUST remain.
- **FR-013**: Visual QA registration through the existing impact map and shard plan MUST be preserved; evidence MUST be a small justified set of production-rendered cards under Spec 316; merged Spec 314 artifacts MUST NOT be modified; audio, sound files/timing, celebration effects, percentage and Lucky Number generation, seasonal selection logic, dependencies and unrelated features MUST NOT change.

### Key Entities

- **Saved reading result**: Visitor's completed Daily Resonance record with date, season, percentage, tier, Lucky Colour record (including internal HEX and finish texture), independent Lucky Number, Little Spark and persisted state.
- **Generated card**: `File`, PNG `Blob`, frozen card model, 1200 × 1500 dimensions, filename and preview object URL derived from one generation.
- **Stage error**: Typed `ResonanceCardError` with stable code/stage, human-readable reason and captured underlying cause, plus preview URL/decode errors.
- **Share outcome**: Method and status for native image sharing, native/clipboard text sharing, cancellation, unsupported capability or truthful failure.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A measured software-WebGL preparation that takes 12–15 seconds completes within the bounded window instead of failing at 15 seconds, and a preparation passing 15 seconds continues and succeeds before 60 seconds with the slow status shown.
- **SC-002**: Each of the listed generation and preview failure stages produces its own error stage in automated unit/component coverage, with the original cause retained and cleanup assertions passing.
- **SC-003**: Fresh-context desktop, mobile-390 and mobile-412 journeys produce valid 1200 × 1500 PNGs whose preview blob bytes match the downloaded PNG hash, whose stored values match the card text/alt/swatch, and whose rendered card text contains no raw HEX code.
- **SC-004**: Capability, failure, cancellation, Retry, explicit text share and PNG save cases pass across unit/component tests and Playwright production coverage, with no automatic text fallback or unintended clipboard write.
- **SC-005**: Existing fit audit, Resonance Card specs in the impact map/shard plan, focused Vitest, TypeScript, Prettier on changed supported files, production build below 495 MiB and pre-submit checks pass; the diff stays within card-related files plus Spec 316, Memory Bank, feature pointer and small evidence.

## Assumptions

- Phone readability and approved composition requirements from Spec 314 continue to apply; no visual redesign is requested.
- The production 60-second bound is appropriate because measured software-WebGL rendering plus encoding takes about 10–15 seconds unthrottled and the visitor is willing to wait for a correct image; it can be tuned by measurement later if needed.
- Text sharing retains its existing payload (`buildShareText`, including HEX in shared text), because the owner correction applies only to the finished image.
- Physical-device testing is limited to local headless Chromium with software WebGL and emulated mobile viewports; real device share sheets and hardware GPU timing cannot be exercised locally and will be recorded as limitations.
