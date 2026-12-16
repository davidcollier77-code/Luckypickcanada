/**
 * Experience resource registrations for the site-wide readiness hub.
 *
 * Each entry declares only what an experience needs *prepared*. It does not
 * declare how the experience plays audio, animates, renders or runs its
 * business logic, and the hub never calls any of that.
 *
 * Versioning: `version` participates in the hub's resource identity. Bump it
 * when a registered asset or route bundle changes so stale prepared state is
 * dropped. URLs deliberately stay byte-identical to the ones used in markup so
 * the browser's existing HTTP cache entry is the one the hub warms; adding a
 * query string here would create a second cache entry that the page never uses.
 *
 * The paid personal Reveal and the paid Gift Reveal share the same route bundle
 * and the same reveal animation assets, so they register once as `reveal`
 * (`/reveal` also covers `/reveal/[revealId]`). Gift delivery and sharing are a
 * separate email/share path with no animation resource set, so they are not
 * registered here as another reveal.
 *
 * Graphics and audio resources are not listed by hand. Each experience declares
 * its render technology, engine chunks and sound cues once in
 * `app/lib/graphics/experiences.js`; `creativeResourcesFor` derives the hub
 * resources from that descriptor, and `installCreativeExperiences` installs the
 * `module`, `texture` and `model` adapters and registers any future visual
 * experience that has no manifest entry. This keeps one preparation system
 * instead of a second preloader.
 */

import { creativeResourcesFor, getVisualExperience, installCreativeExperiences } from './graphics/experiences.js';
import { registerExperienceResources } from './resource-readiness.js';

/**
 * The automatically derived graphics/audio resources for an experience.
 *
 * @param {string} id Visual-experience id.
 * @returns {Array<object>}
 */
function visualResources(id) {
  return creativeResourcesFor(getVisualExperience(id));
}

/**
 * Rough byte sizes for the registered assets, used as an evidence-backed budget
 * signal. Background preparation only runs resources marked `background: true`,
 * which are the small derivatives an experience actually displays first.
 */
const REVEAL_CARD_BACK = {
  id: 'reveal-card-back',
  kind: 'image',
  url: '/IMG_20260728_220305_112042.avif',
  bytes: 30_714,
  background: true,
};

const REVEAL_BACKDROP = {
  id: 'reveal-backdrop',
  kind: 'image',
  url: '/NGC4216_crawford-1280w.avif',
  bytes: 47_665,
  background: true,
};

// The night sky is a responsive artwork. The hub lets the browser choose from
// this exact candidate set at the page's `sizes`, so a high-density phone gets
// the 1400w file it will display instead of a wasted 640w derivative. A loaded
// derivative is reused only when it is at least as wide as the chosen one.
//
// It is route/intent work rather than homepage-idle work: the derivative a phone
// needs is up to 390 KB, which must not compete with the homepage's own paint.
//
// `artDirection` mirrors the rendered `<picture>`: wide landscape viewports show
// a 1400×975 crop of the same artwork, so the hub must prepare that file instead
// of the portrait one it would not display. The threshold is the crop's own
// aspect ratio, so the crop is selected only where `object-fit: cover` can fill
// the box without clipping the sides; 4:3 tablets and tall windows keep the
// portrait set.
const LUCKY_METER_SKY = {
  id: 'lucky-meter-sky',
  kind: 'image',
  url: '/images/lucky-meter-night-sky.avif',
  sizes: '100vw',
  srcset: [
    { url: '/images/lucky-meter-night-sky-640w.avif', width: 640 },
    { url: '/images/lucky-meter-night-sky-1024w.avif', width: 1024 },
    { url: '/images/lucky-meter-night-sky.avif', width: 1400 },
  ],
  artDirection: {
    media: '(min-width: 1024px) and (min-aspect-ratio: 1400/975)',
    url: '/images/lucky-meter-night-sky-wide.avif',
    sizes: '100vw',
    srcset: [
      { url: '/images/lucky-meter-night-sky-wide-1024w.avif', width: 1024 },
      { url: '/images/lucky-meter-night-sky-wide.avif', width: 1400 },
    ],
    bytes: 91_430,
  },
  bytes: 390_334,
  background: false,
};

const CRYSTAL_BALL_PEDESTAL = {
  id: 'crystal-ball-pedestal',
  kind: 'image',
  url: '/assets/crystal-ball-pedestal-420w.avif',
  bytes: 66_706,
  background: true,
};

const MAP_STORY_IMAGE = {
  id: 'map-story-image',
  kind: 'image',
  url: '/IMG_20260731_055452_187611.avif',
  bytes: 38_666,
  background: true,
};

// The sky backdrop is 453 KB. It is prepared on the route or on explicit intent
// only, never by the homepage's idle budget.
const MAP_SKY = {
  id: 'map-sky',
  kind: 'image',
  url: '/assets/lucky-map-sky.avif',
  bytes: 453_740,
  background: false,
};

/** @type {ReadonlyArray<object>} */
export const EXPERIENCE_DEFINITIONS = Object.freeze([
  {
    // Version 2 adds the automatically derived graphics resources: the confetti
    // engine chunk and the reveal's sparkle, applause and pop cues. The register
    // below is the single source; nothing is listed twice.
    id: 'reveal',
    version: 2,
    label: 'Lucky Card Reveal (personal and gift)',
    routes: ['/reveal'],
    dependsOn: [],
    resources: [
      REVEAL_CARD_BACK,
      REVEAL_BACKDROP,
      { id: 'reveal-route', kind: 'code', route: '/reveal' },
      ...visualResources('reveal'),
    ],
  },
  {
    // Version 8 prepares the whole reading, not only the page arrival, and
    // separates entry-critical visuals from deferred audio. The celebration's
    // wrapper chunk, the Spark's italic face and the reflection artwork are
    // requested before the sound set; only the seven entry-critical resources
    // (sky, route, four chunks, artwork) gate the entry ring. The celebration's shader programs still compile in its
    // own context at Start; entry creates no extra surface. The audio adapter
    // only prepares; Start owns playback.
    id: 'lucky-meter',
    version: 8,
    label: 'Lucky Meter / Daily Resonance',
    routes: ['/lucky-meter'],
    dependsOn: [],
    resources: [
      LUCKY_METER_SKY,
      { id: 'lucky-meter-route', kind: 'code', route: '/lucky-meter' },
      ...visualResources('lucky-meter'),
    ],
  },
  {
    // The generator is part of the Lucky Meter page: it reuses that page's
    // route bundle and waits for the meter registration, so the shared code
    // resource is prepared once and the dependency is honestly declared.
    id: 'lucky-number-generator',
    version: 1,
    label: 'Lucky Number Generator',
    routes: ['/lucky-meter'],
    dependsOn: ['lucky-meter'],
    resources: [{ id: 'lucky-meter-route', kind: 'code', route: '/lucky-meter' }],
  },
  {
    id: 'crystal-ball',
    version: 2,
    label: 'Crystal Ball',
    routes: ['/crystal-ball'],
    dependsOn: [],
    resources: [
      CRYSTAL_BALL_PEDESTAL,
      { id: 'crystal-ball-route', kind: 'code', route: '/crystal-ball' },
      // The sound cue comes from the visual-experience descriptor. Preparing it
      // never unlocks or starts it; the activation path still owns playback.
      ...visualResources('crystal-ball'),
    ],
  },
  {
    id: 'lucky-map',
    version: 1,
    label: 'Lucky Map',
    routes: ['/map'],
    dependsOn: [],
    resources: [
      MAP_STORY_IMAGE,
      MAP_SKY,
      { id: 'map-route', kind: 'code', route: '/map' },
      ...visualResources('lucky-map'),
    ],
  },
  {
    id: 'lucky-stories',
    version: 1,
    label: 'Lucky Stories',
    routes: ['/map'],
    dependsOn: ['lucky-map'],
    // Stories are rendered from the map page's server-supplied data. There is no
    // story API or data preload here: the hub deliberately does not warm APIs.
    resources: [{ id: 'map-route', kind: 'code', route: '/map' }],
  },
]);

/** Homepage ordering: the first likely next experience is prepared first. */
export const HOMEPAGE_LIKELY_NEXT = Object.freeze([
  'lucky-meter',
  'reveal',
  'crystal-ball',
  'lucky-map',
]);

for (const definition of EXPERIENCE_DEFINITIONS) {
  registerExperienceResources(definition);
}

// Installs the graphics resource adapters and registers any visual experience
// that has no manifest entry above. Existing ids are left exactly as declared.
installCreativeExperiences();

/**
 * Resolves the registered experiences for a pathname. A route matches exactly or
 * as a path segment prefix, so `/reveal/[revealId]` maps to `reveal` without
 * making `/reveal-something` match.
 *
 * @param {string} pathname
 * @returns {string[]} Experience ids ordered by their manifest priority.
 */
export function experiencesForPath(pathname) {
  if (typeof pathname !== 'string' || !pathname.startsWith('/')) return [];
  const path = pathname.split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
  return EXPERIENCE_DEFINITIONS.filter((definition) =>
    definition.routes.some((route) => path === route || path.startsWith(`${route}/`)),
  ).map((definition) => definition.id);
}
