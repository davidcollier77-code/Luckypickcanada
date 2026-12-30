# Implementation Plan: Community Stories feedback and short laptop Lucky Meter Start visibility

**Branch**: `freebuff/5d3c80848bc635435c92aa2b` | **Date**: 2026-12-30 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/342-story-feedback-lucky-meter-start/spec.md`

## Summary

Fix the Community Stories submission failure and missing feedback with a small shared form-contract module, a corrected redirect to `/map`, same-tab draft preservation and visible success/error feedback inside the existing story dialog. Separately, add one short-desktop-height CSS rule in `app/globals.css` that caps the ready `.lucky-meter-stage` width from available viewport height so the existing Start button fits at 1280 × 720 and 1366 × 768 without touching mobile, tablet or larger desktop layouts. Add focused unit and Playwright regressions for both defects.

## Technical Context

**Language/Version**: JavaScript/TypeScript for the existing Next.js 16.5.3 App Router / React 19.3.1 application; Node.js 26.15.1 and pnpm 10.30.3 in this workspace.

**Primary Dependencies**: None added or changed. Existing Turnstile field, spam protection, modal/focus-trap, Tailwind and Playwright/Vitest tooling are reused.

**Storage**: Browser `sessionStorage` for the temporary failed-submission story draft only. No database schema, Neon, Stripe or Resend changes.

**Testing**: Vitest endpoint and shared-contract tests in `__tests__/lucky-stories-submission.test.js`; added mismatch test in `__tests__/spam-protection.test.js`; updated source guard in `__tests__/homepage-content-refresh.test.js`; Playwright feedback coverage in `tests/visual/lucky-stories-pagination.spec.ts`; Playwright laptop/mobile/larger-desktop Start coverage in `tests/visual/lucky-meter-responsive-composition.spec.ts`.

**Target Platform**: Next.js App Router deployed to Cloudflare Workers through the existing OpenNext adapter; Chromium desktop and mobile Playwright projects.

**Project Type**: Web application.

**Performance Goals**: No new dependency, network request, asset or renderer work. The shared module is tiny client/server-safe helper code. The CSS change is one media-query rule.

**Constraints**: Keep existing spam protection, Turnstile validation, rate limiting, validation attributes, modal focus behaviour and draft only in same-tab storage. Keep the Lucky Meter artwork, geometry, aspect ratio, colours, typography, animations, audio, rendering quality and performance settings unchanged; desktop short-height adjustment only; production build strictly below 495 MiB.

**Scale/Scope**: `app/lucky-story-form.js` (new shared contract), `app/api/lucky-stories/route.js`, `app/lucky-map-of-canada/lucky-map-of-canada.js`, `app/globals.css`, focused tests, `tests/visual/impact-map.json`, Spec 342 artifacts, `.specify/feature.json` and Memory Bank records.

## Constitution Check

- `AGENTS.md`, `PR_SUBMISSION.md`, `.specify/memory/constitution.md`, the Memory Bank files, `.docs/manifest.json`, `.freebuff/testing.md`, `.freebuff/security.md`, `.freebuff/polishing.md` and both Playwright skill files were read before implementation.
- No protected file, governance file, dependency, workflow, secret, payment, database, authentication or deployment configuration is changed. `.specify/feature.json` is task state.
- The required Spec Kit sequence specify → plan → tasks → implement is recorded under `specs/342-story-feedback-lucky-meter-start/`. Optional research/data-model/contract artifacts are not needed; the design is narrow and verified with automated checks.
- The change preserves the entertainment-only product boundary and introduces no new service or cost.

## Design Decisions

1. **One shared Turnstile action source.** Add `app/lucky-story-form.js` (client- and server-safe, no server-only imports) exporting `LUCKY_STORY_FORM_NAME = 'lucky-stories'`, the feedback parameter names/messages, a redirect URL builder and safe draft helpers. The map passes `action={LUCKY_STORY_FORM_NAME}` to `TurnstileField`; the API route passes `formName: LUCKY_STORY_FORM_NAME`. The server's existing `result.action !== formName` check is unchanged.
2. **Redirect to the form's page with feedback parameters.** The API route redirects with 303 to `/map?storyShared=1` on success or `/map` with `storyError` set to an allowlisted server message on failure (using URLSearchParams encoding). The shared module bounds the text before inserting it and replaces any unknown or oversized value with the generic fallback. Both `/map` render/reload paths read those parameters.
3. **Visible feedback and draft restoration in the existing dialog.** The map component reads the result parameters on mount, opens the existing Community Stories dialog, shows a `role="status"` success message or `role="alert"` error message directly above the form, and removes only the result parameters from the address bar with `history.replaceState`. Before the native form POST, the valid form's name, province and story are saved to same-tab `sessionStorage`; on error they are restored into the now-controlled fields; on success the draft is cleared and fields reset. Storage access is guarded with try/catch. The error message is treated as plain text (React escaping), bounded and accepted only when it matches a known server validation, spam-protection or story-save message; empty, unknown or oversized values fall back to a generic safe message so a crafted link cannot impersonate an official alert.
4. **Preserve all form contracts.** Field names, required/min/max attributes, honeypot, province options, character counter, endpoint, method, submit id, `onSubmit` duplicate-submit guard, modal focus trap and button behaviour stay the same; only values become controlled and the Turnstile action uses the shared constant.
5. **Height-derived responsive stage cap for short laptops.** Add one rule after the existing desktop ready-state rules in `app/globals.css`:
   `@media (min-width: 1024px) and (min-height: 561px) and (max-height: 860px) { .lucky-meter-experience[data-finished="false"] .lucky-meter-stage { max-width: min(32rem, calc(76svh - 141.36px)); } }`.
   The ready layout uses 96 px top + 32 px bottom padding, an 8 px Start-slot margin and a 50 px button = 186 px overhead; with the existing 0.76 stage aspect ratio, `(100svh - 186px) * 0.76` is the largest stage width that keeps the Start button above the bottom padding, written without unsupported `calc()` multiplication as the equivalent `76svh - 141.36px`. At 1280 × 720 the cap is 405.84 px; at 1366 × 768 it is 442.32 px; at 1024 × 768 the cap (442.32 px) is larger than the existing 44% width (429.44 px), so nothing changes; at 1440 × 900 and taller the height guard does not match. Mobile/tablet widths and landscape phones keep their existing rules; finished-state rules are untouched.
6. **Focused regression coverage.** Add endpoint/shared-contract/mismatch tests, update the existing source guard that locked in the wrong client action, add a Playwright feedback/draft test on `/map`, and add Playwright tests at 1280 × 720 and 1366 × 768 verifying Start is in the viewport, enabled, focusable and operable, plus preservation checks at 1440 × 900, 1920 × 1080, 1024 × 768 and both phone widths.

## Project Structure

### Documentation

```text
specs/342-story-feedback-lucky-meter-start/
├── spec.md
├── plan.md
├── tasks.md
└── checklists/requirements.md
```

### Source and tests

```text
app/lucky-story-form.js                               # shared form name, result params/messages, redirect and draft helpers
app/api/lucky-stories/route.js                        # shared form name and /map result redirects
app/lucky-map-of-canada/lucky-map-of-canada.js        # shared Turnstile action, controlled fields, feedback and draft restore
app/globals.css                                       # short desktop-height stage width cap for the ready state
__tests__/lucky-stories-submission.test.js            # new endpoint/contract/action-mismatch regressions
__tests__/spam-protection.test.js                     # Turnstile action mismatch rejection regression
__tests__/homepage-content-refresh.test.js            # corrected map form source guard
tests/visual/lucky-stories-pagination.spec.ts         # browser feedback and draft restoration test
tests/visual/lucky-meter-responsive-composition.spec.ts # laptop Start visibility and preserved layout tests
tests/visual/impact-map.json                          # map shared form module to the existing map specs
.specify/feature.json                                 # active Spec Kit task pointer
memory-bank/activeContext.md                          # current task handoff snapshot
memory-bank/progress.md                               # durable milestone entry
memory-bank/techContext.md                            # durable facts if useful
```

**Structure Decision**: Keep production changes inside existing files plus one small shared contract module. No component, route, dependency, asset or stylesheet is added.

## Verification Plan

| Check                                    | Command / method                                                                                                                                                                                                                                                  |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pre-change baseline                      | Source inspection plus Playwright measurement at 1280 × 720, 1366 × 768, 1440 × 900, 1920 × 1080, 1024 × 768, 390 × 844 and 412 × 915 recorded before editing                                                                                                     |
| Formatting                               | `pnpm exec prettier --write` / `--check` on new supported files; do not reformat unchanged-baseline files with whole-file Prettier failures                                                                                                                       |
| Focused unit regressions                 | `pnpm exec vitest run __tests__/lucky-stories-submission.test.js __tests__/spam-protection.test.js __tests__/homepage-content-refresh.test.js __tests__/lucky-stories.test.js __tests__/lucky-stories-refresh.test.js __tests__/lucky-stories-pagination.test.js` |
| TypeScript                               | `pnpm exec tsc --noEmit`                                                                                                                                                                                                                                          |
| Map browser feedback                     | `pnpm exec playwright test tests/visual/lucky-stories-pagination.spec.ts --project=desktop`                                                                                                                                                                       |
| Lucky Meter laptop and preserved layouts | `pnpm exec playwright test tests/visual/lucky-meter-responsive-composition.spec.ts --project=desktop` plus focused arrival-entry/composition checks and mobile project checks                                                                                     |
| Repository pre-submit                    | `SPEC_KIT_BASE_REF=d5e405c ./freebuff-verify.sh --pre-submit`                                                                                                                                                                                                     |
| Production build and size                | Fresh `pnpm run build`; measure combined `.next` + `public` bytes (with and without `.next/cache`) and confirm strictly below 495 MiB (519,045,120 bytes)                                                                                                         |
| QA applicability/scope review            | `.github/scripts/pr_applicability.py --classify-build --classify-visual` on the final change list and self-review against all six PR report categories                                                                                                            |
| Diff review                              | Review complete `git diff` and status; confirm no unrelated file changed                                                                                                                                                                                          |

## Risks and Mitigations

- **User text in URLs or logs.** Only an allowlisted server error message is placed in the URL; names and stories stay in same-tab `sessionStorage` and the POST body. The shared module bounds the value before redirect construction and the client renders only allowlisted escaped text, with a generic fallback for unknown values.
- **Hydration mismatch from reading storage during render.** The URL result and draft are read in a mount `useEffect`, not during SSR or the initial render.
- **Lost form values.** The draft is saved on the form's submit event only after native validation passes, and guarded with try/catch; feedback still renders if storage is unavailable.
- **Mobile or large-desktop Lucky Meter regression.** The CSS rule is nested in a short-desktop-height media query (`min-width: 1024px`, `min-height: 561px`, `max-height: 860px`) and applies only to the ready stage's max-width. Browser tests verify unchanged stage sizes at 1024 × 768, 1440 × 900, 1920 × 1080, 390 × 844 and 412 × 915.
- **Existing Prettier baselines.** Only run formatting on new files and check changed files; do not reformat unrelated baseline lines.
- **Existing test locking the wrong action.** Update `__tests__/homepage-content-refresh.test.js` to the shared action contract and add explicit mismatch coverage.

## Complexity Tracking

No constitution violations or additional architecture are introduced. One shared module, one CSS media-query rule and focused regressions cover the complete scope.
