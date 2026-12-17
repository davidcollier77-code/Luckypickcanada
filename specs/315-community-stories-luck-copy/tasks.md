---
description: "Implementation task list for Community Stories first-name starters and wider luck copy"
---

# Tasks: Community Stories first-name starters and wider luck copy

**Input**: Design documents from `/specs/315-community-stories-luck-copy/`

**Prerequisites**: `spec.md`, `plan.md`, `checklists/requirements.md`

**Tests**: Requested in the feature specification. Update the mapper/source unit tests and Community Map Playwright tests with the implementation and make them pass before claiming completion. Preserve existing unrelated tests and visual baselines.

**Organization**: Tasks follow the specified order and map to the three user stories. US1 covers first-name-only starter presentation, US2 covers the broader form definition of luck, and US3 covers preserved map behaviour and full verification.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel with other tasks on different files after its prerequisites.
- **[Story]**: `[US1]`, `[US2]`, `[US3]`.
- All paths are from the repository root.

---

## Phase 1: Setup (Spec Kit and inspection)

**Purpose**: Confirm scope, historical boundaries and current state before editing.

- [x] T001 [US3] Inspect the live mapper, map component/form, submission route, mapper/source tests, Community Map Playwright specs, active branches/open PRs, relevant workflows and historical Spec 286 artifacts; create `specs/315-community-stories-luck-copy/{spec.md,plan.md,tasks.md,checklists/requirements.md}` and point `.specify/feature.json` to Spec 315 without changing Spec 286.

---

## Phase 2: User Story 1 - First-name-only starter presentation (Priority: P1)

**Goal**: All twenty fixed starter IDs return first names only in both public name fields, while visitor rows, creator note, provenance and share metadata remain intact.

**Independent Test**: Run the mapper unit suite covering all twenty starter IDs, creator note ID 5, later visitor rows, misleading names/text and preserved metadata; run the marker/share Playwright spec.

### Implementation and tests for User Story 1

- [x] T002 [US1] Update `toLuckyStory` in `app/lucky-stories.js` to compute the first name once from the sanitized display name and use it for both `firstName` and `displayName` for every row, keeping the fixed-ID `STARTER_STORY_IDS` / `CREATOR_NOTE_STORY_IDS` flags and all other fields unchanged.
- [x] T003 [US1] Update `__tests__/lucky-stories-pagination.test.js` so mapper coverage checks all twenty fixed starter IDs (1-4 and 6-21) return first names only with no invented surname exposed, visitor rows remain first-name-only, ID 5 keeps its exact note values and creator flag, ID-based provenance ignores matching names/story text, and share-relevant fields are preserved.
- [x] T004 [US1] Update `tests/visual/map-marker-interaction.spec.ts` fixtures and assertions so all twenty starter fixture entries and the visitor fixture carry first-name-only public names, the starter card shows `Sarah` and never `Sarah MacLeod`, the creator note still shows `David`, and starter/creator/visitor share payloads and canonical story URLs remain unchanged while the imagined-example disclosure stays present.

---

## Phase 3: User Story 2 - Broader luck definition in the form (Priority: P1)

**Goal**: The submission-form paragraph welcomes everyday and life-changing lucky moments and clearly says winning money or receiving a prize is not required, with all form behaviour preserved.

**Independent Test**: Run the source guard test and the Community Map form Playwright test; verify the new paragraph, preserved fields/options/limits/honeypot/Turnstile/native validation, and no Turnstile token or real submission.

### Implementation and tests for User Story 2

- [x] T005 [US2] Replace only the explanatory paragraph in `app/lucky-map-of-canada/lucky-map-of-canada.js` with natural, inviting copy consistent with the map introduction that includes kindness, an unexpected helping hand, funny coincidences, meaningful connections, second chances, fresh starts, close calls, life-changing moments and small everyday experiences, and states that a story does not need to involve winning money or receiving a prize.
- [x] T006 [US2] Extend `__tests__/homepage-content-refresh.test.js` so map source guards require the new form paragraph, reject the old narrow paragraph, and confirm the map form retains its endpoint/method, limits, hidden `website` field, `TurnstileField`, share helpers and the existing imagined-example disclosure.
- [x] T007 [US2] Update `tests/visual/lucky-stories-pagination.spec.ts` to use first-name-only visitor fixtures (asserting the first card shows the first name and not the stored surname), check the broader form paragraph and absence of the old wording, verify name/story required and length attributes, hidden honeypot, counter, Turnstile field presence/disabled behaviour without a live challenge, province options and native validation, and keep the three-story page-size/offset assertions unchanged.

---

## Phase 4: User Story 3 - Review, verification and reporting (Priority: P1)

**Goal**: Confirm all preservation requirements, run the relevant checks, review the complete diff and record verified results without changing baselines or historical artifacts.

**Independent Test**: Inspect `git diff` and `git status`, run focused Vitest, TypeScript check, relevant Playwright specs, formatting checks on changed supported files where available, production build/size measurement and `./freebuff-verify.sh --pre-submit`, and confirm baselines and Spec 286 are unchanged.

### Verification and cleanup for User Story 3

- [x] T008 [US3] Review all affected assertions and the complete diff against every requirement; confirm historical Spec 286 files, all app/visual baselines, database content, dependencies, map artwork/layout/share logic and form submission logic are untouched.
- [x] T009 [US3] Run Prettier write/check only on changed supported source/test/config paths, rejecting unrelated whole-file reformatting; fix any in-scope issues found.
- [x] T010 [US3] Run focused Vitest suites, relevant Community Map Playwright specs across the configured projects where the environment permits, `tsc --noEmit`, production build with measured `.next` + `public` size below 495 MiB, and `./freebuff-verify.sh --pre-submit`; record exact actual results and any environment limitations.
- [x] T011 [US3] Update `memory-bank/{activeContext,progress,techContext}.md` with only verified current-task facts, mark tasks complete truthfully, and prepare the final report of changes, checks and limitations.

---

## Dependencies & Execution Order

- T001 completes before any source or test edit.
- T002 precedes T003/T004; T003 and T004 use different test files and can be edited together.
- T005 precedes T006/T007; T006 and T007 use different test files.
- T008–T011 depend on T002–T007 and all checks.
- Keep one feature directory only; never edit `specs/286-community-story-presentation/`.

## Implementation Strategy

Make the smallest two-file runtime change: one mapper line/group and one paragraph. Extend the existing tests with focused assertions, run the checks, review the whole diff and report only observed results. Do not commit, push, update baselines or alter historical artifacts without explicit direction.

## Verification record (2026-12-17, Node v24.22.1 / pnpm 10.30.3)

- Focused Vitest: 6 files / 109 tests PASS. Full Vitest: 169 files / 2,135 tests PASS. `pnpm exec tsc --noEmit` PASS.
- Playwright `tests/visual/map-marker-interaction.spec.ts` and `tests/visual/lucky-stories-pagination.spec.ts` against the production build with `CI=1 --workers=1 --retries=0`: 27 passed (1.3m) across desktop, mobile-390 and mobile-412.
- Production build PASS. `.next` + `public` = 445,031,950 B (424.42 MiB) including `.next/cache` 348,162,915 B, below the 495 MiB limit.
- `SPEC_KIT_BASE_REF=abf92d08676fe741f3fb4f1f713be87452171b51 ./freebuff-verify.sh --pre-submit` PASS (exit 0): whitespace, Spec Kit gate and 445 Python QA checker tests.
- Prettier: `.specify/feature.json` PASS. The six changed existing JS/TS files fail `prettier --check` at HEAD already (baseline whole-file diffs of 103, 1509, 150, 67, 252 and 150 changed lines), so whole-file `--write` was rejected to avoid unrelated reformatting; changed hunks follow surrounding style.
- Limitations: local Node is v24.22.1 while `package.json` requires 26.x; browser QA uses local fixtures without a live database or Turnstile challenge and does not submit a story; changes are uncommitted in the working tree.
