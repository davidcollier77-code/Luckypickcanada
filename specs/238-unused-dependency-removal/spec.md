# Feature Specification: Remove Declared-but-Unused Direct Dependencies

**Feature Branch**: `freebuff/79d97c8c051f4edad056a7f3`

**Created**: 2026-11-29

**Status**: Implemented — verification recorded in `tasks.md` and the pull request

**Input**: User description: "Proceed with removing the 16 dependencies identified in your findings, including `@sentry/nextjs`. Verify that each dependency is genuinely unnecessary, including indirect, dynamic and build-time usage. Remove only dependencies confirmed to have no remaining purpose. Remove associated obsolete overrides or configuration where appropriate. Preserve anything required by existing functionality. Update the lockfile correctly. Verify the production build, tests and existing functionality after removal." Owner clarification before implementation: all seventeen names identified in the assessment are in scope, including the `axe-core` / `@axe-core/react` pair; `cssnano`, the lint stack and the undici overrides are to be left exactly as they are.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Declared dependencies that nothing uses are removed (Priority: P1)

As the site maintainer, I need packages that no code, configuration, script, workflow or build step uses to stop being declared, so that every install does not download, link and audit code that can never run.

**Why this priority**: Seventeen direct dependencies have no consumer. Each one is install time on every CI job, supply-chain surface in the lockfile, and a false signal that the project uses that library. Sentry is the clearest case: the package is declared at its latest major while the repository contains no Sentry configuration, no instrumentation file, no `withSentryConfig()` call, no import, no `SENTRY_*` variable and no upload step.

**Independent Test**: Search the whole repository for static imports, dynamic `import()` and `require()` of each package. Confirm every remaining match is confined to `package.json`, `pnpm-lock.yaml`, historical specs, the Memory Bank, or a test that asserts the package is *absent*. Then run the frozen install, the type check, the full unit suite and the production build.

**Acceptance Scenarios**:

1. **Given** the seventeen named packages, **When** the repository is searched, **Then** no application module, component, route, script, workflow or configuration file references any of them.
2. **Given** the pruned manifest, **When** `pnpm install` regenerates the lockfile, **Then** the lockfile diff contains removals only and no surviving package changes version.
3. **Given** the pruned tree, **When** the frozen install, type check, full unit suite and production build run, **Then** all pass and the build remains strictly below 495 MiB.

---

### User Story 2 — Configuration that existed only for a removed package is removed with it (Priority: P1)

As the site maintainer, I need build-allowlist entries and any other configuration that existed only to support a removed package to go at the same time, so the repository does not keep paying a postinstall cost for a package that is no longer installed.

**Why this priority**: `@sentry/cli` is listed in `pnpm.onlyBuiltDependencies`, which exists to allow that package's postinstall script to run. With `@sentry/nextjs` gone, nothing installs `@sentry/cli`, so the entry is dead configuration that still describes an intent the project does not have.

**Independent Test**: Inspect `package.json` for any remaining reference to a removed package, and compare `pnpm.onlyBuiltDependencies` with the packages actually installed after regeneration.

**Acceptance Scenarios**:

1. **Given** the pruned manifest, **When** `pnpm.onlyBuiltDependencies` is read, **Then** it lists `esbuild`, `playwright-chromium` and `workerd` and no Sentry entry.
2. **Given** the whole diff, **When** it is reviewed, **Then** no other configuration changed: `pnpm.overrides` still contains exactly the three undici security floors, and no override was added or removed.

---

### User Story 3 — Nothing that is still needed is removed (Priority: P1)

As the repository owner, I need every removal to be proven harmless, and anything with a remaining purpose to stay, so a cleanup cannot break the site, the deployment or a repository check.

**Why this priority**: Three dependencies look unused at a glance but are not removable on that basis: `cssnano` is resolved as webpack's CSS-minimiser peer even though `postcss.config.cjs` does not name it, the lint stack is explicitly out of scope, and the undici overrides are security floors pinned by a guard test.

**Independent Test**: For each candidate, confirm the absence of every usage form (static import, dynamic import, `require`, config plugin, script, CLI invocation, workflow step, peer expectation). For `cssnano`, confirm its lockfile role. Then run the full unit suite, which includes the dependency-management, undici-override and Playwright-alignment guards.

**Acceptance Scenarios**:

1. **Given** the candidate list, **When** `cssnano`, any ESLint/Stylelint/Prettier/husky/lint-staged package, or any undici override is considered, **Then** it is retained.
2. **Given** the pruned lockfile, **When** `__tests__/dependency-management.test.js` runs, **Then** it passes: a `glob@14.x` snapshot still resolves through `@opennextjs/cloudflare`, no `glob@10` or `glob@13` appears, and `pnpm.overrides` still matches the lockfile's override block exactly.
3. **Given** the compiled output, **When** the OpenNext build's compiled CSS is compared before and after, **Then** the byte count is unchanged, proving the webpack peer graph did not move.

## Edge Cases

- **A package that is also a transitive dependency of something kept.** `glob` is removed as a direct dependency but still resolves at 14.0.6 through `@opennextjs/cloudflare`; `axe-core` still resolves through `eslint-plugin-jsx-a11y`. Removing the direct declaration does not remove the library from the graph, and a guard test that requires `glob@14` therefore still passes.
- **A package whose only consumer is another removed package.** `@sentry/bundler-plugins` depends on `dotenv` and `glob`. Both disappear as direct declarations; `glob` survives through the adapter and `dotenv` is not imported anywhere.
- **A package named in a test as an assertion of absence.** `__tests__/lucky-reveal-polish.test.js` asserts that `html2canvas` is not imported. Removing the package must not weaken that assertion, and the test keeps passing because the import remains absent.
- **Peer-suffix churn in the lockfile.** Removing packages rewrites peer suffixes on surviving snapshots. The diff is reviewed at package-snapshot level so churn is not mistaken for a version change.
- **`cssnano`.** It appears in the lockfile as `webpack@5.110.3(cssnano@9.9.0(postcss@8.5.33))`. Removing it could un-minify production CSS, so it is explicitly retained and the compiled CSS bytes are compared as evidence.
- **A package that only a stale, unreferenced file imports.** `app/lucky-card-reveal.js.orig` is not imported by the application and is not part of this task; it keeps its `framer-motion` import, and `framer-motion` is retained regardless.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The seventeen named direct dependencies MUST be removed from `package.json`: `@sentry/nextjs`, `react-hook-form`, `@hookform/resolvers`, `zod`, `sonner`, `lucide-react`, `html2canvas`, `lodash`, `date-fns`, `zxcvbn`, `dompurify`, `glob`, `dotenv`, `clsx-tailwind-merge`, `tailwind-merge`, `axe-core`, `@axe-core/react`.
- **FR-002**: Each removal MUST be justified by the absence of every usage form: static import, dynamic import, `require`, configuration plugin, script, CLI invocation, workflow step and peer expectation.
- **FR-003**: `@sentry/cli` MUST be removed from `pnpm.onlyBuiltDependencies`; `esbuild`, `playwright-chromium` and `workerd` MUST remain.
- **FR-004**: `cssnano`, every lint/format package, `pnpm.overrides`, `packageManager`, `engines`, `next.config.mjs`, `wrangler.jsonc`, `tailwind.config.js`, `postcss.config.cjs`, every workflow and every application file MUST remain unchanged.
- **FR-005**: `pnpm-lock.yaml` MUST be regenerated with pnpm 10.30.3 on Node.js 26.x, never hand-edited, MUST contain no version change to a surviving package, and a frozen install MUST succeed afterwards.
- **FR-006**: The type check, the full unit suite and the production build MUST pass, and the measured `.next` + `public` size MUST stay strictly below 495 MiB.
- **FR-007**: The compiled Tailwind CSS produced by the OpenNext build MUST be byte-identical to the base revision.
- **FR-008**: No workflow, QA checker, threshold, hosting, secret or Memory Bank secret value may change.

### Key Entities

- **Removal candidate**: a declared direct dependency with a section (`dependencies` or `devDependencies`), a specifier, and an evidence record proving no consumer.
- **Package snapshot**: a `name@version` key in the lockfile's `packages:` section, used to separate real version changes from peer-suffix churn.
- **Orphaned configuration**: a manifest entry whose only purpose was to configure a removed package; here, the `@sentry/cli` build-allowlist entry.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All seventeen packages are gone from `package.json` and from the lockfile importer block (17 of 17).
- **SC-002**: Zero version changes to surviving packages, zero added packages, zero changes to `pnpm.overrides` (0 of each).
- **SC-003**: The frozen install succeeds; the type check, the full unit suite, the Next.js build and the full local verification script pass; the build is under 495 MiB.
- **SC-004**: Compiled CSS byte count is identical to the base revision.
- **SC-005**: The changed-file set is exactly `package.json`, `pnpm-lock.yaml`, `.specify/feature.json`, this feature's Spec Kit artifacts and the two Memory Bank files.

## Assumptions

- "No consumer" is established by repository search plus lockfile inspection. An installed-tree audit is not available before the change because the workspace starts without `node_modules`; the frozen install and the full suite are the practical proof afterwards.
- Removing an unused declared dependency cannot change runtime behaviour, so no application test needs to change. Any test failure would indicate a hidden consumer and stops the change.
- The automated Visual QA classifier treats a `package.json` dependency change as rendering-affecting and runs both Playwright shards in CI. That is expected, not required locally, because no rendered output can change.
- The dependency-management guard's `glob@14` requirement is satisfied by the adapter's own dependency, not by the removed direct declaration.
