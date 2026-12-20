# Feature Specification: Node.js 26 tool-shell persistence through the existing bootstrap

**Feature Branch**: `freebuff/325-node26-tool-shell-persistence`

**Created**: 2026-12-20

**Status**: Implemented (2026-12-20)

**Input**: Owner request (2026-12-20): deliver the Node.js 26 tool-shell persistence fix in its own verified PR, completely separate from PR #2213 and Spec 323. Isolate only the intended two-file patch in a clean worktree based on the latest `origin/main`, harden symlink handling so validated `node`, `npm` and `npx` are exposed through `$HOME/.local/bin` without silently overwriting unrelated paths, verify clean-HOME behavior including independent non-interactive shells, repeat runs and conflicts, and leave real fresh-workspace verification outstanding because the actual Settings integration is not changed.

## Context and scope boundaries

- Freebuff Settings currently runs the existing Node 26 bootstrap from the startup script. The current Settings value is `bun install`; this task leaves that value unchanged.
- The README startup instructions and their relationship to the Settings value belong to a separate investigation and MUST NOT change in this task.
- Later Freebuff tool shells use `/bin/bash -c` without profiles, and their base PATH places `$HOME/.local/bin` before `/usr/local/bin`. The existing bootstrap only prepends the validated Node 26 bin directory to the startup process PATH, so later shells still resolve `/usr/local/bin/node` (Node 24) when no reusable command exists in `$HOME/.local/bin`.
- The candidate changes are uncommitted modifications to `scripts/bootstrap-node.sh` and `__tests__/bootstrap-node.test.js` in the PR #2213 checkout. They are isolated into a clean worktree on a new branch based on latest `origin/main`, `6a87b923def75128e739b18c9507e5a3c2451348`.
- PR #2213, Spec 323, its tests, and all 12 files of PR #2213 MUST remain untouched. PR #2214 and Spec 324 remain closed and unmerged; their branch, artifacts and `BASH_ENV` hook approach MUST NOT be reused.
- No `BASH_ENV` hook, profile hook, Freebuff Project Settings change, README edit, startup-command expansion or browser/Chromium provisioning change is permitted.
- A clean-HOME reproduction is not a genuinely new Freebuff workspace. Real fresh-workspace verification remains outstanding because the actual Settings integration is not changed or verified.

## User Scenarios & Testing _(mandatory)_

### User Story 1 — Later tool shells use the validated Node 26 toolchain (Priority: P1)

A later non-interactive Freebuff tool shell starts after the existing bootstrap has run. Its PATH still contains Node 24 later on the search path, but it resolves `node`, `npm` and `npx` from the validated Node 26 installation through `$HOME/.local/bin`. A pnpm command installed in the same directory runs with that Node 26 runtime.

**Why this priority**: This is the persistence failure that the fix must remove.

**Independent Test**: Run the bootstrap in a clean HOME, launch independent `/bin/bash -c` shells with Node 24 available later on PATH, and verify the resolved paths, Node version, npm/npx resolution and pnpm's Node version.

**Acceptance Scenarios**:

1. **Given** a clean HOME with no Node 26 installation and Node 24 later on PATH, **When** the existing Node bootstrap runs and validates Node 26, **Then** `$HOME/.local/bin/node`, `$HOME/.local/bin/npm` and `$HOME/.local/bin/npx` point to the corresponding validated Node 26 commands.
2. **Given** those links exist, **When** independent `/bin/bash -c` shells run with Node 24 later on PATH, **Then** `node`, `npm` and `npx` resolve from `$HOME/.local/bin` and report the validated Node 26 toolchain.
3. **Given** pnpm is installed in `$HOME/.local/bin` by the existing pnpm bootstrap, **When** a later non-interactive shell runs `pnpm`, **Then** pnpm resolves Node 26 rather than the later Node 24 executable.

### User Story 2 — Repeat runs are idempotent and conflicts are safe (Priority: P1)

Running the bootstrap again leaves already-correct Node 26 links unchanged and succeeds. When `$HOME/.local/bin` already contains an unrelated executable or symlink under a command name, the bootstrap fails with a clear error and preserves every existing path.

**Why this priority**: A persistent PATH change must never silently replace user files or unrelated toolchain links.

**Independent Test**: Repeat the bootstrap against existing correct links and verify success and unchanged targets. Pre-create conflicting regular files and unrelated symlinks and verify non-zero status, clear error text, unchanged content/target and no partial links.

**Acceptance Scenarios**:

1. **Given** correct Node 26 links already exist in `$HOME/.local/bin`, **When** the bootstrap runs again with Node 24 on PATH, **Then** it exits successfully and leaves the links unchanged.
2. **Given** an existing symlink resolves to the same validated Node 26 command, **When** the bootstrap runs, **Then** it accepts the equivalent link without replacing it.
3. **Given** `$HOME/.local/bin/node` is a regular file or an unrelated symlink, **When** the bootstrap runs, **Then** it exits non-zero, reports the conflict, preserves that path and creates no other command links.
4. **Given** any of `node`, `npm` or `npx` is missing or not executable in the validated Node 26 bin directory, **When** the bootstrap runs, **Then** it fails clearly instead of exposing a partial or Node 24 fallback toolchain.

### User Story 3 — Scoped verification and delivery (Priority: P2)

The fix is delivered as one clean, scoped PR with Spec 325 artifacts, exact diff declarations and recorded clean-HOME evidence. It does not claim that a genuinely new Freebuff workspace has been verified.

**Why this priority**: The owner needs an auditable PR that remains separate from PR #2213 and does not overstate the runtime verification.

**Independent Test**: Review the final diff and PR declarations, run focused tests and pre-submit checks, and compare recorded clean-HOME outputs with the stated limitations.

**Acceptance Scenarios**:

1. **Given** the new branch based on latest `origin/main`, **When** the final diff is reviewed, **Then** the only repository code/test changes are `scripts/bootstrap-node.sh` and `__tests__/bootstrap-node.test.js`, plus Spec 325 artifacts and `.specify/feature.json`.
2. **Given** clean-HOME verification, **When** results are recorded, **Then** exact commands and observed versions/paths are included and the record states that this is not a new Freebuff workspace and that real Settings integration remains unverified.
3. **Given** the PR is opened, **Then** it is regular, non-draft, open and unmerged against `main`, with exact path purposes and required declarations matching the actual diff.

### Edge Cases

- `$HOME` is unset, empty or relative: fail before exposing commands.
- `$HOME/.local/bin` does not exist: create it. If it cannot be created, fail clearly.
- The validated Node 26 bin directory is already the physical `$HOME/.local/bin` directory: require all three commands to exist and be executable without trying to link a file onto itself.
- A destination symlink is unrelated, dangling or points to another runtime: fail and preserve it.
- A destination is a regular file, directory or other non-symlink path: fail and preserve it.
- One destination conflicts while earlier command names are free: preflight all three names before creating any link so the failure is atomic.
- An equivalent existing symlink (for example a relative path resolving to the same validated command) is accepted without replacement.
- The link creation fails unexpectedly (permission or race): return non-zero and report the affected path without using force overwrite.
- Repeated bootstrap execution with Node 24 still present on PATH: succeed without rewriting links.
- Helper functions must not leak into a sourced caller's shell namespace.
- The clean-HOME check cannot prove the actual Freebuff Settings startup integration, which is outside the repository and unchanged.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: `scripts/bootstrap-node.sh` MUST preserve the existing Node 26 candidate discovery, installation, checksum validation, PATH export, error handling and caller return/exit behavior.
- **FR-002**: After validating the Node 26 binary directory, the bootstrap MUST expose `node`, `npm` and `npx` through `$HOME/.local/bin` so later non-interactive shells using the base PATH resolve them before a later Node 24 installation.
- **FR-003**: The bootstrap MUST require all three commands to exist and be executable in the validated Node 26 bin directory. A missing command MUST fail the bootstrap instead of exposing a partial or fallback toolchain.
- **FR-004**: The bootstrap MUST create links without force. It MUST NOT silently overwrite an existing regular file, directory or unrelated symlink in `$HOME/.local/bin`.
- **FR-005**: An existing destination symlink MUST be accepted only when it resolves to the same validated Node 26 command; it MUST remain unchanged. Any other existing symlink MUST cause a clear non-zero failure.
- **FR-006**: The bootstrap MUST preflight all three command destinations before creating any link, so a conflict leaves all three destinations unchanged and returns non-zero.
- **FR-007**: Repeated bootstrap execution against already-correct links MUST be idempotent and MUST NOT rewrite or duplicate links.
- **FR-008**: Helper functions used for the exposure logic MUST be removed before returning to a sourced caller.
- **FR-009**: `__tests__/bootstrap-node.test.js` MUST retain existing behavior coverage and add regression coverage for link creation, later non-interactive shell resolution, repeat execution, equivalent symlinks, conflicting regular files/symlinks and incomplete Node 26 command sets.
- **FR-010**: Clean-HOME verification commands and results MUST be recorded. The record MUST cover Node, npm, npx and pnpm resolving through Node 26 in independent `/bin/bash -c` shells with Node 24 later on PATH, repeat bootstrap execution, and conflicting pre-existing paths. It MUST state that a clean-HOME reproduction is not a genuinely new Freebuff workspace.
- **FR-011**: The implementation MUST NOT change Freebuff Project Settings, the current `bun install` value, README startup instructions, the startup command, browser/Chromium provisioning, `BASH_ENV`, profile hooks, Spec 324 artifacts or the closed PR #2214 branch.
- **FR-012**: PR #2213, Spec 323, its tests and all 12 files in PR #2213 MUST remain untouched. The new work MUST be isolated in its own branch/worktree based on latest `origin/main` and delivered in one regular, non-draft, open, unmerged PR.
- **FR-013**: The PR MUST include complete Spec 325 `spec.md`, `plan.md`, `tasks.md`, requirements checklist and clean-HOME evidence, with exact path purposes and required declarations matching the final diff.

### Key Entities

- **Validated Node 26 bin directory**: The existing bootstrap's resolved, major-26-validated directory containing `node`, `npm` and `npx`.
- **Persistent PATH directory**: `$HOME/.local/bin`, already ahead of `/usr/local/bin` in Freebuff's base tool-shell PATH.
- **Command links**: Three entries (`node`, `npm`, `npx`) in the persistent PATH directory that resolve to the validated Node 26 commands.
- **Conflict**: An existing path in the persistent PATH directory that is not already an equivalent symlink to the validated command.
- **Clean-HOME record**: Exact commands and observed results from a temporary empty HOME, explicitly separate from a newly provisioned Freebuff workspace.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: A clean-HOME bootstrap run creates `$HOME/.local/bin/node`, `npm` and `npx` symlinks to the validated Node 26 bin directory, and a later independent `/bin/bash -c` shell with Node 24 later on PATH resolves `node` v26.x and the matching npm/npx commands from `$HOME/.local/bin`.
- **SC-002**: In that clean-HOME setup, pnpm installed by the existing pnpm bootstrap runs with Node 26, demonstrated by `pnpm exec node --version` returning v26.x.
- **SC-003**: Repeating bootstrap execution succeeds (exit 0) and leaves the three link targets unchanged. Conflicting regular-file and unrelated-symlink cases exit non-zero, preserve the conflicting path and create no partial links.
- **SC-004**: Focused Vitest tests pass for `__tests__/bootstrap-node.test.js` and `__tests__/freebuff-startup-command.test.js`; shell syntax check and repository pre-submit checks pass. Any base-file Prettier limitation is reported accurately.
- **SC-005**: Final diff contains exactly the intended two code/test files plus Spec 325 artifacts and `.specify/feature.json`; none of the 12 PR #2213 paths, README or Settings-related files changes.
- **SC-006**: The PR description and Spec 325 evidence record exact clean-HOME commands/results and state clearly that real fresh-workspace verification remains outstanding because Settings integration has not been changed or verified.

## Assumptions

- Freebuff's later non-interactive tool shells keep `$HOME/.local/bin` ahead of `/usr/local/bin` on PATH, as observed in the current workspace and used by the clean-HOME reproduction.
- The existing `scripts/bootstrap-pnpm.sh` installs pnpm into `$HOME/.local/bin` and its executable uses the `node` found through PATH.
- The existing Node 26 candidate and install logic remains the authority for selecting and validating Node 26.
- `readlink`, `ln` and `mkdir` are available in the Linux workspace environment; failures are reported, not bypassed.
- No repository build, dependency, UI, workflow, Settings or README change is needed for the tool-shell fix.
