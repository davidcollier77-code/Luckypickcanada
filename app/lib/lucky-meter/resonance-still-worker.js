/**
 * Dedicated Web Worker for the Resonance Card still render.
 *
 * The production Three.js scene and the WebGL → bitmap readback are the
 * expensive part of card preparation. Running them on an OffscreenCanvas in
 * this worker keeps the page's main thread free for the dialog, Cancel/Close
 * and navigation while the real instrument renders. The worker reuses the
 * existing `createLuckyMeterScene` still mode and the shared graphics runtime;
 * it is not a second renderer. Canvas 2D chrome composition, PNG encoding,
 * preview decoding and sharing stay on the main thread.
 *
 * Protocol (one render request per worker):
 *   main → worker: { type: 'render', width, height, quality, still, artwork, state }
 *   worker → main: { type: 'stage', stage }                     progress only
 *                  { type: 'done', bitmap, timings }            transfer list: [bitmap]
 *                  { type: 'error', code, message, detail }    existing card error codes
 */

import { createLuckyMeterScene } from './meter-scene';

class WorkerCardError extends Error {
  constructor(code, message, cause) {
    super(message);
    this.name = 'WorkerCardError';
    this.code = code;
    this.detail = workerErrorDetail(cause);
  }
}

function workerErrorDetail(error) {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string' && error) return error;
  return error == null ? '' : String(error);
}

function now() {
  return typeof performance !== 'undefined' &&
    typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function postStage(stage) {
  try {
    self.postMessage({ type: 'stage', stage });
  } catch {
    // Progress is diagnostic only; a closed port must not fail the render.
  }
}

function errorPayload(error) {
  if (error instanceof WorkerCardError) {
    return {
      type: 'error',
      code: error.code,
      message: error.message,
      detail: error.detail,
    };
  }
  return {
    type: 'error',
    code: 'scene-create-failed',
    message: 'The production Lucky Meter scene could not be created.',
    detail: workerErrorDetail(error),
  };
}

self.onmessage = async (event) => {
  const message = event && event.data;
  if (!message || message.type !== 'render') return;

  const startedAt = now();
  const width = Number.isFinite(message.width) ? message.width : 1200;
  const height = Number.isFinite(message.height) ? message.height : 1500;
  const still = { ...(message.still || {}), width, height };
  const timings = {};
  let scene = null;
  let bitmap = null;
  let bitmapSent = false;
  let frameError = null;
  let contextLost = false;
  let unavailable = false;

  const contextLostError = () =>
    new WorkerCardError(
      'context-lost',
      'The production Lucky Meter scene lost its graphics context.',
    );

  const disposeScene = () => {
    if (!scene) return;
    const owned = scene;
    scene = null;
    try {
      owned.dispose?.();
    } catch {
      // Teardown is best effort; the render already has its pixels or failed.
    }
  };

  try {
    const canvas = new OffscreenCanvas(width, height);
    postStage('scene');
    const sceneStartedAt = now();
    scene = await createLuckyMeterScene({
      canvas,
      artwork: message.artwork || null,
      quality: message.quality,
      reducedMotion: false,
      still,
      onUnavailable: () => {
        unavailable = true;
      },
      onError: (error) => {
        frameError = error;
      },
      onContextLost: () => {
        contextLost = true;
      },
    });
    timings.sceneCreateMs = now() - sceneStartedAt;
    if (contextLost) throw contextLostError();
    if (!scene || unavailable) {
      throw new WorkerCardError(
        'webgl-unavailable',
        'The production Lucky Meter scene is unavailable on this device.',
      );
    }

    postStage('artwork');
    const artworkStartedAt = now();
    const artworkReady =
      typeof scene.whenArtworkReady === 'function'
        ? scene.whenArtworkReady()
        : Promise.resolve();
    await Promise.resolve(artworkReady).catch(() => {});
    timings.artworkReadyMs = now() - artworkStartedAt;
    if (contextLost) throw contextLostError();

    try {
      scene.setState(message.state || {});
    } catch (error) {
      if (contextLost) throw contextLostError();
      throw new WorkerCardError(
        'render-failed',
        'The production Lucky Meter scene could not apply the card state.',
        error,
      );
    }

    postStage('render');
    const renderStartedAt = now();
    let rendered = false;
    try {
      rendered =
        typeof scene.renderSettledFrame === 'function'
          ? scene.renderSettledFrame()
          : false;
    } catch (error) {
      if (contextLost) throw contextLostError();
      throw new WorkerCardError(
        'render-failed',
        'The production Lucky Meter scene could not render the card still.',
        error,
      );
    }
    timings.renderMs = now() - renderStartedAt;
    if (contextLost) throw contextLostError();
    if (!rendered) {
      throw new WorkerCardError(
        'render-failed',
        'The production Lucky Meter scene could not render the card still.',
        frameError,
      );
    }
    if (contextLost) throw contextLostError();

    postStage('readback');
    const readbackStartedAt = now();
    try {
      bitmap = canvas.transferToImageBitmap();
    } catch (error) {
      throw new WorkerCardError(
        'compose-failed',
        'The rendered Lucky Meter still could not be added to the card.',
        error,
      );
    }
    timings.readbackMs = now() - readbackStartedAt;
    if (contextLost) throw contextLostError();
    if (!bitmap || bitmap.width <= 0 || bitmap.height <= 0) {
      throw new WorkerCardError(
        'compose-failed',
        'The rendered Lucky Meter still could not be added to the card.',
      );
    }
    timings.totalMs = now() - startedAt;

    // Release the WebGL scene before the result is handed back so the worker
    // never owns an undisposed context when the main thread terminates it.
    disposeScene();
    self.postMessage({ type: 'done', bitmap, timings }, [bitmap]);
    bitmapSent = true;
  } catch (error) {
    disposeScene();
    self.postMessage(errorPayload(error));
  } finally {
    disposeScene();
    if (bitmap && !bitmapSent) {
      try {
        bitmap.close?.();
      } catch {
        // A transferred or already-closed bitmap needs no release.
      }
    }
  }
};
