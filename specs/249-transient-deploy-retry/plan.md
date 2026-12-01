# Implementation Plan: Bounded Retry for Transient Cloudflare API Failures

**Feature**: `specs/249-transient-deploy-retry/spec.md`

**Branch**: `freebuff/eab3b8fc5b5117e74e66fec1`

**Input**: Owner-authorized extension of the protected deploy retry in `.github/workflows/deploy-open-next.yml`.

## Summary

Extend the existing retry classification in the `Publish to Cloudflare via Wrangler` step with a second, narrow class — Cloudflare API 5xx responses and connection failures — evaluated after the unchanged rate-limit patterns and bounded by the same four waits. Everything else in the step and the workflow stays byte-identical.

## Technical Context

- **Workflow**: GitHub Actions, `ubuntu-latest`, Node.js 26, pnpm 10.30.3, wrangler 4.168.0.
- **Step**: `Publish to Cloudflare via Wrangler` runs `pnpm exec wrangler deploy --config ./wrangler.jsonc` with `OPEN_NEXT_DEPLOY: 'true'`, which bypasses OpenNext's hanging remote R2 cache population.
- **Shell**: `bash` with `set -o pipefail` and the runner's default `-e`.
- **Measured evidence used**: successful deploy step 13 s; failed deploy step 3 s; local `wrangler deploy --dry-run` 2,639 ms; local fail-fast API error 1,304 ms. These establish that a 3 s failure occurs at the first API call, before bundling or upload.
- **Test runner**: Vitest (`pnpm run test`), reading the workflow file as text, as the existing workflow contract suites do.

## Constitution Check

- **Single source of truth**: no governance file changes; `AGENTS.md` is untouched.
- **Verify before acting**: the failure timing, wrangler's error shapes and the existing step content were measured and read before editing.
- **Implementation sequence**: specification, plan, tasks and implementation are committed together.
- **Protect core systems**: this is the authorized exception to the protected-block rule; the change is bounded and reviewed against the safeguard wording. No secret, permission, trigger, concurrency or deployment target changes.
- **Resource conservation**: no dependency, no paid service; at most one extra bounded wait cycle on a transient failure.

## Design Decisions

### D1 — A second class, not a blanket retry

The step keeps failing fast for anything unrecognized. The new class matches only transport-level evidence: HTTP 5xx markers (`HTTP 502`, `HTTP status 503`, `status code: 504`, `Bad Gateway`, `Gateway Timeout`, `Service Unavailable`, `Web server is down`, `Internal Server Error`) and connection failures (`fetch failed`, `socket hang up`, `other side closed`, `ECONNRESET`, `ECONNREFUSED`, `ECONNABORTED`, `ETIMEDOUT`, `EPIPE`, `EAI_AGAIN`, `ENOTFOUND`, `UND_ERR_*`). 4xx authorization and configuration errors match nothing, so a real misconfiguration still fails immediately with wrangler's own status.

The transient branch matches case-insensitively (`grep -Eqi`) while the rate-limit branch keeps `grep -Eq` and its exact patterns. Wrangler renders only `A request to the Cloudflare API (<resource>) failed.` plus the response body's messages, and the HTTP status appears only at debug log level, which this step does not enable. A JSON 500 therefore arrives as `internal server error [code: 10001]` with no status anywhere, so a case-sensitive match would miss the class this feature exists to cover. Case-insensitivity cannot pull in the 4xx class: the same `code: 10001` also appears on `Unable to authenticate request`, which the pattern still rejects and the test pins.

### D2 — Rate limit first, unchanged

The four existing patterns are extracted verbatim into `rate_limit_pattern` and evaluated before the transient class. Behaviour for an existing rate limit cannot change, and a later edit cannot silently drop a pattern without failing the contract test.

### D3 — Same bounded budget, same waits

The loop remains `for delay in 60 120 180 300`. No attempt is added, no wait is retuned, and exhaustion exits 1 naming the last recognized class.

### D4 — Classification is visible in the log

`failure_kind` is set per attempt and echoed with the retry and on exhaustion, so the run log states which class caused the delay instead of the previous rate-limit-only wording.

## Project Structure

### Updated

```text
.github/workflows/deploy-open-next.yml   # retry class extension in the deploy step
.specify/feature.json                    # active feature pointer
memory-bank/activeContext.md             # current task
memory-bank/progress.md                  # completed milestone
memory-bank/techContext.md               # verified retry contract
```

### Added

```text
__tests__/deploy-workflow-retry.test.js   # contract test for the step
specs/249-transient-deploy-retry/         # spec, plan, tasks
```

### Unchanged (verified by diff review)

```text
.github/workflows/*.yml (other workflows)   # triggers, checkers, visual QA
package.json, pnpm-lock.yaml                # no dependency change
wrangler.jsonc, next.config.mjs             # no deployment or app config change
app/**, components/**, public/**            # no application change
scripts/**, .github/scripts/**              # no checker change
```

## Implementation Phases

1. **Measure** — establish what a 3 s failure can reach, and read the step's exact content and wrangler's error shapes.
2. **Extend** — add `rate_limit_pattern` and `transient_pattern`, classify per attempt, keep the four waits and the fast-fail branch.
3. **Pin** — add the Vitest contract test for the waits, both pattern sets, the fast-fail branch and the anti-masking invariants.
4. **Verify** — focused test, full suite, TypeScript, checker suites, Spec Kit gate, `./freebuff-verify.sh` and the size cap.
5. **Record and submit** — Spec Kit artifacts, feature pointer, Memory Bank, diff review and one non-draft PR.

## Verification Plan

| Check | Command | Expected |
| --- | --- | --- |
| Contract test | `pnpm exec vitest run __tests__/deploy-workflow-retry.test.js` | all pass |
| Mutation sensitivity | drop `-i`, then delete the `elif` branch, and confirm the suite fails | both mutations fail the suite |
| YAML validity | `node -e` parse via a workflow-shape check | step parses, no tabs |
| Type check | `pnpm exec tsc --noEmit` | exit 0 |
| Full unit suite | `pnpm run test` | all files pass |
| Spec Kit gate | `bash scripts/test-verify-speckit-task.sh` and `bash scripts/verify-speckit-task.sh` | pass |
| Repository gate | `./freebuff-verify.sh` | exit 0, build strictly below 495 MiB |
| OpenNext artifact | `pnpm exec opennextjs-cloudflare build` | worker and assets produced |

## Risks and Mitigations

- **Retrying a permanent 5xx-looking message.** Only bounded waits are lost; the step still fails at the end. The contract test pins the permanent samples that must not retry.
- **Losing an existing rate-limit pattern.** The patterns are asserted verbatim by the test.
- **Masking a failed deploy.** The test forbids `continue-on-error`, `|| true` and any second `exit 0`.
- **Workflow syntax error blocking deploys.** The workflow is parsed locally before commit, and the PR runs `Validate OpenNext Repair` plus the deployment workflow's own checks on `main` only.
- **Owner gate.** The protected-file declaration and environment authorization remain mandatory; this plan does not bypass them.

## Complexity Tracking

No constitution violations. One step is edited, one test is added, and no new abstraction or dependency is introduced.
