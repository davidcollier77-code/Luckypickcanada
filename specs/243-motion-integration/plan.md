# Implementation Plan: Motion Integration

**Branch**: `243-motion-integration` | **Date**: 2026-11-30 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/243-motion-integration/spec.md`

## Summary

Replace the direct `framer-motion@^13.1.0` declaration with the officially recommended `motion` package at the verified stable release (14.14.0), switch the Lucky Card reveal's imports to `motion/react`, and add one small shared foundation that owns the reduced-motion entrance contract. Timing, sequencing, markup, artwork, audio, renderers and user-facing behaviour stay unchanged.

## Technical Context

**Language/Version**: JavaScript (JSX-in-`.js` client component), Markdown; repository runtime Node.js 26.x, pnpm 10.30.3.

**Primary Dependencies**: `motion` 14.14.0 (peers `react`/`react-dom` `^18.0.0 || ^19.0.0`), React 19.3.1, Next.js 16.4.6, Tailwind CSS 4, Three.js 0.187, GSAP 3.15.1.

**Storage**: No storage change.

**Testing**: Vitest + Testing Library structural guards and a new pure-unit test for the Motion foundation; `tsc --noEmit`; `next build --webpack`.

**Target Platform**: Cloudflare Workers via the existing OpenNext adapter and Wrangler configuration; no platform change.

**Project Type**: Next.js App Router application.

**Performance Goals**: No new animation runtime, no additional animation frames or timers, and no change to the reveal's authored durations. The package swap keeps the same underlying implementation at the same major release.

**Constraints**: Preserve existing visuals, artwork, animation timing, audio and layout exactly. Do not touch Three.js, GSAP, Canvas, WebGL, Howler or confetti systems. Do not modify governance files. Keep the production build below 495 MiB.

**Scale/Scope**: One dependency swap, one import migration, one shared module, one component edit, two test files, three Spec Kit artifacts, the feature pointer and two Memory Bank records.

## Constitution Check

- **Single source of truth**: PASS — no governance rule is duplicated; the shared foundation documents only its own contract.
- **Verify before acting**: PASS — current `package.json`/lockfile, the npm registry metadata, the official Motion installation and upgrade guides, the reveal source, tests, Spec Kit gate and Memory Bank were inspected.
- **Implementation sequence**: PASS — specify → plan → tasks → implement, then verification.
- **Protect core systems**: PASS — no payment, authentication, database, hosting, secret or deployment configuration is touched.
- **Resource conservation**: PASS — no new service, paid tool or extra runtime; one package replaces another at the same release.
- **QA and governance**: PASS — the exact-path scope checker, Spec Kit gate, `PR_SUBMISSION.md` declarations and build-size gate shape the change.
- **Visual preservation**: PASS — timings, delays, easing, markup structure and rendered layers are unchanged by construction and pinned by tests.

## Project Structure

### Documentation (this feature)

```text
specs/243-motion-integration/
├── spec.md
├── plan.md
└── tasks.md
```

### Source files

- `package.json` — `motion` replaces `framer-motion` as the direct dependency.
- `pnpm-lock.yaml` — resolved Motion 14.14.0 graph.
- `app/lib/motion.js` — shared reduced-motion preference and entrance foundation.
- `app/lucky-card-reveal.js` — `motion/react` imports and foundation usage.
- `__tests__/lucky-card-reveal-presentation.test.js` — updated structural guard.
- `__tests__/motion-foundations.test.js` — new foundation unit test.
- `.specify/feature.json` — active feature pointer.
- `memory-bank/activeContext.md`, `memory-bank/progress.md` — task record and durable milestone.

**Structure Decision**: Use the existing `app/lib/` module convention for the React/DOM foundation and extend the reveal's existing structural test instead of adding a renderer-specific harness (the component is JSX in `.js` and cannot be rendered by the current Vitest pipeline).

## Design Decisions

- **Package**: `motion@14.14.0`, not `framer-motion@14.14.0`. The official Motion installation guide says to install `motion` and import from `motion/react`; the official upgrade guide says to uninstall `framer-motion`, install `motion` and swap the import path. Both packages publish 14.14.0, and `motion` depends on `framer-motion@14.14.0`, so the runtime implementation and size are the same.
- **Import path**: `motion/react` in the reveal and the foundation. The reveal is already a `'use client'` component, which the guide requires for App Router usage.
- **Reduced motion**: keep the reveal's existing pattern (`initial: false`, zero duration) but express it once in `entranceMotion`. This is a refactor of repeated literals, not a behaviour change.
- **Not abstracted**: the bespoke `useAnimate` sequence, the charging-aura branch that animates to different values under reduced motion, the canvas renderer, the audio scheduler and the glint layer stay as they are. Wrapping them would add indirection without removing duplication.
- **Lifecycle**: existing `animationControlsRef.current.stop()` cleanup and the unmount `stopAll()` path are untouched.
- **Legacy snapshot**: the tracked, unreferenced `app/lucky-card-reveal.js.orig` is outside the compiled graph and remains unchanged, as Spec 238 already recorded.

## Verification Approach

1. Install `motion@^14.14.0`, remove the direct `framer-motion` dependency, and confirm the lockfile resolves 14.14.0.
2. Run the focused Vitest files, then `tsc --noEmit`.
3. Run `./freebuff-verify.sh` (frozen install, Spec Kit gate, checker suites, TypeScript, full suite, build, size gate).
4. Record the measured `.next + public` size and confirm it is below 495 MiB.
5. Open one dedicated, non-draft PR and hand it to the owner without merging.
