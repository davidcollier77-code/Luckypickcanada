/**
 * Waits for the Spark's italic display face before the sky-writing begins.
 *
 * The Spark is written in Playfair Display italic. When that face has not
 * finished loading, the browser draws a fallback glyph first and swaps it once
 * the real face arrives, which makes the first letters jump. The gate runs
 * inside the existing 1,300 ms Spark start delay, waits at most 1,200 ms, and
 * never rejects: a missing or failed face must not delay or cancel the finale.
 */

/** The exact family the sky-writing line declares in `app/globals.css`. */
export const SPARK_FONT_FAMILY = 'Playfair Display';

/**
 * There is no visible animation under reduced motion, so the face never has to
 * settle before the finished sentence is presented.
 */
export const SPARK_FONT_LOAD_MS = 1200;

/**
 * True when the Spark can start without waiting: reduced motion, a platform
 * without a font loader, or a face that is already loaded. The producer starts
 * synchronously in these cases so the finale is never delayed by a microtask
 * that a test or a fast browser does not need.
 */
export function canStartSparkNow({
  fonts = typeof document !== 'undefined' ? document.fonts : null,
  family = SPARK_FONT_FAMILY,
  reducedMotion = false,
} = {}) {
  if (reducedMotion) return true;
  if (!fonts || typeof fonts.load !== 'function') return true;
  try {
    return typeof fonts.check === 'function' && fonts.check(`italic 600 16px "${family}"`);
  } catch {
    return false;
  }
}

/**
 * Resolves once the Spark face is ready, has failed, or the bounded wait ends.
 * The promise never rejects and never waits longer than `timeoutMs`.
 *
 * @param {{
 *   fonts?: FontFaceSet | null,
 *   family?: string,
 *   timeoutMs?: number,
 *   reducedMotion?: boolean,
 * }} [options]
 * @returns {Promise<{ ready: boolean, reason: string }>}
 */
export function waitForSparkFont({
  fonts = typeof document !== 'undefined' ? document.fonts : null,
  family = SPARK_FONT_FAMILY,
  timeoutMs = SPARK_FONT_LOAD_MS,
  reducedMotion = false,
} = {}) {
  if (reducedMotion) return Promise.resolve({ ready: false, reason: 'reduced-motion' });
  if (!fonts || typeof fonts.load !== 'function') {
    return Promise.resolve({ ready: false, reason: 'unsupported' });
  }

  const descriptor = `italic 600 16px "${family}"`;

  try {
    if (typeof fonts.check === 'function' && fonts.check(descriptor)) {
      return Promise.resolve({ ready: true, reason: 'loaded' });
    }
  } catch {
    // A broken FontFaceSet check still falls through to the bounded load.
  }

  const boundedTimeout = Number.isFinite(timeoutMs)
    ? Math.max(0, Math.min(5000, timeoutMs))
    : SPARK_FONT_LOAD_MS;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(
      () => finish({ ready: false, reason: 'timeout' }),
      boundedTimeout,
    );

    try {
      Promise.resolve(fonts.load(descriptor)).then(
        () => finish({ ready: true, reason: 'loaded' }),
        () => finish({ ready: false, reason: 'load-failed' }),
      );
    } catch {
      finish({ ready: false, reason: 'load-failed' });
    }
  });
}
