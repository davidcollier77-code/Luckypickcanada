# Requirements Checklist: Resonance Card reliable preparation, preview and sharing

**Purpose**: Confirm the specification, plan and tasks are concise, measurable, implementation-ready and aligned with repository governance and preservation boundaries.
**Created**: 2026-12-18
**Feature**: [spec.md](../spec.md)
**Review Ownership**: Reviewer-owned requirements-quality review; markers record requirements review only, not implementation status.

## Root cause and preparation window

- [x] Root cause is measured before implementation and identified as the 15-second overall generation timeout expiring during software-WebGL rendering/PNG encoding, not clipboard access.
- [x] Preparation uses an initial bounded window of about 60 seconds, keeps working past 15 seconds with a truthful slow status (`Still preparing your Resonance Card…`) and no fabricated progress percentage.
- [x] Working Cancel action is preserved and cancellation aborts generation and cleans up all resources.
- [x] Failing stage is captured with underlying error/cause for environment, fonts, assets, Canvas, WebGL, scene creation, context loss, still rendering, Canvas composition, PNG encoding, timeout, File creation, object URL creation and preview decoding.

## Card architecture, data and HEX correction

- [x] Production Three.js still mode + Canvas 2D chrome architecture, approved artwork/typography/composition, 1200 × 1500 4:5 output and complete uncropped instrument are preserved; no second renderer/preloader/dependency.
- [x] Card values come only from the visitor's exact saved completed reading; no re-roll, derived Lucky Number, demo reading, stale preview or cross-visitor carryover.
- [x] Finished image displays no raw HEX anywhere; stored HEX remains internal for swatch, vessel, materials and seasonal matching; colour name is accurate.
- [x] Preview, native share and download reuse the exact same generated PNG bytes; preview is decoded before ready.

## Sharing and error UX

- [x] Native image share is used only when `navigator.canShare({ files: [file] })` returns explicit true and is invoked directly from the button activation.
- [x] Save PNG remains available whenever a valid card exists.
- [x] Unsupported image sharing or capability-check failure shows a clear Save PNG action and a separately labelled Share as text action.
- [x] Image-share failure keeps preview usable and reports actual outcome without clipboard writes or implied image sharing; `AbortError` cancellation keeps preview open without clipboard writes.
- [x] Generation/preview failure shows an actionable error state with specific reason, Retry and distinct Share as text; no automatic text sharing or dialog closing.

## Tests, evidence and boundaries

- [x] Existing desktop, mobile-390 and mobile-412 Playwright coverage is retained; fresh-context Start → reading → Share → decoded preview → Save PNG journeys cover distinct visitors, empty Local Storage, byte-identical preview/download, complete instrument, colour name/swatch and absence of visible HEX.
- [x] Coverage includes >15 s success within window, browser-exercised stage failures (fonts, missing WebGL, artwork assets, context loss, PNG encoding, File creation, preview decoding), native share supported/unsupported/capability-check failure/failure/cancel, explicit text sharing and PNG save, cancel during preparation, duplicate generation and cleanup of WebGL contexts/hosts/listeners/object URLs; real timeout, scene creation, still-frame error cause and stale/superseded results are covered by Vitest unit/component tests, not the browser spec.
- [x] Production-font fit checks for all 30 Sparks, all 48 colour names, percentages, tiers and Lucky Numbers are retained; both Resonance Card specs remain registered in impact map and shard plan.
- [x] Evidence is a small justified production-rendered set under Spec 316; merged Spec 314 artifacts are read-only.
- [x] Audio, sound files/timing, celebration effects, percentage/Lucky Number generation, seasonal selection logic, normal reading experience, dependencies and unrelated features are explicitly excluded.
- [x] Verification names focused/full Vitest, TypeScript, Prettier on changed supported files, production build below 495 MiB, targeted Playwright on production, pre-submit checks, Memory Bank updates and PR workflow.

## Notes

- Physical-device share sheets and hardware GPU timing cannot be exercised in the local headless environment; limitations are recorded with headless software-WebGL measurements.
- Shared text (`buildShareText`) retains its existing payload including HEX; the owner correction applies to the finished image and preview description.
