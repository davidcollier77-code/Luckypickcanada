# Tasks: 15-minute PR verification budget

**Input**: Design documents from `specs/325-ci-verification-time-budget/`

**Prerequisites**: `spec.md`, `plan.md`

## Phase 1: Setup (Spec Kit artifacts)

- [x] T001 [P] Create `specs/325-ci-verification-time-budget/spec.md`, `plan.md` and `tasks.md`, and point `.specify/feature.json` at the feature.

## Phase 2: Foundational — applicability classifier allowlists

- [x] T002 [US1] Add `NON_RENDERING_SCRIPTS` to `.github/scripts/select-visual-specs.mjs`, treat all `__tests__/` paths as non-rendering, and keep unknown scripts and the all-non-rendering fallback fail-closed.
- [x] T003 [US1] Mirror the exact reviewed script allowlist and `__tests__/` rule in `.github/scripts/classify-visual-changes.sh`, keeping comments aligned with the selector.
- [x] T004 [US1] Add the same exact reviewed scripts as `BUILD_EXEMPT_PATHS` in `.github/scripts/pr_applicability.py`, keeping unknown scripts and every build input required.

## Phase 3: User Story 2 — four-shard Playwright execution

- [x] T005 [US2] Update `.github/workflows/visual-qa.yml` to `shard: [1, 2, 3, 4]`, `Visual QA (shard n/4)` naming, `--shards 4`, four-shard summaries and updated comments, keeping two workers per shard, the single cinematic exclusion and the dedicated cinematic job.
- [x] T006 [US2] Update `.github/scripts/plan-playwright-shards.mjs` and `.github/scripts/update-playwright-shard-plan.mjs` defaults/output for four shards, and set `tests/visual/shard-plan.json` `shards` to 4 with updated notes.
- [x] T007 [US2] Add `**/lucky-meter-responsive-composition.spec.ts` to `VIEWPORT_INDEPENDENT_SPECS` in `playwright.config.ts` and update the explanatory comment while preserving every explicit viewport in that spec.
- [x] T008 [P] [US2] Add shards 3/4 and 4/4 to `QA_SUPPORTING_CHECKS` in `.github/scripts/pr_verification_report.py` and to `.github/scripts/report_visual_qa_install_timings.py` (retaining historical two-shard baselines).

## Phase 4: User Story 3 — 15-minute truthful reporting deadline

- [x] T009 [US3] Bound `.github/workflows/verification-integrity.yml` to `--wait-seconds 810 --poll-interval 10` with `timeout-minutes: 15`, updating the explanatory comment and preserving exact-head audit behavior.
- [x] T010 [US3] Bound `.github/workflows/pr-verification-report.yml` to `--wait-seconds 810 --poll-interval 10` with `timeout-minutes: 15`, updating comments to describe truthful incomplete results and the later refresh path.
- [x] T011 [P] [US3] Update `.github/scripts/verify_pr_verification_status.py` documentation/examples for six shards and the bounded wait; keep all audit logic unchanged.

## Phase 5: Documentation and regression tests

- [x] T012 [US1/US2/US3] Update `PR_SUBMISSION.md` with the four-shard names, exact reviewed-script/test applicability criteria, the 15-minute reporting deadline and the five-point rationale for each checker-criterion change; update `.github/pull_request_template.md` shard wording.
- [x] T013 [US1] Update and extend `.github/scripts/test_pr_applicability.py` for reviewed-script/`__tests__/` build+visual exemptions, unknown-script fail-closed behavior and selector/Python allowlist parity.
- [x] T014 [US1/US2] Update `.github/scripts/test_verify_pr_verification_status.py`, `.github/scripts/test_pr_verification_report.py` and `.github/scripts/test_report_visual_qa_install_timings.py` for six shards, 810/10 waits, 15-minute job budgets, truthful incomplete evidence and six-shard reporting.
- [x] T015 [US1/US2] Update `__tests__/visual-qa-chromium-cache.test.js`, `__tests__/playwright-smart-scheduling.test.js`, `__tests__/playwright-config-modes.test.js`, `__tests__/checker-suite-workflows.test.js` and `__tests__/verification-applicability.test.js` to cover allowlists, fail-closed cases, four-shard planning, viewport deduplication and deadline wiring.
- [x] T019 [US2/US3] Address reviewer findings: require all four distinct Visual QA shards in wait/audit, preserve project-specific evidence captures and mobile-emulation layout coverage while keeping normal runs deduplicated, refresh four-shard weights from run `50604656220` artifacts, and stabilize the retry-failing visual waits observed in that run: poll press styles while held, bound the skip-link frame wait while counting only genuine animation-frame samples and cancelling a timed-out frame, and give the restored-finale check hydration headroom. After the follow-up review, removed the invalid Verification Integrity `workflow_run` refresh (a default-branch check cannot update the closed PR-head check and its shared cancelling group could cancel the head-bound audit) and kept late refresh limited to the non-cancelling report-comment path.
- [x] T020 [US3] Correct the `tests/visual/shard-plan.json` note and update Spec 325 artifacts and PR declarations with measured after timings, reviewer dispositions and the base-branch report limitation.

## Phase 6: Verification and submission

- [x] T016 Run Python QA-checker unittest modules, focused Vitest files (installing frozen dependencies only if needed), Prettier write/check on changed supported files, and `SPEC_KIT_BASE_REF=6611768a777217bc7ebf178f0e657d54a2570ec8 ./freebuff-verify.sh --pre-submit`.
- [x] T017 Review the complete diff and repository status, commit the task changes, push via `cloud_git`, and open one regular, non-draft, open, unmerged PR with complete declarations, truthful local results and measured before/after evidence.
- [x] T018 After PR creation, inspect the current-head consolidated report and run/job timings, record actual measured after durations and any remaining owner approvals, and stop without editing the PR.
- [x] T022 [US2] Rebuild `tests/visual/shard-plan.json` as version 2 with six shards, two workers and per-project weights from all-green run `50613043906`; add `--workers` and never-run reports to the planner.
- [x] T023 [US2] Rewrite `.github/scripts/plan-playwright-shards.mjs` to assign whole spec files by simulated two-worker makespan from per-project task durations, keep exact-coverage and unknown select/exclude guards, and default to six shards.
- [x] T024 [US2] Update `.github/scripts/summarize-playwright-timings.mjs` and `.github/scripts/update-playwright-shard-plan.mjs`: exclude failed attempts from durations, name retried tests, emit per-project medians, skip failed rows and write version 2/six shards.
- [x] T025 [US2] Update `.github/workflows/visual-qa.yml` to six shards (`Visual QA (shard n/6)`), upload compact `test-results/timings.json` on every shard/cinematic run while keeping bulky reports failure-only, and update report/templates/Spec Kit/Memory Bank declarations.
- [x] T026 [US2] Split `tests/visual/lucky-meter-resonance-card.spec.ts` into shared helper `tests/visual/helpers/lucky-meter-resonance-card.ts` plus renders, sharing and recovery specs preserving all 12 tests/assertions/projects/viewports; update `impact-map.json`; recover once from the explicit `timeout` error via the app Retry control while preserving all preview assertions.
- [x] T027 [US2/US3] Update Python report/audit/install-timing scripts and tests plus JS workflow/scheduling tests for six shards, per-project v2 planning, failed-attempt exclusion and compact timing uploads.
- [ ] T021 After the follow-up commit and PR description update, inspect the fresh current-head report, record the new governance digest command and remaining owner approvals, and stop.
