# Feature Specification: Expected test-mode Stripe session lookup logging

**Feature Branch**: `fix/stripe-test-session-log-noise-338`

**Created**: 2026-12-24

**Status**: Draft

**Input**: Owner instruction to correct the noisy error-level logging produced when synthetic test-mode Checkout Session IDs are rejected by the production session-verification endpoint.

## Investigation summary

Cloudflare Workers Observability occurrences for GitHub issues #2244 and #2245 show requests to `GET /api/verify-session` using `cs_test_synthetic_after` and `cs_test_synthetic_click`. Both came from Headless Chrome, returned HTTP 400, and were marked handled. The current route's broad catch logs every Stripe lookup rejection with `console.error`, which turns an expected invalid test-mode identifier into an error-level Workers issue.

This is an observability correction, not a payment-flow defect. The endpoint must continue to reject the session. Stripe Node 23.3.0 prepends a returned request ID to `error.message` (`[req_...] No such checkout.session: ...`) while keeping the unprefixed text in `error.raw.message`; the reported issue titles include that prefix. The change is limited to the exact `No such checkout.session: <same cs_test id>` error from `stripe.checkout.sessions.retrieve` for a `cs_test_` request in this route. It does not normalize Cloudflare fingerprints, suppress other Stripe errors, or change other payment/session lookup paths.

## User Scenarios & Testing

### User Story 1 - Expected synthetic test-mode sessions do not create error-level noise (Priority: P1)

A synthetic or otherwise unknown test-mode Checkout Session ID reaches the production verification endpoint. The endpoint rejects it as invalid without recording the expected missing test session as an error-level log.

**Why this priority**: Repeated synthetic test-mode probes create noisy Workers Issues even though the route handles them safely and returns a client error.

**Independent Test**: Mock Stripe retrieval to reject a `cs_test_...` ID with the exact missing-checkout-session error. Verify the route returns the same HTTP 400 response, emits one low-severity informational message without the raw identifier, and does not call `console.error`.

**Acceptance Scenarios**:

1. **Given** a `cs_test_...` identifier, **When** Stripe reports exactly `No such checkout.session: <same id>` (with or without a Stripe request-ID prefix), **Then** the route logs a fixed informational message without the identifier and returns HTTP 400 with `Invalid session`.
2. **Given** a synthetic test-mode identifier, **When** the route rejects it, **Then** no paid reveal, gift delivery, persistence, tally or success response is produced.

### User Story 2 - Genuine and unexpected Stripe failures remain visible (Priority: P1)

A visitor presents a missing live-mode Checkout Session or Stripe retrieval fails for another reason. The failure remains visible at error level and the endpoint continues to fail closed.

**Why this priority**: Logging hygiene must not hide real checkout failures or infrastructure incidents.

**Independent Test**: Mock a missing `cs_live_...` session and a network error. Verify both continue to call `console.error` and return the existing invalid-session response.

**Acceptance Scenarios**:

1. **Given** a `cs_live_...` identifier and a missing-session error, **When** Stripe rejects the lookup, **Then** the error is logged at error level and HTTP 400 is returned.
2. **Given** a Stripe network/API failure, **When** retrieval rejects, **Then** the error is logged at error level and HTTP 400 is returned.
3. **Given** any rejected lookup, **Then** no failure path is converted into a paid session or successful reveal.

## Edge Cases

- A test-mode identifier with a different Stripe error message remains an error-level event.
- A Stripe request-ID prefix does not prevent the exact match; the unprefixed SDK message must still match the supplied ID.
- An error with the matching missing-session text from another operation in the route remains error-level.
- A live-mode identifier with the exact missing-session message remains an error-level event.
- A missing `session_id` is still rejected before Stripe retrieval.
- Rate limiting, database failures, unpaid sessions, invalid checkout types and all existing fail-closed behavior remain unchanged.
- The informational log must not include the raw session identifier or Stripe error object.

## Requirements

### Functional Requirements

- **FR-001**: The route MUST classify only an exact missing Checkout Session retrieval error whose unprefixed Stripe SDK message matches the supplied `cs_test_` session ID as expected test-mode input.
- **FR-002**: That one expected case MUST use informational logging with a fixed message that contains no session ID, Stripe error object or secret.
- **FR-003**: Missing live-mode sessions and all other errors MUST continue to use the existing error-level log.
- **FR-004**: Every rejected session lookup MUST retain the existing HTTP 400 response and `Invalid session` body.
- **FR-005**: The change MUST NOT alter payment verification, paid status checks, reveal persistence, gift delivery, tally recording, Stripe configuration, rate limiting or other session lookup routes.
- **FR-006**: Regression tests MUST cover the expected request-ID-bearing test-mode case, missing live-mode case, unexpected Stripe failure and a matching message from outside the retrieval call.

## Success Criteria

- **SC-001**: The exact synthetic test-mode missing-session case produces one fixed informational log and zero error-level logs.
- **SC-002**: Missing live-mode sessions and unexpected Stripe failures still produce error-level logs.
- **SC-003**: All rejection cases return HTTP 400 with `Invalid session`; no success or paid reveal is returned.
- **SC-004**: Focused tests, TypeScript, formatting and applicable repository QA pass in the authorized Node.js 26.x / pnpm 10.30.3 environment; production build remains below 495 MiB if the applicable PR gate runs it.

## Assumptions

- The exact Stripe missing-session message stored in the SDK's raw error is stable for this narrowly scoped classifier; an optional request-ID prefix on `error.message` is not part of the match.
- A `cs_test_` prefix alone is not sufficient for informational classification; the exact matching missing-session message is also required.
- Cloudflare Workers Issues are generated from error-level structured logs; informational logging is not intended to create an error issue.
