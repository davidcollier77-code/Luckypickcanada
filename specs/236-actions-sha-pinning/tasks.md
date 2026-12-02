# Tasks: Immutable GitHub Actions References and Accurate Version Comments

**Input**: Design documents from `specs/236-actions-sha-pinning/`

**Prerequisites**: `spec.md`, `plan.md`, `research.md`

**Tests**: Required by FR-007 (the existing caching guard must keep covering the pinned step).

## Phase 1: Audit

- [X] T001 Read `AGENTS.md`, `PR_SUBMISSION.md`, the four core Memory Bank files, the protected-file list and every `.github/workflows/*.yml` `uses:` line.
- [X] T002 Classify all references; identify 4 mutable references and 2 stale release comments.
- [X] T003 Resolve every tag through the official upstream repository, dereferencing annotated tags (`pnpm/action-setup`, `github/codeql-action`).
- [X] T004 Confirm the current upstream releases and record that no version change is intended.
- [X] T005 Record the audit in `research.md`.

## Phase 2: Implementation

- [X] T006 [US1] Pin `actions/checkout@v4` in `.github/workflows/refresh-docs.yml` to `11d5960a…` `# v4.4.0`.
- [X] T007 [US1] Pin `actions/setup-node@v6` in `.github/workflows/refresh-docs.yml` to `24997072…` `# v6.5.0`.
- [X] T008 [US1] Pin `actions/cache@v6` in `.github/workflows/visual-qa.yml` to `55cc8345…` `# v6.1.0`.
- [X] T009 [US1] Pin `actions/upload-artifact@v7.0.2` in `.github/workflows/visual-qa.yml` to `cf430e03…` `# v7.0.2`.
- [X] T010 [US2] Correct both `pnpm/action-setup` comments in `.github/workflows/deploy-updater-scheduler.yml` from `# v4.0.0` to `# v6.1.1`; the SHA is unchanged.
- [X] T011 [US3] Update the caching guard in `__tests__/visual-qa-chromium-cache.test.js` to assert the pinned reference and its release comment.
- [X] T012 [US3] Confirm `pullfrog.yml`, `.amazonq/` and every Graphite reference are unmodified, and that no application, dependency or configuration file changed.

## Phase 3: Verification

- [X] T013 Parse the three edited workflows as YAML and confirm `on`, `permissions`, `concurrency`, `jobs`, step names, step order and `with` inputs are unchanged.
- [X] T014 Run the focused guard: `pnpm exec vitest run __tests__/visual-qa-chromium-cache.test.js`.
- [X] T015 Run the full unit suite and the Python checker suites used by `./freebuff-verify.sh`.
- [X] T016 Confirm zero mutable references remain outside `pullfrog.yml` and zero stale comments remain.
- [X] T017 Record that the production build-size measurement is not applicable to a workflow-only change, and that both Playwright shards plus DevSkim are `PENDING — runs after PR creation`.

## Phase 4: Release boundary

- [X] T018 Open one regular, non-draft pull request against `main`, declaring the protected-file authorization this task carries, and leave it open and unmerged.
