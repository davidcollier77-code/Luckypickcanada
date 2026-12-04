# Feature Specification: Playwright QA Efficiency and Evidence Hygiene

**Feature Branch**: `263-qa-playwright-efficiency`

**Created**: 2026-12-04

**Status**: Implemented

**Input**: Owner direction: reduce unnecessary Playwright execution and artifact accumulation without weakening QA coverage: run only the visual specs a change affects, correct the impact map against real imports, make the cinematic Lucky Meter job conditional, exempt root-level shell scripts from the visual trigger, cut artifact retention, and audit the committed Spec Kit evidence images for verified redundancy.

## User Scenarios & Testing

### User Story 1 — A focused change runs only the specs that cover it (Priority: P1)

A contributor changes the Crystal Ball page. The visual QA workflow classifies the change, selects the Crystal Ball specs plus the always-run homepage and accessibility specs, and both Playwright shards run their share of that selection instead of all 18 specs.

**Why this priority**: Every remaining spec is a full production build plus three browser projects, so an unrelated 18-spec run is the largest avoidable cost in the pull-request loop.

**Independent Test**: Run the selector against a Crystal Ball-only path list and confirm the selected set, then run the shard planner with `--select` and confirm every selected spec is assigned exactly once across the two shards.

**Acceptance Scenarios**:

1. **Given** a Crystal Ball-only change, **When** the selector runs in decision mode, **Then** it reports `subset` with the Crystal Ball specs and the three always-run specs, and it reports that the cinematic Lucky Meter suite is not required.
2. **Given** a Lucky Meter change, **When** the selector runs, **Then** the selection contains `lucky-meter-daily-resonance.spec.ts` and reports the cinematic suite as required.
3. **Given** an unmapped path, a shared module, an empty change set, an unreadable impact map or an unrecognised selection mode, **When** the selector runs, **Then** it selects every discovered spec and requires the cinematic suite.
4. **Given** a selection, **When** the shard planner runs with `--select`, **Then** every selected spec is assigned to exactly one shard, the cinematic spec stays excluded, and an unknown selected name fails the planner.
5. **Given** a shard that receives no selected spec, **When** it plans, **Then** it reports `spec_count=0` and an empty filter and the workflow skips its dependency install, build and browser run.

---

### User Story 2 — The impact map matches the real import graph (Priority: P1)

A maintainer changes a shared adaptive-performance, readiness, audio or graphics module. Because those modules are imported by the homepage, the reveal, the map and the workbench, the change selects the full suite rather than a narrow subset.

**Why this priority**: A subset run is only safe while the map is at least as wide as the code's real fan-out; a too-narrow map would silently drop coverage.

**Independent Test**: Feed each shared module path to the selector and confirm a full-suite selection.

**Acceptance Scenarios**:

1. **Given** `app/lib/adaptive-performance.js`, `app/lib/use-adaptive-plan.js`, `app/lib/resource-readiness.js`, `app/lib/audio.js`, any `app/lib/graphics/**` file, or `middleware.ts`, **When** the selector runs, **Then** it selects every spec.
2. **Given** a change under the committed map directory `app/lucky-map-of-canada/`, **When** the selector runs, **Then** it selects the map-marker and lucky-stories pagination specs plus the always-run specs only.
3. **Given** the always-run list, **When** the map is loaded, **Then** it still contains `homepage.spec.ts`, `homepage-content-refresh.spec.ts` and `mobile-accessibility.spec.ts`.
4. **Given** a change under `app/lucky-meter/**` or `components/lucky-meter*`, **When** the selector runs, **Then** it also selects `crystal-ball-daily-limit.spec.ts`, which loads `/lucky-meter` and asserts its reveal countdown.

---

### User Story 3 — The cinematic job runs only when it is required (Priority: P1)

The dedicated cinematic Lucky Meter job is skipped for changes that cannot reach that experience, and the verification-integrity audit reports that skip as `SKIPPED — NOT APPLICABLE` instead of failing the Visual QA group.

**Why this priority**: The cinematic job is the most expensive single visual job. A job-level skip would otherwise poison the whole browser group, so the audit has to distinguish a proven inapplicable skip from a required-but-missing run.

**Independent Test**: Audit a current head with two green shards and no cinematic run under a proven-inapplicable classification, and audit the same head when the suite is required.

**Acceptance Scenarios**:

1. **Given** a trusted classification of `visual_cinematic_required=false`, **When** the cinematic job did not run or GitHub reports it as skipped, **Then** the audit records one `Visual QA (cinematic)` item labelled `SKIPPED — NOT APPLICABLE`, not blocking, and the head can still be VERIFIED.
2. **Given** `visual_cinematic_required=true` or `unknown`, **When** the cinematic run is missing or skipped, **Then** the head is NOT VERIFIED.
3. **Given** any classification, **When** the cinematic run failed, **Then** the head is NOT VERIFIED.
4. **Given** an inapplicable cinematic job, **When** the audit renders its report, **Then** no row presents the skip as `PASS`.

---

### User Story 4 — Root-level shell scripts do not trigger browser QA (Priority: P2)

A contributor edits `freebuff-verify.sh` or another root-level helper. Visual QA is not requested, while any application or asset change in the same pull request still requests it.

**Why this priority**: These scripts never enter the build or the browser, and each false trigger costs a full production build and browser run.

**Independent Test**: Classify each root-level `.sh` alone and combined with an application path.

**Acceptance Scenarios**:

1. **Given** a change limited to root-level `freebuff-verify.sh`, `pre_commit.sh`, `pre_commit_hook.sh`, `start_app.sh`, `fix_feature_json.sh`, `read_comments.sh` or `read_pr.sh`, **When** the classifier runs, **Then** visual QA is not required.
2. **Given** the same script plus `components/Hero.jsx`, **When** the classifier runs, **Then** visual QA is required.
3. **Given** any `scripts/**` path, including `scripts/*.sh` and `scripts/*.mjs`, **When** the classifier runs, **Then** visual QA is still required.
4. **Given** the advisory changed-code review, **When** it suggests Playwright verification, **Then** it mirrors the same root-only exemption.

---

### User Story 5 — Diagnostics are kept only for failures (Priority: P2)

A passing Playwright run leaves no bulky screenshots, traces or reports in GitHub Actions. A failing run uploads its diagnostics for three days.

**Why this priority**: A green run's report is a duplicate of a build that already passed; storing it for every shard of every pull request is pure accumulation.

**Independent Test**: Inspect every Playwright artifact upload step and the accessibility monitor's retention.

**Acceptance Scenarios**:

1. **Given** a passing regular shard or cinematic run, **When** the job completes, **Then** no artifact upload step runs.
2. **Given** a failing shard or cinematic run, **When** the job completes, **Then** `playwright-report/` and `test-results/` upload with `retention-days: 3` and a missing-file warning.
3. **Given** the weekly accessibility monitor, **When** it uploads, **Then** its retention is 14 days and its schedule and scan are unchanged.

---

### User Story 6 — Evidence images are removed only when proven redundant (Priority: P2)

A maintainer needs confidence that the committed Spec Kit evidence images are still justified, and that nothing was deleted on a hunch.

**Why this priority**: Evidence is only useful while it is trustworthy; deleting a capture that supports a decision destroys history, and keeping a true duplicate wastes clone size.

**Independent Test**: Hash every image in the collection, compare decoded pixels, and grep the repository for each candidate's filename.

**Acceptance Scenarios**:

1. **Given** the six Spec 217 candidates, **When** their SHA-256 digests and decoded pixel digests are compared, **Then** no two images are identical.
2. **Given** a candidate with no by-name reference but a documented role in the fade curve, **When** its necessity is judged, **Then** it is retained.
3. **Given** Spec 147's uncited live-site screenshots, **When** the documentation is reviewed, **Then** their SC-003/T013 citation is added rather than the files being removed.
4. **Given** Spec 170's drifted screenshot names, **When** the index is reviewed, **Then** the citations match the committed filenames.
5. **Given** the three committed homepage baselines, **When** the collection is audited, **Then** they are untouched.

### Edge Cases

- An impact map that is missing, unparseable, or references a spec that no longer exists selects every spec.
- A newly added spec that no rule reaches selects every spec, so it can never be silently excluded.
- A selection that names a spec the planner cannot discover fails the planner instead of running less.
- A selection that contains only the cinematic spec leaves both shards empty and both report `spec_count=0`.
- An empty `filter` must never reach Playwright, because an empty positional filter runs every spec; the workflow gates the run on the count.
- The selector's own failure leaves `mode=all` and `cinematic_required=true` in the workflow output.
- A `pull_request_target` audit runs the base copy of the selector, which may predate this change; an unrecognised output stays `unknown`, which keeps the cinematic suite required.
- A pull request that changes the impact map, the selector or the shard planner could disagree with the base copy, so its cinematic applicability stays `unknown`.
- A skipped cinematic job with an `unknown` classification is NOT VERIFIED, never a pass.
- Evidence images that differ only in compression still differ in bytes; redundancy requires identical decoded pixels.

## Requirements

### Functional Requirements

- **FR-001**: The selector MUST expose a decision mode that returns the required spec list and whether the cinematic Lucky Meter test is required.
- **FR-002**: The visual QA workflow MUST compute the selection once in the `changes` job and pass it to the shard and cinematic jobs.
- **FR-003**: The shard planner MUST accept a selected spec list, refuse names it cannot discover, assign each selected spec exactly once, and report the selected spec count.
- **FR-004**: The cinematic spec MUST remain excluded from the regular shards and run exactly once in its own job.
- **FR-005**: A shard with no assigned spec MUST report a zero count and an empty filter, and the workflow MUST skip its dependency installation, build and browser run.
- **FR-006**: Every selection failure MUST fall back to the full suite and a required cinematic job; coverage MUST never shrink because the selector had a problem.
- **FR-007**: Both regular shards MUST continue to run whenever visual QA is required.
- **FR-008**: The impact map MUST select the full suite for `app/lib/adaptive-performance.js`, `app/lib/use-adaptive-plan.js`, `app/lib/resource-readiness.js`, `app/lib/audio.js`, `app/lib/graphics/**` and `middleware.ts`.
- **FR-009**: The impact map MUST keep the three always-run specs and MUST NOT broaden the Turnstile-specific mapping without import evidence.
- **FR-010**: The cinematic job MUST run only when the selection requires it.
- **FR-011**: The verification audit MUST report a proven-inapplicable cinematic job as `SKIPPED — NOT APPLICABLE`, MUST keep a required, failed or unclassifiable one blocking, and MUST NEVER report a skip as `PASS`.
- **FR-012**: The existing support-check names and required-check set MUST be preserved.
- **FR-013**: The classifier MUST treat a root-level `*.sh` path as non-rendering and MUST NOT exempt `scripts/**`, and the changed-code review MUST mirror that rule.
- **FR-014**: All three Playwright artifact uploads MUST be failure-only with a three-day retention and a missing-file warning; the accessibility monitor MUST keep its behaviour with a fourteen-day retention.
- **FR-015**: No image may be deleted unless its hash and references establish redundancy; uncertain images are retained.
- **FR-016**: The committed homepage baselines, the version-keyed Chromium cache, `cache-seeding.yml`, the accessibility monitor's scan and every other required check MUST remain unchanged.

## Success Criteria

- **SC-001**: A Crystal Ball-only change runs 8 of 18 spec files and no cinematic suite; a Lucky Meter change runs 8 of 18 plus the cinematic suite.
- **SC-002**: Every fail-closed input still runs all 18 spec files and the cinematic suite.
- **SC-003**: Every selected spec is assigned exactly once across the two shards, and the cinematic spec is assigned to neither.
- **SC-004**: A proven-inapplicable cinematic skip leaves the head VERIFIED; a required one leaves it NOT VERIFIED.
- **SC-005**: A root-level shell-script-only change no longer triggers visual QA; a mixed change still does.
- **SC-006**: No Playwright artifact is uploaded by a passing run, and every failure upload uses three days.
- **SC-007**: The evidence collection ends at 46 images with every removal decision documented; no image is deleted without an identical digest.

## Assumptions

- The Playwright suite remains the repository's only browser-testing system; this work narrows which specs run, never whether browser QA exists.
- The impact map stays a hand-maintained, reviewed artefact; its fail-closed branches are the safety net for drift.
- The base-branch selector is available to the audit only after this change merges; before that, `unknown` keeps the cinematic suite required, so the introducing pull request cannot create a false failure.
- Diagnostic value on failure is unchanged: traces, screenshots and video are still produced by `playwright.config.ts` and still uploaded.
- GitHub deletes artifacts at their retention limit, so no separate cleanup job is added.
