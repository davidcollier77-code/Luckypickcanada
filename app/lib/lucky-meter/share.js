/**
 * Sharing for the Daily Resonance result.
 *
 * Native sharing is always preferred. On a device that accepts the generated
 * Resonance Card PNG, the native sheet receives the image file with the same
 * title, share text and URL. A cancelled share sheet is a deliberate user
 * action, so it never falls through to the clipboard. The clipboard is used
 * only when native sharing is unavailable or actually fails.
 */
import {
  ENTERTAINMENT_DISCLAIMER,
  LUCKY_COLOUR_LABEL,
  LUCKY_NUMBER_LABEL,
  SHARE_TITLE,
  SHARE_URL,
} from './config';

export function buildShareText(result) {
  if (!result) return '';
  // The Lucky Number is independent of the percentage, so it always reads as
  // one number rather than a set.
  const number = Number.isInteger(result.luckyNumber)
    ? `${result.luckyNumber}`
    : '';
  const spark = result.spark?.message ? `“${result.spark.message}”` : '';
  const colour = result.colour?.name
    ? `${result.colour.name} (${result.colour.hex || ''})`
    : '';

  return [
    `My Daily Resonance is ${result.percentage}% — ${result.tier?.label || ''}.`,
    `Today's event: ${result.event?.name || ''}`,
    number ? `${LUCKY_NUMBER_LABEL}: ${number}` : '',
    colour ? `${LUCKY_COLOUR_LABEL}: ${colour}` : '',
    spark ? `Little Spark: ${spark}` : '',
    `Discover yours at ${SHARE_URL}`,
    ENTERTAINMENT_DISCLAIMER,
  ]
    .filter(Boolean)
    .join('\n');
}

export function isShareCancellation(error) {
  if (!error) return false;
  return error.name === 'AbortError';
}

/**
 * True only when the browser explicitly accepts this exact image file.
 * Missing, false or throwing `canShare` means file sharing is unsupported.
 */
export function canShareImageFile(file, navigatorObject) {
  if (!file) return false;
  const nav =
    navigatorObject || (typeof navigator !== 'undefined' ? navigator : null);
  if (!nav || typeof nav.canShare !== 'function') return false;
  try {
    return nav.canShare({ files: [file] }) === true;
  } catch {
    return false;
  }
}

function resolveNavigator(options) {
  return (
    options?.navigator || (typeof navigator !== 'undefined' ? navigator : null)
  );
}

/**
 * Copies the existing share text to the clipboard.
 *
 * @param {object} result Complete daily result.
 * @param {{ navigator?: Navigator, text?: string }} [options]
 * @returns {Promise<{ method: 'clipboard' | 'none', status: 'copied' | 'failed' }>}
 */
export async function copyShareText(result, options = {}) {
  const text = options.text || buildShareText(result);
  if (!text) return { method: 'none', status: 'failed' };
  const navigatorObject = resolveNavigator(options);
  const clipboard = navigatorObject?.clipboard;
  if (clipboard && typeof clipboard.writeText === 'function') {
    try {
      await clipboard.writeText(text);
      return { method: 'clipboard', status: 'copied' };
    } catch {
      return { method: 'clipboard', status: 'failed' };
    }
  }
  return { method: 'none', status: 'failed' };
}

/**
 * Attempts the native share sheet, then the clipboard when appropriate.
 *
 * @param {object} result Complete daily result.
 * @param {{ navigator?: Navigator, text?: string, imageFile?: File|Blob }} [options]
 * @returns {Promise<{ method: 'native' | 'clipboard' | 'none', status: 'shared' | 'cancelled' | 'copied' | 'failed' }>}
 */
export async function shareDailyResult(result, options = {}) {
  const text = options.text || buildShareText(result);
  const navigatorObject = resolveNavigator(options);

  if (!text) return { method: 'none', status: 'failed' };

  const imageFile = options.imageFile || null;
  let attemptedFileShare = false;
  if (
    imageFile &&
    typeof navigatorObject?.share === 'function' &&
    canShareImageFile(imageFile, navigatorObject)
  ) {
    attemptedFileShare = true;
    try {
      await navigatorObject.share({
        files: [imageFile],
        title: SHARE_TITLE,
        text,
        url: SHARE_URL,
      });
      return { method: 'native', status: 'shared' };
    } catch (error) {
      if (isShareCancellation(error)) {
        return { method: 'native', status: 'cancelled' };
      }
      // A real image-share failure falls through to the clipboard.
    }
  }

  if (
    !attemptedFileShare &&
    navigatorObject &&
    typeof navigatorObject.share === 'function'
  ) {
    try {
      await navigatorObject.share({ title: SHARE_TITLE, text, url: SHARE_URL });
      return { method: 'native', status: 'shared' };
    } catch (error) {
      if (isShareCancellation(error)) {
        // The visitor closed the share sheet. Copying here would be surprising.
        return { method: 'native', status: 'cancelled' };
      }
      // A real failure (for example a missing share target) falls back.
    }
  }

  const clipboard = navigatorObject?.clipboard;
  if (clipboard && typeof clipboard.writeText === 'function') {
    try {
      await clipboard.writeText(text);
      return { method: 'clipboard', status: 'copied' };
    } catch {
      return { method: 'clipboard', status: 'failed' };
    }
  }

  return { method: 'none', status: 'failed' };
}

/**
 * Starts a browser download of the exact generated PNG file.
 *
 * @param {File|Blob} file
 * @param {{ documentObject?: Document, urlObject?: typeof URL,
 *   schedule?: (callback: () => void, delay: number) => unknown }} [options]
 * @returns {boolean}
 */
export function saveShareFile(file, options = {}) {
  if (!file) return false;
  const documentObject =
    options.documentObject ||
    (typeof document !== 'undefined' ? document : null);
  const urlObject =
    options.urlObject || (typeof URL !== 'undefined' ? URL : null);
  const schedule =
    options.schedule ||
    (typeof window !== 'undefined' && typeof window.setTimeout === 'function'
      ? window.setTimeout.bind(window)
      : setTimeout);
  if (!documentObject || !urlObject?.createObjectURL) return false;

  let objectUrl = null;
  let anchor = null;
  try {
    objectUrl = urlObject.createObjectURL(file);
    anchor = documentObject.createElement('a');
    anchor.href = objectUrl;
    anchor.download =
      typeof file.name === 'string' && file.name
        ? file.name
        : 'resonance-card.png';
    anchor.rel = 'noopener';
    anchor.style.display = 'none';
    documentObject.body.appendChild(anchor);
    anchor.click();
    return true;
  } catch {
    return false;
  } finally {
    try {
      anchor?.remove?.();
    } catch {
      // The anchor may already be detached with a closed document.
    }
    if (objectUrl) {
      schedule(() => {
        try {
          urlObject.revokeObjectURL?.(objectUrl);
        } catch {
          // The object URL may already be revoked by page teardown.
        }
      }, 1000);
    }
  }
}
