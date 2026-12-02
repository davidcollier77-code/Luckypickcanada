# Feature Specification: GitHub Actions cache efficiency

**Feature Branch**: `245-actions-cache-optimization`

**Created**: 2026-11-30

**Status**: Implementation complete — prepared for owner review in a dedicated pull request

**Input**: Owner-authorized request to clean up the repository's GitHub Actions caching, establish a reliable and efficient cache system that maximises reuse and hit rates, remove duplicate storage and improve pull-request checker performance, without weakening or changing any QA requirement.

## Context

The repository's cache budget was effectively exhausted. A live inventory at the start of this task recorded **56 cache entries totalling 10,465,947,827 bytes (9.75 GiB of the 10 GiB allowance)**:

- 13 `playwright-chromium-Linux-1.65.1` entries at roughly 307 MB each (about 3.9 GB), all scoped to `refs/pull/*/merge`, **none** on `refs/heads/main`;
- 20 `node-cache-Linux-x64-pnpm-<lockfile hash>` entries totalling about 5.5 GB, exactly **one** of them on `refs/heads/main` (and for a superseded lockfile);
- 22 `codeql-trap-*` entries on `refs/heads/main` at about 43 MB each (about 0.95 GB), one per analysed commit;
- one `setup-uv-*` entry of 18 MB used by the DevSkim workflow.

## Root Cause

GitHub assigns a cache entry to the reference that saves it. A pull request run can **read** the default branch's entries, but it can never write them, and no pull request can read another pull request's entries.

Every workflow that both installs dependencies and launches a browser — Visual QA (Application Verification and both shards) and the OpenNext validator — runs only on `pull_request`. None of them ran on `main`, so no default-branch entry existed for the current keys. Each pull-request run therefore:

1. missed the pnpm store and the Chromium build,
2. restored nothing from another pull request, and
3. saved a byte-identical copy under its own pull-request reference.

The result is one full copy of the same pnpm store and the same Chromium build per pull request. Those copies are unreachable by every other pull request, they accumulate until the budget is full, and GitHub then evicts least-recently-used entries — which is the only reason the retained set stayed at 9.75 GiB instead of growing without bound. When eviction starts, it can remove the entries that were genuinely being reused, so the workflow becomes slower and less predictable rather than faster.

The CodeQL trap caches are a different shape of the same problem: their key contains the analysed commit, so they can never be restored by a later analysis. They are single-use and accumulate on `main`.

## User Scenarios & Testing

### User Story 1 — A pull request restores one canonical cache (Priority: P1)

A contributor's pull request restores the pnpm store and the Chromium build that were seeded from `main`, so Application Verification and both Playwright shards start warm instead of rebuilding both from the network.

**Why this priority**: This is the outcome that removes the duplication at its source. Without it, pruning alone would only be a periodic clean-up of a leak that keeps refilling.

**Independent Test**: Assert that the new default-branch workflow saves the same Chromium path and key that `visual-qa.yml` restores, and the same `setup-node` pnpm key every job already uses. Confirm on a live run that a pull request restores the default-branch entry exactly rather than saving its own.

**Acceptance Scenarios**:

1. **Given** the canonical entries exist on `main`, **When** a pull request runs Visual QA, **Then** both the pnpm store and the Chromium build restore exactly, and neither job saves a pull-request copy.
2. **Given** a pull request changes `pnpm-lock.yaml`, **When** it runs, **Then** it misses the pnpm key (the lockfile hash is part of it) and installs, which is correct because that lockfile is unique to the pull request.
3. **Given** the Playwright version changes, **When** `main` starts the seeding workflow, **Then** a new Chromium entry is created for the new version and the old one is released as stale.

### User Story 2 — Redundant storage is released without risk (Priority: P1)

Duplicate pull-request copies, stale generations and single-use CodeQL trap caches are removed by id, while the only copy of any live configuration is kept.

**Why this priority**: The budget was at 9.75 GiB of 10 GiB, so cache saves were competing with the entries they needed.

**Independent Test**: Execute the retention rules against synthetic cache records covering a duplicate, a same-key/different-version entry, a recent entry, a stale entry, a non-QA family and CodeQL trap caches.

**Acceptance Scenarios**:

1. **Given** an entry whose exact key **and** version exist on `refs/heads/main`, **When** it is outside the default branch, **Then** it is selected for deletion and the default-branch entry is not.
2. **Given** a pull-request entry whose key matches but whose version differs, **When** the rules run, **Then** it is kept: the cache service matches on key and version together.
3. **Given** an entry created or accessed within the last hour, **When** the rules run, **Then** it is kept, because a run may still be using it.
4. **Given** any entry in a cache family this repository does not create for QA (for example `setup-uv-*`), **When** the rules run, **Then** it is never selected.
5. **Given** an entry whose metadata is unreadable, **When** the rules run, **Then** it is skipped and reported, never deleted.

### User Story 3 — Only trusted code writes the canonical caches (Priority: P1)

The canonical caches can only be written by `main`, so untrusted activity cannot influence what every pull request restores.

**Why this priority**: A cache that pull requests trust is a supply-chain surface. The whole benefit disappears if a pull request, a comment, `pull_request_target` or `workflow_run` can write it.

**Independent Test**: Assert that the seeding workflow's only triggers are `push` to `main` and `workflow_dispatch`, that it has no pull-request event data, and that its only elevated permission is `actions: write` in the pruning job.

**Acceptance Scenarios**:

1. **Given** a pull request from a fork, **When** it runs, **Then** it can restore the canonical caches and cannot write them.
2. **Given** an `issue_comment` or `workflow_run` event, **When** it occurs, **Then** the seeding workflow does not start.

### User Story 4 — QA behaviour is unchanged (Priority: P1)

Every existing gate keeps working exactly as before: selective visual QA, shard assignment, two CI workers, the Chromium-only browser dependency, baselines, retries and the 495 MiB build cap.

**Independent Test**: The existing workflow-contract, visual-classifier and Playwright-alignment suites run unchanged, and this change set is itself classified as needing neither visual QA nor the OpenNext build.

**Acceptance Scenarios**:

1. **Given** a workflow-only change set such as this one, **When** the trusted classifier runs, **Then** Visual QA is not required and every non-browser check still runs.
2. **Given** the visual job, **When** it provisions Chromium, **Then** the install is still unconditional and the browser is still keyed by the exact Playwright version.

### Edge Cases

- A pre-existing or hand-created entry whose `version` is missing: treated as unreadable and never deleted, because redundancy cannot be proven without it.
- A partial restore: none is possible. Neither cache declares a fallback key, so a restore either matches the requested key exactly or misses, and the unconditional install repairs a partial directory.
- A `main` push that changes only documentation: the seed job still runs and finds exact hits, which costs one short job and keeps the canonical entries from being evicted.
- A failed seed: the pruning job is skipped, so nothing is deleted on the strength of a cache that was not established.
- A same-key entry that exists only on another long-lived branch: deleted only when `main` holds the identical key and version, or after the retention window.
- A cache API refusal: the deletion is reported as failed, the job fails, and the entry stays.

## Requirements

### Functional Requirements

- **FR-001**: A trusted workflow triggered only by `push` to `main` and `workflow_dispatch` MUST save the pnpm store and the Playwright Chromium build under the exact keys and paths the pull-request jobs already use.
- **FR-002**: Cache keys MUST continue to account for the runner OS, architecture, the lockfile hash, the pinned pnpm version and the installed Playwright version. No key may contain a commit SHA, pull-request number or other per-run value, so the entries stay reusable.
- **FR-003**: No fallback restore key and no partial-restore behaviour may be introduced; a miss MUST fall back to the full deterministic install.
- **FR-004**: `pnpm install --frozen-lockfile` and `pnpm exec playwright install --with-deps chromium` MUST NOT be removed, skipped or made conditional in any QA job.
- **FR-005**: Only `push` to `main` and `workflow_dispatch` may write the canonical caches. `pull_request`, `pull_request_target`, `issue_comment` and `workflow_run` MUST NOT be able to write them.
- **FR-006**: Pruning MUST delete individual entries by id and MUST never clear a key or key prefix wholesale.
- **FR-007**: The pruner MUST only select a default-branch duplicate whose key **and** version match, a pull-request entry older than the retention window, or a CodeQL trap cache for a commit past its window and outside the newest-N floor.
- **FR-008**: The pruner MUST never select an entry in a cache family this repository does not create for QA, an entry created or accessed inside the recency window, or an entry with incomplete metadata.
- **FR-009**: Every deletion MUST be confirmed by the API; a refusal MUST be reported and MUST fail the job rather than be swallowed.
- **FR-010**: The seeding workflow MUST record the exact Chromium hit/miss outcome in its step summary so exact hits and misses are measurable without reading logs, and MUST name the authoritative pnpm log lines for the same measurement.
- **FR-011**: Visual QA selection, Playwright shard assignment, worker configuration, browser dependencies, retries, baselines, reporting and every other QA gate MUST remain unchanged.
- **FR-012**: Tests MUST execute the retention rules against real records and assert the workflow trust boundary, key parity and the absence of fallback restore keys.
- **FR-013**: The change MUST NOT touch `package.json`, `pnpm-lock.yaml`, `playwright.config.ts`, any visual baseline or any protected file.

### Key Entities

- **Canonical cache entry**: a pnpm store or Chromium entry saved by `refs/heads/main`, restorable by every pull request.
- **Cache identity**: `key` plus `version`; the pair the cache service matches on and the only sound proof that a copy is redundant.
- **Retention window**: the age after which a pull-request entry with no default-branch equivalent is released, and after which a CodeQL trap cache is released beyond the newest-N floor.
- **Seeding workflow**: `.github/workflows/cache-seeding.yml`, the only writer of the canonical entries.
- **Pruner**: `.github/scripts/prune-actions-caches.mjs`, the per-id deletion decision module.

## Success Criteria

- The seeding workflow saves exactly the keys the pull-request jobs restore, verified by the existing key expression and path appearing identically in both workflows.
- Redundant entries are removed by id, with each removal confirmed, and the reclaimed byte total is reported.
- The focused and full Vitest suites, the Python checker suites, the type check and `./freebuff-verify.sh` pass.
- The change set is classified as requiring neither Visual QA nor the OpenNext build, because it contains only CI configuration, scripts, tests, Spec Kit artifacts and Memory Bank notes.
- Visual QA, shard assignment, worker count, browser dependencies, baselines, retries and every checker requirement are byte-for-byte unchanged in behaviour.

## Out of Scope

- Changing any QA requirement, threshold, gate, timeout, retry, worker count, shard plan or baseline.
- Caching `.next`, `test-results`, `playwright-report` or visual baselines. These are per-run outputs; caching them could conceal a regression.
- Adding shards, raising workers or changing Playwright projects.
- Deleting the repository's CodeQL or DevSkim configuration, or changing how either scanner is triggered.
- Updating dependencies, `package.json` or `pnpm-lock.yaml`.
- The separate pull-request verification-report timeout defect, which stays a separate task.
