---
description: "Implementation task list for Community Stories consistent time filter, compact activity and concise form"
---

# Tasks: Community Stories consistent time filter, compact activity and concise form

**Input**: Design documents from `/specs/321-community-stories-browsing/`

**Prerequisites**: `spec.md`, `plan.md`, `checklists/requirements.md`

**Tests**: Requested in the feature specification. Extend the existing Vitest and Community Map Playwright tests with the implementation and make them pass before claiming completion. Preserve existing unrelated tests and visual baselines.

**Organization**: Tasks follow the specified order and map to the user stories. US1 covers consistent All-Time/Last 24 Hours filtering and cache safety, US2 covers compact Recent Canadian Activity, US3 covers the concise form and First name label, and US4 covers preservation and verification.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel with other tasks on different files after its prerequisites.
- **[Story]**: `[US1]`, `[US2]`, `[US3]`, `[US4]`.
- All paths are from the repository root.

---

## Phase 1: Setup (Spec Kit and inspection)

**Purpose**: Confirm scope, historical boundaries and current state before editing.

- [x] T001 [US4] Inspect the live filter/API/summary/cache/refresh/activity/form code, existing tests, Community Map Playwright specs, active branches and PRs, Spec Kit state, workflows and QA requirements; create `specs/321-community-stories-browsing/{spec.md,plan.md,tasks.md,checklists/requirements.md}` and point `.specify/feature.json` to Spec 321 without changing prior specs.

---

## Phase 2: User Story 1 - Trust the timeframe filter everywhere (Priority: P1)

**Goal**: All-Time and Last 24 Hours agree across map markers, province counts, province feed and Recent Canadian Activity; older stories never appear in Last 24 Hours after refreshes, cached responses or empty results.

**Independent Test**: Unit tests prove windowed SQL/cache/cutoff behavior; Playwright tests switch timeframes and inspect markers, counts, cards, activity and empty states, including delayed all-time and stale cached 24-hour responses.

### Implementation and tests for User Story 1

- [x] T002 [US1] Update `loadStorySummary` and `getLuckyStoryMap` in `app/lucky-stories.js` to resolve `waitUntil` from the OpenNext `{ env, ctx, cf }` context or a top-level helper, cache only the all-time summary (never a rolling `hours` window), and defensively filter windowed `recentStories` and feed `stories` against the 24-hour cutoff while keeping all existing SQL window predicates and all-time total semantics unchanged.
- [x] T003 [US1] Extend `__tests__/lucky-stories-pagination.test.js` (and add API coverage in `__tests__/lucky-stories-refresh.test.js` where appropriate) to verify the 24-hour window is applied to counts, recent activity and feed SQL, cached/legacy windowed KV entries are not served for 24-hour requests, older stories are removed from windowed results, and All-Time preserves total/collection behavior.
- [x] T004 [US1] Update `app/lucky-map-of-canada/lucky-map-of-canada.js` to reset window-scoped summary state immediately on `changeTimeframe`, scope incoming `recentStories` by the active window, filter rendered activity and feed stories against the 24-hour guard, and make the province panel and Recent Canadian Activity empty messages timeframe-aware while keeping the existing all-time message and all-time total statistic.
- [x] T005 [US1] Extend `tests/visual/map-marker-interaction.spec.ts` to verify All-Time and Last 24 Hours consistency across markers, counts, province feed and nationwide activity, empty 24-hour results leaving no stale older stories visible (including a stale cached summary response and a delayed all-time response), preserved all-time statistic and three-per-region/39-entry activity limits.
- [x] T006 [US1] Extend `tests/visual/lucky-stories-pagination.spec.ts` and `__tests__/lucky-map-refresh.test.jsx` to verify the 24-hour window is kept on paged feed requests and summary refreshes without changing the three-story page size or offset sequence.

---

## Phase 3: User Story 2 - Compact Recent Canadian Activity (Priority: P2)

**Goal**: Keep the nationwide section, all province/territory groupings and all current entries, with compact accessible entries that open the complete story through the existing interaction.

**Independent Test**: Playwright inspects activity entry content, grouping, three-per-region limit, compact layout, touch target/focus and selects an entry to verify the full story opens in the province feed.

### Implementation and tests for User Story 2

- [x] T007 [US2] Update the Recent Canadian Activity markup in `app/lucky-map-of-canada/lucky-map-of-canada.js` to keep the heading, province sections and three-per-region slice, render compact native buttons using the existing `.map-activity-card` class and `openStory`, with first name, short preview helper, relative date, "Read full story" cue and at least a 44 px touch target using inline compact styles only.
- [x] T008 [US2] Extend `tests/visual/map-marker-interaction.spec.ts` so activity entries are checked for compact content/structure, accessible button semantics, touch target, province grouping, maximum three per region (and 39 nationwide via fixture/unit coverage), and selecting an entry opens the correct complete story with its existing share and celebration controls.

---

## Phase 4: User Story 3 - Concise inclusive form and First name label (Priority: P2)

**Goal**: Shorten only the form introduction while retaining the inclusive message, and show "First name" as the visible label with the original input contract unchanged.

**Independent Test**: Source guard and Playwright open the form without Turnstile or submission; verify the shorter inclusive copy, First name label, `name="name"`, required/maxlength 40, thirteen options, story 20-600 limits, honeypot and Turnstile contract.

### Implementation and tests for User Story 3

- [x] T009 [US3] Replace only the Community Stories form introductory paragraph in `app/lucky-map-of-canada/lucky-map-of-canada.js` with the shorter inclusive wording covering kindness, coincidences, meaningful connections, second chances, fresh starts, life-changing moments, small everyday experiences and the no-money-or-prize-needed clarification; change only the visible `Name` label to `First name` while keeping `name="name"`, `required` and `maxLength="40"` unchanged.
- [x] T010 [US3] Update `__tests__/homepage-content-refresh.test.js` and `tests/visual/lucky-stories-pagination.spec.ts` for the shorter inclusive introduction, the First name visible label and preserved input name/required/maxlength, thirteen province options, story limits/counter, honeypot, Turnstile field/disabled state, endpoint/method and no submission; keep the map introduction wording assertions unchanged.

---

## Phase 5: User Story 4 - Preservation, verification and reporting (Priority: P1)

**Goal**: Confirm all preservation requirements, run the relevant checks, review the complete diff and record verified results without changing baselines or historical artifacts.

**Independent Test**: Inspect `git diff`/`git status`, run focused and full relevant checks, review story preservation assertions and confirm no data/schema/API-contract/visual changes.

### Verification and cleanup for User Story 4

- [x] T011 [US4] Extend or retain preservation assertions in the focused unit/Playwright suites covering all twenty starter IDs, creator note ID 5, visitor first names, narratives, timestamps, provinces, reactions, starter/creator provenance and starter/creator/visitor share payloads and URLs, confirming no story record or share behavior changed.
- [x] T012 [US4] Run Prettier only on changed supported source/test/config files where the file is already Prettier-clean (avoid unrelated whole-file reformatting), review the resulting diff and fix only in-scope issues.
- [x] T013 [US4] Run focused Vitest, relevant Community Map Playwright specs across configured projects where the environment permits, `tsc --noEmit`, production build with measured `.next` + `public` size below 495 MiB, and `./freebuff-verify.sh --pre-submit` with `SPEC_KIT_BASE_REF` set to the base; record exact results and limitations.
- [x] T014 [US4] Review the complete final diff against every requirement and QA checker requirement, confirm baselines/historical specs/data are untouched, update `memory-bank/{activeContext,progress,techContext}.md` with verified facts, mark tasks complete truthfully and prepare the final report.

---

## Dependencies & Execution Order

- T001 completes before any source or test edit.
- T002 precedes T003 and T004; T003, T004 and T005/T006 build on the data-path change.
- T007 precedes T008; T009 precedes T010.
- T011-T014 depend on T002-T010 and all checks.
- Keep one feature directory only; never edit prior `specs/*` directories.

## Implementation Strategy

Fix the data path and cache policy first, then the client timeframe freshness and activity/form presentation, then extend the existing tests and run the focused checks. Make the smallest correct change, review the full diff and report only observed results. Do not commit, push, update baselines or alter historical artifacts without explicit direction.

## Verification record

All implementation tasks are complete on branch `freebuff/c467ceb04716ed437dacc723` at base `8531be26c94721f76e091175de9baa96b767c080` (2026-12-19, local Node v24.22.1, pnpm 10.30.3).

- **Vitest (focused):** 6 files, 101 tests PASS — `lucky-stories-pagination`, `lucky-stories-refresh`, `lucky-stories`, `lucky-map-refresh`, `button-experience`, `homepage-content-refresh`.
- **TypeScript:** `pnpm exec tsc --noEmit` PASS (exit 0).
- **Production build:** clean build PASS (exit 0) after removing accumulated `.next/dev` and `.next/cache`; combined `.next` + `public` = 446.09 MiB via `du -sk` (457,403,904 B = 436.21 MiB via `du -sb`; strictly below 495 MiB).
- **Playwright (production build, `CI=1 --workers=1 --retries=0`):** `map-marker-interaction.spec.ts` + `lucky-stories-pagination.spec.ts` across desktop, mobile-390 and mobile-412: 42 passed (1.5m). `button-experience.spec.ts`: 24 passed, 6 skipped by existing project configuration (1.3m). No screenshot baselines changed (the only `.png` baselines are the three homepage viewports).
- **Pre-submission gate:** `SPEC_KIT_BASE_REF=8531be26c94721f76e091175de9baa96b767c080 ./freebuff-verify.sh --pre-submit` PASS (exit 0; whitespace, Spec Kit gate and Python QA checker suites). One pre-existing advisory remains in `__tests__/hero.test.js`, which is outside this change.
- **Prettier:** `pnpm exec prettier --check` was run on all 8 changed supported source/test files; all 8 already fail Prettier at `HEAD`. Whole-file `--write` would add about 2,700 unrelated lines (including the 929-line map component), so no whole-file rewrite was applied; the new code follows the surrounding style.
- **Limitations:** Local Playwright uses synthetic fixture payloads (no live database, Turnstile challenge or story submission); local Node is v24.22.1 while `package.json` asks for 26.x. No story records, schema, API submission contract, Turnstile, map artwork, CSS or baselines were modified.
- **Collection health check:** `specs/` totals 141.76 MiB across 108 media/binary files (134.66 MiB); this spec contributes 56 KiB across 4 Markdown files with no binaries, duplicates or stale paths. `memory-bank/` is about 223 KiB across 4 files; no obsolete material was removed.

## Post-submission follow-up (PR #2210 review fixes; 2026-12-19)

- [x] T015 [US1] Fix server pagination boundaries in `getLuckyStoryMap`: always read the live SQL feed page instead of gating on a cached summary `provinceTotal`; return `pageStoryCount` from the raw page rows, `generatedAt`, and compute `hasMore` from the raw page size so a defensive boundary-row filter cannot stall or skip the next offset.
- [x] T016 [US1] Fix client rendering and clock behavior in `lucky-map-of-canada.js`: restore a stable `displayStories` `useMemo` and make the reactions sync return the existing state when unchanged (removes the render loop); align browser window checks with each payload's `generatedAt` via a server-clock offset; advance `feedLoaded` by `pageStoryCount` (raw page fallback); add explicit loading/error summary states so pending or failed timeframes never show confirmed emptiness; and resolve delayed shared-story lookups against the active timeframe without restoring All-Time counts or pinning out-of-window stories.
- [x] T017 [US4] Add regression coverage for stale KV summaries, raw-page cursor advancement, browser clock skew, pending/failed timeframe states and the delayed shared-story race; add `afterAll(() => vi.restoreAllMocks())` to `__tests__/lucky-stories-pagination.test.js`; remove a production-speed auto-load race from the existing 24-hour pagination assertion while retaining its request-offset and page-size checks.
- [x] T018 [US4] Re-verify after review fixes: focused Vitest 7 files / 104 tests PASS; `tsc --noEmit` PASS; clean production build PASS with `.next` + `public` = 456,984 KiB via `du -sk` (446.27 MiB) and 457,597,440 B via `du -sb` (436.40 MiB), below 495 MiB; production Community Map Playwright specs: 56 passed in the full desktop/mobile-390/mobile-412 run, with one test-only auto-load race corrected and its desktop case rerun PASS; `freebuff-verify.sh --pre-submit` PASS. No story records, schema, API submission contract, artwork, CSS or baselines changed.
- [x] T019 [US1] Address the next valid HeyDeer and Pullfrog findings: server pagination reads a bounded two-row lookahead so a full final page reports `hasMore: false` while still exposing `pageStoryCount` for the next cursor; reconcile a stale cached All-Time summary from the database (and invalidate the cache) whenever live page rows prove the cached province count is too low; keep loading/error overlays absolutely centred inside the map artwork via inline positioning; and treat an explicit `isConfigured: false` payload as an error in the client instead of ready.
- [x] T020 [US4] Add focused regressions for a full final page and stale-summary count reconciliation, and add browser bounding-box assertions that loading/error overlays stay inside the map artwork. Re-verify: focused Vitest 7 files / 105 tests PASS; `tsc --noEmit` PASS; clean production build PASS with `.next` + `public` = 457,012 KiB via `du -sk` (446.30 MiB) and 457,620,526 B via `du -sb` (436.42 MiB), below 495 MiB; production Community Map Playwright specs 57/57 PASS across desktop/mobile-390/mobile-412 in one run (1.9m); `freebuff-verify.sh --pre-submit` PASS.
