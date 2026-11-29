# Tasks: Remove Declared-but-Unused Direct Dependencies

**Feature**: `specs/238-unused-dependency-removal` | **Branch**: `freebuff/79d97c8c051f4edad056a7f3`

**Input**: `spec.md`, `plan.md`

## Phase 1: Setup

- [X] T001 Provision the pinned toolchain with `bash scripts/bootstrap-pnpm.sh` and record pnpm 10.30.3 on Node.js 26.13.0.
- [X] T002 Confirm the worktree is clean and the branch is `freebuff/79d97c8c051f4edad056a7f3` with no other task in flight.
- [X] T003 Record the base-revision compiled-CSS byte total and, after the OpenNext build, compare it with the post-change total (FR-007).

## Phase 2: Foundational — per-candidate evidence

- [X] T004 [US1] Search the repository for static imports, `import()` and `require()` of all seventeen candidates; confirm no consumer exists outside manifests, lockfile, historical specs, Memory Bank and one negative-assertion test.
- [X] T005 [US1] Confirm `@sentry/nextjs` has no configuration surface: no `sentry.*.config.*`, no `instrumentation.*`, no `withSentryConfig()`, no `SENTRY_*` variable, no workflow upload step.
- [X] T006 [US3] Confirm `tailwind.config.js` (`plugins: []`) and `postcss.config.cjs` (only `@tailwindcss/postcss`) consume none of the candidates.
- [X] T007 [US3] Confirm `cssnano`'s lockfile role as a webpack peer suffix and record why it is retained.
- [X] T008 [US3] Confirm `glob@14.0.6` and `axe-core` survive transitively through `@opennextjs/cloudflare` and `eslint-plugin-jsx-a11y` respectively.

## Phase 3: User Story 1 — remove the unused declarations (P1)

**Goal**: seventeen unused direct dependencies stop being declared.

**Independent test**: repository search plus frozen install plus type check plus full unit suite plus build.

- [X] T009 [US1] Remove the seventeen specifiers from `pnpm.overrides`-adjacent manifest sections: `dependencies` (`lucide-react`, `html2canvas`) and `devDependencies` (`@sentry/nextjs`, `react-hook-form`, `@hookform/resolvers`, `zod`, `sonner`, `lodash`, `date-fns`, `zxcvbn`, `dompurify`, `glob`, `dotenv`, `clsx-tailwind-merge`, `tailwind-merge`, `axe-core`, `@axe-core/react`), preserving order and every surviving entry.
- [X] T010 [US1] Regenerate `pnpm-lock.yaml` with `pnpm install` on the pinned toolchain; never hand-edit it.
- [X] T011 [US1] Review the lockfile diff at package-snapshot level: removals only, no version change to a surviving package, peer-suffix churn identified separately.

## Phase 4: User Story 2 — remove the orphaned configuration (P1)

**Goal**: the repository stops configuring a package it no longer installs.

- [X] T012 [US2] Remove `@sentry/cli` from `pnpm.onlyBuiltDependencies`, keeping `esbuild`, `playwright-chromium` and `workerd`.
- [X] T013 [US2] Confirm `pnpm.overrides` still contains exactly the three undici security floors and that no other configuration changed.

## Phase 5: User Story 3 — prove nothing needed was removed (P1)

**Goal**: the application, the deployment and every repository check are unaffected.

- [X] T014 [US3] Run `pnpm install --frozen-lockfile`; confirm no lockfile drift.
- [X] T015 [US3] Run `pnpm exec tsc --noEmit`.
- [X] T016 [US3] Run `pnpm run test`; confirm the dependency-management, undici-override, Playwright-alignment, reveal-polish and governance suites pass unchanged.
- [X] T017 [US3] Run `pnpm run build`; measure `.next` + `public` in bytes and confirm strictly below 495 MiB.
- [X] T018 [US3] Run `pnpm exec opennextjs-cloudflare build` and `pnpm exec wrangler build --config ./wrangler.jsonc`; confirm worker, assets and compiled Tailwind CSS.
- [X] T019 [US3] Run `./freebuff-verify.sh` end to end and record every step's result.

## Phase 6: Documentation and handoff

- [X] T020 Update the Memory Bank with the durable milestone only.
- [X] T021 Prepare the PR body per `PR_SUBMISSION.md`, including the pre-submission declaration, QA scope JSON, protected-file authorization declaration, Spec Kit and Library reporting, and local verification results.
- [X] T022 Commit, push the branch and open one regular, non-draft PR for owner review.

## Dependencies and order

`T001–T003` (setup and baseline) → `T004–T008` (evidence) → `T009–T011` (removal and lockfile) → `T012–T013` (orphaned configuration) → `T014–T019` (verification) → `T020–T022` (handoff). No task may be reordered ahead of the evidence phase: a removal without its proof is out of scope.
