# Implementation Plan: Justified Patch and Minor Dependency Maintenance

**Branch**: `freebuff/c24436fe0efaccf1965e5676-dependency-maintenance` | **Date**: 2026-11-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/237-dependency-patch-minor-maintenance/spec.md`

## Summary

Move the eight direct dependencies named in the audit to their newest stable release inside the current major, after verifying registry metadata, release notes, peer requirements and advisories: `@neondatabase/serverless` 1.2.2, `@upstash/redis` 1.41.1, `dompurify` 3.5.0, `sharp` 0.35.6, `vitest` 5.1.2, `@types/node` 26.6.11, `resend` 6.41.0 and `@stripe/stripe-js` 10.4.0. Regenerate the lockfile with pnpm 10.30.3, review it at package-snapshot level, and verify with the type check, the full unit suite and a clean production build. No major version, platform or configuration change is included.

## Technical Context

**Language/Version**: JavaScript/TypeScript on Node.js 26.13.0; pnpm 10.30.3 (unchanged).

**Primary Dependencies**: Next.js 16.4.6, React 19.3.1, `@opennextjs/cloudflare` 1.20.19, Wrangler 4.168.0, Three.js, GSAP, Stripe 23.2.0, `@marsidev/react-turnstile` 1.6.3 — all unchanged.

**Storage**: Neon serverless Postgres and Upstash Redis clients (version bump only, no API change).

**Testing**: Vitest 5.1.2 (full suite), `tsc --noEmit`, `next build`, dependency-management guard.

**Target Platform**: Cloudflare Workers via OpenNext; GitHub Actions CI on `ubuntu-latest`.

**Project Type**: Next.js App Router web application.

**Performance Goals**: No change; only patch/minor library internals move.

**Constraints**: No downgrade, no major change, no platform change, build strictly below 495 MiB, no workflow or configuration change.

**Scale/Scope**: 8 direct dependencies, 1 manifest, 1 lockfile.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Smallest correct change**: two files (`package.json`, `pnpm-lock.yaml`) plus task artifacts and Memory Bank.
- **Protected areas**: `package.json` and `pnpm-lock.yaml` are protected files; the assigned task explicitly authorises dependency maintenance, so the PR carries the required authorization declaration. `next.config.mjs`, `AGENTS.md`, workflows and deployment configuration are untouched.
- **Security**: advisories checked for old and new versions via OSV; `dompurify` 3.5.0 is an upstream security release. No suppression or gate weakening.
- **Preserved platform**: Node 26.x, pnpm 10.30.3, overrides, `onlyBuiltDependencies`, Next/React/OpenNext/Wrangler/Three/GSAP/Stripe/Turnstile unchanged.
- **QA checkers**: unchanged; the manifest change is expected to keep Visual QA applicable.
- **Build size**: clean-build measurement required and recorded.

## Project Structure

### Documentation (this feature)

```text
specs/237-dependency-patch-minor-maintenance/
├── spec.md
├── research.md
├── plan.md
└── tasks.md
```

### Source Code (repository root)

```text
package.json      # eight specifiers updated; nothing else
pnpm-lock.yaml    # regenerated with pnpm 10.30.3, never hand-edited
```

**Structure Decision**: Single project; a manifest and lockfile change with no application source edit.

## Complexity Tracking

No constitution violations. No complexity added.
