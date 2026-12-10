# Tasks: Community Map Starter Story Presentation

**Input**: specs/286-community-story-presentation/spec.md and plan.md

## Phase 1 — Inspection and content

- [x] T001 Inspect the live public.lucky_stories rows, current map mapper and UI, relevant Vitest/Playwright coverage, QA workflows and impact map.
- [x] T002 Rewrite starter records 1–4 and 6–21 with invented Canadian full names and distinct first-person stories; preserve record 5 and all non-content fields.

## Phase 2 — Presentation and data mapping

- [x] T003 Update app/lucky-stories.js so full display names are exposed only for the fixed starter IDs and future visitor submissions remain first-name-only.
- [x] T004 Update app/lucky-map-of-canada/lucky-map-of-canada.js to show names without per-entry provenance labels, disclose starter context once in the introduction, and keep starter/creator/visitor share payloads accurate.

## Phase 3 — Regression coverage and project record

- [x] T005 Update __tests__/lucky-stories-pagination.test.js for starter names, creator-note preservation and visitor first-name privacy.
- [x] T006 Update tests/visual/lucky-stories-pagination.spec.ts, tests/visual/map-marker-interaction.spec.ts, __tests__/homepage-content-refresh.test.js and tests/visual/homepage-content-refresh.spec.ts for the new name and copy contracts.
- [x] T007 Update memory-bank/activeContext.md and memory-bank/progress.md with the current task and verified database result.

## Phase 4 — Verification and handoff

- [x] T008 Read back all 21 live records and confirm 20 starter names/story bodies changed, record 5 is exact, and IDs, locations, timestamps and approval states are preserved.
- [ ] T009 Review the complete Git diff, source/test assertions, Spec Kit task gate and QA scope declaration; resolve any mismatch before handoff.
- [ ] T010 Run the permitted local pre-submit checks where a repository checkout is available; record any unavailable command as BLOCKED rather than claiming it passed.
- [ ] T011 Complete Node 26/pnpm-dependent Vitest, TypeScript and production build checks in GitHub CI; confirm the build remains below 495 MiB.
- [ ] T012 Complete applicable Visual QA shards, Spec Kit Gate, PR Scope Verification, Verification Integrity, the six-category consolidated report and reviewer repairs on the exact PR head.

## Independent test criteria

- **US1**: The first three Ontario map cards contain natural full names; starter labels are absent; scrolling still loads the remaining province entries.
- **US2**: Playwright captures the starter, creator-note and later-visitor share payloads; titles/text identify each category and preserve the existing story URL.
- **US3**: The mapper unit test distinguishes fixed starter IDs, ID 5 and a later visitor ID; the Neon read-back confirms 21 rows and exact creator-note preservation.

## Dependencies and execution

- T001–T002 establish the data baseline and content.
- T003–T004 depend on the stable starter ID list and content update.
- T005–T006 verify mapping and visible behaviour.
- T007–T008 record and validate the finished scope.
- T009–T012 depend on the complete source, tests and Spec Kit artifacts.

## Implementation strategy

Complete the starter-story presentation as one coherent change, verify the database independently, and hand the open PR to the repository owner only after its current-head automated checks have reported their real outcomes.
