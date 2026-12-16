# Implementation Plan: Spec Kit updater managed-output scope

**Branch**: `fix/spec-kit-managed-output-scope` | **Date**: 2026-12-16 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/307-spec-kit-managed-output-scope/spec.md`

## Summary

Align the two existing trusted Spec Kit updater path allowlists with the installed Spec Kit integration manifest. The current gate already verifies the GitHub Actions author, updater branch, repository identity, comparison base and complete committed path set; its path allowlist is simply incomplete. Extend only the approved `update/spec-kit` file families in `scripts/verify-speckit-task.sh` and `.github/scripts/qa_skip.py`, then exercise the same real-world runtime-script path in the shell, Python and report-level regressions.

## Technical Context

**Language/Version**: Bash 3.2-compatible shell; Python 3 standard library.

**Primary Dependencies**: Existing Bash, Git, Python `re` and `pathlib`; no new dependency.

**Storage**: Git-tracked Spec Kit integration manifests and templates only; no runtime data changes.

**Testing**: `scripts/test-verify-speckit-task.sh`, `.github/scripts/test_qa_skip.py`, and `.github/scripts/test_pr_verification_report.py`. GitHub's Application Verification and Spec Kit Gate remain authoritative for execution.

**Target Platform**: GitHub Actions on Ubuntu; the shell verifier remains compatible with the repository's documented Bash portability target.

**Project Type**: Repository governance and CI verification tooling.

**Performance Goals**: No meaningful runtime increase; path classification remains a bounded, local string match per changed file.

**Constraints**:
- Keep the trust checks, branch names, PR author evidence, repository identity and complete-change-set requirements unchanged.
- Allow only the 17 exact currently installed paths: integration metadata, the `generic` and `speckit` manifests, six Bash scripts plus one Python helper, five templates and the exact installed `.specify/.gitignore`. No directory or extension glob is permitted.
- Keep the Python and shell allowlists aligned.
- Do not add a blanket `.specify/` exemption, bypass a checker, or modify any workflow trigger, permission, schedule or job condition.
- No application, dependency, deployment, secret, database, payment, authentication, visual or `.docs/` changes.
- The ChatGPT startup preflight reports Node.js 22 while the repository requires Node.js 26; therefore no repository scripts, tests or project commands will be run locally. GitHub Actions is the required execution environment for the regression suites.

**Scale/Scope**: Two trusted-updater verifiers, three existing regression files, three Spec Kit task artifacts, and three relevant Memory Bank records. No new workflow or dependency.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Single source of truth**: PASS — `AGENTS.md` and `PR_SUBMISSION.md` remain authoritative; the updater allowlist is aligned with the installed Spec Kit integration manifest without creating a competing governance document.
- **Verify before acting**: PASS — the actual PR #2185 changed-file list and failing job log, current Spec Kit manifest, Spec Kit Gate, updater-verification helper, report implementation and their regression tests were inspected.
- **Protect core systems**: PASS — no application, payment, authentication, database, deployment, secret or protected workflow configuration changes.
- **Resource conservation**: PASS — no dependency, paid service, install, build or browser session is added.
- **Development workflow**: PASS — specify, plan, tasks and implement are recorded in this feature; the existing Spec Kit gate stays enabled.
- **QA integrity**: PASS — only the exact updater-maintenance allowlist is widened; all identity and diff checks remain fail-closed, and the Python report verifier is covered alongside the shell gate.

## Research Findings

1. GitHub Actions job `Spec Kit Task Artifacts` failed because the changed path `.specify/scripts/bash/common.sh` was outside the shell verifier's allowlist.
2. PR #2185 is authored by `github-actions[bot]` on `update/spec-kit`; GitHub recorded the owner's approval for commit `76470d58a294194d5c73a9a8d561ecfb40ab763d`.
3. The current installed `.specify/integrations/speckit.manifest.json` explicitly lists the six Bash scripts, `markdown_sections.py`, five templates and `.specify/.gitignore`; the updater PR also changes the two exact integration manifests and two root state files.
4. `.github/scripts/qa_skip.py` repeats the same incomplete file allowlist for the consolidated Governance category, while `.github/scripts/pr_verification_report.py` already consumes that helper.
5. The current shell regression, Python helper regression and report-level regression each cover only integration metadata/manifest files for the Spec Kit updater; none exercises the managed runtime script that failed.

## Project Structure

### Documentation (this feature)

```text
specs/307-spec-kit-managed-output-scope/
├── spec.md
├── plan.md
└── tasks.md
```

### Source and regression coverage

```text
scripts/
├── verify-speckit-task.sh
└── test-verify-speckit-task.sh
.github/scripts/
├── qa_skip.py
├── test_qa_skip.py
└── test_pr_verification_report.py
memory-bank/
├── activeContext.md
├── techContext.md
└── progress.md
```

**Structure Decision**: Extend the established checkers and tests in place. The report already calls the shared Python helper; no report implementation or workflow change is necessary.

## Complexity Tracking

No constitution violations. No new abstraction, dependency, workflow, automation service or configuration surface is introduced.
