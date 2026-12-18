# Feature Specification: Exclude the two reviewed Spec Kit verification scripts from Visual QA

**Feature Branch**: `317-visual-qa-speckit-classification`

**Created**: 2026-12-18

**Status**: Implemented; verification pending

**Input**: User request: stop Visual QA from running for Spec Kit-only maintenance changes, without weakening browser coverage for application or unknown script changes.

## User Scenarios & Testing

### User Story 1 - Spec Kit-only maintenance does not launch browser QA (Priority: P1)

A maintainer changes the repository's Spec Kit task verifier or its isolated regression test. Those two scripts inspect Git/task artifacts and temporary test repositories; they do not render the application. The PR should therefore use the normal application and governance checks without spending time on Chromium, Playwright shards or the cinematic suite.

**Why this priority**: This is the specific repeated false-positive causing unnecessary 25-minute browser jobs for documentation/governance-only maintenance.

**Independent Test**: Feed either exact script path to the visual-change classifier and verify it returns `visual_required=false`.

**Acceptance Scenarios**:

1. **Given** a change limited to `scripts/verify-speckit-task.sh`, **When** the visual-change classifier evaluates the PR, **Then** it reports `visual_required=false`.
2. **Given** a change limited to `scripts/test-verify-speckit-task.sh`, **When** the visual-change classifier evaluates the PR, **Then** it reports `visual_required=false`.
3. **Given** a Spec Kit-only change including these scripts, Spec Kit artifacts and the active feature pointer, **When** the classifier evaluates the PR, **Then** browser QA is not required.

### User Story 2 - Real rendering changes and unknown scripts remain protected (Priority: P1)

A maintainer changes either reviewed Spec Kit script together with application UI, or changes any other script under `scripts/**`. The real rendering change must still run browser QA, and unknown scripts must remain fail-closed.

**Why this priority**: The optimization must not create a general exemption that could conceal a visual regression.

**Independent Test**: Combine each exact path with a rendering path and separately test unlisted `scripts/**` paths. The classifier must require Visual QA in both cases.

**Acceptance Scenarios**:

1. **Given** one of the two exact Spec Kit paths plus a component or stylesheet change, **When** the classifier runs, **Then** it reports `visual_required=true`.
2. **Given** an unrelated script such as `scripts/measure-performance.mjs`, **When** the classifier runs, **Then** it reports `visual_required=true`.
3. **Given** a rendering path and either exact Spec Kit path, **When** the spec selector runs, **Then** the Spec Kit path is ignored while the mapped visual coverage remains selected.

## Edge Cases

- A mixed PR containing both Spec Kit maintenance and a UI change must still require Visual QA.
- An unknown script, including a new task-verifier-like filename, must remain fail-closed.
- If the selector is invoked with only known non-rendering paths, its existing all-spec fallback must remain unchanged; the workflow's classifier is the authority that skips the browser jobs for a proven non-rendering PR.
- The two known paths must be exact matches; no directory, suffix or filename-pattern exemption is introduced.

## Requirements

### Functional Requirements

- **FR-001**: The Bash visual-change classifier MUST classify `scripts/verify-speckit-task.sh` as non-rendering.
- **FR-002**: The Bash visual-change classifier MUST classify `scripts/test-verify-speckit-task.sh` as non-rendering.
- **FR-003**: The JavaScript visual-spec selector MUST recognize those same two exact paths as non-rendering when a rendering path is also present.
- **FR-004**: Every other unrecognized `scripts/**` path MUST retain the current fail-closed behavior.
- **FR-005**: A rendering path in the same PR MUST continue to make Visual QA required and retain its mapped test coverage.
- **FR-006**: The selector's existing all-non-rendering fallback MUST remain unchanged.
- **FR-007**: No Playwright project, worker count, shard count, baseline, browser installation, workflow timeout or UI behavior may change.

## Success Criteria

### Measurable Outcomes

- **SC-001**: Each of the two exact Spec Kit script paths independently returns `visual_required=false`.
- **SC-002**: An unlisted `scripts/**` path and either known path combined with a UI change return `visual_required=true`.
- **SC-003**: Mixed UI-plus-Spec-Kit selection matches the same visual subset as the UI path alone; the cinematic requirement is unchanged.
- **SC-004**: When the selector is directly given only non-rendering paths, it continues to return the full suite as its fail-closed fallback.

## Assumptions

- The two named scripts are the only Spec Kit-specific scripts under `scripts/` whose purpose has been reviewed and shown not to render application output.
- Existing unit and PR workflows remain authoritative; no new dependencies, runner changes or additional browser tooling are needed.
- This maintenance change is not a reason to skip Application Verification, Spec Kit Gate, scope/protected-file verification, integrity reporting or dependency health checks.
