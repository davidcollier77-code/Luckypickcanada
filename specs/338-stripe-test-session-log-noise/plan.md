# Implementation Plan: Expected test-mode Stripe session lookup logging

**Branch**: `fix/stripe-test-session-log-noise-338` | **Date**: 2026-12-24 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/338-stripe-test-session-log-noise/spec.md`

## Summary

Classify only the exact Stripe missing-session error for the same supplied `cs_test_` ID as expected invalid test-mode input. Emit a fixed informational message without the identifier or raw error. Preserve error-level logging for missing live sessions and all other failures, and preserve the existing HTTP 400 fail-closed response.

## Technical Context

**Language/Version**: TypeScript/JavaScript, Node.js 26.x.

**Primary Dependencies**: Existing Stripe Node SDK 23.3.x; no dependency changes.

**Storage**: N/A.

**Testing**: Vitest, existing `__tests__/lucky-reveal-persistence.test.js`.

**Target Platform**: Next.js App Router API route deployed to Cloudflare Workers through the existing OpenNext adapter.

**Project Type**: Web application / server API.

**Performance Goals**: No additional network requests, allocations beyond a small string comparison, or runtime dependencies.

**Constraints**: Preserve payment verification and all failure responses. Do not suppress missing live sessions, unrelated Stripe errors or database errors. Do not change other payment/session routes, Stripe keys, checkout, gift delivery or alert policies. Production build must remain strictly below 495 MiB.

**Scale/Scope**: `app/api/verify-session/route.ts`, `__tests__/lucky-reveal-persistence.test.js`, Spec 338 artifacts, `.specify/feature.json`, and relevant Memory Bank handoff/milestone records.

## Constitution Check

- Current `AGENTS.md` is authoritative; the verification route is payment-sensitive and the owner's explicit instruction authorizes this narrowly scoped logging correction.
- No secrets, protected configuration, database schema, Stripe credentials, payment state or delivery behavior are changed.
- Required sequence is specify → plan → tasks → implement.
- The Library startup preflight was run. The available runtime is Node.js 22.16.0, while the repository requires Node.js 26.x; Node-dependent tests, formatting and builds cannot be run in this environment and must remain explicitly unverified.
- No new dependency, asset, paid service, alert-policy change or Cloudflare configuration change is introduced.

## Investigation Findings

1. Current production alerts #2244 and #2245 both identify `GET /api/verify-session`, Headless Chrome, a `cs_test_synthetic_...` identifier and HTTP 400.
2. Cloudflare occurrence details mark the error as handled and show the stack originating in Stripe Checkout Session retrieval, with the route's error log generating the Workers Issue.
3. The current route's catch block logs every retrieval failure with `console.error('Session verification failed:', error)`, even though it returns the expected HTTP 400 `Invalid session`.
4. Existing `__tests__/lucky-reveal-persistence.test.js` exercises the real route with a mocked Stripe SDK and is the appropriate regression suite.

## Design Decisions

1. Add a small local predicate in `app/api/verify-session/route.ts` that returns true only when the supplied ID begins with `cs_test_`, the caught value is an `Error`, and its message exactly equals `No such checkout.session: <same supplied ID>`.
2. In the catch block, emit one fixed `console.info` message for that case. Do not log the identifier or raw Stripe error. All other errors retain the existing `console.error` call.
3. Keep the existing HTTP 400 response body and status unchanged.
4. Extend the existing persistence route tests with a custom session ID request helper and regressions for the informational test-mode case, error-level missing live session and error-level network failure.
5. No Cloudflare issue fingerprint or notification policy change is included. Other session lookup routes are unchanged because the confirmed occurrences point to `/api/verify-session`.

## Project Structure

### Documentation

```text
specs/338-stripe-test-session-log-noise/
├── spec.md
├── plan.md
├── tasks.md
└── checklists/requirements.md
```

### Source and tests

```text
app/api/verify-session/route.ts
__tests__/lucky-reveal-persistence.test.js
.specify/feature.json
memory-bank/activeContext.md
memory-bank/progress.md
```

**Structure Decision**: Keep the implementation in the existing verification route and its existing focused test file. No shared Stripe abstraction or unrelated route edits are warranted for the confirmed endpoint-specific issue.

## Complexity Tracking

No architecture or dependency changes.
