# Active Context

**Snapshot date:** 2026-12-22
**Verified base:** `c54ec699bb94c0d906e6f3c33d696af662f4123b` (`main`)

This file is a dated handoff snapshot, not a live branch or pull-request tracker. Query GitHub for current branches, pull requests, reviews and checks before relying on status.

## Latest verified project state

- The latest main-branch milestones at this snapshot are **Spec 329 — Lucky Card Reveal plasma capture** (PR #2224) and the upstream documentation snapshot refresh (PR #2226); the preceding milestones were **Spec 329 — Memory Bank health and context consolidation** (PR #2223) and **Spec 328 — Lucky Pick Canada engraved metal collectible cards** (PR #2221).
- Spec 328 standardized all 11 card fronts into one three-tier engraved-metal family and refined the physical reveal using the existing Motion, Canvas 2D and CSS 3D systems. Card backs, card identities, selection data, audio scheduling, storage and daily limits were preserved. Detailed decisions, measurements, test results and limitations belong in [Spec 328](../specs/328-lucky-card-metal-collectibles/), not repeated here.
- Memory Bank consolidation separated this dated snapshot, cross-cutting technical context and durable milestone history while retaining task-specific detail in the Spec Kit records (`specs/329-memory-bank-health/`).

## Current task — Community Map Worker cancellation (Issue #2230 / Spec 332)

- **Current task record**: `specs/332-lucky-map-query-timeout/` bounds the live province-page Neon HTTP query in `fetchStoryPage()` to 8 seconds with a per-query AbortSignal. The live read, SQL, parameters, pagination and Spec 321 contract remain unchanged.
- **Evidence boundary**: Issue #2230's historical canceled invocations had tracing disabled and their missing spans cannot be recovered. A subsequent successful `GET /map` trace provided a baseline but did not reproduce the cancellation. Spec 332 records the evidence and limits the change to fail-fast behavior for the post-summary live page query.
- **Verification status**: Startup preflight was run as prescribed. Local project tests/builds were not run; they remain blocked by the current ChatGPT runtime gate. GitHub PR checks must provide the full unit, type, build-size, OpenNext and Visual QA evidence before the change is considered verified.
- **Preservation**: No database schema or story data, cache policy, page size, API contract, credentials, Cloudflare deployment configuration, security control, dependency or unrelated integration is changed.

## Current direction and boundaries

- No additional implementation backlog is asserted by this file. Use the owner's latest instruction and the live repository state to establish the next task; do not reactivate historical work from old Memory Bank entries.
- Preserve the existing visual identity, artwork, interaction contracts, audio, data boundaries and platform configuration unless the owner explicitly authorizes a scoped change.
- Keep changes within the existing graphics, Motion, Canvas/WebGL, resource-readiness and shared audio systems. Consult the current architecture references and feature specifications before changing them.
- The production build must remain strictly below 495 MiB. Record an actual measurement in the task evidence whenever an authorized production build is run; historical measurements are not current proof.

## Where to find authoritative detail

- Repository permissions, required workflow, QA and protected-area rules: `AGENTS.md`.
- Current workflow, required PR body, six checker categories and handoff: `PR_SUBMISSION.md`.
- Technical architecture and stable implementation entry points: [techContext.md](techContext.md).
- Durable completed milestones and their Spec Kit references: [progress.md](progress.md).
- Current detailed requirements, implementation, tasks and evidence: `specs/<feature>/`.

Do not store routine PR/CI transcripts, old branch names, stale PR states or copied test logs here. Verify volatile state directly from GitHub.
