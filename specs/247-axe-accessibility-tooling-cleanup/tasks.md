# Tasks: Dormant Tooling Removal and Automated Accessibility Auditing

**Input**: Design documents from `specs/247-axe-accessibility-tooling-cleanup/`

**Prerequisites**: `spec.md`, `plan.md`, `research.md`

**Tests**: Required — the whole feature is delivered as automated test coverage inside the existing Playwright accessibility suite.

## Phase 1: Audit and reconfirmation

- [X] T001 Reconfirm that none of the fourteen packages has a configuration file, npm script, workflow step or source import in the current tree.
- [X] T002 Record the removed direct dependencies, their exclusive transitive branches and the shared packages that must remain.
- [X] T003 Confirm `@axe-core/playwright` compatibility with the installed `@playwright/test` 1.65.1 and its single `axe-core` dependency.
- [X] T004 Confirm the existing accessibility suite is already discovered and shard-planned, so no new spec file, shard weight or workflow step is needed.

## Phase 2: Dependency cleanup

- [X] T010 Remove the fourteen devDependencies from `package.json` and add `@axe-core/playwright`.
- [X] T011 Regenerate `pnpm-lock.yaml` with Node.js 26.13.1 and pnpm 10.30.3.
- [X] T012 Verify the removed names and their exclusive branches are absent while shared packages remain.
- [X] T013 Verify `pnpm install --frozen-lockfile` succeeds without further lockfile change.

## Phase 3: Accessibility audit

- [X] T020 Add the WCAG 2.2 A/AA tag set and the single documented third-party exclusion to `tests/visual/mobile-accessibility.spec.ts`.
- [X] T021 Add the actionable failure formatter (route, project, rule, impact, target, detail, guidance).
- [X] T022 Add the scan test covering all six audited routes, reusing the existing route loader.
- [X] T023 Preserve every existing manual accessibility assertion unchanged.

## Phase 4: Remediation

- [X] T030 Run the accessibility suite in the `desktop`, `mobile-390` and `mobile-412` projects.
- [X] T031 Correct every application-owned violation at its source; do not disable rules or add blanket exclusions.
- [X] T032 Re-run until all eighteen route/project scans are clean.

## Phase 5: Verification

- [X] T040 Run `tsc --noEmit`.
- [X] T041 Run the full Vitest suite.
- [X] T042 Run the Python checker suites and the Spec Kit gate.
- [X] T043 Run the production build and measure `.next` + `public`; confirm strictly below 495 MiB.
- [X] T044 Run `./freebuff-verify.sh` end to end.
- [X] T045 Review the complete diff against every applicable checker requirement in `PR_SUBMISSION.md`.

## Phase 6: Records and release

- [X] T050 Update `.specify/feature.json` and the four core Memory Bank files, including the superseded earlier owner decision.
- [X] T060 Open one regular, non-draft pull request against `main` and leave it open and unmerged.
