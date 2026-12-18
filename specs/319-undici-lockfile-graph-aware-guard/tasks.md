# Tasks: Undici Lockfile Graph-Aware Guard

**Input**: `specs/319-undici-lockfile-graph-aware-guard/spec.md` and `plan.md`

**Prerequisites**: Current `package.json` and `pnpm-lock.yaml`, the existing Undici guard, Spec 224 records, `AGENTS.md`, `PR_SUBMISSION.md`, current QA workflows and the Spec Kit templates.

**Tests**: Focused Undici Vitest guard and the full Application Verification suite in GitHub Actions.

## Phase 1 — Inspect and specify

- [x] T001 Inspect PR #2205's current-head Application Verification failure and confirm its actual-versus-expected Undici lockfile versions from the workflow log.
- [x] T002 Verify that all three major-scoped overrides remain in the manifest, while #2205's lockfile graph legitimately contains only Undici 6.29.1 and 8.13.1.
- [x] T003 Inspect the original Spec 224 requirements, the current Undici guard, the Dependabot maintenance exemption, the Spec Kit gate and the applicable PR verification workflows.
- [x] T004 Complete the Spec 319 specification, plan and task list before implementation.

## Phase 2 — Implement the guard correction

- [x] T005 Keep the exact manifest assertions for all three configured major-scoped overrides and the absence of a bare override.
- [x] T006 Replace the assertion that every configured major must occur in the lockfile with non-empty snapshot/edge checks, equality of their distinct version sets, and exact patched-version checks for each major actually present.
- [x] T007 Preserve the explicit 8.12.x rejection and the independent per-major patched-floor checks.
- [x] T008 Review the complete four-file diff and confirm the Dependabot PR's manifest, lockfile and two-file scope remain untouched.

## Phase 3 — Verification

- [ ] T009 Run the focused Vitest guard under the repository's required Node.js 26.x runtime. Local execution is blocked in this ChatGPT workspace; the PR-triggered Application Verification run must provide the result.
- [ ] T010 Confirm the full Vitest suite, TypeScript check, Spec Kit Gate, PR Scope Verification, Verification Integrity, and the consolidated report on the exact PR head.
- [ ] T011 Confirm the trusted visual and build classifiers either run their checks or explicitly prove them not applicable. Do not treat missing or cancelled checks as passes.

## Phase 4 — Delivery and handoff

- [ ] T012 Open one regular, non-draft PR against `main` with the complete truthful handoff body.
- [ ] T013 Inspect the six-category report and re-check the live PR head SHA before handoff; leave the PR open and unmerged.

## Verification Boundary

- No local project test, type check, dependency installation or build is claimed.
- CI results must belong to the exact current PR head.
- No dependency manifest or lockfile is changed by this test-contract repair.
- PR #2205 remains a separate Dependabot-only update and is not edited by this task.
