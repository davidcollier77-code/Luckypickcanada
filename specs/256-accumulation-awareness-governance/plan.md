# Implementation Plan: Shared Accumulation Awareness

**Branch**: `freebuff/accumulation-awareness-governance` | **Date**: 2026-12-02 | **Spec**: [spec.md](./spec.md)

## Summary

Add one 🟢 `[BOTH — CHATGPT AND FREEBUFF]` subsection to `AGENTS.md` immediately after
the Memory Bank maintenance section, and extend the governance test to anchor its
placement and clauses. Raise that test's line budget from 200 to the measured 207 with
the arithmetic recorded, because the section adds 11 lines to the 196-line document and
cannot be compressed further without losing the preservation rules it exists to carry.

## Technical Context

- **Files**: `AGENTS.md` (protected), `__tests__/agent-governance-single-source.test.js` (protected, listed in `GOVERNANCE_SUPPORT_FILES`).
- **Classifier**: `.github/scripts/agents_md_protection.py` must classify the change as `dedicated`.
- **Dependencies**: none. No application code, build output, dependency manifest or workflow changes.
- **Budget**: production build unaffected (no application source touched).

## Constitution Check

- **AGENTS.md is canonical and not duplicated**: the rule lives only in `AGENTS.md`; the Memory Bank points to it.
- **Task-relevant, concise artifacts**: three files, no speculative documents.
- **One sequential Spec Kit pass**: specify → plan → tasks → implement completed.
- **No protected-area weakening**: no security, auth, payment, deployment or secret configuration touched.
- **Consistency with existing limits**: the section explicitly refuses arbitrary caps, matching the existing Memory Bank rule.

Result: PASS.

## Project Structure

```text
AGENTS.md
__tests__/agent-governance-single-source.test.js
specs/256-accumulation-awareness-governance/
├── spec.md
├── plan.md
└── tasks.md
```

## Complexity Tracking

None. The change is documentation plus assertions.

## Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| The section is edited into one agent's block later | The test asserts it lies between the 🟢 and 🔵 headings |
| "Act early" is read as licence for unsolicited deletion | The preservation list, the no-cap clause and the separate-authorization clause are asserted |
| The document grows unbounded | The compact budget is asserted at the measured 207 lines with the arithmetic recorded |
