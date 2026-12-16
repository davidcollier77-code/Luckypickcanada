# Requirements Checklist: Lucky Meter instrument audio identities

**Purpose**: Confirm the specification is complete, testable and aligned with repository governance.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)
**Review Ownership**: Reviewer-owned requirements-quality review.

## Scope and evidence

- [x] The current repository state, branches, open PRs and Spec Kit records were inspected; feature 312 is the next valid identifier and no duplicate existing specification or active implementation was found.
- [x] The existing storyboard timings were verified in `storyboard.js` and `choreography.js` rather than assumed: anticipation 1,000 ms, leaf exit 900 ms, wheel 4,400 ms, percentage 9,400 ms, pour 2,000 ms, number pause 1,500 ms, transfer 2,200 ms, settle 700 ms; percentage start 1,900 ms, wheel end 6,300 ms, percentage end 11,300 ms, pour end 13,300 ms, number pause end 14,800 ms, reveal complete 17,700 ms.
- [x] The existing readings were analysed and found to reuse a futuristic charge-up, a crystal twinkle and a magic-sparkle recording for wheel, pour and number; existing assets alone cannot provide the four requested physical identities.
- [x] New recordings are real Mixkit recordings under the repository's documented Mixkit Sound Effects Free License, with sources, licence, edits, formats and measurements documented; no paid service, synthesis or new dependency is introduced.
- [x] Existing `segmentOpen`, `dockChime`, arrival wind/rustle, Meteor, Lightning, Fireworks, welcome voice and other owners of old files remain intact; no visual meter, leaves, palette, layout or reduced-motion change is included.

## Requirements quality

- [x] Wheel rotation is a physical mechanical derivative shaped to the existing kinematic spin-up/cruise/run-down profile; wheel rotation ends at 6,300 ms and the stop detent is short and bounded; no wheel layer plays after 6,650 ms.
- [x] Percentage display has five restrained crystal ticks derived from exported `GENERATION_BEATS`: peak 4,720 ms, trough 6,224 ms, rise 7,728 ms, settle start 9,984 ms, land 11,300 ms; at least three ticks continue after the wheel stops at 6,300 ms; ticks are short, quiet and non-overlapping.
- [x] Colour pour starts at 11,300 ms, runs 2,000 ms with continuous natural liquid body and fades by 13,300 ms; vessel-full finish starts at 13,300 ms, ends within 700 ms and stays quieter than the pour.
- [x] Number departure at 14,800 ms is a soft short release; lucky-number arrival at the 17,700 ms reveal hand-off is a layered warm bell/low/crystal derivative, peaks below 0.5, ends by 19.95 s, has the highest reading RMS without clipping or overpowering the celebration finale.
- [x] Sound set is 20 keys / 21 files with 10 core keys (11 files) and 10 celebration keys; every reading key is prepared in capable and constrained/entry scopes; constrained scope remains core + `finaleBoom` + `fireworkBurst` (12 keys).
- [x] Lifecycle coverage defines cancellation, replay/replacement, rollover and unmount cleanup, sequence-generation stale callback rejection, active reading fade/stop, pending audio timer clearing, graceful load-failure skipping and no overlapping playback.
- [x] Tests extend existing frameworks (Vitest/Testing Library and Playwright OfflineAudioContext) with measurable assertions for ordering/timing, peaks/RMS, clipping, onsets, active duration, internal gaps, overlap, pre/post silence, wheel end, post-wheel percentage continuation, cancelled prefix, tier-equivalent mix, entry scopes and load failure; existing celebration assertions are not weakened.
- [x] Evidence requires a complete reading-sequence preview plus individual cue previews rendered from the production cue map, with documented formats/measurements and explicit separation of automated measurements from unverified subjective listening and physical-device playback.
- [x] Device evaluation covers entry-level constrained/Save-Data phones, capable phones and desktop through the existing adaptive-plan/scope tests and shared offline audio render, without optimizing for a single handset.
- [x] QA requirements include Prettier on changed supported files only, `tsc --noEmit`, focused/full Vitest, Playwright audio-mix and relevant entry checks, production build strictly below 495 MiB, `./freebuff-verify.sh --pre-submit`, Spec Kit artifacts, Memory Bank updates and one regular non-draft PR per `PR_SUBMISSION.md`.

## Preservation and governance

- [x] No new audio engine, renderer, animation clock, scheduler, preloader, duplicate audio infrastructure, dependency, service, secret or protected workflow/governance configuration change.
- [x] Existing Meteor, Lightning, Fireworks, arrival breeze, dock, message-write and spark-write cue maps and assertions remain unchanged and passing; `app/lib/audio.js` and `LuckyGenerator.tsx` recordings remain untouched.
- [x] One feature directory (`specs/312-lucky-meter-instrument-audio-identities/`) and `.specify/feature.json` pointer are used; historical specs are not altered.
