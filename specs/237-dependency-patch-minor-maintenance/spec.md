# Feature Specification: Justified Patch and Minor Dependency Maintenance

**Feature Branch**: `freebuff/c24436fe0efaccf1965e5676-dependency-maintenance`

**Created**: 2026-11-29

**Status**: Implemented — verification recorded in `tasks.md` and the pull request

**Input**: User description: "Review the proposed patch and minor dependency updates, including Neon, Upstash, DOMPurify, Sharp, Vitest, '@types/node', Resend and Stripe.js. Verify current registry versions, compatibility, peer requirements, security advisories and lockfile consistency before updating. Apply only updates that are justified and compatible. Do not downgrade packages simply because an npm 'latest' dist-tag appears older than the installed version."

## User Scenarios & Testing *(mandatory)*

### User Story 1 — The eight named direct dependencies are on their current compatible patch or minor release (Priority: P1)

As the site maintainer, I need the direct dependencies named in the audit to receive their current within-major fixes, so known defects and security hardening already published upstream are actually installed, without crossing into a new major.

**Why this priority**: Every one of the eight has a newer patch or minor release. Two carry concrete published fixes — `dompurify` 3.5.0 is described upstream as containing security fixes with no further 3.4.x release, and `sharp` 0.35.6 fixes potential memory leaks. Leaving them behind keeps the repository on superseded code for no benefit.

**Independent Test**: Compare `package.json` and the regenerated `pnpm-lock.yaml` with the npm registry: every one of the eight resolves to the newest published release inside its current major, and the lockfile diff contains no unrelated version change.

**Acceptance Scenarios**:

1. **Given** the eight target packages, **When** the registry is queried, **Then** each is set to the newest release in its current major: `@neondatabase/serverless` 1.2.2, `@upstash/redis` 1.41.1, `dompurify` 3.5.0, `sharp` 0.35.6, `vitest` 5.1.2, `@types/node` 26.6.11, `resend` 6.41.0, `@stripe/stripe-js` 10.4.0.
2. **Given** the regenerated lockfile, **When** package snapshots are compared with the base revision, **Then** only those packages, their internal `@vitest/*` siblings, `sharp`'s `@img/*` platform packages and one now-unused transitive `semver` are added or removed.
3. **Given** a frozen install, **When** it runs on Node.js 26.x with pnpm 10.30.3, **Then** it succeeds with no lockfile drift.

---

### User Story 2 — The update is justified by evidence, not by an "outdated" label (Priority: P1)

As the repository owner, I need each change to be justified by registry metadata, release notes, advisories and peer requirements rather than by a dist-tag comparison, so the update cannot silently introduce an incompatible or unsupported combination.

**Why this priority**: A dist-tag can lag a published version, and an "outdated" report can be wrong in either direction. Acting on the label alone would risk a downgrade or an incompatible bump.

**Independent Test**: For each package, confirm the installed and target versions exist, the target is not a pre-release, the semver range is satisfied, peer requirements still resolve, and OSV reports no advisory for either the old or the new version.

**Acceptance Scenarios**:

1. **Given** `dompurify`, `sharp`, `resend` and `vitest`, **When** their release notes are read, **Then** the target release is a bug-fix or additive release within the current major and no release note announces a breaking change.
2. **Given** every target version, **When** OSV is queried for both the installed and the target version, **Then** neither returns an advisory.
3. **Given** the whole diff, **When** it is reviewed, **Then** no package is downgraded and no major version changes.

---

### User Story 3 — The preserved platform is untouched and the application still builds within its size cap (Priority: P1)

As the repository owner, I need Node.js 26.x, pnpm 10.30.3, Next.js, React, OpenNext, Wrangler, Three.js, GSAP, Stripe and the Turnstile implementation to remain exactly as they are, and the production build to stay strictly below 495 MiB.

**Why this priority**: This is dependency maintenance inside existing majors; changing the platform or the rendering stack would be unrequested risk.

**Independent Test**: Inspect the diff for platform files; run the type check, the full unit suite and the Next.js build; measure `.next` + `public`.

**Acceptance Scenarios**:

1. **Given** the diff, **When** it is reviewed, **Then** `next`, `react`, `react-dom`, `@opennextjs/cloudflare`, `wrangler`, `three`, `gsap`, `stripe`, `@marsidev/react-turnstile`, `next.config.mjs`, `wrangler.jsonc`, the workflows and every application file are unchanged.
2. **Given** the updated tree, **When** the type check, the full unit suite and the build run, **Then** all pass and the measured build stays under 495 MiB.

## Edge Cases

- A registry dist-tag older than the newest published version: the package is compared by published versions and release notes, and no version is downgraded.
- A package whose newest release is a pre-release (`sharp` `0.35.6-rc.0`, `vitest` `5.1.0-beta.1`): pre-releases are excluded; the stable release is selected.
- Exact-pinned packages (`sharp`, `@types/node`): the `package.json` specifier itself must change, because a caret range would not move them.
- Peer-suffix churn: changing `@types/node` and `vitest` rewrites peer suffixes throughout the lockfile. The diff is verified at the package-snapshot level so churn is distinguished from a real version change.
- A transitive removal caused by an updated dependency (`semver` 7.8.5): accepted only after confirming no remaining consumer requires it in the regenerated graph.
- Unused packages: `dompurify` and `@stripe/stripe-js` are not imported by application code. They are kept current as declared dependencies; removing them is a separate decision and is not done here.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The eight named packages MUST resolve to their newest stable release in the current major.
- **FR-002**: No package version may decrease and no major version may change.
- **FR-003**: Each target MUST be verified against registry metadata, release notes, peer requirements and OSV advisories before and after the change.
- **FR-004**: `pnpm-lock.yaml` MUST be regenerated with pnpm 10.30.3 on Node.js 26.x, never hand-edited, and a frozen install MUST succeed afterwards.
- **FR-005**: The lockfile diff MUST be reviewed at package-snapshot level and every added, removed or changed snapshot explained.
- **FR-006**: `next`, `react`, `react-dom`, `@opennextjs/cloudflare`, `wrangler`, `three`, `gsap`, `stripe`, `@marsidev/react-turnstile`, `packageManager`, `engines`, the overrides and the `onlyBuiltDependencies` allow-list MUST remain unchanged.
- **FR-007**: The type check, the full unit suite and the production build MUST pass, and the measured build MUST stay strictly below 495 MiB.
- **FR-008**: No workflow, QA checker, threshold, configuration, hosting or secret file may change.

### Key Entities

- **Target dependency**: one of the eight named packages, with its current specifier, resolved version and target version.
- **Package snapshot**: a `name@version` key in the lockfile's `packages:` section, used to separate real version changes from peer-suffix churn.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All eight packages resolve to their target release (8 of 8).
- **SC-002**: Zero downgrades and zero major-version changes (0 of each).
- **SC-003**: The frozen install succeeds, the type check and full unit suite pass, and the production build is under 495 MiB.
- **SC-004**: The changed-file set is exactly `package.json`, `pnpm-lock.yaml`, this feature's Spec Kit artifacts and the two Memory Bank files.

## Assumptions

- Patch and minor releases inside an existing major are compatible by declaration; the unit suite and the build are the practical check for this application.
- `dompurify` and `@stripe/stripe-js` stay declared even though no application module imports them, because removing a declared dependency is a product decision outside this task.
- The automated Visual QA classifier will treat the manifest change as rendering-affecting and run both shards in CI; that is expected, not required locally.
