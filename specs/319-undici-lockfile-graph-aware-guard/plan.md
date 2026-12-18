# Implementation Plan: Undici Lockfile Graph-Aware Guard

**Branch**: `chatgpt/319-undici-lockfile-graph-aware-guard` | **Date**: 2026-12-18 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/319-undici-lockfile-graph-aware-guard/spec.md`

## Summary

Correct the existing Undici regression test so it verifies every Undici version actually present in the pnpm lockfile against the configured patched version for that major. Keep the independent manifest assertions for all three major-scoped overrides. Do not edit the Dependabot PR, its manifest, its lockfile or its narrow maintenance exemption.

## Technical Context

**Language/Version**: JavaScript ES modules; repository Node.js 26.x.

**Primary Dependencies**: Existing Vitest 5.1.2 and Node.js built-in file APIs. No dependency changes.

**Storage**: N/A. The test reads the checked-out `package.json` and `pnpm-lock.yaml`.

**Testing**: Focused `__tests__/undici-security-override.test.js`; the always-required Application Verification workflow subsequently runs the full Vitest suite and TypeScript check.

**Target Platform**: GitHub Actions and supported local Node.js 26.x development environments.

**Project Type**: Test-only dependency-security guard maintenance.

**Performance Goals**: No runtime or production performance change. The focused guard remains a small in-memory text parse.

**Constraints**:
- Preserve the exact manifest override policy: 6.29.1, 7.30.2 and 8.13.1.
- A major-scoped override with no current consumer must not require a synthetic lockfile package or edge.
- Every Undici version actually present must exactly match its configured patched version.
- Preserve non-empty parse guards, snapshot/edge consistency, the 8.12.x rejection and the per-major floor check.
- Do not modify dependency manifests, lockfiles, production code, workflows, Playwright settings, visual baselines or deployment configuration.
- Keep PR #2205 as a pure Dependabot maintenance update. Its allowed two-file scope must not be expanded.

## Research and Confirmed Failure

- PR #2205 head `98d9f469b01c926358b6353d8e03127b0df986c0` failed Application Verification in workflow run `50318072315`.
- Its failing assertion expected the distinct lockfile versions `6.29.1`, `7.30.2` and `8.13.1`, but the actual graph contained `6.29.1` and `8.13.1`. The same PR's `package.json` still declares all three major-scoped overrides.
- Current main's lockfile contains all three versions because current dependencies use all three; the grouped update in #2205 removes the current major-7 consumer. The test's manifest assertion already protects the unused override itself.
- `.github/scripts/qa_skip.py` and `scripts/verify-speckit-task.sh` grant Dependabot maintenance exemptions only to dependency manifests, lockfiles and the designated one-level workflow paths. Adding this test or Spec Kit artifacts to #2205 would invalidate that verified maintenance exemption, so the test repair is deliberately delivered in a separate PR.
- The active feature pointer `.specify/feature.json` is intentionally not changed: open PR #2206 is already carrying the Spec 318 pointer change. The Spec Kit gate resolves the task from changed feature artifacts, so this PR can carry its own three required artifacts without competing for that shared pointer.

## Constitution Check

| Principle | Assessment | Result |
|---|---|---|
| Single Source of Truth | Keep the existing manifest as the policy source; the test reads the same file and validates the lockfile graph against it. | PASS |
| Verify Before Acting | Inspected PR #2205's failing CI log, its dependency diff, the live main manifest/lockfile, the current test, Spec 224 and the QA workflows. | PASS |
| Implementation Sequence | Specify, plan and tasks are written before the test modification. | PASS |
| Protect Core Systems | No application runtime, payment, database, authentication, deployment, secrets or protected-file changes. | PASS |
| Resource Conservation | No package, service, runner or browser tooling is added. | PASS |
| Evidence Integrity | Local Node-dependent tests are not claimed; GitHub Actions is expected to execute the focused and full verification on Node 26. | PASS |

## Design

1. Keep the first test unchanged: it proves that all three policy overrides exist and that no bare global override exists.
2. Parse the existing lockfile snapshots and resolved Undici edges as before.
3. Require both parsed sets to be non-empty and require their distinct, numeric-version-sorted values to match.
4. Iterate only the distinct versions actually present. For each one, derive its major, fail if that major has no configured override, and require the version to equal the exact configured patched release.
5. Retain the explicit 8.12.x edge rejection and the independent lower-bound check.
6. Add no new helper, dependency, runtime behavior or test fixture.

## Project Structure

```text
__tests__/undici-security-override.test.js
specs/319-undici-lockfile-graph-aware-guard/
├── spec.md
├── plan.md
└── tasks.md
```

**Structure Decision**: One existing unit/contract guard and the three required Spec Kit task artifacts. The shared feature pointer remains untouched to avoid conflict with open PR #2206; the task verifier discovers the feature from the artifact paths.

## Verification Plan

| Check | Method | Expected scope |
|---|---|---|
| Focused Undici guard | `pnpm exec vitest run __tests__/undici-security-override.test.js` | Prove both current main's three-major graph and #2205's two-major graph are accepted when each actual version matches its major override. |
| Full unit suite | `pnpm run test` in Application Verification | Ensure the revised guard does not regress other tests. |
| TypeScript | `pnpm exec tsc --noEmit` in Application Verification | Standard always-required type check. |
| Spec Kit Gate | `bash scripts/verify-speckit-task.sh` in GitHub Actions | Verify all three feature artifacts are present in the PR diff. |
| PR Scope Verification | Trusted `check_qa_pr_scope.py` | Verify exact declared paths; no scope expansion. |
| Visual QA | Trusted path classifier | The changed test and Spec Kit docs are non-rendering; unknown paths remain fail-closed. |
| OpenNext build | Trusted build applicability classifier | No build-affecting path is changed; a skip is acceptable only if independently proven by the trusted classifier. |
| Dependency Health | Consolidated PR report | Always runs; no dependency manifest or lockfile changes are part of this PR. |

## Verification Limitations

- This ChatGPT workspace does not have a local repository checkout, and the required Node.js 26 project runtime is unavailable here. No local Vitest, TypeScript, pnpm install, repository script or build command is claimed.
- GitHub Actions will provide the executable test, type-check and governance evidence after PR creation. A pending or missing CI result is not a pass.
- This test-only change does not require a production build or new build-size measurement; if the trusted build classifier requests a build, its result remains authoritative.
