# Implementation Plan: First-intent performance delivery without fidelity loss

**Branch**: chatgpt/344-first-intent-performance-delivery | **Date**: 2027-01-01 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from /specs/344-first-intent-performance-delivery/spec.md

## Summary

Use the existing Resource-Readiness Hub to defer the Lucky Meter opening sound set and the three shared Reveal cue resources until a committed first-intent trigger. Move the Reveal component's existing standard and fallback sound initialization/fetching behind the primary CTA's first pointer/keyboard intent and share one in-flight preparation promise with the click path. Reserve the existing Reveal card wrapper footprint. Replace the map route's full-screen Suspense spinner with a static copy of the current navigation/intro shell and remove the share-dialog-only sky from route-level resource registration. Do not change media assets, playback mix, card geometry, animation, graphics quality, renderer settings, map artwork, or dependencies.

## Technical Context

**Language/Version**: JavaScript / TypeScript, Next.js 16.5.3 App Router, React 19.3.1; repository execution requires Node.js 26.x.

**Primary Dependencies**: Existing dependencies only: React, Next.js, Howler, Three.js, and the Resource-Readiness Hub. No dependency changes.

**Storage**: No storage, database, API, or persistence changes.

**Testing**: Vitest regression guards, TypeScript check, configured Prettier, production build and combined output-size measurement, plus the existing GitHub Actions Playwright visual/browser checks.

**Target Platform**: Cloudflare Workers through the existing OpenNext adapter; Chromium mobile and desktop Playwright coverage.

**Project Type**: Web application.

**Performance Goals**: Keep experience-specific audio out of initial direct-route delivery until visitor intent; render the map title and intro while map data is pending; prevent card-container layout growth after mount.

**Constraints**: Preserve all original sound files, URLs, cue identities, Howler options, volumes, Web Audio decoding/scheduling, playback ownership, card size/artwork/lighting/animation, map artwork and visual identity, rendering settings and adaptive quality. No new preloader, renderer, animation clock, dependency, asset, or baseline. Production output must remain strictly below 495 MiB.

**Scale/Scope**: Shared readiness hub and creative resource descriptors; Lucky Meter Start control contract; Reveal component and card wrapper; map route Suspense fallback and experience resource manifest; four focused regression suites; Spec Kit task state.

## Constitution Check

- The current AGENTS.md shared and ChatGPT-only requirements, current Spec Kit constitution/templates, current manifest, four Memory Bank core files, applicable QA workflow definitions, and PR submission requirements were inspected before implementation.
- The change uses the existing Resource-Readiness Hub, existing creative experience registry, existing audio module and Howler/Web Audio playback path, existing Next App Router Suspense behavior, and existing theme/backdrop components. It introduces no competing lifecycle or preload system.
- No protected governance, dependency, payment, database, authentication, security, hosting, deployment, environment, workflow, or secret file is changed.
- The active feature pointer will target this one feature directory, and all three required Spec Kit files are included.
- All existing visual, audio, animation, and rendering settings are preserved. The one intentional layout correction reserves the existing card footprint before mount; it does not alter the card geometry.
- Node.js 26.x and pinned pnpm 10.30.3 are required for repository project commands. Local project execution is not performed in a Node 22 shell; Node 26 CI is responsible for the governed tests, typecheck, build, and Playwright verification.

## Design Decisions

1. **Intent-only hub contract.** Audio descriptors may opt into prepareOnIntent. The shared audio adapter returns a non-terminal skipped result for automatic/background preparation unless the existing committed entry trigger is present. Existing trigger prefix semantics and resource deduplication remain authoritative.
2. **Lucky Meter activation.** Keep all visual/chunk preparation on the current route lifecycle. Attach pointer-enter, pointer-down and focus intent handlers to the existing Start button through optional ResonanceButton callbacks. The intent handler reuses the same creative experience hook and sends a critical entry trigger. The homepage's existing entry transition remains untouched.
3. **Reveal activation.** Keep the standard cue URLs, one-fetch byte map, Blob URL/Howler reuse, original standard volumes, seven legacy fallback Howls, and Web Audio decode path. Initialize them only from a memoized first-intent callback attached to the Reveal CTA. The click path calls the same callback and waits on its promise before cue use. Shared Reveal audio resources also become intent-only through the same hub policy.
4. **Reveal geometry.** Set the existing card stage wrapper minimum height to the current card height plus current vertical padding: 437 px at the base breakpoint and 485 px at medium. The card itself remains 280 by 405 px; perspective, transforms, lighting, shadow, and animation declarations are not changed.
5. **Map shell and sky.** Use the exact current page theme, map stylesheet, SkyBackdrop, navigation, heading, and introductory paragraphs in the Suspense fallback so they render while getLuckyStoryMap is pending. Remove only the dialog-only MAP_SKY resource from the map experience and increment the experience version; retain the original conditional modal image-set URLs and CSS.
6. **Regression tests.** Update the existing audio-delivery test to prove the Reveal fetch and Howler initialization live behind first intent and preserve the mix. Update the resource manifest test for intent-only flags and route-sky exclusion, add a hub policy test for non-terminal route skips followed by committed preparation, add a card-stage reserved-height assertion, and add map static-shell/dialog-sky assertions.
7. **Visual baselines.** No screenshot baseline is intentionally changed. Visual QA remains required because the map shell and reserved layout affect rendered markup; CI must confirm the final rendered appearance at its existing mobile and desktop viewports.

## Project Structure

### Documentation

specs/344-first-intent-performance-delivery/ contains spec.md, plan.md, and tasks.md.

### Source and regression coverage

Source: app/lib/resource-readiness.js, app/lib/graphics/experiences.js, app/lib/resource-readiness-manifest.js, components/DailyResonance.tsx, components/ResonanceButton.tsx, app/lucky-card-reveal.js, app/map/page.js.

Regression suites: __tests__/reveal-audio-delivery.test.js, __tests__/lucky-card-reveal-presentation.test.js, __tests__/resource-readiness-manifest.test.js, and __tests__/lucky-map-image-loading.test.js.

Task state: .specify/feature.json.

**Structure Decision**: Make the smallest changes in the existing shared readiness/audio integration points and existing route/component files. No new runtime, asset, dependency, or production module is introduced.

## Verification Plan

| Check | Command / method |
| --- | --- |
| Formatting | Run configured Prettier only on changed supported source, test, and Spec Kit files; then check the same set. |
| Focused regression tests | Run the four changed Vitest files: reveal audio delivery, Reveal presentation, resource readiness manifest, and Lucky Map image loading. |
| Adjacent regression tests | Run existing Lucky Meter entry/audio and shared readiness tests to verify committed homepage entry, ready gating, and adaptive behavior. |
| TypeScript | Run pnpm exec tsc --noEmit under Node.js 26.x. |
| Browser checks | Use the existing GitHub Actions Visual QA Playwright matrix; check /lucky-meter and /reveal first-intent audio requests, Reveal CLS/card geometry, and /map static LCP/shell and dialog-only sky request behavior at phone, short-landscape, tablet, and desktop sizes. |
| Production build | Run the configured production build under Node.js 26.x and measure combined .next plus public output; the result must be strictly below 495 MiB. |
| Spec Kit / PR gates | Run the Spec Kit task-artifact gate and all applicable PR QA checkers in GitHub Actions; report pending/unrun checks as pending/unverified, never as passed. |
| Diff review | Review the entire branch diff and ensure no sound file, artwork, baseline, dependency, rendering setting, or protected file changed. |

## Risks and Mitigations

- **A visitor presses immediately.** Start/Reveal click handlers synchronously launch the same preparation before the existing audio gate; reveal does not use cues until the preparation/decode path completes.
- **Repeated pointer/focus events.** The readiness hub deduplicates in-flight resources; Reveal caches its first-intent promise.
- **Audio failure or route unmount.** Preserve existing fallback URLs and playback fallback; clean up Howler instances and Blob URLs, and guard stale work with the existing mounted/transaction refs.
- **Map shell transition.** Reuse the exact heading, intro, theme, nav and SkyBackdrop; keep getLuckyStoryMap and the interactive component unchanged.
- **Accidentally eager map sky.** Remove the route resource registration only; keep its original image-set style inside the conditional story form so the browser requests it when that dialog is mounted.
- **Layout reservation changes card positioning.** Use the already-rendered card's exact measured box plus the wrapper's current vertical padding; do not change card width, height or internal styles.

## Complexity Tracking

No constitution violations or additional architecture are introduced.
