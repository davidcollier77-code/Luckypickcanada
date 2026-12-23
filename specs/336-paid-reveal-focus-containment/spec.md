# Feature Specification: Paid reveal focus containment, inert background and focus restoration

**Feature Branch**: `d2-paid-reveal-focus-containment`

**Created**: 2026-12-23

**Status**: Implemented

**Input**: Owner request to complete audit defect D2 only: make the paid Lucky Reveal a fully accessible modal dialog with keyboard focus containment, background inert behaviour, Escape dismissal and focus restoration, without changing the existing paid-reveal experience or touching D4.

## Scope and context

The homepage and `/reveal/[revealId]` render the paid Lucky Reveal with `app/lucky-reveal-popup.js`. The popup already portals to `document.body`, uses the shared document scroll lock, exposes `role="dialog"`, `aria-modal="true"` and a labelled heading, and closes through its Close button. It still lacks keyboard focus containment and background inert handling: Tab and Shift+Tab can move focus into the page behind it, programmatic focus can leave it, a native `autoFocus` and a separate window-level Escape listener compete with the dialog lifecycle, and focus is not explicitly restored after close.

This task resolves only D2. It reuses the existing shared `useFocusTrap` implementation in `app/lib/focus-trap.js`, adds a connected return target from the homepage opener control and an explicit `#main-content` fallback, and extends source, component and browser regression coverage. It preserves the existing portal, scroll lock, dialog semantics, close control, close flow, reveal data, artwork, animations, celebration effects, audio, sharing, downloads, payment and verification behaviour.

**Out of scope (separate follow-up):** D4 (pinning the mobile checkout close button while a tall checkout form scrolls). Checkout layout and styling, `app/checkout-modal.jsx`, `app/lib/scroll-lock.js`, pricing, the CAD $1.00 Personal Reveal, the CAD $1.99 Gift Reveal, Stripe, payment verification and purchase logic are not changed.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - The paid reveal contains keyboard and programmatic focus (Priority: P1)

A visitor receives the paid Lucky Reveal on the homepage or on `/reveal/[revealId]`. Focus starts on the Close button, Tab and Shift+Tab cycle only through controls inside the dialog, and an attempt to move focus outside returns focus to the dialog. The page behind the dialog, including the main content and the `.skip-link`, is inert.

**Why this priority**: Without containment, keyboard and assistive-technology visitors can leave the modal and interact with obscured or inert background content.

**Independent Test**: Open the mocked paid-return reveal at 1280x720 and 360x780, inspect the dialog role and name, verify initial focus, press Tab and Shift+Tab repeatedly, attempt programmatic focus on background controls and check the inert state of the main content and skip link.

**Acceptance Scenarios**:

1. **Given** a verified paid reveal opens on the homepage or `/reveal/[revealId]`, **When** the portal is mounted and the reveal data exists, **Then** the dialog exposes `role="dialog"`, `aria-modal="true"` and its labelled heading, and the Close button receives initial focus.
2. **Given** the paid reveal is open, **When** the visitor presses Tab or Shift+Tab through every control, **Then** focus wraps within the dialog and never moves to the background, `.skip-link` or browser chrome controls outside the trapped order, and a wrapped focus target is brought into view inside the reveal body without moving the locked page.
3. **Given** the paid reveal is open, **When** a script tries to focus a background control, **Then** focus remains on a control inside the dialog.
4. **Given** the paid reveal is open, **When** the background is inspected, **Then** `#main-content` and the first-in-body `.skip-link` are inert, and any region that was already inert before opening stays inert.

### User Story 2 - Escape dismissal and focus restoration are reliable (Priority: P1)

Pressing Escape closes the paid reveal through one Escape handler. Focus returns to the connected Lucky Reveal opener control on the homepage, or to `#main-content` when an explicit return target is unavailable or disconnected. Background inert state and the document scroll lock are restored on close or unexpected unmount.

**Why this priority**: Focus must return to a meaningful control, and the page must become usable again without leaving stale inert or scroll-lock state behind.

**Independent Test**: Open the mocked paid reveal, press Escape once, verify the dialog is gone, focus is on the connected opener or fallback, main and skip link are interactive again and document scrolling resumes. Repeat after removing the explicit target and after an unexpected unmount in component tests.

**Acceptance Scenarios**:

1. **Given** the paid reveal is open, **When** the visitor presses Escape, **Then** the close handler runs exactly once and the dialog closes.
2. **Given** the paid reveal opened on the homepage, **When** it closes, **Then** focus returns to the connected **Choose Your Reveal** opener control without moving the restored page scroll position.
3. **Given** an explicit return target is unavailable or disconnected (at open or before close), **When** the paid reveal closes, **Then** focus returns to the existing `#main-content` element (`tabIndex={-1}` in `app/layout.js`).
4. **Given** a region was already inert before the reveal opened, **When** the reveal closes or unexpectedly unmounts, **Then** that region remains inert while every newly inert region returns to its exact prior state, focus is restored, and no Escape listener or focus trap cleanup remains.
5. **Given** the visitor closes the reveal on `/reveal/[revealId]`, **When** the close handler runs, **Then** the existing full navigation back to the homepage still completes and focus restoration does not block or delay it.

### User Story 3 - Existing paid-reveal, checkout and navigation behaviour is preserved (Priority: P1)

The paid reveal keeps its current `document.body` portal, background scroll lock, visual presentation, inner scrolling, close button, audio, celebration, share and download behaviour. The checkout modal, pricing, payment routes and unrelated overlays are unchanged.

**Why this priority**: D2 is an accessibility correction, not a redesign of the paid-reveal or purchase experience.

**Independent Test**: Run the focused Vitest and full relevant paid-reveal Playwright coverage, inspect the diff and confirm only the paid reveal, its homepage wiring, the shared focus-trap fallback (only if an actual defect is proven), its tests and its Spec Kit/Memory Bank records changed.

**Acceptance Scenarios**:

1. **Given** the paid reveal opens from the mocked paid-return flow, **When** the visitor reads and scrolls the reveal, **Then** the reveal content, inner scroll, Close button and share controls are unchanged and the document remains behind the scroll lock.
2. **Given** the implementation diff is reviewed, **When** changed files are inspected, **Then** D4, `app/checkout-modal.jsx`, checkout styles, `app/lib/scroll-lock.js`, pricing, payment verification, reveal data, artwork, animations, audio, sharing and downloads are untouched.
3. **Given** the source guard is inspected, **When** `app/lucky-reveal-popup.js` is checked, **Then** it no longer uses native `autoFocus` or a custom window-level Escape listener, and it delegates focus containment and Escape handling to `useFocusTrap`.

### Edge Cases

- React renders the portal only after mount. The focus trap must activate only when the reveal is open, reveal data exists and the portal is mounted, and must not call focus APIs before the dialog exists.
- The homepage paid-return flow opens the reveal automatically after `/api/verify-session`; the connected opener control is the existing **Choose Your Reveal** button in `#personalized`, not an element that was dismissed or unmounted.
- `/reveal/[revealId]` has no homepage opener rendered in the page; it relies on the `#main-content` fallback and its close handler performs a full navigation to `/`.
- An explicit return target can be unavailable (`null`) or disconnected from the document. The fallback must be used instead of silently losing focus.
- A sibling region may already be inert before the dialog opens; the exact prior inert state must survive opening, close and unexpected unmount.
- Repeated Escape presses or a duplicate old window listener must not invoke the close handler twice. The shared trap is the single Escape owner.
- No backdrop dismissal is introduced; the existing Close button and Escape dismissal policies remain.
- The existing document scroll lock and its exact restoration must continue to work alongside the focus trap.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: `app/lucky-reveal-popup.js` MUST reuse `useFocusTrap` from `app/lib/focus-trap.js` with a dialog ref, a Close-button initial-focus ref, `returnFocusRef`/`returnFocusElement` support and `onEscape: closeReveal`. The trap MUST activate only when the reveal is open, reveal data exists and the body portal is mounted.
- **FR-002**: Native `autoFocus` and the duplicate custom window-level Escape listener MUST be removed from `app/lucky-reveal-popup.js`; the shared focus trap MUST be the single owner of focus containment, background inert handling and Escape handling.
- **FR-003**: The existing `document.body` portal, document scroll lock, `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, labelled heading, Close button behaviour and absence of backdrop dismissal MUST be preserved.
- **FR-004**: `app/homepage/HomePage.js` MUST provide a ref for the existing **Choose Your Reveal** opener control and pass it to the paid reveal popup through the existing `returnFocusRef` API. The `#main-content` element MUST be the fallback return target when the explicit target is unavailable or disconnected, including when it disconnects while the reveal is open.
- **FR-005**: The shared focus trap MUST keep focus inside the dialog for Tab, Shift+Tab and programmatic focus attempts, and bring a wrapped or redirected focus target into view within the dialog's own scrollable region without moving the locked page.
- **FR-006**: The shared focus trap MUST make both `#main-content` and the `.skip-link` inert while the paid reveal is open, preserve regions that were already inert, and restore the exact prior inert state when the dialog closes or unexpectedly unmounts.
- **FR-007**: `app/lib/focus-trap.js` SHOULD remain unchanged unless a regression test establishes an actual defect in its return-target handling; any justified change MUST be minimal and covered by a regression test.
- **FR-008**: `__tests__/lucky-reveal-followup.test.js` MUST replace its `autoFocus` and custom Escape expectations with the new focus-trap contract while retaining the existing visual, styling, close-button and presentation checks.
- **FR-009**: New `__tests__/components/LuckyRevealPopup.test.jsx` MUST cover initial focus on Close, Tab and Shift+Tab wrapping, main and skip-link inert state, single-invocation Escape close handling, supplied-target focus restoration, `#main-content` fallback restoration, pre-existing inert restoration and cleanup after unexpected unmount.
- **FR-010**: `tests/visual/lucky-reveal-selection.spec.ts` MUST extend the existing mocked paid-return flow at both 1280x720 and 360x780 to verify dialog role and accessible name, initial Close focus, inert main content and skip link, Tab/Shift+Tab containment, Escape close and focus restoration, restored background inert state and scroll lock, preserved reveal display/inner scrolling/close behaviour, and `/reveal/[revealId]` close navigation.
- **FR-011**: D4 and every checkout-layout, checkout-styling, scroll-lock, pricing, payment, verification, reveal-data, artwork, animation, audio, sharing and download change MUST remain out of scope. No new dependency, modal framework or unrelated refactor may be introduced.
- **FR-012**: The task MUST have its own Spec Kit record under `specs/336-paid-reveal-focus-containment/`, update `.specify/feature.json`, health-check the four Memory Bank files and update only relevant durable context. The production build MUST remain strictly below 495 MiB.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: At 1280x720 and 360x780, the paid reveal dialog exposes role `dialog`, accessible name "Your lucky reveal is here" and `aria-modal="true"`, and its Close button receives focus after opening.
- **SC-002**: At both viewports, repeated Tab and Shift+Tab presses and a programmatic focus attempt on a background control leave focus on an element inside the dialog, and `#main-content` plus `.skip-link` report `inert === true`.
- **SC-003**: A single Escape press closes the dialog, the close handler is invoked once in the component test, focus returns to the connected **Choose Your Reveal** opener on the homepage or to `#main-content` when no connected explicit target exists, and a second Escape press has no further effect.
- **SC-004**: After close or unexpected unmount, previously active background regions report `inert === false`, previously inert regions remain `inert === true`, document overflow styles and scroll position restore, and scrolling works again.
- **SC-005**: On `/reveal/[revealId]`, closing the reveal still completes its existing full navigation to `/` without delay or error.
- **SC-006**: Focused Vitest tests, `pnpm exec tsc --noEmit`, the full `tests/visual/lucky-reveal-selection.spec.ts` coverage, `./freebuff-verify.sh --pre-submit`, Prettier checks on changed files (with any pre-existing debt reported exactly) and a fresh measured production build strictly below 495 MiB are recorded in the PR.

## Assumptions

- `app/lucky-reveal-popup.js` is the only paid-reveal dialog and is shared by the homepage and `/reveal/[revealId]`.
- The existing `useFocusTrap` implementation already provides the required containment, inert, Escape and restoration contract; only its return-target fallback may need a minimal regression-tested correction.
- The existing **Choose Your Reveal** button is the real connected opener control for the homepage paid-return experience, and `#main-content` in the root layout is the documented fallback.
- D4 remains a separate follow-up PR and is not implemented or tested as resolved here.
