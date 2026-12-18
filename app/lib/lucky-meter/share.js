/**
 * Sharing for the Daily Resonance result.
 *
 * Native sharing is always preferred. On a device that confirms acceptance of
 * the generated Resonance Card PNG, the native sheet receives the image file
 * with the same title, share text and URL. Image sharing never falls through
 * to clipboard or text sharing: a cancelled share sheet is a deliberate user
 * action, and a failure is reported so the visitor can save the PNG or choose
 * Share as text explicitly. The text-only flow keeps its clipboard fallback.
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
 * True only when the browser exposes native sharing and explicitly accepts
 * this exact image file. Missing `share`, missing/false/throwing `canShare`
 * means file sharing is unsupported.
 */
export function canShareImageFile(file, navigatorObject) {
  if (!file) return false;
  const nav =
    navigatorObject || (typeof navigator !== 'undefined' ? navigator : null);
  if (
    !nav ||
    typeof nav.share !== 'function' ||
    typeof nav.canShare !== 'function'
  ) {
    return false;
  }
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

function previewAbortError(reason) {
  if (reason instanceof Error) return reason;
  try {
    return new DOMException(
      'The Resonance Card preview was cancelled.',
      'AbortError',
    );
  } catch {
    const error = new Error('The Resonance Card preview was cancelled.');
    error.name = 'AbortError';
    return error;
  }
}

/**
 * Decodes one generated PNG preview URL before it is shown as ready.
 *
 * @param {string} url Object URL for the generated PNG file.
 * @param {{
 *   ImageCtor?: typeof Image,
 *   expectedWidth?: number,
 *   expectedHeight?: number,
 *   timeoutMs?: number,
 *   signal?: AbortSignal,
 *   createError?: (message: string, cause?: unknown) => Error,
 * }} [options]
 * @returns {Promise<{ image: HTMLImageElement, width: number, height: number }>}
 */
export function decodePreviewImage(url, options = {}) {
  const ImageCtor = Object.prototype.hasOwnProperty.call(options, 'ImageCtor')
    ? options.ImageCtor
    : typeof Image !== 'undefined'
      ? Image
      : null;
  const expectedWidth = Number.isFinite(options.expectedWidth)
    ? options.expectedWidth
    : 0;
  const expectedHeight = Number.isFinite(options.expectedHeight)
    ? options.expectedHeight
    : 0;
  const timeoutMs = Number.isFinite(options.timeoutMs)
    ? Math.max(1, options.timeoutMs)
    : 15000;
  const signal = options.signal || null;
  const createError =
    options.createError ||
    ((message, cause) => {
      const error = new Error(message);
      error.name = 'PreviewDecodeError';
      if (cause !== undefined) error.cause = cause;
      return error;
    });

  return new Promise((resolve, reject) => {
    if (!url || typeof url !== 'string') {
      reject(createError('No card preview URL was created.'));
      return;
    }
    if (!ImageCtor) {
      reject(createError('Preview image decoding is unavailable.'));
      return;
    }
    if (signal?.aborted) {
      reject(previewAbortError(signal.reason));
      return;
    }

    let image;
    try {
      image = new ImageCtor();
    } catch (error) {
      reject(createError('The preview image could not be created.', error));
      return;
    }

    let settled = false;
    let timer = null;
    const cleanup = () => {
      if (timer) clearTimeout(timer);
      signal?.removeEventListener?.('abort', onAbort);
      try {
        image.onload = null;
        image.onerror = null;
      } catch {
        // The image may already be detached.
      }
    };
    const finish = (callback, value) => {
      if (settled) return;
      settled = true;
      cleanup();
      callback(value);
    };
    const fail = (message, cause) =>
      finish(reject, createError(message, cause));
    const onAbort = () => finish(reject, previewAbortError(signal?.reason));
    signal?.addEventListener?.('abort', onAbort, { once: true });
    timer = setTimeout(() => {
      fail('The preview image did not decode in time.');
    }, timeoutMs);

    const readDimensions = () => ({
      width: Number(image.naturalWidth ?? image.width ?? 0),
      height: Number(image.naturalHeight ?? image.height ?? 0),
    });
    const handleLoad = () => {
      try {
        if (settled) return;
        const { width, height } = readDimensions();
        if (expectedWidth && width !== expectedWidth) {
          fail(`The preview decoded at an unexpected width of ${width}px.`);
          return;
        }
        if (expectedHeight && height !== expectedHeight) {
          fail(`The preview decoded at an unexpected height of ${height}px.`);
          return;
        }
        finish(resolve, { image, width, height });
      } catch (error) {
        fail('The preview image could not be decoded.', error);
      }
    };

    // `decode()` is required before the preview is marked ready. The load
    // event is only a fallback for browsers without `decode()`; a load that
    // fires while decoding is pending must not bypass a later decode failure.
    const usesDecode = typeof image.decode === 'function';
    image.onerror = () =>
      fail('The preview image could not be decoded from its URL.');
    if (!usesDecode) {
      image.onload = handleLoad;
    }
    try {
      image.decoding = 'async';
      image.src = url;
    } catch (error) {
      fail('The preview image could not be loaded.', error);
      return;
    }

    if (usesDecode) {
      Promise.resolve()
        .then(() => image.decode())
        .then(() => {
          if (!settled) handleLoad();
        })
        .catch((error) => {
          if (!settled) {
            fail('The preview image could not be decoded from its URL.', error);
          }
        });
    }
  });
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
  if (imageFile) {
    if (
      typeof navigatorObject?.share !== 'function' ||
      !canShareImageFile(imageFile, navigatorObject)
    ) {
      return { method: 'none', status: 'failed', reason: 'unsupported' };
    }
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
      return {
        method: 'native',
        status: 'failed',
        reason: 'share-failed',
        error,
      };
    }
  }

  if (navigatorObject && typeof navigatorObject.share === 'function') {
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
