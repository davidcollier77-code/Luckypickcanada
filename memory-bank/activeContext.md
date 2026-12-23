# Active Context

**Snapshot date:** 2026-12-23
**Verified base:** `c54dd342bbfa33d7439e56b778c1d12baac0c4a2` (`main`)

This file is a dated handoff snapshot, not a live branch or pull-request tracker. Query GitHub for current branches, pull requests, reviews and checks before relying on status.

## Latest verified project state

- Main at this snapshot includes **Spec 331 — Image delivery optimization** (PR #2231), **Spec 332 — Community Map query timeout** (PR #2233), the upstream documentation snapshot refreshes through PR #2234, **Spec 333 — Homepage Page Analysis findings** (PR #2235) and **Spec 334 — Google Analytics 4 restoration** (PR #2236, squash-merged as `c54dd342` on 2026-12-23). **Spec 335 — Homepage modal layering and shared scroll lock** is the current task on the feature branch, described below.
- Spec 328 standardized all 11 card fronts into one three-tier engraved-metal family and refined the physical reveal using the existing Motion, Canvas 2D and CSS 3D systems. Card backs, card identities, selection data, audio scheduling, storage and daily limits were preserved. Detailed decisions, measurements, test results and limitations belong in [Spec 328](../specs/328-lucky-card-metal-collectibles/), not repeated here.
- Memory Bank consolidation separated this dated snapshot, cross-cutting technical context and durable milestone history while retaining task-specific detail in the Spec Kit records (`specs/329-memory-bank-health/`).

## Current task — Homepage modal layering and shared scroll lock (Spec 335)

- **Task record**: `specs/335-homepage-modal-layering-scroll-lock/` resolves only audit defect D1 (homepage checkout stacking) and D3 (shared background scroll lock for both homepage modals). D2 and D4 remain documented out-of-scope follow-ups for owner review.
- **Root cause**: `CheckoutModal` rendered inline inside `.lucky-site-shell` (`isolation: isolate`, and `.homepage-experience` uses `overflow: hidden`), so its fixed `z-31` backdrop was trapped below the homepage hero's sibling `z-10` layer and could be covered or bypassed after scrolling. Neither `CheckoutModal` nor `LuckyRevealPopup` prevented background document scrolling.
- **D1 implementation**: `app/checkout-modal.jsx` now uses `createPortal(..., document.body)` after a mount effect enables the portal, matching `LuckyRevealPopup`. The existing focus trap and the new scroll lock are gated on `Boolean(copy) && portalMounted`; markup, copy, classes, pricing display, validation, selection state, hidden `checkoutType`, form action and submit behaviour are unchanged. `themes/default/default.css` extends the existing `.lucky-site-shell :is(input, select, textarea)` focus ring and transition rules to `.checkout-modal :is(input, select, textarea)`, and `themes/default/homepage.css` removes the stale `.checkout-modal-backdrop` exception from `.homepage-experience > :not(...)`.
- **D3 implementation**: new `app/lib/scroll-lock.js` exports `lockDocumentScroll` and `useDocumentScrollLock(active)`. It reference-counts locks, saves exact inline `overflow`, `overscroll-behavior` and `padding-right` values on `html` and `body` plus scroll position, hides root/body overflow with scrollbar padding compensation, and restores the saved values and scroll position only when the final idempotent release runs. Both `CheckoutModal` and `LuckyRevealPopup` use the hook; paid reveal visuals, audio, celebration, share, close/URL cleanup and payment/verification routes are unchanged.
- **Regression coverage**: new `__tests__/scroll-lock.test.js` covers exact restoration, scroll-position restore, overlapping locks, duplicate release, repeated open/close cycles, hook cleanup/unmount and two mounted modals; `__tests__/components/CheckoutModal.test.jsx` asserts the body portal, scroll lock and unmount cleanup; `tests/visual/lucky-reveal-selection.spec.ts` adds explicit 1280x720 and 360x780 tests for checkout and paid-reveal layering, Tip Jar, focus containment, form focus styling and transitions, long Gift form inner scroll, wheel/keyboard/touch background lock, exact restore and unlock after close. `tests/visual/impact-map.json` maps the new lock and paid reveal files to the existing homepage/modal visual spec rule.
- **Verification**: focused Vitest (86 tests across 5 files), `tsc --noEmit`, Prettier checks on new files and updated Spec Kit/Memory Bank/JSON files, `git diff --check`, the full `tests/visual/lucky-reveal-selection.spec.ts` file (14 tests, including both new 1280x720 and 360x780 cases and the Tip Jar check) and the existing checkout focus-containment Playwright test across desktop, mobile-390 and mobile-412 (3 tests) pass. `./freebuff-verify.sh --pre-submit` passes with the Spec Kit base set to `c54dd342` (local `origin/main` tracking ref is stale) and 454 Python QA-checker tests passing; the one advisory warning for `__tests__/hero.test.js` is pre-existing and outside this diff. A clean production build on the final source tree measured **467,715,363 bytes (446.05 MiB)** for `.next` + `public` (below 495 MiB) with `NEXT_PUBLIC_GA_MEASUREMENT_ID=G-KJ761JL5FD` and the public Turnstile test site key. PR-triggered CI (full unit suite, TypeScript, production build and 495 MiB cap, Visual QA, OpenNext/Wrangler, CodeQL) remains pending for the owner to review after PR creation.
- **Deferred follow-ups**: D2 (paid-reveal focus containment, background inert and focus restoration) and D4 (pinning the checkout close control while a tall form scrolls). The checkout tests reset the dialog scroll to the top before checking the close control hit target so D4 is not silently fixed or asserted as resolved.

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
