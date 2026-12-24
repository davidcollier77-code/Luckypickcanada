# Tasks: Paid reveal focus containment, inert background and focus restoration

**Input**: [spec.md](spec.md) and [plan.md](plan.md)

**Prerequisites**: plan.md and spec.md

**Organization**: Tasks follow setup/investigation, focus containment (US1), Escape and focus restoration (US2), preserved behaviour and regression coverage (US3), then verification and handoff.

## Phase 1: Setup and investigation

- [x] T001 Read `AGENTS.md`, `PR_SUBMISSION.md`, `.docs/manifest.json`, the four Memory Bank files, the task-relevant `.freebuff/` groups, the Playwright CLI skill references, task-relevant `.docs/` references, QA workflows/checkers and existing D2/D4 records; confirm no duplicate D2 implementation exists.
- [x] T002 Verify current `main` (`f5fbf2c3dc2af7c2e4a395f61218998f01e3857f`) contains merged PR #2237 (Spec 335), create the new `d2-paid-reveal-focus-containment` branch from it, and do not reuse or modify the old PR #2237 branch.
- [x] T003 Create `specs/336-paid-reveal-focus-containment/` with `spec.md`, `checklists/requirements.md`, `plan.md` and `tasks.md`; update `.specify/feature.json` to the new feature directory.

## Phase 2: Focus containment and background inert (US1)

- [x] T004 [US1] Update `app/lucky-reveal-popup.js` to import `useFocusTrap`, add `dialogRef` and `closeButtonRef`, attach them to the dialog section and Close button, and activate the trap only when the reveal is open with reveal data and a mounted body portal.
- [x] T005 [US1] Remove native `autoFocus` and the duplicate custom window-level Escape listener from `app/lucky-reveal-popup.js`; route Escape through `onEscape: closeReveal` and keep the existing portal, scroll lock, dialog semantics, close control and absence of backdrop dismissal.

## Phase 3: Escape dismissal and focus restoration (US2)

- [x] T006 [US2] Update `app/homepage/HomePage.js` to create `luckyRevealOpenerRef`, attach it to the existing **Choose Your Reveal** opener control and pass it to `LuckyRevealPopup` as `returnFocusRef`.
- [x] T007 [US2] Add the `#main-content` fallback return target in `app/lucky-reveal-popup.js` when the explicit target is unavailable or disconnected, preserving `/reveal/[revealId]` close navigation and not changing `closeLuckyReveal`.
- [x] T008 [US2] Add a regression test in `__tests__/focus-trap.test.js` proving the shared hook ignores a connected `returnFocusElement` when `returnFocusRef.current` is disconnected; apply the minimal connected-target fallback fix in `app/lib/focus-trap.js`.

## Phase 4: Regression coverage and preserved behaviour (US3)

- [x] T009 [US3] Update `__tests__/lucky-reveal-followup.test.js` to replace the `autoFocus` and custom Escape expectations with the new `useFocusTrap` contract and homepage `returnFocusRef` wiring, retaining all existing visual, styling, close-button and presentation checks.
- [x] T010 [US3] Create `__tests__/components/LuckyRevealPopup.test.jsx` covering initial Close focus, Tab/Shift+Tab wrapping, main and skip-link inert state, single Escape close invocation, supplied-target restoration, explicit-disconnected and absent-target `#main-content` fallback, pre-existing inert restoration and unexpected-unmount cleanup; add the test-only virtual `.jsx` loader for the existing `.js` popup source in `vitest.config.mts`.
- [x] T011 [US3] Extend `tests/visual/lucky-reveal-selection.spec.ts` using the mocked paid-return flow at both 1280x720 and 360x780 for dialog role/name, initial Close focus, inert main/skip link, Tab/Shift+Tab and programmatic containment, Escape close, focus restoration, restored inert/scroll lock and preserved reveal display/inner scrolling/close behaviour.
- [x] T012 [US3] Add `/reveal/[revealId]` Playwright coverage in `tests/visual/lucky-reveal-selection.spec.ts` using the mocked verify-session flow to confirm the existing close navigation back to `/` still completes with the focus trap active.
- [x] T013 [US3] Review the complete diff to confirm D4, `app/checkout-modal.jsx`, checkout styles, `app/lib/scroll-lock.js`, pricing, payment verification, purchase logic, reveal data, artwork, animations, audio, sharing and downloads are unchanged.

## Phase 5: Verification, Memory Bank and handoff

- [x] T014 Run focused Vitest tests (`lucky-reveal-followup`, `focus-trap`, `LuckyRevealPopup`, `scroll-lock`, `button-experience`, `resonance-card-share-dialog`), `pnpm exec tsc --noEmit`, and Prettier checks on all changed files; record exact results, including any pre-existing formatting debt.
- [x] T015 Run the full `tests/visual/lucky-reveal-selection.spec.ts` Playwright coverage and the existing checkout focus-containment Playwright coverage through `./scripts/playwright-cli.sh`.
- [x] T016 Run `./freebuff-verify.sh --pre-submit`, a fresh production build and size measurement to confirm output is strictly below 495 MiB; record exact commands and results.
- [x] T017 Health-check and update relevant Memory Bank files (`activeContext.md`, `techContext.md`, `progress.md`; keep `projectBrief.md` stable unless needed), update Spec Kit status/tasks, measure accumulation, review the complete final diff and confirm a clean working tree.
- [x] T018 Commit and push the new branch, prepare and open one regular, non-draft PR against `main` following `PR_SUBMISSION.md`, then allow the automated checks to run and inspect the consolidated six-category PR Verification Report against the exact live PR HEAD SHA. Leave the PR open and unmerged for owner review.
- [x] T019 Remediate the PR #2238 Application Verification failure: keep the mocked reveal address in a Playwright route constant so the static dev-route graph does not treat it as a real route, replace test-only `innerHTML` in the popup component test with DOM APIs, and rerun `__tests__/dev-route-graph.test.js`, affected Vitest suites, `pnpm exec tsc --noEmit`, full `lucky-reveal-selection.spec.ts`, `./freebuff-verify.sh --pre-submit` and Prettier checks before pushing the fix to the existing PR.
- [x] T020 Remediate the PR #2238 reviewer findings in the shared focus trap: confirm with failing regressions that reverse tabbing from Close left the focused Download control clipped and that a connected opener disconnected before close lost the `#main-content` fallback; bring wrapped and redirected focus targets into view inside the dialog's scrollable region without moving the locked page, retain the connected fallback through cleanup, and add Vitest, component and Playwright regression coverage without weakening existing assertions. Rerun affected Vitest suites, `pnpm exec tsc --noEmit`, full `tests/visual/lucky-reveal-selection.spec.ts`, checkout focus-containment Playwright coverage and `./freebuff-verify.sh --pre-submit` before updating PR #2238.

## Dependencies and execution order

- T003 precedes implementation.
- T004-T005 implement focus containment; T006-T008 implement focus restoration and the justified shared-hook correction.
- T009-T013 follow the implementation changes.
- T014-T018 follow all edits.
