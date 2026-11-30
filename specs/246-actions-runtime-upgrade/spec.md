# Feature Specification: GitHub Actions Runtime and Action-Version Upgrade

**Feature Branch**: `freebuff/97eb3ee988fb5079a8f58551`

**Created**: 2026-11-30

**Status**: Draft

**Input**: User description: "Modernize the eligible GitHub Actions references to current compatible releases, eliminating the outdated action runtimes without changing any existing workflow behaviour, security boundaries or verification requirements. Upgrade the eligible `actions/checkout` references to `v7.0.1` and `actions/setup-node` references to `v7.1.0`. Also update `github/codeql-action/upload-sarif` from `v4.39.4` to `v4.39.5`, provided the release remains current and compatible when verified. Keep every reference pinned to a full 40-character commit SHA with an accurate trailing release-version comment. Preserve all workflow triggers, permissions, concurrency settings, conditions, environment variables, runner selections, timeouts, step order, inputs, scripts, deployment safeguards and existing verification behaviour."

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Every eligible action runs on a supported action runtime (Priority: P1)

As the repository owner, I need `actions/checkout` and `actions/setup-node` to run on their current supported runtimes, so that CI is not relying on an action generation whose declared runtime GitHub has already retired, while each reference stays pinned to an immutable commit.

**Why this priority**: `actions/checkout` v4 declares `using: node20` and `actions/setup-node` v6 declares `using: node20`. The Node 20 action runtime was retired on 2026-09-23; the runner now forces Node 24 and emits a deprecation warning for every use. Twenty `actions/checkout` steps and eleven `actions/setup-node` steps run that way today. Upgrading to the releases that declare `using: node24` removes the warning and the retired runtime without changing what the steps do.

**Independent Test**: Read every `uses:` line under `.github/workflows`, confirm each `actions/checkout` reference is exactly `3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1`, each `actions/setup-node` reference is exactly `949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0`, and each `github/codeql-action/upload-sarif` reference is exactly `915412ff23e8b7659517e607487dbeae018f2934 # v4.39.5`.

**Acceptance Scenarios**:

1. **Given** `.github/workflows`, **When** every `uses:` line is enumerated, **Then** all 20 `actions/checkout` references are `3d3c42e5…` with `# v7.0.1`, all 10 `actions/setup-node` references are `949feb24…` with `# v7.1.0`, and the single `github/codeql-action/upload-sarif` reference is `915412ff…` with `# v4.39.5`.
2. **Given** the four remaining `actions/checkout` references in `visual-qa.yml` and the two in `devskim.yml` that previously pinned `v4.2.2` or `v4.4.0`, **When** the diff is reviewed, **Then** both former pins resolve to the single v7.0.1 commit, so the repository no longer carries two checkout majors.
3. **Given** each upgraded release, **When** its tag is resolved in the official upstream repository, **Then** the pinned value is the commit the tag dereferences to (dereferencing the annotated `github/codeql-action` tag), and no pin moved to a different release than its comment names.

---

### User Story 2 — No privileged workflow can check out untrusted pull-request code (Priority: P1)

As the repository owner, I need the checkout v7 fork-PR guard to leave every existing security boundary intact, so that the upgrade cannot introduce a privileged checkout of attacker-controlled code in a `pull_request_target` or `workflow_run` workflow.

**Why this priority**: `actions/checkout` v7 refuses to check out fork pull-request code in `pull_request_target` and `workflow_run` workflows unless the workflow opts in with `allow-unsafe-pr-checkout: true`. Four workflows run with that trust model. Two of them read a pull request's description, file list and check results with a token that can comment. The upgrade must prove each one already checks out trusted code, rather than opt out of the guard.

**Independent Test**: For every workflow whose `on:` block contains `pull_request_target` or `workflow_run`, extract each checkout step and confirm it either names an explicit trusted revision (`main` or `github.event.pull_request.base.sha`), or omits `ref` entirely while also omitting `repository`, and that no workflow sets `allow-unsafe-pr-checkout`.

**Acceptance Scenarios**:

1. **Given** `pr-scope-verification.yml` (`pull_request_target` and `issue_comment`), **When** its checkout step is read, **Then** it checks out `ref: main` from the base repository and never the pull-request head.
2. **Given** `pr-verification-report.yml` (`pull_request_target`, `issue_comment` and `workflow_run`), **When** its checkout step is read, **Then** it checks out `ref: main` with `persist-credentials: false`.
3. **Given** `protected-files.yml` (`pull_request_target`), **When** its checkout step is read, **Then** it checks out `ref: ${{ github.event.pull_request.base.sha }}` with `fetch-depth: 1` and `persist-credentials: false`, exactly the trusted base commit.
4. **Given** `verification-integrity.yml` (`pull_request_target` and `issue_comment`), **When** its checkout step is read, **Then** it has no `ref` and no `repository` input, so v7.0.1's default self-checkout of the workflow repository applies and no fork repository is named.
5. **Given** every workflow under `.github/workflows`, **When** it is searched for `allow-unsafe-pr-checkout`, **Then** no occurrence exists.

---

### User Story 3 — setup-node v7 preserves Node.js 26, pnpm ordering and the cache contract (Priority: P2)

As the repository owner, I need the `actions/setup-node` upgrade to keep installing Node.js 26 and to keep restoring the same lockfile-derived pnpm store, so that the QA cache design and the pnpm prerequisite ordering are unchanged.

**Why this priority**: v7 migrates the action to ESM and updates `@actions/cache`, and one release line removed a dummy `NODE_AUTH_TOKEN` export. The repository depends on `cache: pnpm` with `cache-dependency-path: pnpm-lock.yaml`, on pnpm being installed before `setup-node` resolves that cache, and on the exact `node-cache-<os>-<arch>-pnpm-<hash>` key that the cache-seeding workflow saves and the pruning script recognises.

**Independent Test**: Confirm every `actions/setup-node` step still declares `node-version: '26'` or `'26.x'`, every step with `cache: pnpm` still declares `cache-dependency-path: pnpm-lock.yaml`, every `pnpm/action-setup` step still pins `version: 10.30.3` and still precedes the caching `setup-node` step, and no step adds `registry-url` or a token.

**Acceptance Scenarios**:

1. **Given** the ten `actions/setup-node` steps, **When** each is read, **Then** it declares the same `node-version` as before and installs Node.js 26.
2. **Given** the nine steps that declare `cache: pnpm`, **When** each is read, **Then** it still declares `cache-dependency-path: pnpm-lock.yaml`, and the pnpm setup step still precedes it in every job.
3. **Given** v7.1.0's cache key construction, **When** it is compared with v6, **Then** the key is still `node-cache-${platform}-${arch}-${packageManager}-${fileHash}` and only pnpm's `store path` is used, so no cache key and no `cache-dependency-path` behaviour changes.

---

### User Story 4 — Every other workflow contract is preserved (Priority: P1)

As the repository owner, I need the change to contain only action references and their release comments, so that no trigger, permission, concurrency group, condition, environment variable, runner, timeout, step order, script, deployment safeguard, test shard or verification requirement changes.

**Why this priority**: These workflows are the repository's verification and deployment gates. A silent behavioural change in one of them would weaken QA or deployment far more than an out-of-date action.

**Independent Test**: Parse each edited workflow and confirm the only changed lines are `uses:` values and their trailing comments; confirm `pullfrog.yml`, Amazon Q and Graphite are byte-identical; confirm no application, dependency, lockfile, hosting or production configuration file changed.

**Acceptance Scenarios**:

1. **Given** the thirteen edited workflows, **When** their YAML is parsed, **Then** `on`, `permissions`, `concurrency`, `env`, `jobs`, runner selections, timeouts, step names, step order, `with` keys other than the reference itself, and `run` scripts are identical to the base revision.
2. **Given** `.github/workflows/pullfrog.yml`, **When** the diff is reviewed, **Then** the file is unmodified and still contains `actions/checkout@v6` and `pullfrog/pullfrog@v0`.
3. **Given** `actions/cache`, `actions/upload-artifact`, `actions/download-artifact`, `pnpm/action-setup`, `astral-sh/setup-uv`, `microsoft/DevSkim-Action` and `peter-evans/create-pull-request`, **When** the diff is reviewed, **Then** none of them changed version.
4. **Given** `package.json`, `pnpm-lock.yaml`, application code and production configuration, **When** the diff is reviewed, **Then** none of them changed.

## Edge Cases

- **Annotated tag.** `github/codeql-action@v4.39.5` is an annotated tag: tag object `e274593ecfcbcdc39c8f034978d84614cebcb71d` dereferences to commit `915412ff23e8b7659517e607487dbeae018f2934`. The pin must be the commit, not the tag object. `actions/checkout@v7.0.1` and `actions/setup-node@v7.1.0` are lightweight tags that point at their commits directly.
- **Default checkout in a privileged workflow.** `verification-integrity.yml` omits `ref`. In v7.0.0 this could false-positive when a rebase or fast-forward merge made `merge_commit_sha` equal the base SHA; v7.0.1 skips the guard when the workflow checks out its own repository with no explicit `ref`. The upgrade therefore depends on v7.0.1 rather than v7.0.0.
- **A privileged checkout that names the base branch by name.** `ref: main` is not a `refs/pull/<n>/(head|merge)` ref, is not the fork repository and is not a payload head or merge SHA, so the guard permits it while the workflow still never fetches pull-request code.
- **A `uses:`-shaped string in a comment or a `run` script.** Only real `uses:` step keys are rewritten; prose in workflow comments and shell bodies is left byte-identical.
- **A retried test after a transient failure.** Existing workflow contract tests must keep passing unchanged; only expectations that name an upgraded reference may be updated.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Every eligible `actions/checkout` reference under `.github/workflows` MUST be `actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1`.
- **FR-002**: Every eligible `actions/setup-node` reference under `.github/workflows` MUST be `actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0`.
- **FR-003**: The `github/codeql-action/upload-sarif` reference in `devskim.yml` MUST be `github/codeql-action/upload-sarif@915412ff23e8b7659517e607487dbeae018f2934 # v4.39.5`, and that release MUST be current and compatible before it is adopted.
- **FR-004**: Every reference outside the excluded reviewer workflow MUST remain a full 40-character commit SHA with a `# vX.Y.Z` comment naming the release that owns it; no mutable tag or branch reference may be introduced.
- **FR-005**: Every reference committed in `.github/workflows/pullfrog.yml` MUST remain unchanged, including its mutable `actions/checkout@v6`.
- **FR-006**: Every checkout in a `pull_request_target` or `workflow_run` workflow MUST continue to resolve to trusted code only: an explicit trusted `ref` (`main` or the pull-request base SHA), or the default self-checkout with no `repository` input. No workflow may set `allow-unsafe-pr-checkout`.
- **FR-007**: Every `actions/setup-node` step MUST keep its existing `node-version` value (Node.js 26), and every `cache: pnpm` step MUST keep `cache-dependency-path: pnpm-lock.yaml`. No `registry-url`, `token`, `mirror` or other new input may be added.
- **FR-008**: `pnpm/action-setup` MUST keep pinning `version: 10.30.3` and MUST keep preceding every `setup-node` step that declares `cache: pnpm`.
- **FR-009**: Workflow triggers, permissions, concurrency groups, conditions, environment variables, runner selections, timeouts, step names, step order, non-reference `with` inputs, scripts and deployment safeguards MUST be preserved.
- **FR-010**: No other action may change version; `actions/cache`, `actions/upload-artifact`, `actions/download-artifact`, `pnpm/action-setup`, `astral-sh/setup-uv`, `microsoft/DevSkim-Action` and `peter-evans/create-pull-request` stay exactly as they are.
- **FR-011**: No application, dependency manifest, lockfile, hosting, secret, environment or production configuration file may change.
- **FR-012**: The existing workflow contract tests MUST keep covering pnpm setup ordering, the pnpm/Chromium cache contract and the workflow trust boundaries, and focused regression coverage MUST pin the upgraded references and the privileged-checkout rule.
- **FR-013**: Protected workflow files may change only in their action references and release comments, and the pull request MUST carry the required protected-file authorization declaration while leaving the separate owner-controlled gate untouched.

### Key Entities

- **Workflow reference**: a `uses:` value and its trailing release comment inside one `.github/workflows/*.yml` file.
- **Tag resolution record**: the mapping from an action release tag to its commit, including annotated-tag dereferencing, verified against the official upstream repository.
- **Trust boundary**: the combination of workflow trigger (`pull_request_target`, `workflow_run`, `pull_request`, `push`, `schedule`, `workflow_dispatch`, `merge_group`), checkout `ref`, and token permissions that decides whether a workflow can reach untrusted code.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 20 `actions/checkout` references resolve to v7.0.1, 10 `actions/setup-node` references resolve to v7.1.0, and 1 `upload-sarif` reference resolves to v4.39.5, with zero references left on v4.2.2, v4.4.0, v6.5.0 or v4.39.4.
- **SC-002**: Zero mutable action references exist outside `pullfrog.yml`, and zero stale release comments remain in the upgraded set.
- **SC-003**: Zero workflows set `allow-unsafe-pr-checkout`, and every checkout in a privileged workflow resolves to trusted code (four workflows reviewed).
- **SC-004**: The full Vitest suite, the focused new regression test, the existing workflow contract tests, the Python checker suites and the TypeScript check pass; the production build size stays strictly below 495 MiB.
- **SC-005**: The diff outside `specs/`, `memory-bank/`, `.specify/feature.json` and the tests touches only `uses:` values and their trailing comments in workflow files.

## Assumptions

- Every `actions/checkout` and `actions/setup-node` reference in the non-excluded workflows is eligible: they are GitHub-maintained actions whose current majors declare the `node24` runtime, and no workflow depends on a v4/v6-specific input that v7 removed.
- `actions/setup-node` v7 keeps the `cache`, `cache-dependency-path`, `node-version` and `package-manager-cache` inputs, and computes the pnpm cache key from the same OS, architecture, package manager and lockfile hash.
- `github/codeql-action` v4.39.5 is a patch release within the same v4 line, publishing the CodeQL bundle 2.27.6 already used by the repository's default-setup scans, and keeps the `sarif_file` input `devskim.yml` uses.
- The self-hosted-runner concern does not apply: every edited job runs on `ubuntu-latest`.
- The Pullfrog exclusion is absolute and extends to its mutable `actions/checkout@v6`, because editing that line would modify the excluded workflow.
