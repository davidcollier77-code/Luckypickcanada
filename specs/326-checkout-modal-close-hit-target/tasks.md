# Tasks: Checkout Modal Close Button Hit Target

**Input**: [spec.md](spec.md) and [plan.md](plan.md)

## Phase 1: Inspect

- [X] T001 Confirm the shared modal markup, close-button size rule, kicker stacking level, current Playwright dialog test and visual impact mapping.

## Phase 2: Implement

- [X] T002 Raise the existing close button above the modal kicker in `themes/default/homepage.css` without changing its appearance or dimensions.
- [X] T003 Extend the existing checkout dialog Playwright test to verify the centre point belongs to the close button, close it, and reopen it before the existing keyboard checks.

## Phase 3: Verification

- [ ] T004 Run the existing Visual QA browser suite and required application checks against the PR's exact head; record the GitHub results before merge.
- [ ] T005 Confirm the consolidated six-category PR report is current for the final PR head.

## Scope

No privacy-policy edit, checkout or payment-flow change, global stylesheet change, visual baseline update, dependency change or redesign.
