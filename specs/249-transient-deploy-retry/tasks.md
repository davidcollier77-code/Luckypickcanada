# Tasks: Bounded Retry for Transient Cloudflare API Failures

**Input**: Design documents from `specs/249-transient-deploy-retry/`

**Prerequisites**: `spec.md`, `plan.md`

**Tests**: Required — `__tests__/deploy-workflow-retry.test.js` pins the retry contract, and the step was measured against wrangler's real error output.

## Phase 1: Measurement

- [X] T001 Establish what a 3 s failure can reach: successful deploy step 13 s, failed step 3 s, local `--dry-run` 2,639 ms, local first-API failure 1,304 ms.
- [X] T002 Read the step's exact content, the protected-block wording and wrangler's error shapes for a 5xx, a connection failure and a 4xx authorization error.
- [X] T003 Confirm the change set needs neither the application build nor Visual QA through the committed classifier.

## Phase 2: Retry extension

- [X] T010 Extract the four existing rate-limit patterns verbatim into `rate_limit_pattern` and evaluate them first.
- [X] T011 Add `transient_pattern` covering Cloudflare API 5xx markers and connection failures.
- [X] T012 Classify each failed attempt, retry on either class, and keep the fail-fast `exit "$status"` branch for everything else.
- [X] T013 Keep the loop at `for delay in 60 120 180 300`, add no attempt, and end on `exit 1` naming the last class.
- [X] T014 Update the protected-block comment to state the authorized scope without weakening the safeguard wording.

## Phase 3: Contract coverage

- [X] T020 Assert the four unchanged rate-limit patterns and their evaluation order.
- [X] T021 Assert the transient pattern matches each documented 5xx and connection sample.
- [X] T022 Assert the transient pattern rejects authorization, configuration and repository errors.
- [X] T023 Assert one `exit 0`, the `exit "$status"` fast-fail branch, the `exit 1` exhaustion branch and the absence of masking constructs.
- [X] T024 Assert the OpenNext bypass, token wiring, deploy command and the workflow's concurrency/trigger safeguards are unchanged.

## Phase 4: Verification

- [X] T030 Run the focused contract test.
- [X] T031 Run the full unit suite and the TypeScript check.
- [X] T032 Run the checker suites and both Spec Kit gate scripts.
- [X] T033 Run `./freebuff-verify.sh` and record the measured build size against the 495 MiB cap.
- [X] T034 Review the complete diff against every applicable checker requirement in `PR_SUBMISSION.md`.

## Phase 5: Records and release

- [X] T040 Add the Spec Kit artifacts and move `.specify/feature.json`.
- [X] T041 Update the Memory Bank's active context, durable progress and verified technical context.
- [X] T050 Open one regular, non-draft pull request against `main` and leave it open and unmerged.

## Phase 6: Review follow-up on PR #2088

- [X] T060 Match the transient class case-insensitively (`grep -Eqi`) while the rate-limit branch keeps `grep -Eq`; document why in the step's comment.
- [X] T061 Pin a real wrangler 5xx body fixture — `A request to the Cloudflare API (/accounts) failed.` plus `internal server error [code: 10001]` — and confirm it retries with no HTTP status in the output.
- [X] T062 Assert the transient branch wiring, its position after the rate-limit branch, both `failure_kind` assignments and both echoed messages, instead of only the pattern string.
- [X] T063 Add `ECONNABORTED` and `EPIPE` samples, and keep the 4xx authentication sample that shares `code: 10001` out of the retry class.
- [X] T064 Initialise `failure_kind='unknown'` before the loop so exhaustion can never print an empty class.
- [X] T065 Confirm the suite fails when the case-insensitive flag is dropped and when the `elif` branch is deleted, then restore the file byte-for-byte.
