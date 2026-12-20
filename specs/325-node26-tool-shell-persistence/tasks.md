# Tasks: Node.js 26 tool-shell persistence through the existing bootstrap

**Input**: Design documents from `specs/325-node26-tool-shell-persistence/`

**Prerequisites**: `spec.md`, `plan.md`

**Tests**: Required — extend existing bootstrap unit tests and record clean-HOME shell verification.

## Phase 1: Setup, isolation and specification

- [x] T001 Inspect staged, unstaged and untracked changes in the PR #2213 checkout; preserve the two candidate edits; confirm no unrelated changes block isolation.
- [x] T002 Confirm latest `origin/main` (`6a87b923def75128e739b18c9507e5a3c2451348`), Spec 325 is unused, Spec 324/PR #2214 is closed and unmerged, and PR #2213's 12 paths are recorded.
- [x] T003 Create the separate clean worktree branch `freebuff/325-node26-tool-shell-persistence` from latest `origin/main` without modifying the PR #2213 branch.
- [x] T004 Write `specs/325-node26-tool-shell-persistence/spec.md`, `plan.md`, `tasks.md`, `checklists/requirements.md` and update `.specify/feature.json` before code edits.

## Phase 2: Harden implementation and tests

- [x] T005 Update `scripts/bootstrap-node.sh` with a preflight-safe `_bootstrap_node_expose_bins` helper that exposes validated `node`, `npm` and `npx` through `$HOME/.local/bin`, accepts equivalent symlinks without replacement, refuses unrelated paths and uses non-forcing `ln -s`.
- [x] T006 Call the helper in both the existing-Node-26 fast path and the validated candidate/install path; keep installation/checksum/PATH/error behavior unchanged and unset all helper functions on return.
- [x] T007 Update `__tests__/bootstrap-node.test.js` fixtures for the complete Node 26 command set and add persistence, pnpm-resolution simulation, repeat-run, equivalent-link, conflict, atomic-preflight and missing-command coverage.

## Phase 3: Verification and evidence

- [x] T008 Run `bash -n scripts/bootstrap-node.sh` and focused Vitest for `__tests__/bootstrap-node.test.js` and `__tests__/freebuff-startup-command.test.js`.
- [x] T009 Run clean-HOME verification: bootstrap, independent `/bin/bash -c` shells with Node 24 later on PATH, node/npm/npx/pnpm resolution, repeat bootstrap, and conflicting regular-file/unrelated-symlink cases. Record exact commands and results in `specs/325-node26-tool-shell-persistence/evidence/clean-home-verification.md`.
- [x] T010 Review symlink implementation for idempotency, no silent overwrite, atomic preflight, helper cleanup and existing behavior preservation; run Prettier check/write awareness and record the result and any pre-existing formatting limitation.
- [x] T011 Run `./freebuff-verify.sh --pre-submit` with `SPEC_KIT_BASE_REF=6a87b923def75128e739b18c9507e5a3c2451348` and fix in-scope failures.
- [x] T012 Confirm final diff contains only the intended code/test files, Spec 325 artifacts and `.specify/feature.json`; confirm PR #2213, Spec 323, its tests and all 12 PR #2213 files remain untouched; confirm the PR #2213 checkout still has its original two uncommitted edits.

## Phase 4: Delivery

- [x] T013 Complete checklist, tasks status and evidence; commit the isolated branch and push it with the workspace Git integration.
- [x] T014 Open one regular, non-draft, open, unmerged PR against `main` with complete declarations, exact path purposes, Spec Kit/library/Memory Bank reporting, local results and explicit clean-HOME/new-workspace limitations. Inspect the current-head report if available, hand off and stop.

## Verification record

- **Syntax:** `bash -n scripts/bootstrap-node.sh` — PASS (exit 0).
- **Focused Vitest:** `node ../vitest/vitest.mjs run __tests__/bootstrap-node.test.js __tests__/freebuff-startup-command.test.js` from the new worktree — PASS: 2 files, 22 tests (10 bootstrap + 12 startup-command). Covers persistence, pnpm-resolution simulation, repeat execution, equivalent relative links, regular-file conflict, unrelated-symlink conflict, atomic preflight, early-path conflict detection, missing command and helper cleanup.
- **Clean-HOME verification:** exact commands and observed results are recorded in `specs/325-node26-tool-shell-persistence/evidence/clean-home-verification.md`. Before bootstrap a later `/bin/bash -c` shell used `/usr/local/bin/node` v24.22.1 and npm 11.19.1. After bootstrap, independent `/bin/bash -c` shells resolved `$HOME/.local/bin/node` v26.15.1, npm 11.21.3, npx 11.21.3 and pnpm 10.30.3; `pnpm exec node --version` returned v26.15.1 and `process.execPath` pointed to the clean-HOME Node 26 binary. Repeat runs succeeded and kept links unchanged; regular-file and unrelated-symlink conflicts exited 1, preserved the paths and created no partial links.
- **Formatting:** `scripts/bootstrap-node.sh` is a shell script not handled by Prettier. `__tests__/bootstrap-node.test.js` was already Prettier-unclean at base main; the targeted additions keep the existing file style without whole-file reformatting. New `.specify/feature.json` and Spec 325 Markdown artifacts are checked with Prettier.
- **Pre-submit gate:** `SPEC_KIT_BASE_REF=6a87b923def75128e739b18c9507e5a3c2451348 ./freebuff-verify.sh --pre-submit` — PASS (exit 0): Spec 325 spec/plan/tasks verified, 445 Python QA-checker tests passed, diff whitespace clean; output contained the pre-existing unrelated `__tests__/hero.test.js` advisory.
- **Limitations:** clean-HOME reproduction only, not a genuinely new Freebuff workspace. Settings value `bun install`, README startup instructions and startup command are unchanged; real fresh-workspace integration verification remains outstanding. PR-triggered build, visual, typecheck and full-suite checks are PENDING after PR creation.
