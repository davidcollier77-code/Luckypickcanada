# Implementation Plan: Accurate PR Governance Declaration Parsing

**Branch**: fix/241-pr-governance-label-parser | **Date**: 2026-11-29 | **Spec**: specs/241-pr-governance-label-parser/spec.md

**Input**: Feature specification for the false Governance failure on PR #2075.

## Summary

Replace the permissive line-prefix regex with exact label recognition. When a recognized label has no inline value, read the following Markdown content block through its table/list rows, stopping at another governance label or a section boundary. Keep all five required fields, placeholder checks, category outcomes and approval semantics unchanged.

## Technical Context

**Language/Version**: Python 3, standard library only.

**Primary Dependencies**: None added.

**Storage**: None.

**Testing**: PYTHONPATH=.github/scripts python3 -m unittest test_pr_verification_report -v. The Visual QA workflow's always-required Application Verification job runs this Python checker suite on Node.js 26 / pnpm 10.30.3.

**Target Platform**: Trusted-base-branch GitHub Actions PR Verification Report and repository Python unit tests.

**Constraints**: No application, dependency, workflow, security, payment, database, deployment, visual asset or PR-description changes. No weakening of fail-closed placeholder and required-field checks. Build size is unaffected.

**Scale/Scope**: One parsing helper and focused regression tests in .github/scripts; the three required Spec Kit artifacts.

## Constitution Check

- **Single source of truth**: PASS — PR_SUBMISSION.md and the pull-request template define the declaration shape; AGENTS.md remains unchanged.
- **Verify before acting**: PASS — the live PR body, failed job, parser, tests, report workflow and Application Verification test command were inspected.
- **Protect core systems**: PASS — no application, payment, authentication, database, deployment or secrets code changes.
- **Resource conservation**: PASS — no dependencies, external services, build, or paid resource.
- **Development workflow**: PASS — the feature follows specify, plan, tasks and implement; the Spec Kit gate discovers the three changed artifacts.
- **QA requirements**: PASS — preserve all governance and report checks; regression tests pin both observed errors and existing fail-closed behavior.
- **Governance approval**: REQUIRED — the parser is part of the consolidated governance report; the PR must declare this governance change and receive the emitted owner digest approval.

## Project Structure

- .github/scripts/pr_verification_report.py — exact label and multiline-block parsing.
- .github/scripts/test_pr_verification_report.py — regression coverage.
- specs/241-pr-governance-label-parser/{spec,plan,tasks}.md — task artifacts.

## Phase 0 — Research

The failed report was generated for PR #2075 at HEAD 482a5c2bf5b811fc2be46436690fea3448356c08. The PR body contains a Purpose-section lookalike before the actual Task groups declaration. The current matcher accepts arbitrary text between the label words and colon, so it returns the lookalike. The Library field is a valid label followed by a Markdown table on subsequent lines; the current helper only returns same-line text and therefore returns empty.

PR_SUBMISSION.md explicitly allows a small Library table or a statement that no .docs/ document applied. The template uses exact bold labels with a colon. The report workflow's Application Verification job runs test_pr_verification_report alongside the other checker suites.

## Phase 1 — Design

1. Match only exact label forms used by the repository template: bold with the colon inside or after the bold span, underscore, and plain text. Allow only normal list/blockquote prefixes.
2. Ignore the Purpose-section lookalike because the label words are followed by parenthetical text rather than the delimiter.
3. For an empty inline value, collect the following Markdown block after leading blank lines. Stop before another exact governance label, a heading or a horizontal rule. Preserve table/list lines so the existing non-empty and placeholder checks evaluate the actual declaration.
4. Keep the five labels, stage/artifact checks, placeholder heuristic, status logic, report categories and approval digest logic unchanged.

## Verification

- Targeted regression probe: reproduce the old helper's wrong task-group capture and empty Library result, then assert the exact matcher reads the formal task-group line and following table.
- Run the full test_pr_verification_report suite in CI through Application Verification; it is not replaced by the standalone probe.
- Check the report against a PR body shaped like #2075 and confirm the new parser records both declarations.
- Build, browser and production-size checks are not applicable to a Python-only report parser change. Do not claim they ran locally.
