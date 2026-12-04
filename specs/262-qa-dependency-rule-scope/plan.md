# Implementation Plan: Dependency-Entry Scope for the Changed-Code Review

**Branch**: `262-qa-dependency-rule-scope` | **Date**: 2026-12-04 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/262-qa-dependency-rule-scope/spec.md`

## Summary

The changed-code review treated any added `"key": "value"` line in a `package.json` patch as a dependency, so ordinary script entries produced `dependency-addition` warnings with a `pnpm add test:workbench` suggestion. The fix tracks the enclosing top-level `package.json` object through the hunk's context and added lines and reports the rule only for entries inside a dependency block. Nothing else in the review changes.

## Technical Context

- **Language/Version**: Python 3 standard library only (the workflow runs the module directly and through `unittest`).
- **Primary Dependencies**: None. No package is added, and the module stays offline and read-only.
- **Storage**: None.
- **Testing**: `python3 -m unittest test_review_pr_changes` and the complete `.github/scripts` discovery run.
- **Target Platform**: GitHub Actions PR verification (`visual-qa.yml` runs this module's tests; `pr-verification-report.yml` calls `review_files` for the QA Checker category).
- **Project Type**: Repository QA checker and its regression suite.
- **Performance Goals**: One extra linear pass over an existing patch; no measurable cost.
- **Constraints**: Advisory behaviour, finding format, severities, report rendering and every workflow stay unchanged.

## Constitution Check

- Spec Kit sequence completed in order: specify, plan, tasks, implement.
- The change narrows one advisory rule to evidence the patch actually contains; it does not weaken, skip or redefine a gate, and a warning never fails the check.
- No workflow, checker category, threshold, classifier, approval, test suite or build limit changes.
- The reviewer remains read-only and offline and uses only the standard library.
- The owner's instruction authorizes this checker change; `review_pr_changes.py` is neither a protected nor a governance path.

## Design

### Section tracking

`_dependency_entry_lines(patch)` walks the patch once and returns the new-file line numbers that sit inside a dependency block:

- Each hunk resets the tracked section and brace depth, so state cannot leak between hunks.
- The document's own opening `{` is ignored, so a wholly added `package.json` still exposes its root keys at depth 0.
- At depth 0 a line matching `"<key>": {` sets the current section; braces are counted outside quoted strings so a `{` inside a script command cannot corrupt the depth.
- Membership is decided from the section at the start of the line, so an entry that shares its line with the block's closing brace is still reported.
- Removed lines are skipped: they exist only in the old file, so counting their braces would shift the tracked depth for a new file whose block header replaced a different one.
- Depth returning to 0 clears the section.
- Only `dependencies`, `devDependencies`, `peerDependencies` and `optionalDependencies` count as dependency blocks.

`review_files` computes this once per `package.json` record and passes `dependency_entry` to `_line_findings`, which reports the rule only when the flag is set.

### Behaviour

| Patch evidence | Result |
| --- | --- |
| Added entry inside `scripts`, `engines`, `pnpm` or any other object | No finding |
| Added entry in a hunk whose block header is not visible | No finding (documented miss) |
| Added entry after a visible or context `dependencies`/`devDependencies` header | `dependency-addition` warning, unchanged message and suggestion |
| Any other rule on a `package.json` line | Unchanged |

### Files and boundaries

- `.github/scripts/review_pr_changes.py`: block tracking and the guarded rule; module docstring wording.
- `.github/scripts/test_review_pr_changes.py`: updated dependency fixtures plus the script, invisible-block, context-block and real-hunk regressions.
- `memory-bank/activeContext.md`, `memory-bank/techContext.md`: current state and the durable rule scope.
- `specs/262-qa-dependency-rule-scope/{spec,plan,tasks}.md`: the required Spec Kit stages.

No workflow, dependency, application source, production asset, classifier or visual baseline changes.

## Verification Plan

- `python3 -m unittest test_review_pr_changes` — focused module.
- `python3 -m unittest discover -s .github/scripts -p 'test_*.py'` — complete checker suite.
- A direct `review_files` call with the real `package.json` hunk from PR #2110, confirming zero findings.
- `./freebuff-verify.sh --pre-submit` — whitespace, Spec Kit gate and every checker module.
- PR-triggered workflows remained pending, not claimed as run.

## Risks and trade-offs

- **Missed dependency additions and version changes.** When a dependency is added or its version changes deep inside an alphabetically sorted block, the header is outside the three context lines and the rule stays silent. This is accepted: the advisory must be evidence-backed, and the lockfile plus the Dependency Health category remain the authoritative dependency signals.
- **Fully inline dependency block.** The rule reports one entry per added line, so `"dependencies": { "x": "1.0.0" }` has no per-line entry to report and is an accepted miss. This repository's manifests use the multi-line form.
- **Section detection in unusual JSON.** Braces are counted outside quoted strings; a value spanning lines with an unclosed string would confuse depth, which yields no section and therefore no finding rather than a false positive.

## Complexity Tracking

No constitution violations. The added helper is a single linear pass with no new dependency, configuration or state.
