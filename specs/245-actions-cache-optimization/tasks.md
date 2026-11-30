---
description: "Tasks for the GitHub Actions cache efficiency work"
---

# Tasks: GitHub Actions cache efficiency

**Input**: `/specs/245-actions-cache-optimization/spec.md` and `plan.md`

**Prerequisites**: `main` at `7b282552`; the QA workflows, their cache steps and
their gates unchanged.

## Phase 1: Inspection and measurement

- [X] T001 Read `AGENTS.md`, `PR_SUBMISSION.md`, `.docs/manifest.json`, the Memory Bank and the applicable `.freebuff/` task groups.
- [X] T002 Refresh the live cache inventory instead of relying on the earlier audit: 56 entries, 10,465,947,827 bytes (9.75 GiB of 10 GiB), with keys, versions, refs, sizes and last-accessed timestamps.
- [X] T003 Inspect every cache consumer: `visual-qa.yml` (Application Verification and both shards), `validate-open-next-repair.yml`, `deploy-updater-scheduler.yml` and `devskim.yml`; record the exact key shapes, paths, ordering and permissions each uses.
- [X] T004 Establish the cause: every cache-writing QA job runs only on `pull_request`, so no default-branch entry exists for the current keys and each pull request saves its own copy; confirm `visual-qa.yml` has no `push` trigger and that the single main-scope pnpm entry is for a superseded lockfile.
- [X] T005 Separate genuine duplicates from required variety: all 13 Chromium entries are the same key, same version and same OS; the pnpm entries are 5 distinct lockfile hashes, of which one generation has a main-scope canonical; the 22 CodeQL trap entries are single-use per commit, not duplicates.
- [X] T006 Read the QA checkers (`classify-visual-changes.sh`, `pr_applicability.py`, `check_qa_pr_scope.py`, `verify_pr_verification_status.py`), the Spec Kit gate and the existing workflow-contract tests before implementing.

## Phase 2: Canonical seeding

- [X] T007 Add `.github/workflows/cache-seeding.yml`, triggered only by `push` to `main` and `workflow_dispatch`, with `contents: read` and a non-cancelling concurrency group.
- [X] T008 Seed the pnpm store through `setup-node`'s existing `cache: pnpm` key so every job's lockfile-derived key resolves to the canonical entry.
- [X] T009 Seed Chromium under the identical path, key expression and pinned action revision `visual-qa.yml` restores, resolving the exact installed Playwright version the same way.
- [X] T010 Keep the installs required and unconditional: `pnpm install --frozen-lockfile` with `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD` and `pnpm exec playwright install --with-deps chromium`, so a miss or a partial directory is repaired rather than trusted.
- [X] T011 Record the exact Chromium hit/miss outcome and the authoritative pnpm log lines in the job summary, so exact hits, misses and partial restores are measurable.

## Phase 3: Pruning

- [X] T012 Add `.github/scripts/prune-actions-caches.mjs` with a pure `selectPrunableCaches` decision function and a CLI that lists caches, deletes by id and reports reclaimed bytes.
- [X] T013 Implement the three deletion rules: default-branch duplicate (same key **and** version), pull-request entry past the retention window, and CodeQL trap cache past its window outside the newest-N floor.
- [X] T014 Implement the refusals: non-QA cache families, entries inside the recency window, incomplete metadata, malformed payloads and the default branch's own QA entries are never selected.
- [X] T015 Confirm each deletion from the API, report refusals, and fail the job instead of swallowing a failure.
- [X] T016 Wire the pruner as a second job with `needs: seed` and `actions: write` only, so a failed seed skips pruning entirely.

## Phase 4: Tests and regression guards

- [X] T017 Add `__tests__/actions-cache-policy.test.js` executing every retention decision and refusal against real cache records.
- [X] T018 Assert the workflow trust boundary: only `push: main` and `workflow_dispatch`, no pull-request event data, and no write permission outside the cache API.
- [X] T019 Assert key and path parity between the seeding job and the visual QA job, and that neither introduces a fallback restore key.
- [X] T020 Keep the existing `visual-qa-chromium-cache` and `workflow-pnpm-setup-order` contracts passing without editing them.
- [X] T021 Confirm this change set is classified as needing neither Visual QA nor the OpenNext build, so selective QA is demonstrably preserved.

## Phase 5: Authorized cleanup and measurement

- [X] T022 Delete only the entries proven redundant, one id at a time, preserving one entry for each distinct compatibility configuration and never touching a recently used entry.
- [X] T023 Verify each deletion from GitHub and record the reclaimed byte total.
- [X] T024 Re-read the cache usage totals after the cleanup and compare them with the starting inventory.
- [X] T025 Record the measurement limits honestly: canonical default-branch entries cannot exist until this workflow reaches `main`, so post-merge hit rates are outstanding evidence.

## Phase 6: Verification and handoff

- [X] T026 Run the focused policy suite and the two workflow-contract suites.
- [X] T027 Run the full Vitest suite, `tsc --noEmit`, the Python checker suites, the Spec Kit gate and the production build through `./freebuff-verify.sh`.
- [X] T028 Update the Memory Bank with the durable caching facts, the current state and the milestone.
- [X] T029 Open one regular, non-draft pull request against `main`, leave it open and unmerged, and hand it off with the evidence and the remaining post-merge measurement.
