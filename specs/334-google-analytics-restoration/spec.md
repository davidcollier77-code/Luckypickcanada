# Feature Specification: Google Analytics 4 restoration

**Feature Branch**: `freebuff/c4363a2aa8232ede42b019fd`

**Created**: 2026-12-23

**Status**: Implemented

**Input**: Owner request to restore and correctly configure the existing Google Analytics 4 property (`G-KJ761JL5FD`) across LuckyPickCanada.ca, including client-side navigation, with accurate page views, no duplicate tracking, accurate privacy disclosures, regression coverage and preserved existing functionality.

## Investigation summary

- `app/layout.js` has contained the conditional GA4 loader and `gtag('config', ...)` since the repository's re-rooted history (`050ec64`). `NEXT_PUBLIC_GA_MEASUREMENT_ID` was never passed into the production build by `.github/workflows/deploy-open-next.yml`, and the GitHub repository variable did not exist (only `NEXT_PUBLIC_TURNSTILE_SITE_KEY` existed).
- Live `https://luckypickcanada.ca/` and `/lucky-meter` returned no GA loader and no measurement ID before this task.
- The Content Security Policy allowed `https://www.googletagmanager.com` for the script but did not allow the GA4 collection host `https://region1.analytics.google.com`, which gtag.js actually uses for this property; the browser blocked the collection request.
- No manual route-change tracker exists. The existing GA4 property's Enhanced Measurement history tracking is active (verified by intercepting real GA4 `/g/collect` requests: a synthetic `history.pushState` produced a `page_view`), and real Next.js navigations, including browser back/forward, produced exactly one `page_view` each with the correct page title and URL. Adding a manual `page_view` listener while this property setting is enabled would double count because `send_page_view: false` does not disable history-based page views.
- **Close-button follow-up**: at 1280x720 the paid reveal's close button was covered by the homepage hero header. The popup rendered inside `.lucky-site-shell`, whose `isolation: isolate` traps the fixed `z-50` overlay below the hero's sibling `z-10` layer, while Escape still worked because it only used the keyboard listener. The popup now portals to `document.body` after mount so it sits in the root stacking context above the header, and a Playwright regression test clicks the close button at 1280x720.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - The existing GA4 property is connected in production (Priority: P1)

A visitor loads any page of LuckyPickCanada.ca and the existing GA4 property `G-KJ761JL5FD` receives data. A future deployment cannot silently ship without the measurement configuration.

**Why this priority**: The integration was present in source but disconnected in production by the missing repository variable, missing workflow environment binding and blocked collection host.

**Independent Test**: Inspect the GitHub Actions repository variable, run the production build with it, search the compiled output for the loader and config, and inspect the served HTML from the production build.

**Acceptance Scenarios**:

1. **Given** the GitHub repository, **When** Actions repository variables are listed, **Then** `NEXT_PUBLIC_GA_MEASUREMENT_ID` exists with value `G-KJ761JL5FD`.
2. **Given** the deploy workflow, **When** it builds for Cloudflare, **Then** the OpenNext build receives `NEXT_PUBLIC_GA_MEASUREMENT_ID` from `vars.NEXT_PUBLIC_GA_MEASUREMENT_ID` and the compiled output contains `googletagmanager.com/gtag/js?id=G-KJ761JL5FD` and `gtag('config', 'G-KJ761JL5FD')`.
3. **Given** a missing or malformed measurement ID, **When** the deploy workflow runs, **Then** it fails before deploying and explains that the repository variable is missing or invalid.

---

### User Story 2 - Page views are accurate and recorded once (Priority: P1)

GA4 records one `page_view` for the initial page load, one for each Next.js client-side navigation and one for each browser back/forward navigation, with the current page title and URL. Existing engagement events continue to fire once.

**Why this priority**: The owner requires accurate visitor and engagement data across the entire site, including client-side navigation, with no duplicate page views.

**Independent Test**: Build and serve the production build, drive the browser through initial load, client-side navigation and back/forward, intercept GA4 `/g/collect` requests (including batched bodies), and inspect event counts, titles and locations.

**Acceptance Scenarios**:

1. **Given** a fresh visit to `/`, **When** the page finishes loading, **Then** exactly one `page_view` is sent for the homepage with its title and URL.
2. **Given** the homepage, **When** the visitor navigates client-side to `/lucky-meter` or another route, **Then** exactly one `page_view` is sent for the destination with the destination title and URL.
3. **Given** visited pages, **When** the visitor uses browser Back or Forward, **Then** exactly one `page_view` is sent for the page shown.
4. **Given** the existing property settings, **When** the configuration is reviewed, **Then** the gtag `config` command runs once, no manual `page_view` listener is added, and automatic history tracking supplies the single page-view source.
5. **Given** the serving policy, **When** visits occur, **Then** GA4 collection requests are permitted without a CSP violation; optional advertising pings outside the allowed analytics hosts remain blocked by the strict policy.

---

### User Story 3 - Privacy and security disclosures stay accurate (Priority: P2)

The Privacy Policy accurately describes Google Analytics data collection and cookies. The CSP permits the required GA4 hosts without weakening other protections, and site visuals, functionality, performance, accessibility and SEO are preserved.

**Why this priority**: Enabling analytics must be transparent to visitors and must not weaken the site's security posture.

**Independent Test**: Inspect the CSP header and the Privacy Policy page in the production build; run the security-header tests and confirm no unrelated directives, styles, layout or content changed.

**Acceptance Scenarios**:

1. **Given** the CSP, **When** it is inspected, **Then** `connect-src` and `img-src` include the GA4 collection hosts `https://analytics.google.com` and `https://region1.analytics.google.com`, while script-src, frame-src, object-src, base-uri, form-action, frame-ancestors and all other existing origins remain intact and no wildcard is introduced.
2. **Given** `/privacy`, **When** it is inspected, **Then** it describes Google Analytics 4, the categories of information collected (page views, interactions, browser/device information, approximate location from IP address, first-party cookie identifiers such as `_ga` and `_ga_KJ761JL5FD`), Google's processing role and how visitors can control cookies.
3. **Given** the change set, **When** it is reviewed, **Then** no consent system, dependency, analytics provider, tracking script, layout or visual change is introduced.
4. **Given** a paid homepage return with `payment=success&session_id=...`, **When** the page loads, **Then** the address bar is cleaned before hydration and analytics load, the session id is kept only in `history.state` for verification, and no analytics request contains the session id or Stripe identifier.
5. **Given** a gift reveal URL with `recipientEmail` or a Stripe reveal path such as `/reveal/cs_...` or `/reveal/pi_...`, **When** the visitor loads, scrolls, or leaves the page, **Then** GA4 receives only sanitized page locations and referrers (for example `/reveal` and `/`), and the gift banner still reads the recipient email from the verified server response.
6. **Given** an internal link clicked while the address bar still contains a sensitive reveal path, **When** the link is activated, **Then** a full document navigation occurs so client-side history tracking cannot send the sensitive URL as a referrer.

### Edge Cases

- Enhanced Measurement history `page_view` events ignore `config`/`gtag('set')` page overrides and send the raw URL and previous URL, so sensitive URLs must be cleaned before history tracking can see them, and sensitive link clicks must use full document navigation.
- A same-URL `history.replaceState` after closing the paid reveal clears the stored session id without producing a GA4 history `page_view`.
- When `NEXT_PUBLIC_GA_MEASUREMENT_ID` is absent or malformed, the layout renders no GA script and the deploy workflow fails its preflight check.
- GA4 batches multiple events in one `/g/collect` POST body separated by CRLF; verification must parse every event in the body and wait for the batch to flush.
- The property's Enhanced Measurement history tracking is already enabled. Setting `send_page_view: false` alone would not disable history-based page views, so manual route tracking must not be added.
- Existing homepage and map `history.replaceState` calls for URL cleanup and shareable story URLs are unchanged.
- Existing CSP tests forbid wildcard sources; the fix uses exact GA4 host origins.
- With the real measurement ID, gtag also attempts optional advertising pings to `stats.g.doubleclick.net` (`connect-src`) and a locale-specific `www.google.*/ads/ga-audiences` image (`img-src`). These are outside the analytics hosts, remain blocked by the strict CSP and do not affect GA4 page-view or engagement collection. Do not widen the CSP to advertising hosts.
- The paid reveal popup must be portaled out of the homepage shell's stacking context; the close button must receive a real pointer click at 1280x720 rather than relying on the Escape-key path.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: `NEXT_PUBLIC_GA_MEASUREMENT_ID` MUST exist as a GitHub Actions repository variable with value `G-KJ761JL5FD`.
- **FR-002**: `.github/workflows/deploy-open-next.yml` MUST pass `NEXT_PUBLIC_GA_MEASUREMENT_ID` from `vars.NEXT_PUBLIC_GA_MEASUREMENT_ID` into the OpenNext production build environment, MUST fail before building when it is missing or invalid, and MUST verify the compiled `.open-next` output contains the GA4 loader and config.
- **FR-003**: `app/layout.js` MUST render the GA4 loader and single `gtag('config', ...)` initializer only when a valid `G-...` measurement ID is present, using a testable helper that rejects missing or malformed values.
- **FR-004**: Page views MUST be recorded exactly once per genuine navigation through the existing GA4 property's automatic tracking; no duplicate Google tag, analytics provider or manual page-view route tracker may be added.
- **FR-005**: The Content Security Policy in `next.config.mjs` MUST allow the required GA4 collection hosts in `connect-src` and `img-src` without removing existing origins, introducing wildcards or changing other directives.
- **FR-006**: The Privacy Policy in `app/privacy/page.js` MUST accurately describe Google Analytics data collection and cookies with only the necessary wording changes.
- **FR-007**: Automated regression tests MUST cover the configured, missing and malformed measurement-ID scenarios, the deploy workflow's environment binding, guard and compiled-output verification, the CSP origins and the Privacy Policy disclosure.
- **FR-008**: Existing Node.js 26, pnpm 10.30.3, concurrency, retry, safeguards, verification steps, visuals, functionality, performance, accessibility and SEO MUST be preserved; no new dependency or consent system may be introduced.
- **FR-009**: The production build output MUST remain strictly below 495 MiB.
- **FR-010**: GA4 page locations and referrers MUST NOT contain checkout session ids, Stripe payment/reveal identifiers, payment ids or recipient email addresses. A pre-hydration URL guard MUST sanitize sensitive URLs and move the homepage checkout session id into history state; the GA initializer MUST set sanitized `page_location`/`page_referrer` values before the single `config` call; internal navigation from a sensitive URL MUST use full document navigation; gift-delivery redirects and the reveal page MUST NOT pass recipient email addresses in URLs.
- **FR-011**: The paid reveal popup MUST portal to `document.body` so its overlay is not trapped below the homepage hero header; the close button MUST be clickable with a real pointer at 1280x720 and MUST close the dialog. A Playwright regression test MUST cover that click path.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: The GitHub repository variable `NEXT_PUBLIC_GA_MEASUREMENT_ID` is present with value `G-KJ761JL5FD`.
- **SC-002**: A production build with the variable contains the GA4 loader and config in the served homepage and Lucky Meter HTML and in the `.open-next` artifact, and the deploy workflow rejects a missing or invalid ID.
- **SC-003**: Browser verification against the production build records exactly one `page_view` for initial load, each client-side navigation and each back/forward navigation, with the correct page title and URL. GA4 collection is permitted by the CSP; optional advertising pings from the tag remain blocked by the strict policy.
- **SC-004**: Regression tests fail if the measurement-ID forwarding, deploy guard, compiled-output check, valid-ID gating, CSP origins or Privacy Policy disclosure is removed.
- **SC-005**: The measured combined `.next` + `public` production build size remains strictly below 495 MiB.
- **SC-006**: The Privacy Policy accurately describes Google Analytics 4 data collection and cookies.
- **SC-007**: At 1280x720, clicking the paid reveal close button closes the popup without keyboard input, and the visual regression test fails if the button is covered or not clickable.

## Assumptions

- The owner's task explicitly authorizes the protected-file changes required to connect GA4: `.github/workflows/deploy-open-next.yml` and `next.config.mjs`. The repository owner's `/approve-protected-files <digest>` command remains mandatory before merge.
- GA4 property administration is not available to the agent; the existing Enhanced Measurement history tracking observed in this task remains enabled and is the single source of client-side page views.
- Production deployment happens only after the owner reviews and merges the PR; live post-deployment verification is the remaining owner/CI step.
