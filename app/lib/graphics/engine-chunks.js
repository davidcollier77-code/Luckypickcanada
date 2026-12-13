/**
 * The heavy engine chunks the readiness hub may warm.
 *
 * Every import here is a literal `import('...')` on purpose: the bundler can
 * statically see it, so the chunk is emitted and cached instead of producing a
 * "critical dependency" warning from a computed specifier. A chunk is only
 * loaded when a registered experience actually asks for it, so a page that
 * needs no 3D, no timeline and no confetti downloads none of them.
 *
 * A chunk module may export `prepareForExperience()` when evaluating the module
 * is not enough. The adapter awaits it, so the hub reports readiness only after
 * that extra work — a shader program compile or a display-face load — is done.
 */

const CHUNKS = Object.freeze({
  three: () => import('three'),
  gsap: () => import('gsap'),
  confetti: () => import('canvas-confetti'),
  howler: () => import('howler'),
  // The Lucky Meter's post-Start work. The stage wrapper is its own small chunk
  // even though the engine is shared, so it is warmed separately. The two
  // warm-up chunks do the work that would otherwise happen on the first Start:
  // compile the celebration's programs and load the Spark's italic face.
  celebrationStage: () => import('../../../components/CosmicEventStage'),
  celebrationWarm: () => import('../lucky-meter/celebration-warmup.js'),
  skyWriting: () => import('../../../components/LuckyMeterSkyWriting'),
  sparkFont: () => import('../lucky-meter/spark-font-warmup.js'),
});

/** Names a visual-experience descriptor may request. */
export const ENGINE_CHUNK_NAMES = Object.freeze(Object.keys(CHUNKS));

/**
 * @param {string} name
 * @returns {Promise<any>} The module, or a rejected promise for an unknown chunk.
 */
export function loadEngineChunk(name) {
  const loader = CHUNKS[name];
  if (typeof loader !== 'function') {
    return Promise.reject(new Error(`Unknown graphics engine chunk: ${String(name)}`));
  }
  return loader();
}
