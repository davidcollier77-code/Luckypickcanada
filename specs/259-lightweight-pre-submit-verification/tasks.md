# Tasks: Lightweight Pre-Submission Verification

**Feature**: `specs/259-lightweight-pre-submit-verification`

**Branch**: `chatgpt/lightweight-pre-submit-verification`

## Phase 1 — Specify, plan and tasks

- [X] T001 Inspect the current verification runner, local and CI test inventories, OpenNext/Visual QA classifiers, protected-file governance and PR submission requirements.
- [X] T002 Write the specification, plan and task list for a lightweight routine local path with full verification preserved.

## Phase 2 — Implement

- [X] T003 Add `--pre-submit`, `--full`, help and fail-closed argument handling to `freebuff-verify.sh`; retain the no-argument full path.
- [X] T004 Align Freebuff's verification instructions in `AGENTS.md` and the local/CI requirements in `PR_SUBMISSION.md`.
- [X] T005 Add a governance regression test asserting the fast path has no dependency-install/Node commands, the full path remains available, and existing PR CI workflows retain their checks.
- [X] T006 Refresh `memory-bank/activeContext.md` with the current task, verification boundaries and separately deferred repository context.

## Phase 3 — Verify and hand off

- [X] T007 Run Bash syntax, argument handling and isolated pre-submit smoke checks; record that the isolated fixture does not replace execution of the repository's full checker suite.
- [X] T008 Review the implementation and complete diff against the QA requirements, Spec Kit rules and both owner-authorization gates.
- [X] T009 Confirm no GitHub workflow or classifier was changed and verify that the existing protected main-branch PR rule remains active.
- [X] T010 Open a regular, non-draft PR with complete scope and verification declarations; leave CI results and owner approvals pending for the owner handoff.

## Verification state at PR creation

- Local Bash syntax and isolated fast-path smoke test: **PASS**.
- Full repository `--pre-submit` execution: **NOT RUN** — this execution workspace has no repository checkout; its isolated fixture exercises the mode but not the repository's actual Python checker inventory.
- Node.js 26-dependent Vitest, TypeScript, app build and OpenNext build: **PENDING** — PR-triggered Actions will run them under the repository's pinned runtime where applicable.
- Visual QA: **PENDING** — the root-level shell script is not exempted by the fail-closed visual classifier, so this PR is expected to trigger the browser checks.
- Protected-file and governance owner authorization: **PENDING** — the repository owner must post the exact digest-bound commands emitted by the PR gates.
