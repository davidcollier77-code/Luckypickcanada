# Feature Specification: Dependency-Entry Scope for the Changed-Code Review

**Feature Branch**: `262-qa-dependency-rule-scope`

**Created**: 2026-12-04

**Status**: Implemented

**Input**: Owner direction: "Fix the QA changed-code review so package.json script entries stop being reported as dependency additions, since it flagged both the new test:workbench script and an unrelated existing one."

## User Scenarios & Testing

### User Story 1 — Script entries are not reported as dependencies (Priority: P1)

A contributor adds or re-writes a `package.json` script. The automated changed-code review must not tell them a package called `test:workbench` or `test:visual:swiftshader` was added, and must not suggest running `pnpm add` for a script name.

**Why this priority**: The false positive appeared on every script change and produced an absurd, unactionable suggestion, which trains reviewers to ignore the checker.

**Independent Test**: Feed the review the real `package.json` hunk that flagged PR #2110 and confirm it reports no findings.

**Acceptance Scenarios**:

1. **Given** an added entry inside a `scripts` block, **When** the changed-code review runs, **Then** no `dependency-addition` finding is produced.
2. **Given** the exact hunk that re-writes `test:visual:swiftshader` and adds `test:workbench`, **When** the review runs, **Then** the report is `PASS` with zero findings.
3. **Given** an added entry in any other non-dependency object such as `engines` or `pnpm`, **When** the review runs, **Then** no `dependency-addition` finding is produced.

---

### User Story 2 — A real dependency addition is still reported (Priority: P1)

A contributor adds an npm dependency inside a dependency block. The advisory warning, its message and its `pnpm add` suggestion must still appear.

**Why this priority**: Removing the false positive must not remove the rule's actual purpose.

**Independent Test**: Add an entry under a visible `dependencies` or `devDependencies` block and confirm one `dependency-addition` warning with the package name in the suggestion.

**Acceptance Scenarios**:

1. **Given** an added entry inside a dependency block that the patch shows, **When** the review runs, **Then** exactly one `dependency-addition` warning names that package and suggests `pnpm add <package>`.
2. **Given** a dependency entry in a block whose header is visible only as unchanged context, **When** the review runs, **Then** the warning is still produced at the correct new-file line.

---

### User Story 3 — Every other reviewer rule is unchanged (Priority: P2)

A maintainer needs the rest of the changed-code review to behave exactly as before, including for lines inside `package.json`.

**Why this priority**: The change is a scope correction for one rule, not a redesign of the reviewer.

**Independent Test**: Run the complete Python checker regression suite and confirm the same tests pass, with only the dependency fixtures updated to carry a dependency block.

**Acceptance Scenarios**:

1. **Given** a hard finding, an insecure URL, a credential assignment or any other advisory rule on a `package.json` line, **When** the review runs, **Then** the finding is reported exactly as before.
2. **Given** the whole `.github/scripts` regression suite, **When** it runs, **Then** every module passes.

### Edge Cases

- The enclosing block header is outside the hunk (GitHub supplies three context lines): the entry is not guessed to be a dependency. The rule may miss an addition but never invents one.
- Multiple hunks in one `package.json` patch: the tracked block resets at each hunk, so a stale section cannot leak across hunks.
- A wholly added `package.json` includes the document's own opening brace: it is ignored so root keys still resolve to their objects.
- An entry that shares its line with the closing brace of its block is still inside that block when the line begins.
- A dependency block that opens, holds and closes its entries on one line has no per-line entry and is an accepted miss.
- A removed line exists only in the old file, so its braces never change the new file's tracked depth.
- A string value that contains `{` or `}`: braces inside quoted strings are ignored, so section tracking is not corrupted.
- A nested object inside a non-dependency block: the top-level section remains the outer key, so its string entries are still not dependencies.
- Removed lines: only added lines are reported, and they do not advance the new-file line counter incorrectly.

## Requirements

### Functional Requirements

- **FR-001**: The changed-code review MUST report `dependency-addition` only for an added `package.json` entry that the supplied patch shows inside a `dependencies`, `devDependencies`, `peerDependencies` or `optionalDependencies` block.
- **FR-002**: An entry inside `scripts` or any other non-dependency object MUST NOT be reported as a dependency addition.
- **FR-003**: When the enclosing block is not visible in the patch hunk, the entry MUST NOT be reported as a dependency addition.
- **FR-004**: A genuine dependency addition with a visible block MUST keep the existing warning, confidence, message and per-package suggestion.
- **FR-005**: Every other rule and finding MUST be unchanged, including findings on `package.json` lines.
- **FR-006**: The reviewer MUST remain read-only, offline, dependency-free and advisory; the change MUST NOT alter any workflow, checker category, threshold or gate.
- **FR-007**: Regression tests MUST cover the script false positive, the visible-block positive, a context-only block header, the invisible-block case and the existing suggestion contract.

## Success Criteria

- **SC-001**: The real `package.json` hunk for PR #2110 produces zero findings.
- **SC-002**: An added dependency inside a visible dependency block still produces one warning whose suggestion names the package and `pnpm add`.
- **SC-003**: The changed-code review regression module and the complete `.github/scripts` suite pass.
- **SC-004**: Only `.github/scripts/review_pr_changes.py`, its regression test, this feature's Spec Kit artifacts and the Memory Bank change.

## Assumptions

- GitHub's changed-file evidence provides only the patch, so the enclosing block can be established only from the hunk's context and added lines.
- A missed advisory is preferable to an invented one: the rule is advisory and the repository already treats warnings as unconfirmed concerns.
- The dependency-health category and the lockfile remain the authoritative signals for real dependency changes.
- No application source, workflow, dependency, classifier or threshold changes.
