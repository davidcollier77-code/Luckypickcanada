# Implementation Plan: Homepage modal layering and shared scroll lock

**Branch**: `freebuff/c4363a2aa8232ede42b019fd` | **Date**: 2026-12-23 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/335-homepage-modal-layering-scroll-lock/spec.md`

## Summary

Move the homepage `CheckoutModal` into the root stacking context with `createPortal(..., document.body)` after mount, matching `LuckyRevealPopup`. Preserve checkout styling that depended on `.lucky-site-shell` ancestry by explicitly scoping the shared field focus/transition rules to `.checkout-modal`, and remove the now-stale checkout exception from the homepage child selector. Add a small shared, reference-counted document scroll lock (`app/lib/scroll-lock.js`) used by both homepage modals. Extend focused Vitest and Playwright coverage at 1280x720 and 360x780. Leave D2 and D4 as documented follow-ups.

## Technical Context

- **Language/Version**: JavaScript/TypeScript, React 19 and Next.js 16 App Router; Node.js 26.x and pnpm 10.30.30 (workspace pins pnpm 10.30.3).
- **Primary Dependencies**: Existing `react-dom` `createPortal`; no new dependency, modal framework or payment/reveal change.
- **Testing**: Vitest + Testing Library (jsdom) for the lock and portal; Playwright Test in `tests/visual/lucky-reveal-selection.spec.ts` with explicit 1280x720 desktop and 360x780 mobile contexts; existing checkout focus and selection tests.
- **Constraints**: No change to pricing, Stripe checkout, verification, reveal data, artwork, animation, celebration, audio, sharing, download, or unrelated overlays. Production build must stay strictly below 495 MiB.
- **Scale/Scope**: `app/checkout-modal.jsx`, `app/lucky-reveal-popup.js`, new `app/lib/scroll-lock.js`, `themes/default/default.css`, `themes/default/homepage.css`, `tests/visual/impact-map.json`, `tests/visual/lucky-reveal-selection.spec.ts`, `__tests__/components/CheckoutModal.test.jsx`, new `__tests__/scroll-lock.test.js`, `specs/335-homepage-modal-layering-scroll-lock/`, `.specify/feature.json`, Memory Bank records.

## Constitution Check

- **Single source of truth**: `AGENTS.md`, `PR_SUBMISSION.md`, the PR template, the Spec Kit gate, `check_qa_pr_scope.py` and the applicability classifiers were reviewed; no governance file is changed.
- **Verify before acting**: The audit evidence and current source were re-read, and the merged Spec 334 branch state was checked before resetting this branch to the current `main` squash commit (backup ref `backup/spec-334-merged-db09f97` retained locally).
- **Required sequence**: specify → plan → tasks → implement, recorded under `specs/335-homepage-modal-layering-scroll-lock/`.
- **Protected systems**: No protected file, payment route, database, authentication, security, hosting, environment or secret configuration changes.
- **Resource constraints**: No assets, dependencies or paid services added; build size must stay below 495 MiB.

## Design Decisions

1. **Checkout portal**: `app/checkout-modal.jsx` imports `createPortal` from `react-dom`, adds a `portalMounted` state set in a mount effect, and returns `createPortal(backdrop, document.body)` once mounted. `isModalOpen = Boolean(copy) && portalMounted` gates the existing `useFocusTrap` and the new `useDocumentScrollLock`, so focus containment, backdrop `inert` handling and the lock activate only when the portaled dialog exists. Markup, class names, copy, validation, selection state, hidden `checkoutType`, form action and submit guard are unchanged.
2. **Shell-dependent styling**: `.lucky-site-shell :is(input, select, textarea)` transition and `:focus` rules in `themes/default/default.css` are extended to `.checkout-modal :is(input, select, textarea)` so the portaled form keeps its exact focus ring and 180 ms transitions. `themes/default/homepage.css` removes the stale `.checkout-modal-backdrop` exception from `.homepage-experience > :not(...)` because the backdrop is no longer a child. No other `.lucky-site-shell` rule affects the checkout modal (the form/offer classes are global).
3. **Shared scroll lock**: `app/lib/scroll-lock.js` exports `lockDocumentScroll()` and `useDocumentScrollLock(active)`. One `activeLock` object holds the reference count and saved state together, so an outstanding lock always has its saved state. On the first active lock it records `overflow-x`, `overflow-y`, `overscroll-behavior-x`, `overscroll-behavior-y` and body `padding-right` values together with each declaration's priority, plus `scrollX`/`scrollY`; it computes scrollbar compensation when layout exists, then sets the affected longhands to `hidden`/`none` while keeping each declaration's priority. Each caller gets an idempotent release; the final release restores each saved longhand with `setProperty`/`removeProperty` (so single-axis declarations, priorities and unset axes are exact), leaves unrelated inline changes untouched, and restores the saved scroll position instantly (with `behavior: 'instant'`, so the site's smooth-scroll CSS cannot animate the correction) if the browser moved it. Touch panning inside the dialog is untouched because only document overflow is locked.
4. **Paid reveal integration**: `app/lucky-reveal-popup.js` calls `useDocumentScrollLock(isOpen && Boolean(reveal))`. The existing portal, Escape listener, audio sessions, animations, celebration, share button, close URL cleanup and all visuals are unchanged.
5. **Impact map**: `tests/visual/impact-map.json` adds `app/lib/scroll-lock.js` and `app/lucky-reveal-popup.js` to the existing checkout/focus modal rule so visual selection covers the changed files without fail-closed widening.
6. **Tests**: New Vitest file `__tests__/scroll-lock.test.js` covers exact style restore including single-axis longhands, `!important` priorities and unrelated inline changes, scroll-position restore, overlapping locks, duplicate release, repeated open/close cycles, hook toggle/unmount and two mounted modals; a tracked-release cleanup in `afterEach` keeps a failed test from leaving the module reference count elevated. `__tests__/components/CheckoutModal.test.jsx` adds portal/scroll-lock assertions and updates document queries for the portaled dialog. `tests/visual/lucky-reveal-selection.spec.ts` adds explicit 1280x720 and 360x780 tests for checkout layering/focus/form style, Tip Jar portal/lock/restore, Gift form touch and independent scrolling, paid reveal open/lock/internal scroll/close/restore, and unlock after close. Checkout and Tip Jar tests capture the settled scroll position before opening and compare it while locked and after close; paid reveal tests compare the post-close document position before new scroll input.
7. **Deferred defects**: D2 (paid reveal focus trap/inert/restore) and D4 (pinned mobile checkout close) are not changed. The new tests deliberately reset the dialog scroll to the top before checking the close control's hit target and document this boundary in the spec.

## Project Structure

### Documentation (this feature)

```text
specs/335-homepage-modal-layering-scroll-lock/
├── spec.md
├── plan.md
├── tasks.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
app/lib/scroll-lock.js                          # shared reference-counted background scroll lock + hook
app/checkout-modal.jsx                          # portal CheckoutModal to body; use shared lock; gate focus trap on mount
app/lucky-reveal-popup.js                       # use shared lock while the paid reveal is open
themes/default/default.css                      # preserve shell field transition/focus rules for the portaled checkout modal
themes/default/homepage.css                     # remove stale checkout backdrop exclusion from homepage direct-child rule
tests/visual/impact-map.json                    # map scroll-lock and lucky-reveal-popup to homepage/modal visual specs
tests/visual/lucky-reveal-selection.spec.ts     # 1280x720 and 360x780 portal, scroll-lock, scroll-restore and paid reveal regressions
__tests__/components/CheckoutModal.test.jsx     # portal + scroll-lock assertions; document queries for portaled dialog
__tests__/scroll-lock.test.js                   # lock unit/hook/reference-count regression coverage
.specify/feature.json                           # current Spec Kit feature pointer
memory-bank/activeContext.md                    # current task handoff
memory-bank/techContext.md                      # verified modal portal and scroll-lock facts
memory-bank/progress.md                         # durable milestone entry
```

**Structure Decision**: Extend the existing checkout and paid reveal components with one small shared helper and focused tests. No new UI, dependency, route, or payment/reveal behaviour is introduced.

## Complexity Tracking

No constitution violations or additional architecture are introduced.
