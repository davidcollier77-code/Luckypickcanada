# Requirements Checklist: Lucky Card Reveal physical depth and realism

**Purpose**: Validate that the specification covers the owner's creative direction and the repository constraints before implementation.

## Scope and preservation

- [x] CHK001 Card thickness and flip perspective are specified without changing card fronts, backs, artwork sources, `<picture>` blocks, finish layers or frame border (FR-001, FR-002).
- [x] CHK002 No new renderer, dependency, preloader, timeline, asset, route or stylesheet is introduced (FR-012).
- [x] CHK003 Selection, weighting, storage, wording, sharing, navigation, audio and lifecycle behaviour stay unchanged (FR-013).
- [x] CHK004 Existing guard strings and Playwright pixel thresholds remain valid (plan interface contracts, SC-003).

## Depth and realism coverage

- [x] CHK005 Directional lighting, shadows and reflections are covered by measurable DOM markers and keyframes (FR-003 to FR-006).
- [x] CHK006 Physical impact reactions are directional and keep exact contact/flip timings (FR-007).
- [x] CHK007 Environmental lighting connects beam, backdrop, floor, card rim and molten pool (FR-009, FR-011).
- [x] CHK008 Electrical discharges are tapered channels, and foreground/background planes are visually separated (FR-008, FR-010).
- [x] CHK009 Electrical-to-molten interaction, plasma metal highlights, card under-spill and floor reflection pool are specified (FR-011).

## Quality and verification

- [x] CHK010 Reduced motion, fallback paths, scroll/countdown re-anchoring, low-detail devices and `coast-to-coast-tale` edge cases are addressed.
- [x] CHK011 Structural guards and a real-flow Playwright test are required without weakening existing checks (FR-014).
- [x] CHK012 Formatting, typecheck, production build size, pre-submit gate, Spec Kit artifacts, evidence and Memory Bank updates are required (FR-015).
- [x] CHK013 Success criteria are measurable and observable in real browser runs or repository checks (SC-001 to SC-005).
