# Implementation Plan: 15-minute PR verification budget

**Branch**: `freebuff/4191a97d6c08e0e883909e99` | **Date**: 2026-12-20 | **Spec**: `specs/325-ci-verification-time-budget/spec.md`

**Input**: Feature specification from `specs/325-ci-verification-time-budget/spec.md`

## Summary

Cut wasted CI work and wall-clock waiting without reducing meaningful coverage: (1) add an exact reviewed non-rendering/non-build script allowlist and all-`__tests__/` exemption, mirrored in the Bash visual classifier, JS selector and Python applicability module, with unknown scripts still fail-closed; (2) expand the regular Playwright matrix from two to six shards with per-project green-run weights, a two-worker makespan planner, compact always-uploaded timing artifacts, a three-file Resonance Card split and report/timing integration, keeping two workers per runner and the isolated single-worker cinematic job; (3) stop repeating `lucky-meter-responsive-composition.spec.ts` under three projects in normal runs when every test sets its own explicit viewport matrix, while adding a self-contained mobile-emulated context check and keeping opt-in capture mode in every project so project-specific evidence captures are preserved; (4) bound Verification Integrity and PR Verification Report waits to 810 seconds at 10-second polling inside a 15-minute job budget, keeping truthful NOT RUN/FAILED/PENDING outputs and generous check job timeouts, keep Verification Integrity strictly head-bound (no default-branch `workflow_run` check refresh), and let the existing report workflow refresh only its sticky comment when late checks settle; and (5) document measured evidence, rejected cache/artifact sharing, and the five-point rationale for every checker-criterion change.

## Technical Context

**Language/Version**: GitHub Actions YAML; Bash 3.2-compatible classifier; Node.js 26 ES modules and TypeScript (Playwright config); Python 3.12 checker scripts and tests.

**Primary Dependencies**: Existing GitHub Actions, pnpm 10.30.3, Playwright Chromium, Python unittest and Vitest tooling. No new dependencies, workflows or paid services.

**Storage**: N/A (committed JSON shard weights and Spec Kit artifacts only).

**Testing**: Python QA-checker regression suites (`test_pr_applicability.py`, `test_verify_pr_verification_status.py`, `test_pr_verification_report.py`, `test_report_visual_qa_install_timings.py`); Vitest suites (`__tests__/checker-suite-workflows.test.js`, `__tests__/visual-qa-chromium-cache.test.js`, `__tests__/playwright-smart-scheduling.test.js`, `__tests__/playwright-config-modes.test.js`, `__tests__/verification-applicability.test.js`); Prettier on changed supported files; `./freebuff-verify.sh --pre-submit`.

**Target Platform**: GitHub Actions `ubuntu-latest` PR workflows and trusted `pull_request_target` audit/report workflows.

**Project Type**: CI verification strategy and test-infrastructure change. No application runtime, production build input, API, route or dependency changes.

**Performance Goals**: Full rendering-change verification targets a decisive result within 15 minutes under normal runner availability: six parallel regular shards (projected ~7–9 minutes including setup) and cinematic (~11 minutes measured) run concurrently with Application Verification (~1.5 minutes). Reporting and integrity waits are hard-bounded to 13.5 minutes inside 15-minute jobs.

**Constraints**: No broad path exemptions; unknown/unreadable/unclassified paths stay fail-closed. No removal of tests, shards, cinematic coverage, security checks or six checker categories. No timeout reduction on Application Verification, visual shard or cinematic jobs. Build limit stays strictly below 495 MiB. Current-head SHA and governance/protected-file/scope rules unchanged.

**Scale/Scope**: Three workflows, four checker scripts, Playwright config, shard weights, documentation/template, required test updates plus Spec Kit artifacts.

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

- **I. Single Source of Truth**: `PR_SUBMISSION.md` stays the authoritative checker description and is updated with the revised applicability, shard and deadline criteria; `tests/visual/shard-plan.json` stays the single committed timing source; one report and one audit remain.
- **II. Verify Before Acting**: Actual run/job timings and current source/tests were inspected before planning (runs `50598216601`, `50598216616`, `50598216634`, `50339145585`, `50252240934`).
- **III. The Implementation Sequence**: INSPECT and PLAN complete; artifacts exist before implementation; IMPLEMENT, TEST, DOUBLE-CHECK, REPORT and PR creation follow.
- **IV. Protect Core Systems**: No payment, authentication, database, hosting, secrets, production UI or dependency changes. Security, protected-file, scope, governance and exact-head gates remain intact.
- **V. Resource Conservation & Control**: Four parallel shards use existing free GitHub-hosted runners; no paid CI, new runner types or new dependencies. Failed-artifact uploads stay failure-only with three-day retention.

### Post-Design Constitution Check

The design removes only provably redundant work, narrows no fail-closed rule, preserves every spec/test/project except provably identical viewport repetition, and bounds waiting instead of killing valid jobs. Pass.

## Measured Evidence (Before)

| Run             | Context                                           | Observation                                                                                                                                                                                                                                                                                                               |
| --------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `50598216601`   | PR #2216 (Spec 324), scripts + tests + specs only | Detect 22 s; Application Verification ~85 s; shard 1 ~22.5 min success; shard 2 cancelled at 25-minute timeout after ~23m53s of tests; cinematic ~10.9 min success; selector mode `all` (27 specs) because `scripts/bootstrap-node.sh` was treated as unmapped rendering path; weight estimates 2,465,540 / 2,465,200 ms. |
| `50598216616`   | Same PR, Validate OpenNext Repair                 | ~2m10s: build 36 s, OpenNext 27 s, Wrangler validation 3 s for a script-only change.                                                                                                                                                                                                                                      |
| `50598216634`   | Same PR, PR Verification Report                   | ~25.9 min: wait step 25m27s, then FAILED because shard 2 was cancelled.                                                                                                                                                                                                                                                   |
| `50339145585`   | 2026-12-18, head `10c3b75`                        | shard 1 ~19.6 min; shard 2 cancelled at 25-minute timeout; cinematic ~7.9 min.                                                                                                                                                                                                                                            |
| `50252240934`   | 2026-12-18, full green                            | shard 1 21.2 min (tests 19.9 min); shard 2 22.5 min (tests 21.2 min); cinematic 10.7 min; app verification ~1m40s.                                                                                                                                                                                                        |
| Setup breakdown | Warm caches                                       | pnpm install ~6–10 s; Chromium restore ~4 s plus `install --with-deps` ~10–19 s; Next build 27–36 s. About 1.5–2 min fixed per browser job.                                                                                                                                                                               |

All-green run `50613043906` measured about 4,756,200 ms total non-cinematic worker time across 28 regular specs (79.3 min; 27 specs before the Resonance Card split into three). Six shards × two workers = twelve parallel workers → ideal ~6.6 min, and the committed per-project two-worker plan estimates 395,000–404,684 ms (6.6–6.7 min) per shard plus setup, comfortably inside 15 minutes. The earlier two-shard design had an ideal ~20.5 min, consistent with the 21–25 min measurements.

## Phase 0: Research & Decisions

### Decision 1 — Exact reviewed non-rendering / non-build script allowlist and all `__tests__/`

1. **Existing protection**: Visual QA must run whenever a change can affect rendered output or visual tests; the build must run whenever a change can alter production build inputs. Unknown paths fail closed.
2. **Current scope and inefficiency**: `classify-visual-changes.sh` and `select-visual-specs.mjs` exempted only two Spec Kit scripts under `scripts/`, while `__tests__/` exempted only `*.test.*`; `pr_applicability.py` exempted no `scripts/` path. Repository inspection confirms no script under `scripts/` is imported by `app/`, `components/`, `pages/`, `next.config.mjs`, `middleware.ts`, `package.json` build scripts or the production bundle; the visual QA workflow invokes none of them in the browser job. Run `50598216601` proved a single reviewed bootstrap script still triggered all 27 specs and both shards plus cinematic, and run `50598216616` built the app for it.
3. **Revised scope**: Add an exact list of existing reviewed maintenance/tooling/test/diagnostic scripts (`NON_RENDERING_SCRIPTS` in the JS selector, mirrored in the Bash classifier, and `BUILD_EXEMPT_PATHS` in `pr_applicability.py`) and treat all paths under `__tests__/` as unit-test-only non-rendering. New, renamed or unknown scripts remain fail-closed in all classifiers; any UI, style, asset, visual test, config, API or build path keeps existing behavior.
4. **Equivalent or stronger protection**: Application Verification still runs all Vitest unit tests, docs-refresh tests, QA-checker tests and TypeScript for every PR, including scripts/tests. Build validation still runs for every build input and every unknown path. Visual QA still runs for every rendering-capable change and mixed PRs. The allowlist is exact-path only, so no new or unreviewed script can avoid checks; tests assert the three classifiers agree.
5. **Regression tests**: `__tests__/visual-qa-chromium-cache.test.js` executes the real classifier for every allowlisted path, unknown/new scripts, nested `__tests__/` files and mixed script+UI changes; `__tests__/playwright-smart-scheduling.test.js` verifies selector behavior including mixed mapped changes and all-non-rendering fallback; `test_pr_applicability.py` verifies build+visual decisions, unknown fail-closed behavior and allowlist parity between the JS selector and Python module.

### Decision 2 — Six per-project Playwright shards and responsive-composition viewport deduplication

1. **Existing protection**: Both regular shards together must run every discovered visual spec against the production build, and the cinematic suite runs separately with one worker for reliable wall-clock animation assertions.
2. **Current scope and inefficiency**: Two shards × two workers took 21.2–25+ minutes on full runs, with failures caused by timeout cancellation of valid work. `tests/visual/lucky-meter-responsive-composition.spec.ts` sets its own viewport in every test (1440×900, 820×1180, 844×390, 320×568, 360×640, 390×844, 412×915, 430×932), so running it under desktop, mobile-390 and mobile-412 repeats the identical viewport matrix three times (weight 355,000 ms).
3. **Revised scope**: Increase the matrix to `shard: [1, 2, 3, 4, 5, 6]` with job names `Visual QA (shard n/6)`, planner `--shards 6`, committed `version: 2`, `shards: 6`, `workers: 2`, and add `lucky-meter-responsive-composition.spec.ts` to `VIEWPORT_INDEPENDENT_SPECS` so normal runs execute it once while keeping all eight explicit viewports. The mobile projects' ignore list becomes conditional on opt-in capture mode (`LUCKY_METER_CAPTURE=1`), so capture mode re-includes the spec in every project and preserves project-specific evidence screenshot captures. The spec also adds one self-contained check that creates mobile-emulated contexts (`isMobile: true`, `hasTouch: true`) at 390×844 and 412×915 and verifies column layout, both destinations inside the viewport and no horizontal overflow. Keep two workers per runner, keep the cinematic spec excluded exactly once and run on its own single-worker job, and keep every spec, test and screenshot assertion.
4. **Equivalent or stronger protection**: The planner's exact-coverage guard still assigns every discovered spec to exactly one shard; shard count only changes parallel scheduling. The responsive spec's explicit viewport matrix is preserved, mobile-emulation layout coverage is retained in the normal shard run, and opt-in evidence capture still executes the file in every project; layout coverage for mobile projects also stays in homepage, mobile-accessibility and other specs. More shards reduce per-runner load and eliminate timeout cancellations, while the two-worker limit avoids the previously measured CPU oversubscription. Cinematic isolation and coverage are unchanged.
5. **Regression tests**: `__tests__/playwright-smart-scheduling.test.js` asserts six-shard per-project exact coverage, deterministic two-worker makespan balancing with committed weights < 1.1, `--select` distribution, failed-attempt exclusion and empty-shard handling; `__tests__/playwright-config-modes.test.js` asserts the viewport-independent list, mobile project `isMobile`/`hasTouch`, and capture-mode re-inclusion in every project; `__tests__/visual-qa-chromium-cache.test.js` and `__tests__/checker-suite-workflows.test.js` assert `shard: [1, 2, 3, 4, 5, 6]`, `/6` naming, `--shards 6`, compact timing uploads with failure-only reports and single cinematic exclusion; Python report and timing tests assert all six shard names and retain four/two historical names.

### Decision 3 — 15-minute reporting and integrity wait budget

1. **Existing protection**: The audit and consolidated report must describe settled exact-current-head checks, never stale/missing/incomplete evidence as passed, and the status gate must still fail closed.
2. **Current scope and inefficiency**: Report waits up to 1,560 s (poll 15 s) inside a 35-minute job; integrity waits up to 1,800 s inside a 40-minute job. Run `50598216634` waited 25m27s before publishing a result. Both exceed the 15-minute owner deadline even when the actual browser work is finished, and they hold results hostage to a 25-minute shard timeout.
3. **Revised scope**: Set both waits to 810 s (13.5 minutes) with `--poll-interval 10`, and both job timeouts to 15 minutes. Leave Application Verification (25 min), visual shards (25 min) and cinematic (20 min) job timeouts unchanged so valid work is never killed. Update comments and `PR_SUBMISSION.md` to describe the deadline and the truthful incomplete-result behavior.
4. **Equivalent or stronger protection**: Exact-head matching, check-run grouping by prefix, authorized-skip rules, status gate, all six categories and report rendering stay unchanged. Waiting remains long enough for expected complete runs (six-shard visual projected ~7–9 min plus setup; cinematic ~11 min measured) and leaves about 90 seconds inside the 15-minute job budget for checkout, evidence fetch, rendering and publishing. If a check is still pending/missing/cancelled at the deadline, the audit returns NOT VERIFIED (`PENDING`/`NOT RUN`) and the report publishes it honestly; a later `workflow_run` refresh updates only the sticky report comment, never the closed head check. Verification Integrity remains strictly head-bound to `pull_request_target` and owner-approval comment events: it has no `workflow_run` trigger and no `checks: write` permission, because a `workflow_run` check attaches to the default branch, cannot update a closed PR-head check, and sharing its cancellation group could cancel the head-bound audit. Event-specific concurrency groups keep `pull_request_target` and owner-approval comment runs isolated. Pending or cancelled checks never become passes.
5. **Regression tests**: Python WorkflowContractTests/WorkflowGuardTests assert `--wait-seconds 810`, `--poll-interval 10`, `timeout-minutes: 15`, wait < job timeout, all six distinct Visual QA shard names required, the absence of `workflow_run` and `checks: write` in Verification Integrity, the retained non-cancelling report-comment refresh, and display/audit behavior for pending/missing/cancelled checks; wait-loop tests assert the deadline returns honest evidence and required visual shards block until settled; report contract tests assert old 1,560/1,800 waits and 35/40-minute budgets are gone; checker workflow tests pin the event-specific concurrency groups and owner-only comment gate.

### Decision 4 — Reject cross-job build/artifact/cache sharing (environment isolation preserved)

1. **Existing protection**: Each browser job runs the production build and dependency/browser provisioning in isolation, so results cannot be contaminated by another job's partial cache/artifact and each job uses exact lockfile/Playwright versions.
2. **Current scope and inefficiency**: Setup is repeated across verify, six shards and cinematic. However, measured warm-cache costs are small: pnpm install ~6–10 s, Chromium cache restore ~4 s plus `install --with-deps` ~10–19 s, Next build 27–36 s (roughly 50–70 s per browser job beyond test time).
3. **Revised scope**: Keep isolated installs/builds. Do not upload `.next`, `node_modules` or browser caches between jobs and do not merge the browser jobs into one runner. No workflow-level build artifact is introduced.
4. **Equivalent or stronger protection**: Sharing a production build artifact would require uploading and downloading a large `.next` tree across jobs (hundreds of MB), adding latency comparable to or greater than the measured 27–36 s build, creating a single point of failure/skew and weaker isolation; build verification remains authoritative and per-job reproducible. Caches stay version-keyed and fail-safe as they are.
5. **Regression tests**: Existing cache/provisioning guards in `__tests__/visual-qa-chromium-cache.test.js` (unconditional Chromium install, version-keyed cache without restore-keys, pnpm store before frozen install, failure-only retention) remain and continue to pass.

### Decision 5 — External queue limitation

The 15-minute target is an execution-and-reporting deadline under normal GitHub-hosted runner availability. Repository workflows cannot bound GitHub's external scheduling latency. The four-shard/parallel design minimizes execution time; the report and integrity waits guarantee a decisive, truthful result by their 15-minute job budget even if a queued or slow check has not settled, rather than waiting 26–30 minutes or claiming success.

### Decision 6 — Stabilize retry-failing visual waits

1. **Existing protection**: Visual tests assert the real pressed styles, the skip link's settled focus transition and the restored reading's mounted state under production build and two workers.
2. **Current scope and inefficiency**: Run `50604656220` attempt 2 failed shard 3/4 again on `button-experience.spec.ts` (fixed 90 ms press sample read `transform: 0` on both attempts), while `mobile-accessibility.spec.ts` timed out its 15 s frame poll on all three projects before passing on retry, and `lucky-meter-daily-resonance-resume.spec.ts` mobile-412 exceeded the 5 s expect default before passing on retry. Attempt 1 also failed button-experience, arrival-entry and skip-link; a targeted rerun cleared shard 2/4 (arrival-entry) but reproduced button-experience on shard 3/4.
3. **Revised scope**: Poll the computed press style while the pointer or key remains held instead of sleeping 90 ms; bound the skip-link `requestAnimationFrame` wait with a 100 ms fallback and a 30 s poll timeout so one pending frame cannot consume the whole deadline, cancel the pending frame on timeout, and count only genuine frame-backed samples toward stability; mark the restored-reading check slow with a 30 s first-assert timeout. Assertions and tested states are unchanged.
4. **Equivalent or stronger protection**: Polls require the exact same settled styles, three consecutive frame-backed geometry samples and rendered state before passing; timer-only retries never satisfy the rendered-frame requirement, no assertion is skipped or loosened, and no production code changes. The tests become deterministic under loaded runners rather than converting real failures into passes.
5. **Regression tests**: The changed Playwright specs themselves are the focused checks; run them with `CI=1` and local targeted workers before pushing, then observe the fresh PR Visual QA run.

### Decision 7 — Green-run per-project weights, Resonance Card split and timeout-only retry

1. **Existing protection**: All visual specs, tests, three projects and assertions must run, and a real failure must never be converted to a pass.
2. **Current scope and inefficiency**: Run `50613043906` was all green, but shard 2/4 ran 1,109 s of tests because `lucky-meter-resonance-card.spec.ts` alone measured desktop 869,800 ms, mobile-390 388,900 ms and mobile-412 212,300 ms, and the mobile-390 native-share test failed once at `openShareOnSeededPage` (`resonance-share-image` not visible within 60 s) before passing on retry. The committed plan still held weights from failed attempt `50604656220`, and the summarizer counted the last attempt's duration even when that attempt failed.
3. **Revised scope**: Rebuild `tests/visual/shard-plan.json` as version 2 with per-project green-run medians (`shards: 6`, `workers: 2`); plan whole files by the simulated two-worker makespan of their per-project tasks; upload compact `test-results/timings.json` on every shard/cinematic run while keeping bulky reports failure-only; exclude failed attempts from durations and name retried tests; split the Resonance Card spec into shared helper `tests/visual/helpers/lucky-meter-resonance-card.ts` plus renders/sharing/recovery specs preserving all 12 tests; and recover from the explicit `timeout` error in the share-preview helper with one bounded Retry click, retaining every visibility, dimension and assertion check.
4. **Equivalent or stronger protection**: The split preserves all 12 tests, assertions, projects and viewports; the planner keeps its exact-coverage guard and refuses unknown selections/exclusions; the retry path applies only to the explicit `timeout` error code and only once, then still requires the 1200×1500 preview and all original assertions; failed rows never contribute timing weights. The six-shard per-project plan spreads heavy desktop and phone tasks across separate shards, removing the shard-2 contention that pushed generation to the production 60 s timeout.
5. **Regression tests**: `__tests__/playwright-smart-scheduling.test.js` covers version 2/six shards, per-project makespan assignment, failed-attempt exclusion, retried-test titles, medians across artifacts and split-spec impact-map reachability; `__tests__/visual-qa-chromium-cache.test.js` and `__tests__/checker-suite-workflows.test.js` cover six shards and always-uploaded compact timing artifacts; Python report/audit/timing suites cover six-shard names plus historical compatibility.

## Project Structure

### Documentation (this feature)

```text
specs/325-ci-verification-time-budget/
├── spec.md
├── plan.md
└── tasks.md
```

### Source and tests

```text
.github/workflows/visual-qa.yml
.github/workflows/verification-integrity.yml
.github/workflows/pr-verification-report.yml
.github/scripts/classify-visual-changes.sh
.github/scripts/select-visual-specs.mjs
.github/scripts/pr_applicability.py
.github/scripts/pr_verification_report.py
.github/scripts/report_visual_qa_install_timings.py
.github/scripts/verify_pr_verification_status.py
.github/scripts/plan-playwright-shards.mjs
.github/scripts/update-playwright-shard-plan.mjs
playwright.config.ts
tests/visual/shard-plan.json
tests/visual/lucky-meter-responsive-composition.spec.ts
PR_SUBMISSION.md
.github/pull_request_template.md
__tests__/checker-suite-workflows.test.js
__tests__/visual-qa-chromium-cache.test.js
__tests__/playwright-smart-scheduling.test.js
__tests__/playwright-config-modes.test.js
__tests__/verification-applicability.test.js
.github/scripts/test_pr_applicability.py
.github/scripts/test_verify_pr_verification_status.py
.github/scripts/test_pr_verification_report.py
.github/scripts/test_report_visual_qa_install_timings.py
.specify/feature.json
```

**Structure Decision**: Extend existing coordinated classifiers, workflows, planner and tests; do not add new utilities, workflows, browser frameworks, dependencies or reporting paths.

## Complexity Tracking

No constitution violations or new abstractions. The reviewed script allowlist is intentionally duplicated across the Bash classifier, JS selector and Python applicability module because each trusted entry point needs the rule locally; parity regression tests guard drift.
