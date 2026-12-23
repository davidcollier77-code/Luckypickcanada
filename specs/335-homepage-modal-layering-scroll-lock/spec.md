# Feature Specification: Homepage modal layering and shared scroll lock

**Feature Branch**: `freebuff/c4363a2aa8232ede42b019fd`

**Created**: 2026-12-23

**Status**: Implemented

**Input**: Owner request to resolve confirmed audit defects D1 (homepage checkout modal trapped below the hero stacking context) and D3 (missing background scroll lock on the homepage checkout modal and paid reveal popup), while preserving the existing purchasing and paid-reveal experiences.

## Scope and context

The homepage overlay audit confirmed two defects:

- **D1**: `CheckoutModal` rendered inline inside `.lucky-site-shell`. That shell uses `isolation: isolate` and `.homepage-experience` uses `overflow: hidden`, so the fixed `.checkout-modal-backdrop` (`z-index: 31`) was trapped below the homepage hero's sibling stacking layer. After opening the dialog, pressing Home scrolled the hero above the dialog; a real click aimed at the covered Gift Reveal radio changed the selection behind the visible dialog, and a hidden close click closed it.
- **D3**: Neither `CheckoutModal` nor `LuckyRevealPopup` locked background scrolling. Wheel, keyboard, and mobile touch input moved the homepage behind both dialogs.

This task resolves only D1 and D3. It follows the established paid-reveal portal approach for `CheckoutModal` and adds one shared, reference-counted background scroll lock for both homepage modals. It preserves checkout appearance, controls, validation, selection, focus management, close behaviour, pricing, payment and verification routes, reveal data, artwork, animations, audio, sharing, downloads, and unrelated overlays.

**Out of scope (separate owner follow-ups):** D2 (paid-reveal focus trap, background inert, and focus restoration) and D4 (pinning the checkout close control while a tall form scrolls). Neither is implemented here.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Checkout dialog stays above the homepage (Priority: P1)

A visitor opens Choose Your Reveal, Gift Reveal, Personal Reveal, or the Tip Jar on the homepage. The checkout dialog paints above the hero, header, and navigation at desktop and mobile sizes, and those layers cannot cover the dialog or receive its pointer input.

**Why this priority**: A covered purchase dialog blocks selection and dismissal and can route clicks to hidden page elements.

**Independent Test**: Open the checkout dialog at 1280x720 and 360x780, inspect which element paints on top at the dialog, close button, and header, attempt background scrolling, and use the dialog controls.

**Acceptance Scenarios**:

1. **Given** the homepage at 1280x720 or 360x780, **When** the visitor opens the checkout dialog, **Then** its backdrop is a direct child of `document.body`, is not inside `.lucky-site-shell`, and paints above the header at the close button, dialog centre, and viewport header point.
2. **Given** the checkout dialog is open, **When** the visitor attempts background scrolling, **Then** the hero and header never paint above the dialog and the close control still receives real pointer input.
3. **Given** the checkout dialog is portaled, **When** the visitor focuses a field, **Then** the existing shell input focus ring and transition styling still apply.

### User Story 2 - Background scrolling is locked while either modal is open (Priority: P1)

While the checkout dialog or the paid reveal is open, the homepage behind it cannot scroll from wheel, keyboard, or mobile touch input, while content inside the modal still scrolls independently. Closing or unmounting the modal restores the exact previous document overflow styles and scroll position.

**Why this priority**: The page must stay in place behind a modal, and modal content must remain usable on tall forms.

**Independent Test**: Open each modal at 1280x720 and 360x780, record the scroll position, attempt wheel, keyboard, and touch scrolling on the backdrop and at the dialog boundary, scroll the dialog body itself, close the modal, and compare document styles and scroll position.

**Acceptance Scenarios**:

1. **Given** either homepage modal is open, **When** the visitor uses wheel, PageDown, End, Home, or touch swipes on the backdrop or at the modal's scroll boundary, **Then** the document scroll position does not change.
2. **Given** the long Gift Reveal checkout form or the paid reveal body is taller than its dialog, **When** the visitor scrolls inside the dialog, **Then** the dialog content scrolls while the document stays put.
3. **Given** the checkout dialog was opened while the document had previous inline overflow values and a scroll position, **When** the dialog closes, **Then** the exact previous inline overflow, overscroll, padding, and scroll position are restored.
4. **Given** two locks overlap or one modal unmounts unexpectedly, **When** one lock is released, **Then** the page stays locked until the last lock is released; duplicate release calls are harmless.
5. **Given** the modal closes and the lock releases, **When** the visitor scrolls the homepage again, **Then** normal scrolling works.

### User Story 3 - Purchasing and paid-reveal experiences are preserved (Priority: P1)

Existing checkout selections, payloads, focus containment, Escape/close behaviour, and the paid reveal's presentation, inner scroll, and close button continue to work after the layering and scroll-lock changes.

**Why this priority**: The defects affect purchase and paid-reveal surfaces that must keep their exact behaviour.

**Independent Test**: Run the focused Vitest and Playwright regression coverage and existing selection/focus tests.

**Acceptance Scenarios**:

1. **Given** the checkout dialog is open, **When** the visitor selects options, tabs through controls, presses Escape, or closes by button, **Then** focus stays contained, the opener regains focus, and all existing selections and posted payloads are unchanged.
2. **Given** a successful paid return, **When** the paid reveal opens, **Then** it still portals to `document.body`, displays its content, scrolls internally, closes by its close button, and cleans up its scroll lock.
3. **Given** the task's protected boundaries, **When** the diff is reviewed, **Then** pricing, Stripe checkout, verification, reveal data, artwork, animations, celebration effects, audio, sharing, downloads, and unrelated overlays are unchanged.

### Edge Cases

- React mounts the modal before `document.body` is available on the server. Both modals render only after a mount effect enables the portal, and the checkout focus trap and scroll lock activate only after the portal is mounted.
- Scroll-lock release is idempotent and reference-counted; a second modal or a duplicate cleanup cannot unlock the page while another lock is held.
- A browser that moves the scroll offset while locked has the saved offset restored when the final lock releases.
- Locking hides the desktop scrollbar; body padding compensation prevents a sideways layout shift and is restored exactly.
- Inline document styles may set only one overflow or overscroll longhand, use `!important` priorities, or contain unrelated declarations. The lock must restore each affected longhand value and priority independently, re-remove unset axes, and leave unrelated inline changes untouched.
- The checkout modal no longer inherits `.lucky-site-shell` form rules; its input transition and focus ring rules are explicitly included for `.checkout-modal`.
- D2 and D4 remain open: the paid reveal does not add a focus trap, and the checkout close control still scrolls with a tall form. The new checkout tests scroll the dialog back to its top before asserting the close control's hit target.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: `CheckoutModal` MUST render its backdrop and dialog through `createPortal(..., document.body)` after mount, so the modal is in the root stacking context and not a descendant of `.lucky-site-shell`.
- **FR-002**: Existing checkout DOM structure, class names, copy, controls, validation, selection logic, pricing, form action, and submitted payload MUST remain unchanged by the portal.
- **FR-003**: The existing checkout focus trap, initial focus, Escape dismissal, backdrop dismissal, close control, and opener focus restoration MUST continue to work after the portal.
- **FR-004**: CSS rules that depended on `.lucky-site-shell` ancestry for checkout form fields MUST still apply to the portaled `.checkout-modal`; the stale checkout exception in the `.homepage-experience` direct-child rule MUST be removed.
- **FR-005**: A shared background scroll-lock mechanism MUST lock document scrolling while either `CheckoutModal` or `LuckyRevealPopup` is open, without blocking scrolling inside either dialog.
- **FR-006**: The scroll lock MUST restore the exact previous inline document overflow, overscroll, and padding styles and the previous scroll position when the modal closes or unmounts. Each affected longhand value and priority MUST be restored independently, unset axes MUST stay absent, and unrelated inline changes made while locked MUST remain. Scroll-position correction MUST be instantaneous so the site's `scroll-behavior: smooth` cannot animate it.
- **FR-007**: Scroll-lock release MUST be idempotent and reference-counted so overlapping modals cannot unlock the page while another modal remains open; repeated open/close cycles and unexpected unmounts MUST clean up safely.
- **FR-008**: Paid reveal presentation, artwork, animations, celebration effects, audio, results, stored reading data, sharing, download, payment, verification, and close/URL-cleanup flow MUST remain unchanged, apart from using the shared scroll lock.
- **FR-009**: Focused Playwright regression tests MUST cover 1280x720 and 360x780: checkout layering above the hero after background scroll attempts, visible/clickable/functional checkout controls for Personal Reveal, Gift Reveal, and Tip Jar flows, long-form independent scrolling, background scroll prevention for both modals, exact style and scroll restoration after close, paid reveal open/display/close compared against a known nonzero pre-open scroll position, and preserved focus management and form styling.
- **FR-010**: Focused Vitest tests MUST cover exact style restoration, scroll-position restoration, overlapping lock reference counting, duplicate release calls, repeated cycles, hook cleanup, and unexpected unmounts.
- **FR-011**: D2 (paid-reveal focus containment) and D4 (pinned mobile checkout close button) MUST NOT be implemented in this task and remain documented follow-ups.
- **FR-012**: No modal framework, dependency, pricing change, payment flow change, or unrelated refactoring may be introduced; the production build MUST remain strictly below 495 MiB.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: At 1280x720 and 360x780, the checkout backdrop's parent is `document.body`, `closest('.lucky-site-shell')` is null, and the topmost element at the close button, dialog centre, and header point belongs to the modal after background scroll attempts.
- **SC-002**: At both viewports, wheel, keyboard, and mobile touch scrolling attempts leave `window.scrollY` unchanged while either modal is open; the long Gift Reveal form scrolls its own `scrollTop` independently.
- **SC-003**: After closing each modal, root and body inline overflow values match their pre-lock values and the saved scroll position is restored; normal scrolling works after close.
- **SC-004**: Two overlapping locks keep the document locked until both release, duplicate release calls have no effect, and an unmounted modal releases its lock safely.
- **SC-005**: Existing checkout selection, keyboard, focus, and paid-reveal tests continue to pass alongside the new regression tests.
- **SC-006**: The focused Playwright suite passes at 1280x720 and 360x780; focused Vitest and TypeScript checks pass; `./freebuff-verify.sh --pre-submit` passes.

## Assumptions

- The existing `CheckoutModal` and `LuckyRevealPopup` components are the only homepage modals in scope.
- The repo's existing paid reveal portal is the reference approach for moving `CheckoutModal` to the root stacking context.
- D2 and D4 require separate owner authorization and PRs; this task documents them but does not change them.
