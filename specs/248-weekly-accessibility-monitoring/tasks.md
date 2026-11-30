# Tasks: Weekly Live-Site Accessibility Monitoring

**Input**: Design documents from `specs/248-weekly-accessibility-monitoring/`

**Prerequisites**: `spec.md`, `plan.md`, `research.md`

**Tests**: Required — the comparison, rendering and workflow contract are covered by a focused Vitest suite, and the scanner is exercised against production.

## Phase 1: Assessment

- [X] T001 Inventory every public route and verify its production status code, including redirects and development-only 404s.
- [X] T002 Measure a real production run and record duration, scan count and report size.
- [X] T003 Estimate weekly GitHub Actions usage and confirm no paid service or new secret is needed.
- [X] T004 Decide the finding-tracking store and notification behaviour; document alternatives and limitations in `research.md`.

## Phase 2: Inventory

- [X] T010 Declare the 10 public pages, including legal pages, the widget and a representative dynamic share link.
- [X] T011 Add sitemap discovery merged on top of the declared list, labelled as discovered.
- [X] T012 Define desktop and mobile viewports and the three non-destructive interactive states.
- [X] T013 Document every unscannable route, state and flow with its verified reason.

## Phase 3: Scanning

- [X] T020 Add sequential Playwright scanning with one context per viewport and a fresh page per scan.
- [X] T021 Run `AxeBuilder` with the WCAG 2.2 A/AA tag set and the documented Turnstile exclusion.
- [X] T022 Capture per-scan status, duration, error and violations; retry one aborted navigation.
- [X] T023 Treat unreachable optional states as documented skips rather than failures.

## Phase 4: Findings and documents

- [X] T030 Implement stable fingerprints and one finding per violated element.
- [X] T031 Implement the new / previously reported / resolved / not re-verified comparison with fail-safe retention.
- [X] T032 Render the detailed Markdown and JSON report, the issue body, the step summary and the notification text.
- [X] T033 Serialise and parse the hidden issue state with fail-closed handling of malformed data.

## Phase 5: Publication

- [X] T040 Add the GitHub client for exact-title issue lookup, create, update and comment.
- [X] T041 Create or update exactly one tracking issue; notify the owner only on new findings.
- [X] T042 Close the issue when nothing is outstanding and reopen it when findings return.
- [X] T043 Fail the run without touching issue state when every scan fails or the issue would exceed the body limit.

## Phase 6: Workflow

- [X] T050 Add `.github/workflows/accessibility-monitor.yml` with a Wednesday schedule and manual dispatch only.
- [X] T051 Keep it independent: no PR trigger, own concurrency group, `contents: read` and `issues: write` only.
- [X] T052 Reuse the repository's Node 26, pnpm and version-keyed Chromium installation; pin every action.
- [X] T053 Upload the report artifact with 30-day retention and append the concise summary to the job summary.

## Phase 7: Verification

- [X] T060 Run the focused Vitest suite for comparison, rendering and workflow contract.
- [X] T061 Run a real 26-scan production run with issue sync disabled and confirm the report.
- [X] T062 Run `tsc --noEmit`, the full Vitest suite and the Spec Kit gate.
- [X] T063 Run `./freebuff-verify.sh`, the production build and the 495 MiB size check.
- [X] T064 Review the complete diff against the applicable checker requirements in `PR_SUBMISSION.md`.

## Phase 8: Records and release

- [X] T070 Add the Spec Kit artifacts, move `.specify/feature.json` and update the Memory Bank.
- [X] T080 Open one regular, non-draft pull request against `main` and leave it open and unmerged.
