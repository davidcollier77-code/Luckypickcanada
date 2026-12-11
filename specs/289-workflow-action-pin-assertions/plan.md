# Implementation Plan: Workflow action pin assertion refresh

**Branch**: `fix/289-workflow-action-pin-assertions` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/289-workflow-action-pin-assertions/spec.md`

## Summary

Change the workflow action pin regression test from one hard-coded release per action to a strict allowlist of exact upstream SHA/version pairs. The allowlist includes current main's baseline and #2153's in-flight upgrade. The test additionally requires all eligible workflows in the checked branch to use one consistent pin for each managed action.

## Technical Context

**Language/Version**: JavaScript on the repository-required Node.js 26.x runtime.

**Primary Dependencies**: Existing Vitest dependency; no dependency changes.

**Storage**: Repository source files only; no application data or persisted schema.

**Testing**: Focused Vitest test `__tests__/workflow-action-pins.test.js`, the full Vitest suite and the GitHub Application Verification workflow.

**Target Platform**: GitHub Actions on Ubuntu runners.

**Project Type**: Repository regression test / CI governance.

**Performance Goals**: No runtime or production performance impact; one existing unit-test module remains responsible for action pin integrity.

**Constraints**: Accept only the official verified SHA/version pairs; preserve consistent pinning per action, full-SHA validation, checkout trust boundaries, Node.js 26 and pnpm cache checks, and the `pullfrog.yml` exclusion. No workflow YAML or action pin is changed.

**Scale/Scope**: One existing JavaScript test file plus the three required Spec Kit artifacts in this feature directory.

## Constitution Check

- Single source of truth: live workflow references are checked against exact official upstream tag commits. PASS.
- Verify before acting: CI failure logs, main workflow references, #2153's target pins and all five relevant upstream tag refs were inspected. PASS.
- Implementation sequence: specify → plan → tasks → implement. PASS.
- Protected systems: no protected workflow, deployment, security setting, payment, database or secret configuration changes. PASS.
- Resource conservation: no installs, dependencies, builds, deployments or paid services. PASS.

No constitution exception or complexity justification is required.

## Project Structure

### Documentation

```text
specs/289-workflow-action-pin-assertions/
├── spec.md
├── plan.md
└── tasks.md
```

### Source Change

```text
__tests__/workflow-action-pins.test.js
```

**Structure Decision**: Retain one regression test and one Spec Kit feature directory. Do not add another action registry or alter workflow YAML.

## Implementation

1. Replace the single-value setup-node expectation with an allowlist containing the verified v7.1.0 baseline SHA and v7.2.0 upgrade SHA.
2. Add the verified setup-uv v10.4.0 baseline SHA and v10.4.2 upgrade SHA; keep checkout v7.0.1 as its sole allowed pin.
3. Require every eligible reference to match both an allowlisted SHA and its exact release-version comment.
4. Require every managed action's references within one branch to use exactly one of its allowed pins. This permits main and #2153 to be checked independently while rejecting mixed rollouts.
5. Preserve the full-SHA format, privileged workflow checkout trust, Node.js 26 and pnpm cache assertions unchanged.
6. If a reference fails the verified SHA/version lookup, keep the explicit Vitest assertion failure and skip pin-identity construction for that reference so diagnostics do not cascade into a secondary `TypeError`.

## Verification Plan

- Focused Vitest test: must pass on Node.js 26.x with pnpm 10.30.3.
- Application Verification: must pass on the exact PR head; it runs the full unit suite and TypeScript check.
- Spec Kit Task Artifacts and PR Scope Verification: must pass for this single-feature PR.
- Production build and Visual QA: expected to be classified not applicable because only a test file and Spec Kit markdown change; do not claim either ran.
- CodeQL: observe its actual result; do not suppress or relabel a neutral result. The known default-setup configuration warning requires separate repository-security settings investigation.

Local Node/pnpm verification is unavailable in this ChatGPT environment because its runtime does not match the repository's Node.js 26.x requirement. GitHub Actions must provide executable test evidence.

## Risks and Mitigations

| Risk | Mitigation |
|---|---|
| A valid branch pin is not recognized | Keep an explicit exact-SHA/version allowlist for current main and the in-flight update. |
| An unverified SHA is accepted | Match both the full SHA and the exact release-version comment against the allowlist. |
| Workflows are only partially upgraded | Require one consistent allowlisted pin per action across eligible workflows. |
| CodeQL remains neutral | Keep the scanner result visible and track its settings-side resolution separately. |
