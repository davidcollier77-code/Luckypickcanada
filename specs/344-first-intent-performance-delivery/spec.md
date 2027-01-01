# Feature Specification: First-intent performance delivery without fidelity loss

**Feature Branch**: chatgpt/344-first-intent-performance-delivery

**Created**: 2027-01-01

**Status**: Draft

**Input**: Implement the highest-impact low-risk performance fixes identified in the live audit without changing visuals, animation, audio recordings, or rendering settings: defer Lucky Meter opening audio and Lucky Card Reveal long-tail audio until first intent, reserve the Reveal card layout, and render a useful Community Map shell while dynamic data is pending and defer its share-dialog sky image until that dialog is opened.

## User Scenarios & Testing

### User Story 1 - Prepare experience audio only on intent (Priority: P1)

A visitor arriving directly at Lucky Meter or Lucky Card Reveal should not download the complete experience-specific audio sets before expressing intent to use the experience. Approaching or focusing the primary Start/Reveal control, pressing it, or using the existing committed homepage entry path should begin preparation through the existing Resource-Readiness Hub. The exact existing audio files, cues, mix, volumes, decoding path, and playback ownership remain unchanged.

**Why this priority**: The audit measured approximately 2.4 MB of Lucky Meter opening audio and approximately 2.3 MB of Reveal audio in initial route delivery. Moving those transfers behind clear user intent is the largest low-risk reduction in initial route payload without removing media.

**Independent Test**: Load each route without interaction and observe that its experience-specific sound resources are not fetched. Trigger pointer or keyboard intent on its primary control, then verify the same sound resources become prepared and the normal experience can use them.

**Acceptance Scenarios**:

1. **Given** a direct /lucky-meter visit with no interaction, **When** route and visual readiness preparation settles, **Then** the lucky-meter-audio resource remains skipped and no entry cue set is fetched.
2. **Given** the Lucky Meter Start control is visible, **When** the pointer approaches it or keyboard focus reaches it, **Then** the existing hub prepares the same device-scoped cue set and the existing audio-ready state still gates playback.
3. **Given** a direct /reveal visit with no interaction, **When** the page becomes ready, **Then** standard and legacy reveal cue downloads have not started.
4. **Given** the Reveal CTA receives pointer or keyboard intent, **When** the visitor clicks it before downloads complete, **Then** the existing reveal path waits for that same preparation before it uses the cues; the original cue URLs, recording files, Howler settings, volumes, and Web Audio decode/scheduling remain unchanged.
5. **Given** a visitor enters Lucky Meter from the homepage through its existing committed entry transition, **When** the existing entry: trigger runs, **Then** audio preparation continues to begin as part of that committed intent.

### User Story 2 - Reserve Lucky Card Reveal geometry before mount (Priority: P1)

A visitor loading Lucky Card Reveal should see the same card at the same size and position, but the layout should reserve the card's existing wrapper height before the card artwork mounts.

**Why this priority**: The mobile audit repeatedly measured CLS approximately 0.0999 due to the card container growing after mount. Reserving the existing footprint is a narrow layout correction that does not resize the card or change its animation.

**Independent Test**: Inspect the initial card wrapper at base and medium breakpoints and verify the minimum height matches the existing card plus its current vertical padding.

**Acceptance Scenarios**:

1. **Given** a Reveal page before the card face mounts, **When** the initial layout is painted, **Then** the wrapper already reserves 437 px at the base breakpoint and 485 px at the medium breakpoint.
2. **Given** the card face, lighting, particles, and flip sequence mount, **When** the experience runs, **Then** the card dimensions, artwork, animation, lighting, and timing are unchanged.

### User Story 3 - Render a useful Community Map shell before data resolves (Priority: P1)

A visitor opening /map should immediately receive the existing Community Stories navigation, heading, and introductory copy while the dynamic story data request is pending. The existing 453 KB Lucky Map sky is used only as the share-story dialog background; it should not be prepared with the whole map route and should load when the below-page dialog is opened.

**Why this priority**: The audit identified map intro text as the LCP element, but it was hidden behind the dynamic map data fetch and hydration. The route was also downloading a large dialog-only background well before that dialog was used.

**Independent Test**: Hold the map data promise pending and verify the server-rendered shell contains the heading and intro. Verify the map experience resource list does not include the share-dialog sky, while the existing dialog styling still references the same AVIF/WebP files.

**Acceptance Scenarios**:

1. **Given** getLuckyStoryMap() has not resolved, **When** the map route is first rendered, **Then** the same Community Stories heading and intro copy are already present in the Suspense fallback.
2. **Given** the visitor has not opened the share-story dialog, **When** map route resources prepare, **Then** /assets/lucky-map-sky.avif is not requested as a route resource.
3. **Given** the visitor opens the share-story dialog, **When** its existing background style mounts, **Then** the unchanged AVIF-first/WebP-fallback sky is available through the original URL and CSS.
4. **Given** map story data resolves, **When** the interactive map replaces the static shell, **Then** existing map data, artwork, navigation, controls, and story interactions remain available.

## Edge Cases

- A visitor may click Start or Reveal immediately after the control first appears. The click path must use the same shared preparation promise and existing ready/decode gate; it must not play a cue early or start a second fetch set.
- Pointer and keyboard intent may fire in quick succession. The existing hub deduplicates shared resources, and Reveal caches its in-flight preparation promise.
- A sound request may fail. Existing fallback files and playback behavior remain available; audio failure must not hold the initial visual shell or create a broken reveal state.
- A visitor may navigate away while Reveal audio downloads are pending. Object URLs and Howler instances must be cleaned up, and stale/unmounted work must not continue into playback.
- A direct Lucky Meter route and the existing homepage committed-entry path have different triggers; both must continue to prepare the same registered audio resource on actual intent.
- Map story data may resolve immediately or slowly. Both states must retain the same page title, navigation, intro wording, and eventual interactive map.

## Requirements

### Functional Requirements

- **FR-001**: The shared Resource-Readiness Hub MUST support an explicit prepareOnIntent audio resource flag that skips non-committed route/background preparation and allows the existing committed entry: trigger to prepare the resource.
- **FR-002**: The Lucky Meter sound descriptor MUST be intent-only while all existing route visual, renderer, artwork, and code-chunk resources remain on their current preparation path.
- **FR-003**: Lucky Meter MUST trigger the existing hub's critical preparation on pointer approach, pointer down, or keyboard focus of the Start control. The existing homepage committed-entry preparation MUST remain functional.
- **FR-004**: Lucky Card Reveal MUST defer standard and legacy audio initialization/fetching until pointer approach, pointer down, keyboard focus, or click intent on its existing primary CTA.
- **FR-005**: Reveal MUST share one in-flight intent preparation promise between the primary CTA intent events and the click path, retain its current fetch/Blob/Howler/Web Audio fallback contract, and wait for audio readiness before using the cues.
- **FR-006**: The implementation MUST preserve every original audio file, URL, cue identity, Howler preload option, volume, decode path, and playback/timeline owner. No recording may be removed, replaced, transcoded, or mixed differently.
- **FR-007**: The Reveal card wrapper MUST reserve the existing footprint (437 px base and 485 px at the medium breakpoint) without changing the card's own width, height, artwork, lighting, or animation.
- **FR-008**: The /map Suspense fallback MUST contain the current Community Stories navigation, title, and exact introductory paragraphs, styled with the existing theme and backdrop.
- **FR-009**: The map share-dialog sky MUST be removed from route-level resource preparation while its existing AVIF/WebP background URLs and dialog-only styling remain unchanged.
- **FR-010**: The implementation MUST add regression coverage for each intent boundary, the Reveal reserved geometry, the map initial shell, and the map sky route-resource exclusion.
- **FR-011**: No new dependencies, renderers, preloaders, animation clocks, audio systems, image assets, or visual baselines may be introduced or changed.

## Key Entities

- **Experience resource**: An existing resource registered with the shared readiness hub, identified by experience ID/version, resource kind, and resource identity; audio may be marked intent-only.
- **Committed entry trigger**: The existing entry: trigger prefix that represents the visitor's deliberate activation of an experience.
- **Static map shell**: The existing map navigation and title/intro content rendered while asynchronous story data is pending.
- **Share-dialog sky**: The existing Lucky Map AVIF/WebP image background used only by the share-story dialog.

## Success Criteria

### Measurable Outcomes

- **SC-001**: The Lucky Meter experience audio resource and all Reveal route audio resources remain unfetched on direct initial route load before pointer/keyboard intent.
- **SC-002**: Pointer/focus/click intent prepares the same existing audio resources, and the existing playback readiness/decode gates still complete before cue use.
- **SC-003**: The Reveal wrapper's initial reserved height matches 437 px base and 485 px medium, with no post-mount container growth.
- **SC-004**: The map Suspense fallback contains the title and both existing intro paragraphs before map data resolves.
- **SC-005**: The map route resource manifest no longer registers or requests the 453 KB share-dialog sky; the dialog still references the original AVIF and WebP assets.
- **SC-006**: The relevant regression tests, Node 26 TypeScript check, production build-size check (strictly below 495 MiB), and applicable Playwright visual/browser checks pass in the governed CI environment.

## Assumptions

- The homepage's existing committed Lucky Meter entry trigger is a valid first intent and should continue preparing the cue set before the route transition completes.
- Pointer approach, pointer down, keyboard focus, and the actual Reveal CTA click are the intended user-intent signals; no new background timer or idle audio preloader is required.
- The share-story dialog is the only use of /assets/lucky-map-sky.avif on the map route; the existing conditional dialog markup owns the image.
- Existing AVIF/WebP artwork, global background artwork, story map layout, animation, and audio playback implementation are authoritative and are not to be redesigned.
- Dynamic map data fetching and the existing Cloudflare Workers/OpenNext deployment remain unchanged.
