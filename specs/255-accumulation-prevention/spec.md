# Feature Specification: Repository Accumulation Prevention

**Feature Branch**: `freebuff/f405d10802b8995fa3f5120e`

**Created**: 2026-12-02

**Status**: Implemented

**Input**: User description: "Repair the artifact-retention test, add the ignore rules, fix the capture generator's output default, add the AGENTS.md accumulation-awareness section for both agents, and correct the stale Memory Bank claims. Leave image deletions and any history work out of it."

## Why this exists

The repository cleanup removed 82 generated captures from the tree and a
subsequent history clearance removed them from history, but the mechanisms that
produced them were left in place: a capture harness still defaulted to writing
screenshots beside its committed JSON, two Playwright report directories were
still trackable, and the regression test intended to protect the rule had been
left asserting files the cleanup deleted. Cleaning up without removing the cause
means the same accumulation returns.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A routine capture run cannot add images to the repository (Priority: P1)

An agent or developer refreshes the Lucky Meter fade evidence. The capture
command writes its screenshots into ignored temporary storage, and the retained
JSON measurement is the only thing that changes in Git.

**Why this priority**: This is the single largest verified source of committed
images — `specs/217-lucky-meter-reveal-delivery` holds 45.39 MB across 15
full-page mobile PNGs produced by exactly this path.

**Independent Test**: Run the harness with `--capture` and confirm the PNGs land
in `test-results/`, `git status` shows only the JSON, and a tracked `--shot-dir`
is refused.

**Acceptance Scenarios**:

1. **Given** a clean worktree, **When** the fade harness runs with `--capture` and no `--shot-dir`, **Then** the screenshots are written under `test-results/` and no repository file becomes untracked-but-visible to Git.
2. **Given** `--shot-dir` points at a tracked directory such as `specs/<feature>/evidence/`, **When** the harness runs with `--capture`, **Then** it refuses with an explanatory error and exit code 2.
3. **Given** permanent evidence is genuinely required, **When** `--allow-tracked-target` is passed, **Then** the capture proceeds into the tracked directory.

---

### User Story 2 - Local and CI report output never becomes repository content (Priority: P1)

A failing visual test produces an HTML report containing embedded screenshots and
traces. Neither the report nor a blob report can be staged by accident.

**Why this priority**: A single Playwright HTML report can exceed the size of
every enforced baseline combined, and the report directories were trackable.

**Independent Test**: `git check-ignore` reports `playwright-report/index.html`
and `blob-report/report.zip` as ignored, while `public/` assets and the three
approved baselines remain trackable.

**Acceptance Scenarios**:

1. **Given** a local Playwright run, **When** the HTML report is generated, **Then** Git ignores `playwright-report/` and `blob-report/`.
2. **Given** an approved visual baseline, **When** Git evaluates it, **Then** `tests/visual/__screenshots__/**` remains trackable.
3. **Given** a screenshot dropped at the repository root by ad-hoc browser tooling, **When** Git evaluates it, **Then** the root-level capture is ignored.

---

### User Story 3 - Accumulation awareness is a shared requirement for both agents (Priority: P1)

**Deferred**: this story ships in its own dedicated governance pull request
(`specs/256-accumulation-awareness-governance`), because the repository permits
`AGENTS.md` to change only in a dedicated governance PR. This change set carries
the technical stories; the governance text is prepared and awaiting owner
authorization.

Both ChatGPT and Freebuff measure what has accumulated whenever they touch the
Memory Bank or a Spec Kit evidence collection, and clean up only what is
demonstrably redundant.

**Why this priority**: Governance is the only mechanism that covers collections
no ignore rule can name, and it is the mechanism that was missing. The Memory
Bank itself still directed agents to keep curated evidence in a deleted directory.

**Independent Test**: The governance test asserts the section sits inside the 🟢
shared block, carries the `[BOTH — CHATGPT AND FREEBUFF]` label, and retains its
preservation and no-arbitrary-cap clauses.

**Acceptance Scenarios**:

1. **Given** `AGENTS.md`, **When** an agent reads the shared section, **Then** the accumulation requirement applies to both agents and is not confined to one agent's operating instructions.
2. **Given** a collection that has grown stale, **When** a task touches it, **Then** the agent measures accumulation and cleans up within that task's authorization, flagging broader cleanup for separate authorization.
3. **Given** a useful collection, **When** it is assessed, **Then** no byte or line cap authorises deleting it.

---

### User Story 4 - The retention guard matches the current repository (Priority: P2)

The regression test that protects the capture rules passes in the always-required
Application Verification job.

**Why this priority**: The test asserted ten deleted `artifacts/` captures and
read a deleted script, so it could not pass; a permanently red guard protects
nothing and pressures later agents to weaken it.

**Independent Test**: `vitest run __tests__/artifact-retention.test.js` passes.

**Acceptance Scenarios**:

1. **Given** the current tree, **When** the full unit suite runs, **Then** the artifact-retention test passes.
2. **Given** the three approved baselines, **When** the test runs, **Then** their presence is asserted rather than the deleted evidence set.

---

### Edge Cases

- A capture run executed from a temporary working directory outside the Git worktree: the tracked-target guard must not fail the run, because the destination cannot be judged there.
- A host without Git: the guard stays out of the way rather than blocking evidence capture.
- `specs/` is deliberately not ignored, so a curated, referenced evidence image remains commit-able; only harness defaults are redirected.

## Requirements *(mandatory)*

- **FR-001**: The fade capture harness MUST default its screenshot directory to an ignored path under `test-results/`.
- **FR-002**: The harness MUST refuse a Git-tracked screenshot directory unless an explicit opt-in flag is supplied, and MUST exit non-zero with an explanatory message.
- **FR-003**: `.gitignore` MUST ignore `playwright-report/`, `blob-report/`, and browser captures placed at the repository root (`.png`, `.jpg`, `.jpeg`, `.webm`, `.mp4`).
- **FR-004**: `public/`, `specs/` and `tests/visual/__screenshots__/` MUST remain trackable.
- **FR-005** *(deferred to the governance PR)*: `AGENTS.md` MUST gain an accumulation-awareness subsection inside the 🟢 shared block, labelled `[BOTH — CHATGPT AND FREEBUFF]`.
- **FR-006** *(deferred to the governance PR)*: That subsection MUST require measurement from the repository, early cleanup within the touching task, deliberate preservation, temporary captures in ignored or CI storage, overwriting repeated captures when history is not required, justification for permanent evidence, and separate authorization for broader cleanup.
- **FR-007** *(deferred to the governance PR)*: That subsection MUST NOT introduce an arbitrary byte or line cap, and MUST remain consistent with the existing "no arbitrary byte or line limits" rule.
- **FR-008**: `__tests__/artifact-retention.test.js` MUST assert the current invariants and MUST NOT reference deleted `artifacts/` paths.
- **FR-009**: The Memory Bank MUST no longer describe `artifacts/` as the retained-evidence location, and MUST state current verified counts.

## Success Criteria *(mandatory)*

- **SC-001**: No image, binary or baseline is deleted, moved or regenerated by this task; the tracked image total is unchanged at 167 files / 107,374,393 bytes.
- **SC-002**: A `--capture` run writes no tracked path by default, proven by the harness guard and the retention test.
- **SC-003**: The full unit suite passes, including the repaired retention test and the extended governance test.
- **SC-004** *(deferred to the governance PR)*: `AGENTS.md` remains within the documented compact budget after the addition.
- **SC-005**: The Memory Bank contains no reference to `artifacts/` as a retention destination and no stale image or feature-folder count.

## Assumptions

- `test-results/` remains the repository's approved ignored destination for generated captures.
- The three committed homepage baselines remain the only approved pixel baselines.
- History work and image deletion are separate, unauthorized tasks and are excluded.
