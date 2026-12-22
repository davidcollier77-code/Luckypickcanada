# Feature Specification: Crystal Ball reading share action

**Feature Branch**: `freebuff/b19e4714e4852887e67b6d59`

**Created**: 2026-12-22

**Status**: Implemented

**Input**: Owner request: let visitors share their completed Crystal Ball fortune with others, including a link back to Lucky Pick Canada, without changing the existing Crystal Ball experience or visual identity.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Share a completed reading from the fortune (Priority: P1)

A visitor finishes a Crystal Ball reading, or returns to a restored daily fortune, and sees a small secondary "Share This Reading" button near the fortune. The visitor taps it to share the actual reading with a short Lucky Pick Canada introduction and a link to the Crystal Ball page.

**Why this priority**: The completed fortune is the moment a visitor wants to show someone else. Sharing the reading is the core requested value.

**Independent Test**: Generate or restore a fortune, confirm the button is absent before generation and during the reveal, then confirm it appears after the reading settles, including after a refresh restore.

**Acceptance Scenarios**:

1. **Given** no completed fortune exists, **When** the page loads or the visitor starts a reading, **Then** "Share This Reading" is not shown.
2. **Given** a reading is loading, revealing its leaves, typing its fortune, or finishing its completion pulse, **When** the visitor watches the fortune panel, **Then** "Share This Reading" is not shown.
3. **Given** the fortune has finished and the experience is idle, **When** the visitor views the fortune panel, **Then** "Share This Reading" is visible as a secondary control near the fortune, and the existing top-level Share button remains unchanged.
4. **Given** a daily fortune is restored after a page refresh, **When** the page settles, **Then** "Share This Reading" is visible and enabled for that restored reading.

---

### User Story 2 - Share the complete reading message and handle fallbacks (Priority: P1)

The visitor taps "Share This Reading". The device share sheet opens directly with a clear message that contains only the normalized reading, a Lucky Pick Canada introduction, a useful title and the canonical Crystal Ball URL. If native sharing is unavailable, the complete message and URL are copied to the clipboard. If the clipboard is also unavailable, the visitor sees a visible fallback with the complete message. If the visitor cancels the share sheet, nothing else happens.

**Why this priority**: The shared message must be accurate and useful, and each supported device must have a reliable path without exposing the visitor's private follow-up.

**Independent Test**: With deterministic mocked fortunes, check the native share payload, the clipboard fallback text, the unavailable-clipboard prompt, and cancel behaviour.

**Acceptance Scenarios**:

1. **Given** a completed reading and native sharing available, **When** the visitor taps "Share This Reading", **Then** native sharing is invoked directly from the tap with a title, a Lucky Pick Canada introduction, the normalized reading and `https://luckypickcanada.ca/crystal-ball`; the follow-up question and answer are never included and the clipboard is not written.
2. **Given** native sharing is unavailable and clipboard writing is available, **When** the visitor taps "Share This Reading", **Then** the complete message and canonical URL are written to the clipboard and a visible status confirms the copy.
3. **Given** native sharing and clipboard writing are both unavailable, **When** the visitor taps "Share This Reading", **Then** a visible copy fallback offers the complete message and canonical URL and the status tells the visitor to copy the reading.
4. **Given** native sharing rejects with a cancellation, **When** the visitor dismisses the share sheet, **Then** no error message appears, no clipboard write occurs, and the button stays usable.

---

### User Story 3 - Preserve the Crystal Ball experience and Visual QA coverage (Priority: P2)

Existing reading generation, follow-up behaviour, storage restore, daily limits, page-level sharing and visual identity stay unchanged. The new control fits mobile widths and remains accessible. The Visual QA selector routes Crystal Ball component changes to the Crystal Ball specs and keeps unknown paths fail-closed.

**Why this priority**: The share action is an addition to a working experience and must not cause regressions or bypass visual coverage.

**Independent Test**: Run the existing Crystal Ball interaction and visual specs, the selector regression tests and the mobile-fit checks.

**Acceptance Scenarios**:

1. **Given** a restored fortune on desktop, mobile-390 or mobile-412, **When** the page settles, **Then** the share control is at least 44 × 44 px, stays inside the fortune panel and causes no horizontal page overflow.
2. **Given** a change under `app/components/CrystalBall/`, **When** the Visual QA selector runs in subset mode, **Then** it selects the expected Crystal Ball visual specs; a sibling path outside that directory still fails closed to all specs.
3. **Given** the full diff, **When** it is reviewed, **Then** no fortune or follow-up generation, storage, restore or daily-limit logic changes, and no new dependency, sharing system or shard weight change is added.

---

### Edge Cases

- A blank or whitespace-only fortune must not show the share control or allow a share.
- The share control must clear its status when a new reading starts.
- If opening the native share sheet throws synchronously, the failure is handled without an unhandled error.
- A rejected native share that is not a cancellation shows a visible message instead of an unhandled rejection.
- A rejected clipboard write shows the visible copy fallback.
- Reduced-motion preferences keep the button usable without transition or active transform.
- Restored daily fortune after refresh keeps the existing follow-up allowance rules unchanged.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The completed fortune panel MUST show a small, visually secondary "Share This Reading" button near the fortune only when a non-empty normalized fortune exists and the experience is idle.
- **FR-002**: The button MUST also appear for a restored daily fortune after a refresh once the page settles.
- **FR-003**: The existing top-level "Share the Crystal Ball" button MUST keep its current generic page-share behaviour.
- **FR-004**: The reading share message MUST contain only the normalized current fortune, a clear Lucky Pick Canada introduction, a useful title and the canonical URL `https://luckypickcanada.ca/crystal-ball`; it MUST never include the follow-up question or answer.
- **FR-005**: Native sharing MUST be invoked directly and synchronously in the click handler without awaiting preparation work.
- **FR-006**: When native sharing is unavailable, the action MUST fall back to the clipboard with the complete message and canonical URL.
- **FR-007**: When clipboard writing is unavailable or fails, the action MUST provide a visible fallback that contains the complete message and canonical URL.
- **FR-008**: A cancelled native share (`AbortError`) MUST be treated as ordinary cancellation with no error message and no clipboard fallback.
- **FR-009**: Fortune and follow-up generation, storage, restore and daily limits MUST remain unchanged, and no new dependency or sharing system may be added.
- **FR-010**: Existing Playwright coverage MUST be extended with deterministic mocked fortunes for pre-generation and pre-settle absence, settled and restored visibility, native payload, clipboard fallback, cancellation, unavailable-clipboard prompt and mobile fit in the configured desktop, mobile-390 and mobile-412 projects.
- **FR-011**: `tests/visual/impact-map.json` MUST route `app/components/CrystalBall/**` to the Crystal Ball visual specs, and selector regression coverage MUST confirm that routing while keeping unknown sibling paths fail-closed.
- **FR-012**: Shard weights MUST NOT change without measured evidence, and the final diff MUST stay focused on sharing, regression tests, Visual QA path mapping, Spec Kit artifacts and Memory Bank records.

### Key Entities

- **Current fortune**: The normalized reading text from the active or restored daily fortune; the only user reading content allowed in the share message.
- **Reading share message**: The title, Lucky Pick Canada introduction, normalized fortune and canonical Crystal Ball URL used for native sharing, clipboard copy and the visible fallback.
- **Reading share status**: A visible status message beside the share control for completed copies, native share completion, non-cancellation failures and the prompt fallback.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Browser tests confirm "Share This Reading" is absent before generation and through loading, leaf reveal, typing and the completion pulse, then visible and enabled after the reading settles and after a refresh restore.
- **SC-002**: The native share test receives the expected title, Lucky Pick Canada introduction, normalized fortune and canonical URL, and confirms the follow-up question and answer are absent and the clipboard is untouched.
- **SC-003**: The clipboard fallback test writes the complete message with the canonical URL, and the unavailable-clipboard test shows the visible prompt fallback with the complete message.
- **SC-004**: The cancellation test confirms no status message appears, no clipboard write occurs and the button stays usable.
- **SC-005**: The restored-fortune mobile test confirms a settled button of at least 44 × 44 px inside the fortune panel with no horizontal overflow in the desktop, mobile-390 and mobile-412 projects.
- **SC-006**: The selector regression test routes Crystal Ball component changes to the expected visual specs and keeps an unknown sibling path fail-closed to all discovered specs; the committed shard plan is unchanged.
- **SC-007**: Existing Crystal Ball interaction, restore and daily-limit assertions continue to pass without weakened thresholds.

## Assumptions

- The canonical share destination is `https://luckypickcanada.ca/crystal-ball`.
- Reusing the existing share-status presentation pattern and the current fortune panel styling keeps the addition visually secondary and consistent with the existing experience.
- No new sharing service, analytics, dependency or storage format is needed or authorized.
- Visual baselines are not expected to change because the new control appears only after a fortune is served; automated Visual QA remains the authority for baseline results.
