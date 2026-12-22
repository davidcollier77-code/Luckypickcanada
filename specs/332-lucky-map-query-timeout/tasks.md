---
description: "Implementation tasks for the bounded Community Map province-page database request"
---

# Tasks: Bound the Community Map province-page database request

**Input**: Design documents from `/specs/332-lucky-map-query-timeout/`

**Prerequisites**: `spec.md`, `plan.md`

**Tests**: Required by the feature specification. Extend the existing Lucky Stories pagination suite with a successful-query timer-cleanup case and a stalled-query abort case.

## Phase 1: Setup and inspection

**Purpose**: Confirm the failing request sequence, current data path, Neon query API and preservation boundaries before implementation.

- [x] T001 Inspect issue #2230, Cloudflare trace evidence, `app/map/page.js`, `app/lucky-stories.js`, Neon driver query options, Spec 321, and existing pagination tests; create the Spec 332 specification, plan and tasks.

## Phase 2: User Story 1 - Bound a stalled live map page query (Priority: P1)

**Goal**: A stalled live province-page fetch is aborted after eight seconds and the map follows its current safe error path.

**Independent Test**: The existing unit-test harness verifies a successful page response clears its timer, while a never-resolving page request is aborted at 8,000 ms and returns `emptyLuckyStoryMap()`.

- [x] T002 Add a private per-query timeout helper in `app/lucky-stories.js` using `AbortController`, Neon `fetchOptions.signal`, an 8,000 ms ceiling, and `finally` cleanup; apply it only to the existing `fetchStoryPage()` query without changing SQL or parameters.
- [x] T003 Extend `__tests__/lucky-stories-pagination.test.js` to verify the signal is supplied and its timer is cleared after success, and to simulate a stalled query that aborts at 8,000 ms and returns the existing safe fallback.
- [x] T004 Point `.specify/feature.json` at Spec 332 and update `memory-bank/activeContext.md` with the task scope and verification limitations.

## Phase 3: Review and verification

**Purpose**: Review the change against preservation boundaries and record actual verification results.

- [x] T005 Review the complete source/test/spec diff for SQL, parameter, pagination, 24-hour filter, cache, story-data, security, dependency and protected-configuration preservation.
- [ ] T006 Run the focused Vitest suite, full Vitest suite, TypeScript, required pre-submit checks and PR-triggered build/Visual QA; record the actual results. Local project execution was unavailable under the current ChatGPT startup preflight, so local results must not be claimed. GitHub Actions results remain pending until the PR runs.

## Dependencies and Execution Order

- T001 completes before implementation.
- T002 precedes T003.
- T004 follows the task artifacts and source/test changes.
- T005 follows the complete diff.
- T006 remains outstanding until the required current-head checks have actually run.

## Implementation Strategy

Make the smallest safe change in the existing data module. Keep the live query and existing failure fallback, add no retry, and use the existing unit-test file. Do not change Spec 321 or touch database contents/schema, KV data, security, deployment configuration, assets or unrelated integrations.
