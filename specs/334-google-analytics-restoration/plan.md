# Implementation Plan: Google Analytics 4 restoration

**Branch**: `freebuff/c4363a2aa8232ede42b019fd` | **Date**: 2026-12-23 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/334-google-analytics-restoration/spec.md`

## Summary

Restore the existing GA4 integration without adding a new analytics system. Set the GitHub Actions repository variable `NEXT_PUBLIC_GA_MEASUREMENT_ID=G-KJ761JL5FD`, forward it into the OpenNext production build, fail closed when it is missing or invalid, and verify the compiled output. Add a small validated helper so `app/layout.js` renders one gtag loader and one config call only for a valid ID. Keep GA4 Enhanced Measurement's automatic history-based page views as the single page-view source instead of adding a manual route tracker. Allow the GA4 collection hosts that gtag.js actually uses in the CSP and update the Privacy Policy to describe Google Analytics data collection and cookies accurately. Add a pre-hydration sensitive-URL guard and keep checkout identifiers and recipient emails out of GA4 page locations and referrers.

## Technical Context

- **Language/Version**: JavaScript/TypeScript, React 19 and Next.js 16 App Router; Node.js 26.x and pnpm 10.30.3.
- **Primary Dependencies**: None added or changed; existing `next/script` is used.
- **Testing**: Vitest helper/contract tests, existing security-header unit and Playwright checks, paid-reveal close-button Playwright regression at 1280x720, production build and browser request interception.
- **Constraints**: No duplicate Google tag, manual page-view tracker, analytics provider, dependency, consent system, visual or layout change. Preserve existing deploy safeguards and the 495 MiB production build cap.
- **Scale/Scope**: `app/layout.js`, `app/lib/google-analytics.js`, `next.config.mjs`, `.github/workflows/deploy-open-next.yml`, `app/privacy/page.js`, `app/homepage/HomePage.js`, `app/reveal/[revealId]/page.tsx`, `app/api/gift-delivery/route.js`, `app/api/verify-session/route.ts`, `app/lucky-reveal-popup.js`, `tests/visual/lucky-reveal-selection.spec.ts`, tests, Spec Kit artifacts and Memory Bank records.

## Constitution Check

- **Single source of truth**: `AGENTS.md`, `PR_SUBMISSION.md`, the PR template, the Spec Kit gate, `check_qa_pr_scope.py` and the applicability classifiers were reviewed; no governance file is changed.
- **Verify before acting**: Git history, live production HTML, the GitHub repository variables, the built production HTML, gtag.js network requests, the CSP header and the existing privacy page were inspected before editing.
- **Required sequence**: specify → plan → tasks → implement, recorded under `specs/334-google-analytics-restoration/`.
- **Protected systems**: The task requires two protected files (`.github/workflows/deploy-open-next.yml`, `next.config.mjs`); the PR declares the explicit human-authorization line and needs the owner's `/approve-protected-files <digest>` before merge. No payment, database, authentication, secret or unrelated deployment safeguard changes.
- **Resource constraints**: No assets, dependencies or paid services added; build size must stay below 495 MiB.

## Investigation Evidence

- **History**: `git log -S NEXT_PUBLIC_GA_MEASUREMENT_ID` shows the integration arrived with the re-rooted history commit `050ec64`; the deploy workflow has never passed the variable.
- **GitHub state**: Before this task the only repository variable was `NEXT_PUBLIC_TURNSTILE_SITE_KEY`. `NEXT_PUBLIC_GA_MEASUREMENT_ID` was created with `G-KJ761JL5FD` and verified by reading it back.
- **Live production**: `https://luckypickcanada.ca/` and `/lucky-meter` returned no `googletagmanager`, `gtag(` or `G-KJ761JL5FD` markers.
- **Built output**: A local production build with the variable inlines the loader and `gtag('config', 'G-KJ761JL5FD')` in the prerendered HTML and server chunks.
- **Real browser behaviour**: The gtag container config uses collection subdomain `region1` and sends `/g/collect` to `https://region1.analytics.google.com`, which the previous CSP `connect-src` blocked (console CSP error, no data delivered). With only the CSP removed for the test, the property's Enhanced Measurement history tracking sent exactly one `page_view` per genuine navigation (initial load, client-side navigation, back/forward), including the batched Lucky Meter event, with the correct `dt` and `dl`. A synthetic `history.pushState` also produced a `page_view`, confirming history tracking is enabled. No manual page-view listener is added because it would duplicate these events. With the real measurement ID, gtag also attempts optional advertising pings to `stats.g.doubleclick.net` and locale-specific `www.google.*/ads/ga-audiences`; the strict CSP continues to block those, and core analytics collection is unaffected.

## Design Decisions

1. **Validated helper**: Add `app/lib/google-analytics.js` exporting `isValidGoogleAnalyticsMeasurementId` and `buildGoogleAnalyticsConfig`. A valid GA4 ID matches `^G-[A-Z0-9]+$`; missing or malformed values return `null`, which prevents script injection and gives tests a configured/missing scenario. `app/layout.js` passes `process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID` directly so Next.js inlines it at build time, then renders the existing loader and inline `gtag` initializer once, with no `send_page_view: false` and no manual `page_view` event.
2. **Deploy workflow**: Add `NEXT_PUBLIC_GA_MEASUREMENT_ID: ${{ vars.NEXT_PUBLIC_GA_MEASUREMENT_ID }}` to the OpenNext build step environment. Add a pre-build guard that fails closed when the variable is missing or not a valid GA4 ID (without printing its value), and a post-build check that greps `.open-next` for the loader URL and `gtag('config', '<id>')`. Keep Node.js 26, pnpm 10.30.3, concurrency, retries and all existing verification steps unchanged.
3. **CSP**: Add the exact GA4 collection origins `https://analytics.google.com` and `https://region1.analytics.google.com` to `img-src` and `connect-src`. Keep `https://www.google-analytics.com` and `https://region1.google-analytics.com`, keep the no-wildcard security test, and do not change any other directive.
4. **Privacy Policy**: Update the "Last Updated" date and the Information Collection and Third-Party Services sections to name Google Analytics 4, describe the data and first-party cookies (`_ga`, `_ga_KJ761JL5FD`), explain Google's processing role and link to Google's Privacy Policy. Keep every other section unchanged.
5. **Regression coverage**: Add `__tests__/google-analytics.test.js` covering the helper's configured/missing/malformed cases, layout wiring and no-manual-page_view contract, the deploy workflow's env binding, preflight guard and post-build check, CSP origins and the Privacy Policy disclosure. Extend `__tests__/security-headers.test.js` and `tests/visual/security-headers.spec.ts` for the new origins.
6. **Sensitive URL privacy (review remediation)**: Add `sanitizeAnalyticsUrl`, `applySensitiveUrlGuard` and `buildSensitiveUrlGuardScript` to `app/lib/google-analytics.js`. `app/layout.js` renders the self-contained guard as an inline `<head>` script before hydration and analytics: it removes `session_id`, `payment_id` and `recipientEmail`, moves the homepage payment session id into `history.state.lpcCheckoutSessionId`, masks `/reveal/cs_...` and `/reveal/pi_...` paths for analytics, and forces full document navigation for same-origin link clicks while the address bar remains sensitive. The GA inline initializer sets sanitized `page_location`/`page_referrer` values before the single `gtag('config', ...)` call when they differ. `app/homepage/HomePage.js` reads the pending session id from the URL or history state, preserves it during suggestion cleanup and clears it with a same-URL `replaceState` on close; `app/api/gift-delivery/route.js` no longer adds `recipientEmail` to reveal redirects; `app/api/verify-session/route.ts` returns `recipientEmail` only for `gift_package` sessions; `app/reveal/[revealId]/page.tsx` reads the email from verified metadata and closes with a full document navigation. `app/privacy/page.js` states that payment identifiers and recipient emails are removed from page URLs and referrers sent to Google Analytics.
7. **Verification**: Run focused Vitest tests, Prettier on new files (existing files have pre-existing formatting deviations and are not reformatted wholesale), `tsc --noEmit`, the production build with the variable and size measurement, the OpenNext build and its GA grep, a production-build Playwright probe with GA request interception covering ordinary routes plus payment-return, gift-reveal and sensitive-link flows, the security-header unit tests (the Playwright spec runs in PR Visual QA), and `./freebuff-verify.sh --pre-submit`.
8. **Close-button portal follow-up**: `app/lucky-reveal-popup.js` renders the modal through `createPortal(..., document.body)` after mount, escaping the `.lucky-site-shell` isolation/overflow trap so the fixed overlay's `z-50` paints above the homepage hero's `z-10` layer at 1280x720. The existing Escape path and visual presentation stay unchanged. `tests/visual/lucky-reveal-selection.spec.ts` adds a 1280x720 paid-reveal test that performs a real click on `Close lucky reveal` and asserts the dialog is removed.

## Project Structure

### Documentation (this feature)

```text
specs/334-google-analytics-restoration/
├── spec.md
├── plan.md
├── tasks.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
.github/workflows/deploy-open-next.yml     # forward GA4 variable, fail closed, verify compiled output
app/layout.js                              # render one validated GA4 loader/config pair and pre-hydration URL guard
app/lib/google-analytics.js                # validated GA4 configuration, URL sanitizer and privacy guard helpers
app/homepage/HomePage.js                   # payment session id from clean URL/history state; clear state on close
app/reveal/[revealId]/page.tsx             # recipient email from verified metadata; full-navigation close
app/api/gift-delivery/route.js             # redirect to reveal without recipient email in the URL
app/api/verify-session/route.ts            # return recipient email only for gift package sessions
next.config.mjs                            # allow exact GA4 collection hosts in CSP
app/privacy/page.js                        # accurate Google Analytics, cookie and URL-sanitization disclosure
app/lucky-reveal-popup.js                  # portal the paid reveal modal to body so z-50 sits above the homepage header
__tests__/google-analytics.test.js         # GA4 configuration, URL privacy, workflow, CSP and privacy regression tests
__tests__/security-headers.test.js         # extend CSP assertions for GA4 hosts
tests/visual/security-headers.spec.ts      # extend served-policy assertions for GA4 hosts
tests/visual/lucky-reveal-selection.spec.ts # paid-reveal close-button click regression at 1280x720
.specify/feature.json                      # current Spec Kit feature pointer
memory-bank/activeContext.md               # current task handoff
memory-bank/progress.md                    # durable milestone entry
memory-bank/techContext.md                 # verified GA4/CSP/deploy facts
```

**Structure Decision**: Extend the existing root layout and GA4 integration; add one small helper and one test file. No new application feature, dependency or analytics system is introduced.

## Complexity Tracking

No constitution violations or additional architecture are introduced.
