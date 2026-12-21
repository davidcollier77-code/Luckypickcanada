# Evidence: Memory Bank health and context consolidation (Spec 329)

**Date:** 2026-12-21
**Repository base:** `main` at `e64c4caad0b54089abc6a979ee487488b0ebbb97`
**Method:** GitHub repository tree, current file contents, PR metadata and blob SHA comparison. No repository script, build or test command was run.

## 1. Memory Bank baseline

All four core files were read. The pre-change tracked sizes and line counts were:

| File | Bytes | Lines | Assessment |
| --- | ---: | ---: | --- |
| `projectBrief.md` | 2,091 | 33 | Healthy; preserved unchanged |
| `activeContext.md` | 101,251 | 576 | Stale operational status and historical task narratives |
| `techContext.md` | 124,338 | 818 | Durable architecture mixed with long implementation/test transcripts |
| `progress.md` | 121,228 | 862 | Milestones mixed with repeated PR/CI/test detail |
| **Total** | **348,908** | **2,289** | Three files required consolidation |

The concrete stale status was Spec 328: `activeContext.md` described PR #2221 as open/unmerged and pointed at pre-merge base `1bf40fd10e9ed02c428d5534ba83842c0ae4e3c5`, while GitHub showed PR #2221 merged on 2026-12-21 12:42:11 UTC into main commit `e64c4caad0b54089abc6a979ee487488b0ebbb97`.

## 2. Spec Kit and evidence accumulation

The tracked `specs/` tree contained:

- 336 feature directories: 331 numbered feature directories and 5 legacy/non-numbered directories.
- All 331 numbered directories contained non-empty `spec.md`, `plan.md` and `tasks.md`.
- 1,464 tracked files under `specs/`.
- 156 files below evidence directories, including **126 binary files totalling 154,307,029 bytes**: 75 PNG (96,336,571 B), 45 WAV (57,072,064 B), 1 WebP (247,434 B) and 5 JPEG (650,960 B).
- Across the entire `specs/` tree, 132 binary files total **163,036,000 bytes**: 81 PNG (105,065,542 B), 45 WAV (57,072,064 B), 1 WebP (247,434 B) and 5 JPEG (650,960 B). The six PNGs outside `/evidence/` are `specs/134-crystal-ball-experience-improvements/crystal-ball-after.png` and five screenshots under `specs/170-lucky-meter-dimensional-environment/screens/`.
- The older `.specify/features/` tree contained 43 directories; it was not modified or deleted.

Three exact duplicate blob pairs were found:

| Files | Identical bytes each | Decision |
| --- | ---: | --- |
| Spec 265 `high-winter.png` / `study-polished.png` | 52,698 | Retain: both names are referenced by the same evidence index for distinct review labels. |
| Spec 312 / Spec 320 `preview-wheel-stop.wav` | 153,644 | Retain: each feature's measurements refer to its own historical preview. |
| Spec 312 / Spec 320 `preview-wheel-turn.wav` | 883,244 | Retain: each feature's measurements refer to its own historical preview. |

The three duplicate groups account for 1,089,586 bytes of repeated blob content. No evidence file was deleted: each copy remains referenced by a feature evidence record, and the task did not authorize a broad evidence rewrite. The current-tree inventory is not a measurement of Git object/history size.

## 3. Consolidation result

The new core Memory Bank documents measure as follows (UTF-8 bytes and newline-terminated line counts, equivalent to `wc -l`, measured from the exact tracked contents):

| File | Before bytes | After bytes | After lines |
| --- | ---: | ---: | ---: |
| `projectBrief.md` | 2,091 | 2,091 (unchanged) | 33 |
| `activeContext.md` | 101,251 | 2,502 | 29 |
| `techContext.md` | 124,338 | 6,383 | 58 |
| `progress.md` | 121,228 | 3,697 | 28 |
| **Total** | **348,908** | **14,673** | **148** |

The four-file total is reduced by **334,235 bytes (approximately 95.8%)**. This is a measured comparison of the exact proposed text, not a size target or limit. Content was shortened because detailed feature work and verification remain available in the Spec Kit archive, not because files exceeded a quota.


- `projectBrief.md` remains unchanged because it already describes project identity, trust boundaries, platform and file responsibilities clearly.
- `activeContext.md` now identifies the verified snapshot, latest milestone and live sources for volatile state. It no longer presents the merged Spec 328 work or historical tasks as active.
- `techContext.md` now records the current stack, graphics/readiness entry points, Lucky Meter, Lucky Card Reveal, audio, data boundaries and QA architecture. Task-specific details point to source and Spec Kit records.
- `progress.md` now groups durable milestones by period and points to the detailed feature records, including this Memory Bank maintenance as Spec 329. Routine PR/CI conversations, run IDs, branch names and test-by-test transcripts are not repeated.
- No Spec Kit history, artwork, approved visual baselines or evidence binaries were removed.
- No governance file, application source, workflow, dependency or `.docs/` reference was changed.

## 4. Reviewer follow-up

HeyDeer and Pullfrog identified four low-severity factual/documentation issues:

1. Separate the 126 binaries below `/evidence/` (154,307,029 B) from the whole-`specs/` total of 132 binaries (163,036,000 B); six PNGs are under other Spec directories.
2. Date grouped milestones as 2026-12-18 to 2026-12-19 for Specs 320–323 and 2026-12-13 to 2026-12-16 for Specs 296–307.
3. Use newline-terminated line counts consistently. The baseline is 2,289 lines and the consolidated files total 148 lines; byte totals are unchanged by line-count convention.
4. Describe Specs 320–323 according to their actual feature subjects: natural Lucky Meter recordings, Community Stories browsing, Lucky Meter audio refinement and Lucky Card Reveal VFX.

These are documentation accuracy fixes only. No historical evidence or implementation scope is altered.

## 5. Verification and limitations

- The exact Library `startup.sh` ran. It reported Node.js **22.16.0**, while `package.json` requires **26.x**, and pnpm was unavailable. Its instructions prohibit repository project execution until the required runtime is available.
- Local `./freebuff-verify.sh --pre-submit`, local Spec Kit verifier regression tests, Prettier, TypeScript, build and build-size checks were **not run**. They are not reported as passed.
- The changed files are Markdown/JSON documentation. The PR's six-category GitHub verification and Spec Kit gate remain required; their results must be read from the live PR and exact head after creation.
- No merge was performed. The owner retains the merge decision.
