# Plan — Spec 291

## Approach

1. Measure the only content image on `/lucky-meter`: 1400 × 2559 portrait, displayed with
   `object-fit: cover` in a 1350 × 940 desktop viewport.
2. Compute the visible band from the authored `object-position: center 40%` anchor: full width,
   975 px tall, from y = 634. Crop exactly that band so the desktop view is unchanged.
3. Encode the crop with the repository's image tooling (`sharp` in a throwaway `/tmp` install, not
   a project dependency): AVIF quality 70 and WebP quality 82, at 1400 w and 1024 w. Measure the
   files and their PSNR against the decoded crop.
4. Add the two `<source media="(min-width: 1024px) and (min-aspect-ratio: 1400/975)">` entries
   before the portrait sources. The threshold is the crop's own aspect ratio, so the crop is used
   only where `cover` fills the box without clipping the sides; 4:3 tablets and tall windows keep
   the portrait set, and the 1350 × 940 PageSpeed viewport stays just above it. The `<img>` fallback
   and every portrait derivative stay.
5. Follow the prepared-resource path: the Resource-Readiness Hub registers the same sky with the
   portrait candidate set, so on desktop it would prepare the portrait file the page no longer
   displays. Add an optional `artDirection` to the resource that follows the same media query, and
   let the hub prepare that candidate set. The hub's `document.images` scan then reuses the image
   the page already painted instead of requesting a second one. A ready record also has to match
   the selected crop's `imageIdentity`, so a rotation between portrait and wide re-prepares the
   newly selected file instead of accepting the old crop at the same width.
6. Guard the source order, media condition, portrait fallback, attributes, asset sizes and the
   manifest's art direction with one focused Vitest file.
7. Rebuild and verify the selected `currentSrc`, the network requests and the composition in
   Chromium at desktop, tablet-landscape, tablet-portrait and mobile sizes.

## Why the hub change is required

The first build showed the landscape file loading at 32 ms and the portrait 1400 w file at
1,166 ms — the hub's preparation, initiated by `new Image()` with the manifest's portrait
candidates. Without the change, the desktop page would ship 390 KB of unused portrait artwork plus
the 91 KB crop.

## Preservation

- Same artwork, same band, same anchor, same overlay and same layout. No change to the renderer,
  audio, timing, seasonal palettes, headers, CSP, Turnstile or third-party scripts.
- Portrait phones and tablets keep the exact derivative set and behaviour they have today.

## Verification

- Focused Vitest (`lucky-meter-night-sky-delivery`, `resource-readiness-manifest`,
  `resource-readiness-image-identity`), TypeScript, production build and build-size measurement.
- Chromium: selected `currentSrc`, `PerformanceResourceTiming` for `night-sky`, the rendered sky
  box's aspect ratio, console errors and a screenshot at six viewports, plus a rotation.
- CI owns the full suite, Application Verification and the visual shards.
