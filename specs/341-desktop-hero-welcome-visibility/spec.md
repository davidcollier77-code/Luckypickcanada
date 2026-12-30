# Feature Specification: Desktop homepage welcome visibility

**Feature Branch**: `freebuff/4cbc62ea09670e661a09cce9`

**Created**: 2026-12-29

**Status**: Draft

**Input**: Owner request to make the existing Lucky Pick Canada homepage welcome text visible immediately on desktop without scrolling, using the smallest appropriate desktop-only layout adjustment in `app/homepage/Hero.js`, `themes/default/hero.css` and the existing `.hero-welcome` section, while leaving mobile unchanged and preserving artwork, wording, navigation, Explore behaviour and every other homepage section.

## Investigation summary

- The homepage hero stacks the navigation pill, the emblem/tagline/wordmark artwork window, a maple-leaf divider, the `.hero-welcome` panel, a second divider and the painted Explore window inside `.hero-artwork-column` (Spec 117 reference layout).
- At desktop widths the artwork column is `min(100%, 46rem)` wide. At 1366 × 768 and 1440 × 900 the measured emblem window is 696 px wide and 740.9 px tall, so the welcome panel starts at y = 891.9 px, below the initial viewport at both target sizes.
- The welcome panel itself is 640.3 × 232.1 px at those widths: title 15.2 px, tagline 24.8 px, explanatory paragraph 16 px. The text is readable; the tall artwork window above it pushes it out of the first screen.
- On the existing mobile viewports (390 × 844 and 412 × 915) the hero already fits in the first screen: the welcome panel starts around y = 493 px and ends around y = 665 px. Mobile must not change.
- The homepage hero is rendered by `app/homepage/Hero.js` with styles in `themes/default/hero.css`; existing artwork files, `<picture>` sources, preload, measured row windows, gold shimmer layers, navigation and Explore control are unchanged by this task.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Desktop visitors read the complete welcome immediately (Priority: P1)

A visitor landing on the homepage on a desktop screen sees the complete welcome heading, tagline and explanatory paragraph without scrolling.

**Why this priority**: The welcome introduction explains what Lucky Pick Canada is. On desktop the tall hero artwork currently pushes it completely below the fold.

**Independent Test**: Load `/` in the desktop Playwright project at 1366 × 768 and 1440 × 900 with scroll at the top, and confirm the `.hero-welcome` panel and its title, tagline and paragraph are fully inside the viewport, unclipped and unoverlapped.

**Acceptance Scenarios**:

1. **Given** the homepage at 1366 × 768 with no scroll, **When** the page has loaded, **Then** the complete `.hero-welcome` panel (heading, tagline and explanatory paragraph) is inside the viewport and fully visible.
2. **Given** the homepage at 1440 × 900 with no scroll, **When** the page has loaded, **Then** the complete `.hero-welcome` panel is inside the viewport and fully visible.
3. **Given** either desktop viewport, **When** the welcome text is measured, **Then** no text element is clipped, hidden, scaled down or overlapped by another text element or by the artwork.

---

### User Story 2 - The artwork and existing desktop identity are preserved (Priority: P1)

The existing hero artwork, proportions, gold effects, wording and controls remain intact while the welcome introduction becomes visible.

**Why this priority**: The hero carries the site's visual identity and navigation; the fix must not redesign the homepage, hide artwork, crop it, or shrink the writing to make it fit.

**Independent Test**: Compare the rendered hero at 1440 × 900 and mobile widths with the previous layout, inspect the artwork windows and gold shimmer frames, and run the existing hero layout, shimmer, Explore control and accessibility tests.

**Acceptance Scenarios**:

1. **Given** the completed desktop layout, **When** the hero artwork windows are measured, **Then** every window keeps its painting proportions and row offsets, and the same AVIF/WebP sources and preload are used.
2. **Given** the completed desktop layout at 1440 × 900, **When** the emblem window is measured, **Then** it keeps its existing 696 px width and 1024:1090 proportions; at 1366 × 768 it stays close to that size and fully visible.
3. **Given** the completed desktop layout, **When** typography is measured, **Then** the title, tagline and paragraph keep their existing font sizes, colours, line height and dark gold-edged panel styling, and the writing is not hidden, clipped, overlapped or squeezed narrower than its readable desktop width.
4. **Given** the completed desktop layout, **When** the welcome panel is positioned, **Then** it does not overlap the emblem artwork or either divider, and both maple-leaf dividers and the painted Explore window remain present and proportional.
5. **Given** the completed change, **When** the navigation, wording and Explore control are inspected, **Then** all four primary navigation links, the exact welcome wording, the Explore accessible name, confetti/audio/eased-scroll behaviour and reduced-motion behaviour are unchanged.

---

### User Story 3 - Mobile and tablet presentation stays completely unchanged (Priority: P1)

A visitor on a phone or narrow screen sees exactly the layout, spacing and behaviour they saw before this change.

**Why this priority**: The owner explicitly requires mobile to remain unchanged and desktop-only adjustment. Mobile already shows the welcome text immediately.

**Independent Test**: Run the mobile Playwright projects (390 × 844 and 412 × 915) and the width matrix, compare mobile layout measurements before and after, and confirm the committed mobile screenshot baselines match without modification.

**Acceptance Scenarios**:

1. **Given** the homepage at 390 × 844 and 412 × 915, **When** the page renders after the change, **Then** the mobile hero layout, panel position, typography and Explore window are identical to the pre-change measurements and screenshot baselines.
2. **Given** widths below the desktop adjustment, **When** the homepage renders at 320, 360, 390, 412, 768 and 820 px, **Then** no new layout rule applies, no horizontal overflow appears, and existing mobile breakpoints and styles are unchanged.
3. **Given** the desktop-only adjustment, **When** its styles are inspected, **Then** all new rules are contained in one desktop `min-width` media query and no existing mobile `max-width` rule is modified.

---

### User Story 4 - Focused regression coverage and governance are complete (Priority: P2)

The change carries focused automated coverage and repository evidence without affecting unrelated behaviour or the production build limit.

**Why this priority**: The repository requires Spec Kit records, focused regression coverage, pre-submit checks, a production build under 495 MiB and a single regular pull request for owner review.

**Independent Test**: Run the focused unit guards, the focused desktop/mobile Playwright tests, Prettier checks on changed supported files, TypeScript, `./freebuff-verify.sh --pre-submit`, the production build and its size measurement; review the complete diff against QA requirements.

**Acceptance Scenarios**:

1. **Given** the completed change, **When** focused unit tests run, **Then** a source guard confirms the desktop-only layout rules and unchanged base/mobile rules.
2. **Given** the completed change, **When** the desktop Playwright project runs, **Then** a focused test at 1366 × 768 and 1440 × 900 confirms the complete welcome writing is visible without scrolling, readable and unoverlapped.
3. **Given** the completed change, **When** the production build is measured, **Then** combined production output is strictly below 495 MiB.
4. **Given** the completed change, **When** the diff is reviewed, **Then** only the desktop hero layout, its focused tests, the desktop homepage visual baseline, Spec Kit records, the feature pointer and Memory Bank entries changed.

### Edge Cases

- At 1366 × 768 the desktop artwork plus welcome panel must fit vertically; the arrangement keeps the emblem fully inside the viewport and the welcome panel in the upper half.
- At 1440 × 900 the emblem keeps its original width; the welcome panel sits beside it, framed by the existing dividers, with the Explore window below.
- At widths between the desktop threshold (1024 px) and 1366 px the same arrangement must not cause horizontal overflow, clipped text or a too-small Explore target; the artwork column may take the available height-derived width while the welcome column keeps its readable width.
- At widths below 1024 px the existing stacked poster layout remains byte-for-byte unchanged in effect, including the 320–820 px phone/tablet widths.
- The welcome paragraph contains an em dash and wraps across lines; complete-text checks normalize whitespace and verify the full rendered text.
- If any target viewport could not fit the complete welcome text without compromising readability or artwork, the limitation must be reported rather than hiding or clipping content. Both target viewports fit in the planned arrangement.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: At 1366 × 768 and 1440 × 900, with the page at scroll position 0, the complete `.hero-welcome` panel MUST be fully inside the initial viewport: panel top >= 0 px and panel bottom <= viewport height.
- **FR-002**: The welcome heading ("Lucky Pick Canada"), tagline ("A fun, free place to explore what luck means to you.") and full explanatory paragraph MUST all be visible in the initial desktop viewport, with each element inside the panel and viewport, unclipped (`scrollWidth`/`scrollHeight` no greater than client size plus 1 px), not hidden and not overlapped by another text block or the artwork.
- **FR-003**: Desktop typography, spacing and contrast MUST remain readable and unshrunk: title font size at least 15 px, tagline at least 24 px, paragraph at least 16 px at both target viewports; the panel keeps at least 640 px width and the paragraph keeps at least 560 px width; existing gold-edged dark panel styling is retained.
- **FR-004**: The existing hero artwork MUST be preserved: same image sources and AVIF/WebP `<picture>` markup, same preload, same measured row windows and aspect ratios, same row offsets, same gold shimmer layers and animations, and no redraw, clip, distortion or replacement.
- **FR-005**: The complete desktop layout adjustment MUST be contained in a single desktop-only `min-width` media query; mobile and tablet layouts, existing `max-width` breakpoints, styles and behaviour below 1024 px MUST remain unchanged, and the 390 × 844 and 412 × 915 mobile screenshot baselines MUST remain unchanged.
- **FR-006**: Existing DOM order and wording in `app/homepage/Hero.js`, all four primary navigation links and their destinations, and the Explore control's accessible name, confetti, audio, eased scroll and reduced-motion behaviour MUST remain unchanged.
- **FR-007**: Play & Explore, Lucky Community Stories, Community Map, Lucky Reveals, Tip Jar, the Facebook community section, FAQ, Suggestion Box, About section and footer MUST remain untouched, and no new dependency or unrelated improvement may be introduced.
- **FR-008**: Focused regression coverage MUST include a unit source guard for the desktop-only layout rules and a Playwright desktop test at 1366 × 768 and 1440 × 900 that verifies complete welcome visibility, readability, unclipped text, no overlap and no horizontal overflow. Existing tests MUST NOT be weakened.
- **FR-009**: Only the desktop homepage visual baseline (`tests/visual/__screenshots__/desktop/homepage-viewport.png`) may be refreshed to reflect the intentional desktop hero layout; it MUST be declared as a visual baseline update for owner approval.
- **FR-010**: The production build MUST remain strictly below 495 MiB. Spec Kit artifacts (spec, plan, tasks, checklist), the feature pointer and Memory Bank updates MUST follow repository governance.

### Key Entities

Not applicable. This task changes presentation layout only and introduces no data model or new external contract.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: At 1366 × 768 and 1440 × 900, scroll position is 0 and the welcome panel bottom lies within the viewport height; title, tagline and paragraph each lie fully inside both the panel and the viewport.
- **SC-002**: At both desktop viewports, the welcome text is neither clipped nor overlapped, and font sizes are at least 15 px (title), 24 px (tagline) and 16 px (paragraph), with panel width at least 640 px and paragraph width at least 560 px.
- **SC-003**: The desktop emblem window keeps its 1024:1090 proportions and the existing artwork window geometry test passes; the emblem measures 696 px wide at 1440 × 900 and at least 640 px wide at 1366 × 768 with the complete hero visible.
- **SC-004**: Mobile layout measurements at 390 × 844 and 412 × 915 are identical before and after the change, mobile baselines match without modification, and widths 320–820 px have no horizontal overflow or clipped text.
- **SC-005**: Focused unit and Playwright tests pass, the applicable local pre-submit verification passes, and production output is rigorously below 495 MiB.
- **SC-006**: The final diff contains only the authorized desktop hero CSS, focused tests, the single desktop visual baseline, Spec Kit artifacts, feature pointer and Memory Bank records; `app/homepage/Hero.js` and all other homepage section files are unchanged.

## Assumptions

- "Desktop" for this layout adjustment starts at 1024 px viewport width; phone and tablet widths below 1024 px keep the existing stacked poster layout.
- The desktop adjustment arranges the existing emblem artwork beside the existing welcome panel (with the two dividers and Explore window stacked in the right column in their existing order) rather than shrinking the artwork or the writing; this keeps the artwork at its original scale at 1440 px and leaves all wording and controls unchanged.
- The existing desktop visual baseline change is expected and requires the repository owner's `/approve-visual-baselines` comment on the pull request; mobile baselines are untouched.
- Browser verification uses the repository's existing Playwright projects (`desktop` 1440 × 900, `mobile-390`, `mobile-412`) plus explicit 1366 × 768 measurement in the desktop project.
- No new dependency, asset, framework, renderer or configuration is needed.
