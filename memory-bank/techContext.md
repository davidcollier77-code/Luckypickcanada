# Technical Context

**Verified against:** `main` at `563889393044595aa5fc5b614be4116a31b19020`
**Reviewed:** 2026-12-24

This file records stable architecture and technical entry points. It is not an instruction source: use the live `AGENTS.md`, current source and applicable feature specifications for permissions, implementation details and task-specific constraints.

## Application and platform

- **Application:** Next.js 16 App Router, React 19 and TypeScript.
- **Runtime and package manager:** Node.js `26.x`; pnpm `10.30.3`. The authoritative values are in `package.json`.
- **Production:** Cloudflare Workers using the existing OpenNext Cloudflare adapter and Wrangler configuration. Keep platform changes within explicit owner authorization.
- **Data and services:** Neon PostgreSQL; Stripe Checkout for paid digital experiences; Resend for transactional email; Cloudflare Turnstile for public-form protection. The product is entertainment-only, not a lottery operator or wagering service.
- **Styling and motion:** Tailwind CSS 4, Motion for React, GSAP, Three.js, and the existing Canvas 2D/WebGL systems.

## Rendering, motion and resource readiness

- Start with `app/lib/graphics/README.md` and `docs/graphics-rendering-architecture.md` before visual, animation, performance or audio-reactive changes.
- `app/lib/graphics/` contains the shared graphics capability, runtime and experience systems. Use the existing registry/runtime rather than adding a competing renderer or timeline.
- `app/lib/resource-readiness.js` is the shared resource preparation hub. Do not add another preloader or parallel readiness registry.
- `app/lib/frame-cadence.js` and `app/lib/adaptive-performance.js` are shared performance/cadence entry points. Use the current implementations and tests rather than copying their policies into feature code.
- Use Motion for suitable React/DOM transitions, GSAP for existing complex timelines, Three.js for established 3D scenes and the existing Canvas 2D/WebGL paths for their current effects. Preserve lifecycle cleanup, reduced-motion behaviour and fallbacks.
- Homepage hero layout: the `.hero-artwork-column` rendered by `app/homepage/Hero.js` stacks its artwork slices on base, mobile and tablet widths. At `@media (min-width: 1024px)`, `themes/default/hero.css` turns that column into a two-column grid with the emblem slice on the left and the top divider, `.hero-welcome`, bottom divider and Explore window stacked in the right column (max 40.5rem), so the complete welcome text fits in the initial desktop viewport. Keep this grid desktop-only; mobile baselines and geometry were verified unchanged on base `acfb520` (Spec 341).
- Both homepage modals portal to `document.body` after mount: the paid reveal popup (`app/lucky-reveal-popup.js`, `z-50`) and `CheckoutModal` (`app/checkout-modal.jsx`, `z-31`). `.lucky-site-shell` uses `isolation: isolate` and the homepage hero is its sibling (with `.homepage-experience` using `overflow: hidden`), so keeping a fixed overlay inside the shell traps it below the hero's `z-10` layer; portaling puts both overlays and their controls in the root stacking context above the header. Because the checkout dialog is no longer inside `.lucky-site-shell`, its field focus-ring and transition rules are scoped explicitly to `.checkout-modal` in `themes/default/default.css`; `.homepage-experience > :not(.reference-site-header)` in `themes/default/homepage.css` excludes nothing extra for the backdrop. `CheckoutModal` gates its focus trap and scroll lock on `Boolean(copy) && portalMounted`.
- `LuckyRevealPopup` gates its `useFocusTrap` activation on `isOpen && Boolean(reveal) && portalMounted`. Initial focus is its Close button, Escape routes through the hook to `closeReveal`, background siblings including `#main-content` and `.skip-link` become inert while pre-existing inert state is preserved, and cleanup restores inert state and focus on close or unexpected unmount. `HomePage` passes its **Choose Your Reveal** button ref as `returnFocusRef`; the popup resolves `#main-content` as `returnFocusElement` when an explicit target is absent or disconnected, and `/reveal/[revealId]` relies on that fallback while keeping its full navigation to `/` on close. The shared `app/lib/focus-trap.js` hook prefers a connected `returnFocusRef.current`, then a connected `returnFocusElement`, then `null` so activation falls back to the live active element. It retains the connected fallback so cleanup uses `#main-content` if the primary opener disconnects while the dialog is open, and its containment brings wrapped or redirected focus targets into view inside the dialog's own scrollable region without moving the locked page. `vitest.config.mts` maps the existing JSX-in-`.js` popup source to one virtual `.jsx` id for the component test without renaming application source.
- `app/lib/scroll-lock.js` exports the shared reference-counted `lockDocumentScroll()` and `useDocumentScrollLock(active)` used by both homepage modals. One active-lock object holds the count and saved state together. It records each affected inline longhand (`overflow-x`, `overflow-y`, `overscroll-behavior-x`, `overscroll-behavior-y`, and body `padding-right`) with its priority plus scroll position, sets document scrolling to hidden/none with scrollbar padding compensation, leaves inner dialog scrolling intact, and restores those declarations and the saved scroll position only after the last idempotent release. Single-axis declarations, priorities, unset axes and unrelated inline changes are preserved. Repeated open/close cycles, overlapping modals and unexpected unmounts are covered by Vitest and Playwright.

## Lucky Meter

- The page/stage entry point is `components/LuckyMeterStage.jsx`; the instrument, daily-resonance and celebration implementation is organized under `app/lib/lucky-meter/`.
- The existing Three.js scene, adaptive graphics profile, shared resource-readiness system and frame-loop utilities are the supported production path. The development Creative Workbench mounts or inspects existing production experiences; it is not a second production renderer.
- Audio is owned by the shared Howler/audio layers and the Lucky Meter cue maps, including `app/lib/lucky-meter/event-audio.js`. Shipped recordings and their source/licence records live under `public/sounds/`; preserve cue identities, timing, lifecycle and local asset delivery unless specifically authorized.
- Arrival, storyboard timing, rendering quality, cadence, percentage display and finale details evolve by feature. Consult the relevant Specs (for example 277–306 and 310–322) and current source instead of treating old measurements or one device profile as universal.

## Lucky Card Reveal

- Card metadata and front-asset mappings are in `app/lucky-card-content.js`; reveal presentation and choreography are in `app/lucky-card-reveal.js`.
- The current card experience uses the established Motion sequence, CSS 3D construction and two Canvas 2D effects layers. Do not add a renderer, clock, dependency or preloader to solve presentation problems.
- Spec 328 documents the current 11-front metal-card family, tier finishes, physical edge construction, fitted unchanged back artwork, stored-state orientation and regression coverage. Its measurements and visual evidence are the detailed source for that change.
- Spec 329 `specs/329-lucky-card-plasma-capture/` documents the plasma gather/capture/release choreography (live card box and projected flip width, 12 perimeter capture sites, bounded wash, wrap currents from the live contact, final latch and release handoff) and synchronized audio (gain ramp, licensed local `public/sounds/lucky-card-plasma-charge.mp3` through the existing Web Audio/Howler fallback). Task-specific measurements, QA contracts and review dispositions live in that Spec Kit record; real-flow capture and Web Audio probes are in `tests/visual/lucky-card-reveal-vfx.spec.ts`.
- Keep front artwork, backs, tier identity, wording, selection weights, probabilities, storage, daily limits, sharing and navigation separate from visual presentation changes.

## Crystal Ball

- The page implementation is `app/components/CrystalBall/CrystalBall.tsx` with styles in `app/components/CrystalBall/CrystalBall.module.css`; the daily fortune record uses the existing `luckyPickCanada:crystalBallDailyFortune:v1` localStorage key.
- Spec 330 `specs/330-crystal-ball-reading-share/` adds the reading-specific share action inside the fortune panel. The top-level "Share the Crystal Ball" button remains the generic page share, and the reading share message excludes the follow-up question and answer.

## Data and trust boundaries

- Neon is the existing PostgreSQL provider; Stripe Checkout handles digital-experience payments; Resend sends email; Turnstile protects public forms.
- Treat credentials and secret values as opaque. Never copy them into source, Memory Bank files, test fixtures, logs or evidence.
- The project is not affiliated with lottery organizations and does not sell lottery tickets or accept wagers. Preserve the entertainment-only boundary.

## Analytics, privacy and CSP

- Google Analytics 4 is the only analytics provider; there is no consent banner or second tag. The measurement ID comes from the public build-time variable `NEXT_PUBLIC_GA_MEASUREMENT_ID`; `.github/workflows/deploy-open-next.yml` validates it before the build, forwards it to the OpenNext build and verifies the compiled output contains the loader and config.
- `app/layout.js` renders one `next/script` loader and one inline `gtag('config')` through `app/lib/google-analytics.js`, which accepts only IDs matching `^G-[A-Z0-9]+$` and renders nothing when the value is absent or malformed.
- GA4 Enhanced Measurement history tracking owns client-side page views, including back and forward navigation; do not add a manual route-change `page_view` event or disable the initial page view. Enhanced Measurement history page views use raw URLs and previous URLs, so sensitive URLs must be cleaned before hydration and analytics load and sensitive link clicks must use full document navigation.
- `app/lib/google-analytics.js` also exports `sanitizeAnalyticsUrl`, `applySensitiveUrlGuard`, `buildSensitiveUrlGuardScript`, `PENDING_CHECKOUT_SESSION_STATE_KEY` and `REVEAL_RECOVERY_STATE_KEY`. Both inline browser scripts (the guard and the GA initializer) are static script text; do not serialize minified application functions with `.toString()` because Next.js production minification injects an undefined `__name` helper (Spec 337). The root layout's inline guard removes `session_id`, `payment_id` and `recipientEmail` with exact name matching (not inherited object keys), stores the homepage payment session id in `history.state.lpcCheckoutSessionId`, masks Stripe reveal paths `/reveal/(cs_|pi_)...` (including percent-encoded prefixes, decoded for classification) to `/reveal` before hydration and analytics load, and stores the decoded reveal id in private `history.state.lpcRevealRecoveryId`. Next.js hydration still receives the `[revealId]` route param from the server payload; a later `/reveal` reload with a validated recovery id performs `location.replace('/reveal/<id>')` so server verification runs again and masks the address back to `/reveal`; ordinary `/reveal` visits do not redirect. The guard captures the native `history.replaceState` before wrappers, forces full navigation for same-origin links from remaining sensitive locations, and cleans a sensitive restored address only on `pageshow` with `persisted === true`. Masking at startup is essential because gtag.js stores the initial URL and wraps `history.replaceState`: masking only on `pageshow` let Next.js's bfcache-restore `replaceState` emit a delayed `page_view` with the raw reveal URL as `page_referrer` (Spec 337 review remediation). Ordinary URLs and bfcache are unchanged. `app/reveal/[revealId]/layout.js` sets `metadata.referrer = 'no-referrer'` so raw reveal URLs cannot become destination referrers; the GA inline initializer sets sanitized `page_location`/`page_referrer` before `gtag('config')`. Gift-delivery redirects do not include recipient email; the reveal page reads it from verified `/api/verify-session` metadata (returned only for gift packages) and closes with full navigation. Spec 337 regression coverage lives in `__tests__/google-analytics.test.js` and `tests/visual/security-headers.spec.ts` (including a bfcache-enabled Chromium launch with `ignoreDefaultArgs: ['--disable-back-forward-cache']` and waits past the GA4 batch window); `tests/visual/impact-map.json` maps the helper to the security-headers browser spec.
- The CSP in `next.config.mjs` allows the core GA4 collection hosts (`www.google-analytics.com`, `region1.google-analytics.com`, `analytics.google.com`, `region1.analytics.google.com`) plus `googletagmanager.com` for the loader; it does not allow advertising endpoints such as `stats.g.doubleclick.net` or `www.google.*/ads/ga-audiences`.
- The Privacy Policy at `/privacy` discloses Google Analytics 4 collection, first-party `_ga`/`_ga_KJ761JL5FD` cookies, the link to Google's privacy policy, and that payment identifiers and recipient email addresses are removed from page URLs and referrers sent to Google Analytics.

## Testing, CI and visual evidence

- **Unit/component:** Vitest and Testing Library.
- **Browser:** Playwright Test with Chromium projects for desktop, mobile-390 and mobile-412. Accessibility checks use the existing `@axe-core/playwright` integration.
- **Visual selection:** `tests/visual/impact-map.json`, `tests/visual/shard-plan.json` and the selector/planner scripts determine coverage. Unknown or unclassified inputs must remain fail-closed.
- **Current Visual QA topology:** six regular per-project shards, two workers per runner, plus the separate single-worker cinematic job when the selected specs require it. The workflow and committed shard plan are authoritative if this changes.
- **PR verification:** the current PR workflow publishes exactly six categories: QA Checker, PR Scope Verification, Protected File Changes, Verification Integrity, Governance and Workflow Verification, and Dependency Health & Vulnerability Review. Visual QA, the unit suite, TypeScript, build and CodeQL are supporting evidence inside those categories, not extra categories.
- **Evidence retention:** temporary screenshots, traces and generated captures belong in ignored storage or CI artifacts. Keep committed evidence only when it is curated, justified and referenced by its Spec Kit record. Approved visual baselines and production artwork are separate from temporary evidence.

## Stable constraints and references

- Production build output must remain strictly below **495 MiB**; use a fresh measurement for each task that runs a build.
- `.docs/` is a task-selected reference library and is read-only during normal work.
- `AGENTS.md` is the sole repository governance authority. Do not reproduce or modify its policy in this context file.
- Detailed, task-specific implementation contracts, test outcomes and limitations belong in the corresponding `specs/<feature>/` record. This file should retain only information useful across multiple tasks.
