# Implementation Plan: Node.js 26 bootstrap persistence

**Branch**: `freebuff/82861ef7d6e16bafe07ab64d` | **Date**: 2026-12-20 | **Spec**: `specs/324-node26-bootstrap-persistence/spec.md`

**Input**: Feature specification from `specs/324-node26-bootstrap-persistence/spec.md`

## Summary

Make the validated Node.js 26 bin directory available to later shells through the existing `$HOME/.local/bin` PATH directory. Extend `scripts/bootstrap-node.sh` with a small link step that runs only after the existing Node.js 26 version, integrity and canonical path checks pass. Create or refresh links for `node`, `npm`, `npx` and optional `corepack`; preflight all target names and refuse to overwrite any non-symlink entry without changing earlier links. Verify the linked `node` reports the required major. Keep downloads, official SHA-256 verification, the `$HOME/.local/node-v26` prefix, reuse order, PATH export and all non-scope files unchanged. Add focused fixture tests to `__tests__/bootstrap-node.test.js`.

## Technical Context

**Language/Version**: Bash 3.2-compatible script (existing `scripts/bootstrap-node.sh` style) on Linux; repository Node.js requirement is 26.x (`package.json#engines`). Assessment shell has Node v24.22.1 and no pnpm or `node_modules`.

**Primary Dependencies**: Existing GNU/coreutils `ln`, `mkdir` and Bash built-ins; existing `scripts/bootstrap-node.sh`. Tests use the existing Vitest 5.1.2 setup and Node.js built-in `fs`/`path`/`child_process` modules. No new dependencies.

**Storage**: `$HOME/.local/bin` symbolic links. The existing `$HOME/.local/node-v26` install prefix is unchanged.

**Testing**: Focused `__tests__/bootstrap-node.test.js` Vitest fixtures when dependencies are available; shell syntax check with `bash -n`; local fixture shell probes with fake Node.js binaries; repository `./freebuff-verify.sh --pre-submit` checks with the correct Spec Kit base; Prettier if the existing tool runtime is available.

**Target Platform**: Freebuff Linux workspace shells. Later non-login, non-interactive Bash shells inherit a PATH with `$HOME/.local/bin` before `/usr/local/bin`.

**Project Type**: Repository tooling and shell bootstrap. No application UI, API, database, deployment or build input changes.

**Performance Goals**: Add only a few local symlink and path checks after the existing Node.js validation. No download, dependency install or browser work.

**Constraints**: Do not change the Settings command, `scripts/bootstrap-pnpm.sh`, package files, workflows, other startup scripts or node/browser/system-library installations. Do not add profiles, scripts or alternative persistence. Preserve existing SHA-256 verification and fail-closed behavior. A clean shell with `$HOME/.local/bin` removed from PATH remains outside scope.

**Scale/Scope**: One shell script, one test file, the active feature pointer and this feature's Spec Kit artifacts. No new source modules, dependencies, routes or assets.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Single Source of Truth**: Extends the existing `scripts/bootstrap-node.sh` and its existing test file; no duplicate bootstrap, link helper or persistence mechanism. Pass.
- **II. Verify Before Acting**: The assessment inspected the script, actual PATH order, shell behavior and QA rules before this plan. Pass.
- **III. The Implementation Sequence**: INSPECT and PLAN are complete; IMPLEMENT, TEST, DOUBLE-CHECK, REPORT and PR creation follow. Pass.
- **IV. Protect Core Systems**: No payment, authentication, database, hosting, secrets, UI, dependency or workflow changes. Pass.
- **V. Resource Conservation & Control**: No network download, dependency install or build is added to the bootstrap. The code change is small and bounded. Pass.

### Post-Design Constitution Check

The link step uses the existing canonical `$node_bin_dir` after its existing checks, touches only four `$HOME/.local/bin` names and leaves unrelated files and all existing failure paths unchanged. The test additions use local fixtures. Pass.

## Project Structure

### Documentation (this feature)

```text
specs/324-node26-bootstrap-persistence/
├── spec.md
├── plan.md
├── tasks.md
└── checklists/
    └── requirements.md
```

No `research.md`, `data-model.md`, `contracts/` or `quickstart.md` are needed because this is a narrow shell-script change with direct fixture tests.

### Source Code (repository root)

```text
scripts/
└── bootstrap-node.sh             # add post-validation link creation, conflict preflight and link verification

__tests__/
└── bootstrap-node.test.js        # add focused persistence, refresh and refusal fixtures

.specify/
└── feature.json                  # active feature pointer for this task

specs/324-node26-bootstrap-persistence/   # Spec Kit artifacts
```

**Structure Decision**: Keep the existing script and test layout. No new files in source or test directories are needed.

## Phase 0: Research & Decisions

1. **Keep the current install prefix.** The script already installs and validates Node.js 26 in `$HOME/.local/node-v26` and canonicalizes `$node_bin_dir`. Add links only after the canonical path check so link targets are absolute and validated.
2. **Use the existing PATH directory.** `$HOME/.local/bin` is already used by `scripts/bootstrap-pnpm.sh` and precedes `/usr/local/bin` in Freebuff's inherited PATH. No profile or Settings edits are needed.
3. **Protect shared directory contents.** Resolve `$link_dir="${HOME%/}/.local/bin"` after validating that `$HOME` is absolute and non-empty. Create the directory only if absent. Preflight every target name before changing any link: allow an absent path or an existing symlink, and fail with a clear error for a regular file, directory or any other non-symlink entry. Never remove or modify unrelated entries.
4. **Link only validated tools.** Use the explicit tool list `node npm npx corepack`. `node` is required and was already verified. Link each optional tool only when it exists and is executable in `$node_bin_dir`; skip absent optional tools. Use absolute canonical targets and refresh symlinks with `ln -sfn --`.
5. **Verify the link result.** After creating links, run the linked `$link_dir/node` to check its major equals `$required_major`. Fail before printing success if the link is not executable or reports another major.
6. **Preserve existing behavior.** Do not change the download, checksum, extract, prefix safety, reuse order, early-return path or PATH export logic. The link step runs on the validated install/reuse path only. Existing failure returns stay before the link step.
7. **Tests.** Add fixture coverage for: successful creation of `node`, `npm`, `npx` and present `corepack` links with an unrelated file preserved; refresh of an existing stale symlink; fresh-shell resolution through `$HOME/.local/bin`; skipping absent optional tools; refusal when a target name is a regular file, with original content preserved, stale target links unchanged and no partial updates. Do not exercise the network or real Node.js download.
8. **Verification.** Run `bash -n scripts/bootstrap-node.sh`. Run the focused Vitest file if the local dependency/runtime setup permits; otherwise report it blocked and run a local fixture shell probe against the real script. Run `./freebuff-verify.sh --pre-submit` with `SPEC_KIT_BASE_REF=b22d349de24810f32b18d0901c87fd13164fbe63` after the artifacts exist. Prettier and dependency-based checks remain blocked if pnpm/node_modules are unavailable; do not install dependencies.

## Phase 1: Design Artifacts

No optional design artifacts are needed. The implementation and test tasks are captured directly in `tasks.md`.
