# Tasks: Homepage Page Analysis findings

**Input**: [spec.md](spec.md) and [plan.md](plan.md)

**Prerequisites**: plan.md and spec.md

**Organization**: Tasks follow the three reviewed findings and keep edits limited to the heading correction and its regression coverage.

## Phase 1: Setup and inspection

- [x] T001 Read `AGENTS.md`, `PR_SUBMISSION.md`, the Memory Bank files, `.docs/manifest.json`, `.freebuff/seo.md`, `.freebuff/polishing.md`, `tests/visual/mobile-accessibility.spec.ts`, `specs/002-investigate-unclosed-warning/` and the homepage source (`app/page.js`, `app/layout.js`, `app/homepage/*`, `themes/default/homepage.css`).
- [x] T002 Inspect the live production homepage HTML (`https://luckypickcanada.ca/`) and record heading counts, visible-text size, list markup, IDs, image `alt` attributes and control names.
- [x] T003 Create the Spec Kit artifacts in `specs/333-homepage-page-analysis-findings/spec.md`, `plan.md`, `tasks.md` and `checklists/requirements.md`.

## Phase 2: User Story 1 - Play & Explore card heading nesting (Priority: P1)

- [x] T004 [US1] Change the three "Play & Explore" card headings in `app/homepage/HomePage.js` ("LUCK GENERATOR", "Today's Lucky Card", "Crystal Ball") from `h2` to `h3`, leaving wording, classes, IDs and surrounding markup unchanged.
- [x] T005 [US1] Extend the `.homepage-community-card h2` selectors in `themes/default/homepage.css` to also match `.homepage-community-card h3` (base typography, desktop size, mobile size and homepage text shadow) so computed styles stay identical.
- [x] T006 [US1] Update `__tests__/first-screen-and-naming.test.js` so the approved-name guard expects `>LUCK GENERATOR</h3>`.

## Phase 3: User Story 2 - Text-to-HTML ratio and content preservation (Priority: P1)

- [x] T007 [US2] Confirm from the live homepage HTML and source that all meaningful homepage copy and FAQ answers remain server-rendered with no added filler, keywords or hidden text; record the measured ratio without changing content.
- [x] T008 [US2] Add `__tests__/homepage-heading-structure.test.js` covering the single H1, the H3 card headings, all 13 preserved section and card heading texts, `aria-labelledby` targets that resolve to their section headings and the preserved card-heading CSS selectors.

## Phase 4: User Story 3 - WCAG warnings verification (Priority: P2)

- [x] T009 [US3] Verify the homepage HTML against common warning conditions (list markup, duplicate IDs, image `alt`, control names, heading levels) and confirm the previously dismissed unclosed `<li>` warning stays untouched with no list markup or WCAG configuration change.

## Phase 5: Verification and handoff

- [x] T010 Format the new test file with Prettier, run the focused Vitest files, `git diff --check` and the spec-artifact gate (`SPEC_KIT_BASE_REF=FETCH_HEAD bash scripts/verify-speckit-task.sh`); re-check formatting notes for the pre-existing edited files.
- [x] T011 Run the TypeScript check (`tsc --noEmit`), the production build and combined `.next` + `public` size measurement, the homepage axe-core WCAG 2.2 A/AA Playwright test and rendered heading-style comparison at 1440×900 and 390×844; record measured results and the unavailable-screenshot limitation.
- [x] T012 Update `memory-bank/activeContext.md` and `memory-bank/progress.md`, commit, push and open one regular, non-draft, unmerged PR with the complete `PR_SUBMISSION.md` declaration.

## Dependencies and execution order

- T004 blocks T006 and the non-CSS parts of T008.
- T005 supports visual preservation for T004 and the CSS guard in T008.
- T007 and T009 are verification tasks using the unchanged markup and tooling.
- T010 and T011 follow all edits; T012 follows verification.

## Parallel opportunities

- T004 and T005 touch different files and can be implemented together.
- T006 and T008 are independent test files.
