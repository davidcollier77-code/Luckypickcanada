# Tasks: Visual QA Wall Clock and Report Settlement

**Input**: Design documents from `specs/252-visual-qa-wall-clock/`

**Prerequisites**: `spec.md`, `plan.md`

**Tests**: Required — the checker regression test in `.github/scripts/test_pr_verification_report.py`, the split/plan
suites in `__tests__/playwright-smart-scheduling.test.js`, and the scoping regression in
`__tests__/playwright-config-modes.test.js`.

## Phase 1: Report settlement

- [X] T001 Raise `--wait-seconds` in `.github/workflows/pr-verification-report.yml` from 600 to 1560 and record why.
- [X] T002 Raise the report job's `timeout-minutes` from 15 to 35 so the wait fits inside its own bound.
- [X] T003 Update `test_report_waits_for_the_current_head_before_reading_evidence` to the new value and add an
      assertion that the wait is never shorter than the longest `timeout-minutes` in `visual-qa.yml`.

## Phase 2: Spec split

- [X] T010 Move the seeding helpers, tier data, audio cue lists and waits into
      `tests/visual/helpers/lucky-meter-state.ts`.
- [X] T011 Keep the cinematic group (arrival/Start, hand-off, audio, storyboard) in
      `lucky-meter-daily-resonance.spec.ts`.
- [X] T012 Move the stored-state group (fallbacks, refresh, palettes, resume, reduced motion, WebGL) into
      `lucky-meter-daily-resonance-resume.spec.ts`.
- [X] T013 Move the composition group and the opt-in capture into `lucky-meter-responsive-composition.spec.ts`.
- [X] T014 Replace the single 1 092 610 ms weight with three estimates that sum to it, and record that they are
      estimates.
- [X] T015 Add both new files to the lucky-meter rule in `tests/visual/impact-map.json` so they are reachable.
- [X] T016 Update the discovered-spec count assertion from 16 to 18.

## Phase 3: Project scoping

- [X] T020 Add `VIEWPORT_INDEPENDENT_SPECS` to `playwright.config.ts` with the measured justification.
- [X] T021 Set it as `testIgnore` on `mobile-390` and `mobile-412`; leave `desktop` unscoped.
- [X] T022 Add the regression test: the mobile list matches exactly those six, and none of them reads a viewport.

## Phase 4: Verification

- [X] T030 `pnpm exec vitest run __tests__/playwright-smart-scheduling.test.js __tests__/playwright-config-modes.test.js`.
- [X] T031 `PYTHONPATH=.github/scripts python3 -m unittest test_pr_verification_report`.
- [X] T032 `pnpm exec tsc --noEmit`.
- [X] T033 `bash scripts/verify-speckit-task.sh`.
- [X] T034 `./freebuff-verify.sh` and the production build-size measurement (build 450.78 MiB, below 495 MiB).
- [X] T035 Publish the PR body and open one regular, non-draft PR against `main` (PR #2096).

## Phase 5: Shard-1 load flake and measured weights (owner follow-up)

- [X] T040 Diagnose the shard-1 failure from the run logs: one hard failure, `sitewide-gold-cta` Crystal Ball on
      mobile-412, where a single `getComputedStyle` sample read an empty `background-image` twice, plus retry-only
      passes in the cinematic storyboard and `crystal-ball-daily-limit`.
- [X] T041 Replace every single-sample computed-style read in `sitewide-gold-cta.spec.ts` with `toHaveCSS`, which
      retries the same value instead of sampling once (no assertion removed or loosened).
- [X] T042 Give the storyboard's rAF-sampled `settled` beat the file's standard 15 s budget instead of 5 s, and
      load the three countdown routes in `crystal-ball-daily-limit.spec.ts` one at a time so the dev server is not
      asked to compile three routes at once.
- [X] T043 Replace the three estimated lucky-meter weights with measured per-file durations from run 46726886715
      (698 700 / 627 200 / 395 900 ms) and record the provenance in the plan file.
- [X] T044 Give the reveal hand-off's fallback-removal wait the same 30 s budget as the canvas-readiness wait it
      depends on; the removal cannot precede readiness, and 15 s timed out on a starved shard.
- [X] T045 Keep the hand-off sampler running for the same 30 s, pin the report wait to 1560 s explicitly, correct the
      stale weight figures in `techContext.md` and `progress.md`, make the shard-plan note state exactly which entries
      were re-measured, fix the `OPENING_AUDIO` cue count and restore one level of indentation.

## Phase 6: Dedicated cinematic runner (owner follow-up)

- [X] T050 Give the cinematic suite its own `Visual QA (cinematic)` job on a dedicated runner with `--workers=1`,
      so its three projects run in sequence instead of competing with a second browser.
- [X] T051 Exclude that file from both shards through a new planner `--exclude` flag that fails closed when the
      exclusion names no discovered spec, and test that the job runs exactly the excluded file once.
- [X] T052 Add the new check to the consolidated report's supporting results and verify the integrity audit still
      matches it by the `Visual QA` prefix.
- [X] T053 Re-measure the six desktop-only weights from run 46747551769 (57 200 / 15 300 / 21 000 / 20 800 /
      65 000 / 7 400 ms) and make the homepage CTA snapshot poll until all eight report the committed treatment.

## Phase 7: The last two retry-only visual tests (owner follow-up)

- [X] T060 Trace both retry-only passes from the Playwright reports uploaded by run 46769833114: shard 1's
      `skip link is keyboard-visible …` (desktop) expired its 15 s settle poll while the renderer had produced no
      frames for the transition to start on, and shard 2's `shared sky backdrop remains styled …` (desktop) died on
      `page.goto('/map')` with `net::ERR_ABORTED` when the dev server's Fast Refresh reload superseded the
      navigation.
- [X] T061 Move the documented `net::ERR_ABORTED` tolerance into `tests/visual/helpers/navigation.ts` as
      `visitRoute`, and use it for every route load in `mobile-accessibility.spec.ts` and in the homepage spec's
      three-route loop, so a spec cannot re-introduce the race with a bare `page.goto`.
- [X] T062 Drive the skip-link settle reading with `requestAnimationFrame`: wait until the element's own animation
      list reports nothing running *and* its rectangle holds still across consecutive frames. A pending transition
      does not move the element at all, so geometry alone cannot tell "not started" from "finished". The three
      assertions are unchanged.
- [X] T063 Re-run both affected suites on this image: `mobile-accessibility.spec.ts` 11 passed / 1 mobile-only skip
      on `desktop` and 12/12 on `mobile-390`; `homepage.spec.ts` 8 passed / 1 mobile-only skip on `desktop`;
      `tsc --noEmit` 0. `mobile-412` was not run locally and is left to the Visual QA shards.
- [X] T064 The refreshed run kept both target tests green but retried one more: the autumn palette case in
      `lucky-meter-daily-resonance-resume.spec.ts` (desktop) found no `lucky-colour-panel` while Playwright waited
      for a dev-server navigation to finish, against the 5 s default expect budget. The three panel assertions now
      use the same 30 s budget as the sibling stored-state assertion in that block, and the block passes 4/4 on
      desktop in two consecutive runs (10-22 s each).

## Phase 8: The dev-server reload class (owner follow-up)

- [X] T070 Read the retries again on `a9eb69e3`: shard 1 retried `lucky-meter-daily-resonance-resume` (desktop) and
      shard 2 retried `crystal-ball-daily-limit` and `lucky-meter-responsive-composition` (both desktop). The first
      attempts reported `Execution context was destroyed, most likely because of a navigation` or a countdown reading
      `--:--:--` with an audio state back at `writing` — one page reload, three different victims.
- [X] T071 Add `tests/visual/helpers/dev-route-graph.ts`, which discovers every statically addressable page under
      `app/` (route groups folded, dynamic and private segments skipped), and `tests/visual/global-setup.ts`, which
      requests each one through an API request context before any page is open.
- [X] T072 Wire it as `globalSetup` in `playwright.config.ts` (inherited by the SwiftShader configuration) and export
      `PORT`/`BASE_URL` so the warmer and the web server cannot disagree about the origin.
- [X] T073 Add `__tests__/dev-route-graph.test.js`: URL mapping, group folding, dynamic/private exclusion, the exact
      route set of this repository, every literal route a spec addresses, and the warmer wiring.
- [X] T074 Validate the reviewer's two findings on `7b09f0b9` and repair both: `visitRoute` now reports a failed
      settle or repeat load with the abort that caused it instead of `.catch(() => {})`, and the skip-link settle is
      driven by `expect.poll` over frame reads so Playwright owns the deadline.
- [X] T075 Prove it locally from a deleted `.next` with two workers: `mobile-accessibility.spec.ts` together with
      `homepage.spec.ts` ran 57 passed / 6 skipped with `retries: 0`; the warmer compiled all 13 routes first
      (35 s including the spec).
- [X] T076 Confirm on the Visual QA run for the new head that no job records a retry-only pass.
- [X] T077 Measured on run 46822787871 (`b1d4bf1e`) that warming alone is not enough: shard 2's first attempt on
      `crystal-ball-daily-limit` still failed with `Execution context was destroyed, most likely because of a
      navigation`, and its retry then failed a real assertion (countdown drift 2.666 s against `<= 2`). A server action
      compiled on first use reloads connected pages exactly like a first-request page compile, so the CI server, not
      the warmer, has to change.
- [X] T078 Run the suite against the production build: `webServer` starts `pnpm start` when `CI` is set and keeps
      `next dev` locally, and both browser jobs build the app before testing. Validated locally against
      `next start`: the committed homepage baseline matched unchanged, the countdown case passed, and every warmed
      route answered in 7-24 ms because there is nothing left to compile.
- [X] T079 Confirm on the Visual QA run for the new head that all three jobs succeed and no job records a retry-only
      pass.

## Follow-ups (out of this scope)

- Consider scoping `lucky-meter-responsive-composition.spec.ts` to the desktop project: every test there calls
  `page.setViewportSize`, so the three projects repeat identical work for that file as well. It is deliberately left
  in all three projects here to keep this change inside the approved scope.
