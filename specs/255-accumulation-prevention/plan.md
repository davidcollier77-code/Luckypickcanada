# Implementation Plan: Repository Accumulation Prevention

**Branch**: `freebuff/f405d10802b8995fa3f5120e` | **Date**: 2026-12-02 | **Spec**: [spec.md](./spec.md)

## Summary

Close the three generating paths that survived the evidence cleanup and make the
missing durable rule explicit. Four code/config changes and one governance change:

1. `.gitignore` — ignore `playwright-report/`, `blob-report/` and repository-root browser captures; replace the comment that named `specs/` as the capture destination.
2. `specs/217-lucky-meter-reveal-delivery/evidence/fade-bench.cjs` — default `--shot-dir` to ignored `test-results/lucky-meter-reveal-delivery/fade-visual`, and refuse a Git-tracked target unless `--allow-tracked-target` is passed.
3. `__tests__/artifact-retention.test.js` — replace the deleted-`artifacts/` assertions with the current invariants, including harness-destination and report-directory guards.
4. `AGENTS.md` — add the 🟢 `[BOTH — CHATGPT AND FREEBUFF]` accumulation-awareness subsection, plus the governance-test assertions and the line budget it needs.
5. `memory-bank/` — correct the `artifacts/` capture policy, the stale counts and the resolved history statement.

No image is deleted, moved or regenerated. No history work is included.

## Technical Context

- **Language/runtime**: Bash-free JavaScript (Node.js) for the harness; the repository pins Node.js 26.x via `package.json`.
- **Test harness**: Vitest (`pnpm run test`), which the always-required Application Verification job runs.
- **Governance**: `AGENTS.md` (protected), `__tests__/agent-governance-single-source.test.js` (protected, governance-support), `PR_SUBMISSION.md`.
- **Storage**: no schema, no data, no dependency change; `pnpm-lock.yaml` is untouched.
- **Constraints**: production build strictly below 495 MiB (unchanged, no application code touched); `specs/` evidence and `public/` artwork preserved.

## Constitution Check

- **Task-relevant context, concise artifacts**: this plan and the spec carry only the prevention decision and its evidence; no speculative artifacts are created.
- **One sequential Spec Kit pass**: specify → plan → tasks → implement, no skipped stage.
- **Memory Bank aligns with meaningful state changes**: this task changes repository practice, so the capture policy, counts and history statement are corrected and the milestone is recorded.
- **AGENTS.md is canonical and not duplicated**: the new rule lives in `AGENTS.md`; the Memory Bank points at it instead of restating the rule.
- **No protected-area weakening**: no security, auth, payment, deployment, hosting or secret configuration is touched.

Result: PASS.

## Project Structure

### Documentation (this feature)

```text
specs/255-accumulation-prevention/
├── spec.md
├── plan.md
└── tasks.md
```

### Source Code (repository root)

```text
.gitignore                                          # ignore rules
AGENTS.md                                           # shared governance section
__tests__/artifact-retention.test.js                # repaired guard
__tests__/agent-governance-single-source.test.js    # budget + new-section assertions
specs/217-lucky-meter-reveal-delivery/evidence/
├── fade-bench.cjs                                  # ignored default + tracked-target guard
└── README.md                                       # reproduction note
memory-bank/
├── activeContext.md
├── techContext.md
└── progress.md
```

## Complexity Tracking

No complexity added. The harness guard is a single `git check-ignore` call that
fails open only when the destination cannot be judged.

## Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| The guard blocks a legitimate capture run | It fails open outside a worktree, and `--allow-tracked-target` covers permanent evidence |
| The new ignore rules hide a real asset | Patterns are root-only or report-only; `public/`, `specs/` and the baselines stay trackable and the retention test asserts it |
| The AGENTS.md addition breaks the compact-governance test | The 215-line budget is updated with the reason, and the section placement is asserted structurally |
| Ignoring `blob-report/` breaks a workflow that reads it | No workflow references that directory; `visual-qa.yml` uploads `playwright-report/` and `test-results/`, both unchanged |

## Scale check

- Files changed: 9 (4 technical, 2 governance, 3 Memory Bank) plus this spec set.
- Images added or removed: 0.
- Net tracked bytes: 0 (text only).
