# Implementation Plan: Weekly Live-Site Accessibility Monitoring

**Feature**: `specs/248-weekly-accessibility-monitoring/spec.md`

**Branch**: `freebuff/3cf0d3a5d88cba4891355fda`

**Input**: Approved specification for a separate Wednesday workflow that scans the live site, publishes a detailed report artifact and keeps one tracking issue current.

## Summary

Add one independent GitHub Actions workflow and a small set of repository scripts that:

1. inventory the public site from a declared list plus `sitemap.xml`;
2. scan every page at desktop and mobile widths and three non-destructive interactive states with the existing Playwright/axe tooling;
3. write a detailed Markdown and JSON report, upload it as an artifact and add a concise job summary;
4. synchronise one GitHub Issue, distinguishing new, previously reported and resolved findings, notifying the owner only on new findings, and closing the issue when the site is clean.

No application code, PR workflow, Playwright configuration, dependency, lockfile or deployment setting changes.

## Technical Context

- **Runtime**: Node.js 26.x (the workflow uses `actions/setup-node` with `26`), pnpm 10.30.3.
- **Browser**: the repository's pinned Playwright/Chromium, installed exactly as Visual QA installs it (`pnpm exec playwright install --with-deps chromium`) under the same version-keyed cache.
- **Accessibility engine**: `@axe-core/playwright` 4.14.1 and `axe-core` 4.14.1, already present from #2085.
- **Target**: the production origin `https://luckypickcanada.ca`, scanned from the default branch on a schedule.
- **State**: one GitHub Issue; its hidden JSON comment is the only state store. No database, bucket, cache service or extra secret.
- **Reporting**: a workflow artifact (`accessibility-monitor-report-<run_number>`, 30 days) plus the job summary and the issue body.
- **Measured locally**: 26 scans in 49 seconds on 2026-11-30, all successful, zero findings.

## Constitution Check

- **Single source of truth**: no governance file changes; the monitor complements `AGENTS.md`, the PR checkers and the existing accessibility suite.
- **Verify before acting**: page inventory, redirects, 404s and exclusions were verified against the production site before the inventory was declared (see `research.md`).
- **Implementation sequence**: specification, plan, tasks and implementation artifacts are committed with the change.
- **Protect core systems**: no payment, authentication, database, hosting, secret or protected file is touched. The workflow has `contents: read` and `issues: write` only.
- **Resource conservation**: no paid service, no new dependency, roughly five minutes of one weekly job.

## Design Decisions

### D1 — A separate workflow with no PR trigger

`accessibility-monitor.yml` has only `schedule` and `workflow_dispatch`. It has no `pull_request`, `pull_request_target` or `workflow_run` trigger, its own concurrency group, and no relationship to the Visual QA or verification-report workflows. It therefore cannot delay, cancel or extend a PR check, and PR checks cannot trigger it.

### D2 — Declared inventory plus sitemap discovery

`PUBLIC_PAGES` lists every public page that exists in the application, including legal pages, the embeddable widget and one representative dynamic reveal link. `sitemap.xml` is merged on top, so a page published later is scanned without a code change and labelled as discovered. Pages that cannot be scanned are never dropped: `COVERAGE_LIMITATIONS` names each one with a verified reason, and runtime failures and skipped states are appended per run.

### D3 — Desktop and mobile layouts with real interactive states

Two viewports (1440×900 desktop, 390×844 mobile) match the production breakpoints. Three interactive states are reached with visitor actions on a fresh page: the first FAQ answer expanded, another province chosen on the map, and the community-story submission form opened. States that spend an allowance, call the Oracle API, require a payment session or need a completed Turnstile challenge are documented limitations instead.

### D4 — Existing axe tooling, no rule suppression

The scan uses `AxeBuilder` with `['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']`, the same tag set as `tests/visual/mobile-accessibility.spec.ts`. No rule is disabled. The single exclusion is the documented Cloudflare Turnstile frame, whose document is cross-origin.

### D5 — The issue is the state store

The tracking issue contains a hidden `accessibility-monitor:state:v1` JSON comment with the open findings and the last run summary. There is no extra database, file committed to the repository, or artifact polling. The issue is found by exact title, so a similar title cannot be mistaken for the tracker.

### D6 — Identity is stable and failures never look like fixes

A finding's fingerprint is the route, state, viewport, rule and normalised selector (`:nth-child()` removed); sibling elements that normalise to the same identity receive an occurrence suffix so every violated element stays a separate finding. One finding per element keeps resolution precise. A page that did not scan this run keeps its previous findings and is reported as not re-verified; only a successful scan can resolve a finding. A page removed from a completely read inventory is treated as resolved so it cannot be reported forever, while an incomplete inventory read leaves its findings not re-verified.

### D7 — Report, never repair

The scripts only read the production site and write the report artifact and issue. No code is edited, no branch is created and no implementation PR is opened. Findings are handed to the owner for review and approval.

## Project Structure

### Added

```text
.github/workflows/accessibility-monitor.yml          # Wednesday schedule + manual dispatch
.github/scripts/accessibility-monitor/pages.mjs      # inventory, viewports, states, limitations
.github/scripts/accessibility-monitor/findings.mjs   # identity, diff, rendering, state
.github/scripts/accessibility-monitor/scan.mjs       # Playwright + axe scanning
.github/scripts/accessibility-monitor/github.mjs     # issue lookup/create/update/comment
.github/scripts/accessibility-monitor/index.mjs      # CLI orchestration
__tests__/accessibility-monitor.test.js              # comparison, rendering and workflow contract
specs/248-weekly-accessibility-monitoring/           # spec, plan, research, tasks, checklist
```

### Updated

```text
.specify/feature.json                               # active feature pointer
memory-bank/activeContext.md                        # current task
memory-bank/progress.md                             # completed milestone
memory-bank/techContext.md                          # verified monitoring facts
```

### Unchanged (verified by diff review)

```text
tests/visual/mobile-accessibility.spec.ts           # PR accessibility suite from #2085
playwright.config.ts, tests/visual/shard-plan.json  # PR browser configuration
.github/workflows/visual-qa.yml                     # both PR shards
.github/workflows/pr-verification-report.yml        # consolidated report
package.json, pnpm-lock.yaml                        # no dependency change
app/**, themes/**, components/**, next.config.mjs   # application and deployment
.github/dependabot.yml                              # weekly update configuration
```

## Implementation Phases

1. **Assess** — inventory the public routes and production status codes; measure a real scan; estimate Actions usage; decide how findings are tracked and notified (`research.md`).
2. **Inventory** — declared pages, sitemap discovery, viewports, interactive states and documented limitations.
3. **Scan** — sequential Playwright contexts per viewport, axe with the WCAG tag set and the documented exclusion, per-scan status and error capture.
4. **Compare and render** — stable fingerprints, new/persistent/resolved/unverified diff, report, issue body, summary and notification text.
5. **Publish** — single-issue create/update/close, owner mention on new findings, artifact upload.
6. **Test and verify** — focused Vitest, full suite, TypeScript, Spec Kit gate, `./freebuff-verify.sh`, build size and a real production scan.
7. **Records and submission** — Spec Kit artifacts, feature pointer, Memory Bank, diff review and one non-draft PR.

## Verification Plan

| Check | Command | Expected |
| --- | --- | --- |
| Focused monitor tests | `pnpm exec vitest run __tests__/accessibility-monitor.test.js` | all pass |
| Live production scan | `node .github/scripts/accessibility-monitor/index.mjs --no-issue-sync` | 26 successful scans; report and summary written |
| Type check | `pnpm exec tsc --noEmit` | exit 0 |
| Full unit suite | `pnpm run test` | all files pass |
| Spec Kit gate | `bash scripts/test-verify-speckit-task.sh` and `bash scripts/verify-speckit-task.sh` | pass |
| Build + size | `./freebuff-verify.sh` | exit 0, strictly below 495 MiB |
| Workflow contract | focused Vitest | schedule-only, no PR trigger, pinned actions, Node 26 |

## Risks and Mitigations

- **Production variance** (animations, third-party frames): reduced-motion contexts, a short settle wait and the documented Turnstile exclusion keep scans deterministic. A transient failure is reported, never treated as a fix.
- **Report cost**: 26 sequential scans measured 49 seconds; the workflow's 30-minute timeout covers installation and a slower runner.
- **Issue body size**: state entries are compact; the script fails with an actionable message rather than corrupting a 65,536-character truncated body.
- **A new page appears only in sitemap**: it is scanned automatically and labelled as discovered; an unscannable page is named in the limitations list.
- **Notification noise**: the owner is mentioned only when a scan finds new findings, and the issue is updated in place otherwise.

## Complexity Tracking

No constitution violations. The monitor is one workflow plus five small modules; it reuses the existing browser, scanner and issue APIs and adds no infrastructure.
