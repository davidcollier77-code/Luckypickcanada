# Implementation Plan: GitHub Actions Runtime and Action-Version Upgrade

**Branch**: `freebuff/97eb3ee988fb5079a8f58551` | **Date**: 2026-11-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/246-actions-runtime-upgrade/spec.md`

## Summary

Replace the retired-runtime action pins with the current supported releases at the same verified levels of behaviour: all 20 `actions/checkout` references move from `v4.4.0`/`v4.2.2` to `v7.0.1` (`3d3c42e5…`), all 10 `actions/setup-node` references move from `v6.5.0` to `v7.1.0` (`949feb24…`), and the single `github/codeql-action/upload-sarif` reference moves from `v4.39.4` to `v4.39.5` (`915412ff…`, annotated tag dereferenced). Each reference stays a full 40-character SHA with an accurate release comment. No trigger, permission, concurrency group, condition, environment variable, runner, timeout, step order, input, script, cache key or deployment safeguard changes. A focused regression test pins the upgraded references and the privileged-checkout rule.

## Technical Context

**Language/Version**: GitHub Actions workflow YAML; Node.js 26.x for the repository's Vitest suite that inspects it.

**Primary Dependencies**: `actions/checkout` 7.0.1, `actions/setup-node` 7.1.0, `github/codeql-action/upload-sarif` 4.39.5. Unchanged: `pnpm/action-setup` 6.1.1, `actions/cache` 6.1.0, `actions/upload-artifact` 7.0.2, `actions/download-artifact` 8.0.2, `astral-sh/setup-uv` 10.4.0, `microsoft/DevSkim-Action` 1.0.16, `peter-evans/create-pull-request` 8.1.3.

**Storage**: N/A.

**Testing**: Vitest (`__tests__/workflow-action-pins.test.js`, new; existing `__tests__/workflow-pnpm-setup-order.test.js`, `__tests__/actions-cache-policy.test.js`, `__tests__/visual-qa-chromium-cache.test.js`), the Python checker suites via `./freebuff-verify.sh`, and YAML parsing of the edited workflows.

**Target Platform**: GitHub Actions runners (`ubuntu-latest`), which support the `node24` action runtime.

**Project Type**: Next.js web application with GitHub Actions CI.

**Performance Goals**: No change; the same jobs run the same steps. The first run after merge may re-save caches only if the action's own cache version changes; key construction is verified unchanged.

**Constraints**: Preserve every workflow contract; do not modify `pullfrog.yml`, Amazon Q or Graphite; no other action version changes; no application, dependency, lockfile or production configuration changes; keep the production build strictly below 495 MiB.

**Scale/Scope**: 31 references upgraded across 13 workflow files, 1 new focused test, Spec Kit and Memory Bank records.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Smallest correct change**: only `uses:` values and their trailing comments change in workflows, plus one new test and the task records.
- **Protected areas**: `.github/workflows/deploy-open-next.yml`, `.github/workflows/validate-open-next-repair.yml`, `.github/workflows/refresh-docs.yml` and `.github/workflows/protected-files.yml` are protected files. The owner's task explicitly authorises only their action-reference and release-comment changes, so the PR carries the required authorization declaration and leaves the owner-controlled gate alone. `AGENTS.md`, `package.json`, `pnpm-lock.yaml`, `next.config.mjs`, `wrangler.jsonc` and the deployment safeguards are untouched.
- **Security**: the upgrade adds the checkout v7 fork-PR guard rather than disabling it; every privileged workflow was inspected and already checks out trusted code. No gate is weakened, skipped or suppressed.
- **QA checkers**: no checker, threshold, workflow trigger, shard, retry, worker count or permission changes. The new test strengthens coverage.
- **Build size**: not applicable — no application or dependency change; the existing build is unchanged and remains far below the 495 MiB cap.

## Project Structure

### Documentation (this feature)

```text
specs/246-actions-runtime-upgrade/
├── spec.md
├── research.md
├── plan.md
└── tasks.md
```

### Source Code (repository root)

```text
.github/workflows/cache-seeding.yml             # 2 checkout, 1 setup-node
.github/workflows/deploy-open-next.yml          # 2 checkout, 2 setup-node   (protected)
.github/workflows/deploy-updater-scheduler.yml  # 2 checkout, 2 setup-node
.github/workflows/devskim.yml                   # 2 checkout, 1 upload-sarif
.github/workflows/pr-scope-verification.yml     # 1 checkout
.github/workflows/pr-verification-report.yml    # 1 checkout
.github/workflows/protected-files.yml           # 1 checkout                 (protected)
.github/workflows/refresh-docs.yml              # 1 checkout, 1 setup-node   (protected)
.github/workflows/spec-kit-gate.yml             # 1 checkout
.github/workflows/update-spec-kit.yml           # 1 checkout, 1 setup-node
.github/workflows/validate-open-next-repair.yml # 2 checkout, 1 setup-node   (protected)
.github/workflows/verification-integrity.yml    # 1 checkout
.github/workflows/visual-qa.yml                 # 3 checkout, 2 setup-node
.github/workflows/pullfrog.yml                  # excluded — unchanged
__tests__/workflow-action-pins.test.js          # new focused regression coverage
.specify/feature.json                           # active feature pointer
memory-bank/activeContext.md                    # current work
memory-bank/progress.md                         # milestone
memory-bank/techContext.md                      # verified action pin facts
```

**Structure Decision**: Single project; the change is confined to workflow YAML and one new Vitest guard.

## Complexity Tracking

No constitution violations. No complexity added.
