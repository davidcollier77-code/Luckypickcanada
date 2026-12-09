# Feature Specification: Community Map Starter Story Presentation

**Feature Branch**: fix/community-story-presentation

**Created**: 2026-12-09

**Status**: Draft

**Input**: Owner request: make the Community Map stories presentable with ordinary invented Canadian names and natural first-person writing; remove the per-entry fiction labels while keeping the starter nature clear once in the map introduction. Preserve the creator's real note exactly.

## User Scenarios & Testing

### User Story 1 — Browse natural starter stories (Priority: P1)

A visitor opens the Community Map and finds a populated collection of readable stories with ordinary names. The stories sound like personal accounts and the list feels complete while the community begins to contribute.

**Why this priority**: The first visit should give people something to explore and make the map feel welcoming.

**Independent Test**: Open the map, select provinces with starter records, and inspect cards and recent activity. Starter names and stories appear naturally without per-entry status labels.

**Acceptance Scenarios**:

1. **Given** one of the 20 starter records, **When** it appears in the province feed or recent activity, **Then** its full invented display name is shown and its story has no status prefix or suffix.
2. **Given** a visitor reads the map introduction, **When** they learn why the map already has stories, **Then** one unobtrusive sentence explains that the first entries are starter stories and that visitor contributions will join the collection.
3. **Given** a future visitor submission, **When** it appears, **Then** only the visitor's first name is shown, preserving the existing privacy behaviour.

### User Story 2 — Share a story without misrepresenting its source (Priority: P1)

A visitor can still share a story. A starter story is described as a starter story in the share text; the creator's note and future community submissions retain their appropriate descriptions.

**Why this priority**: The share action must remain available without implying that a starter example was submitted by a visitor.

**Independent Test**: Capture the share payload for a starter story, the creator note and a later visitor fixture. Confirm each description, title and canonical story URL.

**Acceptance Scenarios**:

1. **Given** a starter story, **When** it is shared, **Then** the share text identifies it as a starter story without using the old per-entry wording.
2. **Given** the creator's note, **When** it is shared, **Then** the creator attribution and original story URL remain intact.
3. **Given** a later visitor submission, **When** it is shared, **Then** it is described as a community story and uses only the visitor's first name.

### User Story 3 — Preserve existing Community Map content (Priority: P1)

The creator's genuine note and the collection's existing structure remain unchanged while the starter entries are improved.

**Why this priority**: The content refresh must not damage the existing creator contribution or map behaviour.

**Independent Test**: Read back the live rows and run the story mapper and map interaction regressions.

**Acceptance Scenarios**:

1. **Given** record 5, **When** the story collection is updated, **Then** its name, location and story text remain exactly unchanged.
2. **Given** the 21-row collection, **When** the update is complete, **Then** IDs, locations, timestamps and approval values remain unchanged and there are still 21 rows.
3. **Given** province selection, pagination, reactions and story sharing, **When** the copy and display names change, **Then** their existing behaviour and story URLs still work.

## Edge Cases

- A future visitor may submit a name containing both first and last names; only the first name is exposed in public story cards.
- The creator note uses ID 5 and must not be treated as a starter entry.
- Story IDs remain the stable provenance boundary; visitor text or names must never determine whether an entry is a starter.
- Province/location strings that currently contain varied capitalization and abbreviations must continue to map to the same Canadian province.

## Requirements

### Functional Requirements

- **FR-001**: The 20 existing starter records MUST use ordinary invented Canadian full names without character-label suffixes.
- **FR-002**: Each starter story MUST be rewritten as a natural first-person account with varied rhythm and concrete everyday detail; no story may begin with a status label.
- **FR-003**: The map MUST explain once in its introduction that the initial entries are starter stories and that community contributions will be added as people share them.
- **FR-004**: Province cards and recent activity MUST show a starter's full display name without a per-entry fiction, vignette or visitor-submission badge.
- **FR-005**: Future visitor submissions MUST continue to display only their first name.
- **FR-006**: Share text MUST identify a starter story as starter content while preserving distinct creator-note and visitor share descriptions and the canonical story URL.
- **FR-007**: The creator's record (ID 5) MUST remain exactly unchanged.
- **FR-008**: The collection MUST retain 21 rows, all existing IDs, locations, timestamps, approval flags, schema, pagination, reactions and submission behaviour.

## Key Entities

- **Starter story**: One of the original 20 map entries with a stable record ID, full invented display name, province/location, narrative and original creation timestamp.
- **Creator note**: The existing record ID 5, attributed to David and preserved exactly.
- **Visitor submission**: A new record created through the existing public submission flow; its public display remains first-name-only.

## Success Criteria

- **SC-001**: All 20 starter entries appear with ordinary full names and natural first-person text.
- **SC-002**: No starter card or recent-activity item contains the old per-entry fiction or visitor-status labels.
- **SC-003**: The map introduction explains starter content once, without describing it as verified visitor testimony.
- **SC-004**: The creator note remains exact and the database still contains 21 approved rows.
- **SC-005**: Existing province, pagination, reaction and share behaviour remains covered by automated tests.
- **SC-006**: Future visitor records are still displayed first-name-only.

## Assumptions

- The 20 records with IDs 1–4 and 6–21 are the designated starter content; they are creative examples and not verified visitor submissions.
- The display names are invented examples and are not obtained by looking up real people.
- A single map-level starter explanation is sufficient; individual story cards should read naturally without repeated provenance labels.
- The map layout, artwork and existing visual hierarchy are to remain unchanged.
