# Implementation Plan: Shared Code Formatting Workflow

**Branch**: `spec-309-shared-code-formatting-policy` | **Date**: 2026-12-16 | **Spec**: [spec.md](spec.md)

**Input**: [Feature specification](spec.md)

## Summary

Add one compact formatting rule to the shared 🟢 section of `AGENTS.md`. It will direct both agents to run the configured Prettier CLI against only changed/added supported source and configuration files, check the same explicit paths, review the diff, and preserve runtime/tooling restrictions. Extend the existing governance regression test and update the task pointer and focused Memory Bank records. No package, startup, application, CI or protection changes are needed.

## Technical Context

**Language/Version**: Markdown governance and JavaScript/Vitest regression test; repository project runtime Node.js 26.x.

**Primary Dependencies**: Existing `prettier@3.10.3` and `prettier-plugin-tailwindcss@0.8.1` development dependencies; existing `.prettierrc.json` and `.prettierignore`. No new dependencies.

**Storage**: GitHub repository files and existing Spec Kit/Memory Bank records; no application data.

**Testing**: `__tests__/agent-governance-single-source.test.js`; dedicated AGENTS.md protection classifier and workflow; Spec Kit task-artifact gate; PR Scope Verification; Protected File Changes; six-category PR Verification Report. Local repository execution is unavailable in this ChatGPT workspace because the startup preflight does not meet the repository's Node.js 26.x project-runtime requirement. GitHub Actions is the authorized execution environment for PR checks.

**Target Platform**: GitHub repository and existing GitHub Actions workflows.

**Project Type**: Shared repository governance and regression coverage.

**Constraints**:
- The formatting rule belongs only in 🟢 SHARED REPOSITORY REQUIREMENTS. Do not duplicate it in 🔵 Freebuff-only or 🟣 ChatGPT-only sections.
- Use the existing Prettier setup; do not add package scripts, dependencies, hooks, editor settings or another formatter.
- Do not change either startup script, package manifests/lockfile, Prettier config/ignore, `.docs/`, QA or protected-file workflows, protection scripts, application source, styles, assets or runtime configuration.
- Keep the change in one dedicated AGENTS.md governance PR with exactly one Spec Kit feature directory.
- Preserve the independent `/approve-governance <digest>` and `/approve-protected-files <digest>` owner approval gates. Never post an owner approval command on the owner's behalf.

**Scale/Scope**: One shared AGENTS.md subsection, focused governance-test assertions and line-budget update, one Spec Kit feature record, the active feature pointer, and focused Memory Bank updates.

## Constitution Check

- **Single source of truth**: PASS — the shared rule is in AGENTS.md; it is not copied into Memory Bank or agent-specific instructions.
- **Verify before acting**: PASS — current AGENTS.md, Spec Kit workflow/templates, Prettier config, governance test, protection/scope workflows and PR requirements were inspected.
- **Implementation sequence**: PASS — specify, plan, tasks and implement are recorded in order under Spec 309.
- **Protect core systems**: PASS — no application, payment, database, authentication, deployment, secret or production configuration changes.
- **Resource conservation**: PASS — existing formatter only; no dependencies, hooks, scripts or paid services added.
- **QA integrity**: PASS — no checker, workflow, scope rule or approval gate is weakened; PR-triggered checks remain pending until GitHub runs them.

## Design and QA Findings

1. `AGENTS.md` explicitly separates shared 🟢 requirements from 🔵 Freebuff-only and 🟣 ChatGPT-only rules. A subsection nested in the shared section automatically applies to both and avoids duplicate agent-specific rules.
2. The existing formatter is configured at the repository root with single quotes and `prettier-plugin-tailwindcss` using `./app/globals.css`. The exact CLI is therefore `pnpm exec prettier`; no package script is required.
3. `__tests__/agent-governance-single-source.test.js` already tests shared-section boundaries and enforces a 207-line ceiling. The new subsection adds six lines, so the regression budget must be updated to the measured 213 lines and the test must assert the subsection remains inside the shared block and contains the write/check commands and safeguards.
4. `.github/scripts/agents_md_protection.py` allows a dedicated governance PR containing AGENTS.md, its existing governance test, one Spec Kit feature record and Memory Bank records. Any application/dependency/workflow paths remain disallowed.
5. PR Scope Verification classifies AGENTS.md and the governance test as governance paths and requires a separate owner `/approve-governance <digest>` comment. The Protected File Changes workflow independently protects AGENTS.md and requires the exact owner `/approve-protected-files <digest>` command plus the PR declaration.
6. No visual/application paths or screenshot baselines are changed. Visual QA is not required by path classification; no manual browser evidence or build claim will be supplied. Application Verification and the applicable governance/protection/report workflows remain PR-triggered.
7. The Spec Kit task gate requires exactly one changed `specs/<feature>/` directory containing non-empty `spec.md`, `plan.md` and `tasks.md`; this plan uses `specs/309-shared-code-formatting-policy/`.
8. Memory Bank health review: all four core files were read. The Prettier technical configuration is already documented in `techContext.md`; the old active-task header is stale because Spec 308 is merged as PR #2188, so only `activeContext.md` and `progress.md` are updated. `projectBrief.md` and `techContext.md` remain unchanged. The four Memory Bank files contain no binary assets; the Spec Kit tree's existing evidence collection was measured at 69 raster images (83,076,577 bytes), with one identical-SHA pair in Spec 265. No evidence is added or removed, and the known historical `artifacts/` references are retained because they explain the earlier removal of that directory.

## Project Structure

- `AGENTS.md` — one shared code-formatting subsection; no agent-only duplication.
- `__tests__/agent-governance-single-source.test.js` — shared placement, command, scope and compact line-budget assertions.
- `.specify/feature.json` — current task pointer to Spec 309.
- `memory-bank/activeContext.md` — current task, branch and verification boundary.
- `memory-bank/progress.md` — durable governance milestone and merged Spec 308 status.
- `specs/309-shared-code-formatting-policy/spec.md`, `plan.md`, `tasks.md`, `checklists/requirements.md` — complete Spec Kit record.

## Complexity Tracking

No new system, dependency, formatter, workflow, checker or runtime mechanism is introduced. The implementation reuses the existing Prettier CLI and governance regression test.
