# Feature Specification: Checkout Modal Close Button Hit Target

**Feature Branch**: `326-checkout-modal-close-hit-target`

**Created**: 2026-12-20

**Status**: Ready for implementation review

**Input**: User request to fix the mobile checkout modal close button without adding complexity or changing the design.

## User Scenarios & Testing

### User Story 1 - Close a modal with one tap (Priority: P1)

A visitor viewing the Lucky Reveal or tip modal on a phone can tap the visible close button and dismiss the modal normally.

**Why this priority**: A close control that cannot receive a tap blocks an expected way to leave the dialog.

**Independent Test**: Open the dialog at a phone-sized viewport, tap the centre of the close button, and confirm the dialog closes.

**Acceptance Scenarios**:

1. **Given** a checkout modal is open on a phone, **When** the visitor taps the centre of its close button, **Then** the modal closes.
2. **Given** a checkout modal is open, **When** the visitor uses the keyboard, **Then** the existing focus containment, Escape dismissal and opener-focus restoration continue to work.

## Edge Cases

- The close button must remain a usable 44 × 44 px target.
- The fix must not cover the dialog title, alter the modal layout, or change desktop appearance.

## Requirements

### Functional Requirements

- **FR-001**: The visible close control MUST receive pointer input at its centre when the modal is open.
- **FR-002**: Closing the modal MUST retain the existing dismissal and focus-restoration behaviour.
- **FR-003**: The close target MUST remain at least 44 × 44 px.

## Success Criteria

- **SC-001**: The existing browser test confirms a centre-point hit on the close button and a successful click in the desktop, mobile-390 and mobile-412 projects.
- **SC-002**: The existing 44 × 44 px, focus-trap and Escape assertions continue to pass.

## Assumptions

- The existing shared checkout modal and focus-trap behaviour are correct; only the overlapping hit target needs correction.
- No privacy-policy wording, checkout flow, payment behaviour or visual redesign is part of this task.
