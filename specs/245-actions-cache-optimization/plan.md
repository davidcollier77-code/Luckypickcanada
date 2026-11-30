# Implementation Plan: GitHub Actions cache efficiency

**Feature**: `specs/245-actions-cache-optimization/spec.md`

**Branch**: `245-actions-cache-optimization`

**Created**: 2026-11-30

## Summary

Add one trusted `main`-only workflow that saves the pnpm store and the Playwright
Chromium build under the exact keys the pull-request QA jobs already restore, and
one decision module that releases the pull-request copies, stale generations and
single-use CodeQL trap caches which are now redundant. No QA job changes its
keys, its installs, its selection rules, its shards or its gates.

## Technical Context

- **Runtime**: Node.js 26.x, pnpm 10.30.3 (`packageManager` pin), Next.js 16.4.6,
  Playwright 1.65.1 (`@playwright/test`, `playwright`, `playwright-chromium`).
- **Runners**: `ubuntu-latest` everywhere, so the cache's OS/architecture
  dimension is a constant `Linux`/`x64` and no cross-platform key split is needed.
- **Cache scope rules relied on**: an entry belongs to the reference that saved it;
  a `pull_request` run can restore entries from its base branch (here `main`) but
  cannot write them; no pull request can restore another pull request's entry.
- **Cache key shapes in use**: `setup-node` writes
  `node-cache-<os>-<arch>-pnpm-<hash of pnpm-lock.yaml>` and
  `visual-qa.yml` writes `playwright-chromium-<runner.os>-<playwright version>`.
  Neither contains a commit, pull-request number or run id.
- **Constraint**: `actions/cache` and `actions/setup-node` skip their save step
  when the requested key is restored exactly. That is what stops a pull request
  from creating a copy once the canonical entry exists, and it is why no job needs
  a new input or a change to its cache step.

## Design decisions

### Seed from `main`; do not change the pull-request keys

The duplicate entries exist because the keys were right and the *scope* was wrong:
each pull request saved its own. The fix is to save the same keys from the default
branch, not to invent new keys. Changing the key shape would have invalidated the
only main-scope pnpm entry, made the first run of every job a guaranteed miss, and
required editing four workflows. Seeding keeps every existing cache step untouched
and adds exactly one writer.

### Keep Chromium keyed by the Playwright version, with no fallback key

The browser build is a function of the Playwright version. A version change must
miss and download a matching browser rather than reuse a mismatched one, and a
fallback key would hand a partially matching directory to a version that expects a
different revision. The existing `visual-qa.yml` step already has no fallback key;
the seeding job reproduces that exactly. Partial restores therefore cannot occur,
and the unconditional `playwright install --with-deps chromium` repairs a partial
directory if one ever exists.

### Prune by identity, never by prefix

`DELETE /repos/{owner}/{repo}/actions/caches/{id}` is the only deletion used.
A deletion is only considered when the entry's `key` **and** `version` match an
entry on `refs/heads/main` — the pair the cache service itself matches on — or when
the entry is a pull-request entry past the retention window, or a CodeQL trap cache
past its window and outside the newest-N floor. A prefix clear would happily remove
a valid entry for a configuration that has no replacement, which is precisely the
failure the owner prohibited.

### Fail closed everywhere

Incomplete metadata, an unreadable API response, a non-array payload and a failed
seed all result in *no deletion*. The seed and prune jobs are ordered with
`needs: seed`, so a seed failure skips the prune entirely.

### Trust boundary

The seeding workflow triggers on `push` to `main` and `workflow_dispatch` only. It
checks out and executes only the default branch revision, has no
`github.event.pull_request` data, and takes its only elevated permission
(`actions: write`) in the pruning job. No `pull_request`, `pull_request_target`,
`issue_comment` or `workflow_run` event can reach it, so untrusted activity cannot
write a cache that pull requests trust.

## Alternatives considered and rejected

| Option | Why rejected |
| --- | --- |
| `restore-keys` on the Chromium cache | Would restore a browser built for a different Playwright version. The repository already forbids it, and a test asserts its absence. |
| Caching `.next`, `test-results`, `playwright-report` or baselines | Per-run outputs or authoritative evidence. Caching them could conceal a regression and would shrink genuine coverage. |
| Running Visual QA on `main` to create the cache | Would duplicate the whole browser suite on every merge and change what the QA workflows report. A short dedicated seed job is cheaper and separate. |
| Keying caches per commit or per pull request | Guarantees a miss for every run and rebuilds the current leak. |
| Clearing by key prefix (the documented "delete by key" endpoint) | Can remove the only entry for a configuration. Prohibited by the task and by this plan. |
| Adding shards or raising `workers` to go faster | Oversubscribes the four-CPU runner; `playwright.config.ts` documents the measured failures at three workers. Out of scope and would change QA behaviour. |
| Deleting `setup-uv-*` | It is the live canonical entry for the DevSkim workflow and is not duplicated. |

## Files

| Path | Change |
| --- | --- |
| `.github/workflows/cache-seeding.yml` | New trusted `main`-only workflow: seeds the canonical pnpm and Chromium entries, then prunes redundancies. |
| `.github/scripts/prune-actions-caches.mjs` | New retention decision module and CLI: lists caches, selects redundancies, deletes by id, reports reclaimed bytes. |
| `__tests__/actions-cache-policy.test.js` | New tests for every retention decision, the fail-closed cases, the trust boundary and key parity. |
| `.github/workflows/visual-qa.yml` | One comment recording where the canonical Chromium entry comes from. No step, key, gate or timeout changes. |
| `specs/245-actions-cache-optimization/{spec,plan,tasks}.md` | Task artifacts. |
| `.specify/feature.json` | Active feature pointer. |
| `memory-bank/{activeContext,techContext,progress}.md` | Durable facts, current state and milestone. |

## Verification strategy

- Focused Vitest run over the new policy suite plus the two existing workflow
  contract suites (`visual-qa-chromium-cache`, `workflow-pnpm-setup-order`).
- Full Vitest suite, `tsc --noEmit`, all Python checker suites, the Spec Kit gate
  and the production build through `./freebuff-verify.sh`.
- Live cache inventory before and after the authorized deletions, with GitHub's
  own confirmation of each deletion.
- The PR's own Visual QA and OpenNext jobs are expected to be classified
  `SKIPPED — NOT APPLICABLE`, because the change set touches only CI, scripts,
  tests, Spec Kit and Memory Bank paths. The classifier is not modified.

## Risks

- **Seed job cost**: one short `ubuntu-latest` job per `main` push. Public
  repository minutes are not billed, and exact hits make it a ~1 minute job.
- **Pruning a still-needed entry**: bounded by the recency window, the
  key-and-version proof, and by never deleting the default branch's own QA entries.
- **Cache-service behaviour differing from the documented scoping**: the design
  does not depend on it for correctness. If a pull request could still not restore
  a default-branch entry, it would miss and install exactly as it does today.
