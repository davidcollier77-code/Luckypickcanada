---
description: "Tasks for narrowly exempting the two scheduled document updaters from feature task artifacts"
---

# Tasks: Scheduled updater Spec Kit exemption

**Input**: Design documents from `/specs/290-updater-qa-exemption/`

**Prerequisites**: `spec.md` and `plan.md`.

## Phase 1: Specify and inspect

- [X] T001 Read current repository governance, PR submission requirements, the Spec Kit gate, its verifier and regression tests, and both updater workflow definitions.
- [X] T002 Confirm the two actual commit identity patterns from the documentation workflow and the merged Spec Kit updater PR.

## Phase 2: User Stories 1 and 2 — Exempt only the two document updaters

**Goal**: Routine document updates pass the Spec Kit task-artifact check without introducing feature-task paperwork.

- [X] T003 Remove the incompatible raw commit author/committer identity requirement from the trusted updater exemption while preserving GitHub PR author, base, non-empty diff, forwarded branch and exact path checks.
- [X] T004 Update regression fixtures to represent both actual updater commit identity patterns and retain fail-closed tests for human PR authors, missing branch evidence, unexpected branches, mixed paths, unexpected files, empty diffs and missing bases.
- [X] T005 Correct explanatory comments in the Spec Kit gate without changing its triggers, permissions, steps or job conditions.

## Phase 3: Verification and owner handoff

- [ ] T006 Run `bash scripts/test-verify-speckit-task.sh` and record its actual result.
- [ ] T007 Run `bash freebuff-verify.sh --pre-submit` where a repository checkout is available, and record its actual result.
- [ ] T008 Review the complete diff and current-head PR Verification Report; leave the PR open and unmerged for owner approval.
