# Tasks: GitHub Actions Runtime and Action-Version Upgrade

**Input**: Design documents from `specs/246-actions-runtime-upgrade/`

**Prerequisites**: `spec.md`, `plan.md`, `research.md`

**Tests**: Required by FR-012 — focused regression coverage must pin the upgraded references and the privileged-checkout rule, and the existing workflow contracts must keep passing.

## Phase 1: Audit

- [X] T001 Read `AGENTS.md`, `PR_SUBMISSION.md`, the four core Memory Bank files, the protected-file list and every `uses:` line under `.github/workflows`.
- [X] T002 Inventory 20 `actions/checkout`, 10 `actions/setup-node` and 1 `upload-sarif` references across 13 workflows, plus the excluded `pullfrog.yml` references.
- [X] T003 Verify the newest stable releases: `actions/checkout` v7.0.1, `actions/setup-node` v7.1.0, `github/codeql-action` v4.39.5.
- [X] T004 Resolve each tag with `git ls-remote --tags`, dereferencing the annotated `github/codeql-action` tag, and record the commits.
- [X] T005 Read each selected release's `action.yml` and confirm the `node24` runtime and unchanged inputs.
- [X] T006 Read the checkout v7 fork-PR guard source and the v7.0.1 default-input patch; confirm v7.0.1 is required.
- [X] T007 Inspect all four `pull_request_target`/`workflow_run` workflows, their checkout `ref`s and their trust boundaries.
- [X] T008 Read the setup-node v7.1.0 cache implementation and confirm the pnpm cache key and dependency-path behaviour are unchanged.
- [X] T009 Record everything in `research.md`.

## Phase 2: Implementation

- [X] T010 [US1] Replace all 20 `actions/checkout` references with `3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1`.
- [X] T011 [US1] Replace all 10 `actions/setup-node` references with `949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0`.
- [X] T012 [US1] Replace the `github/codeql-action/upload-sarif` reference with `915412ff23e8b7659517e607487dbeae018f2934 # v4.39.5`.
- [X] T013 [US4] Confirm `pullfrog.yml`, Amazon Q, Graphite and every other action reference are unchanged.
- [X] T014 [US3] Confirm all `node-version`, `cache: pnpm`, `cache-dependency-path`, `pnpm/action-setup` version and ordering declarations are unchanged.

## Phase 3: Regression coverage

- [X] T015 [US1] Add `__tests__/workflow-action-pins.test.js`: every non-excluded reference is a 40-hex SHA with a `vX.Y.Z` comment, and the three upgraded actions match their exact SHAs and comments.
- [X] T016 [US2] Assert every checkout in a privileged workflow has an explicit trusted `ref` or the default self-checkout with no `repository`, and that no workflow sets `allow-unsafe-pr-checkout`.
- [X] T017 [US3] Assert every `setup-node` step keeps Node.js 26 and its pnpm lockfile cache inputs. Coverage owned elsewhere (pnpm ordering, cache seeding/pruning and the Chromium cache step) is deliberately not repeated. The workflow `pnpm/action-setup` `version: 10.30.3` pin is not asserted by any test in this repository — `dependency-management.test.js` checks `package.json` `packageManager` and `workflow-pnpm-setup-order.test.js` checks ordering only — so this file does not claim that coverage; FR-008 rests on the unchanged workflow lines verified in T014 (reviewer-corrected, 2026-11-30).
- [X] T018 [US4] Run the existing workflow contract tests unchanged.

## Phase 4: Verification

- [X] T019 Parse every `uses:` line under `.github/workflows` and confirm the expected counts and comments.
- [X] T020 Run the focused new test plus the three existing workflow contract tests.
- [X] T021 Run the full unit suite, the standalone TypeScript check and the Python checker suites.
- [X] T022 Review the complete diff: only `uses:` values and comments in workflows, one new test, the Spec Kit, `.specify` pointer and Memory Bank records.
- [X] T023 Measure the production build (no application or dependency change, so the size is expected to be unchanged): 414,944,059 bytes for `.next` + `public`, 395.72 MiB, strictly below the 495 MiB cap.
- [X] T024 Record that `freebuff-verify.sh`'s build-size measurement, both Playwright shards and DevSkim are `PENDING — runs after PR creation`.

## Phase 5: Release boundary

- [X] T025 Open one regular, non-draft pull request against `main` with the protected-file authorization declaration, and leave it open and unmerged.
