# Implementation Plan: Node.js 26 tool-shell persistence through the existing bootstrap

**Branch**: `freebuff/325-node26-tool-shell-persistence` | **Date**: 2026-12-20 | **Spec**: `specs/325-node26-tool-shell-persistence/spec.md`

**Input**: Feature specification from `specs/325-node26-tool-shell-persistence/spec.md`

## Summary

Keep the existing Node.js 26 bootstrap as the only acquisition and validation mechanism. Add one small helper inside `scripts/bootstrap-node.sh` that exposes the validated `node`, `npm` and `npx` commands through the existing `$HOME/.local/bin` PATH directory so later non-interactive `/bin/bash -c` shells find Node 26 before `/usr/local/bin/node` (Node 24).

The helper preflights all three destinations before creating anything, accepts only absent destinations or symlinks that resolve to the same validated commands, and creates links with non-forcing `ln -s`. A conflict fails clearly and leaves all existing paths intact. Unit tests cover persistence, repeat execution, equivalent links, conflicts and incomplete command sets. Clean-HOME verification records exact commands/results and explicitly does not claim a new Freebuff workspace or Settings integration was verified.

## Technical Context

- **Language/Version**: Bash 3.2-compatible script style (runs on Linux Bash), Node.js 26.x repository target; local test runner uses the workspace Node 26 environment. Vitest test file is JavaScript.
- **Primary Dependencies**: Existing Bash/coreutils (`mkdir`, `readlink`, `ln`), existing Vitest setup. No dependency or lockfile change.
- **Storage**: `$HOME/.local/node-v26` (existing install/reuse), `$HOME/.local/bin` (existing persistent PATH directory with new command links), temporary clean HOME directories outside Git.
- **Testing**: Existing `__tests__/bootstrap-node.test.js` fixtures plus clean-HOME shell checks in a temporary HOME.
- **Target Platform**: Freebuff Linux workspace and later non-interactive `/bin/bash -c` tool shells; base PATH places `$HOME/.local/bin` before `/usr/local/bin`.
- **Project Type**: Repository bootstrap shell script plus unit tests and Spec Kit records; no application runtime code.
- **Performance Goals**: Constant-time local checks and creation of at most three symlinks; no download or install on repeat execution.
- **Constraints**: No `BASH_ENV`, profile hook, Settings/README change, startup-command expansion, Chromium provisioning, Node 24 fallback, Spec 324 reuse, or PR #2213/Spec 323 changes. No forced overwrite.
- **Scale/Scope**: One existing shell script, one existing test file, `.specify/feature.json`, and Spec 325 artifacts/evidence in a new worktree and PR. Memory Bank files are read and health-checked but not changed because three of them are among the 12 PR #2213 paths that the owner prohibited changing.

## Constitution Check

- **Single source of truth**: `scripts/bootstrap-node.sh` remains the sole Node 26 bootstrap. No competing hook, profile file or second bootstrap is added.
- **Verify before acting**: Current main `6a87b923def75128e739b18c9507e5a3c2451348` was confirmed through GitHub and `cloud_git fetch`; Spec 325 is unused; PR #2214/Spec 324 is closed and unmerged; PR #2213's 12 files were inspected. The candidate uncommitted patch was inspected and found to use `ln -sfn`, which violates the no-overwrite requirement.
- **Sequence**: specify → plan → tasks → implement; Spec 325 artifacts are written before code/test edits.
- **Protect core systems**: No changes to application code, UI, workflows, protected governance files, dependencies, lockfile, Settings, README, PR #2213, Spec 323 or Spec 324 artifacts.
- **Resource conservation**: Only two small links and small Markdown artifacts are added; no binary evidence, new runtime or generated output is committed.

## Project Structure

### Documentation (this feature)

```text
specs/325-node26-tool-shell-persistence/
├── spec.md
├── plan.md
├── tasks.md
├── checklists/
│   └── requirements.md
└── evidence/
    └── clean-home-verification.md
```

### Source Code (repository root)

```text
scripts/bootstrap-node.sh              # existing Node 26 bootstrap; add safe persistent exposure helper
__tests__/bootstrap-node.test.js       # existing bootstrap unit tests; add persistence/conflict/repeat coverage
.specify/feature.json                  # select Spec 325
```

**Structure Decision**: Existing single repository and existing bootstrap/test files; no new runtime module, hook, startup script, dependency or application path.

## Design decisions

### 1. Persistent discovery through the existing PATH directory

Freebuff's non-interactive tool shells do not source profiles or `BASH_ENV`. Their base PATH already searches `$HOME/.local/bin` before `/usr/local/bin`. After the bootstrap validates the Node 26 bin directory, a helper (`_bootstrap_node_expose_bins`) links `node`, `npm` and `npx` into `$HOME/.local/bin`.

The helper is called in both code paths that accept a valid Node 26 bin directory:

1. The fast path where the first `node` on PATH already reports major 26.
2. The path where a candidate or freshly installed prefix is validated.

The bootstrap still exports/prepends the validated Node 26 bin directory for the current startup process. The existing `scripts/bootstrap-pnpm.sh` continues to install pnpm into `$HOME/.local/bin`, and later shells now resolve `node` from the same directory for pnpm's Node runtime.

### 2. Non-destructive, atomic link creation

The helper takes the resolved validated Node 26 bin directory and:

1. Requires an absolute `$HOME` and resolves `$HOME/.local/bin` physically after creating it.
2. Verifies that `node`, `npm` and `npx` all exist as executable files in the validated bin directory. Missing commands fail clearly; no partial Node 26 toolchain is advertised.
3. Returns successfully when the persistent directory is already the validated bin directory, after the three-command presence check.
4. Preflights every destination before creating any link:
   - Absent destination: eligible for creation.
   - Existing symlink: accepted only when its target string equals the validated command or its canonical target equals the validated command's canonical target; otherwise fail without modifying it.
   - Any other existing path (regular file, directory, etc.): fail without modifying it.
5. Creates links with `ln -s -- "$source" "$destination"` and never uses `-f`. A race or permission failure returns non-zero with an actionable message. The creation loop skips destinations already accepted as equivalent symlinks.
6. Keeps helper variables local and unsets both helper functions at the script's existing return/exit cleanup point.

This handles idempotent repeat runs (exact links are skipped and equivalent relative links are accepted) and guarantees conflicting existing paths are preserved with no partial links from the same run.

### 3. Tests

Extend `__tests__/bootstrap-node.test.js`:

- Keep existing reuse/error/safety/direct-execution tests.
- Add fake `npm` and `npx` executables to the Node 26 fixture so the complete command set is validated.
- Add a later-shell persistence test with Node 24 earlier/later on PATH, asserting links and resolved `node`/`npm`/`npx` paths plus Node version; simulate a pnpm command in `$HOME/.local/bin` that invokes `node` to confirm pnpm's runtime resolution.
- Add repeat execution and equivalent-symlink acceptance tests.
- Add conflict tests for a regular file, an unrelated symlink and atomic preflight (no partial links created).
- Add a missing-command test proving incomplete Node 26 bin directories fail before links are created.
- Keep the helper cleanup assertion covering both helper names.

### 4. Clean-HOME verification and honest limits

In a temporary empty HOME with the Freebuff base PATH ordering (Node 24 available later at `/usr/local/bin`), run the existing bootstrap chain (`source scripts/bootstrap-node.sh`, `bash scripts/verify-startup.sh`, `source scripts/bootstrap-pnpm.sh`) from the new worktree. Then launch independent `/bin/bash -c` shells and record exact commands, paths, versions and `pnpm exec node --version`. Repeat the bootstrap. In separate temporary HOMEs pre-create a regular file and an unrelated symlink, confirm the bootstrap fails clearly, preserves content/targets and creates no partial links.

The record MUST state that this is a clean-HOME reproduction, not a genuinely new Freebuff workspace. The actual Settings value `bun install` and README startup instructions remain unchanged, so real fresh-workspace integration verification remains outstanding.

## Verification plan

- `bash -n scripts/bootstrap-node.sh`
- Focused Vitest from the new worktree using the existing workspace toolchain: `__tests__/bootstrap-node.test.js` and `__tests__/freebuff-startup-command.test.js`
- Prettier check/write awareness for changed supported files; report the existing test-file baseline formatting issue accurately and keep the diff minimal.
- Clean-HOME shell checks with exact commands/results recorded in `specs/325-node26-tool-shell-persistence/evidence/clean-home-verification.md`.
- `SPEC_KIT_BASE_REF=6a87b923def75128e739b18c9507e5a3c2451348 ./freebuff-verify.sh --pre-submit` in the new worktree.
- Full build, typecheck, Playwright and PR-triggered workflows are `PENDING — runs after PR creation`; the `scripts/**` path is fail-closed for the trusted visual/build classifiers, so CI may still run those checks even though no application code changes.

## Complexity Tracking

No Constitution Check violations. No extra project, dependency or runtime mechanism is introduced.
