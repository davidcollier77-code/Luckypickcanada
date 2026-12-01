# Feature Specification: Bounded Retry for Transient Cloudflare API Failures During Deployment

**Feature Branch**: `freebuff/eab3b8fc5b5117e74e66fec1`

**Created**: 2026-12-01

**Status**: Draft

**Input**: User description: "extend the retry in `.github/workflows/deploy-open-next.yml` so a Cloudflare API 5xx or connection failure is retried with the same bounded backoff instead of failing the deploy in three seconds like run 1423 did; keep every other behaviour, the rate-limit patterns and the deployment safeguards unchanged; follow AGENTS.md and open a regular non-draft PR."

## Context

Run 1423 (`7f1c990`) failed the `Publish to Cloudflare via Wrangler` step after **3 seconds**. The same step in the next successful run took **13 seconds**; locally, `wrangler deploy --dry-run` needs **2,639 ms** and a deploy with an invalid token fails at its first call, `GET /accounts`, in **1,304 ms**. The step therefore died at its first Cloudflare API contact, before bundling, upload or route changes.

The step's existing retry recognizes only rate-limit evidence (`429 Too Many Requests`, `More than 1200 requests per 300 seconds`, `code: 10500`, `code: 10013`). A 5xx response or a dropped connection matches none of those, so a transient Cloudflare-side failure becomes a red X immediately — exactly what run 1423 shows. In the same 18-minute window, two independent Cloudflare operations also failed (a Workers Build "unable to verify Worker" at 23:25:07 and remote R2 binding writes timing out 23:28–23:43), which is the signature of a Cloudflare-side disturbance rather than a repository defect.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — A transient Cloudflare failure does not become a red deploy (Priority: P1)

As the repository owner, I need a deployment that fails because Cloudflare returned a 5xx or the connection dropped to be retried on the existing bounded schedule, so that a transient upstream error does not force a manual re-run that would redeploy an older commit.

**Why this priority**: Production is only ever as current as the last successful deploy. A false failure leaves a misleading red run and tempts a re-run that rolls the Worker back to the failed commit.

**Independent Test**: Feed each recognized 5xx and connection sample to the step's transient pattern and confirm a retry is selected; feed each permanent error sample and confirm the step exits with the original status.

**Acceptance Scenarios**:

1. **Given** `wrangler deploy` exits non-zero with `Bad Gateway`, `HTTP 502`, `HTTP status 503` or `status code: 504`, **When** the step evaluates the output, **Then** it retries after the next bounded wait.
2. **Given** the output shows `fetch failed`, `socket hang up`, `other side closed`, `ECONNRESET`, `ECONNREFUSED`, `ETIMEDOUT`, `EPIPE`, `EAI_AGAIN`, `ENOTFOUND` or an `UND_ERR_*` connection error, **When** the step evaluates the output, **Then** it retries after the next bounded wait.
3. **Given** an invalid or unauthorized token (`code: 6111`, `code: 6003`, `code: 10000`), **When** the step evaluates the output, **Then** it exits immediately with the deploy's own status and does not sleep.

### User Story 2 — Nothing else about the deployment changes (Priority: P1)

As the repository owner, I need the retry to remain bounded, the rate-limit evidence to remain exactly as it is, and every other safeguard to be untouched, so that this repair cannot weaken the deployment gate.

**Why this priority**: The block is marked as a protected safeguard. Broadening it must not turn into a blanket retry, an extra attempt, or a way to hide a failed deployment.

**Independent Test**: Read the step and confirm four waits, unchanged rate-limit patterns, a single success exit, and no masking construct.

**Acceptance Scenarios**:

1. **Given** the step, **When** it is inspected, **Then** the waits are exactly `60 120 180 300`, the loop runs once, and no attempt is added.
2. **Given** the step, **When** it is inspected, **Then** all four rate-limit patterns are present unchanged and are still evaluated first.
3. **Given** the step, **When** it is inspected, **Then** the OpenNext cache-population bypass (`OPEN_NEXT_DEPLOY: 'true'`), the three token variables, the config path and `set -o pipefail` are unchanged.
4. **Given** the workflow, **When** it is inspected, **Then** the `cloudflare-deploy` concurrency group with `cancel-in-progress: false`, the push-to-`main` trigger, permissions, the CSS/build-identity verification and the post-deploy served-page verification are unchanged.
5. **Given** an exhausted retry budget, **When** the loop ends, **Then** the step exits 1 and names the last recognized failure class.

### Edge Cases

- **Both classes match.** The rate-limit branch is evaluated first, so the reported class stays the more specific one and behaviour cannot change for an existing rate limit.
- **Unknown failure.** No pattern matches; the step exits with wrangler's own status, preserving the diagnostic and failing as fast as before.
- **Repeated different classes.** Each attempt is classified independently; the final message names the class of the last attempt.
- **A 4xx embedded with a 5xx string.** A message containing a 5xx marker is treated as transient; this can only cost bounded retries, never a false success.
- **Success after a retry.** The first zero status exits 0 without further sleeps.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The `Publish to Cloudflare via Wrangler` step MUST retry when the deploy output proves a Cloudflare API 5xx response or a connection failure.
- **FR-002**: The retry MUST use exactly the existing four bounded waits (`60 120 180 300`) and MUST NOT add an attempt or an unbounded loop.
- **FR-003**: The four existing rate-limit patterns MUST remain unchanged and MUST still select a retry.
- **FR-004**: Any failure that matches neither class MUST exit with the deploy's original status, without sleeping.
- **FR-005**: An exhausted retry budget MUST exit 1 and name the last recognized failure class.
- **FR-006**: The `OPEN_NEXT_DEPLOY` cache-population bypass, the three Cloudflare token variables, the wrangler config path, `set -o pipefail` and the step's name and position MUST remain unchanged.
- **FR-007**: The workflow's triggers, permissions, concurrency safeguard, artifact verification steps and post-deploy verification MUST remain unchanged.
- **FR-008**: A committed Vitest contract test MUST pin the bounded waits, the preserved rate-limit patterns, the transient patterns, the fail-fast branch and the absence of any masking construct.
- **FR-009**: The change MUST add no dependency, secret, permission, paid service or deployment setting.

### Key Entities

- **Retry class**: the evidence that decides a retry — `rate limit` (existing) or `transient 5xx or connection failure` (added).
- **Bounded wait**: one of the four existing backoff delays; the loop runs once per wait and then fails.
- **Contract test**: the Vitest assertions that pin the step's behaviour and its preserved safeguards.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Each listed 5xx and connection sample selects a retry, and each listed permanent-error sample exits immediately; every case is asserted by the committed test.
- **SC-002**: The waits remain exactly `60 120 180 300`, with one loop and no additional attempt.
- **SC-003**: All four rate-limit patterns appear unchanged, in their original order, and are evaluated before the transient class.
- **SC-004**: The step has exactly one `exit 0`, an `exit "$status"` fast-fail branch and an `exit 1` exhaustion branch, and contains no `continue-on-error` or `|| true`.
- **SC-005**: `.github/workflows/deploy-open-next.yml` remains the only workflow changed; no other workflow, application file, dependency, lockfile or deployment setting changes.
- **SC-006**: The full unit suite, TypeScript check, checker suites, Spec Kit gate and production build pass locally, and the measured build stays strictly below 495 MiB.

## Assumptions

- The 5xx and connection strings are matched against wrangler's own output text; the patterns deliberately describe transport-level evidence rather than Cloudflare error codes, so they do not depend on which code a 5xx carries.
- Retrying a transient failure is safe: `wrangler deploy` is idempotent for the same build, and the post-deploy served-page verification still runs only after a successful deploy.
- The four existing waits remain the owner-approved backoff; this task does not tune them.
- The literal cause of run 1423's error is still unread (the job log requires repository admin), so the change is defensive against the class of failure its timing proves, not a targeted fix for one confirmed string.
