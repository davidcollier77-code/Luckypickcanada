# Implementation Plan: Restore the React Best-Practices Source

**Branch**: chatgpt/305-react-best-practices-source-repair | **Date**: 2026-12-15 | **Spec**: spec.md

**Input**: Feature specification from specs/305-react-best-practices-source-repair/spec.md

## Summary

Correct the retired AGENTS.md source URL to the verified full REFERENCE.md source, and align the active attribution record. The current 108,212-byte local snapshot already has the same Git blob SHA and exact content as the upstream REFERENCE.md, so the snapshot is preserved. The updater and its safeguards remain unchanged.

## Technical Context

**Language/Version**: JSON and Markdown; repository project runtime is Node.js 26.x.

**Primary Dependencies**: None added or changed.

**Storage**: Existing .docs/manifest.json source registry and .docs/AGENT_SKILL_ATTRIBUTION.md provenance record.

**Testing**: Parse the manifest, assert the exact source ID/type/URL/inventory/groups, compare the semantic manifest before and after, verify attribution, and compare the upstream full reference with the existing snapshot. The PR's Application Verification runs the existing updater regression suite. The next normal post-merge refresh is the end-to-end check.

**Target Platform**: Existing GitHub Actions documentation-refresh workflow.

**Project Type**: Documentation source registry and provenance metadata.

**Performance Goals**: No application runtime or production performance change.

**Constraints**:
- Preserve the existing 108,212-byte generated snapshot; do not re-download or rewrite it in this PR.
- Change only the targeted URL in the manifest and its corresponding path in the attribution record, plus the active Spec Kit pointer and this feature's task artifacts.
- Preserve inventory, both group memberships and ordering, all other sources, githubShas and lastUpdated.
- Do not edit scripts/refresh-docs.js, scripts/test-refresh-docs.js, workflow schedules, dependencies, application code or deployment configuration.
- Preserve all retry, validation, integrity, reporting and snapshot-protection behaviour.
- The owner has authorized the source/provenance correction; .docs generated snapshots remain untouched.
- Do not manually trigger the scheduled refresh or merge this PR.

**Scale/Scope**: One upstream URL value, one matching provenance path, one active Spec Kit feature pointer and five concise feature artifacts.

## Constitution Check

- **Single source of truth**: PASS — .docs/manifest.json remains authoritative for updater source mapping.
- **Verify before acting**: PASS — live upstream file and current snapshot were fetched and their content and Git blob SHA compared.
- **Required sequence**: PASS — specify, plan and tasks artifacts prepared before implementation; implementation is limited to the two metadata values and active feature pointer.
- **Protected systems**: PASS — no payment, authentication, database, secret, deployment or protected workflow/script path is changed.
- **Resource conservation**: PASS — no package, dependency, service or binary is added; current snapshot is not duplicated.
- **Documentation boundary**: PASS — only owner-authorized source/provenance metadata changes; the generated snapshot is preserved.

## Phase 0: Research

Completed. The configured AGENTS.md URL returns HTTP 404. The official REFERENCE.md source returns the complete guide and exactly matches the checked-in local snapshot at Git blob SHA 4e340a50684a8e7811d5bfa4df48bd9989d0fd87. See research.md.

## Phase 1: Implementation

1. Replace only the React best-practices URL in .docs/manifest.json.
2. Replace the matching active source path in .docs/AGENT_SKILL_ATTRIBUTION.md.
3. Point .specify/feature.json to specs/305-react-best-practices-source-repair.
4. Add spec.md, research.md, plan.md, tasks.md and checklists/requirements.md.
5. Review the full diff and confirm exact source, metadata, path and scope boundaries.
6. Leave the existing generated snapshot and updater implementation untouched.

## Checker and Verification Review

- **Spec Kit Gate** — .github/workflows/spec-kit-gate.yml runs on every PR to main. It requires the three core spec.md, plan.md and tasks.md artifacts and tests its own gate. All three are in this PR.
- **PR Scope Verification** — .github/workflows/pr-scope-verification.yml compares the exact paths and file purposes in the PR declaration with GitHub's changed-file list and reviews the diff. The declaration will list every path exactly.
- **Protected File Changes** — .github/workflows/protected-files.yml protects AGENTS.md, the refresh workflow and updater implementation among other paths. None are changed; no protected-file approval is applicable.
- **Application Verification** — .github/workflows/visual-qa.yml always runs the application verification job, including the existing updater regression tests and TypeScript checks. The workflow installs Node.js 26 and pnpm 10.30.3; its result is pending after PR creation.
- **Visual QA** — .github/workflows/visual-qa.yml classifies documentation and Spec Kit changes as non-visual. This PR declares visual_impact false, and no screenshot baseline changes are included. The trusted classifier remains authoritative.
- **OpenNext/Build validation** — .github/workflows/validate-open-next-repair.yml computes build applicability from changed paths. This PR changes only documentation metadata and Spec Kit records; the automated classification remains authoritative.
- **Verification Integrity** — .github/workflows/verification-integrity.yml audits the current PR-head evidence and applicability.
- **PR Verification Report** — .github/workflows/pr-verification-report.yml publishes the six-category report for the current head SHA after applicable checks settle.
- **Documentation Refresh** — .github/workflows/refresh-docs.yml runs on its normal schedule or manual dispatch, not on PR creation. It intentionally fails on download or integrity errors. The first normal post-merge refresh is the end-to-end source check.

## Local Verification and Runtime

The ChatGPT Library startup preflight ran. The available ChatGPT runtime is Node.js 22.16.0; the repository requires Node.js 26.x and pnpm 10.30.3. Under the owner-provided ChatGPT setup restriction, repository shell scripts and project tests/builds were not run. Pure source inspection and GitHub/API verification were completed. Application Verification and all PR-triggered checks remain pending in GitHub Actions. The production build size was not measured in this environment; no application or build input is changed.

## Project Structure

    .docs/manifest.json
    .docs/AGENT_SKILL_ATTRIBUTION.md
    .specify/feature.json
    specs/305-react-best-practices-source-repair/
      spec.md
      research.md
      plan.md
      tasks.md
      checklists/requirements.md

**Structure Decision**: Documentation metadata correction. No runtime code, new dependency, application component, test implementation or deployment structure is required.

## Complexity Tracking

No constitution violations, new dependencies or additional systems.
