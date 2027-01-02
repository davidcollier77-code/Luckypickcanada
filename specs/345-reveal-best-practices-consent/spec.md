# Feature Specification: Reveal mobile Best Practices advertising-request suppression

**Feature Branch**: `freebuff/33e87e0dbcd4dded56fba4be`

**Created**: 2027-01-02

**Status**: Implemented

**Input**: Owner request to resolve the January 2, 2027 mobile PageSpeed Insights Best Practices score of 92 on `https://luckypickcanada.ca/reveal`, aiming for 100 without weakening the strict Content Security Policy or interrupting essential Google Analytics 4 collection.

## Investigation summary

- The report URL field is clipped, but its Baseline Features source entries repeatedly identify `/reveal`; the live canonical and final URL are exactly `https://luckypickcanada.ca/reveal` (no query string, no trailing slash; `/reveal/` redirects 308 to `/reveal`). The public PageSpeed Insights API returned HTTP 429 daily-quota exceeded, so the report JSON itself could not be re-fetched.
- The original report score was reproduced against live production with Lighthouse 13.9.1 mobile emulation (Moto G Power 412x823 DPR 1.75): Best Practices score `0.92` (92). With `redirects-http` not applicable and therefore weight 0, the scored weights total 26 and the score is `24/26 = 0.923` -> `0.92`. The two failed audits are:
  - `errors-in-console` (General, weight 1, score 0): "Browser errors were logged to the console". Two CSP console errors were present: `https://stats.g.doubleclick.net/g/collect` blocked by `connect-src` and `https://www.google.fr/ads/ga-audiences` blocked by `img-src`.
  - `inspector-issues` (General, weight 1, score 0): "Issues were logged in the `Issues` panel in Chrome Devtools", issue type "Content security policy", listing those same two URLs.
- `csp-xss` ("Ensure CSP is effective against XSS attacks") and `trusted-types-xss` ("Mitigate DOM-based XSS with Trusted Types") are Trust & Safety recommendations with weight 0 (Unscored). The Baseline Features / Browser Compatibility audit is also weight 0. They do not affect the Best Practices score.
- Specs 334 and 337 document that these Google advertising audience endpoints are optional, deliberately blocked by the strict CSP, and do not affect core GA4 page views or engagement collection. The existing browser security test explicitly ignored those two blocked advertising requests.
- **Evaluation of `allow_google_signals: false`**: against the real `gtag.js` for `G-KJ761JL5FD` in fresh Chromium contexts, `gtag('config', ..., { allow_google_signals: false })`, `gtag('set', ...)`, both `allow_google_signals` and `allow_ad_personalization_signals` disabled, quoted and unquoted forms all still sent both `stats.g.doubleclick.net/g/collect` (204) and `www.google.fr/ads/ga-audiences` alongside the core `/g/collect` page view. Google's June 15, 2026 data-control update explains this: the Google Signals setting/API now only controls associating GA data with signed-in users for behavioral reporting, while Consent Mode (Ads) settings exclusively control collection of Google Ads cookies and IDs.
- **Verified source suppression**: a Consent Mode default with `ad_storage`, `ad_user_data` and `ad_personalization` denied and `analytics_storage` granted, issued before `gtag('js')` and `gtag('config')`, eliminated both advertising requests while keeping the initial `page_view`, `scroll` engagement, and history `page_view` requests (all 204 to an allowed GA4 collection endpoint: `region1.analytics.google.com` in the standalone probe and `region1.google-analytics.com` in the production build) and first-party `_ga`/`_ga_KJ761JL5FD` cookies.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Mobile Lighthouse Best Practices reaches 100 without a weaker CSP (Priority: P1)

A mobile PageSpeed/Lighthouse run on `/reveal` completes with no browser console errors and no Chrome DevTools Issues entries, because the optional Google advertising beacons are no longer requested at their source. Both previously failed audits pass and the Best Practices score reaches 100 while the CSP header remains byte-for-byte unchanged.

**Why this priority**: This is the owner's requested outcome; the strict CSP must not be relaxed and errors must not be suppressed.

**Independent Test**: Build the app with `NEXT_PUBLIC_GA_MEASUREMENT_ID=G-KJ761JL5FD`, serve the production build, and run Lighthouse 13.9.1 mobile emulation (412x823 DPR 1.75) against `/reveal`; confirm score 100, `errors-in-console` and `inspector-issues` pass, no `stats.g.doubleclick.net/g/collect` or `www.google.*/ads/ga-audiences` requests occur, and the `/reveal` CSP header equals the existing policy.

**Acceptance Scenarios**:

1. **Given** the production build served on localhost, **When** Lighthouse mobile runs against `/reveal`, **Then** Best Practices is 1.00 (100), `errors-in-console` is 1 and `inspector-issues` is 1.
2. **Given** any tested public route including `/reveal`, **When** the browser loads it, **Then** no request to `stats.g.doubleclick.net/g/collect` or `www.google.*/ads/ga-audiences` is attempted and no CSP violation is logged.
3. **Given** the completed diff, **Then** `next.config.mjs` and the served `Content-Security-Policy` header are unchanged, with no wildcard origins and no error suppression.

---

### User Story 2 - Core GA4 collection and privacy protections stay intact (Priority: P1)

The existing single GA4 loader/config and Enhanced Measurement history tracking still deliver one initial page view, one page view per client-side navigation, one page view per browser Back/Forward, and existing engagement events. The sensitive-URL guard continues to keep reveal IDs, payment identifiers and recipient emails out of every analytics payload.

**Why this priority**: The advertising suppression must not break essential analytics or privacy.

**Independent Test**: Run a production-build Chromium probe with real `gtag.js` and `G-KJ761JL5FD`, record every `/g/collect` request (query string and CRLF bodies), drive initial `/reveal`, client-side navigation, browser Back and Forward, and engagement (scroll), and inspect payloads for the sensitive synthetic markers.

**Acceptance Scenarios**:

1. **Given** a fresh `/reveal` load, **When** the page settles, **Then** exactly one `page_view` is sent to an allowed GA4 collection endpoint (`region1.analytics.google.com/g/collect` or `region1.google-analytics.com/g/collect`, both permitted by the existing CSP) with `en=page_view`, `tid=G-KJ761JL5FD`, and no advertising beacon is attempted.
2. **Given** the loaded page, **When** the visitor navigates client-side to another route, **Then** exactly one `page_view` is sent for the destination; **When** the visitor uses browser Back and Forward, **Then** exactly one `page_view` is sent for each step.
3. **Given** the loaded page, **When** the visitor scrolls, **Then** the existing Enhanced Measurement `scroll` engagement event is sent.
4. **Given** synthetic sensitive reveal values on `/reveal/cs_test_synthetic_guard?recipientEmail=...&session_id=...&payment_id=...`, **When** the visitor loads the page and leaves for `/about`, **Then** no sensitive marker appears in any analytics request or parsed event, and both the initial and destination `page_view` remain present.
5. **Given** the inline GA script, **Then** there is still one loader, one `gtag('config', 'G-KJ761JL5FD')` call, no manual `page_view` event, no `send_page_view: false`, no additional analytics provider/script/dependency and no change to the existing sensitive-URL guard.

---

### User Story 3 - Existing behaviour, visuals and tests are preserved (Priority: P1)

The change is limited to the inline GA configuration object and its regression tests. Visuals, animations, audio, navigation, checkout/reveal functionality, CSP, workflows, dependencies and unrelated routes are unchanged. Automated tests guard the consent defaults and fail if the advertising-block exception returns or if consent ordering/defaults regress.

**Why this priority**: The task is a narrow Lighthouse Best Practices correction, not a general analytics or security overhaul.

**Independent Test**: Review the diff and run focused Vitest, TypeScript, Prettier, the security-headers Playwright spec and `./freebuff-verify.sh --pre-submit`; measure the production build below 495 MiB.

**Acceptance Scenarios**:

1. **Given** the inline script, **Then** `gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' })` precedes `gtag('js', new Date())` and the single `gtag('config', ...)` call.
2. **Given** `tests/visual/security-headers.spec.ts`, **Then** it no longer ignores `stats.g.doubleclick.net/g/collect` or `/ads/ga-audiences` console blocks, includes `/reveal` in the CSP-violation route loop, and still passes against the production build.
3. **Given** the complete diff, **Then** `next.config.mjs`, `.github/workflows/deploy-open-next.yml`, `app/layout.js`, the URL guard, `package.json`, `pnpm-lock.yaml`, visuals, audio, animations, baselines and unrelated pages are unchanged.

## Edge Cases

- `allow_google_signals: false` alone does not suppress the beacons under the current gtag.js and the June 2026 data-control model; the fix must not claim it does or add dead configuration in place of a verified control.
- Consent Mode defaults must be queued before `gtag('js', new Date())` and `gtag('config', ...)`.
- The site has no consent banner; `analytics_storage: 'granted'` preserves existing first-party analytics collection and cookies, while denying ad storage/user data/personalization matches the strict CSP and the existing Privacy Policy with no advertising disclosure.
- `redirects-http` is not applicable to the HTTPS URL, so two weight-1 failures give `24/26 = 0.92`; resolving both gives `26/26 = 1.00`.
- If a future gtag version attempts another advertising endpoint or the property configuration changes, the strict CSP remains in place; this task does not widen it.
- The local production Lighthouse run cannot represent the live deployed site until the owner merges and deploys; Google-side GA4 Realtime/DebugView receipt remains an owner check because no GA4 account access exists here.

## Requirements _(mandatory)_

- **FR-001**: `app/lib/google-analytics.js` MUST emit a `gtag('consent', 'default', ...)` command before `gtag('js', new Date())` and `gtag('config', ...)` with `ad_storage: 'denied'`, `ad_user_data: 'denied'`, `ad_personalization: 'denied'` and `analytics_storage: 'granted'`.
- **FR-002**: The change MUST preserve one GA4 loader, one config call, Enhanced Measurement history tracking, the existing privacy sanitizer, the static pre-hydration URL guard and all sensitive-URL protections; no manual `page_view`, duplicate tag, provider, script or dependency may be added.
- **FR-003**: `next.config.mjs` and the strict CSP MUST remain unchanged; no wildcard, advertising origin, error suppression or policy weakening is permitted.
- **FR-004**: `__tests__/google-analytics.test.js` MUST guard the consent defaults, values, ordering before `js`/`config`, and absence of `page_view`/`send_page_view`; it MUST also keep the existing configured/missing/malformed, layout, workflow, privacy and CSP contracts.
- **FR-005**: `tests/visual/security-headers.spec.ts` MUST remove the intentional GA advertising block exception, include `/reveal` in the CSP violation loop, and retain or extend browser checks that verify core page views and clean privacy payloads without advertising requests. When analytics is configured, browser checks MUST wait for a GA4 `page_view` and settle before asserting advertising absence or CSP results; the dedicated advertising-beacon test MUST explicitly skip with a reason when analytics is intentionally absent, while CSP and guard checks continue to run.
- **FR-006**: Verification MUST confirm initial page views, client-side navigation page views exactly once, browser Back/Forward page views, existing engagement events and absence of sensitive reveal IDs, payment identifiers and recipient emails in analytics payloads.
- **FR-007**: Mobile Lighthouse Best Practices for `/reveal` MUST be re-measured using equivalent conditions and reported honestly, with the before score reproduced and the final score and audit outcomes recorded.
- **FR-008**: The production build MUST remain strictly below 495 MiB; Prettier on changed supported files, TypeScript, focused Vitest, focused Playwright and `./freebuff-verify.sh --pre-submit` MUST pass or report limitations.

## Success Criteria _(mandatory)_

- **SC-001**: A local production mobile Lighthouse run against `/reveal` reports Best Practices 1.00 (100) with `errors-in-console` and `inspector-issues` both passing and zero advertising beacon attempts.
- **SC-002**: The served `/reveal` CSP header equals the pre-change policy and still blocks advertising hosts; no CSP source is added or removed.
- **SC-003**: Initial `/reveal`, client-side navigation and browser Back/Forward each record exactly one clean `page_view`; scroll engagement is recorded; zero sensitive synthetic markers appear in analytics requests or events.
- **SC-004**: No visual, audio, animation, navigation, payment/reveal, dependency, workflow or unrelated-page change; automated guards and pre-submit checks pass.

## Assumptions and Constraints

- The PageSpeed Insights API quota prevented direct report JSON retrieval; baseline reproduction used the live production URL `https://luckypickcanada.ca/reveal` with Lighthouse 13.9.1 mobile settings (Moto G Power 412x823 DPR 1.75), and final comparison uses the same Lighthouse version and emulation against a fresh local production build with `NEXT_PUBLIC_GA_MEASUREMENT_ID=G-KJ761JL5FD`.
- Google's documented Consent Mode defaults are a Google Analytics configuration change using the existing tag; this is not a consent banner or a new consent platform, adds no dependency and does not change visuals.
- The owner must review, approve any protected-file status if applicable, merge and deploy before the live PageSpeed report can reflect the change; Google-side GA4 receipt remains unverified here.
