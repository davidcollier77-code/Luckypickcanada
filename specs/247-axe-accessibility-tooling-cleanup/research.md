# Research: Dormant Tooling Removal and Automated Accessibility Auditing

**Feature**: `specs/247-axe-accessibility-tooling-cleanup`

**Date**: 2026-11-30

**Repository HEAD at start**: `0c51bba4`

## R1 — The fourteen packages are dormant (reconfirmed)

Every removal candidate was checked against the manifest, every npm script, every workflow, the configuration file set and the source import graph.

| Evidence | Result |
| --- | --- |
| `.eslintrc*`, `eslint.config.*`, `.prettierrc*`, `prettier.config.*`, `.stylelintrc*`, `stylelint.config.*`, `.lintstagedrc*`, `lint-staged.config.*`, `husky.config.*`, `.husky/` | zero files |
| `git log --all` for those paths | empty — no configuration has ever been committed |
| `package.json` scripts | `dev`, `build`, `deploy`, `start`, `postbuild`, `test`, `test:visual`, `test:visual:swiftshader` — no lint, format or prepare |
| `core.hooksPath` | unset; no hooks directory, so Husky was never installed |
| Source `import`/`require` search across `.js/.jsx/.ts/.tsx/.cjs/.mjs` | no matches |
| `.github/workflows/**` search | no step invokes any of the fourteen; the only textual hits are a review-script regex for `eslint-disable` comments, Spec Kit prose, and a Vitest fixture |
| `postcss.config.cjs` | registers only `@tailwindcss/postcss`; cssnano is in no plugin list |
| Lockfile `webpack` entries | zero, so no minimizer consumes cssnano indirectly |

Because none of them has ever had a configuration, removing them cannot break a check that never existed.

## R2 — Compatibility of the one removed pair

`stylelint@17.16.0` and `stylelint-config-standard@40.0.0` are mutually compatible (`stylelint-config-standard@40` and its `stylelint-config-recommended@18` both declare `stylelint: ^17.0.0`), so they would have to be upgraded as a pair (17+40 → 18+41) if kept. Since nothing runs them, removal is both simpler and lower-risk than maintaining an unconfigured pair.

`eslint@10.15.0` is already inconsistent with the installed plugin set: `eslint-plugin-react@7.37.5` peers `eslint ^3…^9.7` and `eslint-plugin-jsx-a11y@6.10.2` peers `^3…^9`, and no published release of either supports ESLint 10. Removing the stack settles a broken state instead of preserving it.

## R3 — `@axe-core/playwright` selection

- The resolved release is **4.14.1** (declared `^4.14.0`), whose peer is `playwright-core@1.65.1` — exactly the installed `@playwright/test`/`playwright` pair — and whose only runtime dependency is `axe-core@4.14.1`.
- `axe-core` is intentionally **not** declared directly: it resolves through the integration package, so the two cannot drift.
- License MPL-2.0; dev-only, so it never enters the client bundle or the Worker artifact.
- Playwright's own accessibility-testing documentation recommends this integration and the `AxeBuilder` chaining API used here.

## R4 — Why the audit belongs in the existing accessibility spec

`tests/visual/mobile-accessibility.spec.ts` already:

- declares the audited route list;
- owns the tolerant `visit()` loader that absorbs the one `net::ERR_ABORTED` navigation `next dev` produces during a Fast Refresh reload;
- holds the manual accessibility assertions that must be preserved;
- is discovered by `playwright.config.ts` (`testMatch: '**/*.spec.ts'`) and already carries a shard weight in `tests/visual/shard-plan.json`.

Adding the scan to this file means no new spec file, no shard-plan edit, no workflow edit and no duplicate browser installation. `.github/scripts/plan-playwright-shards.mjs` only supplies weights; an unlisted file degrades to a conservative weight, so even a future new spec cannot be dropped.

## R5 — Visual QA still runs for this pull request

`.github/scripts/package-json-scripts-only.mjs` returns `scripts_only=false` whenever `package.json` differs outside `scripts`. A dependency change is exactly that case, so the Visual QA workflow keeps both shards and the accessibility scan executes on the PR without any workflow change.

## R6 — WCAG 2.2 tag set

`withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])` selects every axe rule mapped to Level A or AA in WCAG 2.0, 2.1 and 2.2. There is no tag for WCAG 2.2 Level A criteria that have no automated rule, so the audit claims only automatically detectable conformance. No rule is disabled and no severity filter is applied.

## R7 — Scope of exclusions

The only cross-origin embedded control on the audited routes is Cloudflare Turnstile (`challenges.cloudflare.com`), whose document the site cannot modify. The exclusion list therefore contains exactly one selector — `iframe[src*="challenges.cloudflare.com"]` — and it excludes that element only. Every other rule remains enabled for page content.

## R8 — Test structure

The first implementation used one test looping all six routes, which exceeded a single test timeout on the last, heaviest route. The final structure declares one test per route, so each route owns its timeout, its failure and its message, and a slow compile on one page cannot mask findings on another.

## R9 — Toolchain

`pnpm-lock.yaml` was regenerated with Node.js **26.13.1** and pnpm **10.30.3**, matching `engines.node: 26.x` and `packageManager: pnpm@10.30.3`. The local dev server, the full Vitest suite, the TypeScript check and the production build all ran under the same pair.

## R10 — Dependency-graph effect

After regeneration, none of the fourteen names appears in `package.json` or `pnpm-lock.yaml`, including as a transitive entry. `axe-core@4.14.1` is present only as the dependency of `@axe-core/playwright`. Shared packages that other tools still need (for example `postcss`, `typescript`, `picomatch`, `minimatch`, `yaml`) remain; only exclusive branches left the graph. The `braces@3.0.3` advisory previously reachable through Stylelint's `micromatch` is not claimed to have disappeared, because `fast-glob`/`globby` still consume `micromatch`.
