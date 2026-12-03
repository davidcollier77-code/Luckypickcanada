# Feature Specification: Lightweight Pre-Submission Verification

**Feature Branch**: `259-lightweight-pre-submit-verification`

**Created**: 2026-12-03

**Status**: Implemented

**Input**: User direction to reduce repeated heavyweight local verification in Freebuff Cloud while preserving the full verification suite, all GitHub Actions checks, and the existing governance approvals.

## User Scenarios & Testing

### User Story 1 — Routine lightweight pre-submission check (Priority: P1)

A contributor preparing a pull request needs a fast local check that catches patch hygiene, missing or malformed Spec Kit task artifacts, and QA checker regressions without provisioning project dependencies or running a full application build.

**Why this priority**: The existing full local verification sequence duplicates substantial work already executed by pull-request workflows and consumes unnecessary resources in the agent workspace.

**Independent Test**: Run `./freebuff-verify.sh --pre-submit` in a Git working tree with Git and Python 3 available; verify it runs whitespace checks, the current Spec Kit task gate and all Python QA-checker regression modules, and exits nonzero on a failure.

**Acceptance Scenarios**:

1. **Given** a valid task branch with Git and Python 3, **When** `--pre-submit` runs, **Then** it completes the lightweight checks without invoking dependency installation, Node.js, pnpm, TypeScript, Vitest or a build.
2. **Given** a whitespace error, failed Spec Kit gate or failed Python checker test, **When** `--pre-submit` runs, **Then** it exits nonzero and does not report success.

### User Story 2 — Full local verification remains available (Priority: P1)

A contributor diagnosing a failure or deliberately validating the complete local build still needs the existing comprehensive verification path.

**Why this priority**: Introducing a fast path must not remove or silently change the previously available checks.

**Independent Test**: Confirm both the no-argument invocation and `--full` select the unchanged legacy verification body.

**Acceptance Scenarios**:

1. **Given** no command-line argument or `--full`, **When** the script runs, **Then** it preserves the frozen install, Spec Kit regression tests and gate, all Python checker tests, TypeScript, full Vitest suite, Next.js build, 495 MiB size check and refresh-docs tests.
2. **Given** an unsupported option or more than one argument, **When** the script runs, **Then** it prints usage and exits with status 2.

### Edge Cases

- Git or Python 3 is missing: the lightweight mode fails with a clear prerequisite error.
- The Spec Kit task verifier cannot establish the comparison base: its existing fail-closed result is preserved.
- Any Python QA checker regression fails: the lightweight mode stops before reporting success.
- The pull-request change affects build or rendered output: the trusted GitHub classifiers continue to require the relevant OpenNext or Playwright checks.

## Requirements

### Functional Requirements

- **FR-001**: The verification script MUST provide an explicit `--pre-submit` mode for routine local checks.
- **FR-002**: The lightweight mode MUST run staged and unstaged `git diff --check`, `scripts/verify-speckit-task.sh`, and all Python `test_*.py` QA-checker modules under `.github/scripts`.
- **FR-003**: The lightweight mode MUST NOT install dependencies or invoke Node.js, npm, pnpm, TypeScript, the full Vitest suite, a Next.js build or a local build-size scan.
- **FR-004**: No-argument invocation and `--full` MUST preserve the original full verification path; invalid arguments MUST fail with usage and status 2.
- **FR-005**: `AGENTS.md` and `PR_SUBMISSION.md` MUST distinguish routine local checks from verification owned by GitHub Actions.
- **FR-006**: Existing PR workflows, check names, classifiers, approvals, test scope, build limits and merge safeguards MUST remain unchanged.

## Success Criteria

- **SC-001**: The `--pre-submit` path completes using only Bash, Git and Python 3, with no dependency bootstrap or application build.
- **SC-002**: The full legacy verification body remains available by default and through `--full`.
- **SC-003**: Repository instructions consistently designate `--pre-submit` as the routine local command and do not require the full local suite for every PR.
- **SC-004**: Existing GitHub Actions workflows remain byte-for-byte unchanged and continue to own their current per-PR checks.
- **SC-005**: A governance regression test protects both the lightweight/full distinction and the unchanged CI responsibilities.

## Assumptions

- The routine local path should retain useful checks that are cheap and independent of the project dependency installation.
- GitHub Actions remains the authoritative execution environment for its existing Node.js 26, full application, OpenNext and browser verification.
- A check that a trusted classifier determines is not applicable remains explicitly not applicable; this change does not redefine those classifiers.
- No dependency, application source, production asset, deployment configuration or workflow change is required.
