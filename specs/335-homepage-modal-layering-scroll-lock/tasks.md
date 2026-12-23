# Tasks: Homepage modal layering and shared scroll lock

**Input**: [spec.md](spec.md) and [plan.md](plan.md)

**Prerequisites**: plan.md and spec.md

**Organization**: Tasks follow the two defect fixes, regression coverage, then verification and handoff.

## Phase 1: Setup and investigation

- [x] T001 Read `AGENTS.md`, `PR_SUBMISSION.md`, `.docs/manifest.json`, the four Memory Bank files, `.freebuff/creation.md`, `.freebuff/polishing.md`, `.freebuff/testing.md`, `.freebuff/ci.md`, `.freebuff/sentinel.md`, the Playwright CLI skill references and task-relevant `.docs/` references.
- [x] T002 Verify the current branch state: PR #2236 (Spec 334) is merged as `c54dd342` with an identical tree; keep local backup ref `backup/spec-334-merged-db09f97`, reset the task branch to `c54dd342`, and inspect current right/left state before changes.
- [x] T003 Re-read `app/checkout-modal.jsx`, `app/lucky-reveal-popup.js`, `app/homepage/HomePage.js`, `app/lib/focus-trap.js`, `themes/default/*.css`, `tests/visual/lucky-reveal-selection.spec.ts`, `tests/visual/impact-map.json` and existing checkout/focus/scroll tests.
- [x] T004 Create Spec Kit artifacts in `specs/335-homepage-modal-layering-scroll-lock/` and update `.specify/feature.json`.

## Phase 2: D1 - Checkout modal stacking

- [x] T005 [US1] Portal `CheckoutModal` to `document.body` after mount with `createPortal`, gate `useFocusTrap` on portal mount, and preserve all existing markup, copy, classes, form action, validation, selection and close behaviour.
- [x] T006 [US1] Preserve shell-dependent form styling by adding `.checkout-modal :is(input, select, textarea)` to the existing transition and focus rules in `themes/default/default.css`; remove the stale checkout backdrop exception in `themes/default/homepage.css`.

## Phase 3: D3 - Shared background scroll lock

- [x] T007 [US2] Add `app/lib/scroll-lock.js` with reference-counted `lockDocumentScroll()` and `useDocumentScrollLock(active)`, exact inline style capture/restore, scroll-position preservation/restore, scrollbar compensation, idempotent release and cleanup safe for repeated cycles and unmounts.
- [x] T008 [US2] Use the shared scroll lock in `app/checkout-modal.jsx` while the portaled modal is open.
- [x] T009 [US2] Use the shared scroll lock in `app/lucky-reveal-popup.js` while the paid reveal is open, without changing its portal, presentation, audio, celebration, share or close behaviour.

## Phase 4: Regression coverage

- [x] T010 [US3] Add `__tests__/scroll-lock.test.js` covering exact style/scroll restoration, overlapping locks, duplicate release calls, repeated cycles, hook cleanup and unexpected unmounts.
- [x] T011 [US3] Update `__tests__/components/CheckoutModal.test.jsx` for the portaled dialog, add portal/scroll-lock assertions, and keep all paywall/unified-selection assertions.
- [x] T012 [US3] Extend `tests/visual/lucky-reveal-selection.spec.ts` with 1280x720 and 360x780 coverage for checkout layering, Tip Jar, focus containment, form focus styling and transitions, long Gift form inner scroll, touch/wheel/keyboard background lock, exact restore, paid reveal open/scroll/close/restore and unlock after close.
- [x] T013 [US3] Map `app/lib/scroll-lock.js` and `app/lucky-reveal-popup.js` to the existing homepage/modal visual spec rule in `tests/visual/impact-map.json`.

## Phase 5: Verification and handoff

- [x] T014 Run focused Vitest tests, `tsc --noEmit` and Prettier checks; record exact results.
- [x] T015 Run the focused Playwright regression suite (including repeated full-file runs to catch flakes) and the existing checkout focus-containment test across configured projects.
- [x] T016 Run `./freebuff-verify.sh --pre-submit`, review the complete diff, confirm only in-scope files changed, commit and push the branch, and record measured production build status.
- [x] T017 Update the Memory Bank with durable technical facts, current handoff and milestone; prepare and open the complete regular, non-draft, unmerged PR for owner review.
- [x] T018 Inspect the consolidated PR Verification Report after the workflow has run; report the live PR number, head SHA, six category statuses, limitations and remaining D2/D4 follow-ups to the owner, then stop.

## Dependencies and execution order

- T004 precedes implementation.
- T005-T006 resolve D1; T007 blocks T008 and T009.
- T010-T013 follow the implementation changes.
- T014-T018 follow all edits.

## Phase 6: Review remediation

- [x] T019 Review the PR #2237 reviewer findings: preserve single-axis overflow/overscroll declarations and priorities (valid), keep paid-reveal post-close position checks and pre-open checkout scroll baselines (valid), isolate test lock state after a failed assertion (valid), remove the split count/saved-state invariant risk (valid hardening), and reject the advisory animation-frame-without-cancel note because the helper waits for one frame and has no loop to cancel.
- [x] T020 Update `app/lib/scroll-lock.js` to capture and restore each affected inline longhand and priority independently, preserve unrelated inline changes and unset axes, and hold the reference count and saved state in one active-lock object.
- [x] T021 Update `__tests__/scroll-lock.test.js` with tracked release cleanup and a single-axis/priority/unrelated-style regression test.
- [x] T022 Strengthen `tests/visual/lucky-reveal-selection.spec.ts` with settled pre-open scroll baselines for checkout and Tip Jar, post-close paid-reveal position checks and exact overscroll/padding restoration checks.
- [x] T023 Re-run focused Vitest, TypeScript, Prettier checks, the full `lucky-reveal-selection` Playwright suite, existing checkout focus-containment tests, `./freebuff-verify.sh --pre-submit`, a fresh clean production build size check, then update the PR description and memory records for the new head.
- [x] T024 Push the remediation, allow the PR Verification Report workflow to refresh for the new head, inspect all six categories and hand off the merge-ready PR without merging.
- [x] T025 Review the HeyDeer review on `e31cc08`: accept its low-severity correctness finding that the paid-reveal tests captured `before` after the document was already locked, so an open-time scroll shift could pass unnoticed.
- [x] T026 Update `tests/visual/lucky-reveal-selection.spec.ts` to hold the mocked `/api/verify-session` response until hydration, scroll the page to a known nonzero position, capture the pre-open position, and assert the locked and restored positions against that baseline.
- [x] T027 Re-run the focused paid-reveal Playwright tests for both 1280x720 and 360x780 plus `tsc --noEmit` after the test change.
- [x] T028 Commit and push the test remeasurement, update the PR description for the new head, and confirm the refreshed consolidated report shows all six categories PASSED before handoff.
- [x] T029 Review the pullfrog review on `c166f85` (APPROVED, one low-severity finding): accept that the scroll-position restoration fallback uses two-argument `window.scrollTo`, which honours `html { scroll-behavior: smooth }` and can animate instead of restoring immediately.
- [x] T030 Change `app/lib/scroll-lock.js` to call `window.scrollTo({ left, top, behavior: 'instant' })` and update `__tests__/scroll-lock.test.js` to assert the instant options on the drift-restoration branch.
- [x] T031 Re-run focused Vitest, TypeScript, Prettier, `git diff --check` and pre-submit checks, commit and push the final head, and update the PR description for that head.
- [x] T032 Confirm the refreshed consolidated PR Verification Report shows all six categories PASSED for the final head before handoff.
