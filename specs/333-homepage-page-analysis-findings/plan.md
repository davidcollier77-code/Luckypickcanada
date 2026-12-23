# Implementation Plan: Homepage Page Analysis findings

**Branch**: `freebuff/f11b295e6fc3fe1686373f61` | **Date**: 2026-12-22 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/333-homepage-page-analysis-findings/spec.md`

## Summary

Review the three Page Analysis findings against the rendered homepage and repository tooling, then make one small structural correction: change the three "Play & Explore" card headings in `app/homepage/HomePage.js` from H2 to H3 so they nest under the section's H2 "Play & Explore", matching the existing "Lucky Reveals" H3 card. Extend the four `.homepage-community-card h2` style selectors in `themes/default/homepage.css` so the H3 headings keep identical computed styles. Update the existing approved-name source guard and add a focused heading-structure regression test. Leave the text-to-HTML ratio, WCAG configuration, wording, layout, artwork and the dismissed unclosed `<li>` warning unchanged.

## Technical Context

- **Language/Version**: JavaScript/TypeScript, React 19 and Next.js 16 App Router; Node.js 26.x and pnpm 10.30.3.
- **Primary Dependencies**: None added or changed.
- **Testing**: Vitest source guards in `__tests__/first-screen-and-naming.test.js` and new `__tests__/homepage-heading-structure.test.js`; existing Playwright visual and accessibility suites run in CI.
- **Constraints**: No wording, navigation, buttons, artwork, animation, audio, interactive feature, WCAG rule, `app/globals.css`, protected file, dependency or configuration change. Production build strictly below 495 MiB.
- **Scale/Scope**: `app/homepage/HomePage.js`, `themes/default/homepage.css`, two `__tests__/` files, Spec Kit artifacts and Memory Bank records.

## Constitution Check

- **Single source of truth**: `AGENTS.md`, `PR_SUBMISSION.md`, `.github/pull_request_template.md`, the Spec Kit gate and the QA applicability classifiers were reviewed before implementation; no governance or protected file changes.
- **Verify before acting**: The live homepage HTML (`https://luckypickcanada.ca/`) was inspected before editing: 1 H1, 12 H2, 1 H3, 10.2% text-to-HTML ratio, zero `<li>` elements, zero duplicate IDs, all images with `alt`, all controls named, single `<main>`. Spec 002 was read for the dismissed unclosed `<li>` warning.
- **Required sequence**: specify → plan → tasks → implement, recorded under `specs/333-homepage-page-analysis-findings/`.
- **Protected systems**: No authentication, payment, database, deployment, secrets, protected file or graphics-rendering code change.
- **Resource constraints**: No assets, dependencies or configuration added.

## Design Decisions

1. **Nest the Play & Explore card headings**: Change only the opening and closing tags of the three card titles in `app/homepage/HomePage.js` from `h2` to `h3`. Wording, Tailwind classes, article IDs, kickers, paragraphs and links stay identical. The card titles become children of the "Play & Explore" section heading in the document outline, consistent with the "Lucky Reveals" article H3.
2. **Preserve computed styles**: `themes/default/homepage.css` styles card headings through `.homepage-community-card h2` rules for typography, size, mobile size and text shadow. Add `.homepage-community-card h3` alongside each existing selector so the three H3 titles match their previous computed styles while the Community Stories H2 card heading keeps its existing rule.
3. **Keep every legitimate heading**: All 12 reported H2 heading texts remain visible; nine stay H2 section headings and three become H3 card headings. The "Lucky Reveals" H3 stays. Count reduction is not a goal.
4. **Leave the ratio and WCAG findings alone**: The live homepage HTML contains the complete meaningful copy (1,667 words, ~9,804 characters of visible text across a 95,972-byte response; the difference is mostly the Next.js inline script/RSC payload). The homepage has no `<li>`, no duplicate IDs, no missing `alt`, no unnamed controls and the existing axe-core WCAG 2.2 A/AA suites remain unchanged. No filler or accessibility configuration change is made.
5. **Regression guards**: Extend `__tests__/first-screen-and-naming.test.js` for the H3 "LUCK GENERATOR" heading and add `__tests__/homepage-heading-structure.test.js` covering the H3 card headings, the 13 preserved section and card heading texts, one H1, `aria-labelledby` targets that resolve to their section headings and the preserved card-heading CSS selectors. No additional research was needed because the live HTML, source and existing style rules answered every question.

## Project Structure

### Documentation (this feature)

```text
specs/333-homepage-page-analysis-findings/
├── spec.md
├── plan.md
├── tasks.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
app/homepage/HomePage.js                     # three Play & Explore card headings H2 -> H3
themes/default/homepage.css                  # extend .homepage-community-card h2 selectors to h3
__tests__/first-screen-and-naming.test.js    # approved-name guard follows the H3 heading
__tests__/homepage-heading-structure.test.js # focused heading-structure regression test
memory-bank/activeContext.md                 # current task handoff snapshot
memory-bank/progress.md                      # durable milestone entry
```

**Structure Decision**: Edit only the existing homepage component and its existing stylesheet selectors, update one existing source guard and add one focused unit test file. No new application module, dependency or style sheet is introduced.

## Complexity Tracking

No constitution violations or additional architecture are introduced.
