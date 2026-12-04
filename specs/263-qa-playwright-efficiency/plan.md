# Implementation Plan: Playwright QA Efficiency and Evidence Hygiene

**Branch**: `263-qa-playwright-efficiency` | **Date**: 2026-12-04 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/263-qa-playwright-efficiency/spec.md`

## Summary

The visual QA workflow classified a change correctly but then always ran all 18 Playwright specs in two shards plus the dedicated cinematic job. This plan turns the existing shadow selection into the single decision both downstream jobs consume, teaches the shard planner to plan a selected subset (refusing anything it cannot discover and reporting an empty shard instead of planning one), makes the cinematic job conditional, and extends the trusted base applicability computation so the verification-integrity audit can accept a proven-inapplicable skip without ever accepting a required-but-missing run. It also corrects the impact map against the real import graph, exempts root-level shell scripts from the visual trigger, and moves Playwright artifacts to failure-only with a three-day retention.

## Technical Context

- **Language/Version**: Node.js 26 ESM scripts, Bash 5 for the workflow steps, Python 3 standard library for the audit; the repository runtime is unchanged.
- **Primary Dependencies**: none added. `actions/upload-artifact`, `actions/cache` and `pnpm/action-setup` pins are unchanged.
- **Storage**: none. GitHub Actions artifacts only.
- **Testing**: `pnpm run test` (Vitest), `python3 -m unittest` for the checker modules, `bash scripts/test-verify-speckit-task.sh`, YAML parse checks.
- **Target Platform**: GitHub Actions (`visual-qa.yml`, `verification-integrity.yml`, `accessibility-monitor.yml`).
- **Project Type**: repository QA automation plus Spec Kit evidence maintenance.
- **Performance Goals**: a focused change runs a subset of the suite instead of 18 specs; the cinematic job disappears for changes that cannot reach it.
- **Constraints**: fail-closed everywhere; no weakened check; committed baselines, the shared Chromium cache and the weekly monitor unchanged; build size untouched (no application source changes).

## Constitution Check

- Spec Kit sequence completed in order: specify, plan, tasks, implement.
- No gate is weakened. The selection can only widen on doubt, the audit still fails a required-but-missing cinematic run, and every existing required check is unchanged.
- The only new skip authority use is the existing `trusted-applicability-classifier`, with a specific reason, and it is never rendered as a pass.
- No production application source, dependency, asset, animation or baseline changes.
- `.github/**` and `tests/visual/**` are neither governance nor protected paths, so no owner approval flow is triggered; the owner's instruction authorizes this QA change.
- The in-flight pull request cannot false-fail: its own change set is unmapped, so the head requires the cinematic suite, and the base applicability computation reports `unknown` because it changes the selection inputs.

## Design

### 1. One selection decision (`select-visual-specs.mjs`)

`selectSpecs` now also returns `cinematic_required`, derived from whether the resulting spec list contains `lucky-meter-daily-resonance.spec.ts`. Every `all` branch therefore requires it, which makes the cinematic gate fail closed by construction. An unrecognised `--mode` value is itself a fail-closed branch (before this change an unknown mode silently behaved like shadow). The CLI writes `mode`, `specs` and `cinematic_required` to `GITHUB_OUTPUT`; `DEFAULT_MODE` stays `shadow` so the library contract is unchanged and only the workflow opts into `subset`.

### 2. Selection planned once, consumed twice (`visual-qa.yml`)

The `changes` job keeps `visual_required` and adds three outputs:

| Output | Fallback |
| --- | --- |
| `selection_mode` | `all` |
| `selected_specs` | empty |
| `cinematic_required` | `true` |

The new "Select affected visual specs" step runs after classification, writes into a scratch `GITHUB_OUTPUT` and only copies it forward when the run succeeded and both keys are present. Its two explicit fallbacks (unreadable file list, selector error) print `mode=all` and `cinematic_required=true`.

Both jobs read the same outputs. `mode=subset` plus a non-empty list is the only path that narrows anything; anything else plans the whole suite.

### 3. Shard planning (`plan-playwright-shards.mjs`)

- `--select` accepts a comma/whitespace-separated list, repeatable.
- A selected name that is not discovered fails the planner (`refusing to plan`), mirroring `--exclude`.
- The cinematic exclusion is applied after selection, so a selection that names it plans no shard files for it.
- No shard files means `spec_count=0` and an empty `filter` plus a notice, instead of throwing.
- `spec_count` is always published.

The plan step now runs immediately after checkout and every expensive step in the shard job is gated on `spec_count != '0'`. An empty filter is never passed to Playwright, because a positional empty filter would run everything.

### 4. Cinematic applicability in the trusted audit

`compute-applicability.sh` adds `visual_cinematic_required`, computed on the base checkout by the base copy of the selector over the pull request's file list. It stays `unknown` when the pull request changes the impact map, the selector or the planner (the base copy could disagree), when the list is unreadable, when the selector fails, or when the output is not `true`/`false`.

`verify_pr_verification_status.py` gains a tri-state `--visual-cinematic-required`:

| Value | Behaviour |
| --- | --- |
| `false` | The cinematic run is audited as its own record: `FAIL` blocks, `PASS`/`PENDING` are reported, a missing or skipped run becomes an authorized `SKIPPED — NOT APPLICABLE` record. |
| `true` | The job stays inside the Visual QA group (a skip is an unexplained skip) and a missing run is a blocking `NOT RUN` record. The wait also expects it. |
| `unknown` | The job stays inside the Visual QA group and a missing run is a blocking `NOT RUN` record; the wait also expects it. A skipped run is an unexplained skip, exactly as for `true`. Only a positive inapplicability proof excuses it. |

Both `verification-integrity.yml` and `pr-verification-report.yml` forward the same `--visual-cinematic-required` value, so the required gate and the owner-facing consolidated report cannot disagree. The group itself is assembled from the shard runs only when the cinematic suite is proven inapplicable, so a legitimate skip can no longer turn two green shards into `NOT RUN`. `pr_verification_report.py` already prefers an exact-name record and falls back to the group, so the existing `Visual QA (cinematic)` supporting row renders the label without any change.

### 5. Impact map corrections

`app/lib/adaptive-performance.js` moves out of the Lucky Meter rule, and `app/lib/adaptive-performance.js`, `app/lib/use-adaptive-plan.js`, `app/lib/resource-readiness.js`, `app/lib/audio.js`, `app/lib/graphics/**` and `middleware.ts` join the full-suite rule. `middleware.ts` leaves the Turnstile rule (the file does not exist in this repository; the pattern stays covered by the full-suite rule if one is added). The Turnstile component patterns are unchanged, because `app/turnstile-field.jsx` is imported by the homepage and the map page and therefore is not an isolated component. The map rule now matches the committed directory `app/lucky-map-of-canada/**` and also selects `lucky-stories-pagination.spec.ts`, which drives the real map component's province feed. The Lucky Meter rule also selects `crystal-ball-daily-limit.spec.ts`, which loads `/lucky-meter` and asserts its "Next Reveal In" countdown, so a Lucky Meter-only change cannot drop that cross-page assertion.

### 6. Classifier and review mirror

`classify-visual-changes.sh` exempts a path that has no `/` and ends in `.sh`. The pattern cannot match `scripts/foo.sh` (it contains a slash) and cannot match a nested `tools/x.sh`. `review_pr_changes.py` mirrors the same condition so its advisory Playwright suggestion agrees with the classifier. Neither change removes a script from execution; this is a visual-trigger decision only.

### 7. Artifacts

All three Playwright uploads move from `if: ${{ !cancelled() }}` with 14 days to `if: failure()` with `retention-days: 3` and an explicit `if-no-files-found: warn`. The job summary, annotations and `summarize-playwright-timings.mjs` output still run on every attempt, so a passing run keeps its timing evidence without an artifact. The accessibility monitor's retention moves from 30 to 14 days; its schedule and scan are untouched. `.gitignore` is reworded to describe the failure-only policy.

### 8. Evidence audit

Sixteen Spec 217 fade captures were hashed (SHA-256 over the file, and SHA-256 over the decoded, unfiltered pixel stream). All fifteen PNGs are distinct both as bytes and as pixels, so none of the six candidates is a duplicate; each `*-settled.png` is the documented endpoint of its duration's opacity curve, and `600ms-retained-stall.png` is cited by the fallback investigation. All six are retained and no reference changes. Spec 147's two live-site captures gain the SC-003/T013 citation they support, and Spec 170's screenshot index is corrected to the committed filenames.

### Files and boundaries

- `.github/workflows/visual-qa.yml`, `.github/workflows/verification-integrity.yml`, `.github/workflows/accessibility-monitor.yml`.
- `.github/scripts/select-visual-specs.mjs`, `plan-playwright-shards.mjs`, `classify-visual-changes.sh`, `review_pr_changes.py`, `compute-applicability.sh`, `verify_pr_verification_status.py`.
- `tests/visual/impact-map.json`.
- `__tests__/playwright-smart-scheduling.test.js`, `__tests__/visual-qa-chromium-cache.test.js`, `.github/scripts/test_verify_pr_verification_status.py`, `.github/scripts/test_review_pr_changes.py` (import-only change: none needed).
- `specs/147-*/evidence.md` (new), `specs/170-*/evidence.md`, `specs/170-*/research.md`.

Spec 147's SC-003 and T013 citations are recorded in a new evidence record rather than inside its `spec.md`/`tasks.md`, because `scripts/verify-speckit-task.sh` allows one feature directory per pull request and treats any changed `specs/<feature>/spec|plan|tasks.md` as a second task directory. A new `evidence.md` is not a task artifact, so the citation lands at its source and the gate still sees exactly one feature.
- `.gitignore`, `memory-bank/*`, `specs/263-qa-playwright-efficiency/*`.

No application source, dependency, lockfile, baseline, artwork, cache-seeding workflow or accessibility scan change.

## Verification Plan

- `pnpm exec vitest run __tests__/playwright-smart-scheduling.test.js __tests__/visual-qa-chromium-cache.test.js`.
- `PYTHONPATH=.github/scripts python3 -m unittest test_verify_pr_verification_status test_review_pr_changes`.
- `python3 -m unittest discover -s .github/scripts -p 'test_*.py'`.
- `pnpm run test` and `pnpm exec tsc --noEmit` (no TypeScript touched, but the suite and type check are the repository's required local gates).
- `bash scripts/test-verify-speckit-task.sh`, `bash scripts/verify-speckit-task.sh` after committing.
- `./freebuff-verify.sh --pre-submit`.
- A YAML parse of every edited workflow and a direct run of the selector/planner for the Crystal Ball, Lucky Meter, unmapped and fail-closed cases.
- Hash and decoded-pixel comparison plus repository-wide reference grep before any evidence decision.

## Risks and trade-offs

- **Map drift.** A path nobody mapped fails closed to the full suite, so the cost of an incomplete map is a slow run, never a missed spec. The new tests pin the shared-module and isolated-experience decisions.
- **Base/head divergence.** The audit uses the base copy of the selector. A pull request that changes the selector or the map is forced to `unknown`, which keeps the cinematic suite required rather than trusting a stale map.
- **Skipped cinematic job.** GitHub reports a job-level skip as a `skipped` check run. The audit only accepts it with a positive inapplicability proof and the `SKIPPED — NOT APPLICABLE` label, and that label is never a pass.
- **Empty shard.** With `always_run` at three specs and two shards, a real selection cannot starve a shard; the guard exists so a future single-spec selection degrades to an explicit skip rather than an empty Playwright filter.
- **Fewer artifacts.** A passing run no longer keeps its HTML report. The report duplicates what the build already validated, and failure diagnostics remain complete.

## Complexity Tracking

No constitution violations. The changes add one output to an existing selector, one planner option, one tri-state audit input, and two unit-test groups. No new dependency, service, secret or scheduled workflow.
