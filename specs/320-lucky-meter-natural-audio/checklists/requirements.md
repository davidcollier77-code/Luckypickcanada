# Requirements Checklist: Lucky Meter natural recorded sound refinement

**Purpose**: Confirm the specification is complete, measurable and aligned with the owner's natural-audio requirement and repository audio/testing governance.
**Created**: 2026-12-18
**Feature**: [spec.md](../spec.md)
**Review Ownership**: Reviewer-owned requirements-quality review.

## Scope and evidence

- [x] Live `main` (`ee89a16`), current branch and open PR list inspected; next valid Spec Kit identifier is **320** and no active duplicate Lucky Meter audio task exists.
- [x] Every Lucky Meter cue and source was audited against its actual trigger and file; unnecessary/artificial/duplicated chimes were separated from legitimate production cues rather than removed randomly.
- [x] Owner observations are used as written evidence only; the owner's video is unavailable and no claim is made about it.
- [x] Replacement/retained decisions are explicit: natural water-flow motion; real pen/paper writing; droplet-only vessel finish; single-bell arrival; natural burning flyby sizzle; natural thunder strike; real firework bang; retain wheel, pour, arrival, red firework, launch, crackle, finale boom, thunder rumble and Welcome voice.
- [x] All new/replacement recordings are from Mixkit under the Mixkit Sound Effects Free License with live listing/licence verification, documented provider/title/asset ID/source URL/licence/edits, bundled locally, no hotlinks, no paid service, no AI/synthesis/procedural audio.
- [x] Visuals, Milky Way background, leaves, meter, seasonal palettes, values, storyboard timings, event choreography, navigation, opening greeting and Welcome voice remain untouched; screenshot baselines do not change.

## Requirements quality

- [x] Final sound set is quantified: 20 keys / 20 files (10 core, 10 celebration), 24 playable cues, 8 reveal/reading cleanup keys; legacy shared files remain for their other owners.
- [x] Percentage motion stays continuous for the full 1,900–11,300 ms window including after wheel stop at 6,300 ms, with explicit fade/envelope/60 ms stop alignment to 11,300 ms and a measurable presence threshold/longest-gap bound.
- [x] Percentage milestone ticks (5), number departure tick, `segment-open` and `dock-arrive` are removed with their schedule/timer mappings; no replacement beep is added.
- [x] All three celebration identities retain distinct cue topology: Meteor natural movement/sizzle/burn/finale; Lightning sharp recorded strike + delayed bounded natural thunder; Fireworks launch/red+silver pops/controlled crackle/stronger satisfying finale.
- [x] Lifecycle coverage includes interruption, cancellation, replacement, rollover, hidden tab, unmount, reduced motion, unloaded/failed/throwing cues, sequence guards and adaptive tiers (constrained 12, balanced/high 20, route 10, core 10).
- [x] Workbench defaults/allowlists and visual audio lists/patterns are accounted for when removing `segmentOpen`/`dockChime` and changing event filenames/counts.
- [x] Tests extend existing frameworks and preserve meaningful celebration/reading assertions; new writing cues and removed cues have focused checks; tests are not weakened to hide mix regressions.

## Delivery and governance

- [x] Evidence requires production-map preview WAVs (arrival, reading, motion, changed cues, writing and all three complete celebration tiers) plus measurements (peak, RMS, clipping, timing, duration, tail silence) and an explicit automated-vs-subjective limitation.
- [x] Local verification plan covers Prettier, focused/full relevant Vitest, `tsc --noEmit`, Playwright audio-mix, production build strictly below 495 MiB and `./freebuff-verify.sh --pre-submit`.
- [x] Required Spec Kit artifacts (spec/plan/tasks/checklist/evidence), `.specify/feature.json`, durable Memory Bank facts, one focused commit and one regular non-draft open unmerged PR with complete declarations are required.
- [x] No protected workflow/governance/deployment/dependency/lockfile changes, no unrelated cleanup and no duplicate captures are planned.

## Implementation verification (2026-12-18)

- [x] Eight replacement/new derivatives rendered and verified as mono 44.1 kHz 16-bit PCM WAVs (percentage motion, message/spark writing, vessel droplet, single-bell arrival, meteor sizzle, lightning strike, silver pop); retired percentage-tick WAV deleted; legacy shared files retained.
- [x] 20 keys / 20 files, 10 core keys, 24 playable cues, 8 reveal/reading cleanup keys and 6-entry reveal schedule implemented; removed chime keys/cues absent from runtime, workbench and visual helpers.
- [x] Source/licence documentation updated with provider, title, asset ID, live URL, Mixkit Sound Effects Free License, edits and measurements.
- [x] Focused Vitest 9 files / 116 tests PASS; full Vitest 169 files / 2,201 tests PASS (78.51 s); `tsc --noEmit` PASS; production Playwright `lucky-meter-audio-mix.spec.ts` desktop 4/4 PASS (8.3 s); clean production build 456,861,371 B (435.70 MiB) < 495 MiB; `freebuff-verify.sh --pre-submit` PASS (exit 0, 445 Python tests; one pre-existing unrelated `__tests__/hero.test.js` advisory).
- [x] Prettier checked: all changed files that are Prettier-clean at `main` pass; three files already unformatted at `main` received targeted edits only to avoid unrelated whole-file churn.
- [x] 13 production-map preview WAVs and `evidence/measurements.md` written; automated measurements do not prove subjective quality, so owner listening approval remains open.
- [x] No protected workflow/governance/deployment/dependency/lockfile/visual-baseline files changed; Memory Bank updated.
