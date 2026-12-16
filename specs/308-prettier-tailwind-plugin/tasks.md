---
description: "Tasks for installing and configuring Prettier and the official Tailwind CSS Prettier plugin"
---

# Tasks: Prettier and Tailwind CSS Prettier plugin

**Input**: Design documents from `/specs/308-prettier-tailwind-plugin/`

**Prerequisites**: `spec.md` and `plan.md`.

**Tests**: Required for the formatter integration itself. A temporary TSX fixture proves Tailwind class sorting with the project entry point, stylesheet resolution and second-pass idempotence; the repository's existing QA and Visual QA checks remain authoritative.

## Phase 1: Specify, inspect and plan

- [x] T001 Read the repository governance, PR submission requirements, documentation manifest and four Memory Bank files; identify the task groups and reference documents used.
- [x] T002 Inspect `package.json`, `pnpm-lock.yaml`, the Tailwind CSS version, `postcss.config.cjs`, `app/layout.js` and `app/globals.css`; confirm `./app/globals.css` is the Tailwind CSS v4 entry point.
- [x] T003 Verify `prettier@3.10.3` and `prettier-plugin-tailwindcss@0.8.1` against current npm metadata, including peer and engine compatibility; inspect open PRs and local branches for duplicates.
- [x] T004 Complete the Spec Kit specify, plan and tasks artifacts under `specs/308-prettier-tailwind-plugin/`, including the requirements checklist, and persist the active feature pointer.

## Phase 2: Implement

- [x] T005 Install `prettier@3.10.3` and `prettier-plugin-tailwindcss@0.8.1` as exact-pinned `devDependencies` with the repository's pnpm version; update `package.json` and `pnpm-lock.yaml` consistently without production dependencies, overrides, unrelated packages or script changes.
- [x] T006 Create root `.prettierrc.json` with `singleQuote` enabled, `prettier-plugin-tailwindcss` registered last in the plugin array and `tailwindStylesheet` set to `./app/globals.css`.
- [x] T007 Create a minimal root `.prettierignore` excluding `pnpm-lock.yaml` and relevant generated build, coverage and test-output artifacts while respecting existing `.gitignore` exclusions.
- [x] T008 Verify integration with a temporary TSX fixture containing unsorted Tailwind classes: confirm sorting using the project's Tailwind configuration, confirm the CSS entry point resolves, confirm a second formatting pass makes no changes, then remove the fixture.
- [x] T009 Update Memory Bank `activeContext.md`, `techContext.md` and `progress.md` with the task state and durable technical facts, and report the health check of all four core files.

## Phase 3: Verify and submit

- [x] T010 Validate `package.json`, `pnpm-lock.yaml` and `.prettierrc.json`: exact development-only versions, valid JSON, frozen lockfile installation and expected ignore behavior.
- [x] T011 Run `./freebuff-verify.sh --pre-submit` and applicable local checks; record exact results and any environment limitations.
- [x] T012 Review the complete diff against the exact scope, protected-file requirements, QA classifiers and `PR_SUBMISSION.md`; confirm no application, style, workflow, `AGENTS.md` or `.docs/` changes and that Visual QA is required and declared.
- [ ] T013 Commit and push the task branch, then open one regular, non-draft PR to `main` with the complete description, exact QA scope declaration, protected-file Human Authorization declaration, Spec Kit/Library/Memory Bank reporting and verification statuses.
- [ ] T014 Inspect the consolidated six-category PR Verification Report for the current head, hand off the PR with any required owner approval command, and leave it open and unmerged. This task is completed after submission and is not claimed at commit time.

## Acceptance

- Both formatter packages are exact-pinned `devDependencies` with a consistent lockfile and no production or unrelated dependency changes.
- Root Prettier configuration uses single quotes, registers `prettier-plugin-tailwindcss` last and points at the verified Tailwind CSS v4 entry point.
- The temporary fixture proves Tailwind class sorting, project stylesheet resolution and idempotence, and is removed.
- Existing site code, styles, appearance, functionality, runtime behaviour, workflows and unrelated files remain unchanged.
- Required repository QA, Visual QA, protected-file and Spec Kit governance are preserved and reported.
