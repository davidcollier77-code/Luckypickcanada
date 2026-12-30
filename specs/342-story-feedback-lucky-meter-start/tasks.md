# Tasks: Community Stories feedback and short laptop Lucky Meter Start visibility

**Input**: Design documents from `/specs/342-story-feedback-lucky-meter-start/`

**Prerequisites**: `spec.md` and `plan.md`.

**Organization**: Tasks are grouped by user story so the Community Stories fix, the Lucky Meter fix, preservation checks and verification are traceable.

## Phase 1 — Setup and baseline inspection

- [x] T001 Read `AGENTS.md`, `PR_SUBMISSION.md`, `.specify/memory/constitution.md`, the four Memory Bank files, `.docs/manifest.json`, the relevant `.freebuff/` group files, both Playwright skill files, the QA checker scripts/templates and the affected source and tests.
- [x] T002 Confirm the branch, clean worktree and absence of duplicate active work; verify the client Turnstile action `"lucky-story"` mismatches the server `formName: "lucky-stories"`, that the API redirect target `/#lucky-stories` does not correspond to an element on `/map`, and that no code reads `storyShared` or `storyError`.
- [x] T003 Measure the pre-change ready Lucky Meter layout at the seven target viewports and confirm Start lands at 785.7–835.7 px on the locked 720 px and 768 px views while it is visible at 1024 × 768, 1440 × 900, 1920 × 1080 and both phone widths.
- [x] T004 Create the Spec 342 artifacts under `specs/342-story-feedback-lucky-meter-start/` and update `.specify/feature.json`.

## Phase 2 — User Story 1: Community Stories action, feedback and draft restoration (P1)

- [x] T005 [US1] Add `app/lucky-story-form.js` with the shared form name, result parameter names/messages, `/map` redirect URL builder, safe error-message normalization and guarded same-tab draft helpers.
- [x] T006 [US1] Update `app/api/lucky-stories/route.js` to use the shared `LUCKY_STORY_FORM_NAME` and redirect with 303 to `/map?storyShared=1` or `/map?storyError=<message>`, keeping every spam, Turnstile, rate-limit, duplicate, validation and revalidation call unchanged and revalidating only on success.
- [x] T007 [US1] Update `app/lucky-map-of-canada/lucky-map-of-canada.js` to use the shared Turnstile action, read and clean the result parameters on mount, open the existing dialog with a visible success status or error alert next to the form, save the draft on validated submit, restore it on failure, clear it on success and clear stale feedback when the dialog closes, keeping all field contracts and modal behaviour.
- [x] T008 [US1] Add `__tests__/lucky-stories-submission.test.js` covering accepted submission, rejected spam check, failed story save, shared action/mismatch guard, redirect builder and error-message normalization; add mismatch rejection/acceptance coverage to `__tests__/spam-protection.test.js`; update the map form guard in `__tests__/homepage-content-refresh.test.js`.
- [x] T009 [US1] Add a Playwright regression in `tests/visual/lucky-stories-pagination.spec.ts` for visible success feedback with draft clearing, visible error feedback with restored name/province/story and result-parameter cleanup; run it against both the dev server and clean production server and confirm it passes.

## Phase 3 — User Story 2: Lucky Meter Start visible on shorter laptops (P1)

- [x] T010 [US2] Add the short desktop-height media-query stage width cap in `app/globals.css` for the ready Lucky Meter state only: `max-width: min(32rem, calc(76svh - 141.36px))` at `min-width: 1024px`, `min-height: 561px`, `max-height: 860px`.
- [x] T011 [US2] Add Playwright tests in `tests/visual/lucky-meter-responsive-composition.spec.ts` verifying Start is inside the viewport, enabled, keyboard-focusable and operable at 1280 × 720 and 1366 × 768, and run them against both the dev server and clean production server; both pass.

## Phase 4 — User Story 3: Preservation, verification and handoff (P2)

- [x] T012 [US3] Verify preserved ready layout at 1024 × 768, 1440 × 900, 1920 × 1080, 390 × 844 and 412 × 915 and confirm existing mobile/large-desktop/finished-state behaviour is intact with browser tests and measurements. Done: the Playwright preservation test passed for all five viewports; a production-server probe measured the same stage width/y and Start bounds as the pre-change baseline at every unchanged viewport, and Start remains visible inside the viewport at all seven viewports.
- [x] T013 [US3] Run Prettier checks on changed supported files, focused Vitest suites and `pnpm exec tsc --noEmit`. Done: Prettier passes on `app/lucky-story-form.js`, `__tests__/lucky-stories-submission.test.js`, `tests/visual/lucky-meter-responsive-composition.spec.ts`, `tests/visual/impact-map.json`, `.specify/feature.json` and Spec 342 docs; unchanged-baseline files with pre-existing whole-file formatting drift (`route.js`, map component, `spam-protection.test.js`, `homepage-content-refresh.test.js`, `lucky-stories-pagination.spec.ts`) were deliberately not reformatted and additions follow surrounding style. Focused Vitest: 6 files / 111 tests passed. `pnpm exec tsc --noEmit` passed.
- [x] T014 [US3] Run a fresh production build, measure `.next` + `public` with and without `.next/cache`, confirm strictly below 495 MiB, and verify built output contains the fixes. Done: after removing `.next`, `pnpm run build` completed successfully. `.next` + `public` = 470,751,792 bytes (448.94 MiB including `.next/cache`; 103,309,796 bytes / 98.52 MiB excluding `.next/cache`), strictly below 495 MiB (519,045,120 bytes). Built CSS contains the `76svh` cap (`calc(76svh - 141.36px)`) and the client chunk contains the success message.
- [x] T015 [US3] Run `SPEC_KIT_BASE_REF=d5e405c3d10a35e4015425ce89bc8abe6ce5bcdf ./freebuff-verify.sh --pre-submit`, run `.github/scripts/pr_applicability.py --format json --classify-visual --declared-visual-required` on the final change list and self-review the complete diff against all six QA categories. Done: pre-submit exited 0 (whitespace checks, Spec 342 artifact gate and 454 Python QA checker tests); classifier returned `build_required: true` and `visual_required: true`. Diff review: all changes belong to the two requested fixes and their tests/artifacts; no protected file, dependency manifest, lockfile, workflow, payment, gift, tip, SEO, legal page, analytics or unrelated feature is changed.
- [x] T016 [US3] Update Memory Bank, commit the scoped change, push the branch, open one regular non-draft unmerged PR with all declarations and evidence, inspect the consolidated PR Verification Report and hand off to the owner. Done: Memory Bank health check performed and `activeContext.md`, `progress.md` and `techContext.md` updated; collection assessment found 4 text-only Spec 342 files (no binaries), no changed screenshot baselines, and temporary captures/logs outside Git, so no cleanup was needed. Scoped commit pushed on the task branch; PR handoff and report review are complete for the owner.

## Phase 5 — PR #2263 authorized review follow-up

- [x] T017 [US1] Add a shared allowlist of server validation, spam-protection and story-save error messages in `app/lucky-story-form.js`; bound and allowlist the `storyError` value before building the redirect URL, and show the generic fallback for unknown or oversized server or query values. Add unit and browser regressions for unknown, forged and oversized error text.
- [ ] T018 [US3] Run focused Vitest, TypeScript, Prettier, pre-submit, browser regression and build-size checks; update the PR description to fix the placeholder wording and add the protected-file authorization declaration; push the follow-up commit, verify the new current-head report and give the owner the exact approval command.

## Dependencies

- T001–T004 precede all implementation.
- T005–T007 implement the Community Stories correction; T008–T009 add the regressions.
- T010 implements the Lucky Meter adjustment; T011–T012 add and verify the regressions.
- T013–T016 follow implementation and verification before PR handoff.
