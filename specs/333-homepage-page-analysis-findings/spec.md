# Feature Specification: Homepage Page Analysis findings

**Feature Branch**: `freebuff/f11b295e6fc3fe1686373f61`

**Created**: 2026-12-22

**Status**: Implemented

**Input**: Owner request to review only three minor Page Analysis findings on the Lucky Pick Canada homepage (heading structure with 12 H2 headings, a 10% text-to-HTML ratio and WCAG compliance summary of three warnings and zero issues), make only small evidence-backed corrections, preserve the site's identity, tone, content and visual presentation, and leave harmless scanner heuristics and false positives unchanged.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Play & Explore cards are nested under their section heading (Priority: P1)

A visitor navigating the homepage by headings hears the section heading "Play & Explore" and then the three feature cards (LUCK GENERATOR, Today's Lucky Card, Crystal Ball). The card titles are sub-headings of that section, like the "Lucky Reveals" card is under its section heading.

**Why this priority**: The three card titles were H2 headings although they sit inside the section whose own heading is the H2 "Play & Explore". That made them siblings of the section heading in the heading outline and inconsistent with the "Lucky Reveals" card, which already uses H3.

**Independent Test**: Render the homepage, list every H1–H6 in document order, and confirm one H1, the nine section H2 headings, and the four card H3 headings. Confirm the three card headings have the same computed font, size, colour, margin, line height and text shadow as before at desktop and mobile widths.

**Acceptance Scenarios**:

1. **Given** the rendered homepage, **When** the headings are listed in document order, **Then** "Play & Explore" is an H2 and "LUCK GENERATOR", "Today's Lucky Card" and "Crystal Ball" are H3 headings inside their articles.
2. **Given** the "Lucky Reveals" section, **When** its card heading is checked, **Then** "Lucky Reveals" remains an H3 under the H2 "Lucky Reveals — Your Little Touch of Luck".
3. **Given** the completed change, **When** the card headings are compared with the previous styles at desktop and mobile widths, **Then** their font family, size, weight, colour, margins, line height and text shadow are unchanged.

---

### User Story 2 - Meaningful homepage content stays server-rendered without ratio manipulation (Priority: P1)

A search engine or visitor reading the homepage HTML finds the same complete, visible copy: hero introduction, three Play & Explore cards, Lucky Community Stories, Lucky Reveals, Tip Jar, Facebook community banner, FAQ questions and answers, Suggestion Box, About the Creator teaser, About Lucky Pick Canada and footer. Nothing is added, hidden or stuffed to change the 10% text-to-HTML ratio.

**Why this priority**: The scanner's ratio reflects a large framework payload and rich markup, not missing content. Adding filler would damage the site's voice and identity.

**Independent Test**: Fetch the rendered homepage HTML and confirm the meaningful copy appears in the response (including FAQ answers) and that the change set adds no paragraphs, hidden text or keywords.

**Acceptance Scenarios**:

1. **Given** the homepage HTML response, **When** the response is searched for the hero copy, card copy, Community Stories, Lucky Reveals, Tip Jar, FAQ answers, Suggestion Box, creator teaser and About Lucky Pick Canada, **Then** each is present in the server-rendered markup.
2. **Given** the completed change, **When** the diff is reviewed, **Then** no paragraph, keyword, hidden element or filler text has been added to influence the ratio.

---

### User Story 3 - Scanner WCAG warnings are verified, not invented (Priority: P2)

The owner sees a WCAG compliance summary with three warnings and zero issues. Each warning is checked against real homepage markup and the repository's existing WCAG 2.2 A/AA axe-core checks. Harmless heuristics and the already-dismissed "possible unclosed `<li>`" warning stay unchanged.

**Why this priority**: The homepage served HTML contains no `<li>` elements, no duplicate IDs, no missing image `alt` text, no unnamed controls and one H1. The three warnings do not identify a new, real WCAG failure that warrants code changes.

**Independent Test**: Inspect the live homepage HTML for the common warning conditions and confirm the repository's axe-core WCAG 2.2 A/AA configuration and heading checks remain unchanged.

**Acceptance Scenarios**:

1. **Given** the live homepage HTML, **When** list markup, duplicate IDs, image `alt` attributes, control names and heading levels are checked, **Then** no unclosed list item, duplicate ID, missing `alt`, unnamed control or skipped heading level is present.
2. **Given** the previously investigated unclosed `<li>` warning, **When** the change is reviewed, **Then** list markup and unrelated homepage markup are untouched.
3. **Given** the existing accessibility tests, **When** the change is reviewed, **Then** the axe-core WCAG 2.2 A/AA tag set, Turnstile-only exclusion and assertions are unchanged.

---

### Edge Cases

- A scanner may count the three moved card headings as fewer H2 headings; all 14 homepage headings (1 H1, 9 H2, 4 H3) must remain — the 13 section and card headings plus the hero H1 — and count reduction is not a goal.
- Card heading styles depend on `.homepage-community-card h2` selectors in `themes/default/homepage.css`; changing the tag without extending those selectors would alter colour, font, size, margins or text shadow.
- The homepage FAQ answers are collapsed with `hidden` until a question is opened; they stay in the rendered HTML and in the FAQPage structured data, so no change is needed.
- The two supplied Page Analysis screenshots were not available in the agent's working context; the findings were taken from the owner's written summary and verified against the live production homepage and repository tooling.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: The three "Play & Explore" card titles ("LUCK GENERATOR", "Today's Lucky Card", "Crystal Ball") MUST be H3 headings inside their respective articles, under the H2 section heading "Play & Explore".
- **FR-002**: All 12 existing heading texts reported as H2 MUST remain visible with unchanged wording and order (three move from H2 to H3); the existing H3 "Lucky Reveals" MUST remain.
- **FR-003**: The rendered styling of the three card headings MUST be preserved at all viewport widths by extending the existing `.homepage-community-card h2` style selectors to the H3 card headings.
- **FR-004**: The homepage MUST keep exactly one H1 ("Lucky Pick Canada"), no skipped heading levels, and all existing section `aria-labelledby` references MUST resolve to their heading IDs.
- **FR-005**: No filler, keyword stuffing, hidden text or extra paragraphs may be added; the meaningful homepage content MUST stay server-rendered.
- **FR-006**: List markup, the previously dismissed "possible unclosed `<li>`" warning, navigation, buttons, artwork, animations, audio, interactive features and all other wording MUST stay unchanged.
- **FR-007**: No WCAG rule, axe-core configuration or accessibility test assertion may be weakened, removed or broadened.
- **FR-008**: Focused regression tests MUST cover the H3 card headings, preserved heading wording, single H1, valid section label references and preserved card-heading styles.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: The rendered homepage heading outline contains one H1, nine H2 section headings and four H3 card headings; the three Play & Explore cards are H3.
- **SC-002**: All 12 previously reported H2 heading texts remain visible with identical wording, plus the existing H3 "Lucky Reveals" (13 section and card headings, unchanged from before; 14 homepage headings overall with the hero H1).
- **SC-003**: The three card headings keep identical computed styles (font family, size, weight, colour, margins, line height and text shadow) at desktop and mobile widths, so committed visual baselines need no update.
- **SC-004**: The rendered homepage HTML still contains every meaningful homepage section's copy, with no added filler or hidden text.
- **SC-005**: Focused unit tests, Prettier checks, TypeScript and the production build pass, with production output strictly below 495 MiB.

## Assumptions

- The Page Analysis tool's low text-to-HTML ratio and heading-count observation are heuristic signals, not defects by themselves; only the H2/H3 nesting inconsistency is a real structural issue.
- The three WCAG warnings do not include a verified new failure on the homepage; the unclosed `<li>` warning is already documented as a false positive in `specs/002-investigate-unclosed-warning/`.
- Existing Playwright visual and accessibility suites remain the authoritative browser verification and are not weakened or expanded by this task.
- The current branch source matches the live production homepage headings and copy checked on 2026-12-22.
