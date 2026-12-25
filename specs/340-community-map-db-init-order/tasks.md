# Tasks: Wait for shared database initialization before Community Map reads

**Input**: Design documents from `specs/340-community-map-db-init-order/`

**Prerequisites**: `spec.md` and `plan.md`.

**Tests**: Required by the feature specification. Extend the existing map pagination suite with one deferred-initializer ordering regression.

## Phase 1 — Setup and inspection

- [x] T001 Read current repository governance, startup instructions, Memory Bank, manifest, task-relevant references, Spec Kit templates, issue #2249/#2230, PR #2233, map source, shared database initializer, existing pagination tests and applicable QA workflows.

## Phase 2 — User Story 1: await shared initialization (P1)

**Goal**: Map summary and feed reads do not start while the existing shared database initializer is pending.

**Independent Test**: Hold the initializer promise pending and assert that neither Neon query calls nor tagged-template database calls begin; resolve it and verify the map payload loads through the existing data path.

- [x] T002 Replace the map-local `ensureLuckyStoriesTable(database)` call in `app/lucky-stories.js` with `await initializeDatabase()`, leaving the shared initializer, table definitions, SQL and eight-second timeout unchanged.
- [x] T003 Add a deferred-initializer ordering regression in `__tests__/lucky-stories-pagination.test.js`; retain all existing pagination, fallback, cache and timeout assertions.
- [x] T004 Point `.specify/feature.json` at Spec 340 and update `memory-bank/activeContext.md` with the verified evidence boundary and verification status.

## Phase 3 — Review and verification

**Purpose**: Review the complete diff and report only verified checks.

- [x] T005 Review the complete diff and confirm only the seven declared task files change; verify no schema, data, KV, cache policy, query text, timeout, visual, styling, deployment or unrelated integration changes.
- [ ] T006 Run changed-file Prettier and focused Vitest where the authorized runtime is available. Full Vitest, TypeScript, Spec Kit Gate, production build-size/OpenNext checks and applicable Playwright Visual QA must be reported from actual PR-head CI results. Do not mark blocked or pending checks as passed.
- [ ] T007 Prepare the complete PR description and submit one regular, non-draft PR targeting `main`; leave it open and unmerged for owner review.

## Dependencies and Execution Order

- T001 precedes implementation.
- T002 and T003 implement and test the same behavior.
- T004 follows the source/test change.
- T005 follows the complete diff.
- T006 follows review.
- T007 follows the finished task artifacts and accurate verification report.

## Implementation Strategy

Keep one await change in the existing map data path and one regression in its existing test file. Do not enable tracing, broaden timeouts, add retries, alter schema/data/cache/UI, or change the map's live-feed contract.
