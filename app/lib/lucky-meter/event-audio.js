/**
 * Event audio cue map for the Lucky Meter cinematic.
 *
 * The WebGL event engine emits a small vocabulary of action cues. This module
 * turns each cue into the exact Howler layers that should play, so the mapping,
 * the mix and the layering are data that can be tested deterministically
 * without a browser audio context.
 *
 * Rules the map encodes:
 *
 *   - One action, one sound. A launch whistles, a burst pops, a strike cracks,
 *     a burnout thuds, and thunder follows a strike rather than preceding it.
 *   - Regular firework bursts are a single crisp pop. The finale deliberately
 *     layers a deep boom with a slower, lower body layer so it is audibly
 *     bigger and fuller than any of the pops that came before it. The gains
 *     were measured offline against the real recordings: the layered finale
 *     with trimmed crackle peaks at 0.9245 (below clipping) and carries about
 *     2.05 times the opening red pop's 2.3 s RMS energy (0.1160 vs 0.0565).
 *   - The willow crackle is a sustained layer. Its fade and stop are not in
 *     this playable map: the engine emits lifecycle markers timed to the last
 *     visible finale spark, and DailyResonance fades/stops the live
 *     `willowCrackle` instance in step with them.
 *   - A cue layer whose Howl exists but is not loaded is skipped instead of
 *     playing stale audio later.
 *   - Thunder is a separate, delayed cue sized by the strike's apparent depth,
 *     so far lightning arrives later and softer than close lightning.
 *   - Jitter is small, opt-in per cue, and neutral at random() === 0.5.
 */

import {
  FIREWORK_CRACKLE_FADE_CUE,
  FIREWORK_CRACKLE_STOP_CUE,
  WILLOW_CRACKLE_FADE_MS,
} from './firework-finale.js';

export {
  FIREWORK_CRACKLE_FADE_CUE,
  FIREWORK_CRACKLE_STOP_CUE,
  WILLOW_CRACKLE_FADE_MS,
};

/** Sound keys must exist in `DailyResonance`'s Howler set. */
export const EVENT_CUE_LAYERS = Object.freeze({
  // The reading's four instrument identities each have distinct, documented
  // real recordings (see public/sounds/lucky-meter-instrument-audio-sources.md):
  //   wheel-start / wheel-stop   physical rotation and a short mechanical
  //                              lock detent, shaped to the approved spin curve
  //   percentage-motion / ticks  a continuous, restrained glass/crystal motion
  //                              bed for the full 9.4 s generation window, with
  //                              one short wine-glass tick punctuating each of
  //                              the five visual beats; both continue
  //                              independently after the wheel stops
  //   colour-pour / bowl-full    a real 2 s liquid pour into glass and a
  //                              soft droplet-plus-glass vessel finish
  //   number-depart / number-reveal  a soft crystal release and a weighted
  //                              warm bell + low body + crystal sheen arrival
  //
  // The non-reading instrument cues keep their existing owners:
  //   segment-open the existing leaf recording, as a short metallic slide
  //   message-write / spark-write  the leaf recording at two soft rates
  //
  // The arrival soundscape is the one cue that can play before Start. It is
  // two genuine Mixkit woodland recordings, not a slowed cinematic effect:
  //   arrival-breeze  a natural wind through trees with two short dry-leaf
  //                   accents. The wind fades in over 700 ms and out from
  //                   2.1 s; the accents sit at 120 ms and 1.2 s, fade in over
  //                   400 ms and start their exit at 420 ms. The last layer
  //                   is silent by 1.98 s and the wind by 2.8 s, so the whole
  //                   cue finishes before the 6.3 s Start gate.
  // Browsers only allow it once the document has been activated. A press on the
  // Luck Generator unlocks the shared context before the client navigation, so
  // the cue can play on the arrival; a direct visit stays silent rather than
  // fighting the autoplay policy, and reduced motion skips the cue entirely.
  //   dock-arrive  the existing chime
  'arrival-breeze': [
    {
      sound: 'arrivalWind',
      rate: 1,
      volume: 0.5,
      fadeInMs: 700,
      fadeOutAtMs: 2100,
      fadeOutMs: 700,
    },
    {
      sound: 'arrivalRustle',
      rate: 1,
      volume: 0.28,
      fadeInMs: 400,
      fadeOutAtMs: 420,
      fadeOutMs: 300,
      delayMs: 120,
    },
    {
      sound: 'arrivalRustle',
      rate: 0.96,
      volume: 0.18,
      fadeInMs: 400,
      fadeOutAtMs: 420,
      fadeOutMs: 300,
      delayMs: 1200,
    },
  ],
  // The wheel turns for the approved 4,400 ms at rate 1: the derivative itself
  // carries the spin-up, cruise, run-down and smooth fade. No layer can outlast
  // the visual stop at 6,300 ms except the short mechanical detent.
  'wheel-start': [{ sound: 'wheelTurn', rate: 1, volume: 0.44 }],
  'wheel-stop': [{ sound: 'wheelStop', rate: 1, volume: 0.46 }],
  // The percentage display's continuous glass/crystal motion bed: processed
  // from the same wine-glass recording, it covers the full 9.4 s generation
  // window at a quiet level. The fade starts 9,040 ms after cue start and runs
  // 300 ms; the component's existing 60 ms stop slack ends it exactly on the
  // 11,300 ms landing frame, leaving no motion sound under the pour.
  'percentage-motion': [
    {
      sound: 'percentageMotion',
      rate: 1,
      volume: 0.13,
      fadeInMs: 260,
      fadeOutAtMs: 9040,
      fadeOutMs: 300,
    },
  ],
  // The percentage display's five restrained crystal accents: one short glass
  // tick per visual beat, in five different pitch/weight steps, never
  // overlapping. They punctuate the motion bed above, and the final landing
  // tick is deliberately slightly lower and fuller.
  'percentage-peak': [{ sound: 'percentageTick', rate: 1.06, volume: 0.25 }],
  'percentage-trough': [{ sound: 'percentageTick', rate: 0.86, volume: 0.19 }],
  'percentage-rise': [{ sound: 'percentageTick', rate: 0.98, volume: 0.22 }],
  'percentage-settle': [{ sound: 'percentageTick', rate: 0.91, volume: 0.17 }],
  'percentage-land': [{ sound: 'percentageTick', rate: 0.78, volume: 0.26 }],
  'segment-open': [{ sound: 'segmentOpen', rate: 1.04, volume: 0.42 }],
  // Two real seconds of liquid into the vessel, then a short droplet-and-glass
  // finish that is quieter than the pour.
  'colour-pour': [{ sound: 'colourPour', rate: 1, volume: 0.5 }],
  'bowl-full': [{ sound: 'vesselFull', rate: 1, volume: 0.26 }],
  // The number detaches after the drain: a small crystal release tick, higher
  // and much quieter than both the percentage ticks and the arrival.
  'number-depart': [{ sound: 'percentageTick', rate: 1.34, volume: 0.16 }],
  // The number lands with a warm bell body, low weight and crystal sheen; it is
  // the clear reading culmination while staying well below the finale peak.
  'number-reveal': [{ sound: 'numberArrival', rate: 1, volume: 0.48 }],
  'message-write': [
    { sound: 'segmentOpen', rate: 1.3, volume: 0.2, jitter: 0.03 },
  ],
  'spark-write': [
    { sound: 'segmentOpen', rate: 0.9, volume: 0.26, jitter: 0.03 },
  ],
  'dock-arrive': [{ sound: 'dockChime', rate: 1, volume: 0.24 }],

  // Meteors: the whoosh belongs to the moment the head enters the frame, with
  // a quiet high-frequency sizzle over the pass. The burnout is a short burn
  // thud plus a fading rush, never the lightning strike or a thunder rumble.
  'meteor-enter': [
    { sound: 'impactMeteor', rate: 1.22, volume: 0.5, jitter: 0.03 },
    { sound: 'meteorSizzle', rate: 1.35, volume: 0.16, jitter: 0.04 },
  ],
  'meteor-impact': [
    { sound: 'meteorBurn', rate: 1.7, volume: 0.5 },
    { sound: 'impactMeteor', rate: 1.6, volume: 0.16 },
  ],
  'meteor-finale': [
    { sound: 'impactMeteor', rate: 0.78, volume: 0.92 },
    { sound: 'meteorSizzle', rate: 1.05, volume: 0.24 },
  ],
  'meteor-finale-impact': [
    { sound: 'meteorBurn', rate: 0.95, volume: 0.68 },
    { sound: 'impactMeteor', rate: 0.9, volume: 0.3 },
  ],

  // Lightning: the strike cracks immediately; thunder is queued by the engine
  // at a distance-dependent delay. Each rumble fades in and is bounded by its
  // own fade-out so overlapping strikes stay distinct and never clip.
  lightning: [{ sound: 'impactLightning', rate: 1, volume: 0.78 }],
  'lightning-finale': [{ sound: 'impactLightning', rate: 0.86, volume: 0.96 }],
  'thunder-near': [
    {
      sound: 'thunderRumble',
      rate: 1.06,
      volume: 0.26,
      fadeInMs: 80,
      fadeOutAtMs: 1900,
      fadeOutMs: 900,
    },
  ],
  'thunder-far': [
    {
      sound: 'thunderRumble',
      rate: 0.9,
      volume: 0.18,
      fadeInMs: 120,
      fadeOutAtMs: 1700,
      fadeOutMs: 900,
    },
  ],
  'thunder-finale': [
    {
      sound: 'thunderRumble',
      rate: 0.84,
      volume: 0.32,
      fadeInMs: 60,
      fadeOutAtMs: 1200,
      fadeOutMs: 700,
    },
  ],

  // Fireworks: whistle on launch, a crisp pop on the burst. The burst and
  // silver recordings are trimmed derivatives, so each pop starts immediately
  // and ends with its visible shell instead of ringing under later bursts.
  'firework-launch': [
    { sound: 'fireworkLaunch', rate: 1, volume: 0.4, jitter: 0.04 },
  ],
  'firework-burst': [
    { sound: 'fireworkBurst', rate: 1.08, volume: 0.55, jitter: 0.04 },
  ],
  'firework-burst-silver': [
    { sound: 'fireworkBurstAlt', rate: 1.22, volume: 0.58, jitter: 0.04 },
  ],
  // The finale's launch whistle is deeper and louder than an opening rocket.
  // It plays as the visible finale rocket leaves the bottom of the frame.
  'firework-finale': [{ sound: 'fireworkLaunch', rate: 0.76, volume: 0.72 }],
  // The crackle starts with the golden cascade. Its gain is measured with the
  // boom layers so the combined finale peak stays below 1.0; the engine's
  // spark-timed lifecycle markers fade and stop this instance.
  'firework-willow': [{ sound: 'willowCrackle', rate: 1, volume: 0.48 }],

  // Finale: two layers. The recorded boom carries the weight; the second layer
  // is the same burst recording slowed down, which adds body below the pop
  // without raising the peak into clipping. Measured together with the trimmed
  // willow crackle at 0.48 this mix peaks at 0.9245 and keeps a 2.3 s RMS of
  // 0.1160, clearly heavier than an opening red pop (peak 0.3476, 2.3 s RMS
  // 0.0565). The crackle gain is lower than the old 0.72 because its leading
  // silence is now trimmed, so its loud crackle starts with the visible cascade.
  'finale-boom': [
    { sound: 'finaleBoom', rate: 1, volume: 0.82 },
    { sound: 'fireworkBurst', rate: 0.72, volume: 0.26 },
  ],
});

/** Every playable cue in the engine's audio vocabulary. */
export const EVENT_CUE_NAMES = Object.freeze(Object.keys(EVENT_CUE_LAYERS));

/**
 * Lifecycle markers emitted on the engine timeline. They are handled by
 * DailyResonance to fade/stop live sustained sounds and are intentionally not
 * playable cues in EVENT_CUE_LAYERS.
 */
export const EVENT_LIFECYCLE_CUES = Object.freeze([
  FIREWORK_CRACKLE_FADE_CUE,
  FIREWORK_CRACKLE_STOP_CUE,
]);

/**
 * Sounds that outlive a single action, or must be stopped when the experience
 * leaves the arrival. They are faded when the stage ends, at midnight and when
 * Start is pressed.
 */
export const SUSTAINED_EVENT_SOUNDS = Object.freeze([
  'thunderRumble',
  'willowCrackle',
  'finaleBoom',
  'arrivalWind',
  'arrivalRustle',
]);

/**
 * Sound keys that belong to one reading. The component tracks their live
 * instances and fades/stops them when a reading is cancelled, replaced, rolled
 * over or unmounted, so an old reading can never bleed into a new one.
 */
export const REVEAL_CUE_SOUNDS = Object.freeze([
  'wheelTurn',
  'wheelStop',
  'percentageTick',
  'percentageMotion',
  'colourPour',
  'vesselFull',
  'numberArrival',
]);

/** Thunder follows the flash by a distance-dependent delay instead of stacking on it. */
export const THUNDER_DELAY_MS = Object.freeze({
  near: 260,
  far: 980,
  finale: 320,
});

/**
 * Delay from a lightning strike's flash to its thunder.
 *
 * @param {number} depth The strike's apparent depth; larger is closer.
 * @param {boolean} [isFinale] The huge close strike uses the shortest delay.
 * @returns {number} Milliseconds.
 */
export function getThunderDelayMs(depth, isFinale = false) {
  if (isFinale) return THUNDER_DELAY_MS.finale;
  const value = Number(depth);
  const normalised = Number.isFinite(value)
    ? Math.max(0, Math.min(1, (value - 0.4) / 1.15))
    : 0.5;
  return Math.round(
    THUNDER_DELAY_MS.far +
      (THUNDER_DELAY_MS.near - THUNDER_DELAY_MS.far) * normalised,
  );
}

/** Near strikes get the closer, louder rumble. */
export function getThunderCue(depth, isFinale = false) {
  if (isFinale) return 'thunder-finale';
  return Number(depth) >= 1.1 ? 'thunder-near' : 'thunder-far';
}

/**
 * Resolves a cue to its playable layers.
 *
 * @param {string} cue Cue name emitted by the event engine.
 * @param {() => number} [random] Injectable source for the opt-in rate jitter.
 * @returns {{ sound: string, rate: number, volume: number, delayMs?: number, fadeInMs?: number, fadeOutAtMs?: number, fadeOutMs?: number }[]} Empty when the cue is unknown.
 */
export function getCueLayers(cue, random = Math.random) {
  const layers = EVENT_CUE_LAYERS[cue];
  if (!layers) return [];
  return layers.map((layer) => {
    const jitter = layer.jitter ?? 0;
    const value = typeof random === 'function' ? random() : 0.5;
    const signed = Number.isFinite(value)
      ? Math.max(0, Math.min(1, value)) - 0.5
      : 0;
    return {
      sound: layer.sound,
      rate: layer.rate * (1 + signed * 2 * jitter),
      volume: layer.volume,
      // Arrival layers carry their own envelope. Other cues omit these fields,
      // so their resolved shape and exact-equality tests stay unchanged.
      ...(Number.isFinite(layer.delayMs) ? { delayMs: layer.delayMs } : {}),
      ...(Number.isFinite(layer.fadeInMs) ? { fadeInMs: layer.fadeInMs } : {}),
      ...(Number.isFinite(layer.fadeOutAtMs)
        ? { fadeOutAtMs: layer.fadeOutAtMs }
        : {}),
      ...(Number.isFinite(layer.fadeOutMs)
        ? { fadeOutMs: layer.fadeOutMs }
        : {}),
    };
  });
}

/** True when the engine may emit this cue. */
export function isEventCue(cue) {
  return (
    typeof cue === 'string' &&
    Object.prototype.hasOwnProperty.call(EVENT_CUE_LAYERS, cue)
  );
}

/**
 * Sum of a cue's layer volumes. Used to keep the finale audibly stronger than
 * an opening pop and to keep every cue inside a safe mix budget.
 */
export function getCueLoudness(cue) {
  return getCueLayers(cue, () => 0.5).reduce(
    (total, layer) => total + layer.volume,
    0,
  );
}
