/**
 * The one registry of visual/audio experiences and the automatic derivation of
 * their readiness resources.
 *
 * A developer describes an experience once — what it renders, whether it uses
 * particles, post-processing, a timeline or sound — and this module:
 *
 *   1. selects the technology that should render it (`technologies.js`);
 *   2. derives the exact resources the readiness hub must prepare: the engine
 *      chunk, texture and model preflights, and the audio prepare functions;
 *   3. registers the experience with the existing site-wide hub, so no one has
 *      to remember an image, module or sound registration.
 *
 * The registry is data only. It imports the audio prepare functions that
 * already exist and the chunk loaders in `engine-chunks.js`; it never imports
 * Three.js, GSAP or Howler at module scope.
 */

import { getRenderQuality } from '../graphics-capabilities.js';
import {
  getExperienceDefinition,
  registerExperienceResources,
} from '../resource-readiness.js';
import * as siteAudio from '../audio.js';
import * as meterAudio from '../lucky-meter/audio.js';
import { installGraphicsResourceAdapters } from './adapters.js';
import { selectGraphicsTechnologies } from './technologies.js';

/**
 * Resolves an existing audio prepare function lazily.
 *
 * The namespaces are accessed at call time, so a test (or a future code-split
 * build) that provides only some of the audio exports cannot break importing
 * the registry. An unavailable cue resolves as skipped instead of throwing into
 * the hub.
 *
 * @param {Record<string, unknown>} namespace
 * @param {string} name
 * @returns {() => Promise<unknown>}
 */
function lazyAudioPrepare(namespace, name) {
  return (...args) => {
    const prepare = namespace?.[name];
    if (typeof prepare !== 'function') {
      return Promise.resolve({
        skipped: true,
        reason: `audio-${name}-unavailable`,
      });
    }
    return prepare(...args);
  };
}

/**
 * Descriptor shape:
 *
 *   id            Hub experience id (must match the manifest for existing work).
 *   renderer      'dom' | 'canvas2d' | 'webgl' | 'three' | 'auto'.
 *                 `webgl` means an existing hand-written engine keeps the frame;
 *                 the toolkit only prepares its resources and reports its plan.
 *   dimension     '2d' | '3d'
 *   postProcessing / particles / timeline
 *   reactiveAudio true when the visual should follow the live audio envelope.
 *   audio[]       { id, prepare, background? } — prepare is an existing function.
 *   chunks[]      engine chunk names from `engine-chunks.js`.
 *   textures[]    { id, url, bytes? }
 *   models[]      { id, url, bytes? }
 */
export const VISUAL_EXPERIENCES = Object.freeze([
  Object.freeze({
    id: 'reveal',
    label: 'Lucky Card Reveal (personal and gift)',
    renderer: 'canvas2d',
    dimension: '2d',
    particles: true,
    chunks: ['confetti'],
    audio: Object.freeze([
      {
        id: 'reveal-sparkle-audio',
        prepare: lazyAudioPrepare(siteAudio, 'preloadRevealSparkle'),
        background: false,
        entryCritical: false,
        prepareOnIntent: true,
      },
      {
        id: 'reveal-applause-audio',
        prepare: lazyAudioPrepare(siteAudio, 'preloadRevealApplause'),
        background: false,
        entryCritical: false,
        prepareOnIntent: true,
      },
      {
        id: 'reveal-confetti-pop-audio',
        prepare: lazyAudioPrepare(siteAudio, 'preloadConfettiPop'),
        background: false,
        entryCritical: false,
        prepareOnIntent: true,
      },
    ]),
  }),
  Object.freeze({
    id: 'lucky-meter',
    label: 'Lucky Meter / Daily Resonance',
    // The whole physical meter — wheel, pointer and arm, vessel, pour and beam —
    // is one Three.js scene on the shared creative surface. No post-processing:
    // the scene asks the runtime for none, so the hub must not prepare a bloom
    // chain it will never render.
    renderer: 'three',
    dimension: '3d',
    particles: true,
    // The meter's particles, lights and exposure follow the live mix: the
    // finale binds them to the existing envelope. The derived plan now says so
    // instead of reporting a silent scene. No visitor route reads this plan,
    // so the rendered frames are unchanged.
    reactiveAudio: true,
    // Everything the reading needs after Start is warmed during entry. The
    // celebration's wrapper chunk and the Spark's italic face are separate
    // resources so the indicator counts real work. They stay async chunks; no
    // effect runs and no canvas is created until the experience mounts them.
    // The celebration's shader programs are not warmed here: the engine owns
    // its own context, so a temporary surface cannot spare it the compile.
    chunks: ['three', 'celebrationStage', 'skyWriting', 'sparkFont'],
    // The reference artwork is the instrument's reflection source: the scene
    // loads this exact AVIF (WebP is its fallback) and feeds it to the metal and
    // crystal environment probe.
    textures: Object.freeze([
      {
        id: 'lucky-meter-artwork',
        url: '/assets/lucky-meter-artwork.avif',
        background: false,
      },
    ]),
    audio: Object.freeze([
      {
        id: 'lucky-meter-audio',
        // This sound set is prepared only when the visitor first approaches or
        // focuses Start (or commits the homepage entry). The hub still prepares
        // the same device-scoped cues; route-time visual preparation is unchanged.
        prepare: lazyAudioPrepare(meterAudio, 'prepareLuckyMeterEntryAudio'),
        // The widest scope's real gzip-compressed transfer size (all 20 keys /
        // 20 files, measured from public/sounds with zlib.gzipSync), so the
        // hub's weight budget accounts for audio honestly instead of the blind
        // kind estimate.
        bytes: 3_927_277,
        background: false,
        // Audio is prepared by this same hub run, but it is not a gate for the
        // arrival: the welcome screen needs the visuals and the route's own
        // reveal, and a slow or failed sound load must never hold them back.
        entryCritical: false,
        prepareOnIntent: true,
      },
    ]),
  }),
  Object.freeze({
    id: 'crystal-ball',
    label: 'Crystal Ball',
    renderer: 'webgl',
    dimension: '2d',
    audio: Object.freeze([
      {
        id: 'crystal-ball-audio',
        prepare: lazyAudioPrepare(siteAudio, 'preloadCrystalBallAudio'),
        background: false,
      },
    ]),
  }),
  Object.freeze({
    id: 'lucky-map',
    label: 'Lucky Map',
    renderer: 'canvas2d',
    dimension: '2d',
    particles: true,
  }),
  Object.freeze({
    id: 'lucky-number-generator',
    label: 'Lucky Number Generator',
    renderer: 'dom',
    dimension: '2d',
  }),
]);

const byId = new Map(
  VISUAL_EXPERIENCES.map((experience) => [experience.id, experience]),
);

/** @returns {object|null} The descriptor for a visual experience. */
export function getVisualExperience(id) {
  return byId.get(id) ?? null;
}

/** @returns {ReadonlyArray<object>} Every visual experience descriptor. */
export function getVisualExperiences() {
  return VISUAL_EXPERIENCES;
}

/**
 * Converts a descriptor into the requirements `selectGraphicsTechnologies`
 * understands.
 *
 * @param {object} experience
 */
export function visualExperienceRequirements(experience) {
  return {
    renderer: experience?.renderer ?? 'auto',
    dimension: experience?.dimension ?? '2d',
    postProcessing: experience?.postProcessing === true,
    particles: experience?.particles === true,
    timeline: experience?.timeline === true,
    audio: Array.isArray(experience?.audio) && experience.audio.length > 0,
    reactiveAudio: experience?.reactiveAudio === true,
  };
}

/**
 * The automatic technology plan for an experience.
 *
 * @param {string} id
 * @param {{ tier?: string, maxPixelRatio?: number }} [quality]
 * @returns {object|null}
 */
export function resolveVisualPlan(id, quality) {
  const experience = byId.get(id);
  if (!experience) return null;
  return selectGraphicsTechnologies(
    visualExperienceRequirements(experience),
    quality ?? getRenderQuality(),
  );
}

/**
 * Derives the hub resources for a descriptor. Only what the descriptor actually
 * asks for is emitted, so an experience with no sound and no 3D adds no work.
 *
 * @param {object} experience
 * @returns {Array<object>}
 */
export function creativeResourcesFor(experience) {
  if (!experience || !experience.id) return [];
  const resources = [];

  for (const chunk of experience.chunks ?? []) {
    resources.push({
      id: `${experience.id}-${chunk}-chunk`,
      kind: 'module',
      chunk,
      label: `${experience.id} ${chunk} engine`,
      background: false,
      entryCritical: true,
    });
  }

  for (const audio of experience.audio ?? []) {
    if (!audio || typeof audio.prepare !== 'function') continue;
    resources.push({
      id: audio.id,
      kind: 'audio',
      prepare: audio.prepare,
      bytes: audio.bytes,
      label: audio.id,
      background: audio.background ?? false,
      entryCritical: audio.entryCritical !== false,
      prepareOnIntent: audio.prepareOnIntent === true,
    });
  }

  for (const texture of experience.textures ?? []) {
    if (!texture || !texture.url) continue;
    resources.push({
      id: texture.id ?? `${experience.id}-texture`,
      kind: 'texture',
      url: texture.url,
      bytes: texture.bytes,
      background: texture.background ?? false,
      entryCritical: texture.entryCritical !== false,
    });
  }

  for (const model of experience.models ?? []) {
    if (!model || !model.url) continue;
    resources.push({
      id: model.id ?? `${experience.id}-model`,
      kind: 'model',
      url: model.url,
      bytes: model.bytes,
      background: model.background ?? false,
      entryCritical: model.entryCritical !== false,
    });
  }

  // Entry-critical resources are requested before deferred work. The hub keeps
  // its bounded concurrency, so ordering decides which limited slots open
  // first: visuals must never queue behind a sound set that cannot gate entry.
  // A stable sort preserves the authored order within both groups, so existing
  // all-critical experiences keep their exact derivation order.
  return resources
    .map((resource, index) => ({ resource, index }))
    .sort(
      (first, second) =>
        Number(second.resource.entryCritical) -
          Number(first.resource.entryCritical) || first.index - second.index,
    )
    .map((entry) => entry.resource);
}

/**
 * Registers a visual experience with the hub if it has no definition yet.
 * Existing manifest entries already carry the derived resources, so this is a
 * no-op for them; a brand-new feature needs no separate hub registration.
 *
 * @param {object} experience
 * @returns {boolean} True when this call registered the experience.
 */
export function ensureVisualExperienceRegistered(experience) {
  if (!experience || !experience.id) return false;
  if (getExperienceDefinition(experience.id)) return false;

  const resources = creativeResourcesFor(experience);
  if (resources.length === 0) return false;

  registerExperienceResources({
    id: experience.id,
    version: experience.version ?? 1,
    label: experience.label ?? experience.id,
    routes: experience.routes ?? [],
    dependsOn: experience.dependsOn ?? [],
    resources,
  });
  return true;
}

/**
 * Installs the graphics resource adapters and registers any visual experience
 * the manifest does not already describe. Called once by the readiness manifest,
 * which the root layout mounts.
 *
 * @returns {{ adapters: () => void, registered: string[] }}
 */
export function installCreativeExperiences() {
  const uninstallAdapters = installGraphicsResourceAdapters();
  const registered = [];
  for (const experience of VISUAL_EXPERIENCES) {
    if (ensureVisualExperienceRegistered(experience))
      registered.push(experience.id);
  }
  return { adapters: uninstallAdapters, registered };
}
