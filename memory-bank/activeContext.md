# Active Context

**Snapshot date:** 2026-12-23
**Verified base:** `8a8ec18334552f91c611da5b4edb818ca12c11ec` (`main`)

This file is a dated handoff snapshot, not a live branch or pull-request tracker. Query GitHub for current branches, pull requests, reviews and checks before relying on status.

## Latest verified project state

- Main at this snapshot includes **Spec 331 — Image delivery optimization** (PR #2231), **Spec 332 — Community Map query timeout** (PR #2233), the upstream documentation snapshot refreshes through PR #2234 and **Spec 333 — Homepage Page Analysis findings** (PR #2235). **Spec 334 — Google Analytics 4 restoration** is not in this verified base; it is the current task on the feature branch, described below.
- Spec 328 standardized all 11 card fronts into one three-tier engraved-metal family and refined the physical reveal using the existing Motion, Canvas 2D and CSS 3D systems. Card backs, card identities, selection data, audio scheduling, storage and daily limits were preserved. Detailed decisions, measurements, test results and limitations belong in [Spec 328](../specs/328-lucky-card-metal-collectibles/), not repeated here.
- Memory Bank consolidation separated this dated snapshot, cross-cutting technical context and durable milestone history while retaining task-specific detail in the Spec Kit records (`specs/329-memory-bank-health/`).

## Current task — Google Analytics 4 restoration (Spec 334)

- **Task record**: `specs/334-google-analytics-restoration/` restores the existing GA4 property (`G-KJ761JL5FD`) without adding a second analytics system, dependency or consent platform.
- **Root cause**: the `NEXT_PUBLIC_GA_MEASUREMENT_ID` repository variable was absent, `.github/workflows/deploy-open-next.yml` did not forward it into the OpenNext build, and the CSP blocked the GA4 collection host observed in the browser (`https://region1.analytics.google.com`). The existing `app/layout.js` integration had never reached production HTML.
- **Implementation**: created and verified the repository variable; the deploy workflow now validates the ID before building, forwards it to `opennextjs-cloudflare build` and checks the compiled `.open-next` output; `app/lib/google-analytics.js` validates the ID and feeds one loader/config pair in `app/layout.js`; the CSP allows the exact GA4 collection hosts; `/privacy` describes GA4 data collection and first-party cookies. No manual route-change tracker is added: the property's Enhanced Measurement history tracking records one `page_view` per genuine navigation.
- **Verification**: the clean production build measured 445.26 MiB (`.next` + `public`); the OpenNext build succeeded with the ID and the compiled-output checks matched; a real-browser probe against the production server recorded one `page_view` per initial load, client-side navigation, back and forward with correct titles and paths, one loader/config and `_ga` cookies. Core GA4 collection succeeds; gtag's optional advertising pings to `stats.g.doubleclick.net` and locale-specific `www.google.*/ads/ga-audiences` remain blocked by the strict CSP. Live post-merge deployment verification remains for the owner because the PR is left unmerged.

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
