# Active Context — Dependency-Entry Scope for the Changed-Code Review (Spec 262)

**Updated:** 2026-12-04
**Base:** `main` at `a9ce8475ee825f434a94a85fbc763a84f40306b5`
**Task branch:** `freebuff/qa-dependency-rule-scope`
**Spec Kit feature:** `specs/262-qa-dependency-rule-scope`

## Current task

The automated changed-code review reported every added `"key": "value"` line in a `package.json` patch as `dependency-addition`. On PR #2110 it flagged both the new `test:workbench` script and the unrelated `test:visual:swiftshader` rewrite, and suggested `pnpm add test:workbench`. The owner asked for script entries to stop being reported.

## Implemented

- `.github/scripts/review_pr_changes.py` reports `dependency-addition` only for an entry the patch shows inside `dependencies`, `devDependencies`, `peerDependencies` or `optionalDependencies`. `_dependency_entry_lines` tracks the enclosing top-level key across a hunk's context and added lines, ignores braces inside quoted strings and resets at every hunk.
- An entry whose block header is outside the hunk is not guessed at: the rule can miss a dependency added or version-bumped deep inside a sorted block, but it never invents one. The lockfile and the Dependency Health category remain the authoritative dependency signals.
- The document's own opening brace is ignored and membership is decided from the section at the start of the line, so a wholly added `package.json` and an entry sharing its line with the block's closing brace are still reported. Both were Pullfrog's P2 findings and are pinned by regression tests.
- Two further review claims were settled with tests: a fully inline dependency block is an accepted miss because the rule reports per-line entries, and removed diff lines stay skipped because they exist only in the old file (counting their braces hides a real addition when a block header replaces a different one).
- No workflow, severity, finding format, threshold or other rule changed; the reviewer is still advisory, offline and standard-library only.

## Verification

- Focused module: `PYTHONPATH=.github/scripts python3 -m unittest test_review_pr_changes` — 81 tests, OK.
- Complete suite: `python3 -m unittest discover -s .github/scripts -p 'test_*.py'` — 427 tests, OK.
- The real PR #2110 `package.json` hunk now returns `PASS` with zero findings (previously two script-entry warnings).

## Open handoff

PR #2110 (`specs/261-workbench-audio-quality`) remains open, non-draft and unmerged for the owner, with its own approvals and report. Its QA Checker category is `PASSED` and carries the two advisory warnings this task removes; the report runs the trusted `main` copy of the checker, so those warnings clear only after this fix merges.

## Collection health snapshot

Measured from the current Git tree: 157 tracked images repository-wide (105,243,988 bytes), 46 images under `specs/` (73,761,509 bytes) and 1,105 files under `specs/`. This task adds three text-only Spec Kit files, a Python checker edit, its regression test and Memory Bank text; it adds no image, binary or capture and does not change any evidence collection or baseline. No cleanup was needed.
