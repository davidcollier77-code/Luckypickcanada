# Implementation Plan: Immutable GitHub Actions References and Accurate Version Comments

**Branch**: `freebuff/c24436fe0efaccf1965e5676-actions-sha-pinning` | **Date**: 2026-11-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/236-actions-sha-pinning/spec.md`

## Summary

Pin the four remaining mutable action references (`actions/checkout@v4`, `actions/setup-node@v6` in `refresh-docs.yml`; `actions/cache@v6`, `actions/upload-artifact@v7.0.2` in `visual-qa.yml`) to the commit SHAs their current release tags resolve to, and correct two `pnpm/action-setup` comments in `deploy-updater-scheduler.yml` from `v4.0.0` to `v6.1.1`. Update the one test that asserted the mutable cache tag so the caching contract stays covered. Excluded reviewer integrations and all workflow behaviour stay untouched.

## Technical Context

**Language/Version**: GitHub Actions workflow YAML; Node.js 26.x for the repository test that inspects it.

**Primary Dependencies**: `actions/checkout` 4.4.0, `actions/setup-node` 6.5.0, `actions/cache` 6.1.0, `actions/upload-artifact` 7.0.2, `pnpm/action-setup` 6.1.1 — all unchanged in version; only the reference form changes.

**Storage**: N/A.

**Testing**: Vitest (`__tests__/visual-qa-chromium-cache.test.js`), Python checker suites via `./freebuff-verify.sh`, YAML parse of the three edited workflows.

**Target Platform**: GitHub Actions runners (`ubuntu-latest`).

**Project Type**: Next.js web application with GitHub Actions CI.

**Performance Goals**: No change; the same action versions run the same jobs.

**Constraints**: Preserve triggers, permissions, conditions and behaviour; do not modify `pullfrog.yml`, Amazon Q or Graphite; no action upgrades; production build untouched.

**Scale/Scope**: 4 references pinned, 2 comments corrected, 1 test assertion updated, 3 workflow files.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Smallest correct change**: only `uses:` values, their comments and one assertion change.
- **Protected areas**: `.github/workflows/refresh-docs.yml` is a protected file; the owner's task explicitly authorises workflow maintenance, so the PR carries the required authorization declaration. `package.json`, `pnpm-lock.yaml`, `next.config.mjs`, `AGENTS.md` and the deployment workflows are untouched.
- **Security**: pinning removes mutable-tag supply-chain exposure; no gate is weakened, skipped or suppressed.
- **QA checkers**: no checker, threshold, workflow trigger or permission changes.
- **Build size**: not applicable — no application or dependency change.

## Project Structure

### Documentation (this feature)

```text
specs/236-actions-sha-pinning/
├── spec.md
├── research.md
├── plan.md
└── tasks.md
```

### Source Code (repository root)

```text
.github/workflows/refresh-docs.yml            # 2 references pinned
.github/workflows/visual-qa.yml               # 2 references pinned
.github/workflows/deploy-updater-scheduler.yml# 2 comments corrected
__tests__/visual-qa-chromium-cache.test.js    # cache assertion now pins the SHA
.github/workflows/pullfrog.yml                # excluded — unchanged
```

**Structure Decision**: Single project; the change is confined to workflow YAML and one existing Vitest guard.

## Complexity Tracking

No constitution violations. No complexity added.
