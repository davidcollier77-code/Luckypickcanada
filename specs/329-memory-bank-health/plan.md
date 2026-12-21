# Implementation Plan: Memory Bank health and context consolidation

**Branch**: `chatgpt/329-memory-bank-health` | **Date**: 2026-12-21 | **Spec**: `specs/329-memory-bank-health/spec.md`

**Input**: The owner authorized a focused consolidation of the Memory Bank, task documentation and PR handoff.

## Summary

Replace the three overloaded Memory Bank files with focused, source-linked documents: a dated current-state snapshot, a concise technical reference and a durable milestone index. Preserve the healthy project brief and all historical Spec Kit artifacts/evidence. Update the Spec Kit feature pointer and record the actual collection measurements.

## Technical Context

- **Change type**: Markdown and one small JSON task pointer; no application runtime or dependency changes.
- **Project source of truth**: Live `main` at `e64c4caad0b54089abc6a979ee487488b0ebbb97` when the task was prepared.
- **Memory Bank**: `memory-bank/projectBrief.md`, `activeContext.md`, `techContext.md`, `progress.md`.
- **Spec Kit**: `.specify/feature.json`, `.specify/templates/`, `.specify/memory/constitution.md`, and `specs/329-memory-bank-health/`.
- **Governance**: `AGENTS.md` requires all four files to be health-checked and their roles kept distinct; it prohibits arbitrary size limits and indiscriminate evidence deletion.
- **PR procedure**: `PR_SUBMISSION.md` requires all three feature artifacts, an exact-path QA declaration, a complete pre-submission review and truthful reporting across the six checker categories.

## Constitution / Governance Checks

- The feature follows specify → plan → tasks → implement using the repository's Spec Kit templates and constitution. ChatGPT does not use Freebuff-only command wrappers as its own instructions.
- `AGENTS.md` is unchanged; no protected governance files are modified.
- Only the three unhealthy Memory Bank files are rewritten. The healthy `projectBrief.md` remains unchanged.
- All existing Spec Kit documents, legacy feature references and binary evidence are preserved.
- No dependencies, runtime code, workflows or application assets are changed.
- The task is documentation-only. PR applicability classifiers should treat its Memory Bank, Spec Kit and task-pointer paths as non-rendering/non-build inputs; CI remains authoritative.

## Proposed document structure

- `activeContext.md`: snapshot date and main SHA, latest verified milestone, current product direction and links to authoritative sources. Explicitly avoid caching branch/PR/check state.
- `techContext.md`: application/platform, rendering systems, Lucky Meter, Lucky Card Reveal, audio, data boundaries and QA architecture. Each section names current source entry points and sends feature details to Spec Kit evidence.
- `progress.md`: a short timeline of durable milestone groups, with feature ranges and links. Detailed implementation, measurements and test results stay in the feature's Spec Kit record.
- `projectBrief.md`: retain unchanged.

## Files to change

1. `memory-bank/activeContext.md` — replace stale active-task and PR-state narratives with a dated verified snapshot.
2. `memory-bank/techContext.md` — retain verified cross-cutting facts and authoritative source paths; remove per-PR implementation/test transcripts.
3. `memory-bank/progress.md` — retain durable milestone summaries and Spec Kit pointers; remove routine operational history.
4. `.specify/feature.json` — point the active feature pointer at `specs/329-memory-bank-health`.
5. `specs/329-memory-bank-health/spec.md`, `plan.md`, `tasks.md`, `checklists/requirements.md`, `evidence/measurements.md` — provide the task record and accumulation evidence.

## Verification

1. Review the full changed-path set and exact content; verify all four core files exist and have distinct responsibilities.
2. Scan the updated active snapshot for the former stale PR #2221/open-unmerged claim and stale base SHA. Confirm no historical branch/PR state has been copied into the new documents.
3. Check source paths and Spec Kit references in the new technical context against the current Git tree.
4. Re-measure the four Memory Bank files and the Spec Kit binary/evidence collection. Record before/after bytes and the evidence-preservation decision.
5. Run the required local pre-submit path only if its prerequisites and the prescribed runtime are available. The Library startup currently reports Node.js 22 and no pnpm; do not run Node-26-dependent repository operations under that environment. Record the exact blocked commands.
6. Rely on the repository's current-head GitHub workflows for the Spec Kit gate, application verification and applicable checkers; report their actual published states after PR creation.
