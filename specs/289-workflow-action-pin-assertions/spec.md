# Feature Specification: Workflow action pin assertions match verified releases

**Feature Branch**: `fix/289-workflow-action-pin-assertions`

**Created**: 2026-12-11

**Status**: Approved for implementation

**Input**: Owner instruction to repair the failing workflow-action pin regression check without reverting the Dependabot updates or weakening repository verification.

## User Scenarios & Testing

### User Story 1 — CI recognizes current and in-flight verified action pins (Priority: P1)

As the repository owner, I need the workflow action pin regression test to validate exact upstream commits used by the repository, so the test passes on both the current default branch and the open Dependabot update branch without accepting arbitrary or mixed action pins.

**Why this priority**: The current test still requires setup-node v7.1.0 and fails when #2153 correctly changes the workflows to v7.2.0. The default branch has not yet incorporated that update, so the regression guard must recognize both verified branch states during review.

**Independent Test**: Run `__tests__/workflow-action-pins.test.js` with the repository's pinned Node.js 26 and pnpm 10.30.3. Each managed action must use one exact upstream-verified SHA/version pair consistently across eligible workflows.

**Acceptance Scenarios**:

1. **Given** current main uses setup-node v7.1.0 and setup-uv v10.4.0, **When** the regression test runs on main, **Then** those exact verified upstream pins are accepted.
2. **Given** #2153 uses setup-node v7.2.0 and setup-uv v10.4.2, **When** the regression test runs on that PR head, **Then** those exact verified upstream pins are accepted.
3. **Given** a workflow changes an action to an unverified SHA or mismatched release comment, **When** the test runs, **Then** it fails.
4. **Given** workflows use a mixture of the old and upgraded pin for the same action, **When** the test runs, **Then** it fails because one branch must use one consistent pin per action.
5. **Given** the privileged workflow trust checks and setup-node configuration remain unchanged, **When** the test runs, **Then** it continues enforcing trusted checkout refs, Node.js 26 and the pnpm lockfile cache path.

### Edge Cases

- A managed action disappears from all eligible workflows; the test must fail because every allowlisted action must still be used.
- A workflow has a full SHA but a release comment that does not match the verified pair; the test must fail.
- A workflow action uses a shortened or non-hex SHA; the existing fail-closed format check must catch it.
- The `pullfrog.yml` reviewer workflow remains excluded under the existing owner instruction.
- An action's old and new verified pins are mixed within one branch; the consistency assertion must fail.

## Requirements

### Functional Requirements

- **FR-001**: The verified pin allowlist MUST include `actions/checkout` v7.0.1 at its official upstream commit.
- **FR-002**: The verified pin allowlist MUST include both currently deployed `actions/setup-node` v7.1.0 and the #2153 target v7.2.0, each paired with its exact official upstream SHA.
- **FR-003**: The verified pin allowlist MUST include both currently deployed `astral-sh/setup-uv` v10.4.0 and the #2153 target v10.4.2, each paired with its exact official upstream SHA.
- **FR-004**: Every managed action MUST be present in at least one eligible workflow; missing use MUST fail the test.
- **FR-005**: Every reference MUST match an allowlisted SHA and its exact release-version comment.
- **FR-006**: All eligible workflows in a branch MUST use one consistent allowlisted pin per managed action; mixing old and upgraded pins MUST fail.
- **FR-007**: The test MUST preserve full-SHA checks, privileged workflow checkout trust checks, the `pullfrog.yml` exclusion and setup-node's Node.js 26 / pnpm cache assertions.
- **FR-008**: The change MUST update test expectations only; it MUST NOT alter workflow behavior, pins, permissions, triggers, deployment safeguards, dependencies or security scanning configuration.
- **FR-009**: When an action reference does not match a verified SHA/version pair, the test MUST retain the explicit assertion failure and skip identity construction for that reference; it MUST NOT throw a secondary runtime error while reporting the invalid pin.

## Success Criteria

- **SC-001**: The targeted workflow action pin test passes against current main's verified baseline pins.
- **SC-002**: The targeted workflow action pin test also passes against #2153's verified upgraded pins.
- **SC-003**: A deliberately mixed pin state or unknown SHA/version pair fails the regression test.
- **SC-004**: The existing privileged-checkout, Node.js 26 and pnpm cache assertions remain present.
- **SC-005**: The PR changes only the regression test and this feature's three Spec Kit artifacts.
- **SC-006**: An unknown or mismatched action reference fails through the verified-pin assertion without a secondary `TypeError` from identity construction.

## Assumptions and Out of Scope

- The current main and #2153 action pins were verified against official upstream GitHub tag refs on 2026-12-11.
- Node.js 26.x and pnpm 10.30.3 remain the repository's required project runtime and package manager.
- CodeQL's neutral default-setup result is a separate GitHub code-scanning configuration issue; this task will not disable CodeQL, suppress its result or change security coverage.
- No application, dependency, workflow YAML, protected deployment or code-scanning setting is changed.
