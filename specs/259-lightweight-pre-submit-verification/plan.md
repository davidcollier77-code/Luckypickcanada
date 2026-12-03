# Implementation Plan: Lightweight Pre-Submission Verification

**Branch**: `259-lightweight-pre-submit-verification` | **Date**: 2026-12-03 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/259-lightweight-pre-submit-verification/spec.md`

## Summary

Add a dependency-free `--pre-submit` path to `freebuff-verify.sh` for routine local checks, preserve its full legacy verification body as the no-argument default and `--full`, and align the Freebuff operating instructions and canonical PR handoff document. Keep all existing GitHub Actions workflows and gate logic unchanged.

## Technical Context

- **Language/Version**: Bash compatible with the repository's existing script conventions; Python 3 for existing QA checker tests.
- **Primary Dependencies**: Git and Python 3 in lightweight mode. No new packages or dependencies.
- **Storage**: None.
- **Testing**: Bash syntax and argument-path smoke checks; existing Python checker regression modules; the Vitest governance contract test in PR CI.
- **Target Platform**: Freebuff Cloud local workspace and GitHub Actions.
- **Project Type**: Repository verification script and governance documentation.
- **Performance Goals**: Avoid repeating dependency installation, TypeScript, full Vitest and local application build work during routine PR preparation.
- **Constraints**: Preserve full local verification, exact CI check responsibilities, all fail-closed classifiers, the 495 MiB build limit and protected-file/owner-approval rules.

## Constitution Check

- Spec Kit sequence completed in order: specify, plan, tasks, implement.
- The scope is limited to verification workflow efficiency and its direct governance/regression records.
- No QA checker, approval, branch rule, workflow trigger, status, test suite, classifier or build limit is weakened, skipped or redefined.
- The full local verification command remains available and retains its legacy default behavior.
- Existing CI owns the existing PR-level verification. No workflow edits are required.
- Protected governance changes remain isolated to one dedicated governance pull request and retain both owner authorization mechanisms.

## Design

### Verification modes

- Default/no arguments: preserve the original full verification sequence.
- `--full`: explicitly select the same full verification sequence.
- `--pre-submit`: check Git and Python 3 availability, staged/unstaged whitespace, the current task's Spec Kit artifact gate, and every Python QA-checker regression module.
- Unsupported arguments or extra arguments: print usage and exit 2.

The lightweight branch exits before the existing dependency bootstrap and full local checks. The original full body is retained after the branch, unchanged.

### Local and CI responsibility boundary

| Check | Routine local `--pre-submit` | Pull-request CI |
| --- | --- | --- |
| Staged/unstaged whitespace | Run | Other PR scope checks remain unchanged |
| Current task Spec Kit artifacts | Run | Spec Kit Gate runs the task gate and its regression suite |
| All Python QA-checker test modules | Run | Application Verification runs its explicit checker subset; Protected File Changes runs its trusted classifier test |
| Dependency installation | Skip | Application Verification installs the frozen lockfile |
| TypeScript and full Vitest suite | Skip | Application Verification runs both |
| Documentation-refresh regression | Skip | Application Verification runs it |
| Next build and 495 MiB cap | Skip | Validate OpenNext Repair runs when the trusted build classifier requires it |
| OpenNext and Wrangler validation | Skip | Validate OpenNext Repair runs when applicable |
| Playwright/Visual QA | Skip | Visual QA runs when the trusted visual classifier requires it |
| Scope, protected-file authorization and verification integrity | Review source requirements only | Trusted PR workflows continue their current checks |

The local Python discovery retains checker regression coverage beyond the seven Python modules explicitly run by Application Verification. The remaining PR CI coverage is not assumed to be interchangeable with local checks.

### Files and boundaries

- `freebuff-verify.sh`: add argument handling and the lightweight early-exit path; retain the complete original body.
- `AGENTS.md`: replace the routine Freebuff verification instruction with the local/CI division while preserving the 207-line regression budget.
- `PR_SUBMISSION.md`: update the routine command and document exact CI ownership and conditionality.
- `__tests__/agent-governance-single-source.test.js`: assert mode separation, documentation alignment and continued presence of existing CI checks.
- `memory-bank/activeContext.md`: replace stale task context with this current governance task and record known separate follow-up work.
- `specs/259-lightweight-pre-submit-verification/{spec,plan,tasks}.md`: record the required Spec Kit stages.
- No workflow, classifier, branch protection, dependency, application code, production asset or visual baseline is changed.

## Verification Plan

1. Run `bash -n freebuff-verify.sh`.
2. Smoke-test help, invalid arguments and the lightweight branch in an isolated Git fixture. Stub `pnpm`, `node` and `npm` to fail if invoked.
3. Review the full local runner body to confirm the no-argument and `--full` paths preserve the original commands.
4. Run the repository Python checker suite where an actual checkout is available; record any environment limitation honestly.
5. Let Application Verification run the governance Vitest contract, full unit suite, TypeScript and docs-refresh checks on Node.js 26.
6. Preserve the current OpenNext/Visual QA classifiers and verify their actual PR results for this head.

## Risks and Mitigations

| Risk | Mitigation |
| --- | --- |
| Lightweight mode accidentally runs expensive commands | Regression test scans the isolated pre-submit branch for Node/npm/pnpm commands; fixture smoke test places failing stubs on PATH |
| Full verification is lost or changes silently | Keep the legacy body intact; no arguments and `--full` both select it; regression test asserts full mode |
| Local mode silently drops checker coverage | Run all Python checker test modules locally, not only the Application Verification subset |
| CI safeguards are narrowed to improve cost | Leave workflows and trusted classifiers unchanged; regression test asserts existing jobs and checks remain present |
| Governance change is mixed with unrelated code | One dedicated governance PR, one Spec Kit feature directory, and the existing protected-file/approval gates |
