# Active Context

**Snapshot date:** 2026-12-22
**Verified base:** `2888e15025785c89620dc0403810d87ea9114d3e` (`main`)

This file is a dated handoff snapshot, not a live branch or pull-request tracker. Query GitHub for current branches, pull requests, reviews and checks before relying on status.

## Latest verified project state

- Main at this snapshot includes **Spec 331 — Image delivery optimization** (PR #2231), **Spec 332 — Community Map query timeout** (PR #2233) and the upstream documentation snapshot refreshes through PR #2234. **Spec 333 — Homepage Page Analysis findings** is not in this verified base; it is the current task on the feature branch, described below.
- Spec 328 standardized all 11 card fronts into one three-tier engraved-metal family and refined the physical reveal using the existing Motion, Canvas 2D and CSS 3D systems. Card backs, card identities, selection data, audio scheduling, storage and daily limits were preserved. Detailed decisions, measurements, test results and limitations belong in [Spec 328](../specs/328-lucky-card-metal-collectibles/), not repeated here.
- Memory Bank consolidation separated this dated snapshot, cross-cutting technical context and durable milestone history while retaining task-specific detail in the Spec Kit records (`specs/329-memory-bank-health/`).

## Current task — Homepage Page Analysis findings (Spec 333)

- **Task record**: `specs/333-homepage-page-analysis-findings/` covers only the three reviewed Page Analysis findings: the three "Play & Explore" card headings in `app/homepage/HomePage.js` are now H3 under the section H2 "Play & Explore", the `.homepage-community-card h2` selectors in `themes/default/homepage.css` also match H3, and `__tests__/homepage-heading-structure.test.js` guards the heading outline. All 12 reported heading texts, wording, layout, artwork and interactions are unchanged.
- **Left unchanged with evidence**: the 10% text-to-HTML ratio (the live homepage HTML contains the complete meaningful copy; the gap is mostly the Next.js inline script/RSC payload), the WCAG configuration and the Spec 002 unclosed `<li>` false positive (the homepage HTML contains no `<li>` elements). The supplied Page Analysis screenshots were not available in the working context, so the findings were verified from the owner's written summary, the live homepage HTML and the existing axe-core WCAG 2.2 A/AA check.
- **Verification**: focused Vitest heading guards pass, the homepage axe-core WCAG 2.2 A/AA scan passes with zero violations, the production build prerenders 1 H1, 9 H2 and 4 H3 headings with combined `.next` + `public` size 445.04 MiB, and computed card-heading styles match the live production H2 version at 1440×900 and 390×844.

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
