# Feature Specification: Shared Code Formatting Workflow

**Feature Branch**: `spec-309-shared-code-formatting-policy`

**Created**: 2026-12-16

**Status**: Implemented; dedicated governance PR submitted for owner review

**Input**: Owner direction to add one concise Prettier workflow to the shared `AGENTS.md` requirements so the same rule applies to ChatGPT and Freebuff.

## User Scenarios & Testing

### User Story 1 — Both agents apply the same targeted formatting workflow (Priority: P1)

When either agent implements repository code, it formats only the changed or added source/configuration files supported by the existing Prettier configuration, then checks the same explicit paths. The shared instruction is the single source of truth for both agents.

**Why this priority**: Consistent formatting and Tailwind class ordering should happen as part of normal implementation, without requiring a separate owner reminder or creating duplicate agent-specific rules.

**Independent Test**: Inspect the complete `AGENTS.md` and its governance regression test. Confirm the formatting section is within 🟢 SHARED REPOSITORY REQUIREMENTS, both CLI commands are explicit, and the test rejects a misplaced or incomplete rule.

**Acceptance Scenarios**:

1. **Given** ChatGPT or Freebuff changes supported source/configuration files, **when** implementation is complete, **then** the agent runs `pnpm exec prettier --write <paths>` and then `pnpm exec prettier --check <same paths>` using only the exact changed/added paths.
2. **Given** a task changes generated/ignored outputs, lockfiles or unrelated files, **when** formatting runs, **then** those paths are not included and the repository is never formatted wholesale.
3. **Given** formatting completes, **when** the final diff is reviewed, **then** only intended formatting changes remain and no scripts, dependencies, hooks or editor settings have been added for the workflow.

### User Story 2 — Formatting respects each agent's environment and existing tooling (Priority: P1)

An agent that cannot use the formatter or required runtime reports the formatting check as blocked or unverified rather than installing tooling or bypassing repository runtime requirements.

**Why this priority**: The repository already contains Prettier and the Tailwind CSS plugin. This governance change must not expand tooling or weaken runtime restrictions.

**Independent Test**: Verify the rule expressly prohibits installing tooling or bypassing runtime requirements and requires an accurate blocked/unverified report.

**Acceptance Scenarios**:

1. **Given** Prettier or its supported runtime is unavailable, **when** an agent reaches the formatting step, **then** it does not install tooling or bypass the runtime boundary and reports the exact limitation.
2. **Given** the repository's existing formatter configuration, **when** either agent follows the instruction, **then** no additional package, package script, hook or editor configuration is required.

## Edge Cases

- A task changes no supported source/configuration files; no formatter invocation is needed.
- A changed file is generated, ignored, a lockfile or unrelated to the current task; it is excluded from the explicit path list.
- A file type is unsupported by the configured Prettier; it is left unchanged rather than forced through another formatter.
- Prettier or the compatible runtime is unavailable; report formatting as blocked/unverified and preserve the agent's environment restrictions.
- Formatting exposes unrelated differences; review and remove changes outside the assigned scope.

## Requirements

### Functional Requirements

- **FR-001**: `AGENTS.md` MUST contain one concise code-formatting subsection inside 🟢 SHARED REPOSITORY REQUIREMENTS, before the 🔵 FREEBUFF and 🟣 CHATGPT sections.
- **FR-002**: The instruction MUST apply to both agents and MUST NOT be duplicated in either agent-only section.
- **FR-003**: The instruction MUST direct agents to format only changed or added source/configuration files that the repository's configured Prettier supports, using explicit paths.
- **FR-004**: The instruction MUST prescribe `pnpm exec prettier --write <paths>` followed by `pnpm exec prettier --check <same paths>`.
- **FR-005**: Generated/ignored outputs, lockfiles and unrelated paths MUST be excluded; repository-wide formatting is prohibited.
- **FR-006**: Agents MUST review the formatter diff and MUST NOT add scripts, dependencies, hooks or editor configuration for routine formatting.
- **FR-007**: When Prettier or its required runtime is unavailable, agents MUST NOT install tooling or bypass runtime requirements and MUST report formatting as blocked or unverified.
- **FR-008**: The governance regression test MUST verify shared-section placement, the explicit commands, key exclusions and runtime/tooling safeguards.
- **FR-009**: The regression test MUST update the compact-document line budget to the measured 213-line result.
- **FR-010**: Preserve the existing Prettier configuration/dependencies, startup scripts, workflows, protected-file gates, application code and unrelated files.

## Key Entities

- **Shared formatting rule**: The one authoritative instruction in the shared requirements section of `AGENTS.md`.
- **Target path list**: The exact changed/added, supported source/configuration paths passed to both Prettier commands.

## Success Criteria

- **SC-001**: Both agents receive the formatting instruction through the shared 🟢 section; neither agent-only section carries a duplicate rule.
- **SC-002**: Both formatter commands use the same explicit changed-file path list.
- **SC-003**: Generated/ignored outputs, lockfiles and unrelated paths are excluded, and repository-wide formatting is not used.
- **SC-004**: No package, script, hook, editor setting, startup procedure or CI workflow is added or changed.
- **SC-005**: The governance regression test asserts rule placement and required behavior, and the AGENTS.md line budget reflects the actual 213 lines.
- **SC-006**: The dedicated governance PR remains subject to its separate governance and protected-file owner approvals.
