# Research — GitHub Actions Runtime and Version Audit (2026-11-30)

## Method

1. Enumerated every `uses:` line in all files under `.github/workflows` with a per-file `grep -n`.
2. Resolved each selected release tag in the official upstream repository with `git ls-remote --tags`, reading both the tag ref and its peeled `^{}` ref so an annotated tag is dereferenced to its commit.
3. Confirmed the selected releases are the newest stable tags with `git ls-remote --tags` plus version sort, and read each release's notes.
4. Inspected the upstream `action.yml` for each selected release to read the declared action runtime and the supported inputs.
5. Read the `actions/checkout` v7 fork-PR guard source and the v7.0.1 patch that narrowed it.
6. Read the `actions/setup-node` v7.1.0 cache implementation to confirm the pnpm cache key construction.
7. Inspected every workflow that runs under `pull_request_target` or `workflow_run`, including its checkout `ref` and event context.
8. Inspected the existing workflow contract tests that cover pnpm ordering, cache behaviour and trust boundaries.

## Current state: 31 eligible references across 13 workflows

| Action | Current pins | References | Declared runtime |
| --- | --- | --- | --- |
| `actions/checkout` | `11d5960a…` (# v4.4.0) ×15, `11bd7190…` (# v4.2.2) ×5 | 20 | `node20` |
| `actions/setup-node` | `24997072…` (# v6.5.0) | 10 | `node20` |
| `github/codeql-action/upload-sarif` | `1bd86f2f…` (# v4.39.4) | 1 | `node24` (v4 line) |

`pullfrog.yml` also carries `actions/checkout@v6` and `pullfrog/pullfrog@v0`; both are excluded by the task's explicit instruction and stay unchanged.

## Verified targets

| Action | Tag | Tag object | Commit pinned | Runtime | Notes |
| --- | --- | --- | --- | --- | --- |
| `actions/checkout` | `v7.0.1` (2026-07-20) | lightweight — tag ref is the commit | `3d3c42e5aac5ba805825da76410c181273ba90b1` | `node24` | newest stable tag (v7, v7.0.0, v7.0.1 present) |
| `actions/setup-node` | `v7.1.0` (2026-10-08) | lightweight — tag ref is the commit | `949feb2413d6458794dcd2491c4babbbce0c15c1` | `node24` | newest stable tag (v7, v7.0.0, v7.1.0 present) |
| `github/codeql-action` | `v4.39.5` (2026-11-24) | annotated: `e274593ecfcbcdc39c8f034978d84614cebcb71d` | `915412ff23e8b7659517e607487dbeae018f2934` | `node24` (v4 line) | newest stable tag; patch over v4.39.4, publishing CodeQL bundle 2.27.6 |

The Node 20 action runtime was retired on 2026-09-23, and `ACTIONS_ALLOW_USE_UNSECURE_NODE_VERSION` no longer restores it, so the v4/v6 pins run on a forced Node 24 with a deprecation warning today.

## `actions/checkout` v7 compatibility and security analysis

### The new guard

v7.0.0 added `allow-unsafe-pr-checkout` (default `false`). `assertSafePrCheckout` runs only when the event is `pull_request_target` or `workflow_run`, resolves the payload header repository, and returns early unless:

- the pull-request head repository id differs from the base repository id (so fork pull requests only), **and**
- at least one of: the input `repository` equals the fork's full name; the input `ref` matches `refs/pull/<n>/(head|merge)`; or the input `commit` equals the payload head SHA (or, for `pull_request_target`-triggered `workflow_run`, the event's `head_sha`).

v7.0.1 ("skip running unsafe pr check if input is default", #2518) additionally skips the guard when the action checks out the workflow's own repository with no explicit `ref` input. That patch fixed a false positive (#2511) on rebase/fast-forward merges, where `merge_commit_sha` can equal the base SHA. This task pins v7.0.1 precisely because of that patch.

### Each privileged workflow, inspected

| Workflow | Triggers | Checkout inputs | Analysis |
| --- | --- | --- | --- |
| `pr-scope-verification.yml` | `pull_request_target`, `issue_comment` | `ref: main`, `persist-credentials: false` | Explicit base branch of the base repository. Not a fork repository, not a `refs/pull/*` ref, not a payload SHA → the guard returns early and no pull-request code is fetched. Unchanged trust model. |
| `pr-verification-report.yml` | `pull_request_target`, `issue_comment`, `workflow_run` | `ref: main`, `persist-credentials: false` | Same as above. For `workflow_run`, only PR-triggered runs are inspected by the guard, and `ref: main` still matches none of the three fork conditions. Unchanged trust model. |
| `protected-files.yml` | `pull_request_target` | `ref: ${{ github.event.pull_request.base.sha }}`, `fetch-depth: 1`, `persist-credentials: false` | The base commit SHA. It is never the head SHA or the merge SHA stored in the payload, and not a `refs/pull/*` ref, so the trusted-base checkout continues to work. This is the same revision the workflow already used to run its classifier. |
| `verification-integrity.yml` | `pull_request_target`, `issue_comment` | no `ref`, no `repository` | Default self-checkout of the workflow repository at the base revision. v7.0.1's default-input exemption applies, and v7.0.0 would have refused it in the rebase/fast-forward case. This is the one workflow whose upgrade specifically depends on the v7.0.1 patch. |

No workflow sets `repository:` to a pull-request head repository, and no workflow sets `commit:`. No workflow opts in to `allow-unsafe-pr-checkout`. The upgrade therefore neither needs nor bypasses the new protection.

### Non-privileged workflows

`cache-seeding.yml` (push to `main`, `workflow_dispatch`), `deploy-open-next.yml` (push to `main`), `deploy-updater-scheduler.yml` (path-filtered `pull_request`, push to `main`), `devskim.yml` (`push`, `pull_request`, weekly `schedule`), `refresh-docs.yml` (schedule, `workflow_dispatch`), `spec-kit-gate.yml` (`pull_request`), `update-spec-kit.yml` (schedule, `workflow_dispatch`), `validate-open-next-repair.yml` (`workflow_dispatch`, `pull_request`, `merge_group`) and `visual-qa.yml` (`pull_request`) all keep their default pull-request or branch checkout. The guard does not apply to these events.

### Inputs used by this repository

`ref`, `fetch-depth`, `filter`, `persist-credentials` are all still declared in v7.0.1's `action.yml`, so `fetch-depth: 0`, `filter: blob:none`, `persist-credentials: false` and the two `fetch-depth: 0` deploy checkouts behave as before. `set-safe-directory`, `clean`, `fetch-tags`, `path`, `submodules` and the SSH inputs are unchanged.

## `actions/setup-node` v7 compatibility analysis

- v7.0.0 migrated the action to ESM (`using: node24`), added `cache-primary-key` and `cache-matched-key` outputs, removed the dummy `NODE_AUTH_TOKEN` export, and upgraded `@actions/cache`; v7.1.0 added `mise.toml` support and retry on manifest fetch, and upgraded `@actions/cache` to 6.2.0.
- The repository uses no `registry-url`, no `scope` and no `token`, so the removed dummy `NODE_AUTH_TOKEN` export affects nothing. No step is a publish step.
- v7.1.0's `action.yml` still declares `node-version`, `node-version-file`, `architecture`, `check-latest`, `cache`, `cache-dependency-path` and `package-manager-cache` with unchanged semantics.
- v7.1.0's `cache-restore.ts` still builds the key as ``node-cache-${RUNNER_OS}-${os.arch()}-${packageManager}-${hashFiles(cacheDependencyPath)}`` and still resolves the pnpm store through `pnpm store path --silent`. The cache key, the dependency-path behaviour and the pnpm-on-PATH prerequisite are unchanged, so the seeding workflow and the pruning script's `node-cache-…-pnpm-…` family detection keep working. No cache-key change and no new package dependency are introduced.
- All ten `setup-node` steps keep their existing `node-version` (`'26'` or `'26.x'`) and the nine pnpm-cached steps keep `cache: pnpm` and `cache-dependency-path: pnpm-lock.yaml`.

## `github/codeql-action` v4.39.5

A patch release within the same v4 line, current as of 2026-11-30, that only moves the default CodeQL bundle to 2.27.6 — the bundle the repository's default-setup CodeQL analyses already use. `devskim.yml` uses only the `sarif_file` input, which is unchanged. The pin moves from the `v4.39.4` commit (`1bd86f2f…`) to the `v4.39.5` commit (`915412ff…`); the tag is annotated, so the commit — not the tag object — is pinned.

## Excluded / unchanged

- `.github/workflows/pullfrog.yml`: not modified. Its `actions/checkout@v6` and `pullfrog/pullfrog@v0` references stay as they are.
- Amazon Q and Graphite configuration: no such workflow exists under `.github/workflows`; nothing was touched.
- `actions/cache` (v6.1.0), `actions/upload-artifact` (v7.0.2), `actions/download-artifact` (v8.0.2), `pnpm/action-setup` (v6.1.1), `astral-sh/setup-uv` (v10.4.0), `microsoft/DevSkim-Action` (v1.0.16) and `peter-evans/create-pull-request` (v8.1.3): version unchanged.
- `package.json`, `pnpm-lock.yaml`, application code, site visuals and production configuration: untouched.

## Test impact

No existing test names the upgraded SHAs. The existing contracts that must keep passing are `__tests__/workflow-pnpm-setup-order.test.js`, `__tests__/actions-cache-policy.test.js` and `__tests__/visual-qa-chromium-cache.test.js`, all of which match step declarations rather than action versions and therefore need no edit.

A new focused regression test, `__tests__/workflow-action-pins.test.js`, pins the upgraded references so a later Dependabot or manual edit cannot silently regress them or mix majors, and re-asserts the privileged-checkout rule (explicit trusted ref or default self-checkout, no `repository`, no `allow-unsafe-pr-checkout`) plus the Node/pnpm cache inputs on every `setup-node` step.

## Decision

Upgrade all 20 `actions/checkout` references to v7.0.1, all 10 `actions/setup-node` references to v7.1.0 and the single `upload-sarif` reference to v4.39.5, each pinned to its verified commit with an accurate release comment. No workflow behaviour, permission, trust boundary, cache key or verification requirement changes.
