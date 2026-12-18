# Tasks: Resonance Card reliable preparation, preview and sharing

**Feature**: `specs/316-resonance-card-reliability/spec.md`
**Plan**: `specs/316-resonance-card-reliability/plan.md`
**Branch**: `freebuff/b9af85bf267ff58cf8277f99`

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on incomplete tasks)
- **[Story]**: User story label (US1–US4) from spec.md

## Phase 1: Setup (Spec Kit and inspection)

- [x] T001 Inspect the merged Spec 314 implementation, tests, assets and failure path; reproduce and measure font/asset readiness, scene creation, WebGL availability, still rendering, Canvas composition, PNG encoding, timeout and dialog state on the production build.
- [x] T002 Verify feature registry/branches/PRs (main `37cf775`, no 316 refs, no open PRs), create `specs/316-resonance-card-reliability/` with spec, plan, tasks and checklist, and point `.specify/feature.json` to Spec 316.

## Phase 2: Foundational typed errors and generation reliability (US1, US2)

- [x] T003 [US1] Extend `ResonanceCardError` in `app/lib/lucky-meter/share-card-model.js` with optional stage/cause metadata and add a shared stage-reason description helper; add model tests.
- [x] T004 [US1] Update `app/lib/lucky-meter/share-card.js`: raise the bounded window to 60000 ms (exported constant), map font/asset/Canvas/WebGL/scene-creation/context-loss/render/composition/encode/File failures to typed stage errors with captured causes, detect `onContextLost`, dispose late scenes, keep cleanup complete, and remove the raw HEX from the card meta line without changing internal HEX usage or approved artwork.
- [x] T005 [US2] Update `app/lib/lucky-meter/share-card.test.js` and `lucky-meter-share-card-still.test.js` for the 60 s default/override timeout, all stage errors/causes, context loss, late-scene/lease/host cleanup, asset failures, File creation failure, no visible HEX, preserved palette/swatch/reading values and existing still/fit behavior.

## Phase 3: Preview decode, explicit sharing and dialog UX (US1, US2, US3)

- [x] T006 [US3] Update `app/lib/lucky-meter/share.js`: add `decodePreviewImage` with decode/load fallback, 1200 × 1500 dimension verification and abort/timeout cleanup; make `shareDailyResult` image path capability-checked, synchronous-activation safe, with no automatic clipboard/text fallback and truthful unsupported/failed/cancelled outcomes; keep text flow/helpers unchanged; update and extend `__tests__/lucky-meter-share.test.js`.
- [x] T007 [US1/US3] Rework `components/ResonanceCardShareDialog.jsx`: 15 s slow status without percentage, Cancel action during preparation, preview URL creation and decode stages with typed errors/underlying detail, object URL cleanup on failure/retry/close/unmount, actionable error state with Retry and distinct Share as text, no automatic fallback, capability-based ready actions (Share image only with confirmed `canShare`, Save PNG always for valid cards, separately labelled Share as text), synchronous native share activation, cancel keeps preview open with no clipboard, failure keeps preview usable and reports outcome, alt text without HEX, stale/duplicate guards.
- [x] T008 [US3] Update `components/DailyResonance.tsx` and minimal scoped `app/globals.css` rules to remove the unused automatic fallback handler/status labels and `onFallback` wiring, keep Share opening the dialog from the saved result, and style the dialog error reason.
- [x] T009 [US1/US3] Update and extend `__tests__/resonance-card-share-dialog.test.jsx` for slow status, no percentage, Cancel, preview URL/decode failures, cleanup, all error-state reasons, Retry recovery, explicit Share as text, capability supported/unsupported/throwing, synchronous share activation, image share failure/cancel no clipboard, Save PNG availability, text-share outcomes, stale preview/retry/reopen, duplicate generation guard and no auto fallback.

## Phase 4: Browser journeys, evidence and verification (US2, US3, US4)

- [x] T010 [US2/US4] Update `tests/visual/lucky-meter-resonance-card.spec.ts`: point evidence to Spec 316 (never rewrite Spec 314 evidence), keep all four desktop + mobile-390/412 fresh-context journeys, verify preview blob hash equals downloaded PNG hash, decoded preview, stored values/alt, full uncropped instrument, palette strip, colour swatch distance, canvas text with correct colour name and no visible HEX; keep desktop/mobile coverage and fit spec intact.
- [x] T011 [US1/US3] Add/update Playwright coverage for preparation passing 15 s and succeeding within 60 s, browser-exercised typed failures (fonts, missing WebGL, artwork assets, context loss, PNG encoding, File creation, preview decoding), native image share supported/unsupported/capability-check failure/failure/cancel, explicit text sharing and PNG saving, Retry recovery, cancellation during preparation, duplicate Share activation, and cleanup of WebGL contexts, temporary hosts, listeners and object URLs; real timeout, scene creation, still-frame error cause and stale/superseded results are covered by Vitest unit/component tests, not the browser spec; record timings and regenerate only the small Spec 316 evidence set plus `measurements.md`.
- [x] T012 [US4] Keep Resonance Card specs registered in `tests/visual/impact-map.json`; update `tests/visual/shard-plan.json` only if measured timing justifies it; run the scheduler test if changed.
- [x] T013 [US4] Run Prettier write/check on changed supported files, focused and full Vitest, `pnpm exec tsc --noEmit`, production build with `.next` + `public` size below 495 MiB, targeted Playwright on the production server, and `SPEC_KIT_BASE_REF=37cf775... ./freebuff-verify.sh --pre-submit`; review complete diff for scope and unchanged Spec 314/dependencies/unrelated files.
- [x] T014 [US4] Update `memory-bank/{activeContext,progress,techContext}.md` and Spec 316 artifacts with verified results, timings, evidence hashes and limitations; remove temporary diagnostic files; prepare final report and PR per repository workflow.
- [x] T015 [US1/US3] Address PR #2197 review findings and merge conflict: `decodePreviewImage` waits for `decode()` when available; production still-frame render errors forward through `createLuckyMeterScene`'s optional `onError` and stay as the `render-failed` cause; `canShareImageFile` also requires `navigator.share`; evidence/task wording distinguishes Playwright from Vitest coverage; merged `main` `80858ea` resolving `.specify/feature.json` to Spec 316. Verified focused 7 files / 218 tests, full 169 files / 2,186 tests, TypeScript, Prettier and pre-submit gate.
