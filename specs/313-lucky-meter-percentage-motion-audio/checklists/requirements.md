# Requirements Checklist: Lucky Meter percentage-motion audio polish

**Purpose**: Confirm the specification is complete, measurable and aligned with repository audio/testing governance.
**Created**: 2026-12-17
**Feature**: [spec.md](../spec.md)
**Review Ownership**: Reviewer-owned requirements-quality review.

## Scope and evidence

- [x] Live merged state at `450e897` (Spec 312 / PR #2193), production cue map, storyboard, percentage sampler, component scheduling and conflicting Playwright silence assertions were inspected before changes; next feature identifier is 313 and no duplicate exists.
- [x] Owner observations are treated as written reproduction evidence only; no video access is claimed, and the defect is identified as missing continuous motion between short ticks rather than tick volume alone.
- [x] Baseline silent periods (6.72–7.70 s, 8.20–9.90 s, 10.50–11.25 s in Spec 312 evidence) are documented and the new requirements target the full 1,900–11,300 ms movement window.
- [x] Existing tick derivative (Mixkit 2936) is reused as source material with documented licence/provenance/processing; no new external recording, paid service, audio dependency, generator or parallel audio system is introduced.
- [x] Visuals, wheel rotations/chambers/colours/values, storyboard durations, pour, celebration tiers, arrival leaves, welcome voice, Start/reduced motion, Meteor/Lightning/Fireworks audio/timing/crackle and unrelated recordings remain untouched; screenshot baselines stay unchanged.

## Requirements quality

- [x] Motion asset is a single documented 9.400 s mono 44.1 kHz 16-bit PCM derivative with measurable band-limited, continuous, faded glass resonance and a deterministic render procedure.
- [x] `percentage-motion` starts at 1,900 ms through the existing reading timer, fades in, continues after wheel stop at 6,300 ms, fades over the settle and stops at 11,300 ms using the existing layer envelope + stop slack; no competing clock/scheduler/preloader/engine is permitted.
- [x] Movement audibility is measurable: 50 ms RMS windows, a threshold justified from the resulting mix, and a maximum below-threshold gap of ≤400 ms over [1,900, 11,300] ms; valleys in both percentage-only and full-reading renders must carry motion.
- [x] Five milestone accents remain at 4,720 / 6,224 / 7,728 / 9,984 / 11,300 ms with unchanged distinct rates/volumes; they stay clearly above the motion bed and `number-depart` (14,800 ms, rate 1.34 / volume 0.16) is untouched.
- [x] Complete-reading balance is measurable across wheel, detent, percentage motion/accents, pour, vessel-full, departure and arrival: peak, RMS, clipping, hierarchy, overlap, tails, post-wheel continuation, settle silence and later-stage intentional gaps/no-leak; no global volume rise.
- [x] Lifecycle coverage includes cancellation, replacement, hidden tab, rollover, unmount, delayed callbacks, unloaded/failed/playback-throwing audio, sequence-generation guards and visuals never failing because of audio.
- [x] Adaptive tiers are covered: constrained/Save-Data/slow/intent phone, capable phone and desktop all include the motion key in core/entry scopes; sound set counts 21 keys / 22 files, 11 core / 12 files, constrained 13, capable 21, route opening 11 keys.

## Delivery and governance

- [x] Tests extend existing frameworks (Vitest/Testing Library and existing Playwright OfflineAudioContext spec) and replace conflicting inter-tick silence assertions with meaningful active-window/RMS/gap/accent/balance coverage without weakening celebration tests.
- [x] Evidence requires two new production-map previews (percentage-motion segment and complete reading sequence), comparison with preserved Spec 312 evidence, temporary storage for intermediates, and measurements that clearly separate automated signals from unverified physical-speaker/subjective listening.
- [x] Required Spec Kit artifacts, Memory Bank updates, Prettier/typecheck/tests/production build below 495 MiB/pre-submit verification, and one regular non-draft open unmerged PR with complete declarations are specified.
- [x] No protected workflow/governance/deployment/dependency/lockfile changes and no unrelated cleanup or duplicate captures are planned.
