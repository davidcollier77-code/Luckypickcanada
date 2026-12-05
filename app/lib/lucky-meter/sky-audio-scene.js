/**
 * The sky answers the sound the visitor already hears.
 *
 * The Lucky Meter already owns its audio: one Howler mix, one existing
 * `spark-write` cue, and one shared `AnalyserNode` exposed through
 * `createAudioReactive`. This module adds no sound, file, player, context or
 * renderer. It gives the finale one small bridge between that existing
 * envelope and the CSS scene around the written line:
 *
 *   level      overall mix
 *   bass       low band
 *   highs      high band
 *   transient  one short accent
 *
 * The bridge runs at most one animation frame at a time, only while the Spark
 * is being written. It clamps every value to `0…1`, writes the four custom
 * properties on the finale and clears them when the Spark finishes, the finale
 * unmounts or motion is reduced. A missing, hidden or unavailable audio graph
 * leaves the authored resting sky: the envelope is neutral, the CSS defaults
 * stay at `0`, and nothing here throws.
 */

import { createAudioReactive } from '../graphics/audio-reactivity.js';

export const SKY_AUDIO_VARIABLES = Object.freeze({
  level: '--lucky-sky-audio-level',
  bass: '--lucky-sky-audio-bass',
  highs: '--lucky-sky-audio-highs',
  transient: '--lucky-sky-audio-transient',
});

const ZERO_ENVELOPE = Object.freeze({
  level: 0,
  bass: 0,
  highs: 0,
  transient: 0,
});

/** The four properties a tuning patch may scale, each `0…1`. */
export const SKY_AUDIO_TUNING_BANDS = Object.freeze([
  'level',
  'bass',
  'highs',
  'transient',
]);

/** Identity tuning: the production response, with every band at full scale. */
export const SKY_AUDIO_TUNING_DEFAULT = Object.freeze({
  level: 1,
  bass: 1,
  highs: 1,
  transient: 1,
});

function clamp01(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/**
 * Merges a partial tuning patch over a base and clamps every band to
 * `0…1`. Unknown keys and non-numeric values are ignored, so a slider or an
 * agent can never turn a hook into `NaN`.
 *
 * @param {object} [patch]
 * @param {{ level?: number, bass?: number, highs?: number, transient?: number }} [base]
 * @returns {{ level: number, bass: number, highs: number, transient: number }}
 */
export function normalizeTuning(patch, base = SKY_AUDIO_TUNING_DEFAULT) {
  const next = { ...base };
  if (patch && typeof patch === 'object') {
    for (const band of SKY_AUDIO_TUNING_BANDS) {
      if (Number.isFinite(patch[band])) next[band] = clamp01(patch[band]);
    }
  }
  return next;
}

function format(value) {
  return clamp01(value).toFixed(3);
}

/**
 * Writes the four clamped custom properties on the finale. A tuning patch
 * scales each band before clamping; the default identity tuning is exactly the
 * production response. Returns whether the element can accept them; a missing
 * element, or one without a style object, is a no-op.
 *
 * @param {HTMLElement | null | undefined} element
 * @param {{ level?: number, bass?: number, highs?: number, transient?: number }} [envelope]
 * @param {{ level?: number, bass?: number, highs?: number, transient?: number }} [tuning]
 * @returns {boolean}
 */
export function writeSkyAudioVariables(
  element,
  envelope = ZERO_ENVELOPE,
  tuning = SKY_AUDIO_TUNING_DEFAULT,
) {
  if (!element || typeof element.style?.setProperty !== 'function') return false;
  const scale = normalizeTuning(tuning);
  let wrote = false;
  for (const [band, variable] of Object.entries(SKY_AUDIO_VARIABLES)) {
    try {
      element.style.setProperty(variable, format(envelope?.[band] * scale[band]));
      wrote = true;
    } catch {
      // An element that refuses one property still rests on the CSS default;
      // the remaining properties can still be written.
    }
  }
  return wrote;
}

/**
 * Removes the four custom properties, returning the scene to its authored
 * resting state. Safe when nothing was written.
 *
 * @param {HTMLElement | null | undefined} element
 * @returns {boolean}
 */
export function clearSkyAudioVariables(element) {
  if (!element || typeof element.style?.removeProperty !== 'function') return false;
  let cleared = false;
  for (const variable of Object.values(SKY_AUDIO_VARIABLES)) {
    try {
      element.style.removeProperty(variable);
      cleared = true;
    } catch {
      // A style object that refuses removal leaves no worse state than before.
    }
  }
  return cleared;
}

function defaultScheduleFrame(callback) {
  if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
    return 0;
  }
  return window.requestAnimationFrame(callback);
}

function defaultCancelFrame(frame) {
  if (
    typeof window !== 'undefined' &&
    typeof window.cancelAnimationFrame === 'function'
  ) {
    window.cancelAnimationFrame(frame);
  }
}

function now() {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

/**
 * Creates the one-frame-at-a-time scene lifecycle.
 *
 * `start()` is idempotent and creates the existing shared reactive object only
 * once. Every frame reads its envelope, writes the four CSS properties and
 * schedules the next frame. `stop()` is idempotent: it cancels the pending
 * frame, disposes the reactive object and removes the four properties.
 *
 * Reduced motion never creates a reactive object or starts a frame loop; the
 * authored resting artwork remains and no sound is analysed. A missing or
 * throwing analyser and an unavailable scheduler also leave that resting scene
 * without surfacing an error.
 *
 * `setTuning()` merges a partial band patch over the live multipliers and
 * clamps it; it never restarts the loop or the reactive object, so a slider
 * changes the response between frames.
 *
 * @param {{
 *   element?: HTMLElement | null,
 *   reducedMotion?: boolean,
 *   tuning?: { level?: number, bass?: number, highs?: number, transient?: number },
 *   createReactive?: (options?: object) => { update?: (delta?: number) => object, dispose?: () => void },
 *   scheduleFrame?: (callback: (time: number) => void) => number,
 *   cancelFrame?: (frame: number) => void,
 * }} [options]
 * @returns {{
 *   start: () => void,
 *   stop: () => void,
 *   dispose: () => void,
 *   setTuning: (patch?: object) => object,
 * }}
 */
export function createSkyAudioScene({
  element = null,
  reducedMotion = false,
  tuning = SKY_AUDIO_TUNING_DEFAULT,
  createReactive = createAudioReactive,
  scheduleFrame = defaultScheduleFrame,
  cancelFrame = defaultCancelFrame,
} = {}) {
  let reactive = null;
  let frame = 0;
  let running = false;
  let last = 0;
  let multipliers = normalizeTuning(tuning);

  const stop = () => {
    if (!running && !reactive && !frame) {
      clearSkyAudioVariables(element);
      return;
    }
    running = false;
    if (frame) {
      try {
        cancelFrame?.(frame);
      } catch {
        // The scheduler may already have cancelled the frame.
      }
    }
    frame = 0;
    try {
      reactive?.dispose?.();
    } catch {
      // A reactive object that cannot dispose is dropped here.
    }
    reactive = null;
    clearSkyAudioVariables(element);
  };

  const tick = () => {
    if (!running) return;
    const current = now();
    const delta = last > 0 ? Math.min(0.25, Math.max(0, (current - last) / 1000)) : 1 / 60;
    last = current;

    let envelope = ZERO_ENVELOPE;
    try {
      envelope = reactive?.update?.(delta) ?? ZERO_ENVELOPE;
    } catch {
      envelope = ZERO_ENVELOPE;
    }
    writeSkyAudioVariables(element, envelope, multipliers);

    try {
      frame = scheduleFrame(tick);
    } catch {
      running = false;
      frame = 0;
    }
  };

  const start = () => {
    if (running) return;
    if (
      !element ||
      reducedMotion ||
      typeof createReactive !== 'function' ||
      typeof scheduleFrame !== 'function'
    ) {
      clearSkyAudioVariables(element);
      return;
    }

    try {
      reactive = createReactive({ reducedMotion: false });
    } catch {
      reactive = null;
    }
    if (!reactive || typeof reactive.update !== 'function') {
      try {
        reactive?.dispose?.();
      } catch {
        // A factory that cannot be used is dropped below.
      }
      reactive = null;
      clearSkyAudioVariables(element);
      return;
    }

    running = true;
    last = 0;
    try {
      frame = scheduleFrame(tick);
    } catch {
      running = false;
      frame = 0;
      try {
        reactive?.dispose?.();
      } catch {
        // The failed scene is dropped below.
      }
      reactive = null;
      clearSkyAudioVariables(element);
    }
  };

  return {
    start,
    stop,
    dispose: stop,
    setTuning(patch) {
      multipliers = normalizeTuning(patch, multipliers);
      return { ...multipliers };
    },
  };
}
