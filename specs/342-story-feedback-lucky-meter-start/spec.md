# Feature Specification: Community Stories feedback and short laptop Lucky Meter Start visibility

**Feature Branch**: `freebuff/5d3c80848bc635435c92aa2b`

**Created**: 2026-12-30

**Status**: Draft

**Input**: Owner request to fix the Community Stories submission and feedback problems and the Lucky Meter Start button visibility on shorter laptop screens, without changing the existing appearance or functionality of the rest of the website.

## Investigation summary

- The map story form renders `<TurnstileField submitButtonId="lucky-story-submit" action="lucky-story" />` in `app/lucky-map-of-canada/lucky-map-of-canada.js`, while `app/api/lucky-stories/route.js` calls `validatePublicFormSubmission` with `formName: 'lucky-stories'`. `app/spam-protection.js` rejects every Turnstile response whose `result.action` differs from `formName`, so a genuine story submission fails the spam check.
- The story form POST redirects to `/#lucky-stories` with `storyShared=1` or `storyError=<message>`, but no page or component reads either parameter, no `id="lucky-stories"` anchor exists, and the form only lives in the `/map` modal. Visitors therefore receive no submission feedback.
- At 1280 × 720 and 1366 × 768 the ready Lucky Meter is 859.7 px tall with the page scroll locked (`overflow: hidden`, document height equals the viewport). The 512 px-wide stage is 673.7 px tall and starts at y = 96 px, so the Start button lands at y = 785.7–835.7 px, below both viewports and unreachable. At 1024 × 768, 1440 × 900 and 1920 × 1080 the button is already inside the viewport.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - A visitor's story passes spam protection and receives clear feedback (Priority: P1)

A visitor completes the Community Stories form and submits a genuine story. The Turnstile action matches the server verification name, the story is accepted, and the visitor sees a clear confirmation next to the form after the redirect. If the submission fails, the visitor sees a useful explanation next to the form, can correct it, and their entered name, province and story are still present.

**Why this priority**: Every genuine Community Stories submission fails today, and the visitor is never told what happened.

**Independent Test**: Unit-test the endpoint for accepted and rejected submissions, check the client and server share one Turnstile action value, and load `/map` with each result parameter in the browser to confirm the visible success and error messages and restored draft.

**Acceptance Scenarios**:

1. **Given** a valid form and a Turnstile token whose action equals the shared form name, **When** the form posts to `/api/lucky-stories`, **Then** the story is created and the response redirects with 303 to `/map?storyShared=1`.
2. **Given** a rejected spam check or a failed story save, **When** the form posts, **Then** the response redirects with 303 to `/map` with the `storyError` parameter containing the allowlisted safe error message; an unknown or oversized error uses the generic fallback.
3. **Given** the client form markup, **When** the Turnstile action is inspected, **Then** it uses the same shared value as the server `formName` and not the stale `"lucky-story"` literal.
4. **Given** `/map?storyShared=1`, **When** the page loads, **Then** the Community Stories dialog opens with a visible success status message near the form and any saved draft is cleared.
5. **Given** `/map?storyError=<message>` with a saved draft, **When** the page loads, **Then** the Community Stories dialog opens with a visible error alert near the form and the saved name, province and story are restored.

### User Story 2 - The Start button is visible and usable on shorter laptop screens (Priority: P1)

A visitor on a 1280 × 720 or 1366 × 768 laptop opens `/lucky-meter` and can see and use the Start button without scrolling. The locked page no longer strands the control below the viewport.

**Why this priority**: The primary action of the Lucky Meter is unreachable on common laptop viewport sizes.

**Independent Test**: Browser-test the ready Lucky Meter at 1280 × 720 and 1366 × 768 and confirm the Start button is fully inside the viewport, enabled and operable.

**Acceptance Scenarios**:

1. **Given** the ready Lucky Meter at 1280 × 720, **When** the start gate opens, **Then** the complete Start button is inside the viewport, enabled, keyboard-focusable and responds to activation.
2. **Given** the ready Lucky Meter at 1366 × 768, **When** the start gate opens, **Then** the complete Start button is inside the viewport, enabled, keyboard-focusable and responds to activation.
3. **Given** the ready Lucky Meter at 1440 × 900, 1920 × 1080 or the 1024 × 768 boundary, **When** it renders after the change, **Then** its stage size and Start position are unchanged and the Start button remains visible.
4. **Given** the ready Lucky Meter on 390 × 844 and 412 × 915 phones, **When** it renders after the change, **Then** the mobile layout and stage size are unchanged and the Start button remains visible.

### User Story 3 - Existing behaviour and appearance stay intact (Priority: P2)

All existing spam protection, validation, rate limiting, security, artwork, meter geometry, typography, animation, audio, rendering quality and unrelated site features remain unchanged.

**Why this priority**: The fixes must be narrow and must not regress any protected behaviour.

**Independent Test**: Review the complete diff, run focused unit and browser regressions, TypeScript, Prettier checks on changed supported files, `./freebuff-verify.sh --pre-submit`, and the production build size check.

**Acceptance Scenarios**:

1. **Given** the completed change, **When** the diff is reviewed, **Then** payment processing, gifts, tips, SEO, legal pages, analytics and unrelated features are untouched.
2. **Given** the completed change, **When** the Lucky Meter responsive CSS is inspected, **Then** the new rule is limited to short desktop heights and changes only the responsive stage width cap for the ready state; artwork, aspect ratio, internal geometry, colours, typography, animations, audio, rendering quality and performance settings are unchanged.
3. **Given** the completed change, **When** the production build is measured, **Then** combined output is strictly below 495 MiB.

### Edge Cases

- A crafted `storyError` URL supplies an empty, unknown or very long value; the form shows the generic fallback, never echoes the crafted text and never executes it.
- A server error outside the shared allowlist, or one longer than the 300-character limit, is replaced by the generic fallback before the redirect URL is built.
- The browser blocks `sessionStorage`; the failed submission still shows the error message, and content restoration is skipped without an exception.
- `/map` also carries an unrelated `story` query parameter with a result parameter; feedback is still shown and only the result parameters are removed from the address bar.
- A turnstile token with the old `"lucky-story"` action is still rejected by the unchanged server check.
- At 1366 × 768 the height-derived stage width cap is smaller than the existing 32 rem maximum; at 1440 × 900 and taller viewports the cap does not reduce the existing 512 px stage.
- At 1024 × 768 the existing 44% width is already narrower than the cap, so the layout does not change.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: The Turnstile action used by the Community Stories form MUST come from the same shared value as the server verification `formName` (`lucky-stories`); all existing Turnstile verification, hostname, success, action matching, rate limiting, duplicate and honeypot checks MUST remain in force.
- **FR-002**: A successful story POST MUST redirect with 303 to `/map` with `storyShared=1`.
- **FR-003**: A failed story POST (spam check or story creation failure) MUST redirect with 303 to `/map` with `storyError` set to an allowlisted safe server message, bounded before the URL is built; an unknown or oversized error MUST use the generic fallback.
- **FR-004**: `/map` MUST read `storyShared` and `storyError`, open the Community Stories dialog, and show a visible success status or error alert directly beside the form.
- **FR-005**: On failure, the submitted first name, province and story MUST be kept in same-tab `sessionStorage` before the native POST and restored into the form after the redirect where storage is available; on success the draft MUST be cleared.
- **FR-006**: Result parameters MUST be removed from the address bar after they are read so a refresh does not repeat stale feedback, while unrelated parameters remain intact.
- **FR-007**: Form field names, required flags, min/max lengths, honeypot, endpoint, method, button id, province options, character counter, focus trap and modal behaviour MUST remain unchanged.
- **FR-008**: At 1280 × 720 and 1366 × 768 the ready Lucky Meter Start button MUST be fully inside the viewport, enabled, focusable and usable; the page remains scroll-locked.
- **FR-009**: The Lucky Meter adjustment MUST be limited to a short desktop-height media query that caps the ready stage width from available viewport height, preserving its 0.76 aspect ratio, internal geometry, artwork, colours, typography, animations, audio, rendering quality and performance settings; mobile, tablet and larger desktop layouts (including 1440 × 900 and 1920 × 1080) MUST remain unchanged.
- **FR-010**: Focused regression tests MUST cover accepted submissions, rejected submissions, the Turnstile action mismatch, visible success/error feedback with restored draft, and the Lucky Meter Start button at both laptop resolutions plus unchanged mobile and larger desktop layouts.
- **FR-011**: Payment processing, gifts, tips, SEO, legal pages, analytics and unrelated features MUST NOT change.

### Key Entities

- **Story submission result**: redirect destination `/map` plus either `storyShared=1` or `storyError` (safe server message).
- **Story draft**: same-tab temporary copy of first name (max 40), province/territory name (max 80) and story (max 600), stored only until success or the next submission.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: A valid story POST with a matching Turnstile action returns a 303 redirect to `/map?storyShared=1`, and a mismatched `"lucky-story"` action is rejected.
- **SC-002**: Both success and error result URLs display a visible message in the Community Stories dialog, a forged unknown `storyError` shows the generic fallback, and a failed submission restores the visitor's entered values.
- **SC-003**: At both 1280 × 720 and 1366 × 768 the Start button's top is ≥ 0 px and its bottom is ≤ viewport height, with no locked-page overflow.
- **SC-004**: At 1440 × 900, 1920 × 1080, 1024 × 768, 390 × 844 and 412 × 915 the ready stage width and Start visibility match the pre-change measurements.
- **SC-005**: The production build combined output remains strictly below 495 MiB.

## Assumptions

- The Community Stories form lives only on `/map`, so redirecting there is the correct return destination for feedback.
- `sessionStorage` is available in the same tab during the native form POST navigation in supported browsers; when unavailable, the error message still appears.
- The Lucky Meter stage uses the existing 0.76 aspect ratio, and the existing 96 px top / 32 px bottom wrapper padding and Start slot overhead (8 px margin + 50 px button) remain unchanged; only the short-viewport width cap is added.
- No real Stripe, Resend, Neon or live Turnstile credentials are used; tests mock those boundaries and browser checks use the existing local fixtures.
