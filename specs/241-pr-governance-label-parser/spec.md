# Feature Specification: Accurate PR Governance Declaration Parsing

**Feature Branch**: fix/241-pr-governance-label-parser

**Created**: 2026-11-29

**Status**: Implemented — regression tests added; full checker suite pending PR CI

**Input**: Fix the Governance and Workflow Verification false failure in PR #2075 (report run 46293641543, job 141479225053). The live PR description has a formal task-group declaration and a Library Markdown table, but the report captures explanatory prose as the task-group value and marks Library reporting missing.

## User Scenarios & Testing

### User Story 1 — Select the formal task-group field (P1)

The report must ignore an explanatory line such as "Task groups selected (`.freebuff/`):" and read the later formal "Task groups selected:" declaration.

**Independent Test**: Build a report from a body containing both lines. The report must contain the actual task-group paths and not the parenthetical fragment.

### User Story 2 — Read a multiline Library value (P1)

The report must recognize the table permitted by PR_SUBMISSION.md when it follows an empty "Library documents consulted:" label on subsequent lines.

**Independent Test**: Build a report from an empty Library label followed by a Markdown header, separator and data row. Governance must pass when the table is a substantive declaration.

## Edge Cases

- Bold labels with colon inside or immediately after the bold span; plain, list-prefixed and blockquote-prefixed labels.
- Lookalike prose before the formal field.
- Leading blank lines before a table or list; the next governance label and Markdown heading delimit the block.
- Missing values, placeholder-only values and empty blocks must continue to fail closed.

## Functional Requirements

- **FR-001**: Recognize only an exact governance label followed immediately by its colon delimiter; intervening parenthetical or explanatory text is not a field label.
- **FR-002**: Support repository-template Markdown forms: bold label with colon inside or after the bold span, underscore label, plain label, and ordinary list/blockquote prefixes.
- **FR-003**: When no inline value follows a valid label, capture the following Markdown block, skip leading blank lines, and stop before another exact governance label, a section heading or a horizontal rule.
- **FR-004**: Preserve existing placeholder rejection, required-field behavior, categories, statuses, approval digests and all non-governance rules.
- **FR-005**: Keep declarations submitter-reported; do not claim independent verification.
- **FR-006**: Add regressions for both PR #2075 defects and prove absent/placeholder-only declarations still fail.

## Success Criteria

- **SC-001**: The Purpose-section lookalike cannot shadow the formal Task groups declaration.
- **SC-002**: A Library Markdown table under its label is read as a non-empty value.
- **SC-003**: The existing report contract suite and new regressions pass without changing any other category or approval rule.

## Assumptions

The PR template and PR_SUBMISSION.md define the accepted format. The fix is limited to the trusted report parser, its tests and these Spec Kit records; no site code, dependencies, workflows, visual assets or existing PR descriptions need to change.
