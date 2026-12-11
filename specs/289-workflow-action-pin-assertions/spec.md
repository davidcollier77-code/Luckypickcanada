# Feature Specification: Workflow action pin assertions match verified releases

**Feature Branch**: `fix/289-workflow-action-pin-assertions`

**Created**: 2026-12-11

**Status**: Approved for implementation

**Input**: Owner instruction to repair the failing workflow-action pin regression check without reverting the Dependabot updates or weakening repository verification.

## User Scenarios & Testing

### User Story 1 — CI recognizes the repository's current verified action pins (Priority: P1)

As the repository owner, I need the workflow action pin regression test to assert the releases actually used by the workflows, so that a legitimate action update does not fail because the test still expects an older commit.

**Why this priority**: The stale expectation currently fails the full unit suite and causes the updater-scheduler governance verification to stop before its remaining checks. The regression test must track the verified release pins, not force workflows back to outdated versions.

**Independent Test**: Run `__tests__/workflow-action-pins.test.js` with the repository's pinned Node.js 26 and pnpm 10.30.3. The test must validate the three configured action pins against the exact SHA and release comment used in eligible workflow files.

**Acceptance Scenarios**:

1. **Given** the current workflow files use checkout v7.0.1, setup-node v7.2.0 and setup-uv v10.4.2, **When** the workflow action pin test runs, **Then** each reference matches its verified upstream commit SHA and release-version comment.
2. **Given** any eligible workflow changes one of those pins without updating the verified expectation, **When** the test runs, **Then** it fails with the affected workflow and action identified.
3. **Given** the privileged workflow trust checks and setup-node configuration remain unchanged, **When** the test runs, **Then** it still enforces trusted checkout refs, Node.js 26 and the pnpm lockfile cache path.

### Edge Cases

- A configured action disappears from all eligible workflows; the test must still fail because every verified pin must be exercised.
- A workflow uses a tag comment with a mismatched SHA; the test must fail even if the comment looks current.
- An action reference is not a full 40-character SHA or lacks a valid release comment; the existing fail-closed check must continue to catch it.
- The `pullfrog.yml` reviewer workflow remains excluded under the existing owner instruction.
- The setup-node Node.js 26 and pnpm cache contract remains unchanged.

## Requirements

### Functional Requirements

- **FR-001**: The verified pin map MUST assert `actions/checkout` v7.0.1 at its existing verified full commit SHA.
- **FR-002**: The verified pin map MUST assert `actions/setup-node` v7.2.0 at upstream commit `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce`.
- **FR-003**: The verified pin map MUST assert `astral-sh/setup-uv` v10.4.2 at upstream commit `36300bab3f61b84e19f32b6bd26b7897f3c7e951`.
- **FR-004**: Each verified action MUST be present in at least one eligible workflow; missing use MUST fail the test.
- **FR-005**: The test MUST retain the full-SHA and trailing release-comment checks for all eligible action references.
- **FR-006**: The test MUST preserve privileged workflow checkout trust checks, the `pullfrog.yml` exclusion and setup-node's Node.js 26 / pnpm cache assertions.
- **FR-007**: The change MUST update test expectations only; it MUST NOT alter workflow behavior, pins, permissions, triggers, deployment safeguards, dependencies or security scanning configuration.

## Success Criteria

- **SC-001**: The targeted workflow action pin test passes against the repository's current workflow references.
- **SC-002**: The full Application Verification unit suite passes with no stale setup-node expectation.
- **SC-003**: The existing trust-boundary, Node.js 26 and pnpm cache assertions remain present and enforce their existing contracts.
- **SC-004**: The PR changes only the workflow pin regression test and this feature's three Spec Kit artifacts.

## Assumptions and Out of Scope

- The current release commits have been checked against the official upstream GitHub tag refs.
- Node.js 26.x and pnpm 10.30.3 remain the repository's required project runtime and package manager.
- CodeQL's neutral default-setup result is a separate GitHub code-scanning configuration issue; this task will not disable CodeQL, suppress its result or change security coverage.
- No application, dependency, workflow YAML, protected deployment or code-scanning setting is changed.
