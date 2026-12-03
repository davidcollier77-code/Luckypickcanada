# Feature Specification: Shared Accumulation Awareness

**Feature Branch**: `freebuff/accumulation-awareness-governance`

**Created**: 2026-12-02

**Status**: Implemented

**Input**: User requirement: "Accumulation awareness for both Spec Kit and the Memory Bank. This responsibility applies specifically to ChatGPT and Freebuff, and must sit under the section that both of you follow."

## Why this exists

The capture fixes in `specs/255-accumulation-prevention` stop the known generating
paths. They cannot cover a collection that no ignore rule can name — `specs/` is
deliberately tracked, and the Memory Bank is tracked by definition. Those
collections only stay healthy if the agent touching them measures them.

The gap was demonstrated, not theoretical. After the evidence cleanup:

- `memory-bank/techContext.md` still told both agents to keep curated evidence in
  `artifacts/`, a directory that no longer exists.
- `memory-bank/activeContext.md` claimed 116 `public/` images (117), 263 Spec Kit
  folders (264), and that history was "outstanding" after it had been cleared.
- 183 references to `artifacts/` remained across `specs/`, `docs/` and the Memory Bank.

Both hand-audited counts had drifted within hours of being written, which is why the
requirement demands measurement from the repository rather than a remembered number.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Both agents measure before they add or maintain (Priority: P1)

ChatGPT or Freebuff updates a Spec Kit evidence collection or a Memory Bank file. It
first measures what is already there, then decides whether to add, curate or
consolidate.

**Why this priority**: governance is the only mechanism covering tracked-but-curated
collections, and it was the missing mechanism.

**Independent Test**: the governance test asserts the section sits inside the 🟢 shared
block with the `[BOTH — CHATGPT AND FREEBUFF]` label and every required clause.

**Acceptance Scenarios**:

1. **Given** a task touching `specs/<feature>/evidence/`, **When** the agent adds evidence, **Then** it reports the accumulated image count, sizes, duplication and obsolete material for that collection.
2. **Given** a task touching the Memory Bank, **When** an agent updates it, **Then** it corrects stale references and counts rather than appending to them.
3. **Given** a collection that has grown out of proportion, **When** the touching task is authorized for that file, **Then** the agent curates it within the task and reports what it removed and why.

---

### User Story 2 - Cleanup stays deliberate (Priority: P1)

An agent must never shrink a collection for its own sake.

**Why this priority**: a careless reading of "act early" is itself a risk to approved
artwork, baselines and durable context.

**Independent Test**: the section retains the preservation list, the
no-arbitrary-cap clause, and the separate-authorization clause.

**Acceptance Scenarios**:

1. **Given** a large but referenced image, **When** it is assessed, **Then** nothing in the rule authorizes deleting it for size.
2. **Given** cleanup beyond the task's scope, **When** the agent detects it, **Then** it flags it for separate authorization instead of performing it.
3. **Given** the existing "no arbitrary byte or line limits" rule, **When** the new section is read, **Then** it is consistent with it and does not impose a cap.

---

### User Story 3 - Temporary captures never become permanent evidence by default (Priority: P2)

**Independent Test**: the section requires ignored or CI storage for temporary captures,
overwriting on repeat, and a stated justification plus a citing document for any
permanent evidence.

**Acceptance Scenarios**:

1. **Given** a repeated capture run, **When** historical retention is not required, **Then** the output overwrites the previous run.
2. **Given** an image committed as evidence, **When** a reviewer asks why it is tracked, **Then** the feature record references it.

## Requirements *(mandatory)*

- **FR-001**: `AGENTS.md` MUST gain a `### Accumulation awareness and collection maintenance` subsection.
- **FR-002**: It MUST sit inside `## 🟢 SHARED REPOSITORY REQUIREMENTS` and carry `[BOTH — CHATGPT AND FREEBUFF]`, so both agents are bound without duplicating the rule.
- **FR-003**: It MUST require measuring images, binaries, duplication, obsolete evidence, stale references and organization from the repository, never from a remembered count.
- **FR-004**: It MUST require acting early, within the task that touches the collection.
- **FR-005**: It MUST preserve essential reference images, production artwork, approved baselines, durable decisions, implementation context and history, and forbid deletion for size alone or substitution of an arbitrary cap.
- **FR-006**: It MUST place temporary captures in ignored storage or CI artifacts, require overwrite-on-repeat when history is not needed, and require justification plus a citing document for permanent evidence.
- **FR-007**: It MUST require reporting the assessment and cleanup, and flagging broader cleanup for separate authorization without opening a separate task unless the owner directs one.
- **FR-008**: It MUST record that removing a file from the tree does not remove its Git objects.
- **FR-009**: `__tests__/agent-governance-single-source.test.js` MUST assert the section's placement, label and clauses, and the compact-document budget must accommodate it.

## Success Criteria *(mandatory)*

- **SC-001**: The governance test asserts the section is inside the 🟢 block and not inside either agent's operating section.
- **SC-002**: `AGENTS.md` stays within its documented compact budget (207 lines at this revision: the 196-line base plus the 11 lines this section adds).
- **SC-003**: No requirement in the new section contradicts the existing "no arbitrary byte or line limits" rule.
- **SC-004**: The full unit suite passes, including the extended governance test.

## Assumptions

- The technical half is `specs/255-accumulation-prevention`; this feature is only the governance text and its test.
- `AGENTS.md` changes require a dedicated governance PR plus owner authorization, which is why this is separate.
