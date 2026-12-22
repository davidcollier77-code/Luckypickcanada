# Implementation Plan: Crystal Ball reading share action

**Branch**: `freebuff/b19e4714e4852887e67b6d59` | **Date**: 2026-12-22 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/330-crystal-ball-reading-share/spec.md`

## Summary

Add a small, visually secondary "Share This Reading" button inside the completed Crystal Ball fortune panel. The button shows only when a non-empty normalized reading exists and the experience is idle, including restored daily fortunes. It invokes native sharing synchronously from the click, falls back to the clipboard with the complete message and canonical URL, and shows a visible prompt fallback when clipboard access is unavailable. It treats share cancellation as quiet and never shares the follow-up question or answer. Extend the existing Playwright interaction and mobile-fit coverage, route Crystal Ball component changes in the Visual QA impact map, and add selector regression coverage. Preserve all fortune and follow-up generation, storage, restore, daily-limit and top-level page-share behaviour.

## Technical Context

- **Language/Version**: TypeScript, React 19 and CSS Modules in the existing Next.js 16 App Router application; repository runtime is Node.js 26.x and pnpm 10.30.3.
- **Primary Dependencies**: Existing React, Motion, Next.js and Playwright Test only; no dependency changes.
- **Storage**: Existing daily Crystal Ball localStorage record (`luckyPickCanada:crystalBallDailyFortune:v1`) is read as before; no storage format or write behaviour changes.
- **Testing**: Existing `tests/visual/crystal-ball-interactions.spec.ts` (desktop project) and `tests/visual/crystal-ball.spec.ts` (desktop, mobile-390, mobile-412 projects); Vitest selector regression in `__tests__/playwright-smart-scheduling.test.js`.
- **Target Platform**: Responsive web browsers, with mobile touch targets at least 44 px.
- **Project Type**: Next.js App Router website.
- **Performance Goals**: No meaningful performance change; one conditional button and one status line render only after a reading completes. Share work runs only on click.
- **Constraints**: No new renderer, sharing service, dependency, route, storage key or analytics. Preserve existing visuals, wording and behaviour. Keep the production build strictly below 495 MiB.
- **Scale/Scope**: One component, its CSS module, two existing Playwright specs, the visual impact map, one selector regression test, Spec Kit artifacts and Memory Bank records.

## Constitution Check

- **Single source of truth**: Current `AGENTS.md`, `PR_SUBMISSION.md`, Visual QA selector, scope checker and Spec Kit templates were reviewed; no governance files change.
- **Verify before acting**: The current component, styles, interaction and visual specs, impact map and selector regression tests were inspected before changes; the existing feature behaviour was verified with focused browser runs.
- **Required sequence**: The task follows specify → plan → tasks → implement; artifacts are recorded under `specs/330-crystal-ball-reading-share/`.
- **Protected systems**: No payment, authentication, database, deployment, secrets or protected files change.
- **Resource constraints**: No assets or dependencies are added; production build size remains a CI check and is not measured locally in the restored workspace.
- **Post-design re-check**: The design adds only conditional local UI, click-time browser sharing APIs and test coverage; no violation is introduced.

## Design Decisions

1. **Reading normalization and visibility**: Derive `shareableReading` from the trimmed `currentFortune`. Render the share block in the fortune panel only when `shareableReading` is non-empty and `status === 'idle'`. The existing `status` transition already covers restored fortunes, so no storage or restore logic changes.
2. **Click-time share invocation**: Call `navigator.share({ title, text, url })` synchronously inside the click handler to keep the visitor's tap activation. Build the message from the canonical URL constant, a Lucky Pick Canada introduction and the normalized reading only. Handle both synchronous throw and rejected promise; a rejection named `AbortError` returns quietly.
3. **Fallback chain**: When native sharing is unavailable, write the complete message and URL through `navigator.clipboard.writeText`. When clipboard writing is missing, throws or rejects, open `window.prompt` with the complete message and show a visible status. The prompt fallback is visible and does not add new UI systems.
4. **Local status**: Keep a separate `readingShareStatus` beside the button so the existing top-level page-share status and generic Share button stay untouched. Clear this status when a new reading starts.
5. **Restrained styling**: Add a bordered pill button and status wrapper in `CrystalBall.module.css` using existing colour tokens, a `min-height: 44px` touch target and reduced-motion overrides. Do not change the fortune panel layout, theme or existing controls.
6. **Tests and Visual QA mapping**: Extend the existing interaction spec with deterministic mocked fortunes for visibility timing, native payload, clipboard fallback, cancellation and prompt fallback. Add a restored-fortune mobile-fit and accessibility test to the visual spec that already runs in all three configured projects. Add `app/components/CrystalBall/**` to the Crystal Ball impact-map rule and a selector regression test that also checks a sibling path fails closed. Do not change shard weights.

**Research**: No material unknowns required additional research. The existing native share and share-status pattern, daily storage key, Playwright project topology and impact-map selector were inspected directly.

## Project Structure

### Documentation (this feature)

```text
specs/330-crystal-ball-reading-share/
├── spec.md
├── plan.md
├── tasks.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
app/components/CrystalBall/
├── CrystalBall.tsx                 # reading-share handler, state, button and icon
└── CrystalBall.module.css          # restrained button/status styles and reduced-motion overrides

tests/visual/
├── crystal-ball-interactions.spec.ts  # visibility timing, payload, fallbacks, cancellation
├── crystal-ball.spec.ts               # restored-fortune mobile fit and accessibility
└── impact-map.json                    # routes app/components/CrystalBall/** to Crystal Ball specs

__tests__/
└── playwright-smart-scheduling.test.js  # Crystal Ball component routing and fail-closed selector regression

memory-bank/
├── activeContext.md
├── progress.md
└── techContext.md
```

**Structure Decision**: Extend the existing Crystal Ball component, CSS module, Playwright specs and selector regression test. Create no new application file, test harness, dependency or sharing system.

## Complexity Tracking

No constitution violations or additional architecture are introduced.
