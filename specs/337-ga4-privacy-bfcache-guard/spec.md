# Feature Specification: GA4 sensitive URL guard production fix and bfcache privacy hardening

**Feature Branch**: `freebuff/ec15ffabde0f4688647a51bc`

**Created**: 2026-12-24

**Status**: Implemented (review remediation applied)

**Input**: Owner request to verify production GA4 collection and navigation page views with the real Google tag and measurement ID, revisit the PR #2236 bfcache privacy finding on current `main`, fix real defects, preserve the single GA4 loader/config and all sensitive URL protections, and resolve valid reviewer findings before merge.

## Investigation summary

- Current `main` is `563889393044595aa5fc5b614be4116a31b19020`, which includes merged Spec 334 (PR #2236) and Spec 336 (PR #2238). Spec 334 remains read-only; this is a new follow-up feature.
- Live production `https://luckypickcanada.ca/` loads `https://www.googletagmanager.com/gtag/js?id=G-KJ761JL5FD`, initializes one `gtag('config', 'G-KJ761JL5FD')`, sends one initial `page_view`, and sends one `page_view` for each client-side navigation and SPA Back/Forward step. Real `/g/collect` requests include batched CRLF bodies, a query string event and batched body events; responses are `204`. The expected optional advertising pings remain blocked by CSP.
- **Confirmed production defect**: the live inline `#sensitive-url-guard` throws `ReferenceError: __name is not defined` on every page. Next.js's production minifier injects `__name(c2, "c2")` inside `applySensitiveUrlGuard.toString()`, but the serialized script has no `__name` helper. The guard therefore never cleans sensitive query parameters and never installs its same-origin click interception. On a synthetic `/reveal/cs_test_synthetic_click?recipientEmail=...&session_id=...&payment_id=...` visit, clicking the footer About link performs a client-side navigation and sends raw `cs_`, `session_id`, `payment_id` and recipient email in GA4 `page_referrer`.
- **Bfcache finding revisited (corrected during review remediation)**: real `pageshow.persisted: true` restores were reproduced with Chromium configured to keep bfcache enabled. gtag.js's own bfcache `historyChange-v2` auto-event remains inactive for this property, but gtag wraps `history.replaceState` and stores the URL that existed when it initialized. The first implementation kept `/reveal/cs_...` in the address bar and masked it only in a `pageshow` handler. On restore, Next.js called the gtag-wrapped `history.replaceState`; gtag emitted `gtm.historyChange-v2` with source `replaceState`, old URL `/reveal/cs_...` and new URL `/reveal`, and Enhanced Measurement sent a delayed `page_view` whose `dr` leaked the raw reveal id. The earlier "zero new collect requests on restore" observation was a probe-timing artifact: GA4 batches those events for about 5-6 seconds.
- **Final bfcache fix**: the guard now masks Stripe reveal paths to `/reveal` at startup, before hydration and analytics load, while storing the decoded reveal id in private `history.state.lpcRevealRecoveryId`. Next.js hydration still receives the `[revealId]` route param from the server payload, so paid reveal verification is unchanged. Reloading the masked `/reveal` entry with a valid recovery id performs `location.replace('/reveal/<id>')` so server verification runs again; ordinary `/reveal` visits do not redirect. gtag now initializes with `/reveal`, so the restore `replaceState` has identical clean old and new URLs and produces no sensitive page view or collect request.
- **Review remediation**: valid reviewer findings fixed: masked-reveal reload recovery through private history state; percent-encoded Stripe prefixes (`/reveal/%63s_...`) decoded and classified consistently; inline GA sanitizer uses an exact-match array so inherited keys `constructor`/`__proto__` are not treated as sensitive; documentation/PR overclaim about bfcache requests corrected; second-round HeyDeer finding fixed by adding the percent-encoded reveal marker `%63s_test_synthetic_guard` to the browser GA4 payload assertions so an encoded reveal path that survives single URL decoding cannot evade detection. Amazon Q's `browser.close()` launch-failure note was verified invalid (launch occurs before the `try`, so `finally` is not entered when launch throws) and needed no code change.
- The GA inline initializer also uses static sanitizer text instead of fragile function serialization. The fix does not add manual `page_view` tracking, a second loader, a provider, a dependency, an advertising CSP origin, a consent platform or a bfcache disable.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - The sensitive URL guard works in the minified production build (Priority: P1)

A visitor opens a URL containing a Stripe identifier, checkout parameters or a recipient email. Before hydration and GA4 load, the inline guard removes sensitive query parameters, masks Stripe reveal paths to `/reveal`, stores the reveal id in private history state for paid-reveal verification and reload recovery, and forces full document navigation for internal link clicks while the address remains sensitive. No minified-script error occurs.

**Why this priority**: The broken production guard creates a confirmed live privacy leak and leaves checkout cleanup non-functional.

**Independent Test**: Build and serve the production build with the real measurement ID, open a synthetic `/reveal/cs_...` URL with synthetic query values, inspect the address bar and browser errors, verify the masked URL and recovery state, click an internal footer link, and verify no sensitive data appears in any GA4 `page_location` or `page_referrer`.

**Acceptance Scenarios**:

1. **Given** the production build, **When** any route loads, **Then** `#sensitive-url-guard` executes without `ReferenceError: __name is not defined` or another error.
2. **Given** `/reveal/cs_test_synthetic?recipientEmail=synthetic%40example.invalid&session_id=cs_test_synthetic&payment_id=pi_test_synthetic`, **When** the document loads, **Then** the address bar becomes `/reveal` with no sensitive query parameters, `history.state.lpcRevealRecoveryId` holds `cs_test_synthetic`, `/api/verify-session` still receives the original reveal id, and the initial GA4 `page_view` uses clean `page_location` `/reveal`.
3. **Given** the same sensitive reveal URL, **When** the visitor navigates to a footer link, **Then** the destination URL and all GA4 `page_location`/`page_referrer` values are clean and contain no `cs_`, `pi_`, `session_id`, `payment_id` or recipient email. When a sensitive location remains, same-origin link clicks are forced to full document navigation.
4. **Given** a homepage payment return `/?payment=success&session_id=...`, **When** the page loads, **Then** the existing history-state handoff and URL cleanup still occur.
5. **Given** a masked reveal entry, **When** the visitor reloads it, **Then** the guard reopens `/reveal/<id>`, repeats server verification and masks the address back to `/reveal`; an ordinary `/reveal` visit opens the daily card experience.
6. **Given** a percent-encoded Stripe prefix `/reveal/%63s_...`, **When** it loads, **Then** the guard decodes the segment, masks it and stores the decoded id for recovery and verification.

---

### User Story 2 - Sensitive URLs stay protected across bfcache restoration (Priority: P1)

If a visitor navigates away from a Stripe reveal page or the homepage and uses browser Back/Forward, bfcache restoration cannot send sensitive page locations or referrers to GA4, including delayed batched events. Ordinary pages keep their bfcache behavior.

**Why this priority**: The owner explicitly requires bfcache restoration to remain privacy-safe and ordinary bfcache behavior to be preserved.

**Independent Test**: Launch Chromium with bfcache enabled, visit a synthetic sensitive reveal URL, navigate home, use Back and Forward, wait past the GA4 batch window, confirm `pageshow.persisted === true`, confirm the restored address bar has no Stripe identifier and no sensitive GA values are sent, and confirm ordinary page bfcache restore still reports `persisted === true`.

**Acceptance Scenarios**:

1. **Given** a sensitive reveal visit, **When** the guard starts before hydration and analytics load, **Then** the address is already masked to `/reveal`, the reveal id is stored in private history state, and gtag.js never stores the raw reveal path as its previous URL.
2. **Given** a restored `/reveal/cs_...` bfcache page or a pre-existing sensitive address, **When** `pageshow` with `persisted === true` fires, **Then** the guard replaces any sensitive address with its sanitized form using the native history method captured before gtag wraps history.
3. **Given** the sensitive reveal route, **When** the document is parsed, **Then** it carries `<meta name="referrer" content="no-referrer">` so the homepage or another destination does not receive the raw reveal URL as `document.referrer`.
4. **Given** a bfcache restore of the masked reveal entry, **When** Next.js calls `history.replaceState` after `pageshow`, **Then** the gtag `gtm.historyChange-v2` event has equal clean old and new `/reveal` URLs and sends no sensitive `dr` value or extra sensitive request after the GA4 batch delay.
5. **Given** ordinary pages such as `/about` and `/crystal-ball`, **When** the visitor uses full-document navigation and browser Back/Forward, **Then** bfcache restore still occurs and no `unload`/`beforeunload` handler or site-wide bfcache disable is introduced.
6. **Given** any recorded GA4 `/g/collect` request in these flows, **Then** no request parameter value contains synthetic `cs_`/`pi_` identifiers, `session_id`, `payment_id` or recipient email.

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
- Sensitive reveal paths are masked at startup before hydration and analytics load; the server has already rendered the `[revealId]` route and hydration receives its route param from the server payload. The reveal id remains recoverable through `history.state.lpcRevealRecoveryId`; only validated `cs_`/`pi_` ids trigger reload recovery, and ordinary `/reveal` visits have no recovery state.
- Percent-encoded Stripe prefixes must decode before classification in the guard, sanitizer, click handler and recovery state. Malformed percent sequences are preserved and not treated as Stripe ids.
- `history.replaceState` is wrapped by gtag.js and Next.js; the guard's startup masking and bfcache cleanup use the native method captured before they wrap it, so cleanup does not create an extra gtag history event. On restore, Next.js may still call the wrapped method; startup masking keeps its old and new URLs equal and clean.
- `<meta name="referrer">` must take effect despite the site-wide `strict-origin-when-cross-origin` header; if the browser does not honor it, the guard still cleans URLs before navigation.
- A `pageshow` event with `persisted: false` on normal load must not rewrite ordinary URLs.
- GA4 history `page_view` events ignore `gtag('set')` config overrides; full-document navigation on remaining sensitive clicks and pre-hydration path masking are required.
- GA4 batches history/bfcache events for about 5-6 seconds; verification must wait past the batch window and parse both URL query events and CRLF-separated POST bodies.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: `buildSensitiveUrlGuardScript()` and `buildGoogleAnalyticsConfig()` MUST emit static browser script text and MUST NOT serialize minified application functions with `.toString()`.
- **FR-002**: The inline guard MUST remove `session_id`, `payment_id` and `recipientemail` query parameters (using exact name matching so inherited keys such as `constructor`/`__proto__` are not affected), hand a homepage `payment=success` session to `history.state.lpcCheckoutSessionId`, mask Stripe reveal paths `/reveal/(cs_|pi_)...` (including percent-encoded prefixes) to `/reveal` at startup while storing the decoded reveal id in `history.state.lpcRevealRecoveryId`, and force full document navigation for same-origin link clicks from any remaining sensitive location.
- **FR-003**: The inline guard MUST capture the native `history.replaceState` before analytics and Next.js wrap history, use it for startup masking and for `pageshow` with `persisted === true` cleanup, and recover a masked `/reveal` entry on reload only when `history.state.lpcRevealRecoveryId` matches a validated `cs_`/`pi_` id by navigating to `/reveal/<id>` for server verification; ordinary `/reveal` visits MUST NOT redirect.
- **FR-004**: The `/reveal/[revealId]` route MUST emit `<meta name="referrer" content="no-referrer">` (or an equivalent proven browser mechanism) so destinations and bfcache restores cannot receive a raw Stripe reveal URL as `document.referrer`.
- **FR-005**: The root layout MUST keep the single GA4 loader and single `gtag('config', ...)` call; no manual `page_view` tracking, second loader, provider, dependency, consent platform, advertising CSP origin or GA property change may be added.
- **FR-006**: `__tests__/google-analytics.test.js` MUST cover the static script contract, production-safe guard source, URL cleanup, inherited-key handling, history-state handoff, reveal startup masking and reload recovery, encoded prefixes, click interception, persisted/non-persisted `pageshow` cleanup, initial sanitized `page_location`/`page_referrer`, reveal referrer metadata and the unchanged GA4/CSP/Privacy Policy contracts.
- **FR-007**: A genuine Playwright browser regression in `tests/visual/security-headers.spec.ts` MUST exercise the guard and privacy behavior against the running app, including initial masked reveal verification, encoded-prefix verification, delayed `/g/collect` payload checks, and a bfcache-enabled Chromium launch that verifies `pageshow.persisted === true`, masked restored reveal URL with recovery state, clean destination referrers, reload recovery with server verification, no sensitive values in delayed bfcache payloads and preserved ordinary bfcache restore.
- **FR-008**: Existing checkout, Stripe payment processing, paid reveals, gift delivery, recipient verification, visuals, navigation and performance behavior MUST remain unchanged; no `unload`/`beforeunload` handler or site-wide bfcache disable may be added.
- **FR-009**: The task MUST use a new Spec Kit record under `specs/337-ga4-privacy-bfcache-guard/`, update `.specify/feature.json`, health-check the four Memory Bank files, keep the production build strictly below 495 MiB, and open one regular non-draft PR per `PR_SUBMISSION.md`.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: A production build with `NEXT_PUBLIC_GA_MEASUREMENT_ID=G-KJ761JL5FD` serves no `__name` reference in the inline `#sensitive-url-guard` script and logs no `ReferenceError: __name is not defined` in the browser.
- **SC-002**: On a synthetic `/reveal/cs_...` visit, the address bar becomes `/reveal` with the reveal id in private history state, the original session id is still verified, navigation produces clean GA4 URLs, reload recovery re-verifies through `/reveal/<id>` and masks back to `/reveal`, and every GA4 `/g/collect` request has no `cs_`, `pi_`, `session_id`, `payment_id` or synthetic recipient email in `dl` or `dr`.
- **SC-003**: Real browser verification with the real Google tag records exactly one `page_view` for the initial load, each client-side navigation, each SPA Back/Forward, each reveal/ordinary load and recovery reload, with the correct measurement ID, title and destination URL; Google-side Realtime receipt remains an owner-side check if no authorized GA4 read-only connection exists.
- **SC-004**: With bfcache enabled, Back to the synthetic reveal page reports `pageshow.persisted === true`, restores to the clean `/reveal` address with its recovery id, produces no sensitive GA values after waiting past the GA4 batch window (zero new collect requests in the verified run, clean equal old/new historyChange URLs), and ordinary `/about` ⇄ `/crystal-ball` bfcache restore still reports `persisted === true`.
- **SC-005**: Focused Vitest tests, the genuine Playwright regression, `pnpm exec tsc --noEmit`, Prettier checks on changed/new supported files, `./freebuff-verify.sh --pre-submit`, and a fresh production build strictly below 495 MiB pass and are recorded in the PR.

## Assumptions

- No authorized read-only GA4 account connection is available, so Google-side Realtime/DebugView confirmation cannot be performed and will be reported as an owner-side check.
- The gtag.js bfcache auto-event is currently inactive for this property; the privacy hardening still protects the documented code path if Google enables it remotely, and protects the active Next.js restore `replaceState` history event.
- The production `main` deployment already contains Spec 334; this task changes application privacy code and tests only and does not touch protected workflow, CSP or payment files.
- Next.js App Router hydration receives the `[revealId]` route param from the server-rendered payload even when the address bar is masked to `/reveal` before hydration; this was verified in a production browser build with mocked and synthetic verification.

## Review remediation and final evidence

- Reviewer findings verified: masked-reveal reload recovery, percent-encoded Stripe prefixes, inline sanitizer exact name matching, and overclaimed bfcache verification were valid and are fixed. Amazon Q's launch-failure `browser.close()` concern was invalid because launch precedes the `try` block; no change was made.
- Fresh production build with `NEXT_PUBLIC_GA_MEASUREMENT_ID=G-KJ761JL5FD`: `.next` + `public` excluding `.next/cache` measure `104,031,154` bytes (about 99.2 MiB), below the 495 MiB limit.
- Focused Vitest: `__tests__/google-analytics.test.js` (20 tests) and `__tests__/security-headers.test.js` (8 tests) pass. TypeScript passes. Playwright `tests/visual/security-headers.spec.ts` passes 5/5 on desktop against the production build; the reveal-route focus/navigation tests in `tests/visual/lucky-reveal-selection.spec.ts` pass 2/2.
- Real Chromium probe with real gtag.js and `G-KJ761JL5FD`: gtag.js 200; 13 `/g/collect` requests, all 204 to `region1.analytics.google.com`; measurement id only `G-KJ761JL5FD`; one `page_view` per recorded phase; zero sensitive markers in any request; empty browser `pageErrors`; expected console blocks were CSP-blocked GA advertising/telemetry pings and the synthetic non-functional verify-session 500. Bfcache restore reported `persisted: true`, clean `/reveal` with recovery id, zero new collect requests after 7 seconds, and a clean `replaceState` historyChange with equal `/reveal` old/new URLs. Reload recovery requested verify-session for the original id and sent clean `/reveal` `dl`/`dr`.
- Limitation: Google-side GA4 Realtime/DebugView receipt is not verified from this environment; the owner should confirm receipt in GA4.
