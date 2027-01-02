# Implementation Plan: Reveal mobile Best Practices advertising-request suppression

**Branch**: `freebuff/33e87e0dbcd4dded56fba4be` | **Date**: 2027-01-02 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/345-reveal-best-practices-consent/spec.md`

## Summary

Resolve the `/reveal` mobile Lighthouse Best Practices score of 92 by stopping the optional Google advertising beacons at their source with a minimal Google Analytics configuration change, without touching the CSP. Evaluate `allow_google_signals: false` and find it does not suppress the beacons with current gtag.js; instead add Consent Mode defaults (`ad_storage`, `ad_user_data`, `ad_personalization` denied; `analytics_storage` granted) before `gtag('js')` and the single `gtag('config', ...)` call in `app/lib/google-analytics.js`. Update unit and browser regression coverage, then compare matched mobile Lighthouse runs, analytics page views/navigation/engagement/privacy and build size.

## Technical Context

**Language/Version**: Next.js 16.5.3 App Router, React 19.3.1, JavaScript/TypeScript; Node.js 26.15.1, pnpm 10.30.3.

**Primary Dependencies**: None added or changed; existing `next/script` and Google `gtag.js` only.

**Storage**: No storage, database, API, payment or service-worker change.

**Testing**: Vitest in `__tests__/google-analytics.test.js` and `__tests__/security-headers.test.js`; Playwright `tests/visual/security-headers.spec.ts` in the existing Standard configuration; Lighthouse 13.9.1 mobile CLI for matched Best Practices measurement.

**Target Platform**: Production Next.js build deployed through the existing Cloudflare Workers/OpenNext configuration; Chromium browser verification.

**Project Type**: Web application.

**Constraints**: Strict CSP unchanged; no wildcard; no error suppression; no manual `page_view`; no second loader/provider/script/dependency; preserve sensitive-URL guard, Enhanced Measurement, visuals, animations, audio, navigation, payment/reveal behaviour, workflows and baselines; production build below 495 MiB.

**Scale/Scope**: `app/lib/google-analytics.js`, `__tests__/google-analytics.test.js`, `tests/visual/security-headers.spec.ts`, Spec Kit records, `.specify/feature.json`, Memory Bank. No `next.config.mjs`, `app/layout.js`, workflow, CSS, asset or component change.

## Constitution Check

- Read `AGENTS.md`, `PR_SUBMISSION.md`, `.specify/memory/constitution.md`, all four Memory Bank files, `.docs/manifest.json` (selected groups `testing` and `security`), `.freebuff/testing.md`, `.freebuff/security.md`, and both Playwright skill files. `.docs/` is read-only.
- Spec Kit sequence specify -> plan -> tasks -> implement is recorded under `specs/345-reveal-best-practices-consent/`.
- No protected file, dependency, workflow, secret, CSP, visual, audio or unrelated route is changed.
- No QA checker is changed or bypassed; only an intentional exception in a browser test is tightened after the underlying request is removed.

## Evidence and Baseline

- January 2, 2027 owner mobile PageSpeed report: `/reveal`, Best Practices 92 (visible URL field clipped; Baseline Features source entries identify `/reveal`; canonical and live final URL are `https://luckypickcanada.ca/reveal` with no suffix).
- PSI API `runPagespeed` returned HTTP 429 daily quota exceeded for both attempts, so the report JSON could not be fetched directly.
- Live production reproduction with Lighthouse 13.9.1 mobile (Moto G Power 412x823 DPR 1.75): Best Practices 0.92; `redirects-http` not applicable (weight 0); total scored weight 26; 24/26 = 0.923 -> 0.92. Failed audits: `errors-in-console` (weight 1, score 0) and `inspector-issues` (weight 1, score 0). Both details listed `stats.g.doubleclick.net/g/collect` (connect-src CSP block) and `www.google.fr/ads/ga-audiences` (img-src CSP block), both with `ngs=1`.
- Unscored recommendations observed: `csp-xss`, `trusted-types-xss`, `baseline`; all weight 0. They are not responsible for 92 and are out of scope.
- Real-gtag standalone tests (fresh contexts, real `G-KJ761JL5FD`): `allow_google_signals: false` in config, `gtag('set')`, quoted/unquoted and with `allow_ad_personalization_signals: false` all still sent `stats.g.doubleclick.net/g/collect` and `www.google.fr/ads/ga-audiences`; core `/g/collect` still sent. Google's June 15, 2026 data-control update states Consent Mode (within Ads) exclusively controls collection of Google Ads cookies and IDs from the tag; Google Signals setting/API now only controls association with signed-in users for behavioral reporting.
- Real-gtag Consent Mode standalone tests: `gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' })` before `gtag('js')` removed both advertising requests while initial `page_view`, history push/back `page_view` and `scroll` engagement still arrived (204 to `region1.analytics.google.com`) and `_ga`/`_ga_KJ761JL5FD` cookies were still set.

## Design Decisions

1. **Consent Mode defaults, not `allow_google_signals`.** Add `gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });` to `GOOGLE_ANALYTICS_INLINE_SCRIPT` immediately after the `gtag` function definition and before `gtag('js', new Date())`. This is the verified source-level control that removes both advertising requests in current gtag.js.
2. **Keep the config call unchanged.** Keep the single `gtag('config', '${measurementId}')` line and one loader so the deploy workflow's compiled-output grep and existing layout/config contracts remain unchanged. Do not add `send_page_view: false`, manual `page_view` or extra scripts.
3. **No CSP change.** `next.config.mjs` and the served `Content-Security-Policy` remain unchanged; advertising origins remain blocked if any future unconfigured request appears.
4. **No privacy-policy change.** `analytics_storage: 'granted'` keeps first-party `_ga`/`_ga_KJ761JL5FD` analytics cookies described in the Privacy Policy; denying ad storage/user data/personalization matches the existing policy and strict CSP. No new data collection or advertising is introduced.
5. **Tests.** Update `__tests__/google-analytics.test.js` to assert the consent command's contents and ordering before `js`/`config`, while preserving all existing tests. Update `tests/visual/security-headers.spec.ts` to remove the deliberate GA advertising block exception, add `/reveal` to the CSP-violation route loop, and keep/extend browser verification that core page views, navigation and privacy payloads remain intact. `tests/visual/impact-map.json` already maps `app/lib/google-analytics.js` to `security-headers.spec.ts`; no change needed.
6. **Verification.** Run matched Lighthouse 13.9.1 mobile runs (Moto G Power 412x823 DPR 1.75) against a local production build with `NEXT_PUBLIC_GA_MEASUREMENT_ID=G-KJ761JL5FD` before and after; probe initial, client-side navigation, Back/Forward, engagement events and sensitive markers with real gtag; run focused Vitest, TypeScript, Prettier, focused Playwright and `./freebuff-verify.sh --pre-submit`; measure `.next` + `public` below 495 MiB; update Memory Bank; open one regular non-draft PR.

## Project Structure

### Documentation

```text
specs/345-reveal-best-practices-consent/
├── spec.md
├── plan.md
├── tasks.md
└── checklists/requirements.md
```

### Source and tests

```text
app/lib/google-analytics.js                   # Consent Mode default before js/config
__tests__/google-analytics.test.js            # consent contents/order regression guard
tests/visual/security-headers.spec.ts         # remove ad-block exception; add /reveal; keep analytics/privacy checks
.specify/feature.json                         # active Spec Kit task pointer
memory-bank/*.md                              # task handoff and durable facts
```

## Risks and Mitigations

- **Wrong claim about `allow_google_signals`:** verified empirically and against Google's June 2026 data-control documentation before implementing Consent Mode instead.
- **Analytics breakage:** verify page views, navigation, Back/Forward, engagement events and cookies against the production build with real gtag and CSP.
- **Sensitive payload leakage:** run existing sensitive-URL browser checks and inspect all `/g/collect` payloads for synthetic markers.
- **Lighthouse variance:** run matched mobile Lighthouse runs on the same Lighthouse version/emulation and same local production build setup; report exact results and limitations.
- **Unrelated change:** keep the diff limited to the inline GA config and tests; verify the served CSP header is unchanged.

## Verification Results

- **Reproduction (live production and local production baseline, Lighthouse 13.9.1 mobile Moto G Power 412x823 DPR 1.75):** Best Practices 0.92 (92). `redirects-http` N/A (weight 0), scored weight 26, 24/26 = 0.923 -> 0.92. Failed `errors-in-console` (weight 1, score 0; two CSP console items: `stats.g.doubleclick.net/g/collect` connect-src and `www.google.fr/ads/ga-audiences` img-src) and `inspector-issues` (weight 1, score 0; one Content security policy issue with the same two URLs). Unscored `csp-xss`, `trusted-types-xss` and `baseline` remained weight 0 informative.
- **Google configuration evaluation (real gtag.js, fresh Chromium contexts):** `allow_google_signals: false` and `allow_ad_personalization_signals: false` (config or `set`, quoted/unquoted) still sent both advertising requests alongside core `/g/collect`. Consent Mode defaults with the three ad keys denied and `analytics_storage: 'granted'` removed both advertising requests while keeping initial/history `page_view`, `scroll` engagement, `204` responses and `_ga`/`_ga_KJ761JL5FD` cookies.
- **Final Lighthouse (two runs, same fresh local production build, same emulation):** Best Practices 1.00 (100) both runs; `errors-in-console` = 1, `inspector-issues` = 1, zero console or inspector items. `csp-xss`, `trusted-types-xss` and `baseline` stay unscored weight 0.
- **CSP preservation:** served `/reveal` Content-Security-Policy value from the local production build is identical to the live production policy; `next.config.mjs` is unchanged.
- **Analytics probe (production build, real gtag.js and `G-KJ761JL5FD`):** initial `/reveal` = 1 page_view; client-side navigation to `/crystal-ball` = 1 page_view (with scroll engagement event); browser Back to `/reveal` = 1 page_view; browser Forward to `/crystal-ball` = 1 page_view; all payloads carry `gcs=G101`; all 7 `/g/collect` requests went to `region1.google-analytics.com` (204); zero `stats.g.doubleclick.net/g/collect` or `/ads/ga-audiences` requests; sensitive synthetic `/reveal/cs_test_synthetic_probe?recipientEmail=...&session_id=...&payment_id=...` initial and `/about` navigation each sent 1 clean page_view with zero sensitive markers; `_ga` and `_ga_KJ761JL5FD` cookies set; no page errors (console errors only from the synthetic invalid verify-session 500).
- **Review follow-up (PR #2273):** All advisory findings were validated. HeyDeer's medium correctness finding and Pullfrog's P2 coverage finding identified the same gap: browser checks did not synchronize on GA initialization, the advertising-beacon assertion could pass when analytics was absent, and `waitForAnalyticsPageView` results were ignored. HeyDeer's low maintainability finding also correctly noted that `spec.md` named only `region1.analytics.google.com` although the production build used `region1.google-analytics.com`; both are allowed CSP hosts. Amazon Q reported no defects. Repairs kept the production application and CSP unchanged: `security-headers.spec.ts` now detects configured analytics from the existing preload/script, checks core GA4 `page_view` results on allowed endpoints before advancing and settles 750 ms before advertising assertions, moves the advertising-beacon assertion into a dedicated test that explicitly skips with a reason when analytics is not configured, retains CSP and sensitive-URL guard coverage in no-GA builds, and records only advertising-endpoint CSP messages. `spec.md` now accepts either allowed GA4 collection endpoint and documents the synchronization/precondition contract.
- **Review follow-up verification:** The GA-configured production build (built with `NEXT_PUBLIC_GA_MEASUREMENT_ID=G-KJ761JL5FD` after the application change; only tests and documentation changed afterward) passed `tests/visual/security-headers.spec.ts` 6/6 in 1.0m. A fresh no-GA production build passed 5 with 1 expected skip in 14.6s, proving the disabled-analytics path preserves CSP and guard checks while making the advertising test's coverage gap explicit. A fresh Lighthouse 13.9.1 mobile run against the GA-configured build still scored 1.00 (100), with `errors-in-console` and `inspector-issues` both at 1 and zero items. Focused Vitest (`google-analytics.test.js` 20 + `security-headers.test.js` 8) passed 28 tests; `pnpm exec tsc --noEmit` passed; Prettier passed on the changed test and Spec 345/Memory Bank Markdown; the no-GA production build measured `.next` + `public` = 104,201,085 bytes (99.37 MiB) after removing rebuildable `.next/cache`, strictly below 495 MiB; `SPEC_KIT_BASE_REF=a2b2c04ef8f86cda88aaff17f31ca3ea9eee9551 ./freebuff-verify.sh --pre-submit` passed (whitespace, Spec 345 gate, 454 Python QA tests).
