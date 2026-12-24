# Feature Specification: GA4 sensitive URL guard production fix and bfcache privacy hardening

**Feature Branch**: `freebuff/ec15ffabde0f4688647a51bc`

**Created**: 2026-12-24

**Status**: Implemented

**Input**: Owner request to verify production GA4 collection and navigation page views with the real Google tag and measurement ID, revisit the PR #2236 bfcache privacy finding on current `main`, fix real defects, and preserve the single GA4 loader/config and all sensitive URL protections.

## Investigation summary

- Current `main` is `563889393044595aa5fc5b614be4116a31b19020`, which includes merged Spec 334 (PR #2236) and Spec 336 (PR #2238). Spec 334 remains read-only; this is a new follow-up feature.
- Live production `https://luckypickcanada.ca/` loads `https://www.googletagmanager.com/gtag/js?id=G-KJ761JL5FD`, initializes one `gtag('config', 'G-KJ761JL5FD')`, sends one initial `page_view`, and sends one `page_view` for each client-side navigation and SPA Back/Forward step. Real `/g/collect` requests include batched CRLF bodies, a query string event and batched body events; responses are `204`. The expected optional advertising pings remain blocked by CSP.
- **Confirmed production defect**: the live inline `#sensitive-url-guard` throws `ReferenceError: __name is not defined` on every page. Next.js's production minifier injects `__name(c2, "c2")` inside `applySensitiveUrlGuard.toString()`, but the serialized script has no `__name` helper. The guard therefore never cleans sensitive query parameters and never installs its same-origin click interception. On a synthetic `/reveal/cs_test_synthetic_click?recipientEmail=...&session_id=...&payment_id=...` visit, clicking the footer About link performs a client-side navigation and sends raw `cs_`, `session_id`, `payment_id` and recipient email in GA4 `page_referrer`.
- **Revisited P2 bfcache finding**: real bfcache restores (`pageshow.persisted: true`) of `/reveal/cs_...` and `/` on production were reproduced. Under the current gtag.js build and property settings, gtag's bfcache auto-event listener is not active: restore pushes no `gtm.historyChangeSource: "bfcache"` event and sends zero GA4 requests. Thus the P2 raw bfcache request was not observed in live network traffic. However, the gtag.js code path that reads `location.href` and `document.referrer` for a bfcache `page_view` exists and is remotely gated, so the underlying privacy risk remains.
- The GA inline initializer's `sanitizeAnalyticsUrl.toString()` happens to contain no minifier-injected `__name`, but it uses the same fragile serialization pattern. The fix replaces both inline script serializations with static script text and adds bfcache-safe URL cleanup plus a no-referrer meta policy on the sensitive reveal route. It does not add manual `page_view` tracking, a second loader, a provider, a dependency, a CSP origin or a bfcache disable.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - The sensitive URL guard works in the minified production build (Priority: P1)

A visitor opens a URL containing a Stripe identifier, checkout parameters or a recipient email. Before hydration and GA4 load, the inline guard removes sensitive query parameters, preserves the reveal path needed for verification, and forces full document navigation for internal link clicks while the address remains sensitive. No minified-script error occurs.

**Why this priority**: The broken production guard creates a confirmed live privacy leak and leaves checkout cleanup non-functional.

**Independent Test**: Build and serve the production build with the real measurement ID, open a synthetic `/reveal/cs_...` URL with synthetic query values, inspect the address bar and browser errors, click an internal footer link and verify a full document navigation occurs with no sensitive data in any GA4 `page_location` or `page_referrer`.

**Acceptance Scenarios**:

1. **Given** the production build, **When** any route loads, **Then** `#sensitive-url-guard` executes without `ReferenceError: __name is not defined` or another error.
2. **Given** `/reveal/cs_test_synthetic?recipientEmail=synthetic%40example.invalid&session_id=cs_test_synthetic&payment_id=pi_test_synthetic`, **When** the document loads, **Then** the address bar loses all three query parameters while retaining `/reveal/cs_test_synthetic`, and the initial GA4 `page_view` uses sanitized `page_location` `https://luckypickcanada.ca/reveal`.
3. **Given** the same sensitive reveal URL, **When** the visitor activates a same-origin footer link, **Then** a full document navigation occurs rather than a client-side history change, and no GA4 event contains `cs_`, `pi_`, `session_id`, `payment_id` or the recipient email in `page_location` or `page_referrer`.
4. **Given** a homepage payment return `/?payment=success&session_id=...`, **When** the page loads, **Then** the existing history-state handoff and URL cleanup still occur.

---

### User Story 2 - Sensitive URLs stay protected across bfcache restoration (Priority: P1)

If a visitor navigates away from a Stripe reveal page or the homepage and uses browser Back/Forward, bfcache restoration cannot send sensitive page locations or referrers to GA4. Ordinary pages keep their bfcache behavior.

**Why this priority**: The owner explicitly requires bfcache restoration to remain privacy-safe and ordinary bfcache behavior to be preserved.

**Independent Test**: Launch Chromium with bfcache enabled, visit a synthetic sensitive reveal URL, navigate home, use Back and Forward, confirm `pageshow.persisted === true`, confirm the restored address bar has no Stripe identifier and no sensitive GA4 values are sent, and confirm ordinary page bfcache restore still reports `persisted === true`.

**Acceptance Scenarios**:

1. **Given** a restored `/reveal/cs_...` bfcache page, **When** `pageshow` with `persisted === true` fires, **Then** the guard replaces the address with the sanitized `/reveal` URL using the native history method before analytics can read it.
2. **Given** the sensitive reveal route, **When** the document is parsed, **Then** it carries `<meta name="referrer" content="no-referrer">` so the homepage or another destination does not receive the raw reveal URL as `document.referrer`; bfcache restoration of the destination therefore has no sensitive referrer.
3. **Given** ordinary pages such as `/about` and `/crystal-ball`, **When** the visitor uses full-document navigation and browser Back/Forward, **Then** bfcache restore still occurs and no `unload`/`beforeunload` handler or site-wide bfcache disable is introduced.
4. **Given** any recorded GA4 `/g/collect` request in these flows, **Then** no request parameter value contains synthetic `cs_`/`pi_` identifiers, `session_id`, `payment_id` or recipient email.

---

### User Story 3 - Existing GA4 and paid-reveal behavior is preserved (Priority: P1)

The site keeps one GA4 loader and one config call, Enhanced Measurement history tracking remains the only page-view source, and checkout, Stripe, paid reveals, gift verification, visuals and navigation are unchanged.

**Why this priority**: The fix must be a minimal privacy correction, not an analytics or monetization change.

**Independent Test**: Inspect the diff and run focused unit, TypeScript, browser and build checks; confirm no new provider, dependency, CSP origin, manual `page_view`, GA property change, or payment/reveal logic change.

**Acceptance Scenarios**:

1. **Given** the root layout, **When** it is inspected, **Then** it still renders one GA4 loader and one inline `gtag('config', ...)` for a valid measurement ID and no manual `page_view` event.
2. **Given** the production build, **When** browser verification runs, **Then** the initial load, client-side navigation and SPA Back/Forward each record exactly one `page_view` with the correct measurement ID, title and URL.
3. **Given** the complete diff, **Then** no CSP origin, GA property setting, dependency, consent platform, checkout logic, Stripe verification, gift delivery, visual identity or navigation contract is changed.

### Edge Cases

- Next.js production minification injects `__name(...)` into serialized function source; inline browser scripts must not depend on `.toString()` output of minified functions.
- On initial sensitive reveal loads the path `/reveal/cs_...` must remain for server verification, while analytics `page_location` is masked to `/reveal`; on bfcache restoration the guard masks the restored address before analytics reads it.
- `history.replaceState` is wrapped by gtag.js; the bfcache guard must use the native method captured before gtag loads so the cleanup does not create an extra `historyChange-v2` era page view.
- `<meta name="referrer">` must take effect despite the site-wide `strict-origin-when-cross-origin` header; if the browser does not honor it, the guard must clean the source URL before full navigation instead.
- A `pageshow` event with `persisted: false` on normal load must not rewrite ordinary URLs.
- GA4 history `page_view` events ignore `gtag('set')` config overrides; full-document navigation on sensitive clicks and bfcache URL cleanup are required.
- Batched `/g/collect` POST bodies are CRLF-separated and must be parsed into individual events.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: `buildSensitiveUrlGuardScript()` and `buildGoogleAnalyticsConfig()` MUST emit static browser script text and MUST NOT serialize minified application functions with `.toString()`.
- **FR-002**: The inline guard MUST continue to remove `session_id`, `payment_id` and `recipientemail` query parameters, hand a homepage `payment=success` session to `history.state.lpcCheckoutSessionId`, keep the `/reveal/cs_...` path needed for verification, and force full document navigation for same-origin link clicks from sensitive locations.
- **FR-003**: The inline guard MUST capture the native `history.replaceState` before analytics wraps history and MUST, on `pageshow` with `persisted === true` only, replace a sensitive current URL with its analytics-sanitized form (for example `/reveal`) without producing an extra history event.
- **FR-004**: The `/reveal/[revealId]` route MUST emit `<meta name="referrer" content="no-referrer">` (or an equivalent proven browser mechanism) so destinations and bfcache restores cannot receive a raw Stripe reveal URL as `document.referrer`.
- **FR-005**: The root layout MUST keep the single GA4 loader and single `gtag('config', ...)` call; no manual `page_view` tracking, second loader, provider, dependency, consent platform, advertising CSP origin or GA property change may be added.
- **FR-006**: `__tests__/google-analytics.test.js` MUST cover the static script contract, production-safe guard source, URL cleanup, history-state handoff, click interception, pageshow bfcache cleanup, initial sanitized `page_location`/`page_referrer`, reveal referrer metadata and the unchanged GA4/CSP/Privacy Policy contracts.
- **FR-007**: A genuine Playwright browser regression in `tests/visual/security-headers.spec.ts` MUST exercise the guard and privacy behavior against the running app, including a bfcache-enabled Chromium launch that verifies `pageshow.persisted === true`, sanitized restored reveal URL, clean destination referrer and preserved ordinary bfcache restore.
- **FR-008**: Existing checkout, Stripe payment processing, paid reveals, gift delivery, recipient verification, visuals, navigation and performance behavior MUST remain unchanged; no `unload`/`beforeunload` handler or site-wide bfcache disable may be added.
- **FR-009**: The task MUST use a new Spec Kit record under `specs/337-ga4-privacy-bfcache-guard/`, update `.specify/feature.json`, health-check the four Memory Bank files, keep the production build strictly below 495 MiB, and open one regular non-draft PR per `PR_SUBMISSION.md`.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: A production build with `NEXT_PUBLIC_GA_MEASUREMENT_ID=G-KJ761JL5FD` serves no `__name` reference in the inline `#sensitive-url-guard` script and logs no `ReferenceError: __name is not defined` in the browser.
- **SC-002**: On a synthetic `/reveal/cs_...` visit, the address bar has no sensitive query values, a footer click causes a full document navigation, and every GA4 `/g/collect` request has no `cs_`, `pi_`, `session_id`, `payment_id` or synthetic recipient email in `dl` or `dr`.
- **SC-003**: Real browser verification with the real Google tag records exactly one `page_view` for the initial load, each client-side navigation, and each SPA Back/Forward, with the correct measurement ID, title and destination URL; Google-side Realtime receipt remains an owner-side check if no authorized GA4 read-only connection exists.
- **SC-004**: With bfcache enabled, Back to the synthetic reveal page reports `pageshow.persisted === true`, restores to the sanitized `/reveal` address and sends no sensitive values; ordinary `/about` ⇄ `/crystal-ball` bfcache restore still reports `persisted === true`.
- **SC-005**: Focused Vitest tests, the genuine Playwright regression, `pnpm exec tsc --noEmit`, Prettier checks on changed/new supported files, `./freebuff-verify.sh --pre-submit`, and a fresh production build strictly below 495 MiB pass and are recorded in the PR.

## Assumptions

- No authorized read-only GA4 account connection is available, so Google-side Realtime/DebugView confirmation cannot be performed and will be reported as an owner-side check.
- The gtag.js bfcache auto-event is currently inactive for this property; the privacy hardening still protects the documented code path if Google enables it remotely.
- The production `main` deployment already contains Spec 334; this task changes application privacy code and tests only and does not touch protected workflow, CSP or payment files.
