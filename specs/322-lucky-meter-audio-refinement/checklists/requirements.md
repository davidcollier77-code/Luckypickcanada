# Requirements Checklist: Lucky Meter percentage identity and Meteor Shower burn refinement

**Purpose**: Confirm the specification is complete, measurable and aligned with the owner's refinement request and repository audio/testing governance.
**Created**: 2026-12-19
**Feature**: [spec.md](../spec.md)
**Review Ownership**: Reviewer-owned requirements-quality review.

## Scope and evidence

- [x] Live `main` (`814c7fc`), merged PR #2209 (`8531be2`), current branch, Spec 320/321 artifacts and open-PR status inspected; follow-up Spec 322 confirmed.
- [x] The owner's unavailable AZ Screen Recorder video is not requested or depended on; the written observations define the requirements.
- [x] The percentage identity is explicitly replaced (Mixkit 1053 “Ticking counter”), not silenced, and contains no water, electronic beeps, notifications, repetitive pings or milestone ticks.
- [x] Meteor Shower's offending ping source is isolated before replacement: legacy `mixkit-meteor.mp3` (`meteorBurn`) narrowband ringing at ~1.22 kHz/~0.88 kHz; whoosh and Mixkit 3023 sizzle contain no sustained narrowband tones and remain unchanged.
- [x] Replacement `meteorBurn` uses genuine Mixkit 1326 “Fast ignition fire”; the legacy file remains on disk unreferenced and no meteor cue borrows lightning/thunder.
- [x] Lightning and Fireworks complete production mixes are independently audited, with audio previews and measurements; assets/layers/timings stay unchanged unless a concrete defect is found and documented.
- [x] All new/replacement recordings are real Mixkit library recordings under the Mixkit Sound Effects Free License, with provider/title/asset ID/source URL/licence/edits documented and bundled locally; no AI/synthesis/procedural audio, hotlinks or paid services.
- [x] Visuals, artwork, colours, layout, wheel appearance, choreography, `STORYBOARD_TIMING`, percentage values, celebration visuals, navigation, screenshot baselines and working cues remain untouched.

## Requirements quality

- [x] Sound set remains 20 keys / 20 files (10 core, 10 celebration), 24 playable cues, 6-entry reveal schedule and 8 reveal/reading cleanup keys; `lucky-meter-meteor-burn.wav` replaces the legacy source in the set.
- [x] Percentage motion keeps its 1,900–11,300 ms window, fade/envelope and 60 ms stop alignment; presence floor, longest-gap ≤0.4 s, pocket fade, silent tail and no pour overlap are measurable; the derivative uses the versioned `lucky-meter-percentage-counter.wav` path and the old immutable-cache path is absent.
- [x] Wheel, pour (only during the 2.000 s pour), vessel finish, writing, arrival bell and kickoff cues keep recordings, gains and timing; pour starts after percentage ends.
- [x] Meteor whoosh (dragon-studio derivative) and sizzle (Mixkit 3023) remain intact; burn replacement preserves rates/volumes and keeps Meteor finale ≥1.5× regular pass in peak and RMS below clipping.
- [x] Lightning/Fireworks audit uses complete production-map jobs and isolated previews with relative levels, clipping, overlaps, durations, tails and timing/schedule assertions.
- [x] Tests extend existing frameworks and preserve meaningful celebration/reading assertions; no assertions are weakened merely to pass.
- [x] Lifecycle, adaptive tiers, workbench gzip estimate and visual audio lists are accounted for; no new audio engine/scheduler/dependency is introduced.

## Delivery and governance

- [x] Evidence requires production-map preview WAVs for percentage generation, pour, complete reading, Meteor Shower (+ isolated before/after burn and layers), Lightning (+ isolated strike/thunder) and Fireworks (+ opening/finale and isolated launch/red/silver/willow) plus measurements and explicit automated-vs-subjective limitations.
- [x] Local verification plan covers Prettier, focused/full relevant Vitest, `tsc --noEmit`, Playwright audio-mix, production build strictly below 495 MiB and `./freebuff-verify.sh --pre-submit`.
- [x] Required Spec Kit artifacts (spec/plan/tasks/checklist/evidence), `.specify/feature.json`, durable Memory Bank facts, one focused commit and one regular non-draft open unmerged PR with complete declarations are required.
- [x] No protected workflow/governance/deployment/dependency/lockfile changes, no unrelated cleanup and no duplicate previews are planned; cumulative preview/evidence growth will be measured and reported.

## Implementation verification

- [x] Spec, plan, tasks, checklist, `.specify/feature.json`, source documentation, Spec 320 supersession note, Spec 322 evidence and Memory Bank are updated to the implemented Mixkit 1053/1326 refinement and exact measured facts.
- [x] Both replacement derivatives and 19 new preview WAVs exist in their declared paths; the unchanged pour preview links to the identical Spec 320 blob without duplication; assets/headers/levels/clipping verified and 35 production jobs (including the full 12 s Meteor tier) measured with zero clipping.
- [x] Prettier, focused Vitest (9 files / 119 tests), full Vitest (169 files / 2,216 tests), `tsc --noEmit`, production Playwright audio-mix (4/4, 7.2 s), clean production build (457,699,504 B = 436.50 MiB < 495 MiB) and pre-submit gate (exit 0, 445 Python tests) all passed; exact records are in `tasks.md` and `evidence/measurements.md`.
- [x] Limitations recorded: no physical playback or subjective listening; signal measurements only; owner must audition previews; local Node v24.22.1 vs declared 26.x; PR-triggered checks pending until PR creation.
