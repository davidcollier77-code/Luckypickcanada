# Active Context

**Snapshot date:** 2026-12-21
**Verified base:** `221a823088c2370a22568ede0865983f0697b455` (`main`)

This file is a dated handoff snapshot, not a live branch or pull-request tracker. Query GitHub for current branches, pull requests, reviews and checks before relying on status.

## Latest verified project state

- The latest main-branch milestone at this snapshot is **Spec 329 — Memory Bank health and context consolidation** (PR #2223); the preceding milestone was **Spec 328 — Lucky Pick Canada engraved metal collectible cards** (PR #2221).
- Spec 328 standardized all 11 card fronts into one three-tier engraved-metal family and refined the physical reveal using the existing Motion, Canvas 2D and CSS 3D systems. Card backs, card identities, selection data, audio scheduling, storage and daily limits were preserved. Detailed decisions, measurements, test results and limitations belong in [Spec 328](../specs/328-lucky-card-metal-collectibles/), not repeated here.
- Memory Bank consolidation separated this dated snapshot, cross-cutting technical context and durable milestone history while retaining task-specific detail in the Spec Kit records (`specs/329-memory-bank-health/`).

## Current task — Lucky Card plasma capture (Spec 329)

- The current task record is `specs/329-lucky-card-plasma-capture/`; read its specification, plan, tasks and evidence for requirements, decisions, measurements, verification and limitations.
- Implementation stays in `app/lucky-card-reveal.js` on the existing Motion, CSS 3D, two-canvas and audio systems: live card-box/projected flip-width sampling, plasma gather/capture/release helpers, final latch tracking and synchronized audio with one licensed local recording. Artwork, tier identities, timings, lifecycle, storage/navigation and reduced-motion/fallback guards are preserved.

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
