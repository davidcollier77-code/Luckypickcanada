/**
 * Authored firework finale choreography, palettes and spark-crackle timing.
 *
 * The WebGL cosmic engine already owns simulation, particles and cue
 * scheduling. This module keeps the *authored* finale plan (how much larger the
 * chrysanthemum is than an opening pop, which colours belong to which act, how
 * long the foreground rain cascades) and the pure timing helper that ties the
 * willow crackle fade/stop to the actual last visible finale spark. Keeping it
 * pure lets tests assert the hierarchy and the audio/particle agreement without
 * a browser, while the engine and DailyResonance consume the same values.
 */

/** Finale starts this long before the event's documented end. */
export const FIREWORK_FINALE_LEAD_MS = 5600;

/** The finale rocket launches this long before the finale burst, carrying its whistle. */
export const FIREWORK_FINALE_CUE_LEAD_MS = 520;

/** The willow crackle begins just after the detonation, inside the cascade. */
export const WILLOW_CRACKLE_DELAY_MS = 140;

/** The crackle fades over this window and is stopped as the last spark ends. */
export const WILLOW_CRACKLE_FADE_MS = 700;

/**
 * Lifecycle-only cue names emitted on the engine's own elapsed timeline.
 * They are NOT keys in EVENT_CUE_LAYERS and never play a sound directly:
 * DailyResonance intercepts them and controls the active willowCrackle
 * instances. Keeping them out of the cue map preserves the playable cue set.
 */
export const FIREWORK_CRACKLE_FADE_CUE = 'firework-crackle-fade';
export const FIREWORK_CRACKLE_STOP_CUE = 'firework-crackle-stop';

/**
 * Opening bursts stay strictly red/white and silver/white; gold, amber and
 * warm white are reserved for the finale and its foreground rain.
 */
export const FIREWORK_PALETTES = Object.freeze({
  red: Object.freeze(['#ff3b45', '#ff5a52', '#ffd2cf', '#ffffff']),
  silver: Object.freeze(['#ffffff', '#eef6ff', '#cddced', '#fbf7ea']),
  finale: Object.freeze([
    '#ffffff',
    '#fffaf0',
    '#ffe9a8',
    '#ffd166',
    '#ffbf3f',
    '#ffcf7a',
    '#ffb020',
    '#fff3c4',
  ]),
  finaleCore: Object.freeze([
    '#ffffff',
    '#fffdf5',
    '#fff4d6',
    '#ffe9a8',
    '#fff9e6',
  ]),
  willow: Object.freeze([
    '#ffd166',
    '#ffcf7a',
    '#ffe9a8',
    '#ffb020',
    '#fff3c4',
    '#ffffff',
  ]),
  goldenRain: Object.freeze([
    '#ffffff',
    '#fffaf0',
    '#ffe9a8',
    '#ffd166',
    '#ffbf3f',
    '#ffcf7a',
  ]),
});

/**
 * Opening burst tuning, exported next to the finale plan so the hierarchy is
 * explicit and testable: opening pops are smaller, slower, sparser red/silver
 * shells; gold/amber is never used here.
 */
export const OPENING_BURST_TUNING = Object.freeze({
  red: Object.freeze({
    speed: Object.freeze([155, 235]),
    count: Object.freeze([380, 480]),
  }),
  silver: Object.freeze({
    speed: Object.freeze([200, 275]),
    count: Object.freeze([320, 420]),
  }),
  phoneSpeedScale: 0.86,
  launchStartMs: 180,
  launchWindowFraction: 0.36,
  sizeMultiplier: Object.freeze([0.85, 1.35]),
  nearRatio: Object.freeze({ red: 0.18, silver: 0.22 }),
  secondaryCountFactor: 0.42,
  secondarySpeedFactor: 0.62,
  secondarySizeFactor: 0.82,
  secondaryNearRatio: 0.1,
});

/**
 * Finale shells, in spawn order. Counts are before quality particle scaling;
 * `speedFactor` multiplies the larger viewport dimension. Sizes multiply an
 * explicit `sizeScale` on top of the existing sizeMultiplier curve, so every
 * finale shell is unmistakably larger than an opening pop.
 */
export const FINALE_SHELLS = Object.freeze([
  Object.freeze({
    id: 'chrysanthemum',
    kind: 'gold',
    speedFactor: 0.44,
    count: 1700,
    sizeMultiplier: 3.2,
    sizeScale: 1.75,
    nearRatio: 0.55,
    depth: 1.15,
    light: 1.7,
    rayJitter: true,
  }),
  Object.freeze({
    id: 'whiteGoldCore',
    kind: 'goldCore',
    speedFactor: 0.21,
    count: 600,
    sizeMultiplier: 2.6,
    sizeScale: 1.55,
    nearRatio: 0.5,
    depth: 1.15,
    light: 0.9,
    rayJitter: true,
  }),
  Object.freeze({
    id: 'willow',
    kind: 'willow',
    speedFactor: 0.33,
    count: 850,
    sizeMultiplier: 2.35,
    sizeScale: 1.45,
    nearRatio: 0.22,
    depth: 1.1,
    light: 0.55,
  }),
  Object.freeze({
    id: 'farGold',
    kind: 'gold',
    speedFactor: 0.24,
    count: 380,
    sizeMultiplier: 1.7,
    sizeScale: 1.2,
    nearRatio: 0.08,
    depth: 0.62,
    light: 0.35,
    trail: 10,
  }),
]);

/**
 * Foreground golden rain tuning. Delays plus the longest life stay inside the
 * finale window (750 + 4650 = 5400 ms), leaving the final 200 ms as the stage's
 * natural fade tail. All values are in the units named by their suffix.
 */
export const GOLDEN_RAIN_TUNING = Object.freeze({
  multiplier: 1.9,
  curtainShare: 0.6,
  minDelayMs: 0,
  maxDelayMs: 750,
  minLifeMs: 3700,
  maxLifeMs: 4650,
  minGravity: 108,
  maxGravity: 158,
  minDrag: 0.9945,
  maxDrag: 0.9976,
  minSize: 2.4,
  maxSize: 6.8,
  minBrightness: 0.55,
  maxBrightness: 1.1,
  trail: 3,
});

/**
 * Finale timing from the event's documented duration.
 *
 * @param {number} durationMs
 * @returns {{ finaleAtMs: number, launchCueAtMs: number }}
 */
export function getFireworkFinaleTiming(durationMs) {
  const duration = Number.isFinite(durationMs) ? Math.max(0, durationMs) : 0;
  const finaleAtMs = Math.max(0, duration - FIREWORK_FINALE_LEAD_MS);
  return {
    finaleAtMs,
    launchCueAtMs: Math.max(0, finaleAtMs - FIREWORK_FINALE_CUE_LEAD_MS),
  };
}

/**
 * Derives when the willow crackle should begin fading and when it must stop
 * from the *actual* last visible finale spark, not an arbitrary timeout.
 *
 * The crackle starts at the willow cue, fades over `fadeMs` ending at the last
 * visible spark's end (never after the stage's own end), and stops at that
 * end. If the particles die unusually early, both fade and stop move earlier;
 * if they run close to the stage end, they are bounded by the stage.
 *
 * @param {{
 *   finaleAtMs?: number,
 *   durationMs?: number,
 *   lastSparkEndMs?: number,
 *   willowCueAtMs?: number,
 *   fadeMs?: number,
 * }} input
 * @returns {{ cueAtMs: number, fadeAtMs: number, stopAtMs: number, fadeMs: number, visibleEndMs: number }}
 */
export function getFinaleCrackleSchedule({
  finaleAtMs = 0,
  durationMs = 0,
  lastSparkEndMs = 0,
  willowCueAtMs,
  fadeMs = WILLOW_CRACKLE_FADE_MS,
} = {}) {
  const finale = Number.isFinite(finaleAtMs) ? Math.max(0, finaleAtMs) : 0;
  const duration = Number.isFinite(durationMs) ? Math.max(0, durationMs) : 0;
  const cueAtMs = Number.isFinite(willowCueAtMs)
    ? Math.max(0, willowCueAtMs)
    : finale + WILLOW_CRACKLE_DELAY_MS;
  const fade =
    Number.isFinite(fadeMs) && fadeMs > 0 ? fadeMs : WILLOW_CRACKLE_FADE_MS;
  const rawEnd = Number.isFinite(lastSparkEndMs) ? lastSparkEndMs : cueAtMs;
  const visibleEndMs = Math.min(duration, Math.max(cueAtMs, rawEnd));
  const stopAtMs = Math.max(cueAtMs, visibleEndMs);
  const fadeAtMs = Math.max(cueAtMs, stopAtMs - fade);
  return {
    cueAtMs,
    fadeAtMs,
    stopAtMs,
    fadeMs: stopAtMs - fadeAtMs,
    visibleEndMs: stopAtMs,
  };
}
