# Implementation Plan: Consistent Button Experience

**Branch**: `freebuff/3a2c600fb37e329f84b17c23` | **Date**: 2026-12-10 | **Spec**: `specs/287-consistent-button-experience/spec.md`

## Summary

Add one shared press response in `app/globals.css` and the map theme, keeping the gold shadow reference and each family's surface. Replace the existing synthetic-sounding click file with one Mixkit light-switch recording under the same path and shared Howler API. Extend the existing audio function with preload, gesture unlock and overlap suppression, and wire it through one delegated press listener in the existing `ResourceReadiness` hub. Add compact Share and Return Home controls to the Crystal Ball and remove its two shortcuts. Remove the broken X link, generate `/map` story URLs, add a shared focus-trap for the three dialogs, expose filter state, enlarge the checkout close hit area, and inert the hidden footer and note in the existing scroll lock.

## Technical Context

- **Framework**: Next.js 16.4.6 App Router, React 19.3.1, JavaScript and TypeScript.
- **Styling**: Tailwind CSS 4 and existing global/theme/module CSS. No new design system.
- **Audio**: Howler.js 2.2.4, `app/lib/audio.js`, same-origin WAV under `public/sounds/`. No new dependency or audio system.
- **Testing**: Vitest with jsdom for source and focus-trap contracts; Playwright 1.65.1 with the repository config and Chromium projects.
- **Constraints**: production build strictly below 495 MiB; preserve all unrelated visuals, content, navigation, payment, database and security behaviour.

## Constitution Check

- **Single source of truth**: `AGENTS.md` and this Spec Kit set govern the work; Memory Bank files are context only.
- **Verify before acting**: current source, licence pages, redirects and social destinations were inspected before planning.
- **Implementation sequence**: inspect → identify → understand → plan → implement → test → review → report → PR.
- **Protect core systems**: no payment, authentication, database, hosting or secret configuration changes.
- **Preserve**: the homepage, artwork, copy, checkout behaviour, sharing panels, map artwork and existing audio cues are unchanged except for the named fixes.
- **Spec Kit**: specify, plan, tasks and implement are executed once with the artifacts in `specs/287-consistent-button-experience/`.
- **Build size**: one short WAV replacement adds less than 10 KiB; the existing cap remains the gate.

## Phase 0: Research

No additional research is needed beyond two verified decisions:

1. **Audio source.** Mixkit “Light switch sound” (asset 2579) is a 0.167 s real light-switch recording. The Mixkit Sound Effects Free License permits commercial and non-commercial use in an end product, permits web distribution, and requires no attribution. It forbids redistributing the sound on its own as stock; this use is an integrated button cue. Source page: `https://mixkit.co/free-sound-effects/discover/switch/`. Direct file: `https://assets.mixkit.co/active_storage/sfx/2579/2579.wav`. Licence: `https://mixkit.co/license/modal/sfxFree/`.
2. **X destination.** `https://x.com/luckypickcanada` returns HTTP 404, while a known control handle returns 200. No official Lucky Pick Canada X account can be verified. The footer link is removed.

## Phase 1: Design

### Press response

`app/globals.css` owns one shared rule for enabled native buttons, `[role="button"]` elements and button-styled action links:

- `translate: 0 2px` (the separate `translate` property composes with a family's own positioning `transform`);
- a reduced inset/ambient shadow for families that do not own a shadow;
- `filter: brightness(0.96)`;
- 60 ms transition;
- `touch-action: manipulation`;
- `cursor: pointer` for `.gold-3d-btn`, `cursor: not-allowed` when disabled.

Families with their own press depth keep it, updated to 2 px and 60 ms: `.gold-3d-btn`, `.seekButton`, `.story-link`, `.secondary-action-btn`, `.province-marker`, `.province-select-card`, `.map-activity-card`, `.map-province-card`. Reduced motion removes movement and keeps a static darker/flatter state. The map marker uses its centring transform plus 2 px, so it never loses its anchor.

### Audio

- Source `public/sounds/button-click.wav` from the Mixkit recording, trimmed to the single switch press, normalized to about −2 dBFS, with 2 ms and 25 ms raised-cosine edges. Keep the existing path so existing references and the delivery guard remain valid.
- Record provenance in `public/sounds/button-click-audio-source.md`.
- `app/lib/audio.js`: one cached `buttonClick` Howl (`volume` about 0.32, `pool: 1`), `preloadButtonClick()`, and `playButtonClick()` that stops the previous instance, resumes the shared context inside the gesture, ignores a repeat within 45 ms, and never rejects into an event handler.
- `components/ResourceReadiness.jsx`: prepare the sound on the first pointer or key intent, and one capture-phase document `click` listener plays it for enabled buttons and action links. Existing explicit calls collapse into the same 45 ms guard, so no second system and no double sound.

### Crystal Ball

- Add `shareStatus` and a compact share action using `navigator.share`, then `navigator.clipboard.writeText`, then `window.prompt`, matching the map's existing Web Share approach.
- Add `.topActions` above the header: Share left, Return Home right. Both use `gold-3d-btn lucky-home-btn` and a 16 px icon, so they inherit the Lucky Meter Home padding, type size and pill proportions.
- Remove the bottom navigation and its unused `.nav` / `.navButton` CSS. Keep the existing `backHref` prop for compatibility.
- Update `.seekButton:active` to 2 px and 60 ms with reduced-motion handling.

### Navigation

- `storyUrl`, `openStory` and `returnToMap` use `/map`.
- Keep the existing permanent redirects in `next.config.mjs`; Next preserves the query string.
- Remove the X anchor from `app/layout.js`.

### Accessibility

- New `app/lib/focus-trap.js`: `activateFocusTrap` plus `useFocusTrap`. It records the opener, focuses the initial target, marks every sibling on the path to `body` inert, traps Tab/Shift+Tab, redirects programmatic focus, handles Escape, and restores the exact inert and focus state.
- Checkout modal: dialog ref, focus trap, focus restoration, Escape handling through the trap.
- Map story form: dialog ref, focus trap, focus restoration; remove the duplicate global Escape listener.
- Collection binder: the portal root receives `role="dialog"`, `aria-modal`, `aria-labelledby`, a focus trap and initial focus on Close; the trigger is the restore target.
- Checkout close: 44 × 44 px transparent hit area with the same compact glyph position.
- Map filters: `aria-pressed`.
- Lucky Meter scroll lock: add `inert` to the footer and closing note, restore the previous value on unlock.

### Verification

1. Focused Vitest suites: focus trap, audio contract, press CSS contract, navigation corrections, dialog integration, scroll lock.
2. `tsc --noEmit`.
3. Production build and `.next` + `public` size measurement.
4. Playwright at 360 × 780, 768 × 1024 and 1440 × 900: press states, keyboard activation, Crystal Ball controls, checkout/binder focus, map URLs, footer link, no horizontal overflow, and Web Audio source starts for a press and for rapid presses.
5. `./freebuff-verify.sh --pre-submit`, full diff review, Memory Bank update and one regular, non-draft PR.

## Project Structure

```text
specs/287-consistent-button-experience/
├── spec.md
├── plan.md
└── tasks.md

app/
├── globals.css
├── layout.js
├── checkout-modal.jsx
├── collection-binder.js
├── lucky-map-of-canada/lucky-map-of-canada.js
├── components/CrystalBall/CrystalBall.tsx
├── components/CrystalBall/CrystalBall.module.css
└── lib/
    ├── audio.js
    ├── focus-trap.js
    └── lucky-meter/experience-scroll.js

components/
└── ResourceReadiness.jsx

themes/default/map.css

public/sounds/
├── button-click.wav
└── button-click-audio-source.md

tests/visual/button-experience.spec.ts
__tests__/button-experience.test.js
__tests__/focus-trap.test.js
__tests__/lucky-meter-scroll-lock.test.js
```
