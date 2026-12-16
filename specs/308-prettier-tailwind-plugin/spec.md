# Feature Specification: Prettier and Tailwind CSS Prettier plugin

**Feature Branch**: `freebuff/32c001b642b617c358acc34a`

**Created**: 2026-12-16

**Status**: Implemented; PR submission and verification pending

**Input**: User description: "Install and configure Prettier and the official Tailwind CSS Prettier plugin in Luckypickcanada as development-only dependencies, giving the project a working formatter and automatic Tailwind class sorting without changing the website's appearance, functionality, or runtime behaviour."

## User Scenarios & Testing

### User Story 1 — Working formatter with automatic Tailwind class sorting (Priority: P1)

A contributor can format a TSX file with the repository's Prettier installation and the official Tailwind CSS plugin sorts Tailwind utility classes in the project's configured order.

**Why this priority**: The requested outcome is a working formatter and automatic class sorting that uses the project's real Tailwind CSS v4 entry point.

**Independent Test**: Format a temporary TSX fixture with deliberately unsorted Tailwind classes; confirm the plugin sorts them with the project configuration, confirm the stylesheet resolves, format again, and confirm no further changes occur before deleting the fixture.

**Acceptance Scenarios**:

1. **Given** a temporary TSX fixture with unsorted Tailwind classes, **When** the repository Prettier command formats it, **Then** the Tailwind classes are reordered using `./app/globals.css` and the project's Tailwind configuration.
2. **Given** the formatted fixture, **When** Prettier formats it a second time, **Then** the file is unchanged.
3. **Given** the minimal Prettier ignore file, **When** Prettier considers lockfile and generated build, coverage or test-output paths, **Then** `pnpm-lock.yaml` and those artifacts are excluded.

---

### User Story 2 — Development-only, surgical setup that preserves the site and governance (Priority: P1)

The repository owner gets exact-pinned formatter packages in development dependencies only, with no change to the website's behaviour, appearance, runtime dependencies or unrelated files, and with all repository QA and approval gates intact.

**Why this priority**: The change is tooling only. It must not alter rendered output, runtime dependencies, protected workflows or repository scope.

**Independent Test**: Inspect the final diff, manifest and lockfile; confirm only requested tooling and required governance artifacts changed, packages are exact development dependencies, frozen install succeeds, and required repository checks are satisfied.

**Acceptance Scenarios**:

1. **Given** the repository's pnpm manifest and lockfile, **When** the dependency change is applied, **Then** `prettier@3.10.3` and `prettier-plugin-tailwindcss@0.8.1` are exact-pinned under `devDependencies`, no production dependency or unnecessary override is added, and `pnpm install --frozen-lockfile` succeeds.
2. **Given** the root Prettier configuration, **When** it is inspected and validated, **Then** single quotes are enabled, `prettier-plugin-tailwindcss` is the last registered plugin, and `tailwindStylesheet` points to the verified Tailwind CSS v4 entry point relative to the configuration file.
3. **Given** the complete pull request, **When** it is reviewed against repository governance, **Then** no existing application file, style, workflow, `AGENTS.md`, `.docs/` reference or unrelated script is changed, and required Spec Kit, QA, Visual QA, protected-file and PR reporting requirements are satisfied.

### Edge Cases

- If either requested version is unavailable, unsuitable or incompatible with its peer requirements against current npm metadata, the work stops and the specific issue is reported instead of substituting another version.
- If `./app/globals.css` is missing or no longer the Tailwind CSS v4 entry point, the configuration must be corrected or the work stopped before relying on it.
- Prettier must resolve `tailwindStylesheet` relative to the root configuration file even when it is invoked from a subdirectory.
- The verification fixture is temporary and must be removed; no existing repository file may be reformatted.
- The Prettier ignore file must stay minimal and must not replace or duplicate the repository's full `.gitignore` policy.
- Package manifest and lockfile are protected files; their change requires the explicit PR declaration and the repository owner's separate approval command.

## Requirements

### Functional Requirements

- **FR-001**: Inspect the current package manifest, lockfile, Tailwind CSS version and CSS entry point before making changes.
- **FR-002**: Verify `prettier@3.10.3` and `prettier-plugin-tailwindcss@0.8.1` against current npm metadata, including peer-dependency and engine compatibility, before installation; stop and report any incompatibility instead of substituting versions.
- **FR-003**: Install both packages as exact-pinned `devDependencies` with the repository's pnpm version, updating `package.json` and `pnpm-lock.yaml` consistently, with no production dependency, unnecessary override or unrelated package.
- **FR-004**: Add a root `.prettierrc.json` with single quotes enabled, `prettier-plugin-tailwindcss` registered last in the plugin array, and `tailwindStylesheet` set to the verified Tailwind CSS v4 entry point `./app/globals.css`, resolved relative to the configuration file.
- **FR-005**: Add a minimal root `.prettierignore` that excludes `pnpm-lock.yaml` and relevant generated build, coverage and test-output artifacts while respecting existing `.gitignore` exclusions and avoiding a redundant oversized list.
- **FR-006**: Verify the real integration with a temporary TSX fixture containing deliberately unsorted Tailwind classes, proving sorting with the project's Tailwind configuration, stylesheet resolution and second-format idempotence; delete the fixture afterwards.
- **FR-007**: Validate the Prettier configuration and lockfile, including frozen install, exact development-only versions and valid configuration JSON.
- **FR-008**: Keep the change surgical: do not format the existing repository, change site code or styles, add CI workflows, Git hooks, editor configuration or unrelated scripts; use the formatter only on files specifically changed for this task when needed.
- **FR-009**: Preserve all existing QA and governance requirements, determine required checks from the repository's actual QA configuration rather than assumptions, and include the required Visual QA triggered by the changed package and configuration files without weakening or bypassing any check.
- **FR-010**: Complete the repository's Spec Kit workflow and required artifacts, keep the change limited to the dependency installation, lockfile, Prettier files and required task/governance artifacts, and submit a regular, non-draft, open and unmerged PR with the required declarations, scope manifest and reporting.

### Key Entities

- **Formatter manifest entry**: exact version and development-only classification for each requested formatter package.
- **Prettier configuration**: root formatting options, plugin registration order and Tailwind stylesheet path.
- **Prettier ignore policy**: minimal exclusions for the lockfile and generated outputs.
- **Temporary verification fixture**: throwaway TSX input used only to prove sorting and idempotence; not committed.

## Success Criteria

### Measurable Outcomes

- **SC-001**: `prettier@3.10.3` and `prettier-plugin-tailwindcss@0.8.1` appear as exact `devDependencies` in `package.json` and in the updated `pnpm-lock.yaml`; `pnpm install --frozen-lockfile` succeeds.
- **SC-002**: `./app/globals.css` exists as the Tailwind CSS v4 entry point, and the root Prettier configuration names it in `tailwindStylesheet` with the Tailwind plugin last.
- **SC-003**: The temporary unsorted-class fixture is sorted by the plugin using the project Tailwind configuration, and a second formatting pass makes no further changes.
- **SC-004**: No application code, CSS, runtime dependency, override, workflow, hook, editor configuration or unrelated repository file is changed.
- **SC-005**: Required local verification and repository checks pass or are accurately reported as pending in CI; Visual QA is explicitly required for the changed package/configuration paths and is not bypassed.
- **SC-006**: The complete, regular, non-draft PR is open and unmerged with exact declared paths, protected-file declaration and all required Spec Kit, QA and Memory Bank reporting.

## Assumptions

- The repository requires Node.js 26.x and pnpm 10.30.3, available through the existing bootstrap scripts.
- `app/globals.css` remains imported by `app/layout.js` and declares Tailwind CSS v4 through `@config "../tailwind.config.js";` and `@import "tailwindcss";`; PostCSS uses `@tailwindcss/postcss`.
- Current npm metadata confirms both requested versions exist and are compatible before installation; other Tailwind Prettier plugin peers are optional.
- Prettier, as the project formatter, reads the root configuration and `.prettierignore`; existing `.gitignore` rules remain respected.
- Visual QA is triggered by the package dependency change and root configuration paths under the repository's fail-closed classifier, and automated Playwright verification remains the repository's browser-evidence authority.
- No existing Prettier configuration, dependency or active task overlaps this work.
