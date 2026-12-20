# PR Submission and Handoff

This is the single source of truth for PR preparation, submission and handoff.

Read it twice for every repository-changing task:

1. **Before implementation begins**, together with the applicable QA checker requirements in the “QA requirements before specification” section of `AGENTS.md`. The declarations, protected-file rules and required code-quality review below must shape the task scope, plan and implementation instead of being discovered at submission time.
2. **Immediately before creating the pull request**, as the final submission checklist. Re-read Section 2 and Section 4 and confirm the complete PR body contains every required declaration and result.

The repository's automated PR verification has exactly six checker categories: **QA Checker**, **PR Scope Verification**, **Protected File Changes**, **Verification Integrity**, **Governance and Workflow Verification** and **Dependency Health & Vulnerability Review**. One consolidated report publishes all six on the pull request, with the statuses `PASSED`, `FAILED`, `WARNING` or `NOT RUN`. Visual QA, the full test suite, the type check, the build and all six Playwright shards are supporting results inside the QA Checker category; they are never separate top-level categories.

The always-required application check is named **Application Verification**; the conditional browser checks are the six parallel **Visual QA (shard 1/6)** through **Visual QA (shard 6/6)** jobs, plus **Visual QA (cinematic)** when the selected specs require the cinematic suite. Build validation and browser checks are conditional only when the trusted classifier proves the change set cannot affect them: the visual classifier exempts documentation, Spec Kit, Memory Bank, CI, backend API route handlers, all unit tests/helpers/fixtures under `__tests__/`, root maintenance scripts and an exact allowlist of reviewed non-rendering maintenance scripts under `scripts/`; the build classifier exempts documentation, Spec Kit, Memory Bank, CI, tests and the same exact reviewed maintenance-script allowlist. Any new, renamed or unknown script, application/style/asset path, visual test or build input keeps the corresponding checks required, and an unknown, empty or unreadable change set keeps them required. A check that a trusted authority proves cannot apply is labelled `SKIPPED — NOT APPLICABLE` with its reason. The individual item is never labelled `PASSED`, but the category and the pull request check report success when every other applicable requirement passed. Only three authorities may produce that label: the trusted applicability classifier, an actor-inapplicable human attestation on an automation-authored pull request, and a verified Dependabot maintenance update for declarations it cannot make. An unexplained, unauthorized or accidental skip is never treated as successful, and an observed failure always outranks a claimed inapplicability.

Dependabot remains the scheduled weekly updater for npm/pnpm and GitHub Actions; its configuration is unchanged. Its status is reported as context inside the Dependency Health & Vulnerability Review category, which runs on every pull request and does not depend on a Dependabot update having run.

## 1. Complete the work before submission

- Complete the authorized scope and required Spec Kit stages and artifacts.
- **Follow the “QA requirements before specification” section of `AGENTS.md`.** Inspect the applicable repository workflows, checkers, configurations and scripts. Identify their actual requirements and the issues they are designed to catch; do not rely on names or assumptions.
- Check the planned changes against those requirements before implementation. Before submission, independently review the completed implementation and complete diff against every applicable checker requirement again. Resolve unmet in-scope requirements or record the exact blocker. CI results do not replace this review. Respect protected files and repository boundaries. Do not change `AGENTS.md` unless explicitly authorized.
- Run `./freebuff-verify.sh --pre-submit` for routine local pre-submission checks. The no-argument invocation and `--full` retain the full local verification flow for deliberate use, but are not routine prerequisites. These checks supplement, but do not replace, the checker-requirement review.
- Fix in-scope failures and unmet requirements. Record any local check that cannot run and the exact reason. Do not treat an environment limitation as an approval loop.

The routine `--pre-submit` path runs `git diff --check` (staged and unstaged), the current task's `scripts/verify-speckit-task.sh` gate, and every Python QA-checker regression module under `.github/scripts/test_*.py`. It does not install dependencies or run Node/pnpm commands, TypeScript, the full Vitest suite, a Next.js build or a local build-size scan.

GitHub Actions remains authoritative for per-PR verification: **Application Verification** performs the frozen install, its explicit QA-checker test subset, the full Vitest suite, documentation-refresh regression tests and TypeScript check; **Spec Kit Gate** runs the task-artifact gate and its regression tests; the trusted scope, protected-file and verification-integrity workflows audit declarations and current-head evidence; **Validate OpenNext Repair** runs the production build, 495 MiB limit, OpenNext and Wrangler validation when its trusted build classifier requires them; **Visual QA** runs Playwright when its trusted visual classifier requires it. Verification Integrity and PR Verification Report bound their current-head wait to 810 seconds with 10-second polling inside a 15-minute job budget, so the owner receives a settled or truthfully incomplete current-head result within 15 minutes under normal GitHub runner availability; pending, cancelled, stale or missing checks stay `PENDING`/`NOT RUN`/`FAILED` and are never passed. Application Verification (25 minutes), each Visual QA shard (25 minutes) and the cinematic job (20 minutes) keep their own generous timeouts so valid work is not killed. GitHub's external runner queue delay is outside repository control; if checks have not settled at the deadline, the report publishes the honest incomplete current-head result and a later `workflow_run` refresh updates it. The complete local mode remains available for deliberate diagnosis, but it is not a routine duplicate of these PR checks.

- **Do not wait for GitHub Actions, gatekeepers, automated reviewers or other PR-triggered checks.** Inspect their requirements and review your own work before submission. Post-submission results are for the owner.
- Review the complete diff and repository status. Confirm all changes belong to the task, no required file is missing, no unrelated work is included and no uncommitted changes remain.
- Confirm the branch contains one complete task result and targets the correct base (normally `main`). Do not submit partial or mixed-task work.
- Record the source branch, base branch and full 40-character HEAD SHA. Do not commit again after preparing the PR description.

In the PR description, distinguish **PASS — self-reviewed against documented checker requirements** from checks that actually executed. Mark PR-triggered checks **PENDING — runs after PR creation**. Never claim a workflow ran or passed unless its result was observed. Record actual local check results and explain any checks that could not run.

The PR description is the submitter's task summary and handoff: it contains the declarations, scope declaration and required documentation. The automated workflow publishes the checker results for the current head. Do not copy automated results into the description as if the submitter produced them, and do not open the PR with an incomplete description in expectation of filling it in later.

## 2. Prepare the complete PR description

Write the full PR body before creation. It is the canonical task summary and handoff report. Include all findings, evidence, limitations and remaining work. Do not depend on later comments, edits or separate reports.

Include every section below. `.github/pull_request_template.md` follows this structure.

### Purpose, Task Goal and Scope

Describe the problem, the intended outcome, the task goal, the applicable task groups with brief reasons, and the scope boundaries. List only specialist skills materially used.

### What Changed

Summarize what was actually completed and why. Do not present planned work as completed.

### Files Changed

List every changed file and its purpose. The list must match the final diff and the structured `file_purposes` entries exactly.

### Pre-Submission Code Quality Review

Complete a personal pre-submission code quality review **before opening the PR**. The review must cover:

- code quality;
- correctness;
- duplicate or redundant code;
- obvious errors;
- unnecessary complexity;
- potential security vulnerabilities.

The PR description must contain this exact declaration, character for character:

```text
Pre-Submission Code Quality Review: VERIFIED — Pre-check completed before PR submission.
```

The automated QA Checker verifies that the exact declaration is present. Its presence is the submitter's attestation; it is not proof that the review was actually performed, and the report never claims otherwise.

### QA Scope Declaration

Keep the existing `<!-- qa-scope:start -->` and `<!-- qa-scope:end -->` markers and the complete JSON structure with these fields: `version`, `summary`, `features`, `paths`, `file_purposes`, `shared_dependencies`, `visual_baseline_updates`, `scope_expansion`, `governance_changes`, `visual_impact` and `browser_evidence`.

- List every changed path exactly; directory-wide wildcards are rejected.
- Add one `file_purposes` entry per declared path. The checker requires the declared paths and purposes to match exactly.
- Declare shared dependencies, visual baseline updates and governance changes honestly.
- `visual_impact` is optional metadata. `{"required": true, "reason": "..."}` forces the automated Visual QA workflow to run; `{"required": false, "reason": "..."}` on a path-classified visual change is surfaced as a reviewer warning.
- `browser_evidence` is optional and is **never required from the submitter**. Playwright runs automatically when required. Do not run a browser, take screenshots or supply manual visual-verification evidence unless the task explicitly asks for it. Any optional reference supplied must name the tool that actually ran (Playwright, Firecrawl or Browserless) and link its run, trace or artifact.

### Scope Changes

If the diff expands beyond the original task, add a line to the PR description that begins with the exact words **Scope changed**, followed by a specific explanation of what was added or changed, and:

1. add the exact path and rationale under `scope_expansion`;
2. add that path and its purpose to `paths` and `file_purposes`;
3. obtain the repository-owner approval comment `/approve-scope <digest>` emitted by the checker.

The words "Scope changed" are a description requirement, not an approval. A scope expansion is never accepted merely because the submitter describes it, and a new commit or PR-description edit invalidates a prior digest approval.

### Protected File Changes

When the task explicitly authorizes changes to protected files, the PR description must contain this exact declaration, character for character:

```text
Human Authorization: APPROVED — Protected-file changes are explicitly authorized by the user as part of the assigned task.
```

This declaration is required in addition to — never instead of — the repository owner's authorization command. It is not inferred from a PR title, branch name or narrative description. Protected-file detection remains fail-closed, and the owner's exact `/approve-protected-files <digest>` command remains mandatory before merge.

### Explicit Approval Commands

Only the repository owner can authorize an expansion by posting the exact command emitted by the check:

- Scope expansion: `/approve-scope <digest>`
- Visual baseline update: `/approve-visual-baselines <digest>`
- Governance change: `/approve-governance <digest>`
- Protected-file change: `/approve-protected-files <digest>`

The approval digest is bound to the current PR head SHA, the complete PR description text, features, exact paths, per-file purposes, shared dependencies, and the relevant baseline/scope/governance entries. The protected-file digest additionally binds the exact sorted list of protected files the pull request changes. Any new commit or PR description edit invalidates prior digest approvals. Editing the PR description is not approval. The protected-file authorization remains separate from the governance and scope digests, and every one of them is mandatory where it applies.

### Visual Baseline Changes

List only the screenshot files intentionally changed under `visual_baseline_updates`. Every baseline change needs an owner `/approve-visual-baselines <digest>` comment. The update must be limited to the affected feature and viewport; preserve unrelated baselines and keep the old image available in the PR diff/history.

Automated Visual QA runs all six Playwright shards against the committed baselines. Submitters are not required to update, regenerate or verify baselines manually.

### Governance Changes

If governance files are intentionally changed, list each exact file and a reason under `governance_changes`, then obtain `/approve-governance <digest>`. The separate protected-file / Agent MD authorization workflow still has to pass.

### Spec Kit and Library Reporting

- Identify the specify, plan, tasks and implement stages and give the paths to their actual artifacts (for example `specs/<feature>/spec.md`, `plan.md` and `tasks.md`, or the existing `.specify/features/<feature>/` layout). Do not claim a stage that was not completed. The automated governance check confirms that the declared `spec.md`, `plan.md` and `tasks.md` appear in this PR's diff.
- Preserve the existing Spec Kit, Memory Bank, task-group and skill reporting. Do not combine categories.
- State the task groups selected from `.freebuff/` and why they apply.
- Include a small table of individual `.docs/` library documents actually opened or consulted. Mark each Useful or Not useful and give a brief task-specific reason. Do not list unconsulted documents or modify `.docs/` for this report.
- Record the Memory Bank files read and how they informed the work.

Governance reporting in the PR description is the submitter's declaration. The consolidated report reports what is declared and whether the declared Spec Kit artifacts appear in the diff; it does not claim to have independently verified anything that only a declaration can support.

### Verification

List every applicable checker and local verification by actual name, status and concise evidence. Use only **PASS, FAIL, BLOCKED, PENDING, NOT RUN** or **N/A**. Explain every status other than PASS.

- Include applicable tests, type checks, builds, repository gates, browser/visual, security, performance, integration, branch-protection and other checks.
- For each applicable repository checker, identify the workflow, configuration or script inspected, summarize the requirements relevant to this change, and state how the completed work was checked against them. **PASS** here means self-reviewed against documented requirements; it does not mean the GitHub workflow ran.
- List commands actually run and their results separately. Never claim a command or test ran if it did not.
- Mark PR-triggered checks **PENDING — runs after PR creation**. Do not wait for them or imply they passed.
- Mark unavailable local checks BLOCKED or NOT RUN and give the exact reason. Do not mislabel environment limitations as product failures or dismiss genuine failures as flaky without evidence.
- Record the measured production build size and confirm it is strictly below 495 MiB. If the measurement could not be performed, mark it unverified and explain what remains.
- Record outstanding limitations and remaining work, and hand off the PR with a clear statement of what the automated workflows still need to prove.

### Final Review and Preserved Behaviour

Confirm the complete diff was reviewed. Identify important behaviour, safeguards, visuals, integrations or data boundaries preserved, and summarize relevant findings and their disposition.

### Remaining Work and Follow-up

List incomplete or deferred scope, blockers, unavailable tools or dependencies, limitations and follow-up work requiring separate authorization or a new PR. State when none remain. Do not describe incomplete work as finished.

### Implementation and Verification Status

Report implementation and verification separately. Use **IMPLEMENTATION: COMPLETE** only when the requested scope and artifacts are complete and no known in-scope defect remains. Use **USEFUL RESULT: YES** only when the outcome and all mandatory pre-submission verification are supported by evidence. Otherwise state the limitation and use **USEFUL RESULT: NO**.

### Delivery

Record the source branch, target base and full 40-character intended PR HEAD SHA. State that the PR will be regular, non-draft, open and unmerged for the owner. Do not invent a PR number or URL before creation.

## 3. What the automated verification report does

After the PR exists, the **PR Verification Report** workflow publishes one consolidated sticky comment and updates it in place on later runs. It always describes the current PR HEAD SHA. It contains exactly these six categories:

| #   | Category                                 | Responsibility                                                                                                                                                                                                                                                                                                                                                   |
| --- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | QA Checker                               | Exact pre-submission declaration; automated changed-code review; test quality; performance/resource cleanup; full unit suite; TypeScript check; production build and build-size gate; all six Playwright shards and automated visual results as supporting evidence; CodeQL code-scanning evidence (open alerts, severity breakdown and per-scanner attribution) |
| 2   | PR Scope Verification                    | Exact-path declaration, per-file purposes, scope-expansion wording and owner approval digests, optional visual metadata                                                                                                                                                                                                                                          |
| 3   | Protected File Changes                   | Protected-file detection, the required authorization declaration, and the separate repository-owner authorization command result                                                                                                                                                                                                                                 |
| 4   | Verification Integrity                   | Whether the results belong to the exact current HEAD SHA; missing, skipped, cancelled, incomplete, stale or outdated results are never reported as passed                                                                                                                                                                                                        |
| 5   | Governance and Workflow Verification     | Spec Kit stages and artifact evidence, selected task group, Library documents consulted and Memory Bank reporting                                                                                                                                                                                                                                                |
| 6   | Dependency Health & Vulnerability Review | Runs on every PR: changed dependency manifests and lockfiles are checked for consistency and for matching open dependency advisories; unrelated or unchanged outdated dependencies are context only and never fail the PR; the weekly Dependabot schedule is unchanged and not required to have run                                                              |

CodeQL remains active through GitHub's code-scanning **default setup**, which has no workflow file in `.github/workflows`; it scans its configured languages on pull requests and on its weekly schedule. Default setup publishes a check run named exactly `CodeQL`, owned by GitHub Advanced Security, against the pull request HEAD; there is no repository workflow to name or require. QA Checker reports CodeQL's security result as supporting evidence: the `CodeQL` check conclusion plus the open code-scanning alerts for the pull request, with counts, severity breakdown and high/critical handling. Each alert is attributed by its SARIF tool name and counted once, so only CodeQL alerts are CodeQL findings and historical alerts from a removed scanner are never relabelled. A clean CodeQL result is published only after a completed `CodeQL` run exists for the exact current head and the alert list was readable; missing, incomplete or unreadable evidence is a warning, never a pass. Dependency advisories are separate evidence for the sixth category and are never mixed into code scanning.

Statuses are exactly **PASSED**, **FAILED**, **WARNING** and **NOT RUN**. `SKIPPED — NOT APPLICABLE` is a per-item label, never a fifth category status: an authorized skip keeps its own label while the category can still be `PASSED` because every applicable requirement passed. Every failure, warning or unrun result is explained with what needs attention. Visual QA and Visual QA Summary never appear as extra top-level categories: their results belong to QA Checker, and all six Playwright shards remain visible as supporting evidence.

### Verification strategy revision (2026-12-20)

The following checker-criterion changes serve the 15-minute verification budget and are covered by regression tests:

1. **Visual and build applicability for reviewed scripts and `__tests__/`.** _Purpose:_ require browser and build validation only when a change can affect rendered output or production build inputs. _Previous scope and evidence:_ `scripts/**` (except two Spec Kit scripts) kept Visual QA, `__tests__/` exempted only `*.test.*`, and no `scripts/` path was build-exempt. Run `50598216601` (PR #2216, a bootstrap script and test change) treated the script as an unmapped rendering path, selected all 27 specs, ran both shards (one cancelled at 25 minutes) and cinematic; run `50598216616` ran the Next/OpenNext build for it although no application, build file or workflow invokes the script. _Revised scope:_ an exact allowlist of reviewed maintenance, tooling, test and diagnostic scripts is non-rendering and non-build in `classify-visual-changes.sh`, `select-visual-specs.mjs` and `pr_applicability.py`, and all files under `__tests__/` are non-rendering for Visual QA. New, renamed or unknown scripts, every UI/style/asset/build input and mixed rendering changes still require the corresponding checks. _Protection:_ Application Verification still runs the full Vitest suite, docs-refresh tests, QA-checker tests and TypeScript for every PR; build validation still enforces the 495 MiB cap, OpenNext and Wrangler validation for every build input and unknown path; regression tests execute all three classifiers for allowlisted, unknown, nested-test and mixed changes and assert allowlist parity.
2. **Six per-project Playwright shards, split Resonance Card coverage and explicit-viewport deduplication.** _Purpose:_ keep complete browser coverage and the isolated cinematic suite while finishing within 15 minutes. _Previous scope and evidence:_ two shards × two workers took 21.2–25+ minutes on full runs (`50252240934`, `50339145585`, `50598216601`; shard 2 cancelled at the 25-minute timeout), and `lucky-meter-responsive-composition.spec.ts` repeated its self-set explicit viewport matrix under three projects. _Revised scope:_ six regular shards (`Visual QA (shard n/6)`), each with two workers on its own runner, with committed per-project green weights (`version: 2`, `shards: 6`, `workers: 2`) and a planner that simulates the two-worker makespan; the heavy `lucky-meter-resonance-card.spec.ts` is split into shared helper `tests/visual/helpers/lucky-meter-resonance-card.ts` plus renders, sharing and recovery specs preserving all 12 tests, assertions, projects and viewports; the shared share-preview helper waits with one bounded Retry for the explicit `timeout` error code only while retaining every visibility and image-size assertion, and the timing summarizer excludes failed attempts from durations and names retried tests; outside opt-in capture mode the responsive composition spec runs once while retaining every explicit viewport (1440, 820, 844 landscape, 320, 360, 390, 412 and 430 widths) and adding a self-contained mobile-emulated 390/412 px layout check, while capture mode (`LUCKY_METER_CAPTURE=1`) still runs it in every project so project-specific evidence captures are preserved. The cinematic spec remains excluded once from all six shards and runs on its dedicated single-worker job when required. _Protection:_ the planner still assigns every discovered spec exactly once and refuses drops, duplicates or unknown selections; tests, assertions, projects, baselines and mobile-emulation coverage remain; regression tests assert six-shard per-project coverage, two-worker makespan balance, failed-attempt exclusion, explicit viewport retention, capture-mode re-inclusion and cinematic isolation.
3. **15-minute reporting and integrity deadline.** _Purpose:_ deliver a truthful current-head result within 15 minutes without killing valid checks. _Previous scope and evidence:_ PR Verification Report waited up to 1,560 s (15 s polling) in a 35-minute job and Verification Integrity up to 1,800 s in a 40-minute job; run `50598216634` waited 25m27s before failing after shard 2 was cancelled. _Revised scope:_ both wait 810 s (13.5 minutes) with 10-second polling inside a 15-minute job timeout, while check job timeouts stay 25/25/20 minutes. The audit and wait require all six distinct Visual QA shard checks. Verification Integrity stays strictly head-bound to `pull_request_target` and owner-approval comment events and has no `workflow_run` refresh: a `workflow_run` check attaches to the default branch, cannot update a closed PR-head check, and sharing its cancellation group could cancel the head-bound audit. Late upstream completions continue to refresh only the sticky report comment through the existing non-cancelling PR Verification Report `workflow_run` path, which never claims to rewrite the head check. _Protection:_ exact-head SHA binding, check auditing, all six categories, the status gate and fail-closed rules are unchanged; the owner-only `/approve-` comment gate and per-comment concurrency isolation remain; incomplete, pending, cancelled, stale or missing checks remain `NOT RUN`/`PENDING`/`FAILED` and are never passed; regression tests assert the 810/10/15 contract, honest deadline behavior, generous check timeouts, six-shard auditing, the absence of `workflow_run`/`checks: write` in Verification Integrity and the retained non-cancelling report-comment refresh.

The workflows publish the real results; the submitter must not invent, pre-fill or claim them. The PR description's own verification section records local command results and marks PR-triggered checks **PENDING**, not passed.

## 4. Submit once

Immediately before creation, re-read this document as the final submission checklist, then:

1. Confirm the source branch, base and full HEAD SHA match the prepared description.
2. Confirm the PR body is complete and accurate, including every required declaration, the QA scope declaration, the Spec Kit/library/Memory Bank reporting, local results and limitations. Do not wait for post-submission checks.
3. Create exactly one regular, non-draft PR with the intended title, head, base and complete body.
4. Confirm from the creation result that it is open, unmerged, non-draft and uses the intended branches and HEAD SHA.

If a same-task PR already exists, do not create a duplicate. Stop and report it for owner direction unless the repository owner directly instructs you to continue or make specified changes to that existing PR. Such an instruction authorizes only the stated work and does not waive scope declarations, protected-file authorization, checker requirements or other repository gates.

## 5. Post-submission verification and handoff

Creating the complete, non-draft PR does not mean its checks have passed and does not end the agent's work. After creation, perform the authorized report-review and handoff below, then stop.

### Inspect the consolidated PR Verification Report

1. Allow the repository's existing **PR Verification Report** workflow to run. It already performs a bounded wait for applicable current-head checks and updates one sticky report in place. Use that workflow; do not create a second report or an independent, unbounded polling process.
2. Retrieve the live PR metadata and the consolidated sticky report after the workflow has had its configured opportunity to publish. Confirm the report's full current-head SHA exactly matches the live PR head SHA. A report for an earlier SHA is stale and cannot support a pass.
3. Inspect all six categories, without renaming, merging or adding categories:
   - QA Checker
   - PR Scope Verification
   - Protected File Changes
   - Verification Integrity
   - Governance and Workflow Verification
   - Dependency Health & Vulnerability Review
4. Record the category status exactly as published: **PASSED**, **FAILED**, **WARNING** or **NOT RUN**. Include concise evidence and the actionable detail for every category that is not PASSED. Include relevant supporting QA results without treating Visual QA or its summary as a separate category.
5. Missing reports, missing categories, stale head SHAs, skipped or cancelled checks, incomplete evidence, unavailable source data and timeouts must never be described as PASSED. If the report has not appeared or has not reached a final published state within the workflow's configured bounded wait, state that it is pending or unavailable and identify what remains unverified.
6. Re-check the PR's live HEAD SHA immediately before handoff. If it has changed since the report was read, the report is no longer current; allow the report workflow to refresh and inspect the report for the new SHA. Never report results for an older head as current.
7. Report the PR number and link, full current HEAD SHA, all six category outcomes, material findings, limitations and outstanding owner approvals to the repository owner. Distinguish automated checker results from local checks and advisory reviewer feedback. A report status is evidence only for the head SHA it names.

### Owner review and approval boundaries

- The repository owner reviews and decides how to handle human review comments, inline suggestions and advisory external-review findings. The agent must not autonomously implement or reply to reviewer suggestions merely because they appear on the PR.
- Do not post approval commands on the owner's behalf. When the report emits an approval command, provide the exact command and its current digest to the owner for the owner to post. A new commit or PR-description edit invalidates digest-bound approvals.
- The governance digest approval (`/approve-governance <digest>`) and the protected-file authorization command (`/approve-protected-files <digest>`) are separate requirements. Satisfying one does not satisfy the other, and each is bound to the current head and description, so a new commit or description edit invalidates both.
- Do not automatically repair failed checks or findings after PR creation. Any post-submission code change requires a new, explicit instruction from the repository owner. A user instruction may authorize specified fixes, but does not waive scope declarations, digest approvals, protected-file gates or required verification.

### Stop after the report handoff

After the current-head report has been inspected and the owner has received the complete handoff, stop.

After submission, do not:

- Commit, push, amend or rebase.
- Edit the PR title or description.
- Add comments, review replies, status updates or supplemental reports.
- Change code, documentation, workflow files or approval declarations.
- Merge, enable auto-merge or otherwise complete the PR.

The owner may later directly instruct the agent to continue work on the submitted PR or to make specified changes. Such an instruction authorizes only the work expressly directed. Before any further commit, re-check the live PR head and all affected approvals; any new commit or PR-description edit invalidates the bound digest approvals and requires the report to refresh. Do not infer authorization from an open PR, automated findings, CI results or reviewer comments. After completing expressly authorized follow-up work and its required verification/report refresh, stop again. Do not create a duplicate PR.

Leave the PR regular, non-draft, open and unmerged for the repository owner.

## 6. Submission recovery

- If branch selection, head/base, merge base or permissions prevent safe creation, diagnose the actual state and preserve all work.
- Never force-push, discard commits or rewrite history as a routine workaround.
- If safe recovery is not possible, do not submit. Report the exact error, branch/ref and relevant commit SHA for the owner.
