# Tasks: Repository Accumulation Prevention

**Input**: Design documents from `/specs/255-accumulation-prevention/`

**Prerequisites**: plan.md, spec.md

**Tests**: Included, because the feature repairs an existing regression test and extends a
governance test; no new test framework is introduced.

## Phase 1: Capture destinations (US1, US2)

- [x] T001 Ignore `playwright-report/`, `blob-report/` and repository-root browser captures (`/*.png`, `/*.jpg`, `/*.jpeg`, `/*.webm`, `/*.mp4`) in `.gitignore`, and replace the comment that described `specs/` as the capture destination.
- [x] T002 Default `--shot-dir` in `specs/217-lucky-meter-reveal-delivery/evidence/fade-bench.cjs` to `test-results/lucky-meter-reveal-delivery/fade-visual`.
- [x] T003 Add the Git-tracked-target guard and the `--allow-tracked-target` opt-in to the same harness, failing open only when the destination cannot be judged (no worktree, no Git).
- [x] T004 Update the reproduction note in `specs/217-lucky-meter-reveal-delivery/evidence/README.md` so the documented command matches the new default.

## Phase 2: Retention guard (US4)

- [x] T005 Replace the deleted-`artifacts/` assertions in `__tests__/artifact-retention.test.js` with the current invariants: ignored capture destinations, ignored report directories, ignored root captures, trackable `public/`/baseline/Spec Kit paths, present baselines, and the harness destination.
- [x] T006 Assert in the same test that the fade harness keeps the ignored default and the explicit opt-in, so a later edit cannot silently restore the old destination.

## Phase 3: Shared governance (US3)

- [ ] T007 (Deferred to the dedicated governance PR, `specs/256-accumulation-awareness-governance`) Add the `### Accumulation awareness and collection maintenance` subsection to `AGENTS.md` inside `## 🟢 SHARED REPOSITORY REQUIREMENTS`, labelled `[BOTH — CHATGPT AND FREEBUFF]`.
- [ ] T008 (Deferred to the governance PR) Ensure the subsection carries: measurement from the repository, early cleanup within the touching task, the preservation list, the no-arbitrary-cap clause, temporary captures in ignored/CI storage, overwrite-on-repeat, justification for permanent evidence, and separate authorization for broader cleanup.
- [ ] T009 (Deferred to the governance PR) Extend `__tests__/agent-governance-single-source.test.js` to assert the section's position inside the 🟢 block, its `[BOTH — CHATGPT AND FREEBUFF]` label, its clauses, and the 215-line budget the addition requires.

## Phase 4: Memory Bank and records

- [x] T010 Correct the `artifacts/` capture policy in `memory-bank/techContext.md` and state the actual ignored destinations.
- [x] T011 Correct the stale counts, the dead base SHA and the resolved history statement in `memory-bank/activeContext.md`.
- [x] T012 Record the history clearance and prevention decision in `memory-bank/progress.md`.
- [x] T013 Record the health check, the cleanup and its purpose in the task report.

## Phase 5: Verification

- [x] T014 Run the repaired retention test and the extended governance test.
- [x] T015 Confirm no image, baseline or `public/` asset changed: tracked image total remains 167 files / 107,374,393 bytes.
- [x] T016 Ran `./freebuff-verify.sh` with `SPEC_KIT_BASE_REF` set to the task base: passed, including the frozen install, Spec Kit gate, Python checker suites, TypeScript, the full Vitest suite (1460 tests) and the build. Measured `.next` + `public` = 426,201,088 bytes (406.46 MiB), below the 495 MiB cap.
- [ ] T017 PR-triggered checks (Visual QA shards, Protected File Changes, consolidated report) — PENDING, run after PR creation.

## Dependencies

- T001–T004 are independent of T007–T009.
- T005–T006 depend on T002–T003 (the asserted strings).
- T016 depends on a Node.js 26.x environment; the local host provides 24.x.

- [x] T010 Address the three submitted reviews: match `.gitignore` rules with `--no-index` so the harness agrees with the test helper, judge the destination against the repository that contains it instead of the process working directory (the silent-skip defect), add an execution-level guard test, correct the README capture note and the removed transfer probe, and mark the governance files as deferred in `plan.md`.
