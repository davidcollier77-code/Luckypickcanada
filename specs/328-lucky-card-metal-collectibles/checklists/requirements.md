# Specification Quality Checklist: Lucky Pick Canada engraved metal collectible card family

**Purpose**: Validate that Spec 328 stays complete and faithful to the owner request before and during implementation.

- [x] All 11 cards and all three tiers are covered by the specification
- [x] The 11 front assets (PNG/WebP/AVIF) and their existing mappings are explicitly in scope
- [x] Owner authorization for front-art changes supersedes Spec 327 while card backs stay untouched
- [x] Lucky Golden Pick's moonlit mining scene, pickaxe, rocks, gold and identity are required to remain
- [x] Exact wording/branding is authoritative and locally composited; generated text is forbidden
- [x] Oversized cream/yellow backing is diagnosed and eliminated at its cause, not masked
- [x] Physical thickness, rims, metallic body and consistent silhouette are required
- [x] Choreography includes anticipation, lift, 3D rotation, reactive light, traveling reflections, shadows and settle
- [x] Existing timings, audio, storage, daily restrictions, reduced motion, fallbacks and cold-start behaviour are preserved
- [x] No new dependencies, renderer, clock, registry or preloader are allowed
- [x] Asset-aware visual QA selection and production desktop/mobile/360 px verification are required
- [x] Build size target (< 495 MiB) and PR handoff are recorded

## Verification evidence

- Baseline diagnosis: temporary captures showed the transparent-margin body slab and stored-state back face; measurements confirmed mixed source canvases and a `512x512` back asset with `309x422` visible card.
- Final QA coverage, build size, visual review, evidence captures and limitations are recorded in `specs/328-lucky-card-metal-collectibles/evidence/measurements.md` and referenced captures in that directory.
