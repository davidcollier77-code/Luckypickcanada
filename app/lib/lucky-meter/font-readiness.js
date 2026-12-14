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
 * The family the page really renders, resolved from the Next.js font variable.
 *
 * `next/font` emits a generated family name and exposes it through
 * `--font-playfair`; asking for the literal "Playfair Display" would not warm
 * the emitted face. The first family in that variable is the real one.
 *
 * @param {{ root?: Element|null }} [options]
 * @returns {string}
 */
/**
 * The first family in a CSS font stack, without quotes.
 *
 * @param {string} value
 * @param {string} [fallback]
 * @returns {string}
 */
export function firstFontFamily(value, fallback = SPARK_FONT_FAMILY) {
  const first = String(value || '').split(',')[0]?.trim();
  return first ? first.replace(/^['"]|['"]$/g, '') : fallback;
}

export function resolveSparkFontFamily({
  root = typeof document !== 'undefined' ? document.documentElement : null,
} = {}) {
  if (!root) return SPARK_FONT_FAMILY;
  try {
    return firstFontFamily(getComputedStyle(root).getPropertyValue('--font-playfair'));
  } catch {
    return SPARK_FONT_FAMILY;
  }
}

/**
 * Loads the Spark's italic cut before the finale needs it.
 *
 * This is the entry warm-up, not the start gate: `canStartSparkNow` and
 * `waitForSparkFont` keep their existing behaviour and bounds. The promise
 * never rejects. A warm-up that cannot run or does not finish reports skipped,
 * so the hub never claims a face it did not load.
 *
 * @param {{
 *   fonts?: FontFaceSet | null,
 *   family?: string | null,
 *   timeoutMs?: number,
 * }} [options]
 * @returns {Promise<{ ready?: boolean, skipped?: boolean, reason: string }>}
 */
export function warmSparkFont({
  fonts = typeof document !== 'undefined' ? document.fonts : null,
  family = null,
  timeoutMs = SPARK_FONT_LOAD_MS,
} = {}) {
  if (!fonts || typeof fonts.load !== 'function') {
    return Promise.resolve({ skipped: true, reason: 'unsupported' });
  }

  const resolved = family || resolveSparkFontFamily();
  if (!resolved) {
    return Promise.resolve({ skipped: true, reason: 'family-unavailable' });
  }

  const descriptor = `italic 600 16px "${resolved}"`;

  try {
    if (typeof fonts.check === 'function' && fonts.check(descriptor)) {
      return Promise.resolve({ ready: true, reason: 'already-loaded' });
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
      () => finish({ skipped: true, reason: 'timeout' }),
      boundedTimeout,
    );

    try {
      Promise.resolve(fonts.load(descriptor)).then(
        (faces) => {
          // An empty load means no matching face; the page will fall back, so the
          // hub must not report a face that was never loaded.
          if (Array.isArray(faces) && faces.length === 0) {
            finish({ skipped: true, reason: 'no-matching-face' });
            return;
          }
          finish({ ready: true, reason: 'loaded' });
        },
        () => finish({ skipped: true, reason: 'load-failed' }),
      );
    } catch {
      finish({ skipped: true, reason: 'load-failed' });
    }
  });
}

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
