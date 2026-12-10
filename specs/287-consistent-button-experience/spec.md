# Feature Specification: Consistent Button Experience

**Feature Branch**: `freebuff/3a2c600fb37e329f84b17c23`

**Created**: 2026-12-10

**Status**: Implemented and verified (2026-12-10)

**Input**: Owner description — deliver a consistent, polished and accessible button experience across Lucky Pick Canada on mobile, tablet and desktop, with a subtle physical press-in effect, one suitable real mechanical click recording, compact Crystal Ball Share and Return Home controls, and corrections to verified broken navigation and keyboard interaction.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Every button answers a press the same way (Priority: P1)

A visitor presses a button with a mouse, a finger or the keyboard. The control moves down about 2 px, its shadow depth reduces, and the change settles in about 60 ms. Each button family keeps its own colours, shape and proportions. A visitor who prefers reduced motion gets a static pressed state with no movement.

**Why this priority**: The audit found that most buttons had no press feedback and that the few existing effects differed in distance, duration and shadow behaviour. A consistent response is the core of the request.

**Independent Test**: Open the homepage, the map and the Crystal Ball at 360 px, 768 px and 1440 px. Press a gold button, a secondary button and a plain button with the mouse and with the keyboard. Measure the pressed translation, shadow and transition. Repeat with reduced motion.

**Acceptance Scenarios**:

1. **Given** a gold button at rest, **When** it is pressed, **Then** it moves down about 2 px and its shadow depth reduces in about 60 ms.
2. **Given** a secondary, outline or plain button, **When** it is pressed, **Then** it uses the same 2 px movement and 60 ms timing without losing its own design.
3. **Given** keyboard focus on a button, **When** Space or Enter is held, **Then** the same pressed state appears.
4. **Given** a touch press, **Then** the same pressed state appears and the page does not delay the action for double-tap zoom.
5. **Given** reduced motion, **When** a button is pressed, **Then** no movement occurs and a static darker or flatter state still shows the press.
6. **Given** a disabled button, **Then** it shows no pressed effect and no pointer cursor.

---

### User Story 2 - The button sound is one real mechanical click (Priority: P1)

A visitor presses a button and hears one short, quiet, natural click, like a physical button or switch. The sound never plays on hover. Rapid presses cannot stack or repeat into a noisy rattle. The first press works with mobile audio restrictions.

**Why this priority**: The previous file was a long, tonal click, almost none of the buttons used it, and repeated presses could stack. The owner requires one suitable recording from the internet with a verified commercial licence.

**Independent Test**: Load a page with a real click, inspect the network request for the sound, and measure the played audio buffer. Press a button rapidly and count the started sources. Confirm no request or playback occurs on hover.

**Acceptance Scenarios**:

1. **Given** the first button press, **Then** the chosen recording plays from that interaction.
2. **Given** a pointer hover without a click, **Then** no sound plays.
3. **Given** three rapid presses, **Then** at most one click is audible at a time and the sources do not overlap.
4. **Given** a disabled button, **Then** no sound plays.
5. **Given** a page with several button families, **Then** the same recording is used for each appropriate press.
6. **Given** the sound asset, **Then** its source, creator or provider, licence and processing are recorded in the repository.

---

### User Story 3 - The Crystal Ball has compact Share and Return Home controls (Priority: P1)

A visitor opens `/crystal-ball`. A compact Share control sits at the top left and a compact Return Home control sits at the top right. Both use the Lucky Meter Return Home control as their size reference. The Luck Generator and Community Map shortcuts are gone. The bottom row no longer repeats Home.

**Why this priority**: The owner requires these two essential actions to stay available without dominating the experience or duplicating the footer navigation.

**Independent Test**: Open the Crystal Ball at 360 px, 768 px and 1440 px. Confirm both controls are visible, compact, do not overlap, share the same scale, and that only those two shortcuts remain. Activate Share and Return Home.

**Acceptance Scenarios**:

1. **Given** the Crystal Ball, **Then** Share is at the top left and Return Home is at the top right.
2. **Given either control, **Then** its padding, type size and pill shape match the Lucky Meter Return Home reference.
3. **Given** the bottom of the Crystal Ball, **Then** the Luck Generator and Community Map shortcuts are absent and Home is not repeated.
4. **Given** Share is activated, **Then** the browser share panel opens, or the link is copied with a clear status message.
5. **Given** Return Home is activated, **Then** the visitor reaches the homepage.
6. **Given** a 360 px viewport, **Then** the controls do not overlap the title or each other.

---

### User Story 4 - Verified broken navigation is corrected (Priority: P2)

A visitor can trust the footer social links and the map story links. The X link is removed because no official working account can be verified. Map story links and share links use `/map`, while the old map URL still redirects with its query string.

**Why this priority**: A 404 social link and links that immediately redirect are verified defects, but they are smaller than the button and audio work.

**Independent Test**: Open the footer and confirm no X link. Open a story, inspect the address bar and the copied share URL, and confirm `/map?story=…`. Request `/lucky-map-of-canada?story=…` and confirm a permanent redirect to `/map?story=…`.

**Acceptance Scenarios**:

1. **Given** the footer, **Then** no X (Twitter) link is present while the other verified social links remain.
2. **Given** a story is opened, **Then** the address bar uses `/map` and keeps the story query parameter.
3. **Given** a story is shared, **Then** the shared URL uses `/map`.
4. **Given** a legacy `/lucky-map-of-canada?story=…` request, **Then** it permanently redirects to `/map?story=…` with the query preserved.
5. **Given** the homepage, homepage calls to action and footer navigation, **Then** they are unchanged except for the removed broken X link.

---

### User Story 5 - Dialogs and filters are keyboard accessible (Priority: P1)

A keyboard or assistive-technology user can open and close the checkout modal, the map story form and the collection binder without losing context. Focus stays inside the open dialog, background content cannot take focus, and focus returns to the control that opened it. The map timeframe filters expose their selected state. The checkout close control has a usable target. Footer controls cannot take focus while the Lucky Meter introduction locks the page.

**Why this priority**: These are verified accessibility failures that block keyboard and screen-reader users.

**Independent Test**: Open each dialog, tab through it many times, and confirm focus never leaves. Close it and confirm focus returns to the opener. Inspect the timeframe buttons with the accessibility tree. Measure the checkout close target. Open the Lucky Meter and try to tab into the footer during the introduction.

**Acceptance Scenarios**:

1. **Given** the checkout modal is open, **Then** Tab and Shift+Tab stay inside the dialog and background content is inert.
2. **Given** the checkout modal closes, **Then** focus returns to the opener.
3. **Given** the map story form is open, **Then** focus stays inside and background content is inert; on close it returns to the opener.
4. **Given** the collection binder is open, **Then** it has a dialog role, an accessible name, initial focus, keyboard containment and focus restoration.
5. **Given** the All-Time and Last 24 Hours filters, **Then** each exposes `aria-pressed` matching the selected filter.
6. **Given** the checkout close control, **Then** its hit area is at least 44 × 44 px while its visible glyph stays compact.
7. **Given** the Lucky Meter introduction has locked the page, **Then** the hidden footer and closing note cannot receive focus.
8. **Given** a clickable gold button, **Then** its pointer cursor is `pointer` and a disabled one is not clickable.

### Edge Cases

- The browser does not support `inert`; Tab containment must still hold.
- A dialog closes through Escape, its close button, or its backdrop.
- The opener is removed before the dialog closes.
- A nested or repeated open/close cycle must not leave inert or hidden state behind.
- Audio is blocked, fails to decode, or the visitor presses before the recording is loaded.
- The visitor presses several buttons in the same animation frame.
- A button already has a hover lift, an inline shadow, or its own transform used for positioning.
- The map marker buttons use a transform for centring; the press must not move their anchor.
- A legacy map URL includes a query string, a hash, or both.
- Reduced motion is enabled.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Every enabled button MUST use one shared subtle press response of about 2 px downward movement, reduced shadow depth and a transition of about 60 ms.
- **FR-002**: Button-styled links that act as actions MUST use the same press response.
- **FR-003**: Each button family MUST keep its existing colours, shape, proportions and typography.
- **FR-004**: The press response MUST work for mouse, touch and keyboard activation.
- **FR-005**: Reduced motion MUST replace movement with a static pressed state.
- **FR-006**: Disabled buttons MUST NOT show the press response or a pointer cursor.
- **FR-007**: Clickable gold buttons MUST use a pointer cursor.
- **FR-008**: The site MUST use exactly one new real recording of a physical button or switch press from the internet.
- **FR-009**: The recording MUST be short, natural, not synthetic, and not an electronic notification or game sound.
- **FR-010**: The recording MUST be free to use in a commercial website, and its licence MUST explicitly allow that use.
- **FR-011**: The source page, direct URL, provider, licence, acquisition date, original duration and processing MUST be recorded in the repository.
- **FR-012**: The recording MUST use the existing shared Howler audio infrastructure; no second audio system, dependency or settings interface is allowed.
- **FR-013**: The sound MUST play only from a press, never on hover.
- **FR-014**: The sound MUST not stack or overlap during rapid presses.
- **FR-015**: The first interaction MUST prepare and unlock the audio for mobile browsers.
- **FR-016**: The volume and duration MUST stay subtle.
- **FR-017**: The Crystal Ball MUST show a compact Share control at the top left and a compact Return Home control at the top right.
- **FR-018**: Both Crystal Ball controls MUST use the Lucky Meter Return Home control as their size and proportion reference.
- **FR-019**: The Crystal Ball's Luck Generator and Community Map shortcuts MUST be removed.
- **FR-020**: Return Home MUST remain on the Crystal Ball.
- **FR-021**: The Crystal Ball Share action MUST use the browser share panel with a clipboard fallback and a status message.
- **FR-022**: Existing Share buttons and their functionality MUST be preserved.
- **FR-023**: The footer MUST NOT include the broken X (Twitter) link unless a verified official working destination exists.
- **FR-024**: Map story navigation and sharing MUST generate `/map` URLs.
- **FR-025**: Legacy map URLs MUST keep permanent redirects with query strings preserved.
- **FR-026**: Homepage navigation, homepage calls to action, normal footer navigation and repeated links MUST otherwise be preserved.
- **FR-027**: The checkout modal MUST contain keyboard focus, make background content inert, and restore focus to its opener.
- **FR-028**: The map story form MUST contain keyboard focus, make background content inert, and restore focus to its opener.
- **FR-029**: The collection binder MUST expose a dialog role and accessible name, receive initial focus, contain keyboard focus, and restore focus to its opener.
- **FR-030**: The checkout close control MUST have a hit area of at least 44 × 44 px without enlarging its visible glyph.
- **FR-031**: The All-Time and Last 24 Hours filters MUST expose their selected state with `aria-pressed`.
- **FR-032**: The footer and closing note MUST be inert while the Lucky Meter introduction locks scrolling.
- **FR-033**: All existing functionality not explicitly named in this specification MUST be preserved.

### Key Entities

- **Press response**: the shared movement, shadow and timing applied to an enabled button.
- **Button recording**: the sourced WAV asset, its licence record and its playback rules.
- **Compact action**: one Crystal Ball top-corner control using the Lucky Meter Home scale.
- **Dialog focus context**: the opener, the dialog, the inerted background siblings and the restore path.
- **Canonical map link**: a `/map` URL with an optional story query parameter.

## Success Criteria *(mandatory)*

- **SC-001**: At 360 px, 768 px and 1440 px, every tested button family shows a 2 px press with reduced shadow in about 60 ms.
- **SC-002**: At least one gold, one secondary and one plain button show the same press response from mouse, touch and keyboard input.
- **SC-003**: Reduced motion shows a pressed state with zero movement.
- **SC-004**: Rapid presses produce no overlapping sound sources.
- **SC-005**: The chosen recording is documented with a verified commercial-use licence.
- **SC-006**: The Crystal Ball's two top controls are visible, compact, non-overlapping and within 4 px of the Lucky Meter Home control's height at the same viewport.
- **SC-007**: The Crystal Ball contains no Luck Generator or Community Map shortcut.
- **SC-008**: The footer contains no X link.
- **SC-009**: Every generated map story URL starts with `/map`.
- **SC-010**: A legacy map URL with a query string redirects once, permanently, to the same query on `/map`.
- **SC-011**: Tab presses cannot leave the open checkout modal, map story form or collection binder.
- **SC-012**: Closing each dialog returns focus to its opener.
- **SC-013**: Both map filters expose the correct `aria-pressed` value.
- **SC-014**: The checkout close hit area is at least 44 × 44 px.
- **SC-015**: The footer cannot receive focus while the Lucky Meter introduction is locked.
- **SC-016**: All existing tests that cover preserved behaviour continue to pass.
- **SC-017**: The production build remains strictly below 495 MiB.

## Assumptions

- The shared `.gold-3d-btn` treatment is the visual reference for press movement, shadow depth and timing.
- The Lucky Meter `.lucky-home-btn` is the size reference for the Crystal Ball controls.
- The Mixkit Sound Effects Free License permits integrated commercial website use without attribution; the record is still kept.
- The agent cannot judge sound subjectively; the owner will perform the final listening review.
- The site's existing Howler setup is the only audio system.
- Real-device touch and audible playback cannot be confirmed in the agent environment and will be reported as unverified.

## Out of Scope

- A homepage redesign, new artwork, new content, new features or unrelated visual refinement.
- Replacing or adding a sharing system.
- Removing repeated links merely because they appear more than once.
- Changing checkout, payment, database, authentication, hosting or secret configuration.
- A new sound-settings interface, mute control or audio dependency.
- New committed visual baselines.
