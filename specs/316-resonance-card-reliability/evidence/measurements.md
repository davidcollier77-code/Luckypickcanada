# Resonance Card reliability — measurements and evidence (Spec 316)

**Date:** 2026-12-18
**Base:** `main` at `37cf775a2bf637e7e2bebdae66c37b475ef3bf3b` (Spec 315, PR #2196)
**Branch:** `freebuff/b9af85bf267ff58cf8277f99`
**Environment:** local headless Chromium (Playwright) with software WebGL (SwiftShader), Node v24.22.1, pnpm 10.30.3; production build served on `127.0.0.1:3000`.

## Confirmed root cause

The 15,000 ms `GENERATION_TIMEOUT_MS` in `app/lib/lucky-meter/share-card.js` expired during software-WebGL scene rendering and PNG encoding, not during clipboard access. A diagnostic run at 4× CPU throttle with SwiftShader measured:

| Stage | Time |
| --- | --- |
| Scene render finished and scene disposed | 12.383 s |
| `canvas.toBlob` started | 12.403 s |
| Existing 15 s timeout fired while `toBlob` was still encoding | ~15.236 s |
| `toBlob` returned | never (generation had already timed out) |

The dialog then showed the generic `We couldn't prepare the card preview.`, the old automatic clipboard/text fallback could not share an image, and the Share button showed `Unavailable`. The clipboard permission prompt seen in the owner recording was incidental; card generation does not use the clipboard.

Baseline production measurements before the fix:

- Unthrottled SwiftShader end-to-end card preparation: **10.3–14.7 s** (scene render 7.5–11.7 s, PNG encode 2.5–2.9 s).
- Standard Chromium flags: about **5.3 s**.
- Fonts and artwork assets: **0.1–0.4 s** with the existing entry preparation/artwork lease.
- Throttling to 4× CPU reliably pushed preparation past 15 s, reproducing the reported loading-then-generic-error state.

## Repaired behaviour

- **Bounded preparation window:** `RESONANCE_CARD_TIMEOUT_MS = 60000` (exported) replaces the 15 s limit. At 15 s the dialog keeps preparing and shows `Still preparing your Resonance Card…` with no percentage. The Cancel action stays available; closing or cancelling aborts generation and cleans up.
- **Typed stage failures with causes:** `ResonanceCardError` now carries stable stage/code metadata and the underlying error/cause. `describeResonanceCardError` maps failures to actionable reasons for environment, fonts, assets, Canvas, WebGL, scene creation, context loss, still render, Canvas composition, PNG encoding, timeout, File creation, preview object URL and preview decoding. Production still-frame renderer exceptions are forwarded through the scene's `onError` callback and kept as the `render-failed` cause. The error state retains `data-error-code`, `data-error-stage` and `data-error-detail`, offers Retry and a separately labelled Share as text, and never starts text sharing or closes automatically.
- **Preview integrity:** the PNG is generated once; the same `File`/bytes feed preview, native sharing and Save PNG. `decodePreviewImage` waits for `Image.decode()` when available (the load event is only a fallback when `decode()` is unavailable), verifies 1200 × 1500 dimensions, and marks the preview ready only after a successful decode. Preview URLs are revoked on close, failure, retry and unmount, and late results are ignored.
- **Capability-based sharing:** native image sharing is offered only when `navigator.share` exists and `navigator.canShare({ files: [file] })` returns explicit `true`, and `navigator.share` is called synchronously from the visitor's button activation. Save PNG is always available for a valid card and is primary when image sharing is unsupported or the capability check throws. Share as text is separate. Image share failures keep the preview usable and report the outcome without clipboard writes or implied image sharing; `AbortError` keeps the preview open without clipboard writes.
- **No visible HEX on the finished image:** the plaque meta line shows only the palette label; the preview alt text omits HEX; the stored HEX still drives the swatch, vessel/scene materials and seasonal palette matching internally. Canvas `fillText` capture in the Playwright journeys confirms no `#rrggbb` string is drawn; shared text (`buildShareText`) is unchanged.
- **Cleanup and duplicate protection:** scene, artwork lease, temporary `[data-resonance-card-host]`, listeners and preview object URLs are released on cancel/timeout/failure/close; repeated Share activation generates once; stale or superseded results cannot appear.

## Local verification (2026-12-18)

| Check | Result |
| --- | --- |
| Focused unit/component suites (`lucky-meter-share-card*`, `lucky-meter-share`, `resonance-card-share-dialog`, scheduler) | 6 files / 167 tests passed |
| Full Vitest | 169 files / 2,179 tests passed (60.65 s) |
| `pnpm exec tsc --noEmit` | passed |
| Prettier check on changed supported JS/JSX/TS/JSON files | passed (`app/globals.css` excluded: committed baseline is not Prettier-clean; only scoped `.resonance-share-error*` rules were added in matching style) |
| Production build `.next` + `public` | 495,658,677 B (472.7 MiB, below 495 MiB) |
| Resonance Card Playwright spec, desktop | 10 passed (6.0 m) |
| Resonance Card Playwright spec, mobile-390 + mobile-412 | 12 passed, 8 skipped (desktop-only cases), 4.4 m |
| Production-font fit audit, desktop/mobile-390/mobile-412 | 3 passed (43.6 s); 30 Sparks, 48 colour names, 96 percentages, 3 tiers, 50 Lucky Numbers, 4 seasons/dates, URL and notice |
| Real visitor desktop journey alone (four fresh contexts) | 1 passed (49.4 s) |
| `SPEC_KIT_BASE_REF=37cf775a2bf637e7e2bebdae66c37b475ef3bf3b ./freebuff-verify.sh --pre-submit` | see final report / recorded below |

Playwright production coverage includes:

- Fresh browser context Start → completed reading → Share → decoded preview → Save PNG for four desktop visitors (Winter 73% High Resonance / Evergreen / 16; Spring 71% High Resonance / Blossom Blush / 45; Summer 15% Low Resonance / Wildflower Gold / 26; Autumn 19% Low Resonance / Maple Red / 12) and one fresh visitor each on mobile-390 (Spring) and mobile-412 (Summer), with empty Local Storage, distinct stored readings, preview blob hash equal to downloaded PNG hash, stored values matching card text/alt, full uncropped instrument and swatch checks.
- Preparation passing 15 s (delayed `toBlob`) and succeeding inside 60 s with the slow status and no percentage; browser-exercised typed failures for fonts, missing WebGL, artwork assets, context loss, PNG encoding (`toBlob` returning null), File creation and preview decoding, with Retry recovery where applicable.
- Native image sharing mocked supported, unsupported, throwing capability check, non-Abort failure and `AbortError` cancellation; explicit Share as text (native and clipboard paths); Save PNG; no clipboard write on image failure/cancel.
- Cancel during preparation, duplicate Share activation, temporary host removal, WebGL context release/loss and preview object URL revocation.
- Existing desktop/mobile-390/mobile-412 coverage, boundary 5%/5 fixture, seasonal fixtures and production-font fit audit retained; Spec 314 artifacts and evidence are untouched.

Unit/component coverage (not real browser) includes:

- The real 60 s generation deadline (custom short timeout guards), scene-creation exceptions and null/unavailable scenes, still-frame failure with the production frame error as cause, every typed stage description, preview decode load/decode ordering, timeout and abort, stale/superseded results while the dialog is open, late results from superseded attempts, and duplicate generation guards.

## PR review fixes and conflict resolution (2026-12-18)

- Merged current `main` (`80858ea50316bf3fb7571c1639f7515346959a6a`) into the PR branch and resolved the single `.specify/feature.json` conflict in favour of Spec 316; the Spec Kit gate resolves the feature from changed artifacts, not this shared pointer.
- Fixed three valid review findings and one nitpick with no card visual or live-meter behavior change: (1) `decodePreviewImage` now waits for `decode()` when available and ignores load events until decoding settles, so a late decode failure cannot be bypassed; (2) production still-mode scene frame errors are forwarded through the new optional `onError` callback in `createLuckyMeterScene` and kept as the `render-failed` cause in `drawProductionStill`; (3) the measurements and task/checklist wording now attributes browser coverage to the Playwright spec and timeout, scene-creation, still-frame-cause and stale/superseded coverage to Vitest; (4) `canShareImageFile` now also requires `navigator.share`, so Share image is not offered when native sharing is missing.
- Re-verified locally after the fixes: focused Vitest 7 files / 218 tests PASS; full Vitest 169 files / 2,186 tests PASS (64.86 s); `pnpm exec tsc --noEmit` PASS; Prettier check PASS on changed supported files; `SPEC_KIT_BASE_REF=80858ea50316bf3fb7571c1639f7515346959a6a ./freebuff-verify.sh --pre-submit` PASS (exit 0; Spec Kit gate and Python checker tests; one pre-existing unrelated `it.only` advisory in `__tests__/hero.test.js`).
- Also re-ran the full Resonance Card Playwright spec locally on the current head after the review fixes: 22 passed, 8 desktop-only skipped, 8.5 m, no retries; the boundary fixture and File/preview decoding failure tests passed (2 passed, 1.5 m). Current-head Visual QA shard 1 timed out twice at 25m0s while shard 2 passed in 18m45s; a 1,500,000 ms card allowance then overloaded shard 2 and both shards cancelled at 25m0s in run 50282080557. `tests/visual/shard-plan.json` uses per-spec durations from the full green CI run 50252240934 (head 78a4e3e), summed across projects, with a 1,600,000 ms scheduling weight for the card spec (1,151,200 ms measured plus an allowance for its long desktop group and mobile tail, not a measured duration). Visual QA run 50291855182 (head 96bfa60) passed shard 2 in 14.9m while the card shard was cancelled at 25m0s with the earlier 1,210,000 ms weight; the new plan keeps recorded-weight estimates balanced at 2,598,900 ms / 2,602,100 ms and per-task simulations at about 18.3 min / 21.9 min.

## Evidence set (production-rendered)

Only three small justified artifacts are kept under `specs/316-resonance-card-reliability/evidence/`. Both cards come from real fresh-context visitor readings (not seeded demo fixtures) and were saved from the dialog's Save PNG action using the exact preview bytes.

| File | Source | Reading | Dimensions | Bytes | SHA-256 |
| --- | --- | --- | --- | --- | --- |
| `card-real-spring.png` | Real visitor, Start → Share → Save PNG, 2027-04-15 (No. 105) | 71% High Resonance, Blossom Blush (internal `#D4809A` not displayed), Lucky Number 45, Spark `spark-23` | 1200 × 1500 | 2,164,686 | `5ce02d6643e6c6d3d5f294d39c5197d289278d20f400d26fefa1ebbb5bf390b3` |
| `card-real-autumn.png` | Real visitor, Start → Share → Save PNG, 2027-10-15 | 19% Low Resonance, Maple Red (internal `#A83232` not displayed), Lucky Number 12, Spark `spark-24` | 1200 × 1500 | 2,145,662 | `0094e77faa54312a1b1431bb6bf5960c8f700723bbb4326125d9782a77c8c883` |
| `preview-phone-390.png` | Real Spring visitor on 390 × 844 mobile viewport | Dialog preview with Save PNG primary and Share as text (headless Chromium reports file sharing unsupported) | 390 × 844 | 231,214 | `04b443138174591c6a4d4c7127b77e5b9e37849cf02e008854bb95e3d2e713cd` |

Card assertions verified in production Playwright for every real visitor card: valid PNG signature, 1200 × 1500 IHDR, banner top 145–170 px, wheel lip diameter 405–435 px, vessel foot base 755–795 px, wheel saturation ratio > 0.35, medallion/vessel/plaque/footer/pointer detail thresholds, palette strip RGB distance < 40 for each strip and swatch-to-stored-colour distance < 60 RGB. Metadata hashes are deterministic for the same fixed-date visitor reading on this renderer.

## Limitations

- All rendering and browser checks ran in local headless Chromium with software WebGL (SwiftShader). No physical phone, hardware GPU, real OS share sheet, or thermal/battery measurement was available; a real device may differ in timing and available share targets.
- Native file share support, capability-check failure and share success/cancel paths are exercised with Playwright browser-context mocks; the local headless browser itself does not support `navigator.canShare({ files })`, so its real unsupported path shows Save PNG and Share as text.
- Preview byte verification reads the exact `Blob` passed to `URL.createObjectURL` through a test init wrapper because the production CSP's `connect-src` excludes `blob:`; the test still compares its SHA-256 and byte length with the saved PNG download.
- Local Node is v24.22.1 while `package.json` asks for Node 26.x; CI remains authoritative for the full Visual QA shard run and deployment environment.
