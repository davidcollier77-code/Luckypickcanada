# Active Context

**Snapshot date:** 2026-12-23
**Verified base:** `f5fbf2c3dc2af7c2e4a395f61218998f01e3857f` (`main`)

This file is a dated handoff snapshot, not a live branch or pull-request tracker. Query GitHub for current branches, pull requests, reviews and checks before relying on status.

## Latest verified project state

- Main at this snapshot includes **Spec 331 — Image delivery optimization** (PR #2231), **Spec 332 — Community Map query timeout** (PR #2233), the upstream documentation snapshot refreshes through PR #2234, **Spec 333 — Homepage Page Analysis findings** (PR #2235), **Spec 334 — Google Analytics 4 restoration** (PR #2236) and **Spec 335 — Homepage modal layering and shared scroll lock** (PR #2237, squash-merged as `f5fbf2c` on 2026-12-23). **Spec 336 — Paid reveal focus containment, inert background and focus restoration** is the current task, described below.
- Spec 328 standardized all 11 card fronts into one three-tier engraved-metal family and refined the physical reveal using the existing Motion, Canvas 2D and CSS 3D systems. Card backs, card identities, selection data, audio scheduling, storage and daily limits were preserved. Detailed decisions, measurements, test results and limitations belong in [Spec 328](../specs/328-lucky-card-metal-collectibles/), not repeated here.
- Memory Bank consolidation separated this dated snapshot, cross-cutting technical context and durable milestone history while retaining task-specific detail in the Spec Kit records (`specs/329-memory-bank-health/`).

## Current task — Paid reveal focus containment, inert background and focus restoration (Spec 336)

- **Task record**: `specs/336-paid-reveal-focus-containment/` resolves only audit defect D2 on the current `main` base `f5fbf2c` (which includes merged PR #2237 / Spec 335). D4 (pinning the mobile checkout close button while a tall form scrolls) remains a separate follow-up; checkout layout and styling, `app/checkout-modal.jsx`, `app/lib/scroll-lock.js`, pricing, payment verification and reveal content are unchanged.
- **Root cause and gap**: `app/lucky-reveal-popup.js` used native `autoFocus` and a custom `window` keydown Escape listener, so focus could leave the dialog, background page content and `.skip-link` stayed interactive, and focus was not explicitly restored after close. The shared `useFocusTrap` hook also preferred a disconnected `returnFocusRef.current` over a connected `returnFocusElement`, which would lose the explicit `#main-content` fallback.
- **Implementation**: `LuckyRevealPopup` now uses `useFocusTrap` with `active: isOpen && Boolean(reveal) && portalMounted`, `containerRef: dialogRef`, `initialFocusRef: closeButtonRef`, `returnFocusRef`, `returnFocusElement` resolved from `#main-content`, and `onEscape: closeReveal`. The dialog section and Close button carry the new refs; native `autoFocus` and the custom window Escape effect are removed. The existing `document.body` portal, document scroll lock, `role="dialog"`, `aria-modal="true"`, labelled heading, close button and absence of backdrop dismissal are preserved. `HomePage` attaches `luckyRevealOpenerRef` to the existing **Choose Your Reveal** button and passes it as `returnFocusRef`. `app/lib/focus-trap.js` now chooses a connected explicit target, then a connected fallback element, then `null` (preserving the existing live-active-element fallback); `/reveal/[revealId]` uses the `#main-content` fallback and keeps its full close navigation to `/`.
- **Regression coverage**: `__tests__/lucky-reveal-followup.test.js` now guards the focus-trap contract and homepage opener wiring while keeping visual, styling, close and presentation checks. New `__tests__/components/LuckyRevealPopup.test.jsx` covers initial Close focus, Tab/Shift+Tab wrapping, programmatic focus recovery, background and `.skip-link` inert state, single Escape close invocation, supplied-target restoration, explicit-disconnected and absent-target fallback to `#main-content`, preserved pre-existing inert state, no backdrop close, and unexpected-unmount cleanup. `__tests__/focus-trap.test.js` adds the disconnected-return-ref regression. `vitest.config.mts` serves the existing `.js` popup source under one virtual `.jsx` id for Vitest so the component test runs the real JSX without renaming application source. `tests/visual/lucky-reveal-selection.spec.ts` extends the mocked paid-return flow at both 1280x720 and 360x780 for dialog role/name, initial Close focus, inert main/skip link, Tab/Shift+Tab and programmatic containment, Escape close and focus restoration, exact restored inert/scroll-lock state, preserved reveal display/inner scroll/close control and `/reveal/[revealId]` close navigation.
- **Verification**: affected Vitest suites including `__tests__/dev-route-graph.test.js` (17 files, 211 tests, including the 9 new popup component tests) pass; `pnpm exec tsc --noEmit` passes; full `tests/visual/lucky-reveal-selection.spec.ts` passes (18 tests); existing checkout focus-containment Playwright coverage passes on desktop, mobile-390 and mobile-412 (3 tests); `./freebuff-verify.sh --pre-submit` passes with `SPEC_KIT_BASE_REF=f5fbf2c3dc2af7c2e4a395f61218998f01e3857f` and 454 Python QA-checker tests (only the pre-existing advisory for `__tests__/hero.test.js` outside this diff). The popup component test uses DOM APIs instead of `innerHTML`. Prettier passes on the new component test, updated `vitest.config.mts`, Spec Kit/Memory Bank artifacts and `.specify/feature.json`; the six pre-existing edited UI/test files still fail Prettier on baseline formatting debt and were not reformatted wholesale. A fresh production build on the final source measured **467,937,780 bytes (446.26 MiB)** for `.next` + `public`, strictly below 495 MiB. `git diff --check` is clean.
- **Deferred follow-up**: D4 only (pinning the checkout close control while a tall form scrolls).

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
