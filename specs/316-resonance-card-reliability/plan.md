# Implementation Plan: Resonance Card reliable preparation, preview and sharing

**Branch**: `freebuff/b9af85bf267ff58cf8277f99` | **Date**: 2026-12-18 | **Spec**: `specs/316-resonance-card-reliability/spec.md`

**Input**: Feature specification from `specs/316-resonance-card-reliability/spec.md`

**Status**: Implemented and verified locally (2026-12-18); PR #2197 open for owner review

## Summary

Fix the Resonance Card failure at its measured source: the 15-second overall generation timeout expires during software-WebGL still rendering and PNG encoding. Raise the bounded window to 60 seconds, add a truthful 15-second slow status, identify every preparation stage with typed errors and captured causes, add a preview decode step before readiness, remove visible HEX text from the finished card, and make sharing/saving capability-based and explicit: native image sharing only with confirmed `canShare`, Save PNG always available for a valid card, separately labelled Share as text, no automatic fallback on generation/image-share failure, and Retry in the actionable error state. Preserve the production Three.js still + Canvas 2D chrome architecture, 1200 × 1500 composition and all unrelated Lucky Meter behaviour.

## Technical Context

**Language/Version**: JavaScript / JSX on the existing Next.js App Router stack; repository runtime Node.js 26.x (workspace Node v24.22.1 used for local checks, recorded limitation)

**Primary Dependencies**: Existing React, Next.js, Three.js, Canvas 2D, Vitest, Playwright and Sharp only; no dependency or lockfile change

**Storage**: No database or schema change. Saved readings remain in existing visitor Local Storage; no cross-visitor sharing

**Testing**: Existing Vitest suites (`__tests__/lucky-meter-share-card.test.js`, `lucky-meter-share-card-model.test.js`, `lucky-meter-share-card-still.test.js`, `lucky-meter-share.test.js`, `resonance-card-share-dialog.test.jsx`), Resonance Card Playwright specs (`tests/visual/lucky-meter-resonance-card.spec.ts`, `tests/visual/lucky-meter-resonance-card-fit.spec.ts`) across desktop, mobile-390 and mobile-412

**Target Platform**: Cloudflare Workers / OpenNext via existing configuration; unchanged

**Project Type**: Single Next.js web application

**Performance Goals**: Keep the measured production card generation path and 1200 × 1500 output; add no renderer, preloader or dependency. Bounded preparation window about 60 seconds with slow status after 15 seconds.

**Constraints**: Preserve approved card artwork/typography/composition, complete uncropped production instrument, phone readability thresholds, historical Spec 314 artifacts, existing visual baselines, impact map/shard-plan registration and unrelated Lucky Meter behavior. No visible HEX on the finished image.

**Scale/Scope**: Card module, sharing helper, share dialog, small DailyResonance/CSS wiring, focused unit/component/Playwright coverage, small evidence set and Spec 316 artifacts.

## Root Cause and Measurements

The merged Spec 314 overall timeout was `GENERATION_TIMEOUT_MS = 15000` in `app/lib/lucky-meter/share-card.js`. It was not a clipboard permission failure.

Local production-build measurements (Playwright Chromium, `127.0.0.1` production server):

- Software WebGL (SwiftShader), no CPU throttle: 10.3–14.7 s total; scene creation/render about 7.5–11.7 s, PNG encode about 2.5–2.9 s.
- Standard flags: about 5.3 s (scene about 4.3 s, encode about 0.48 s).
- Fonts/assets: about 0.1–0.4 s.
- CPU throttled 4× + SwiftShader reproduction of the owner report: dialog shown 317 ms, fonts/assets 395 ms, 2D context 399 ms, host appended 449 ms, WebGL context 515 ms, scene disposed 12,383 ms, `toBlob` started 12,403 ms, timeout/context loss about 15,236 ms, `toBlob` never returned, dialog showed `We couldn't prepare the card preview.`, fallback failed, share button showed `Unavailable`, host count 0.
- Under 3× throttle generation succeeded in 14.7 s, confirming the 15-second cap sat inside normal slow-device variation during PNG encoding.

## Constitution Check

- Single source of truth: follows `AGENTS.md`, Spec Kit sequence and `PR_SUBMISSION.md`.
- Verify before acting: production build measured, failure reproduced, repository state, feature registry and current branch verified.
- Protect core systems: no Stripe, auth, database, deployment or secrets changes.
- Resource conservation: Spec 316 evidence stays small; historical Spec 314 artifacts are read-only.
- Scope: card generation/preview/image sharing/PNG saving/visible HEX correction and necessary tests/evidence only.

## Design

### `app/lib/lucky-meter/share-card-model.js`

- Extend `ResonanceCardError` with optional `{ stage, cause }` metadata while keeping stable `code` and `name`.
- Export a stage-reason helper used by the dialog to show a specific human-readable reason per error code without exposing internal stack details.

### `app/lib/lucky-meter/share-card.js`

- Raise `GENERATION_TIMEOUT_MS` to 60000 and export it for tests/diagnostics.
- Treat required card assets (sky, seal, leaf) as a typed `assets-unavailable` failure with captured cause; font errors already map to `fonts-unavailable` (capture cause).
- Wrap scene dependency imports, `createLuckyMeterScene`, unavailable/error callbacks and thrown scene creation in `scene-create-failed`/`webgl-unavailable`; pass `onContextLost` and detect context loss before/after artwork wait, before/after still render and before canvas copy (`context-lost`); map thrown/unrendered still frames to `render-failed` and Canvas copy/chrome drawing errors to `compose-failed`.
- Keep timeout (`timeout`), PNG encode (`encode-failed`) and File creation (`file-create-failed`) typed with causes; ensure cleanup of scene, artwork lease and temporary host in `finally` for every path, and disposal of a late scene after cancellation/timeout.
- Remove the raw HEX from the plaque meta line (draw palette label only); keep stored HEX internal for swatch, palette strip and scene state.

### `app/lib/lucky-meter/share.js`

- Add `decodePreviewImage(url, options)` that decodes the object URL (prefer `Image.decode()` with load/error fallback), verifies 1200 × 1500 dimensions, and supports timeout/abort cleanup of handlers.
- Change `shareDailyResult` image path: when `imageFile` is supplied, use native share only when `navigator.share` exists and `canShareImageFile` confirms explicit `true`; return documented outcomes for shared, cancelled (`AbortError`), failed (with captured error) and unsupported. Never fall through to clipboard or text sharing on the image path. Keep the existing text-only flow and `copyShareText`, `saveShareFile`, `buildShareText` behavior unchanged.

### `components/ResonanceCardShareDialog.jsx`

- Generate once per attempt with abort support; add URL creation (`preview-url-failed`) and preview decode (`preview-decode-failed`) stages; maintain slow status timer (15000 ms) showing `Still preparing your Resonance Card…` with no percentage; revoke object URLs on close/unmount/failure/retry and ignore late results.
- Error state shows `We couldn't prepare the card preview.` plus the specific stage reason, stores code/stage/underlying detail in data attributes, and offers Retry and a distinct Share as text action. No automatic `onFallback`, no auto close on failure.
- Ready state: preview alt without HEX; actions matched to capability:
  - `Share image` primary only when `canShareImageFile` accepts the file; synchronous activation calls `shareDailyResult(result, { imageFile })`. Shared closes; cancelled keeps preview open, clears status, no clipboard; failure keeps preview usable, reports actual failure, offers Save PNG and Share as text, never copies or implies image share.
  - `Save PNG` always present and available when a valid card exists; primary styling when image sharing is unsupported.
  - `Share as text` separately labelled; uses the existing text share/clipboard flow, reports copied/shared/failed truthfully, cancellation keeps preview open with no clipboard.
- Preparing state: loading card with slow status and a working Cancel button alongside the close control; focus trap remains active for every state.
- Remove `onFallback` prop; the dialog owns explicit text sharing.

### `components/DailyResonance.tsx` and `app/globals.css`

- Remove the now-unused automatic fallback handler/status timer/labels and stop passing `onFallback`; keep Share controls opening the dialog from the saved result.
- Add minimal scoped error-reason styling under existing `.resonance-share-*` rules; no layout/artwork changes.

### Tests and evidence

- Unit tests: model error metadata/description; card renderer timeout default/override, slow failures, every stage error/cause, cleanup, context loss, no visible HEX, exact palette/reading; share helper image capability/failure/cancel/unsupported/no fallback and preview decode success/failure/timeout/abort/dimensions; still mode context-loss callback.
- Component dialog tests: slow status >15 s with no percentage, decode failure/URL failure/cleanup, error state Retry + explicit Share as text, capability supported/unsupported/throwing, synchronous share activation, cancel/failure with no clipboard, Save PNG availability, explicit text sharing, stale/retry/reopen cleanup, no auto fallback.
- Playwright: update `lucky-meter-resonance-card.spec.ts` evidence path to Spec 316 and small evidence set; fresh-context Start → reading → Share → decoded preview → Save PNG journeys verifying preview blob hash equals downloaded PNG, stored values, alt, full instrument, palette strip, colour swatch distance and canvas fillText absence of HEX; slower-than-15 s success; error/Retry/Share as text state; capability/unsupported/share failure/cancel; explicit text share; PNG save; duplicate/stale/cancel cleanup including WebGL context loss and object URL revocation tracking; keep desktop/mobile-390/mobile-412 coverage and never write Spec 314 evidence. Keep fit spec and impact map/shard plan registered; update shard weight if measured runtime changes.
- Evidence: two production-rendered real-visitor cards (spring and autumn show distinct colour names/swatches) plus one phone-390 preview and `measurements.md` with root cause, timings, repaired behavior, coverage, evidence hashes and limitations.

## Project Structure

### Documentation (this feature)

- `specs/316-resonance-card-reliability/spec.md`
- `specs/316-resonance-card-reliability/plan.md`
- `specs/316-resonance-card-reliability/tasks.md`
- `specs/316-resonance-card-reliability/checklists/requirements.md`
- `specs/316-resonance-card-reliability/evidence/measurements.md` + small card/preview images

### Source Code (repository root)

- `app/lib/lucky-meter/share-card-model.js`
- `app/lib/lucky-meter/share-card.js`
- `app/lib/lucky-meter/share.js`
- `components/ResonanceCardShareDialog.jsx`
- `components/DailyResonance.tsx`
- `app/globals.css` (scoped share dialog error styling only)
- `__tests__/lucky-meter-share-card.test.js`, `__tests__/lucky-meter-share-card-model.test.js`, `__tests__/lucky-meter-share-card-still.test.js`, `__tests__/lucky-meter-share.test.js`, `__tests__/resonance-card-share-dialog.test.jsx`
- `tests/visual/lucky-meter-resonance-card.spec.ts` (fit spec and its coverage retained)
- `tests/visual/shard-plan.json` (only if timing update is justified)
- `.specify/feature.json`, `memory-bank/{activeContext,progress,techContext}.md`

## Complexity Tracking

No new abstractions beyond typed stage errors and one preview decode helper; no new dependency, renderer, preloader, service or storage. Complexity remains in the existing card/dialog files and focused tests.

## Verification Plan

- Focused and full Vitest suites; `pnpm exec tsc --noEmit`; Prettier write/check on changed supported files (not unrelated reformatting).
- Production build with measured `.next` + `public` size below 495 MiB; restart local production server for Playwright.
- Targeted Playwright Resonance Card specs on production across desktop, mobile-390, mobile-412 where environment permits; record timings and evidence hashes.
- `SPEC_KIT_BASE_REF=37cf775... ./freebuff-verify.sh --pre-submit`; verify Spec 314 artifacts, dependencies and unrelated Lucky Meter files unchanged.

## Outcome (2026-12-18)

- Root cause confirmed as the 15 s timeout expiring during software-WebGL scene render and PNG encoding; the bounded window is now 60 s with a truthful 15 s slow status.
- Focused Vitest 6 files / 167 tests, full Vitest 169 files / 2,179 tests, `tsc --noEmit`, Prettier on changed supported files and the production build (472.7 MiB, below 495 MiB) passed.
- Production Playwright passed: Resonance Card desktop 10/10 (6.0 m), mobile-390 + mobile-412 12 passed / 8 desktop-only skipped (4.4 m), production-font fit 3/3 (43.6 s). Scheduler test passed initially with the 680,000 ms weight retained. The 650,000 ms weight placed the Resonance Card spec in shard 2 after shard 1 hit the 25-minute limit on PR #2196 and PR #2197, but Visual QA run 50241630670 then cancelled shard 2 at 25m0s. A local two-worker production run of the full spec with the added slow-window, stage-failure and File/preview tests measured 965.5 s across the three projects (desktop 8.6 min; mobile-390 + mobile-412 7.5 min), so the measured weight is 970,000 ms; the card spec moves to shard 1 and the shard estimates balance at 1,995,100 ms / 1,992,250 ms. Visual QA run 50270693325 and its shard-1 rerun on head e2eeb8c then cancelled shard 1 at 25m0s while shard 2 passed in 18m45s with two retried tests. A 1,500,000 ms card allowance then overloaded shard 2 in run 50282080557, which cancelled both shards at 25m0s. A 1,210,000 ms card weight with per-spec durations from the full green CI run 50252240934 (head 78a4e3e) then passed shard 2 in 14.9m in run 50291855182 (head 96bfa60) while the card shard was cancelled at 25m0s. The plan keeps those measured per-spec CI durations and uses a 1,600,000 ms scheduling weight for the card spec (1,151,200 ms measured plus an allowance for its long desktop group and mobile tail, not a new measured duration); the recorded-weight estimates balance at 2,598,900 ms / 2,602,100 ms (12 specs / 13 specs) while per-task simulations using that run's timings are about 18.3 min / 21.9 min. The cleanup test names its `webglcontextlost` handler and removes it with the same reference after assertions.
- Small Spec 316 evidence set: `card-real-spring.png`, `card-real-autumn.png`, `preview-phone-390.png` and `evidence/measurements.md`; Spec 314 evidence and artifacts untouched; dependencies, audio, sound files/timing, celebration, selection logic and unrelated features unchanged.
- Limitations: headless Chromium with software WebGL only; no physical phone/OS share sheet/hardware GPU; local Node v24.22.1 vs required 26.x; native file share support/failure/cancel paths use context mocks.

## PR #2197 review fixes and conflict resolution (2026-12-18)

- Merged `main` at `80858ea50316bf3fb7571c1639f7515346959a6a` and resolved the only conflict (`.specify/feature.json`) to keep the Spec 316 feature pointer.
- Fixed valid review findings without changing card visuals or live-meter behavior: `decodePreviewImage` requires `decode()` when available and uses load/error only as the no-decode fallback; `createLuckyMeterScene` accepts an optional `onError` and forwards frame exceptions so `drawProductionStill` keeps the original renderer error as the `render-failed` cause; `canShareImageFile` additionally requires `navigator.share`; browser versus unit/component coverage is now attributed accurately in Spec 316 artifacts.
- Re-verified: focused Vitest 7 files / 218 tests PASS; full Vitest 169 files / 2,186 tests PASS; `tsc --noEmit` PASS; Prettier check PASS; pre-submit gate PASS with `SPEC_KIT_BASE_REF=80858ea50316bf3fb7571c1639f7515346959a6a`.
- Re-ran the full Resonance Card Playwright spec locally after the review fixes: 22 passed, 8 desktop-only skipped, 8.5 m, no retries; the boundary fixture and File/preview decoding failure tests passed (2 passed, 1.5 m). Rebalanced `tests/visual/shard-plan.json` to per-spec durations measured in the full green CI run 50252240934 (head 78a4e3e) and a 1,600,000 ms card scheduling weight (1,151,200 ms measured plus an allowance for its long desktop group and mobile tail), after run 50291855182 passed shard 2 in 14.9m while the card shard was cancelled at 25m0s with the earlier 1,210,000 ms card weight; the plan keeps recorded-weight estimates balanced at 2,598,900 ms / 2,602,100 ms and per-task simulations at about 18.3 min / 21.9 min under that run's timings.
