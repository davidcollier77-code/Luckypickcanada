# Active Context — Lightweight Pre-Submission Verification (Spec 259)

**Updated:** 2026-12-03  
**Base:** `main` at `1859127d650376377b21b15ca2d5befc72f647ec`  
**Task branch:** `chatgpt/lightweight-pre-submit-verification`  
**Spec Kit feature:** `specs/259-lightweight-pre-submit-verification`

## Current task

Reduce repeated heavyweight local verification in Freebuff Cloud without removing the full local verification path or changing any GitHub Actions gate.

## Implemented

- `freebuff-verify.sh --pre-submit` is the routine local path: staged/unstaged whitespace checks, the current Spec Kit task-artifact gate and all Python QA-checker regression modules.
- No argument and `--full` continue to run the full legacy verification sequence.
- `AGENTS.md` and `PR_SUBMISSION.md` now distinguish local pre-submission work from checks owned by GitHub Actions.
- A Vitest governance contract covers the mode boundary and confirms that Application Verification, Spec Kit Gate, OpenNext validation and Visual QA remain present.
- GitHub workflow files, classifiers, branch rules, package manifests, app code, assets and baselines are unchanged.

## Verification boundaries

- The isolated Bash fixture passed syntax, help, invalid-argument and `--pre-submit` smoke checks. It used a temporary Git repository, a stub task gate and one fixture Python test; it is not a run of the actual repository checker inventory.
- The complete `--pre-submit` command has not been run against a repository checkout in this environment.
- Node.js 26-dependent project checks are not run locally under ChatGPT's Node.js 22 runtime. The repository's PR Actions provide the pinned Node.js 26 environment.
- The root-level `freebuff-verify.sh` path is not exempted by the current fail-closed build or visual classifiers, so OpenNext build validation and Playwright Visual QA are expected to run for this PR.
- Main is protected by the active Main Branch Protection ruleset. The ruleset requires pull requests and blocks branch deletion/non-fast-forward updates. The available integration could not read the classic required-status-check endpoint (403), so additional required check contexts remain unverified; no existing CI workflow has been removed or bypassed.
- Protected-file and governance approvals remain separate, digest-bound owner actions.

## Separate follow-up retained

The previous public-image cleanup remains complete. The known stale references to the removed 480 w Lucky Meter WebP derivative remain in `specs/230-lucky-meter-dimensional-artwork/spec.md` and `plan.md`; they were not changed because this task has one Spec Kit feature scope and this repair needs its own focused PR.

## Collection health snapshot

Measured from the current Git tree before adding this task's text-only Spec Kit records: 157 tracked image files (105,243,988 bytes) repository-wide; 46 images (73,761,509 bytes) under `specs/`; 1,099 existing Spec Kit files. No byte-identical image blobs were found. This task adds no images or other binary files and does not alter evidence captures or baselines.
