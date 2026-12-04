# Tasks: Dependency-Entry Scope for the Changed-Code Review

**Input**: Design documents from `specs/262-qa-dependency-rule-scope/`

**Prerequisites**: `plan.md`, `spec.md`

## Phase 1: Reproduce and scope

- [x] T001 Reproduce the false positive against the real `package.json` hunk from PR #2110 and confirm both reported findings are script entries.
- [x] T002 Confirm `.github/scripts/review_pr_changes.py` is neither a protected nor a governance path, and that the PR Verification Report runs the trusted `main` copy of the checker.

## Phase 2: US1 — Script entries are not dependencies (P1)

- [x] T003 Add dependency-block tracking to `.github/scripts/review_pr_changes.py` (`_dependency_entry_lines`, `_brace_delta`) and guard the rule in `_line_findings`.
- [x] T004 Add the `scripts`-block, visible-hunk and real-#2110-hunk regression tests in `.github/scripts/test_review_pr_changes.py`.
- [x] T005 Confirm the real hunk now yields zero findings.

## Phase 3: US2 — Real dependency additions still report (P1)

- [x] T006 Keep the positive case and its suggestion contract by updating the dependency fixtures to include a visible dependency block.
- [x] T007 Add the context-only block-header regression at the correct new-file line.

## Phase 4: US3 — No regression elsewhere (P2)

- [x] T008 Run the focused module and the complete `.github/scripts` suite.

## Phase 5: Records

- [x] T009 Record the current task and the durable rule scope in `memory-bank/activeContext.md` and `memory-bank/techContext.md`.
- [x] T010 Complete the Spec Kit artifacts and run `./freebuff-verify.sh --pre-submit`.

## Phase 6: Post-submission review repair

- [x] T011 Verify Pullfrog's P2 finding: an added `package.json` whose hunk includes the document's opening brace reported no dependencies (confirmed with a hand-built patch).
- [x] T012 Verify the second P2 variant: an entry sharing its line with the block's closing brace was dropped (confirmed).
- [x] T013 Ignore the document's own opening brace and decide membership from the section at the start of the line; add both regressions.

## Phase 7: Second review round

- [x] T014 Verify Pullfrog's remaining P2: a fully inline dependency block is not reported. Confirmed; it is a per-line rule with no per-line entry, so it is documented as an accepted miss and pinned.
- [x] T015 Verify Graphite's removed-line finding by simulating its suggested change: skipped removed lines are required, and counting their braces drops a real addition when a block header replaces a different one. Added a regression that would fail under that suggestion.

## Verification record

| Check | Result |
| --- | --- |
| `PYTHONPATH=.github/scripts python3 -m unittest test_review_pr_changes` | 81 tests, OK |
| `python3 -m unittest discover -s .github/scripts -p 'test_*.py'` | 427 tests, OK |
| Hand-built probes (added file with root brace, entry closing its block, scripts under root brace, invisible block) | warnings exactly where expected |
| `review_files` on the real PR #2110 `package.json` hunk | `PASS`, 0 findings (previously 2 script-entry warnings) |
| `git diff --check` / `./freebuff-verify.sh --pre-submit` | Recorded in the PR description |

## Notes

- The application build, TypeScript, Vitest and Playwright are not affected by a Python checker change; the PR-triggered workflows remain authoritative for them.
- No workflow, dependency, application source or baseline is changed.
