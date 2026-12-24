# Feature Specification: Homepage SEO metadata and image-alt review

**Feature Branch**: `freebuff/2d2d794a09df8235df12b66a`

**Created**: 2026-12-24

**Status**: Draft

**Input**: Owner request to resolve the two homepage findings from Bing Webmaster Tools URL Inspection for `https://luckypickcanada.ca/` tested 2026-12-24 at 06:25 — "Meta Description too long or too short" (1 instance) and "Alt attribute for images is missing" (6 instances) — without changing accessibility semantics, visual design, performance or the entertainment-only identity.

## Investigation summary

- The live homepage (`https://luckypickcanada.ca/`, fetched 2026-12-24) publishes the same 358-character description in `meta[name="description"]`, `meta[property="og:description"]`, `meta[name="twitter:description"]` and the WebSite JSON-LD. All four surfaces come from the single `siteDescription` constant in `app/layout.js`.
- The live homepage contains 8 `<img>` elements. 6 have an explicit empty `alt=""` and 0 are missing an `alt` attribute. The two non-empty alternatives are the lead hero emblem and the Facebook group cover.
- The six `alt=""` images are: the Milky Way backdrop in `aria-hidden` markup; two repeated hero divider crops in `aria-hidden` markup; the repeated hero Explore crop beside the separate accessible Explore control; the documented decorative Community Stories star backdrop; and the 704 × 1524 Lucky Reveals image, inspected as the gold-ring maple-leaf and clover emblem rather than a reveal card, number, colour or day. That emblem is repeated brand artwork and adds no information beyond the adjacent Lucky Reveals heading and copy.
- Spec 333 (`specs/333-homepage-page-analysis-findings/`) verified no missing image alternatives or new WCAG failure on the homepage. The existing axe-core WCAG 2.2 A/AA and visual checks remain authoritative.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Concise description is published everywhere (Priority: P1)

A visitor, search engine or social preview sees one concise, accurate homepage description on the standard meta description, Open Graph, Twitter and WebSite structured-data surfaces.

**Why this priority**: Bing reports the current root description as too long or too short. The owner approved exact replacement wording of 158 characters and requires all surfaces to match.

**Independent Test**: Read the root metadata source and the built homepage HTML, and confirm the exact 158-character wording appears in all four surfaces with one shared source value.

**Acceptance Scenarios**:

1. **Given** the root homepage metadata, **When** the description is read, **Then** it is exactly "Explore daily luck readings, collectible cards, a playful Crystal Ball and Canadian community stories. Entertainment only; no lottery or gambling affiliation." and is 158 characters long.
2. **Given** the homepage head, **When** the standard, Open Graph, Twitter and WebSite JSON-LD descriptions are compared, **Then** all four contain that exact wording and no old description remains.
3. **Given** the completed change, **When** the root metadata is compared with the previous version, **Then** the title, canonical URL, keywords, social images, image dimensions, social image alt text and feature-page-specific metadata are unchanged.

---

### User Story 2 - Meaningful images are described and decorative images stay silent (Priority: P1)

A screen-reader visitor hears useful alternative text for homepage images that carry information, and does not hear decorative or repeated artwork.

**Why this priority**: Bing reports six images without an alternative. Each actual element must be checked before deciding whether the markup is wrong or the report is a scanner heuristic.

**Independent Test**: Inspect the homepage source and rendered HTML, and confirm every homepage image has an explicit `alt` attribute: meaningful images have useful alternatives, and the six decorative or redundant images retain `alt=""`.

**Acceptance Scenarios**:

1. **Given** the hero emblem and Facebook group cover, **When** their image elements are inspected, **Then** each has concise, accurate, non-keyword-stuffed alternative text.
2. **Given** the six reported images, **When** their containers and adjacent content are inspected, **Then** each remains explicitly decorative or redundant with `alt=""`, and no new alternative duplicates the hero or Lucky Reveals copy or exposes hidden artwork to assistive technology.
3. **Given** the completed change, **When** the rendered homepage is audited with the existing axe-core checks, **Then** no new accessibility failure is introduced and no accessibility rule or assertion is weakened.

---

### User Story 3 - Scope stays limited to homepage metadata and alt evidence (Priority: P2)

The owner gets a small, reviewable correction and honest reporting of which finding is fixed and which warning may remain a scanner false positive.

**Why this priority**: The site's artwork, layout, copy, entertainment-only boundary and feature behaviour must not change to satisfy a scanner counter.

**Independent Test**: Review the complete diff and built output. Confirm only the shared description, focused regression coverage, Spec Kit records and task pointers changed, and the production build remains below 495 MiB.

**Acceptance Scenarios**:

1. **Given** the completed diff, **When** the files are reviewed, **Then** no artwork, layout, hero crop, animation, audio, navigation, paid reveal, payment, analytics, sitemap, robots.txt or unrelated route is changed.
2. **Given** the homepage body copy, **When** it is compared with the previous version, **Then** it is unchanged and no keyword-stuffed text has been added.
3. **Given** the built site, **When** the production output is measured, **Then** combined `.next` and `public` size is strictly below 495 MiB.

### Edge Cases

- The approved description is exactly 158 characters including the semicolon; no punctuation or capitalisation change is permitted.
- Bing may keep reporting the six explicit empty alternatives as missing because its heuristic does not distinguish compliant decorative `alt=""` from an absent attribute. This is documented as a false positive, not fixed by inventing alt text.
- The Lucky Reveals image shows the brand emblem (gold ring, red maple leaf, green clover) on white, not a reveal card or its values. The adjacent heading, description, choice labels and prices already communicate the offering.
- The Explore hero crop contains painted "EXPLORE YOUR LUCK" lettering but is repeated artwork beside the separately accessible Explore button. Its empty alternative remains so the painting is not announced twice.
- Feature routes keep their own descriptions and social metadata; only the shared root homepage description changes.
- Existing tests for hero layout, heading structure, Milky Way delivery and social images must keep their intent and coverage.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: The shared root description MUST be exactly "Explore daily luck readings, collectible cards, a playful Crystal Ball and Canadian community stories. Entertainment only; no lottery or gambling affiliation." (158 characters).
- **FR-002**: The standard meta description, Open Graph description, Twitter description and WebSite JSON-LD description MUST all publish that exact wording from one shared source constant.
- **FR-003**: The homepage title, canonical URL, keywords, social image URLs, image dimensions and social image alt text MUST be unchanged, and feature-page-specific metadata MUST stay unchanged.
- **FR-004**: The six verified decorative or redundant homepage images MUST retain explicit `alt=""`; no keyword-stuffed alternative text and no duplicate hero copy may be added to assistive technology.
- **FR-005**: Meaningful homepage images MUST have concise, accurate alternative text; no homepage image may omit the `alt` attribute.
- **FR-006**: Homepage body copy, artwork, layout, hero crops, animation, audio, navigation, paid reveals, feature behaviour, analytics, payment logic, sitemap, `robots.txt` and unrelated routes MUST remain unchanged.
- **FR-007**: Focused regression coverage MUST verify the exact description, its length, its consistency across all four metadata surfaces, the preserved metadata values and the homepage image-alt semantics.
- **FR-008**: Existing accessibility and Playwright checks MUST remain unchanged and unweakened; the production build MUST remain strictly below 495 MiB.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: The built homepage HTML contains the exact 158-character description in `meta[name="description"]`, `meta[property="og:description"]`, `meta[name="twitter:description"]` and the WebSite JSON-LD.
- **SC-002**: The root metadata source has one `siteDescription` constant and exactly four description references; the old 358-character wording is gone.
- **SC-003**: The built homepage HTML has 8 image elements, 2 with useful non-empty alternatives and 6 with explicit `alt=""`, with 0 missing `alt` attributes.
- **SC-004**: Title, canonical URL, keywords, social images, image dimensions, feature metadata and homepage body copy are unchanged.
- **SC-005**: Focused tests, the applicable full unit suite, TypeScript, Prettier, `--pre-submit` repository verification, the production build and the 495 MiB size check pass, or any unavailable check is reported with its exact reason.

## Assumptions

- Bing's "Meta Description too long or too short" finding refers to the 358-character root description currently served on the live homepage.
- WCAG-correct empty `alt=""` on decorative or redundant images is not a missing alternative. The six reported elements stay empty, and any remaining Bing alt warning is a scanner heuristic limitation.
- The existing Playwright visual and accessibility suites remain the authoritative browser verification; no browser, layout or visual baseline change is required by this task.
- The approved description wording is fixed by the owner; no alternative spelling, truncation or keyword variation is introduced.
