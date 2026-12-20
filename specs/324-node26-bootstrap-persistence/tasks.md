# Tasks: Node.js 26 bootstrap persistence

**Input**: Design documents from `specs/324-node26-bootstrap-persistence/`

**Prerequisites**: `spec.md`, `plan.md`

**Tests**: Required - focused fixture tests in `__tests__/bootstrap-node.test.js` for successful link creation/refresh, later-shell resolution, optional tools and refusal to overwrite non-symlink entries.

**Organization**: Tasks are grouped by user story so each safety behavior can be implemented and verified independently.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2)
- Include exact file paths in descriptions

## Phase 1: Setup

- [x] T001 Complete the required Spec Kit artifacts in `specs/324-node26-bootstrap-persistence/spec.md`, `specs/324-node26-bootstrap-persistence/plan.md`, `specs/324-node26-bootstrap-persistence/tasks.md`, `specs/324-node26-bootstrap-persistence/checklists/requirements.md` and update `.specify/feature.json` before implementation.

## Phase 2: Foundational (Test Fixture Preparation)

**Purpose**: Prepare network-free test fixtures shared by both user stories.

- [x] T002 In `__tests__/bootstrap-node.test.js`, extend fixture helpers to create optional fake executable tools (`npm`, `npx`, `corepack`) and inspect fixture `$HOME/.local/bin` entries without changing existing test behavior or network isolation.

**Checkpoint**: Fixture helpers ready; user-story tests can now be written.

---

## Phase 3: User Story 1 - Later shells resolve Node.js 26 from `~/.local/bin` (Priority: P1) MVP

**Goal**: After one successful bootstrap, later non-login, non-interactive shells resolve Node.js 26 from `$HOME/.local/bin`, with matching tool links when present.

**Independent Test**: Run the script against a fixture with a valid Node.js 26 install and a fake older Node.js on PATH; verify links exist and point to the validated bin directory, unrelated files remain, and a fresh `/bin/bash -c` shell using `$HOME/.local/bin` first reports Node.js 26.

### Tests for User Story 1 (write first; must fail before implementation)

- [x] T003 [US1] Add focused tests in `__tests__/bootstrap-node.test.js` for link creation of `node`, `npm`, `npx` and optional `corepack`, refresh of an existing stale symlink, preservation of an unrelated file, skipping absent optional tools, and fresh-shell resolution through fixture `$HOME/.local/bin`.

### Implementation for User Story 1

- [x] T004 [US1] In `scripts/bootstrap-node.sh`, after the existing Node.js 26 version/integrity/canonical path validation and before the PATH export, add link creation for `node`, `npm`, `npx` and optional `corepack` into `$HOME/.local/bin` using absolute canonical targets and refreshing existing symlinks without touching unrelated files.
- [x] T005 [US1] In `scripts/bootstrap-node.sh`, verify the linked `$HOME/.local/bin/node` resolves and reports the required Node.js major (26 by default) before reporting success, and fail clearly if link creation or verification fails.

**Checkpoint**: US1 works independently: Node.js 26 persists for later shells and optional tools are linked only when present.

---

## Phase 4: User Story 2 - Refuse to overwrite non-symlink entries (Priority: P1)

**Goal**: Protect regular files and other non-symlink entries in the shared `$HOME/.local/bin` directory and avoid partial changes on conflict.

**Independent Test**: Create a fixture with a regular file at a target link name and a stale symlink at another target name; confirm bootstrap fails clearly, the regular file content is unchanged, the stale symlink is not partially refreshed, and unrelated files remain untouched.

### Tests for User Story 2 (write first; must fail before implementation)

- [x] T006 [US2] Add focused tests in `__tests__/bootstrap-node.test.js` for refusal when a target name in `$HOME/.local/bin` is a regular file, including nonzero status, actionable stderr, unchanged content, no partial link refresh and preservation of unrelated entries.

### Implementation for User Story 2

- [x] T007 [US2] In `scripts/bootstrap-node.sh`, add a preflight check of every target name in `$HOME/.local/bin` before changing any link; allow absent paths and existing symlinks, refuse regular files or other non-symlink entries with a nonzero return and clear path-specific error, create the link directory safely when needed, and leave unrelated entries untouched.

**Checkpoint**: US1 and US2 both work: valid links persist, and conflicts fail safely with no partial updates.

---

## Phase 5: Polish & Cross-Cutting Concerns

- [x] T008 [P] Run `bash -n scripts/bootstrap-node.sh`, run `__tests__/bootstrap-node.test.js` if the local test runtime is available (otherwise record BLOCKED and run equivalent fixture shell probes against the real script), and inspect the diff to confirm download, SHA-256 verification, install prefix, validation and non-scope files are unchanged.
- [x] T009 Run `SPEC_KIT_BASE_REF=b22d349de24810f32b18d0901c87fd13164fbe63 ./freebuff-verify.sh --pre-submit`, run Prettier only if the existing runtime is available, update feature artifact statuses, review the complete diff and commit the task changes.
- [x] T010 Re-read `PR_SUBMISSION.md`, push the branch through `cloud_git`, open one regular, non-draft PR with the complete required QA scope declaration and local evidence, and leave it open and unmerged for the owner.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Completed before implementation; no source edits before artifacts exist.
- **Foundational (Phase 2)**: Depends on Setup; blocks both user-story test and implementation tasks because they share `__tests__/bootstrap-node.test.js`.
- **User Story 1 (Phase 3)**: Depends on Foundational; delivers the MVP persistence behavior.
- **User Story 2 (Phase 4)**: Depends on Foundational and the link step from US1; adds conflict protection.
- **Polish (Phase 5)**: Depends on all user stories.

### Within Each User Story

- Tests must be written first and fail before implementation.
- The link creation/verification implementation follows its tests.
- The conflict preflight follows the refusal test and protects the link step.

### Parallel Opportunities

- T008 is a verification task only and can run after implementation; files changed by T001-T007 are sequential because the script and test file are shared.

## Parallel Example: Not applicable

The task modifies one script and one test file, so implementation tasks are intentionally sequential to avoid conflicts.

## Implementation Strategy

1. Keep the existing validation and download flow intact.
2. Add the narrow link step after canonical path validation.
3. Add the conflict preflight before any link mutation.
4. Verify with fixture tests, shell syntax check, focused runtime checks if available, the pre-submit gate and a final diff review.
5. Commit and open one PR; do not wait for CI.
