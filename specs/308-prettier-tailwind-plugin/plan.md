# Implementation Plan: Prettier and Tailwind CSS Prettier plugin

**Branch**: `freebuff/32c001b642b617c358acc34a` | **Date**: 2026-12-16 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/308-prettier-tailwind-plugin/spec.md`

## Summary

Install `prettier@3.10.3` and `prettier-plugin-tailwindcss@0.8.1` as exact-pinned development dependencies with the repository's pnpm version, then add a root `.prettierrc.json` that enables single quotes, registers `prettier-plugin-tailwindcss` last and points `tailwindStylesheet` at the verified Tailwind CSS v4 entry point `./app/globals.css`. Add a minimal root `.prettierignore`, verify actual class sorting and second-pass idempotence with a temporary TSX fixture, remove the fixture, and complete the repository's Spec Kit, Memory Bank, QA and protected-file PR workflow without changing application code, styles or runtime behaviour.

## Technical Context

**Language/Version**: JSON configuration and pnpm manifest/lockfile; repository Node.js 26.x (26.15.0 observed through `scripts/bootstrap-node.sh`) and pnpm 10.30.3 through `scripts/bootstrap-pnpm.sh`.

**Primary Dependencies**: New exact `devDependencies` `prettier@3.10.3` and `prettier-plugin-tailwindcss@0.8.1`; existing `tailwindcss@4.3.5` and `@tailwindcss/postcss@4.3.5`; existing `pnpm@10.30.3`.

**Storage**: N/A.

**Testing**: Temporary TSX fixture formatted with `pnpm exec prettier` to prove Tailwind sorting, stylesheet resolution and idempotence; `pnpm install --frozen-lockfile`; `./freebuff-verify.sh --pre-submit`; applicable local TypeScript, unit and production build checks; GitHub Actions Application Verification, Validate OpenNext build artifacts, Visual QA, Spec Kit Gate, Protected File Changes, PR Scope Verification and the consolidated PR Verification Report.

**Target Platform**: Repository tooling on Linux; GitHub Actions Ubuntu with Node.js 26 and pnpm 10.30.3; Cloudflare Workers and OpenNext configuration unchanged.

**Project Type**: Next.js web application development tooling configuration.

**Performance Goals**: No runtime, rendered-output or production-build impact. Both new packages are development-only; the production build must stay strictly below 495 MiB.

**Constraints**:
- Limit changes to `package.json`, `pnpm-lock.yaml`, `.prettierrc.json`, `.prettierignore`, required Spec Kit artifacts and Memory Bank updates.
- Do not format existing repository files, change application code or styles, add production dependencies, unnecessary overrides, unrelated packages, CI workflows, Git hooks, editor configuration or unrelated scripts.
- Keep `prettier-plugin-tailwindcss` last in the plugin array and resolve `tailwindStylesheet` relative to the Prettier configuration file.
- Preserve all repository QA, visual QA and governance gates; do not modify `AGENTS.md`, `.docs/` or QA workflows.
- `package.json` and `pnpm-lock.yaml` are protected files: the PR requires the exact Human Authorization declaration and the repository owner's separate approval command.

**Scale/Scope**: Two development dependencies, two root Prettier files, manifest and lockfile updates, four Spec Kit task artifacts, the Spec Kit feature pointer and focused Memory Bank updates.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Single source of truth**: PASS — `AGENTS.md`, `PR_SUBMISSION.md` and the repository QA definitions remain authoritative and unchanged.
- **Verify before acting**: PASS — current manifest, lockfile, Tailwind CSS version, CSS entry point, npm metadata, QA classifiers and existing branches/PRs were inspected before changes.
- **Implementation sequence**: PASS — specify, plan, tasks and implement are completed in order with concise task-scoped artifacts.
- **Protect core systems**: PASS — no payment, authentication, database, deployment, hosting or secret configuration changes. The explicitly requested `package.json` and `pnpm-lock.yaml` edits follow the protected-file approval workflow.
- **Resource conservation**: PASS — existing free tooling only; no paid service, new workflow or production dependency.
- **QA integrity**: PASS — no checker, classifier or workflow is weakened. The fail-closed classifiers require Visual QA and the production build for these changed paths; both remain required.

## Research Findings

1. **npm metadata compatibility (verified 2026-12-16)**: `prettier@3.10.3` is the current latest release with `engines.node` `>=14`. `prettier-plugin-tailwindcss@0.8.1` is the current latest release with `peerDependencies.prettier` `^3.0` (satisfied by 3.10.3), all other listed peers marked optional, and `engines.node` `>=20.19` (satisfied by Node.js 26.x). Both versions are suitable; no substitution is needed.
2. **Tailwind entry point**: `app/globals.css` exists and begins with `@config "../tailwind.config.js";` and `@import "tailwindcss";`. `app/layout.js` imports `./globals.css`, and `postcss.config.cjs` uses `@tailwindcss/postcss`. Together with `tailwindcss@4.3.5` and `@tailwindcss/postcss@4.3.5`, this confirms `./app/globals.css` is the Tailwind CSS v4 entry point.
3. **Ignore policy**: the root `.gitignore` already excludes `node_modules/`, `.next/`, `.open-next/`, `test-results/`, `playwright-report/`, `blob-report/` and other generated paths, and Prettier respects `.gitignore`. The minimal `.prettierignore` will still name `pnpm-lock.yaml` and the relevant generated build, coverage and test-output directories without copying the full `.gitignore`.
4. **Protected files and scope**: `package.json` and `pnpm-lock.yaml` are protected paths in `protected-files.yml` and `pr_verification_report.py`. They are not governance paths in `check_qa_pr_scope.py`. The PR description therefore needs the exact `Human Authorization: APPROVED` declaration and the owner must post the separate `/approve-protected-files <digest>` command; `governance_changes` stays empty.
5. **QA applicability**: `package.json` dependency changes are not scripts-only for the visual classifier, and `.prettierrc.json`/`.prettierignore` are not positively classified as non-rendering or build-exempt. The fail-closed classifiers therefore require the OpenNext build validation and both Visual QA shards in addition to always-required Application Verification. The PR scope declaration sets `visual_impact.required` to true and lists every changed path exactly.
6. **Repository state**: no existing Prettier configuration or dependency was found, and no open pull request or duplicate task branch exists for this work. The temporary verification fixture is created, checked and removed explicitly without being staged.
7. **Research artifact**: no separate `research.md` is needed; the version check is recorded above and no other material unknown remains.

## Project Structure

### Documentation (this feature)

```text
specs/308-prettier-tailwind-plugin/
├── spec.md
├── plan.md
├── tasks.md
└── checklists/
    └── requirements.md
```

### Repository files

```text
.prettierrc.json          # Root Prettier configuration with Tailwind plugin and stylesheet
.prettierignore           # Minimal lockfile and generated-output exclusions
package.json              # Exact-pinned formatter devDependencies
pnpm-lock.yaml            # Consistent lockfile update for both devDependencies
.specify/feature.json     # Active Spec Kit feature pointer
memory-bank/
├── activeContext.md      # Current task and handoff state
├── techContext.md        # Verified Prettier and Tailwind plugin tooling facts
└── progress.md           # Durable milestone record
```

**Structure Decision**: Keep both formatter configuration files at the repository root so Prettier discovers them automatically and resolves `tailwindStylesheet` relative to the root configuration file. No application source, style, script, workflow or editor configuration is touched.

## Complexity Tracking

No constitution violations. No new script, runtime dependency, custom plugin, abstraction, workflow or configuration surface beyond the two requested root Prettier files.
