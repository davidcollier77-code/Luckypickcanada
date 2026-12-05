# Verification Evidence — One Finale, Shared Systems and a Workbench Preview (Spec 271)

**Branch**: `freebuff/de975cee3a5a1fa1a3a9d487-spec-271`

**Base**: `main` at `e3c6ada0310b59ebfcbec4ef021e78f5b99f7b16`, the squash merge of PR #2126
(Spec 270). This is the first of the three approved PRs; it targets `main` and does not rewrite the
merged Spec 270.

**Date produced**: 2026-12-05, on the local branch with Node 26.14.0 and pnpm 10.30.3.

## Executed locally

| Check | Command | Result |
| --- | --- | --- |
| Focused suites and the neighbouring governance/performance suites | `pnpm exec vitest run __tests__/graphics-creative-workbench.test.js __tests__/lucky-meter-sky-audio-scene.test.js __tests__/lucky-meter-sky-writing.test.jsx __tests__/playwright-smart-scheduling.test.js __tests__/performance-monitor.test.js __tests__/agent-governance-single-source.test.js` | PASS — 6 files, 119 tests |
| Standalone TypeScript | `pnpm exec tsc --noEmit` | PASS — no diagnostics |
| Whitespace | `git diff --check` | PASS — no whitespace errors |
| Full unit suite | `pnpm run test` | PASS — 130 files, 1,588 tests |
| Pre-submission checks | `SPEC_KIT_BASE_REF=e3c6ada0 ./freebuff-verify.sh --pre-submit` | PASS — whitespace, the changed Spec Kit artifacts and 435 Python QA-checker tests; the report recorded one `test-quality` advisory for a focused test in `__tests__/hero.test.js`, outside this diff |
| Production build | `pnpm build` | PASS — Next.js 16.4.6 compiled, type-checked and generated every static page, including the development-only `/workbench/creative` |
| Combined `.next` + `public` size | `du -sb .next public` | PASS — 467,313,848 bytes = 445.67 MiB, strictly below 495 MiB |

## Review repairs

The first push received two automated reviews. Amazon Q Developer reported no blocking defects. Pullfrog
approved the PR with two non-blocking (P2) findings, both confirmed by reading the components and both
repaired here:

- **The preview never reached `written`.** The workbench passed a fixed `state="writing"` prop and a
  no-op `onComplete`, while the visitor page promotes the Spark when the writer finishes. The sandbox
  therefore never rendered the closing flourish or the completed accessible copy, and its animation frame
  loop and analyser could run for as long as the page was open. The workbench now tracks the preview
  state, resets it for a new scene or motion change, renders that state and promotes it on completion;
  the scene effect then stops the loop exactly as it does for a visitor.
- **Duplicated tuning constants and clamp.** The workbench carried its own band list, default and clamp
  next to the scene module's exported ones. It now imports the scene module's bands, default and
  normaliser, so a band added to the scene gets a slider and the two clamp paths cannot drift.

After the repairs, the focused 119 tests, TypeScript, the full 1,588-test suite, the pre-submission
gate and the build all pass again; the rebuilt output measures 445.67 MiB. The production finale path
and every visitor route are still unchanged.

The focused suite first exposed two of my own assertions; they were corrected without weakening the
implementation: a tuning multiplier is itself clamped to `0…1`, so it can only attenuate a band, and a
Daily Resonance change also selects the three always-run homepage/mobile specs. Both corrected
assertions are narrower than before, not weaker, and the full suite passes afterwards.

## Not run locally

- **Playwright / Visual QA**: CI owns the browser, visual and cinematic checks. No Playwright command
  was run, and no screenshot or visual-baseline measurement is claimed.
- **PR-triggered GitHub Actions**: PENDING until the PR against `main` exists.
- **Owner approvals**: this PR needs no protected-file, scope, visual-baseline or governance approval.

## Evidence scope

This file records observed command results only. It does not claim a rendered browser review, a visual
baseline update, a CI pass or owner approval.
