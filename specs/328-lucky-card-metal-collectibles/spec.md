# Feature Specification: Lucky Pick Canada engraved metal collectible card family

**Feature Branch**: `freebuff/447f5646dbe1c87c915d7544`

**Created**: 2026-12-21

**Status**: Complete — see `evidence/measurements.md` and the PR handoff

**Input**: Owner creative direction (2026-12-21): turn all 11 Lucky Pick Canada card fronts into one cohesive family of premium manufactured metal collectibles, rebuild the physical reveal in `app/lucky-card-reveal.js`, remove the oversized cream/yellow backing, give Lucky Golden Pick an engraved/enamel gold-metal identity matching Golden Maple Clover, and complete regression, production browser QA and the regular PR handoff.

## Context and audit findings

- The authoritative mapping in `app/lucky-card-content.js` points at 11 front assets with mixed dimensions and transparent margins: most standard cards, Northern Lights and Golden Maple Clover are `384x688` with a visible `331x471` card, Coast-to-Coast Tale is `520x756` with a `485x717` visible card, Cosmic Flow and Lucky Golden Pick are `704x384` landscape canvases with small visible portrait cards, and Lucky Canadian Moose is an opaque `1024x1536` poster. `object-fit: cover` plus the full-size body and face stack exposes the edge material behind the transparent margins as an oversized yellow/cream slab.
- The card-back asset `IMG_20260728_220305_112042.*` is `512x512` with a `309x422` visible card. It must stay untouched. Presentation must fit that visible card inside the shared metal chassis without cropping the card-back artwork.
- A stored same-day reveal mounts directly into the revealed state without running the flip timeline. The flip wrapper stays at its initial `rotateY(0deg)`, so the back face showed on a stored reload. Front-face presentation must be correct on stored reload, replay, reduced motion and image fallback.
- Lucky Golden Pick is a parchment/tarot illustration on cream paper. The other 10 fronts are already dark engraved-metal designs. The owner authorizes changing all 11 front artworks and supersedes the Spec 327 restriction against front-art changes. Card backs must not change.
- `app/lucky-card-reveal.js` has an 8 px body, 7 full-size edge slices, `preserve-3d` flip faces, five lighting overlays `back-plasma`, `back-shade`, `front-plasma`, `front-molten`, `front-shade`, two Canvas 2D passes and Motion timelines. Coast-to-Coast Tale currently has a special polish bypass (`preserveCoastToCoastPolish`) that must be removed so every card receives the same construction.
- `tests/visual/impact-map.json` has no rule matching front-card assets in `public/`, so asset-only changes do not select the reveal visual suite. A narrowly scoped asset rule is required.

## User Scenarios & Testing

### User Story 1 — One manufactured collection (P1)

Every one of the 11 front cards renders with the same portrait silhouette, proportions, corner geometry, machined outer rim, inner bevel, recessed art aperture, physical thickness and hallmark placement. Standard cards keep bronze/copper/dark-metal bodies, Premium cards keep cooler silver/pewter bodies, and Flagship cards keep rich gold bodies; each illustration keeps its title, wording, symbols, colours and tier identity.

**Acceptance scenarios**

1. Every PNG, WebP and AVIF front asset has the same `560x810` canvas and transparent rounded-card silhouette with no stray pixels outside the silhouette and no transparent margin inside it.
2. All 11 visible front artworks fill the inner aperture without clipping titles, quotes, tier labels or central motifs.
3. Golden Maple Clover and Lucky Golden Pick side by side read as two designs from the same luxury metal-card maker; Lucky Golden Pick shows the moonlit mining scene, pickaxe, rocks and gold in engraved gold metal and enamel, not parchment.
4. Each asset keeps its existing path in `app/lucky-card-content.js`; no card ID, title, description, quote, tier, weight or probability changes.

### User Story 2 — Physical metal card construction without a backing slab (P1)

The reveal card is a single physical metal object: a visible metallic perimeter, narrow machined rims, dark metallic side material and real thickness. The body never shows beyond the card silhouette and never appears as a cream/yellow slab.

**Acceptance scenarios**

1. The card container is `280x405` with a rounded silhouette and a `preserve-3d` body whose back face sits at `translateZ(+4px)` and front face at `rotateY(180deg) translateZ(+4px)`.
2. The edge stack uses dark tier-metal side slices with narrow bright rim highlights and no paper/cream core.
3. Front assets use the shared full-bleed silhouette; the untouched card back is fitted by presentation so its visible bounds sit inside the same body with no cropped card-back artwork.
4. Stored same-day reveal, replay and reduced-motion paths show the front face, not the back face.

### User Story 3 — Choreographed physical reveal (P1)

The reveal has deliberate hierarchy: anticipation, lift and 3D flip, artwork arrival with an orientation-reactive light sweep, machined rim and engraving highlights, grounded contact shadow and reflection, plasma/molten interaction and a settling finish. Existing timings, audio, two-canvas architecture and tier escalation are preserved; no new renderer, clock, preloader, registry or dependency is added.

**Acceptance scenarios**

1. Before the flip the card compresses/tilts in anticipation, then lifts with weighted easing and rotates through a substantial 3D arc with perspective and face shading.
2. A directional metallic sheen travels across the face and catches the perimeter/engraved layers during and after rotation, driven by the existing Motion timeline and Canvas frame loop.
3. Contact shadow and floor reflection respond to card height and scale, then settle; plasma and molten layers remain bounded, tier-coloured and behind/around the card without obscuring the artwork.
4. All 11 cards, including Lucky Golden Pick and Coast-to-Coast Tale, receive the same layers and choreography with tier-specific finish intensity only.
5. Reduced motion completes with static grounded shadow/reflection and no looping sweep or lighting overlay.
6. Image failure, replay, single daily storage/completion, collection update, sharing, navigation, controls, audio scheduling and cleanup continue to work.

### User Story 4 — Asset-aware QA and production verification (P1)

Repository tests and production `/reveal` browser QA cover all 11 actual assets, geometry, materials, lighting layers, no-backing check, stored front face, error fallback, reduced motion, replay and desktop/mobile/360 px layouts. Production build stays strictly below 495 MiB.

## Functional Requirements

- **FR-001**: Update all 11 front assets in place as PNG, WebP and AVIF with one `560x810` transparent rounded silhouette and consistent machined chassis/hallmark.
- **FR-002**: Preserve all 11 card identities, text, descriptions, quotes, tiers, selection weights, card back files and storage keys.
- **FR-003**: Rebuild Lucky Golden Pick as engraved/enamel gold metal with exact composited title, brand, quote and edition typography; keep the moonlit mining scene, pickaxe, rocks and gold.
- **FR-004**: Remove the transparent-margin backing cause in the reveal; no oversized cream/yellow backing and no masking with a larger container.
- **FR-005**: Keep physical thickness and rebuild edge slices as dark metallic side material with tier-matched rim highlights.
- **FR-006**: Add shared metal finish layers (brushed sheen, engraved edge highlights, machined rim light, orientation-reactive sweep) inside the existing CardFinish/timeline/Canvas architecture.
- **FR-007**: Improve anticipation, lift, perspective rotation, directional light, traveling reflections, contact shadow/reflection, settling and final artwork hierarchy while keeping audio, timings and reduced-motion/fallback behaviour.
- **FR-008**: Remove the Coast-to-Coast Tale styling exception; all 11 cards share construction, with tier-only escalation.
- **FR-009**: Add a narrowly scoped visual-QA impact-map rule for front-card assets without weakening selection.
- **FR-010**: Extend regression tests and production Playwright verification; keep production build size below 495 MiB.

## Key Entities

- **Front asset**: one of 11 local card fronts delivered as `.png`, `.webp`, `.avif`.
- **Metal chassis**: shared card body geometry, tier material palette, machined rim/bevel, recessed art aperture and bottom hallmark.
- **Reveal card**: `.card-container`, `cardFlipRef`, front/back faces, edge stack, `CardFinish`, five lighting overlays, shadow and reflection layers.
- **Tier material**: Standard bronze/copper, Premium silver/pewter, Flagship rich gold.

## Success Criteria

- SC-001: 11 of 11 fronts share dimensions, silhouette, chassis geometry and complete visible bounds; 0 altered card backs.
- SC-002: Side-by-side Golden Maple Clover / Lucky Golden Pick inspection passes the same-manufacturer test.
- SC-003: Production `/reveal` checks pass on desktop, 390/412 px mobile and 360 px narrow layouts with no horizontal overflow, clipping, layer leak or backing slab.
- SC-004: Focused unit tests, reveal VFX/selection tests, TypeScript and Prettier pass; production build size is below 495 MiB.

## Assumptions

- Sharp is already a dev dependency and can build the image derivatives offline; no runtime dependency is added.
- Existing card timing constants, audio assets and five `[data-card-lighting]` names/order stay valid.
- Browser QA runs against a clean production build; visual evidence is recorded in `specs/328-lucky-card-metal-collectibles/evidence/`.
