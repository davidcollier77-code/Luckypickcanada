# Implementation Plan: Expected test-mode Stripe session lookup logging

**Branch**: `fix/stripe-test-session-log-noise-338` | **Date**: 2026-12-24 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/338-stripe-test-session-log-noise/spec.md`

## Summary

Classify only the exact Stripe missing-session error returned by the Checkout Session retrieval for the same supplied `cs_test_` ID, using the SDK's unprefixed raw message when present. Emit a fixed informational message without the identifier or raw error. Preserve error-level logging for missing live sessions, non-retrieval errors and all other failures, and preserve the existing HTTP 400 fail-closed response.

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
- The initial ChatGPT preflight reported Node.js 22.16.0 and pnpm unavailable. Review remediation and local verification ran in the Freebuff environment with Node.js 26.15.1 and pnpm 10.30.3.
- No new dependency, asset, paid service, alert-policy change or Cloudflare configuration change is introduced.

## Investigation Findings

1. Current production alerts #2244 and #2245 both identify `GET /api/verify-session`, Headless Chrome, a `cs_test_synthetic_...` identifier and HTTP 400.
2. Cloudflare occurrence details mark the error as handled and show the stack originating in Stripe Checkout Session retrieval, with the route's error log generating the Workers Issue.
3. The current route's catch block logs every retrieval failure with `console.error('Session verification failed:', error)`, even though it returns the expected HTTP 400 `Invalid session`.
4. Existing `__tests__/lucky-reveal-persistence.test.js` exercises the real route with a mocked Stripe SDK and is the appropriate regression suite.
5. Issues #2244 and #2245 title the missing session as `[req_<id>] No such checkout.session: cs_test_synthetic_*`. Stripe Node 23.3.0 constructs `error.message` with that prefix and keeps `raw.message` unprefixed.
6. The outer catch also covers non-retrieval work such as `recordLuckyRevealCreated`, `initializeDatabase` and reveal persistence, so the expected-error predicate must apply only to the retrieval call.

## Design Decisions

1. Add a small local predicate in `app/api/verify-session/route.ts` that returns true only when the supplied ID begins with `cs_test_`, the caught value is an `Error`, and the Stripe SDK's unprefixed `raw.message` (or `error.message` when no raw message exists) exactly equals `No such checkout.session: <same supplied ID>`. Apply the predicate only inside a nested catch around `stripe.checkout.sessions.retrieve`.
2. In that nested retrieval catch, emit one fixed `console.info` message for the expected case and return the existing HTTP 400 response. Do not log the identifier or raw Stripe error. Rethrow non-matching retrieval errors and let the outer catch retain the existing `console.error` call for everything else.
3. Keep the existing HTTP 400 response body and status unchanged.
4. Extend the existing persistence route tests with a custom session ID request helper and regressions for the request-ID-bearing test-mode case, error-level missing live session, error-level network failures and a matching message thrown outside the retrieval call.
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

## Review Remediation

- PR #2247 review found that Stripe SDK errors carry a request-ID prefix on `error.message` in production, so the initial exact comparison missed the reported `[req_<id>] No such checkout.session: ...` cases.
- The matcher now reads `raw.message` when available, applies only to errors from `stripe.checkout.sessions.retrieve`, and the regression suite covers a request-ID-bearing `StripeInvalidRequestError` plus a matching non-retrieval error.

## Complexity Tracking

No architecture or dependency changes.
