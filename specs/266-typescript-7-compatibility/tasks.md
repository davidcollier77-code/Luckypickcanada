# Tasks: TypeScript 7 Lucky Meter Compatibility

**Input**: Design documents from `specs/266-typescript-7-compatibility/`

**Prerequisites**: plan.md, spec.md

## Phase 1 — Inspect and identify

- [x] T001 Inspect PR #2121's current TypeScript errors, the two helper contracts and the installed Motion public type exports.
- [x] T002 Confirm the fix can remain type-only and does not require changing DailyResonance.tsx, application dependencies or runtime behaviour.

## Phase 2 — Implement the type contracts

- [x] T003 Add explicit seasonal colour and season-record JSDoc typedefs, keep the legacy texture highlight optional, and type the SEASONS collection and both date-based season resolver return values.
- [x] T004 Replace the generic meterEntrance return annotation with the public MotionProps subset for initial, animate and transition.
- [x] T005 Add this feature's specification, implementation plan and task list.

## Phase 3 — Verification

- [ ] T006 Run pnpm exec tsc --noEmit with TypeScript 7.0.2 in the repository's Node 26 environment; confirm the 11 reported errors are resolved.
- [ ] T007 Complete Application Verification, including the full Vitest suite and the TypeScript check.
- [ ] T008 Complete the production Next.js/OpenNext build and confirm output is strictly below 495 MiB.
- [ ] T009 Complete required Playwright Visual QA against existing baselines; confirm no baseline changes are needed.
- [ ] T010 Review the current-head six-category PR Verification Report and provide the owner with any current scope/protected-file approval commands.

## Verification Notes

The source and Spec Kit edits were prepared through GitHub's repository API after read-only inspection. ChatGPT's prescribed startup preflight ran. The local Node-dependent type check, test suite, production build and local size measurement were not run because this workspace does not meet the repository's mandatory Node.js 26 execution requirement. GitHub Actions is the authoritative verification path for this PR.
