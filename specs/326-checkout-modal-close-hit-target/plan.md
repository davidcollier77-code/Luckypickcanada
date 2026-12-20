# Implementation Plan: Checkout Modal Close Button Hit Target

**Branch**: `chatgpt/326-checkout-modal-close-hit-target` | **Date**: 2026-12-20 | **Spec**: [spec.md](spec.md)

**Input**: `specs/326-checkout-modal-close-hit-target/spec.md`

## Summary

Make the existing checkout close button the topmost hit target above the modal kicker. Add one assertion to the existing dialog browser test to verify the button centre is hit-testable and closes the dialog. Preserve the current dimensions, styling, modal content and keyboard behaviour.

## Technical Context

- **Language/Version**: CSS and TypeScript; repository runtime is Node.js 26.x.
- **Primary Dependencies**: Existing Next.js application and Playwright Test; no dependency changes.
- **Storage**: None.
- **Testing**: Existing `tests/visual/button-experience.spec.ts`, run by the existing desktop, mobile-390 and mobile-412 projects.
- **Target Platform**: Responsive web browsers.
- **Project Type**: Next.js App Router website.
- **Performance Goals**: No runtime or performance change.
- **Constraints**: Preserve the 44 × 44 px close target, focus trap, Escape handling and opener restoration. Keep the diff to the modal theme rule, its existing browser test and these Spec Kit artifacts.

## Constitution Check

- **Single source of truth**: current `AGENTS.md` and repository workflows reviewed; no governance files change.
- **Verify before acting**: the modal markup, theme stacking rules, existing browser test and impact map were checked on current `main`.
- **Required sequence**: specify → plan → tasks → implement.
- **Protected systems**: no payment processing, authentication, database, deployment, secrets or protected files are changed.
- **Resource constraints**: no assets or dependencies are added; no build output is generated in the task branch.

## Project Structure

- `themes/default/homepage.css`: existing checkout modal close-button stacking rule.
- `tests/visual/button-experience.spec.ts`: existing dialog focus and hit-target regression test.
- `specs/326-checkout-modal-close-hit-target/`: specification, plan and task record.

**Structure Decision**: Modify the existing theme rule and extend the existing Playwright test; introduce no new application component, helper, dependency or test harness.

## Complexity Tracking

No constitution violations or additional architecture are introduced.
