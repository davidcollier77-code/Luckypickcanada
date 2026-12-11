# Implementation Plan: Workflow action pin assertion refresh

**Branch**: `fix/289-workflow-action-pin-assertions` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/289-workflow-action-pin-assertions/spec.md`

## Summary

Update the existing workflow action pin regression test so its trusted pin map matches the official upstream releases already used by the repository's workflows: checkout v7.0.1, setup-node v7.2.0 and setup-uv v10.4.2. Preserve all existing SHA, version-comment, privileged-checkout, Node.js 26 and pnpm-cache assertions.

## Technical Context

**Language/Version**: JavaScript, executed on the repository-required Node.js 26.x runtime.

**Primary Dependencies**: Existing Vitest dependency; no dependency changes.

**Storage**: Repository source files only; no application data or persisted schema.

**Testing**: Focused Vitest test `__tests__/workflow-action-pins.test.js`, followed by the full Vitest suite and the existing GitHub Application Verification workflow.

**Target Platform**: GitHub Actions on Ubuntu runners.

**Project Type**: Next.js repository test / CI governance.

**Performance Goals**: No runtime or production performance impact; one small test module remains responsible for pin integrity.

**Constraints**: Preserve the full immutable SHA pins, accurate release comments, trusted checkout boundaries, Node.js 26 selection, pnpm cache path, and the exclusion of `pullfrog.yml`. Production build and visual output are unaffected.

**Scale/Scope**: One existing JavaScript test file plus the three required Spec Kit artifacts in this feature directory.

## Constitution Check

- Single source of truth: the live workflow files and verified upstream tag refs determine the expected pins. PASS.
- Verify before acting: the stale test expectation and current workflow values were checked against PR #2153's failed CI log and the live GitHub files. PASS.
- Implementation sequence: specify → plan → tasks → implement. PASS.
- Protected systems: no protected workflow, deployment, security, payment, database or secret configuration changes. PASS.
- Resource conservation: no installs, new dependencies, build, deployment or paid service use. PASS.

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

**Structure Decision**: Keep the repair inside the existing test and one Spec Kit feature directory. Do not add a second pin registry or alter workflow YAML.

## Implementation

1. Replace the stale setup-node v7.1.0 expected SHA/version with the already-verified v7.2.0 commit.
2. Add setup-uv v10.4.2 to the same verified pin map using its official upstream tag commit.
3. Keep checkout v7.0.1 unchanged and preserve the existing checks that every declared pin is used, each SHA is 40 hexadecimal characters, and each comment is a valid release version.
4. Preserve the existing privileged-workflow checkout checks, setup-node Node.js 26 and pnpm lockfile-cache checks, and the reviewer-workflow exclusion.
5. Review the complete four-file diff. Run the focused Vitest test and rely on the PR's Application Verification workflow for full-suite proof.

## Verification Plan

- Focused Vitest test: must pass on Node.js 26.x with pnpm 10.30.3.
- Application Verification: must pass on the exact PR head; it runs the full unit suite and TypeScript check.
- Spec Kit Task Artifacts and PR Scope Verification: must pass for this single-feature PR.
- Production build and Visual QA: expected to be classified not applicable because only a test file and Spec Kit markdown change; do not claim either ran.
- CodeQL: observe the real check result. Do not suppress or relabel a neutral result. The known default-setup configuration warning requires separate repository-security settings investigation.

Local Node/pnpm verification is unavailable in this ChatGPT environment because its Node.js runtime does not match the repository's Node.js 26.x requirement. GitHub Actions must provide the executable test evidence.

## Risks and Mitigations

| Risk | Mitigation |
|---|---|
| An old expected pin remains in the regression map | Assert the live verified SHA and release comment for each of the three actions. |
| A declared action is no longer used | Keep the existing set-equality assertion. |
| Security trust assertions are accidentally weakened | Do not edit any existing trust logic or privileged workflow inputs. |
| CodeQL remains neutral | Keep the scanner result visible and track its settings-side resolution separately. |
