# Implementation Plan: Permanent Winter Palette and Liquid Hue Fidelity

**Branch**: `freebuff/279-winter-palette-liquid-hue` | **Date**: 2026-12-07 | **Spec**: `specs/279-winter-palette-liquid-hue/spec.md`

**Input**: Feature specification from `specs/279-winter-palette-liquid-hue/spec.md`

## Summary

Replace the twelve winter colours with the owner's permanent palette while keeping historical winter IDs readable, and make the selected Lucky Colour the visible hue throughout the receiving vessel: inner liquid, surface, meniscus, sheen, stream, spout channel, crystal tints and liquid light. Keep the separate A17 performance workstream at an evidence gate: review the approved measurement plan and report the physical-device blocker without adding a governor or MSAA change.

## Technical Context

**Language/Version**: JavaScript (Next.js 16.4.6 App Router, React 19.3.1, TypeScript 7.0.2).

**Primary Dependencies**: Three.js 0.187 (already installed), the existing seasonal palette module, the existing scene material/shader system, Vitest 5, Playwright 1.65.

**Storage**: Existing local-storage reading payload only. No schema, key, cookie, database or migration change.

**Testing**: Vitest unit/component tests and the existing Playwright visual suite.

**Target Platform**: Browsers with WebGL through the existing Three.js path; the CSS fallback is unchanged. Cloudflare Workers deployment is unchanged.

**Performance Goals**: No new per-frame allocation, material, light, render target or draw pass. The liquid update writes existing uniforms/colours only. The performance workstream adds no runtime code.

**Constraints**: No new renderer, dependency, palette registry or seasonal-date logic. No governor or MSAA change without physical SM-A176W evidence. Production build strictly below 495 MiB.

**Scale/Scope**: One seasonal data module, one storage normaliser, one production scene module and its tests, one browser spec, historical Spec Kit annotations and Memory Bank.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Single Source of Truth**: `AGENTS.md` and `PR_SUBMISSION.md` are read and followed. The existing seasonal module remains the only palette source.
- **Verify Before Acting**: The current winter array, stored-result normaliser, wheel mapping, liquid shader and runtime updates were inspected before planning.
- **Implementation Sequence**: INSPECT → IDENTIFY → UNDERSTAND → PLAN → IMPLEMENT → TEST → DOUBLE-CHECK → REPORT → PR.
- **Protect Core Systems**: No payment, authentication, database, deployment, secret or governance file is touched.
- **Resource Conservation**: No dependency, service, paid usage or `.docs/` change.
- **Spec Kit**: specify → plan → tasks → implement, with `spec.md`, `plan.md` and `tasks.md` under one feature directory.

Post-design re-check: the change is confined to the seasonal module, stored-colour normalisation, the meter scene's material updates, tests and records. No gate violation.

## Phase 0: Research

The liquid investigation found three contributing layers:

1. **Fixed crystal tint.** `RECEPTACLE_FINISHES.glass` and `.rim` supply `uTint: #DFFCFF` and `uTintDeep: #9FC6FF`. The production scene never updates those uniforms from `state.colour`, so a pale-cyan transparent shell sits in front of the coloured liquid at every fill level.
2. **Fixed pale-blue rim light.** `bowlRimLight` is created once as `0xBFE8FF` and never follows the reading. It adds a cool cast over the bowl and liquid.
3. **Large lightness offsets.** The surface disc, meniscus and sheen add `+0.24`, `+0.24` and `+0.30` HSL lightness and use additive blending. On a bright crystal bowl this lifts a dark green or red toward a desaturated, pale wash even when the hue itself is correct.

The initial liquid/splash materials also use copper defaults (`#A65E3B`, `#C07048`, `#FFC08A`, etc.), but they are replaced before the first visible pour. Changing only those defaults would not fix the runtime, which is why the update path and the crystal shell are part of this plan.

The historical storage contract stores `{ id, name, hex, light, texture }`. `normalizeStoredColour` preserves stored name and HEX but rejects an ID it no longer knows. Removing the old winter IDs without a retired map would invalidate saved results. The new palette reuses `winter-evergreen` and `winter-cranberry`; the other ten old IDs need a retired record.

No A17 physical measurements are available. The approved measurement plan (revision 6) remains unchanged and is not replaced by this plan.

## Phase 1: Design

### Seasonal palette

`app/lib/lucky-meter/sparks-and-seasonal-colours.js`:

- Replace `WINTER_COLOURS` with the twelve owner values in order.
- Keep the winter date record and `withinRange` logic byte-for-byte.
- Retain `winter-evergreen` and `winter-cranberry`.
- Add `winter-ruby-red`, `winter-sapphire`, `winter-amethyst`, `winter-champagne-gold`, `winter-pine-green`, `winter-burgundy`, `winter-midnight-blue`, `winter-teal`, `winter-copper`, `winter-silver-frost`.
- Add `RETIRED_WINTER_COLOURS` with the old twelve records and `RETIRED_COLOURS_BY_ID` for recognition. These are not added to `ALL_COLOURS`, `SEASONS` or the picker.
- Export the retired records so storage tests can prove historical values survive.
- Change the unused winter `accent` metadata to a new palette value so no old pale winter value remains in the seasonal record.
- Update the file header to state that the winter values were replaced by owner authorization while the other three palettes remain exact.

### Stored results

`app/lib/lucky-meter/selection.js`:

- `normalizeStoredColour` looks up a current record, then a retired winter record, when a stored name or HEX is missing.
- Stored name and HEX remain authoritative and are never rewritten.
- `isKnownColourId` recognises current and retired winter IDs, so an old reading remains valid.
- `pickColour` still uses only the current active palette, so retired IDs are never selected for new results.
- `getPaletteForStoredColour` resolves the display palette for a stored colour. A new reading uses the
  active season's palette. An exact `id` + `HEX` match with a retired winter record returns
  `RETIRED_WINTER_COLOURS` read-only for that reading, so an old `winter-aurora-green` stays in its
  original chamber and an old `winter-evergreen` is not confused with the new one. This is a display
  selection, not a second active registry.
- `DailyResonance.tsx` uses that resolver for the rendered palette, the wheel spin, the resumed angle
  and the reduced-motion completion. Retired colours never enter `ALL_COLOURS` or a new draw.
- No new storage version, migration or rewrite is introduced.

### Liquid hue path

`app/lib/lucky-meter/meter-scene.js`:

- Add one small helper that copies `state.colour` into a target `THREE.Color` with bounded saturation/lightness adjustments, never a hue shift.
- In `update`, after the existing body/surface/meniscus/sheen writes:
  - body: selected hue, modest saturation lift and a small lightness lift;
  - surface disc: selected hue with a small lift, lower additive contribution;
  - meniscus: selected hue with a small lift;
  - sheen: selected hue with a small lift and lower opacity;
  - stream, stream glow, droplet, splash and spout channel: selected hue with reduced white-ward lightness;
  - `bowlGlassMaterial.uniforms.uTint` and `uTintDeep`: selected hue and a deeper selected variant;
  - `bowlRimMaterial.uniforms.uTint` and `uTintDeep`: the same family for the polished rim;
  - `bowlRimLight.color`: selected hue with a restrained highlight lift;
  - `vesselEdge.color`: selected hue at a highlight lift;
  - `liquidLight.color`: exact selected colour.
- Keep the existing specular white/gold terms in the shaders; they are highlights, not the body colour.
- Keep all material instances, geometry, render order, lights and draw counts unchanged.
- Export one frozen `VESSEL_COLOUR_TUNING` table from the production scene and use it for every
  selected-hue vessel offset and the surface/meniscus/sheen opacity and liquid-light intensity.
  `instrument-prototype.js` imports the same table for its liquid, surface, meniscus, crystal, edge
  and rim-light preview instead of keeping stale literals.
- Capture the authored crystal/rim/edge/rim-light/liquid-light values after scene construction. An
  explicit `colour: null` clears `hasSelectedHue` and restores those values, so the midnight reset
  does not leave yesterday's hue on the empty READY vessel.
- Set a snap flag on that clear. The next selection seeds `state.colour` at the new target, so the
  first ordinary-motion frame cannot blend the restored crystal back toward yesterday's hue.

### Tests

- `__tests__/lucky-meter-seasonal-colours.test.js`: exact winter values, exact other-season values, repeated winter returns, date and leap-year cases, retired-ID recognition.
- `__tests__/lucky-meter-wheel-materials.test.js`: update the pinned winter HEX list, preserve 48 total, assert all twelve reach fill and glass at both tiers.
- `__tests__/lucky-meter-selection.test.js`: update winter IDs in selection cases; add retired-result preservation, retained-ID old-HEX preservation and the missing-HEX historical fallback for reused IDs.
- `__tests__/lucky-meter-reveal.test.js`: assert an exact retired winter reading resolves its retired palette and original chamber, while the new Evergreen uses the active palette and chamber 0.
- `tests/visual/lucky-meter-daily-resonance-resume.spec.ts`: assert a seeded retired winter reading renders its retired wheel IDs, original angle and stored chip.
- `__tests__/lucky-meter-dimensional-renderers.test.js`: add a scene-level hue contract for body, surface, meniscus, sheen, stream, glow, droplet, splash, spout channel, crystal tints, rim light and liquid light at high and constrained tiers; assert HSL hue is preserved, the fixed cyan values are gone, an explicit cleared colour restores the authored empty-vessel finish including the liquid light, and the first ordinary-motion selection after a clear starts at its own hue.
- `tests/visual/lucky-meter-daily-resonance.spec.ts`: add a winter-palette reading that asserts the panel chip colour, names and chamber IDs, and preserves the existing storyboard and fallback coverage.

### Historical records

- Record the winter-only supersession in this feature's `spec.md`, naming Spec 265 FR-005 and Spec
  277 FR-012 exactly. State that the owner authorized replacing winter only and that spring, summer
  and autumn remain exact.
- A reused id with no stored HEX is necessarily a historical payload; fall back to its retired
  record so its old chamber and palette survive. New readings always store their canonical HEX.
- Leave the historical Spec 265 and Spec 277 files unchanged. This preserves their original decision
  text and respects the repository's one-feature-directory-per-task Spec Kit gate.

### Documentation and Memory Bank

- Update `docs/graphics-rendering-architecture.md` with the selected-hue liquid contract and the evidence-gated performance status.
- Update `memory-bank/activeContext.md`, `progress.md` and `techContext.md` with the verified Phase 2 result and blocker.

### Performance workstream

- Read the approved plan revision 6 (already supplied and unchanged).
- Record what is observable from the phone without ADB: renderer/palette/attributes and still screenshots.
- Record what is not observable: frame time, p95, long-frame ratio, thermal state, first composite and Samsung Internet GPU internals.
- Add no governor, no MSAA toggle, no measurement surface and no speculative quality reduction.

## Project Structure

### Documentation (this feature)

```text
specs/279-winter-palette-liquid-hue/
├── spec.md
├── plan.md
├── tasks.md
├── checklists/requirements.md
└── evidence.md
```

### Source code

```text
app/lib/lucky-meter/sparks-and-seasonal-colours.js  # winter replacement + retired records
app/lib/lucky-meter/selection.js                    # historical-id compatibility
app/lib/lucky-meter/meter-scene.js                  # selected-hue liquid/crystal path, shared tuning, reset
app/lib/lucky-meter/instrument-prototype.js         # Workbench replica consumes production vessel tuning
components/DailyResonance.tsx                       # retired display palette for historical readings
__tests__/lucky-meter-seasonal-colours.test.js
__tests__/lucky-meter-reveal.test.js
__tests__/lucky-meter-wheel-materials.test.js
__tests__/lucky-meter-selection.test.js
__tests__/lucky-meter-dimensional-renderers.test.js
tests/visual/lucky-meter-daily-resonance.spec.ts
tests/visual/lucky-meter-daily-resonance-resume.spec.ts
docs/graphics-rendering-architecture.md
specs/279-winter-palette-liquid-hue/spec.md         # names the superseded 265/277 requirements
memory-bank/activeContext.md
memory-bank/progress.md
memory-bank/techContext.md
```

## Risks

| Risk | Mitigation |
| --- | --- |
| A historical saved result becomes invalid | Retired winter records keep every old ID recognised; stored name/HEX remain authoritative. |
| Reusing Evergreen/Cranberry IDs rewrites an old HEX | Stored HEX wins over the current record; an explicit test pins the old `#2C4A3B` value. |
| Crystal tint hides the liquid hue | `uTint`, `uTintDeep`, rim tints and rim light all follow the selected hue. |
| Brightness offsets wash out dark colours | Surface/meniscus/sheen lightness offsets are reduced and additive opacity is lowered. |
| The liquid change alters the number choreography | The number path, chamber selection and beam are untouched; existing tests remain. |
| A17 quality is lowered speculatively | No governor/MSAA code; the plan's evidence gate is reported as blocked. |
| Playwright visual flakiness | Reuse the existing deterministic seeded reading and palette assertions; no new screenshots are committed. |

## Deferred by owner instruction

- Runtime resolution governor.
- MSAA change.
- Physical A17 frame-time, thermal and first-composite evidence.
