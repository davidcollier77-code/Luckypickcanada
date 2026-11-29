# Research — Actions Reference Audit (2026-11-29)

## Method

1. Enumerated every `uses:` line in all 14 files under `.github/workflows` with `grep -rn "uses:"`.
2. Classified each reference as pinned (40-hex SHA) or mutable (tag/branch).
3. Resolved each target release tag through the GitHub REST API (`/repos/{owner}/{repo}/git/ref/tags/{tag}`) and dereferenced annotated tags through `/git/tags/{sha}`.
4. Compared every existing `# vX.Y.Z` comment with the release that owns its SHA.
5. Confirmed the current upstream releases so the audit would notice if a "pin" had silently moved a version.

## Mutable references found (4)

| Workflow | Line | Reference | Resolution |
| --- | --- | --- | --- |
| `refresh-docs.yml` | 57 | `actions/checkout@v4` | tag `v4.4.0` → commit `11d5960a326750d5838078e36cf38b85af677262` (lightweight; `v4` points at the same commit) |
| `refresh-docs.yml` | 60 | `actions/setup-node@v6` | tag `v6.5.0` → commit `249970729cb0ef3589644e2896645e5dc5ba9c38` (lightweight; `v6` points at the same commit) |
| `visual-qa.yml` | 309 | `actions/cache@v6` | tag `v6.1.0` → commit `55cc8345863c7cc4c66a329aec7e433d2d1c52a9` (lightweight; `v6` points at the same commit) |
| `visual-qa.yml` | 370 | `actions/upload-artifact@v7.0.2` | tag `v7.0.2` → commit `cf430e030ddbb5b0abf93d22962f4752f3646cd9` (lightweight) |

Each tag was confirmed to be a `commit` object (no annotated-tag indirection), so the SHA recorded is both the tag target and the commit that runs.

## Stale comments found (2)

| Workflow | Line | Reference | Comment | Actual release |
| --- | --- | --- | --- | --- |
| `deploy-updater-scheduler.yml` | 46 | `pnpm/action-setup@73e46992e05b19abd31f2f3c20e0e7370d762115` | `# v4.0.0` | `v6.1.1` |
| `deploy-updater-scheduler.yml` | 110 | same SHA | `# v4.0.0` | `v6.1.1` |

`pnpm/action-setup@v6.1.1` is an **annotated, signed** tag: tag object `9bbca1e9dc2902adb87e8780fe5c98796985a62d` dereferences to commit `73e46992e05b19abd31f2f3c20e0e7370d762115`. The pin was therefore already correct — and already labelled `# v6.1.1` in `visual-qa.yml`, `validate-open-next-repair.yml` and `deploy-open-next.yml`. Only the label in `deploy-updater-scheduler.yml` was wrong. `v4.0.0`'s own tag object is `0c17529a66aca453f9227af23103ed11469b1e47`, a different commit, confirming the comment was stale rather than the SHA.

## Existing pins re-verified (unchanged)

| Reference | SHA | Comment | Verified |
| --- | --- | --- | --- |
| `actions/checkout` | `11d5960a…` | `v4.4.0` | yes |
| `actions/checkout` | `11bd7190…` | `v4.2.2` | yes |
| `actions/setup-node` | `24997072…` | `v6.5.0` | yes |
| `actions/cache` | `55cc8345…` | `v6.1.0` | yes (new pin uses the same SHA) |
| `actions/upload-artifact` | `cf430e03…` | `v7.0.2` | yes (new pin uses the same SHA) |
| `actions/download-artifact` | `9000827c…` | `v8.0.2` | yes |
| `pnpm/action-setup` | `73e46992…` | `v6.1.1` | yes, annotated tag |
| `astral-sh/setup-uv` | `1db35dd8…` | `v10.4.0` | yes |
| `microsoft/DevSkim-Action` | `4b504794…` | `v1.0.16` | yes |
| `github/codeql-action/upload-sarif` | `1bd86f2f…` | `v4.39.4` | yes, annotated tag |
| `peter-evans/create-pull-request` | `3ffccacd…` | `v8.1.3` | yes |

## Current upstream releases (checked, not adopted)

`actions/checkout` latest `v7.0.1`, `actions/setup-node` latest `v7.1.0`, `actions/cache` latest `v6.1.0`, `actions/upload-artifact` latest `v7.0.2`, `pnpm/action-setup` latest `v6.1.1`.

Only `actions/checkout` and `actions/setup-node` have newer majors. Upgrading them is explicitly out of scope: the task is SHA pinning of the versions already in use. Two of the five are already on the latest release.

## Exclusions

- `.github/workflows/pullfrog.yml` contains `actions/checkout@v6` and `pullfrog/pullfrog@v0`. Both stay exactly as they are; pinning either would modify the excluded workflow.
- No Amazon Q or Graphite workflow exists under `.github/workflows`. `.amazonq/` is left untouched, and no Graphite file is modified.

## Test impact

`__tests__/visual-qa-chromium-cache.test.js` asserted the literal string `uses: actions/cache@v6`. That assertion is the contract that the Chromium cache step exists and is keyed by Playwright version, so it is updated to the pinned SHA plus the `v6.1.0` comment rather than removed. No other test references these workflow strings.

## Decision

Pin the four references, correct the two comments, update the single assertion. No version changes, no workflow behaviour changes.
