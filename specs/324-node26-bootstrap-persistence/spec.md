# Feature Specification: Node.js 26 bootstrap persistence

**Feature Branch**: `freebuff/82861ef7d6e16bafe07ab64d`

**Created**: 2026-12-20

**Status**: Implemented; focused local checks complete (2026-12-20)

**Input**: Owner request (2026-12-20): make Node.js 26 persist across Freebuff's subsequent shell sessions through the existing `$HOME/.local/bin` directory. Use the smallest change to `scripts/bootstrap-node.sh`, preserve the Node.js download, official SHA-256 verification, install prefix and validation logic, refresh existing symlinks, refuse to overwrite non-symlink entries, verify the linked `node` resolves to Node.js 26.x, add focused tests, leave the Settings command and all other files unchanged, follow the required Spec Kit stages, and open one regular, non-draft PR.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Later shells resolve Node.js 26 from `~/.local/bin` (Priority: P1)

After a successful Node.js bootstrap, a later shell in the same Freebuff workspace resolves `node` and the matching repository tools from `$HOME/.local/bin` without sourcing the bootstrap again. The links point only at the validated Node.js 26 bin directory. Optional tools are linked only when they exist.

**Why this priority**: Freebuff's startup shell exits after it runs. Later non-login, non-interactive shells do not source `scripts/bootstrap-node.sh` again, so they currently fall back to the system Node.js 24 unless a persistent entry exists on the existing PATH.

**Independent Test**: Run `scripts/bootstrap-node.sh` against a fixture with a valid Node.js 26 install and a fake older Node.js on PATH. Confirm the expected symlinks exist in the fixture `$HOME/.local/bin`, then start a fresh `/bin/bash -c` shell with `$HOME/.local/bin` before the older Node.js directory and confirm the shell resolves and runs Node.js 26.

**Acceptance Scenarios**:

1. **Given** a validated Node.js 26 bin directory and a writable `$HOME/.local/bin`, **When** the bootstrap finishes successfully, **Then** `$HOME/.local/bin/node` is a symlink to the validated `node` binary.
2. **Given** `npm`, `npx` or `corepack` exists and is executable in the validated bin directory, **When** the bootstrap finishes successfully, **Then** the matching `$HOME/.local/bin` name is a symlink to that validated tool.
3. **Given** an optional tool is absent from the validated bin directory, **When** the bootstrap finishes successfully, **Then** no link is created for that absent tool and the bootstrap still succeeds.
4. **Given** a target name in `$HOME/.local/bin` is already a symlink, **When** the bootstrap runs, **Then** the symlink is refreshed to point at the validated Node.js 26 target.
5. **Given** a later non-login, non-interactive Bash shell has `$HOME/.local/bin` before an older `node` on PATH, **When** it runs `node --version`, **Then** it resolves the link and reports Node.js 26.x.

---

### User Story 2 - Refuse to overwrite non-symlink entries (Priority: P1)

The shared `$HOME/.local/bin` directory is not cleaned or rewritten. If any target name is a regular file or another non-symlink entry, the bootstrap refuses to overwrite it, leaves it unchanged, and fails with a clear message. Unrelated files in the directory stay untouched.

**Why this priority**: `$HOME/.local/bin` is user-owned and shared by other tools, including pnpm and media helpers. Overwriting a regular file could destroy user data, and continuing after a conflict could leave a false success state.

**Independent Test**: Create a fixture where `$HOME/.local/bin/npm` is a regular file with known content and run the bootstrap with a valid Node.js 26 install. Confirm the bootstrap fails clearly, the regular file content is unchanged, and existing files are not removed. Confirm a successful run preserves an unrelated file in `$HOME/.local/bin`.

**Acceptance Scenarios**:

1. **Given** a regular file at `$HOME/.local/bin/node`, `npm`, `npx` or `corepack`, **When** the bootstrap reaches link creation, **Then** it refuses to overwrite that entry, returns a nonzero status and prints an actionable error.
2. **Given** the bootstrap refuses a conflicting non-symlink entry, **When** the command ends, **Then** the conflicting file still has its original type and content, and no earlier target link was partially updated.
3. **Given** `$HOME/.local/bin` contains unrelated files, **When** the bootstrap succeeds, **Then** those files remain unchanged.

---

### Edge Cases

- A target name in `$HOME/.local/bin` is a broken symlink: treat it as a symlink and refresh it.
- `$HOME/.local/bin` does not exist yet: create it before linking.
- The optional `npm`, `npx` or `corepack` binary is missing or not executable: skip that optional link and succeed if required Node.js 26 validation passed.
- The linked `$HOME/.local/bin/node` does not report the required Node.js major: fail and do not print success.
- Node.js download, SHA-256 verification, extraction or the existing version/path checks fail: do not run the link step and do not report success.
- A completely clean shell that removes `$HOME/.local/bin` from PATH remains outside this feature; no profile edits are allowed.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `scripts/bootstrap-node.sh` MUST create or refresh links in `$HOME/.local/bin` only after the Node.js 26 binary has passed the existing version, integrity and canonical path validation.
- **FR-002**: The bootstrap MUST link `$HOME/.local/bin/node` to the validated `$node_bin_dir/node`.
- **FR-003**: The bootstrap MUST link `$HOME/.local/bin/npm` and `$HOME/.local/bin/npx` when those executable tools exist in the validated bin directory.
- **FR-004**: The bootstrap MUST link `$HOME/.local/bin/corepack` only when that executable tool exists in the validated bin directory, and MUST skip absent optional tools without failing.
- **FR-005**: The bootstrap MUST refresh an existing symlink at a target name, including a broken symlink, so it points at the validated Node.js 26 target.
- **FR-006**: The bootstrap MUST refuse to overwrite a regular file or any other non-symlink entry at a target name. It MUST return a nonzero status and print a clear error that names the conflicting path.
- **FR-007**: The bootstrap MUST NOT remove or modify unrelated entries in `$HOME/.local/bin`, and MUST preflight target conflicts before changing any target link.
- **FR-008**: The bootstrap MUST verify that `$HOME/.local/bin/node` resolves and reports the required Node.js major (26 by default) before reporting success.
- **FR-009**: The existing Node.js download, official SHA-256 verification, `~/.local/node-v26` install prefix, reuse order, PATH export and version/path validation behavior MUST remain unchanged.
- **FR-010**: Focused tests in `__tests__/bootstrap-node.test.js` MUST cover successful link creation and refresh, later-shell resolution, optional-link behavior, unrelated-file preservation and refusal to overwrite a non-symlink. Tests MUST use local fixtures and MUST NOT download Node.js or require network access.
- **FR-011**: The Freebuff Project Settings command, `scripts/bootstrap-pnpm.sh`, package files, workflows, other startup scripts and any dependency, browser or system-library installation MUST NOT change.
- **FR-012**: The task MUST follow the Spec Kit sequence `specify -> plan -> tasks -> implement`, update the active `.specify/feature.json` pointer, and open one regular, non-draft PR.

### Constraints

- No profile edits, additional scripts or alternative persistence mechanisms.
- Links point only at the canonical validated Node.js bin directory.
- The change is limited to `scripts/bootstrap-node.sh`, `__tests__/bootstrap-node.test.js`, `.specify/feature.json` and the Spec Kit artifacts for this feature.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A fresh non-login, non-interactive Bash shell whose PATH places `$HOME/.local/bin` before the older Node.js directory resolves `node` to Node.js 26.x after one successful bootstrap.
- **SC-002**: All four tool names are checked: `node`, `npm`, `npx` and optional `corepack`. Present executable tools are linked; absent optional tools do not create links or fail the bootstrap.
- **SC-003**: A conflicting regular file at any target name is left unchanged with its original content, and the bootstrap exits nonzero without partially updating earlier target links.
- **SC-004**: Unrelated entries in `$HOME/.local/bin` keep their original content across successful and failed runs.
- **SC-005**: Existing Node.js download, SHA-256 verification, install prefix and validation logic remain unchanged in the diff, and all existing `bootstrap-node` tests continue to pass.
- **SC-006**: The repository diff contains only the authorized files: `scripts/bootstrap-node.sh`, `__tests__/bootstrap-node.test.js`, `.specify/feature.json` and this feature's Spec Kit artifacts.

## Assumptions

- Freebuff's later non-login, non-interactive shells inherit a PATH with `$HOME/.local/bin` before `/usr/local/bin`. The assessment confirmed this for the actual Freebuff environment.
- The current user owns and can write `$HOME/.local/bin`.
- Node.js 26 may already be installed, reused from the prefix, or downloaded by the existing bootstrap. Optional tools may differ between Node.js builds.
- The local environment may not have dependencies installed; focused shell-script tests can run with local fixtures, and the repository's normal dependency-based tests remain subject to the available test environment.
- Network download behavior is not changed and is not required to prove the new persistence behavior in fixture tests.
