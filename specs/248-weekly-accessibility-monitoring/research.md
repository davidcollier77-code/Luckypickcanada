# Research: Weekly Live-Site Accessibility Monitoring

**Feature**: `specs/248-weekly-accessibility-monitoring/`

**Assessed**: 2026-11-30, before implementation

This document records the pre-implementation assessment the owner asked for: the real page inventory, expected duration, GitHub Actions usage, notification behaviour, how findings are tracked between scans, and the limits that must be disclosed.

## 1. Public page inventory (verified against production)

Production responses observed on 2026-11-30 with `curl`:

| Path | Status | Decision |
| --- | --- | --- |
| `/` | 200 | Scan |
| `/about` | 200 | Scan |
| `/crystal-ball` | 200 | Scan |
| `/lucky-meter` | 200 | Scan |
| `/map` | 200 | Scan |
| `/privacy` | 200 | Scan |
| `/reveal` | 200 | Scan |
| `/terms` | 200 | Scan |
| `/widget/daily-meter` | 200 | Scan |
| `/reveal/accessibility-monitor-sample` | 200 | Scan as the representative instance of the unbounded dynamic route |
| `/lucky-map-of-canada` | 308 → `/map` | Do not scan; the destination is scanned |
| `/where-luck-has-been-found-in-canada` | 308 → `/map` | Do not scan; the destination is scanned |
| `/stories` | 308 → `/map` (declared in `next.config.mjs`) | Do not scan; the destination is scanned |
| `/crystal-ball/preview` | 404 | Do not scan; development-only route |
| `/workbench/creative` | 404 | Do not scan; development-only workbench |
| `/developer-tools/lucky-card-test-mode` | 404 | Do not scan; local developer tooling |
| `/admin/suggestions` | token-protected handler | Do not scan; JSON API route |
| `/api/*` | JSON handlers | Do not scan; not pages |

`sitemap.xml` contains the six canonical marketing routes (`/`, `/lucky-meter`, `/map`, `/crystal-ball`, `/reveal`, `/about`). The monitor therefore combines the declared list above with sitemap discovery instead of relying on the sitemap alone: the legal pages, widget and share route would otherwise never be scanned.

## 2. Routes deliberately outside the scan

| Item | Reason |
| --- | --- |
| `/reveal/[revealId]` beyond one sample | The ID space is unbounded (including paid `cs_` session IDs); one representative share link exercises the rendered page |
| Crystal Ball reading after reveal | Spends the visitor's daily allowance and calls the Oracle API; only the initial state is scanned |
| Lucky Meter after Start | A multi-second WebGL/audio cinematic; only the arrival state is scanned |
| Stripe checkout dialog | Requires a live payment session |
| Turnstile-protected submissions | Automation cannot complete Cloudflare's challenge |

These are listed in `COVERAGE_LIMITATIONS` with the same reasons, so they appear in every report and issue rather than being silently absent.

## 3. Interactive states

The monitor reaches three non-destructive states with ordinary visitor actions on a fresh page:

1. **Homepage, first FAQ answer expanded** — click `#faq-btn-0`, wait for `#faq-answer-0` to become visible.
2. **Map, another province chosen** — click a `.province-marker` that is not active, wait for `.map-province-details`.
3. **Map, community-story form open** — click the visible “Share your lucky story” button, wait for `#story-form-title`.

States 2 and 3 are optional: if the map has no markers or the form cannot open, the run records a skip with the reason and continues. The FAQ state is required because the homepage is static and the control must exist.

## 4. Measured duration and GitHub Actions usage

A full local run against production measured on 2026-11-30:

- 26 route/state/viewport scans: **49.0 s total** (page loads 0.9–4.5 s; the Lucky Meter was slowest at 3.9–4.5 s per viewport).
- All 26 scans succeeded; zero findings were reported.
- Report directory size: 28 KB.

Expected workflow job time is about **3–5 minutes**: roughly 60–90 s for checkout, pnpm and the frozen install; 10–40 s for the cached Chromium install; about 60–120 s for the scan on a CI runner; plus artifact upload. The workflow timeout is 30 minutes.

GitHub Actions usage: one run per week at about five minutes is **about 22 minutes per month**. On the repository's current plan this is a small fraction of the included allowance, and no paid service or extra runner is used. A manual dispatch is available for on-demand runs.

## 5. Notification behaviour

- **New findings:** a comment mentioning `@<repository owner>` is posted on the tracking issue. GitHub delivers that mention through its normal notification settings; no email service, webhook or extra integration is added.
- **Unchanged findings:** the issue body is updated in place, with no comment and therefore no new notification.
- **Resolved findings:** they appear under “Resolved since the previous scan” in the body; when nothing remains, one closing comment is posted and the issue is closed.
- **No issue yet and a clean site:** nothing is created; the result is in the artifact and step summary.
- **Scan failure:** the run fails visibly. The issue and its state are left untouched, so a transient outage cannot clear findings.

## 6. Tracking findings between scans

The tracking issue's hidden `accessibility-monitor:state:v1` comment is the state store; its JSON payload is gzipped and base64-encoded to keep the issue body bounded as findings accumulate. It holds only compact open-finding fields (fingerprint, route, state, viewport, rule, impact, help, guidance URL, targets, first/last seen) and the last run summary.

- **Identity:** SHA-256 of `route|state|viewport|rule|normalised selector`, truncated to 20 hex characters. `:nth-child()` is removed so DOM reordering does not create false new/resolved pairs; the original selector is still reported. Nodes that normalise to the same identity (siblings differing only by `:nth-child()`) receive an occurrence suffix, so the three findings below keep three distinct identities.
- **One finding per element:** a rule that fails on three elements produces three trackable findings.
- **Incomplete inventory:** a failed `sitemap.xml` read is reported as a limitation; findings on discovered routes that are therefore absent from this run's inventory stay “not re-verified” instead of being resolved.
- **Diff:** fingerprints present now and before are “previously reported”; new fingerprints are “new”; fingerprints absent from a *successfully scanned* page are “resolved”; findings on a page that failed or was skipped are “not re-verified” and retained.
- **Issue lookup:** the GitHub search API is queried for `is:issue in:title` and the exact title; an open match is preferred, otherwise the closed one is reused and reopened.
- **Why not an artifact or a committed file:** artifacts expire and would require downloading a previous run; a committed file would need a bot commit on every scan and add repository noise. The issue body already is the system of record the owner reads.

## 7. Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| Extend the PR accessibility suite to production | Would couple PR verification to the live site, increase its runtime and make a production outage fail PR checks |
| Crawl every internal link | Nondeterministic coverage, slow, and it can wander into API and redirect paths; a declared inventory plus sitemap is deterministic and auditable |
| Scan all `/reveal/[revealId]` values | Unbounded number of IDs; one representative instance is enough to audit the page |
| Add Pa11y, Lighthouse CI or a hosted monitoring service | Adds a second scanner, dependency or paid service; `@axe-core/playwright` already exists and is used by the PR gate |
| Store state in D1/R2 or a new secret token | Unnecessary infrastructure and credentials for a weekly report; `GITHUB_TOKEN` with `issues: write` is sufficient |
| Open a PR for each fix | Explicitly outside the task: findings need owner review before corrective work |
| Comment every run | Produces weekly noise; the issue body is updated instead and a comment is reserved for new findings and closure |

## 8. Constraints and limitations to disclose

- The monitor reports automatically detectable axe rules only; WCAG criteria requiring human judgement are out of scope.
- The Turnstile frame is excluded because it is cross-origin; this is the same documented exclusion the PR suite uses.
- Two layouts are scanned (desktop 1440×900, mobile 390×844). The PR suite's third 412 px project is not duplicated here; the CSS breakpoints are exercised by the 390 px layout.
- Scans are sequential to keep production load small; a larger future inventory will lengthen the job roughly linearly.
- The dynamic reveal route and the four interactive/transactional flows listed in section 2 are not scanned.
- The issue body limit (65,536 characters) bounds the stored finding count; the script fails with an actionable message rather than truncating state.
- A GitHub API outage can prevent the issue update; the report artifact is written first and the job fails so the failure is visible.
