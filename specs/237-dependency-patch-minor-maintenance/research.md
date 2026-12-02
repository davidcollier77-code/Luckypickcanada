# Research — Dependency Audit (2026-11-29)

## Method

For every candidate, the live npm registry document was read (`dist-tags`, full version list, publish times, `peerDependencies`), release notes were read in the upstream repository, and OSV was queried for **both** the installed and the target version. The clean markers `x.y.z` were used to exclude pre-releases. Nothing was chosen from a dist-tag alone, and nothing was downgraded.

## Targets and evidence

| Package | Installed | Target | Type | Release evidence | OSV installed / target | Peer / engine impact |
| --- | --- | --- | --- | --- | --- | --- |
| `@neondatabase/serverless` | 1.2.1 | 1.2.2 | patch | 2026-11-27 patch release | 0 / 0 | none declared |
| `@upstash/redis` | 1.41.0 | 1.41.1 | patch | 2026-11-2x patch release; `canary`/`ci`/`next` tags are pre-release and excluded | 0 / 0 | none declared |
| `dompurify` | 3.4.18 | 3.5.0 | minor | upstream states "contains security fixes … no further 3.4.x release" (further `SAFE_FOR_TEMPLATES`, `IN_PLACE` and custom-element fixes) | 0 / 0 | none declared |
| `sharp` | 0.35.5 | 0.35.6 | patch | memory-leak fixes (`toUint8Array`, animated images, shrink-on-load) and stricter `withExif` validation; ships `sharp-libvips` 1.3.5 | 0 / 0 | native platform packages only |
| `vitest` | 5.1.1 | 5.1.2 | patch | bug fixes only (global setup errors, duplicate project files, browser trace, coverage metrics) | 0 / 0 | `vite` 8.3.8 unchanged |
| `@types/node` | 26.6.6 | 26.6.11 | patch | type definitions for Node 26.x | 0 / 0 | peers accept `>=20` / `*` |
| `resend` | 6.39.0 | 6.41.0 | minor | additive: automation-run cancel, receiving filters, header exposure fixes | 0 / 0 | none declared |
| `@stripe/stripe-js` | 10.3.0 | 10.4.0 | minor | additive Stripe.js typings | 0 / 0 | none declared |

Registry `latest` currently equals the newest stable release for all eight, so no dist-tag lag existed at the time of the change. Pre-releases were present and correctly skipped: `sharp` `0.35.6-rc.0`, `vitest` `5.1.0-beta.1`, `@upstash/redis` `canary`/`ci` builds.

## Manifest changes

```
"@neondatabase/serverless": "^1.2.1" -> "^1.2.2"
"@upstash/redis":           "^1.41.0" -> "^1.41.1"
"@stripe/stripe-js":        "^10.3.0" -> "^10.4.0"
"resend":                   "^6.39.0" -> "^6.41.0"
"dompurify":                "^3.4.18" -> "^3.5.0"
"vitest":                   "^5.1.1" -> "^5.1.2"
"@types/node":              "26.6.6"  -> "26.6.11"
"sharp":                    "0.35.5"  -> "0.35.6"
```

`sharp` and `@types/node` are exact pins, so the specifier itself had to change; a caret edit on the others still required a lockfile update because the lockfile records the resolved version.

## Lockfile review at package-snapshot level

Added snapshots: the eight targets, `@vitest/mocker@5.1.2`, `@vitest/spy@5.1.2`, and `sharp`'s `@img/sharp-*@0.35.6` / `@img/sharp-libvips-*-1.3.5` platform packages (optional, platform-specific, unchanged in structure).

Removed snapshots: the eight previous versions, `@vitest/mocker@5.1.1`, `@vitest/spy@5.1.1`, and `semver@7.8.5`. `semver@7.8.5` disappears because `@vitest/mocker` 5.1.2 no longer requires it and no other package in the graph does.

Everything else in the 536-line lockfile diff is peer-suffix rewriting: `@types/node` and `vitest` appear inside the peer suffixes of `next`, `@opennextjs/cloudflare`, `@sentry/nextjs`, `wrangler`, `@testing-library/jest-dom` and `@vitejs/plugin-react`, so those lines change while the packages themselves do not. No other package version changed, and nothing was downgraded.

Install: `pnpm install` on Node.js 26.13.0 with pnpm 10.30.3 resolved the graph and reported exactly the nine line-pairs above.

## Deferred major upgrades — reassessed

| Package | Installed | Latest | Used at | Advisory on installed | Decision |
| --- | --- | --- | --- | --- | --- |
| `framer-motion` | 13.1.0 | 14.14.0 | `app/lucky-card-reveal.js` (card flip/animation surface) | 0 | Defer |
| `typescript` | `^5.4.5` (resolves 5.9.3) | 7.0.2 | type check only | 0 | Defer |
| `@testing-library/jest-dom` | 7.0.1 | 8.0.0 | `vitest.setup.mts` matchers | 0 | Defer |
| `dotenv` | `^17.4.2` | 18.0.10 | **no source reference** | 0 | Defer (and note: unused) |
| `actions/checkout` | v4.4.0 (SHA-pinned) | v7.0.1 | 8 workflows | n/a | Defer |
| `actions/setup-node` | v6.5.0 (SHA-pinned) | v7.1.0 | 7 workflows | n/a | Defer |

The repository history contains no record of a previous ChatGPT compatibility assessment for these five; the only durable evidence is (a) `.github/dependabot.yml` deliberately keeps major version updates out of the grouped minor/patch PR so they arrive individually, and (b) the merged dependency PRs (`#2018`–`#2054`) are minor/patch groups plus individually reviewed majors such as Stripe 23, jsdom 31 and `@stripe/stripe-js` 10. There is therefore no documented deferral reason to re-test — but the reasons that still apply are concrete: **no advisory drives any of them**, each crosses a major boundary, and the two GitHub Actions majors are outside this task's explicit "no unrelated upgrades" instruction. `framer-motion` 13→14 touches the card-reveal animation surface that specs 094, 101, 193 and 191 rely on; `typescript` 5→7 is the compiler rewrite; `jest-dom` 7→8 changes matcher packaging. Recommendation: treat each as its own task with its own verification, not as part of maintenance.

## Sentry gap — confirmed

`@sentry/nextjs` `^11.16.0` is a declared devDependency, and it is **unused**:

- no `sentry.client.config.*`, `sentry.server.config.*`, `sentry.edge.config.*` or `instrumentation*.ts`;
- no import of `@sentry/*` anywhere in `app/`, `components/`, `scripts/`, `workers/`, `functions/` or `__tests__/`;
- no `withSentryConfig()` wrapper in `next.config.mjs`, no `SENTRY_*` environment variable, no upload/auth token, no source-map upload step in any workflow;
- the only textual hits are `package.json` and the `.docs` manifest's documentation source.

So no alternative integration mechanism exists. Options, for a separate decision: (1) remove the dependency (smallest, removes an unused `@sentry/cli` build script and ~1 package tree); (2) wire it properly, which requires a DSN, `withSentryConfig`, instrumentation files, source-map upload credentials and a privacy review. Nothing is changed here.

## Lint toolchain — confirmed inert

`eslint`, `eslint-config-prettier`, `eslint-plugin-jest-dom`, `eslint-plugin-jsx-a11y`, `eslint-plugin-prettier`, `eslint-plugin-react`, `eslint-plugin-react-hooks`, `eslint-plugin-testing-library`, `stylelint`, `stylelint-config-standard`, `prettier`, `husky` and `lint-staged` are declared and **never used**:

- no `eslint.config.*`, `.eslintrc*`, `.prettierrc*`, `.stylelintrc*` or `lint-staged` configuration at any level of the repository;
- no `lint`, `format` or `stylelint` script in `package.json`;
- no workflow or checker script invokes them (`review_pr_changes.py` only pattern-matches `eslint-disable` comments as a review signal);
- no `.husky/` directory and no installed git hooks; `pre_commit_hook.sh` only echoes a line and `pre_commit.sh` runs `freebuff-verify.sh`.

**Dependency-class correction (review follow-up).** The audit also found `eslint` alone declared under `dependencies`, while every other package in the lint toolchain sat under `devDependencies`. Graphite's inline review on this PR flagged that placement as a structural defect: a lint engine in the production dependency set is installed into production environments even though nothing imports it. The version is unchanged (`^10.15.0`, resolving to `10.15.0(jiti@2.7.0)`); only the dependency class moved, the lockfile importer entry moved with it, and `pnpm list --prod --depth 0` no longer lists `eslint`. Whether to adopt or prune the toolchain remains the separate owner decision recorded above.

A pre-existing peer mismatch confirms the toolchain is not exercised: `eslint-plugin-react` 7.37.5 declares `eslint` `≤ ^9.7`, while `eslint` 10.15.0 is installed. Recommendation for a separate task: either adopt one real configuration (for example ESLint flat config + Prettier check wired into the existing Application Verification job) or prune the toolchain; do not add a lint workflow that runs without a configuration, and do not remove the toolchain without confirming nothing else expects it.

## Dependency monitoring — no confirmed blind spot

- `.github/dependabot.yml` covers both `npm` and `github-actions`, weekly, with security groups and grouped minor/patch updates; majors stay separate.
- Open Dependabot alerts: **0** (queried live with the repository integration).
- Open pull requests at audit time: **1** — #2071, an automated DevSkim report update, not a dependency PR.
- Dependabot version updates demonstrably work: merged history includes grouped npm minor/patch bumps (#2018, 29 packages), individual majors (#2019 Stripe, #2020 Stripe.js, #2021 jsdom, #2022 resolvers, #2047 OpenNext, #2054 the Cloudflare toolchain), and GitHub Actions bumps (#1879, #1881, #1883 and others).
- The earlier claim that installed versions were "newer than registry latest" did **not** reproduce: every one of the eight packages' `latest` tag equals its newest stable release, and the previously suspect packages (`playwright`, `@vitejs/plugin-react`, `@testing-library/user-event`, `resend`) are all current. That pattern is consistent with transient dist-tag propagation right after a publish, not a configuration defect.

One real, narrow limitation remains: Dependabot reacts to version updates and to advisories. A security-hardening release published without a GHSA advisory (`dompurify` 3.5.0 is the example here) is only picked up by the next weekly version-update run, so it can be up to a week stale and only if the semver range admits it. No extra infrastructure is recommended for that: it costs money or maintenance and the weekly grouped PR already covers it.

## Relevance notes

- `dompurify` and `@stripe/stripe-js` are not imported by application code (searched `app/`, `components/`, `scripts/`, `workers/`, `functions/`, `__tests__/`). They stay declared and were brought current; removal is a product decision, not maintenance.
- `sharp` is used by `scripts/optimize-images.js` and `scripts/optimize-fb.js` only, and by the `@img/*` optional platform packages; the app build does not import it.
- `@upstash/redis` is used by `app/spam-protection.js`, `app/gift-email.js` and `app/api/visits/route.js`; `@neondatabase/serverless` by `app/lib/db-init.js`; `resend` by `app/gift-email.js`, `app/suggestions.js` and two API routes. Patch/minor bumps of these APIs are covered by the existing unit suite, which passed unchanged.
