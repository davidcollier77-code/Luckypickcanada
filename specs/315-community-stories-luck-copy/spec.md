# Feature Specification: Community Stories first-name starters and wider luck copy

**Feature Branch**: `freebuff/fd3e98673d418a16c52f2336`

**Created**: 2026-12-17

**Status**: Implemented and locally verified (2026-12-17) — first-name-only starter and visitor mapping, broader form luck copy, updated unit and Community Map Playwright coverage, production build below 495 MiB and pre-submit checks complete.

**Input**: Owner request: make the twenty imagined Community Stories starter examples display first names only while preserving their fixed-ID provenance, share metadata, narratives, creator note and one-time imagined-example disclosure; broaden the Community Stories submission-form explanation so luck includes everyday and life-changing moments and does not require winning money or receiving a prize; preserve all form, map, sharing and pagination behaviour.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Starter and visitor stories show first names only (Priority: P1)

A visitor browsing the Community Map sees one consistent first-name-only display for the twenty imagined starter stories, just as visitor submissions already use. Each story keeps its existing starter provenance, narrative, province, date, reactions and share metadata.

**Why this priority**: The public story cards should read consistently and privately without exposing the invented full display names, while the map keeps its clear explanation that the starter stories are imagined examples.

**Independent Test**: Map all twenty fixed starter IDs, the creator note (ID 5) and a later visitor row through `toLuckyStory`. Confirm starter and visitor public names are first-name-only, starter and creator flags remain distinct, the creator note is unchanged and share metadata is preserved.

**Acceptance Scenarios**:

1. **Given** one of the twenty fixed starter IDs (1-4 and 6-21) with a stored full invented display name, **When** `toLuckyStory` maps the row, **Then** `firstName` and `displayName` contain only the first name and the full stored display name is not exposed.
2. **Given** a later visitor row with a full name, **When** it is mapped, **Then** its public display remains first-name-only.
3. **Given** the creator note (ID 5), **When** it is mapped, **Then** its name, wording and attribution stay unchanged, `isCreatorNote` is true and `isStarterStory` is false.
4. **Given** a row whose name or story text resembles starter content but whose ID is not one of the fixed starter IDs, **When** it is mapped, **Then** it is not classified as a starter story.
5. **Given** the populated map, **When** starter, creator-note and visitor cards are shown or shared, **Then** the existing share titles, descriptions, canonical story URLs, `isStarterStory` and `isCreatorNote` behaviour remain intact.

---

### User Story 2 - The submission form welcomes the full range of lucky moments (Priority: P1)

A visitor opening the Community Stories form reads a natural, inviting explanation that luck includes kindness, an unexpected helping hand, funny coincidences, meaningful connections, second chances, fresh starts, close calls, life-changing moments and small everyday experiences. The copy makes clear that winning money or receiving a prize is not required.

**Why this priority**: The previous wording was too narrow and could make visitors think only prize-related moments belong in the collection.

**Independent Test**: Open the Community Stories form in a browser without a live Turnstile challenge or story submission. Confirm the explanatory paragraph contains the broader definition and prize clarification while every field, the thirteen-option province selector, validation, limits, honeypot, Turnstile protection and submission contract stay present.

**Acceptance Scenarios**:

1. **Given** the map page, **When** the visitor opens the Community Stories form, **Then** the explanatory paragraph welcomes kindness, an unexpected helping hand, funny coincidences, meaningful connections, second chances, fresh starts, close calls, life-changing moments and small everyday experiences, and states that a story does not need to involve winning money or receiving a prize.
2. **Given** the open form, **When** QA inspects it, **Then** the Name field, Province or territory selector with all thirteen canonical options, story textarea, 40/20-600 character limits, hidden anti-spam field, Turnstile field and native required validation remain unchanged and no real story is submitted.

---

### User Story 3 - Existing map content and behaviour stay intact (Priority: P1)

The map artwork, layout, province markers, filters, reactions, recent activity, navigation, pagination of three stories per province page, sharing controls and canonical URLs stay unchanged. All twenty imagined starter examples remain in the collection and their narratives are untouched.

**Why this priority**: The change is limited to story-name presentation and one explanatory paragraph. The map must keep its collection, disclosure and existing behaviour.

**Independent Test**: Run the mapper unit tests and the Community Map Playwright tests, review the diff and confirm the one-time imagined-example disclosure remains, no per-card fictional labels were added, no narratives or server data were changed, existing visual baselines are untouched and the three-story pagination and form QA still pass.

**Acceptance Scenarios**:

1. **Given** the map introduction, **When** it renders, **Then** the single statement that the starter stories are imagined examples remains present and cards have no added fictional labels or badges.
2. **Given** the Ontario fixture with seven stories, **When** the map loads and scrolls, **Then** the first page still contains three stories, later pages load at offsets 3 and 6 with limit 3, and the feed stops at the province total.
3. **Given** the complete implementation, **When** the diff is reviewed, **Then** historical Spec 286 artifacts, map artwork, layouts, sharing payloads, server submission behaviour, database content, dependencies and visual baselines are unchanged.

---

### Edge Cases

- A starter story stored with a single-word display name returns that name as its first name in both public display fields.
- A visitor submission whose stored display name contains multiple words exposes only the first word.
- A non-starter row using a starter-like name or story text is not treated as a starter story; provenance stays tied to the fixed IDs.
- Creator note ID 5 never becomes a starter story and keeps its attribution and exact text.
- The form QA runs in an environment without a Turnstile site key and inspects native validation without clicking submit or posting to the API.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `toLuckyStory` in `app/lucky-stories.js` MUST map all twenty fixed starter-story IDs (1-4 and 6-21) so the public `firstName` and `displayName` values contain only the first name, using the existing first-name value and never exposing the full invented display name.
- **FR-002**: Starter identification MUST stay tied to the existing fixed starter ID set, never to names or story text; `isStarterStory` and `isCreatorNote` distinctions MUST remain intact.
- **FR-003**: The creator note (ID 5), its wording and its attribution MUST remain exactly unchanged; no database content, starter narratives, timestamps, IDs, locations, approvals or collection count change.
- **FR-004**: All twenty imagined starter examples MUST remain in the collection; the one-time map introduction explaining that starter stories are imagined examples MUST remain; no fictional labels or badges may be added to individual cards.
- **FR-005**: The explanatory paragraph in the Community Stories submission form in `app/lucky-map-of-canada/lucky-map-of-canada.js` MUST welcome the full range of lucky moments, including kindness, an unexpected helping hand, funny coincidences, meaningful connections, second chances, fresh starts, close calls, life-changing moments and small everyday experiences, and MUST state clearly that a story does not need to involve winning money or receiving a prize. The wording MUST remain natural and inviting, consistent with the map introduction.
- **FR-006**: The existing form fields, province selector with all thirteen province/territory options, validation rules, character limits (name 40, story 20-600), hidden honeypot, Turnstile protection, anti-spam safeguards and submission behaviour MUST remain unchanged.
- **FR-007**: The map artwork, layout, province markers, story cards, navigation, filters, reactions, pagination (three stories per province page), recent activity section, sharing controls, share payloads, canonical story URLs, dependencies and paid services MUST remain unchanged. Privacy Policy and Terms MUST NOT change.
- **FR-008**: Relevant mapper/unit tests and Community Map Playwright tests MUST verify starter first-name-only mapping for all twenty IDs, visitor first-name-only display, creator-note preservation, starter provenance and share descriptions, the multi-paragraph imagined-example disclosure, the broader form definition of luck, form QA without a live Turnstile challenge or real submission, and intact three-story pagination. Existing visual baselines MUST be preserved unless a baseline change is separately authorized.
- **FR-009**: Spec Kit artifacts for this task MUST live only in `specs/315-community-stories-luck-copy/`; historical Spec 286 artifacts MUST NOT be overwritten or modified.

### Key Entities

- **Starter story**: One of the twenty fixed IDs (1-4 and 6-21) whose public display is first-name-only while `isStarterStory` remains true.
- **Creator note**: Fixed ID 5, preserved exactly with `isCreatorNote` true and `isStarterStory` false.
- **Visitor submission**: Any other ID, mapped first-name-only with both provenance flags false.
- **Community Stories form copy**: The explanatory paragraph shown in the existing submission dialog; all form controls and security behaviour stay unchanged.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A mapper unit test covering all twenty fixed starter IDs confirms `firstName` and `displayName` equal the first name only and the invented surname is absent; visitor rows remain first-name-only; creator note ID 5 is unchanged; non-starter rows with starter-like names or text stay visitor submissions.
- **SC-002**: Community Map Playwright tests confirm first-name-only starter and visitor cards, creator-note attribution and share payloads for starter, creator and visitor stories, the one-time imagined-example disclosure and the absence of per-card fictional labels.
- **SC-003**: The Community Stories form test confirms the broader luck paragraph and prize clarification, all thirteen canonical province/territory options, required fields and limits, hidden honeypot, Turnstile protection, no submission and no live Turnstile requirement.
- **SC-004**: The existing three-story province page size and pagination request sequence remain covered and passing; focused unit tests, TypeScript check, relevant Playwright tests, formatting checks on changed supported files and the pre-submit checks pass; production build stays below 495 MiB and existing visual baselines are unchanged.

## Assumptions

- The twenty imagined starter narratives and creator note already exist in the database and are not edited by this task; only public name presentation and one form paragraph change.
- Keeping `displayName` in the public story shape with the same first-name value preserves the existing UI contract without exposing full invented names.
- No visual baseline change is necessary because layout, artwork, card structure and styles are untouched.
- The form QA continues to run against the real component with a local API fixture and no Turnstile site key, as existing tests already do.
