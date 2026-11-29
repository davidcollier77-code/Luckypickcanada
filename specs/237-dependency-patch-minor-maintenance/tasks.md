# Tasks: Justified Patch and Minor Dependency Maintenance

**Input**: Design documents from `specs/237-dependency-patch-minor-maintenance/`

**Prerequisites**: `spec.md`, `plan.md`, `research.md`

**Tests**: No new test files. The existing full unit suite, type check, dependency-management guard and build are the verification.

## Phase 1: Audit

- [X] T001 Read `AGENTS.md`, `PR_SUBMISSION.md`, the four Memory Bank files, the protected-file list and `.github/dependabot.yml`.
- [X] T002 Read the live npm registry document for each of the eight targets: dist-tags, version list, publish times, pre-releases and peers.
- [X] T003 Read upstream release notes for `dompurify`, `sharp`, `vitest`, `resend`.
- [X] T004 Query OSV for the installed and target version of every package; record 0 advisories for all 16 version queries.
- [X] T005 Confirm no downgrade and no major change is possible from the selected targets; record the decision in `research.md`.
- [X] T006 Reassess the five deferred major upgrades and the two GitHub Actions majors; record evidence and a recommendation.
- [X] T007 Confirm the `@sentry/nextjs` integration gap and the inert lint toolchain with repository-wide searches.
- [X] T008 Confirm the monitoring position: Dependabot configuration, 0 open alerts, the only open PR, and that no dist-tag lag reproduces.

## Phase 2: Implementation

- [X] T009 [US1] Update the eight specifiers in `package.json`; change nothing else in the manifest.
- [X] T010 [US1] Regenerate `pnpm-lock.yaml` with `pnpm install` on Node.js 26.13.0 / pnpm 10.30.3. No hand edits.
- [X] T011 [US1] Compare lockfile package snapshots with the base revision: added and removed sets contain only the targets, `@vitest/*` siblings, `@img/sharp-*` platform packages and one now-unused `semver@7.8.5`.
- [X] T012 [US2] Confirm the rest of the lockfile diff is peer-suffix rewriting caused by `@types/node` and `vitest`.
- [X] T013 [US3] Confirm `next`, `react`, `react-dom`, `@opennextjs/cloudflare`, `wrangler`, `three`, `gsap`, `stripe`, `@marsidev/react-turnstile`, `packageManager`, `engines`, `pnpm.overrides` and `pnpm.onlyBuiltDependencies` are unchanged.

## Phase 3: Verification

- [X] T014 Frozen-install consistency: the lockfile produced by `pnpm install` is the installed tree; no drift on re-install.
- [X] T015 `pnpm exec tsc --noEmit` — exit 0.
- [X] T016 `pnpm run test` — full unit suite passes (114 files, 0 failures).
- [X] T017 `pnpm run build` — succeeds.
- [X] T018 Measure a clean production build (`rm -rf .next` first): 426,875,506 bytes (407.10 MiB) for `.next` + `public`, strictly below 495 MiB. The earlier 448.81 MiB reading was the same build plus a 329.77 MiB webpack filesystem cache accumulated by the preceding build, not extra output.
- [X] T019 Spec Kit gate, Spec Kit gate suite, Python checker suites and documentation-refresh regressions all pass.
- [X] T020 Run the dependency-management guard explicitly (full suite includes it): overrides, Cloudflare pins, `glob`/`minimatch`/`brace-expansion` floors and Vitest internals all still hold.
- [X] T021 Record that both Playwright shards, DevSkim/CodeQL and the OpenNext artifact build are `PENDING — runs after PR creation`.

## Phase 4: Release boundary

- [X] T022 Open one regular, non-draft pull request against `main`, separate from the Actions-pinning PR, declaring the protected-file authorization this task carries, and leave it open and unmerged.
- [X] T023 Report the Sentry, lint-toolchain, monitoring and major-version findings separately without implementing any of them.

## Phase 5: Review follow-up

- [X] T024 Address Graphite's inline finding (`package.json:21`): move `eslint` from `dependencies` to `devDependencies` without changing its version, regenerate the lockfile so only the importer entry moves, and confirm `pnpm list --prod --depth 0` no longer lists it.
- [X] T025 Re-verify under the installed Vitest 5.1.2, after Pullfrog noted the earlier local install reported 5.1.1: frozen install clean, dependency-management guard 12/12, `tsc --noEmit` exit 0, full suite 1303/1303 with `vitest/5.1.2`.
