# Tasks: Playwright QA Efficiency and Evidence Hygiene

**Input**: Design documents from `specs/263-qa-playwright-efficiency/`

**Prerequisites**: `plan.md`, `spec.md`

## Phase 1: Scope and evidence

- [x] T001 Read the current `visual-qa.yml`, `verification-integrity.yml`, `accessibility-monitor.yml`, the classifier, the selector, the shard planner, the applicability script and the verification auditor, and record their actual behaviour rather than their names.
- [x] T002 Establish how the audit groups checks: `CONDITIONAL_CHECKS = ("Visual QA",)` with prefix matching means a job-level skip would make the whole group `NOT RUN`, so the cinematic job needs a trusted applicability proof rather than a naive `if`.
- [x] T003 Verify the real import fan-out for `app/lib/adaptive-performance.js`, `app/lib/use-adaptive-plan.js`, `app/lib/resource-readiness.js`, `app/lib/audio.js` and `app/lib/graphics/**`, and confirm that `app/turnstile-field.jsx` is shared by the homepage and the map page rather than isolated.
- [x] T004 Measure the committed evidence collection from the repository: 46 images, 70.34 MiB, with `specs/217-.../evidence/fade-visual/` accounting for 44 MiB.

## Phase 2: US1 — Selective execution (P1)

- [x] T005 Add `cinematic_required` and `CINEMATIC_SPEC` to `.github/scripts/select-visual-specs.mjs`, treat an unrecognised `--mode` as a fail-closed selection, publish `cinematic_required` to `GITHUB_OUTPUT`, and keep `DEFAULT_MODE = 'shadow'`.
- [x] T006 Replace the shadow reporting step in `visual-qa.yml` with one decision step in the `changes` job, publishing `selection_mode`, `selected_specs` and `cinematic_required` with full-suite fallbacks.
- [x] T007 Add `--select`, unknown-name refusal, `spec_count` and the empty-shard report to `.github/scripts/plan-playwright-shards.mjs`.
- [x] T008 Move shard planning before any installation, gate every expensive shard step on `spec_count != '0'`, and never pass an empty filter to Playwright.
- [x] T009 Keep the single `--exclude lucky-meter-daily-resonance.spec.ts` on both shards and the dedicated single-worker cinematic job.

## Phase 3: US2 — Impact map (P1)

- [x] T010 Move `app/lib/adaptive-performance.js` out of the Lucky Meter rule and add `app/lib/adaptive-performance.js`, `app/lib/use-adaptive-plan.js`, `app/lib/resource-readiness.js`, `app/lib/audio.js`, `app/lib/graphics/**` and `middleware.ts` to the full-suite rule.
- [x] T011 Remove `middleware.ts` from the Turnstile rule (no such file exists; the pattern now selects the full suite if one is added) and keep the Turnstile component patterns un-broadened.
- [x] T012 Correct the map rule to the committed directory `app/lucky-map-of-canada/**` and select `lucky-stories-pagination.spec.ts` there, because that spec drives the real map component's province feed.
- [x] T013 Keep `homepage.spec.ts`, `homepage-content-refresh.spec.ts` and `mobile-accessibility.spec.ts` in `always_run`.

## Phase 4: US3 — Conditional cinematic job (P1)

- [x] T014 Condition `visual-cinematic` on `visual_required && cinematic_required`.
- [x] T015 Compute `visual_cinematic_required` from the trusted base copy of the selector in `compute-applicability.sh`, staying `unknown` when the pull request changes the selection inputs or the selector fails.
- [x] T016 Pass it through `verification-integrity.yml` as `--visual-cinematic-required`.
- [x] T017 Split the cinematic run out of the browser group only when it is proven inapplicable, emit a `SKIPPED — NOT APPLICABLE` record for a missing or skipped run, keep a failure blocking, and keep a required-but-missing run a blocking `NOT RUN`.
- [x] T018 Leave `pr_verification_report.py` unchanged: it already prefers the exact `Visual QA (cinematic)` record and falls back to the group, so the existing supporting row renders the label.

## Phase 5: US4 — Root-level shell scripts (P2)

- [x] T019 Exempt a path with no `/` that ends in `.sh` in `classify-visual-changes.sh`, and keep `scripts/**` fail-closed.
- [x] T020 Mirror the same condition in `review_pr_changes.py`.

## Phase 6: US5 — Artifacts (P2)

- [x] T021 Make all three Playwright uploads `if: failure()` with `retention-days: 3` and `if-no-files-found: warn`.
- [x] T022 Move the accessibility monitor's retention from 30 to 14 days without touching its schedule or scan.
- [x] T023 Reword the `.gitignore` artifact comment.

## Phase 7: US6 — Evidence audit (P2)

- [x] T024 Hash all fifteen Spec 217 fade captures (SHA-256 of the file and SHA-256 of the decoded, unfiltered pixel stream from a dependency-free decoder): every digest is unique, so none of the six candidates is a duplicate.
- [x] T025 Grep the repository for every candidate name: only `600ms-retained-stall.png` is cited by name (twice, in `fallback-handover-investigation.md`); the others are covered only by the `fade-visual/` directory reference and T005's per-duration curve requirement.
- [x] T026 Retain all six candidates, because distinct hashes do not establish redundancy and each is the documented endpoint of its duration's curve.
- [x] T027 Cite Spec 147's two live-site captures against SC-003/T013 in a new `specs/147-playwright-cloud-reliability/evidence.md` (its `spec.md`/`tasks.md` are left untouched, because changing them would create the second feature directory the Spec Kit gate forbids) and correct Spec 170's screenshot index and research citations to the five committed filenames.

## Phase 8: Tests and records

- [x] T028 Add selector, impact-map, cinematic-decision and planner tests to `__tests__/playwright-smart-scheduling.test.js`.
- [x] T029 Add classifier, workflow, artifact and empty-shard tests to `__tests__/visual-qa-chromium-cache.test.js`, and update the accessibility retention contract.
- [x] T030 Add cinematic applicability, skip, failure and wait tests to `.github/scripts/test_verify_pr_verification_status.py`.
- [x] T031 Update the Memory Bank and record the accumulation assessment with fresh measurements.

## Phase 9: Review repairs

- [x] T032 Forward `--visual-cinematic-required` from `pr-verification-report.yml`, so the consolidated report receives the same trusted cinematic decision as `verification-integrity.yml` instead of treating a proven-inapplicable skip as a blocking `NOT RUN`.
- [x] T033 Make an absent cinematic job blocking under `unknown` applicability, matching US3 scenario 2, and wait for it there too; update the pinned tests.
- [x] T034 Add `crystal-ball-daily-limit.spec.ts` to the Lucky Meter rule, because it loads `/lucky-meter` and asserts the reveal countdown; pin it in the selector test.

## Verification record

| Check | Result |
| --- | --- |
| `pnpm exec vitest run __tests__/playwright-smart-scheduling.test.js __tests__/visual-qa-chromium-cache.test.js` | 75 tests passed |
| `pnpm run test` | 126 files, 1529 tests passed |
| `pnpm exec tsc --noEmit` | clean (no TypeScript touched) |
| `PYTHONPATH=.github/scripts python3 -m unittest test_verify_pr_verification_status test_review_pr_changes` | 137 tests, OK |
| `python3 -m unittest discover -s .github/scripts -p 'test_*.py'` | 435 tests, OK |
| `bash scripts/test-verify-speckit-task.sh` | all fixtures passed |
| YAML parse of the three edited workflows | `changes`/`verify`/`visual`/`visual-cinematic` jobs and all outputs present |
| Classifier probes (root `*.sh`, `scripts/*.sh`, `scripts/*.mjs`, nested `sub/*.sh`, mixed, unknown) | root scripts non-rendering; everything else fail-closed |
| Selector probes (Crystal Ball, Lucky Meter, shared module, unmapped, unknown mode) | subset 8/18 without cinematic; subset 8/18 with cinematic; all 18 with cinematic otherwise |
| Planner probes (8-spec selection, single-spec selection, unknown name, cinematic-only selection) | exact assignment, `spec_count=0` with an empty filter, refusal, empty shard |
| Evidence hashes and reference grep | 15 unique file digests and 15 unique pixel digests; no candidate removed |
| `./freebuff-verify.sh --pre-submit` | local whitespace and Spec Kit gate only, with `SPEC_KIT_BASE_REF` set to the pre-commit head because this shallow workspace has no `origin/main` ancestry; recorded in the PR body |
| GitHub Actions (Visual QA, Verification Integrity, Application Verification) | the pull request run; its results are published in the consolidated PR report |

## Notes

- No application source, dependency, lockfile, baseline, artwork or production asset changed.
- The introducing pull request cannot false-fail: its own change set is unmapped, so the head requires the cinematic suite, and the base applicability computation reports `unknown` because this pull request changes the selector.
- A job-level skip is only accepted with a positive inapplicability proof and is never rendered as `PASS`.
