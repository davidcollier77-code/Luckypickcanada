# Feature Specification: Lucky Meter Review Guardrails

**Feature Branch**: `274-lucky-meter-review-guardrails`

**Created**: 2026-12-05

**Status**: Implemented; current-head CI verification pending

**Input**: Owner authorization to fully repair PR #2130, including the Pullfrog finding that the Lucky Meter tier-contract check described distinct rendering gates as though they were one upper-tier-only rule.

## Scope

Keep the two focused Markdown reviewer checks introduced by PR #2130:

1. `.agents/checks/lucky-meter-tier-contract.md` checks the source-level shader, material and audio tier contracts for `meter-scene.js`, `materials.js` and `LuckyMeterStage.jsx`.
2. `.agents/checks/workbench-shares-production-values.md` checks that the Creative Workbench reuses production exports and that production code does not depend on Workbench-only modules.

Correct the first check so it distinguishes the three actual boundaries: shader detail (full on high and balanced, reduced on constrained), physical transmission/clear-coat (high only), and sound reactivity (high only with reduced motion off). Retain the Workbench parity check after reviewing its claims and file patterns.

This is repository reviewer guidance only. No application source, tests, workflows, dependencies, public assets, runtime behaviour, rendering, visuals, sound or user-facing copy are changed.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Review the real tier contract accurately (Priority: P1)

As a reviewer of a Lucky Meter change, I need the review guidance to identify the correct gate for each rendering path so that valid balanced-tier shader detail is not reported as a high-only leak and constrained-tier shader regressions are not missed.

**Why this priority**: Incorrect reviewer guidance creates both false positives and false negatives on future Lucky Meter changes.

**Independent Test**: Compare the check's tier matrix and named reduced shader paths with the live `materials.js` and `meter-scene.js` implementations.

**Acceptance Scenarios**:

1. **Given** a high or balanced scene, **When** `shaderDetail` is resolved, **Then** the guidance identifies the full shader source as correct for both tiers.
2. **Given** a constrained scene, **When** the fill, chamber-glass and vessel-crystal programs are reviewed, **Then** the guidance requires the specific expensive paths to be absent from the corresponding reduced source, not merely disabled by uniforms.
3. **Given** a material or audio-reactivity change, **When** its tier gate is reviewed, **Then** transmission/clear-coat are treated as high-only and sound reactivity is treated as high-only with reduced motion off.
4. **Given** another sheen effect such as the vessel liquid-surface sheen, **When** it is reviewed, **Then** it is not incorrectly assumed to share the chamber-glass shader gate.

### User Story 2 — Keep Workbench and production values aligned (Priority: P1)

As a reviewer of a Lucky Meter or Creative Workbench change, I need the parity check to direct reviewers to the production exports and component-specific finish families, preventing copied constants and reversed dependency direction.

**Why this priority**: Workbench previews are only trustworthy when they evaluate the same authored values and material families as production.

**Independent Test**: Compare the check's named exports, modules and path patterns with the live Lucky Meter, material-library and Workbench modules.

**Acceptance Scenarios**:

1. **Given** a Workbench preview or replica repeats a production tunable, **When** the change is reviewed, **Then** the guidance requires importing the production export rather than keeping a copy.
2. **Given** a production surface has a component-specific finish role, **When** its material is reviewed, **Then** the guidance requires that component's finish family rather than another component's material.
3. **Given** a production-reachable module imports a Workbench-only module, **When** the dependency is reviewed, **Then** the guidance identifies the reversed dependency direction.

### Edge Cases

- The high tier with reduced motion enabled must not be described as sound-reactive.
- Balanced is a full-shader-detail tier, but it is not a transmission/clear-coat or sound-reactivity tier.
- Constrained reduced sources omit specific shader paths; other visually similar mesh/material effects must be assessed on their own implementation.
- File patterns must remain scoped to the listed Lucky Meter and Workbench modules rather than expanding to unrelated application areas.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The tier-contract check MUST distinguish shader-detail, material transmission/clear-coat and sound-reactivity gates.
- **FR-002**: The tier-contract check MUST state that shader detail is full on high and balanced and reduced only on constrained.
- **FR-003**: The tier-contract check MUST identify the specific source-level paths omitted by the constrained fill, chamber-glass and vessel-crystal shaders, without claiming every sheen effect shares the same gate.
- **FR-004**: The tier-contract check MUST preserve the requirement that tier-specific uniforms are created and written only when the selected program declares them.
- **FR-005**: The tier-contract check MUST state that physical transmission and wheel clear-coat are high-only and that sound reactivity requires high tier with reduced motion off.
- **FR-006**: The Workbench parity check MUST direct reviewers to production exports for copied tunables, component-specific finish families for production surfaces, and one-way Workbench-to-production dependencies.
- **FR-007**: The two checks MUST remain focused on their intended file patterns and MUST NOT add a second reviewer system or modify application runtime behaviour.
- **FR-008**: The PR MUST carry its required Spec Kit artifacts and an exact QA scope declaration covering every changed path.

## Success Criteria *(mandatory)*

- **SC-001**: The tier-contract document describes all three gate boundaries without the inaccurate blanket “upper tiers only” statement.
- **SC-002**: A balanced-tier full shader source is not incorrectly classified as a tier-contract violation.
- **SC-003**: The constrained shader omissions, high-only material paths and reduced-motion-aware audio gate are all explicitly documented.
- **SC-004**: The Workbench parity check remains unchanged after review and retains its intended file patterns and production-value requirements.
- **SC-005**: The final PR diff contains only the two reviewer checks and the three required Spec Kit artifacts; no application/runtime files, dependencies, workflows, assets or test baselines change.

## Key Entities

- **Quality tier**: The resolved `high`, `balanced` or `constrained` scene profile.
- **Shader detail**: The shared `full` or `reduced` source selection exposed through `materials.capabilities.shaderDetail`.
- **Reviewer check**: A scoped Markdown rule file under `.agents/checks/` that supplies advisory review guidance.

## Assumptions

- The live repository implementation is authoritative for rendering gates; the review documents must follow it rather than redefine it.
- The checks remain advisory reviewer guidance and do not replace required GitHub Actions verification.
- The existing Workbench parity check is retained because its specific single-source-of-truth requirements are supported by the current code reviewed for this PR.
