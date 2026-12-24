# Implementation Plan: Paid reveal focus containment, inert background and focus restoration

**Branch**: `d2-paid-reveal-focus-containment` | **Date**: 2026-12-23 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/336-paid-reveal-focus-containment/spec.md`

## Summary

Complete audit defect D2 only. Replace the paid reveal popup's native `autoFocus` and duplicate window-level Escape listener with the existing shared `useFocusTrap` from `app/lib/focus-trap.js`, using a dialog ref, a Close-button initial-focus ref and `onEscape: closeReveal`, gated on the reveal being open with data and a mounted body portal. Wire the homepage's existing **Choose Your Reveal** opener control to the popup through `returnFocusRef`, and use `#main-content` as the fallback when an explicit return target is unavailable or disconnected. Keep the existing portal, scroll lock, dialog semantics, close control and close/navigation flow. Add source, component and Playwright regression coverage at 1280x720 and 360x780, including `/reveal/[revealId]` navigation. Leave D4 and all checkout, pricing, payment and reveal-data behaviour untouched.

## Technical Context

- **Language/Version**: JavaScript/TypeScript, React 19 and Next.js 16 App Router; Node.js 26.x and pnpm 10.30.3.
- **Primary Dependencies**: Existing `app/lib/focus-trap.js`, `app/lib/scroll-lock.js`, `react-dom` `createPortal` and `motion/react`; no new dependency or modal framework.
- **Testing**: Vitest + Testing Library (jsdom) for source/component/shared-hook coverage; Playwright Test in `tests/visual/lucky-reveal-selection.spec.ts` with explicit 1280x720 and 360x780 browser contexts and the existing mocked `/api/verify-session` paid flow.
- **Constraints**: No change to D4, checkout layout/styling, `app/checkout-modal.jsx`, `app/lib/scroll-lock.js`, pricing, Personal Reveal, Gift Reveal, Stripe, payment verification, purchase logic, reveal data, artwork, animations, celebration effects, audio, sharing, downloads, homepage appearance or unrelated overlays. Production build must stay strictly below 495 MiB.
- **Scale/Scope**: `app/lucky-reveal-popup.js`, `app/homepage/HomePage.js`, optional minimal `app/lib/focus-trap.js` return-target fix, `__tests__/lucky-reveal-followup.test.js`, `__tests__/focus-trap.test.js`, new `__tests__/components/LuckyRevealPopup.test.jsx`, `vitest.config.mts` (one test-only virtual `.jsx` loader for the existing `.js` popup source), `tests/visual/lucky-reveal-selection.spec.ts`, `specs/336-paid-reveal-focus-containment/`, `.specify/feature.json`, and relevant Memory Bank records.

## Constitution Check

- **Single source of truth**: `AGENTS.md`, `PR_SUBMISSION.md`, the PR template, the Spec Kit gate, `check_qa_pr_scope.py`, the protected-file list, the visual/build applicability classifiers and the changed-code review rules were inspected; no governance or protected file is changed.
- **Verify before acting**: Current `main` (`f5fbf2c3dc2af7c2e4a395f61218998f01e3857f`) was verified as the Spec 335 squash merge before creating this new branch; the old PR #2237 branch is not reused or modified. The popup, homepage paid-return flow, shared focus trap, layout fallback, existing tests and visual mappings were read directly.
- **Required sequence**: specify → plan → tasks → implement, recorded under `specs/336-paid-reveal-focus-containment/`.
- **Protected systems**: No protected file, payment route, database, authentication, security, hosting, environment or secret configuration changes.
- **Resource constraints**: No assets, dependencies or paid services added; build size must stay strictly below 495 MiB.

## Investigation findings

1. **Homepage paid-return flow**: `app/homepage/HomePage.js` reads a payment success session from the URL or `history.state`, verifies it through `/api/verify-session`, and sets `luckyReveal`, which auto-opens `LuckyRevealPopup`. The real connected opener control for the Lucky Reveal experience is the existing **Choose Your Reveal** button in `#personalized`. `closeLuckyReveal` clears the reveal and removes pending session state; it only performs a full `window.location.replace` if the pre-hydration guard could not clean a sensitive URL.
2. **Reveal route**: `app/reveal/[revealId]/page.tsx` opens the same popup without a homepage opener and closes through `window.location.assign('/')`. The root layout's `<main id="main-content" tabIndex={-1}>` exists on both routes as the documented fallback.
3. **Popup gap**: `app/lucky-reveal-popup.js` currently sets `autoFocus` on the Close button and handles Escape with a custom `window` listener. It does not call `useFocusTrap`, so the background is not inert and focus can leave the dialog.
4. **Shared hook defect**: `app/lib/focus-trap.js` already implements focus convergence, sibling `inert` handling with exact restoration, Escape handling and return focus. Its `useFocusTrap` resolves `returnFocusRef?.current ?? returnFocusElement` without checking whether the ref target is connected. If an explicit ref points to a disconnected element, a connected fallback passed as `returnFocusElement` is ignored and focus is never restored. A focused regression test will establish this defect before the minimal fix.
5. **Existing tests**: `__tests__/lucky-reveal-followup.test.js` currently asserts the old `autoFocus` and `if (e.key === 'Escape')` source text. `tests/visual/lucky-reveal-selection.spec.ts` already has the mocked paid-return flow, explicit 1280x720/360x780 contexts and the paid reveal scroll-lock/close test loop to extend. No D2 Spec Kit record or duplicate implementation exists.

## Design Decisions

1. **Focus trap activation**: `LuckyRevealPopup` imports `useFocusTrap` from `./lib/focus-trap`, adds `dialogRef` and `closeButtonRef`, and computes the active state from `isOpen && Boolean(reveal) && portalMounted`. It calls `useFocusTrap` with `active`, `containerRef: dialogRef`, `initialFocusRef: closeButtonRef`, `returnFocusRef`, `returnFocusElement: fallbackElement` and `onEscape: closeReveal`. The refs are attached to the existing `motion.section` dialog and Close button. The native `autoFocus` attribute and the custom `window.addEventListener('keydown', ...)` effect are removed so the shared trap is the only focus and Escape owner. Shared containment brings wrapped and redirected focus targets into view inside the dialog's own scrollable region while keeping the locked page scroll position.
2. **Preserved dialog contract**: Keep the `document.body` portal, `useDocumentScrollLock(isOpen && Boolean(reveal))`, `role="dialog"`, `aria-modal="true"`, `aria-labelledby="lucky-reveal-title"`, the labelled heading, visual styles, close button handler and absence of backdrop dismissal. No visual, animation, audio, celebration, share or download change is made.
3. **Return target and fallback**: `HomePage` creates `luckyRevealOpenerRef`, attaches it to the existing **Choose Your Reveal** button and passes `returnFocusRef={luckyRevealOpenerRef}` to `LuckyRevealPopup`. The popup resolves `document.getElementById('main-content')` as its `returnFocusElement` fallback when the explicit ref is null or disconnected. On `/reveal/[revealId]` no ref is passed, so the fallback is used; the existing `window.location.assign('/')` close navigation remains untouched.
4. **Shared hook correction**: Add a regression test in `__tests__/focus-trap.test.js` for a disconnected `returnFocusRef` with a connected `returnFocusElement`. Then make the minimal change in `useFocusTrap` to prefer a connected `returnFocusRef.current`, then a connected `returnFocusElement`, otherwise `null` (so `activateFocusTrap` keeps its existing live-active-element fallback). Existing precedence and behaviour for connected targets are preserved. Cleanup also retains the connected fallback so focus still returns to `#main-content` if the primary opener disconnects after the dialog opens.
5. **Homepage close flow**: Do not change `closeLuckyReveal` logic. When the pre-hydration guard cleaned the URL, closing restores focus to the opener through the trap cleanup without navigation. When a sensitive URL still triggers full navigation or when `/reveal/[revealId]` closes, focus restoration is the same short synchronous cleanup and does not intercept navigation.
6. **Source guards**: Update `__tests__/lucky-reveal-followup.test.js` to assert the popup imports/uses `useFocusTrap`, declares `dialogRef`/`closeButtonRef`, passes `active`, `containerRef: dialogRef`, `initialFocusRef: closeButtonRef`, `returnFocusRef`, `onEscape: closeReveal`, attaches the refs, preserves the dialog semantics/portal/scroll lock/close button, and no longer contains `autoFocus` or a custom window-level Escape handler. Add homepage wiring assertions. Keep every existing visual, styling, close-button, settled-leaf, share-image and presentation check.
7. **Component coverage**: New `__tests__/components/LuckyRevealPopup.test.jsx` uses jsdom with static body-level `.skip-link`, `#main-content` and background controls to mirror the real layout, mocks only heavy unrelated audio/celebration/share children, stubs `matchMedia`, `requestAnimationFrame`, `cancelAnimationFrame` and `getClientRects` as existing tests do, and covers initial Close focus, Tab/Shift+Tab wrapping, background/`.skip-link` inert state, single-invocation Escape close, supplied-target restoration, explicit-disconnected and absent-target fallback to `#main-content`, pre-existing inert preservation and unexpected-unmount cleanup (including listener removal and scroll-lock release). The existing popup file contains JSX with a `.js` extension; Next.js compiles it, but Vite's Oxc transform parses `.js` as plain JavaScript. `vitest.config.mts` therefore maps that one source file to a virtual `.jsx` id for Vitest only, so the component test imports the real popup without renaming application source or altering runtime behaviour.
8. **Playwright coverage**: Extend the existing paid-reveal loop over `OVERLAY_VIEWPORTS` (1280x720 desktop and 360x780 mobile) in `tests/visual/lucky-reveal-selection.spec.ts`. Verify dialog role/name/`aria-modal`, initial Close focus, `#main-content` and `.skip-link` inert, repeated Tab/Shift+Tab and programmatic focus containment, a wrapped focus target coming into view inside the reveal scroller without moving the locked page, single Escape close, focus restoration to the connected **Choose Your Reveal** button, restored inert state, restored scroll lock and preserved reveal display/inner scrolling/close button. Add Escape-close focus-restoration coverage at both viewports and a `/reveal/cs_...` route close-navigation test using the same mocked verify-session flow to prove the existing full navigation to `/` still completes.
9. **Prettier and build**: Create new source/test/doc files Prettier-clean and run `pnpm exec prettier --check` on all changed supported files. Existing edited files have documented pre-existing formatting debt; they are not reformatted wholesale, and any remaining check failure is reported exactly rather than claimed as a pass. Run a fresh production build and measure `.next` + `public` against the strict 495 MiB limit.

## Project Structure

### Documentation (this feature)

```text
specs/336-paid-reveal-focus-containment/
├── spec.md
├── plan.md
├── tasks.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
app/lucky-reveal-popup.js                       # use shared focus trap, refs, remove autoFocus/custom Escape, fallback
app/homepage/HomePage.js                        # opener ref on Choose Your Reveal; pass returnFocusRef
app/lib/focus-trap.js                           # minimal connected return-target fallback after regression test
__tests__/lucky-reveal-followup.test.js         # updated focus-trap contract source guards; retain visual checks
__tests__/focus-trap.test.js                    # disconnected returnFocusRef fallback regression test
__tests__/components/LuckyRevealPopup.test.jsx  # new component-level D2 regression coverage
vitest.config.mts                               # test-only virtual .jsx loader for the existing .js popup source
tests/visual/lucky-reveal-selection.spec.ts     # paid-reveal focus/inert/Escape/restore and route navigation coverage
.specify/feature.json                           # active feature pointer
memory-bank/activeContext.md                    # current task handoff and verified state
memory-bank/techContext.md                      # durable paid-reveal focus-trap facts
memory-bank/progress.md                         # durable Spec 336 milestone entry
```

**Structure Decision**: Extend the existing paid reveal dialog and homepage wiring, reuse the existing focus trap and scroll lock, and add one focused component test file plus the shared-hook regression test. No new application module, dependency, route, style or checkout change is introduced.

## Complexity Tracking

No constitution violations or additional architecture are introduced.
