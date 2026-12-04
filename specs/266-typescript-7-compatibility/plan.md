# Implementation Plan: TypeScript 7 Lucky Meter Compatibility

**Branch**: `266-typescript-7-compatibility` | **Date**: 2026-12-04 | **Spec**: `specs/266-typescript-7-compatibility/spec.md`

**Input**: Feature specification for repairing the TypeScript 7.0.2 errors on PR #2121.

## Summary

Keep the existing TypeScript 7.0.2 update and repair the two helper contracts responsible for all 11 reported errors. Give the season resolver a concrete record return type and type the meter entrance return as the corresponding Motion props. Keep the component, package set, seasonal data and runtime behaviour unchanged; the colour texture highlight remains optional so older saved records without it stay compatible.

## Technical Context

**Language/Version**: JavaScript with JSDoc and TypeScript 7.0.2.

**Primary Dependencies**: Existing Motion 14.14.x package; no new dependencies.

**Storage**: None.

**Testing**: Application Verification (Vitest suite and standalone TypeScript check), OpenNext production build validation and conditional Lucky Meter Playwright coverage.

**Target Platform**: Existing Next.js 16.4.6 application on Cloudflare Workers through OpenNext.

**Project Type**: Next.js web application.

**Performance Goals**: No runtime or rendering changes; no performance impact intended.

**Constraints**:
- Preserve TypeScript 7.0.2 and the existing pnpm lockfile resolution.
- Type-only source changes; no compiler suppressions or component-level casts.
- Keep existing visual baselines and the 495 MiB production build limit.
- Do not alter workflows, QA classifiers, deployment configuration or governance.

**Scale/Scope**: Two existing JavaScript helper files and one Spec Kit feature directory.

## Constitution Check

- **Single source of truth**: PASS — repository AGENTS.md and current PR_SUBMISSION.md remain authoritative.
- **Verify before acting**: PASS — CI logs, exact error sites, helper implementations, Motion's exported public types and the relevant workflows were inspected.
- **Protect core systems**: PASS — no production data, payment, authentication, hosting, secrets or deployment configuration changes.
- **Preservation**: PASS — only JSDoc contracts change; the component and runtime expressions remain untouched.
- **Resource conservation**: PASS — no dependencies or paid services added.
- **QA requirements**: PASS — Application Verification remains required; the source paths are fail-closed for Visual QA, so the existing Playwright coverage remains required.
- **Spec Kit**: PASS — specify, plan and tasks artifacts are included for this repository-changing work.

## Project Structure

### Documentation (this feature)

```text
specs/266-typescript-7-compatibility/
├── spec.md
├── plan.md
└── tasks.md
```

### Source Code

```text
app/lib/lucky-meter/
├── motion-presentation.js
└── sparks-and-seasonal-colours.js
```

**Structure Decision**: Keep the fix inside the existing helper contracts consumed by DailyResonance.tsx. Do not change the consumer or create a new type module.

## Verification Approach

1. Run the standalone TypeScript check using the repository's pinned Node 26 and pnpm environment.
2. Run the full Vitest suite through Application Verification.
3. Run the Next.js/OpenNext production build and verify the combined output remains strictly below 495 MiB.
4. Run the conditional Playwright visual suite against the existing committed baselines; no baseline updates are in scope.
5. Inspect the current-head consolidated report and all six checker categories. ChatGPT's workspace cannot execute the Node 26 project toolchain, so those Node-dependent checks are left to the existing GitHub Actions verification and are not claimed as local passes.

## Complexity Tracking

No constitution violation or additional infrastructure is introduced.
