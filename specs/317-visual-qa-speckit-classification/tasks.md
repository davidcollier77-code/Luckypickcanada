# Tasks: Visual QA Spec Kit Classification

**Input**: Design documents from `specs/317-visual-qa-speckit-classification/`

**Prerequisites**: `spec.md` and `plan.md` — complete.

## Phase 1: Inspect and specify

- [x] T001 Inspect the current Visual QA workflow, Bash classifier, JavaScript selector, existing regression tests and PR QA requirements.
- [x] T002 Inspect `scripts/verify-speckit-task.sh` and `scripts/test-verify-speckit-task.sh`; confirm they only validate task artifacts and isolated temporary Git fixtures.

## Phase 2: Implement the exact-path classification

- [x] T003 Add exact non-rendering cases for the two verified scripts in `.github/scripts/classify-visual-changes.sh`; leave all other `scripts/**` paths fail-closed.
- [x] T004 Mirror the same exact cases in `.github/scripts/select-visual-specs.mjs`; preserve its all-non-rendering fallback.
- [x] T005 Add classifier regression coverage in `__tests__/visual-qa-chromium-cache.test.js` for both standalone paths, unknown scripts and mixed UI changes.
- [x] T006 Add selector regression coverage in `__tests__/playwright-smart-scheduling.test.js` for exact paths, mixed UI selection and the all-non-rendering fallback.

## Phase 3: Review and verify

- [x] T007 Review the complete changed-file content against the exact-path scope and preservation requirements.
- [ ] T008 Run the focused Vitest modules and `./freebuff-verify.sh --pre-submit` under the required Node.js 26.x / pinned pnpm environment; inspect current-head GitHub CI results after PR creation. Local execution is blocked in this workspace by the authoritative startup preflight (Node.js 22.16.0; pnpm unavailable); GitHub Actions remains pending.
