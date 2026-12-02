# Implementation Plan: Visual QA Wall Clock and Report Settlement

**Branch**: `freebuff/146ac0e8585556f3530f4aea` | **Spec**: `specs/252-visual-qa-wall-clock/spec.md`

**Input**: Owner-approved Group A of the read-only audit, plus the report-race repair.

## Summary

Three changes, each independently verifiable:

1. **Report settlement.** Raise the consolidated report's bounded wait from 600 s to 1560 s (the 25-minute shard
   bound plus one poll interval) and its job timeout from 15 to 35 minutes, with a regression assertion that the wait
   can never again be shorter than the slowest check it waits for.
2. **Spec split.** Divide the 20-test Daily Resonance file into three files by independent group — cinematic,
   stored-state, composition — and move the shared seeding/waiting helpers into `tests/visual/helpers/`.
3. **Project scoping.** Add one `VIEWPORT_INDEPENDENT_SPECS` list to `playwright.config.ts` and set it as
   `testIgnore` on the two mobile projects.

## Technical Context

**Language/Version**: TypeScript (Playwright 156.0.8078.4 Chromium pinned by the installed package), YAML workflows,
Python 3 checker suite, Node.js for repository scripts.

**Primary Dependencies**: `@playwright/test`, `.github/scripts/plan-playwright-shards.mjs`,
`.github/scripts/select-visual-specs.mjs`, `.github/scripts/verify_pr_verification_status.py`.

**Affected files**: `.github/workflows/pr-verification-report.yml`, `.github/scripts/test_pr_verification_report.py`,
`playwright.config.ts`, `tests/visual/lucky-meter-daily-resonance.spec.ts`,
`tests/visual/lucky-meter-daily-resonance-resume.spec.ts`,
`tests/visual/lucky-meter-responsive-composition.spec.ts`, `tests/visual/helpers/lucky-meter-state.ts`,
`tests/visual/shard-plan.json`, `tests/visual/impact-map.json`,
`__tests__/playwright-smart-scheduling.test.js`, `__tests__/playwright-config-modes.test.js`, Spec Kit artifacts and
the Memory Bank.

## Constitution and Governance Check

- No application, data, visual-design or deployment code changes: the production build and every runtime boundary
  are untouched.
- No check, gate, baseline, workflow trigger or security protection is removed. The report keeps all six categories;
  only its wait and job budget change.
- No dependency, lockfile, secret, protected file or governance file changes.
- One feature directory, one PR, regular and non-draft, left open for the owner.

## Research Decisions

| Decision | Rationale |
| --- | --- |
| Split by group, not by test | Tests inside a file still run serially, so the split only helps if each file is independently orderable. Grouping keeps the storyboard's ordered scenes together and puts the seeded, independent scenarios in their own files. |
| Keep the original filename for the cinematic group | It keeps the impact-map rule and the shard weights anchored to a name that already exists, and it is the group the owner asked to be split (the storyboard). |
| Scope with `testIgnore` in the config, not per-test skips | One authoritative list, applied by path, with no edit to 20 test bodies; the regression test in `playwright-config-modes.test.js` proves the list still matches specs that read no viewport. |
| Estimated weights for the split files | Per-file timings arrive only from a run's `timings.json`. The three estimates sum to the measured 1 092 610 ms exactly, and the plan records that they must be refreshed. |
| 1560 s, not "20 minutes" | 1500 s (shard bound) + 15 s poll + margin; the checker test derives the shard bound from `visual-qa.yml`, so a future shard-timeout change fails the test instead of silently re-introducing the race. |

| Frames, not a wall clock, for the skip-link settle | The failing reading was `onScreen: false, running: true` with the link visible moments later: the transition had been created but not started, so the element sat at its off-screen start position and a wall-clock poll had nothing to observe. Waiting on `requestAnimationFrame` both advances and observes the transition, and requiring *both* an empty running list and a rectangle that holds still separates "pending" from "finished". |
| One shared route loader | The same `net::ERR_ABORTED` tolerance already lived inside `mobile-accessibility.spec.ts`; moving it to `tests/visual/helpers/navigation.ts` lets the homepage spec reuse it instead of copying the comment and the retry into a second file. |

## Phase Plan

- **Phase 1 — Report settlement.** Workflow wait and job budget; checker regression test; run the Python checker
  suite.
- **Phase 2 — Spec split.** Helper module, three spec files, shard weights, impact map, spec-count assertion; run
  Vitest and `tsc --noEmit`.
- **Phase 3 — Project scoping.** Config list plus the new regression assertions; re-run the focused suites.
- **Phase 4 — Verification and handoff.** `./freebuff-verify.sh`, build-size measurement, PR body, non-draft PR.
- **Phase 5 — Retry-only test repairs.** Shared route loader; frame-driven skip-link settle; re-run both affected
  suites on every available project.
- **Phase 6 — Dev-server reload class.** A `globalSetup` that compiles the discovered static route graph through an
  API request context before the first page opens, so `next dev` has no first compile left to reload a page for;
  route discovery and its drift test live next to the browser helpers. Warming was then measured to be insufficient
  (a server action compiled on first use reloads pages too), so CI serves the production build with `next start`
  after a build step in both browser jobs; local runs keep `next dev`.

## Complexity Tracking

No governance or constitutional exception is required. The only judgement call is the weight estimate, recorded
explicitly in `shard-plan.json` and in the spec's assumptions.
