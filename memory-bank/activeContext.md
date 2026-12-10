# Active Context — Consistent button experience (Spec 287)

**Updated:** 2026-12-10

**Base:** main at e115220f5ebc24dc6f6bfb3177909ebf7bee90f2 (PR #2147 merged).

**Task branch:** freebuff/3a2c600fb37e329f84b17c23

**Spec Kit feature:** specs/287-consistent-button-experience

## Current task

Deliver one consistent, accessible button experience across Lucky Pick Canada: a subtle 2 px press
with reduced shadow and a 60 ms transition, one real mechanical click recording, compact Crystal
Ball Share and Return Home controls, corrections to the verified broken navigation, and the
checkout, map-form, collection-binder, filter and Lucky Meter scroll-lock accessibility fixes.

## Implemented

- **Press language:** `app/globals.css` owns the shared `translate: 0 2px` rule, the gold reference
  (`transform: translateY(2px)`, flattened shadow, 60 ms), the 44 × 44 checkout close target, the
  pointer cursor and the reduced-motion static state. `themes/default/map.css` and the Crystal Ball
  module CSS keep each family's own anchor and add the same 2 px/60 ms response.
- **Audio:** replaced `public/sounds/button-click.wav` with a 0.153 s derivative of Mixkit "Light
  switch sound" (asset 2579). The Mixkit Sound Effects Free License permits commercial website use
  without attribution and forbids standalone redistribution. Source, licence, processing and the
  listening-review limitation are recorded in `public/sounds/button-click-audio-source.md`.
  `app/lib/audio.js` uses one Howl pool, a 45 ms repeat guard, stop-before-play and a preload path.
  `components/ResourceReadiness.jsx` preloads on first pointer/key intent and owns the one delegated
  capture-phase click listener; hover never plays, disabled controls are ignored, and explicit
  handler calls collapse into the same guard.
- **Crystal Ball:** Share is the compact top-left action and Return Home the top-right action, both
  using `gold-3d-btn lucky-home-btn` at the Lucky Meter reference scale. The old bottom navigation,
  Luck Generator shortcut and Community Map shortcut are removed. Share uses the existing Web Share
  → clipboard → prompt fallback and reports a status without navigating.
- **Navigation:** removed the broken, unverified X (Twitter) footer anchor; kept Facebook,
  Instagram and TikTok. Map story URLs now generate `/map` only; the two legacy aliases remain
  permanent redirects and preserve query strings. The story API revalidation now targets `/map`.
- **Accessibility:** `app/lib/focus-trap.js` provides opener capture, initial focus, Tab and focusin
  containment, background `inert`, Escape handling and focus/inert restoration. It is applied to
  the checkout modal, the map story form and the collection binder. The binder is now a named
  `role="dialog"` with `aria-modal`, an accessible title and initial focus on its close control.
  The map filters expose `aria-pressed`, and the Lucky Meter scroll lock now sets and restores
  `inert` on the footer and closing note.
- **QA infrastructure:** added `button-experience.spec.ts` and mapped it in
  `tests/visual/impact-map.json`; updated the 22-spec discovered count, the committed shard weight
  and the scheduling fixture so the new spec remains planned and reachable.

## Verified

- `pnpm exec tsc --noEmit` — pass.
- `./freebuff-verify.sh --full` — pass: frozen install, Spec Kit gate, all Python checker suites,
  TypeScript, 149 Vitest files / 1,840 tests, production build and refresh-docs tests. Production
  output measured 440,066,048 bytes (419.68 MiB), strictly below 495 MiB.
- `tests/visual/button-experience.spec.ts` against the production build — 24 passed, 6 intentional
  skips (the explicit 360/768/1440 matrix runs once on the desktop project; the two mobile projects
  skip those five checks). Covered: gold/plain presses at 360, 768 and 1440 with mouse and keyboard;
  reduced motion; the Crystal Ball pair at all three widths and against the Lucky Meter Home;
  Share and Return Home; the footer X absence; legacy map redirects with query strings; checkout,
  binder and map-form focus containment/restoration; filter `aria-pressed`; Lucky Meter footer
  `inert`; and audio start-once/no-hover/rapid-press collapse.
- Existing `map-marker-interaction.spec.ts` share checks — 3/3 passed for starter, creator-note and
  visitor stories, confirming existing map sharing still uses the canonical story URL.

## Verification still required / limitations

- No physical iOS/Safari or Android device was available. All browser results are Chromium
  emulation at the committed desktop, mobile-390 and mobile-412 projects plus explicit 360/768/1440
  viewports.
- A CDP `touchStart` probe showed this headless Chromium never sets `:active` for synthetic touch,
  so the touch press itself remains a physical-device check. Touch target sizes were measured; the
  same `:active` rule was exercised with mouse and keyboard.
- No audio output device was available, so the recording was not audibly reviewed here. Playback
  was verified by instrumenting `AudioBufferSourceNode.start`: one start from a real press, none on
  hover, and no stacking from three rapid presses.
- Existing share controls that require a completed Lucky Meter reading or Lucky Reveal were not
  re-exercised; their handler code is unchanged. Map and Crystal Ball sharing were exercised.
- The PR is prepared after this file; the current-head automated report remains the owner's
  post-submission evidence.
