# Feature Specification: Lucky Meter permanent public naming

**Feature Branch**: `freebuff/5fffe8671045d5a26a95f6a3`

**Created**: 2026-12-31

**Status**: Draft

**Input**: Owner decision that "Lucky Meter" is the single, permanent and exclusive public-facing name for the experience at `/lucky-meter` throughout the Lucky Pick Canada website. No alternative product names may remain in active visitor-facing content.

## Investigation summary

The active `/lucky-meter` experience used two competing public names: "Luck Generator" in page metadata, navigation, the homepage feature card, FAQ, About pages and the closing note, and "Daily Resonance Ritual" in the route layout title, the widget layout title, the homepage kicker and the reading's screen-reader heading/kicker. `components/LuckyGenerator.tsx` still contains old visible wording but is not imported by any route; it is an unreferenced legacy component and is not part of the active visitor-facing experience. Internal identifiers containing "Generator" (`lucky-number-generator`, `components/LuckyGenerator.tsx`, `PMREMGenerator`), the separate Daily Lucky Card generator and technical generation functions are unrelated and stay unchanged.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - A visitor sees one official name everywhere (Priority: P1)

A visitor meets the `/lucky-meter` experience through the homepage, navigation, metadata, FAQ, About pages or the reading itself and always sees the name "Lucky Meter" (or "LUCKY METER" where the existing design uses uppercase presentation).

**Why this priority**: The owner has fixed the naming permanently; competing names are inconsistent and must not remain.

**Independent Test**: Inspect every active visitor-facing source and the rendered homepage and `/lucky-meter` page for the official name and for the absence of previous public product names.

**Acceptance Scenarios**:

1. **Given** the `/lucky-meter` page, **When** the metadata is inspected, **Then** the page title, Open Graph title and Twitter title are "Lucky Meter | Lucky Pick Canada" and all three descriptions refer to the Lucky Meter.
2. **Given** the homepage, **When** a visitor reads the navigation, welcome copy and feature card, **Then** each uses "Lucky Meter" (or "LUCKY METER"), the card kicker says "YOUR DAILY READING" and the CTA says "Check the Lucky Meter".
3. **Given** the footer, FAQ, About section, About page and closing note, **When** they mention the experience, **Then** they call it "Lucky Meter".
4. **Given** the reading itself, **When** it is inspected for its heading and kicker, **Then** both use "Lucky Meter" rather than "Daily Resonance Ritual".
5. **Given** the separate Daily Lucky Card, **When** its FAQ question is read, **Then** it still describes the Daily Lucky Card generator and is not renamed.

### User Story 2 - Preservation and regression coverage (Priority: P2)

All existing routes, links, functionality, daily readings, calculation logic, artwork, layout, styling, animation, audio, component contracts, storage keys, API contracts, analytics identifiers, technical data structures and historical Spec Kit records stay unchanged, and focused regressions guard the naming decision.

**Why this priority**: This is a naming and content consistency task, not a redesign or feature rewrite.

**Independent Test**: Review the complete diff, run focused unit tests, the affected Playwright checks and required pre-submit verification.

**Acceptance Scenarios**:

1. **Given** the change set, **When** the diff is reviewed, **Then** only naming/content, test expectations, the directly affected homepage visual baseline, Spec 343 records and durable documentation change.
2. **Given** the regression tests, **When** any previous public product name returns to an active visitor-facing source, **Then** at least one focused test fails.
3. **Given** the production build, **When** it is measured, **Then** combined output is strictly below 495 MiB.

### Edge Cases

- Descriptive wording such as "daily reading", "daily resonance", "Lucky Number" and "Lucky Colour" remains allowed because it describes the reading and its contents, not the product name.
- Technical identifiers and internal labels that contain "generator" or "Generator" are not renamed.
- `components/LuckyGenerator.tsx` stays unchanged because no route imports it; it is not public-facing content.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: "Lucky Meter" MUST be the single public-facing name for the `/lucky-meter` experience in all active visitor-facing content; "LUCKY METER" is allowed where the existing uppercase presentation requires it.
- **FR-002**: The `/lucky-meter` page title, Open Graph title and Twitter title MUST be "Lucky Meter | Lucky Pick Canada", and its metadata descriptions MUST use "Lucky Meter".
- **FR-003**: The route layout and widget layout titles MUST use "Lucky Meter | Lucky Pick Canada".
- **FR-004**: Navigation, footer, hero welcome copy, homepage feature heading, kicker, description, CTA and accessibility status text MUST use the new naming; the kicker MUST be the neutral "YOUR DAILY READING" and the CTA MUST be "Check the Lucky Meter".
- **FR-005**: The SEO keyword "luck generator" MUST become "lucky meter".
- **FR-006**: FAQ questions and answers, AboutSection, About page and the Lucky Meter closing note MUST use "Lucky Meter".
- **FR-007**: The reading's screen-reader headings and accessible kicker MUST use "Lucky Meter".
- **FR-008**: The `/lucky-meter` route, canonical URL, navigation destinations, link behavior, functionality, readings, calculation logic, artwork, layouts, styling, animations, audio, component contracts, storage keys, API contracts, analytics identifiers, technical data structures and historical Spec Kit records MUST be preserved.
- **FR-009**: Focused regression tests MUST enforce the naming decision across metadata, navigation, homepage, FAQ, About surfaces and the reading, and update all affected existing unit and Playwright expectations.
- **FR-010**: Durable project documentation, including the Memory Bank project brief, MUST record the permanent naming decision.

### Key Entities

- **Official public name**: "Lucky Meter", with uppercase presentation "LUCKY METER".
- **Official homepage CTA**: "Check the Lucky Meter".
- **Official feature page title**: "Lucky Meter | Lucky Pick Canada".

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: Zero active visitor-facing sources or rendered homepage/`/lucky-meter` content contain "Luck Generator", "luck generator", "Check Luck Generator" or "Daily Resonance Ritual".
- **SC-002**: The rendered `/lucky-meter` page title, Open Graph title and Twitter title equal "Lucky Meter | Lucky Pick Canada".
- **SC-003**: The focused naming regression suite and all updated unit and Playwright assertions pass.
- **SC-004**: The production build combined output remains strictly below 495 MiB.

## Assumptions

- `components/LuckyGenerator.tsx` is unreferenced by any route and is not active visitor-facing content.
- Descriptive terms "daily reading", "daily resonance", "Lucky Number" and "Lucky Colour" are not alternative product names.
- The homepage viewport screenshot baselines are legitimately updated for the intentional visible wording changes.
