'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ARRIVAL_TIMING,
  createArrivalLeaves,
  fitArrivalLeaf,
  fitArrivalLeafState,
  getArrivalDurationMs,
  sampleArrivalLeaf,
  sampleArrivalWind,
} from '../app/lib/lucky-meter/arrival-leaves';
import {
  getCanvasPixelRatio,
  getRenderQuality,
  onVisibilityChange,
  prefersReducedMotion,
} from '../app/lib/graphics-capabilities';
import { createAdaptiveFrameLoop } from '../app/lib/adaptive-performance';

/**
 * The maple-leaf arrival.
 *
 * Thirty-four earth-toned maple leaves are already lying flat on an implied
 * surface around the meter base on the first frame the Lucky Meter appears.
 * No floor, pool, strip or horizon is drawn. The pile holds while the scene is
 * taken in; then one soft gust peels leaves up one by one and carries them
 * outward and upward out of frame. The canvas then removes itself, so the
 * introduction costs nothing once it is over and nothing runs while a visitor
 * reads the headline or presses Start.
 *
 * It is one canvas with depth-sorted, foreshortened leaves at a capped
 * backing-store ratio, no filter passes and no WebGL context. Each leaf carries
 * a tight contact shadow and a moonlit sheen, and perspective makes nearer
 * leaves slightly larger, so the pile reads as settled leaves rather than a
 * row of camera-facing cut-outs.
 *
 * The drawing is gated by the shared adaptive frame loop, so it paints at the
 * resolved cadence of the display instead of every vsync; the leaves move by
 * elapsed time, so their authored speed is unchanged. Under reduced motion the
 * leaves are drawn once at rest and never animate. The layer is decorative,
 * hidden from assistive technology and pointer-transparent.
 *
 * The readiness gate prepares and paints the resting pile while the layer is
 * still hidden. `onReady` fires after that first draw, and the introduction
 * clock starts only when the parent sets `active` and reveals the complete
 * meter and this canvas together.
 */
const ARRIVAL_LEAF_COUNT = 34;
const LEAF_PATH = 'M50 3 C52.5 10 55 14 59 16.5 C57.3 19.2 57.8 22.1 60.6 24.6 '
  + 'C62.6 20.8 66.1 18.4 70.6 18.2 C69.3 22.8 70.4 27.2 73.4 30.7 '
  + 'C69.4 32.5 66.6 35.6 64.7 39.5 C69.9 41.2 73.9 44.7 76.6 49.3 '
  + 'C71.4 51.8 67.4 55.9 64.9 60.9 C62.5 57.1 58.9 54.5 54.9 53.8 '
  + 'C54.6 61.3 56.6 68.6 60.6 75 L52.4 73.5 L50 88 L47.6 73.5 L39.4 75 '
  + 'C43.4 68.6 45.4 61.3 45.1 53.8 C41.1 54.5 37.5 57.1 35.1 60.9 '
  + 'C32.6 55.9 28.6 51.8 23.4 49.3 C26.1 44.7 30.1 41.2 35.3 39.5 '
  + 'C33.4 35.6 30.6 32.5 26.6 30.7 C29.6 27.2 30.7 22.8 29.4 18.2 '
  + 'C33.9 18.4 37.4 20.8 39.4 24.6 C42.2 22.1 42.7 19.2 41 16.5 '
  + 'C45 14 47.5 10 50 3 Z';

let cachedPath = null;

function getLeafPath() {
  if (cachedPath) return cachedPath;
  if (typeof Path2D === 'undefined') return null;
  cachedPath = new Path2D(LEAF_PATH);
  return cachedPath;
}

function rgb(albedo, factor = 1, towardWhite = 0) {
  const channels = Array.isArray(albedo) && albedo.length === 3 ? albedo : [0.8, 0.55, 0.2];
  return channels
    .map((channel) => {
      const value = Math.max(0, Math.min(1, channel));
      const lightened = value + (1 - value) * towardWhite;
      return Math.round(Math.max(0, Math.min(1, lightened * factor)) * 255);
    })
    .join(', ');
}

/**
 * Shared gradients, keyed by context.
 *
 * A gradient stores its coordinates, and the canvas transforms those
 * coordinates with the current matrix at paint time. One gradient per colour,
 * per shadow radius and one sheen can therefore be painted under every leaf's
 * own translate/rotate/scale, instead of allocating three gradients for each
 * of the leaves on every frame.
 */
const GRADIENT_CACHE = new WeakMap();

function gradientCacheFor(ctx) {
  let cache = GRADIENT_CACHE.get(ctx);
  if (!cache) {
    cache = { fill: new Map(), shadow: new Map(), sheen: null };
    GRADIENT_CACHE.set(ctx, cache);
  }
  return cache;
}

function getFillGradient(ctx, albedo) {
  const cache = gradientCacheFor(ctx);
  const key = Array.isArray(albedo) ? albedo.join(',') : 'default';
  let gradient = cache.fill.get(key);
  if (!gradient) {
    gradient = ctx.createLinearGradient(18, 8, 82, 96);
    gradient.addColorStop(0, `rgb(${rgb(albedo, 1.12, 0.26)})`);
    gradient.addColorStop(0.52, `rgb(${rgb(albedo, 0.92, 0.05)})`);
    gradient.addColorStop(1, `rgb(${rgb(albedo, 0.58, 0)})`);
    cache.fill.set(key, gradient);
  }
  return gradient;
}

function getSheenGradient(ctx) {
  const cache = gradientCacheFor(ctx);
  if (!cache.sheen) {
    cache.sheen = ctx.createLinearGradient(8, 4, 62, 70);
    cache.sheen.addColorStop(0, 'rgba(255, 246, 218, 0.18)');
    cache.sheen.addColorStop(0.55, 'rgba(255, 236, 190, 0.04)');
    cache.sheen.addColorStop(1, 'rgba(255, 236, 190, 0)');
  }
  return cache.sheen;
}

function getShadowGradient(ctx, radius) {
  const cache = gradientCacheFor(ctx);
  const key = radius.toFixed(2);
  let gradient = cache.shadow.get(key);
  if (!gradient) {
    gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    // A tight, dark occlusion directly under the blade. It is deliberately
    // faint: overlapping leaves accumulate contact shading without turning
    // into a visible floor, platform or blob.
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0.22)');
    gradient.addColorStop(0.58, 'rgba(0, 0, 0, 0.09)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    cache.shadow.set(key, gradient);
  }
  return gradient;
}

function drawLeaf(ctx, leaf, state, width, height) {
  const size = leaf.size;
  const x = state.x * width;
  const y = state.y * height;
  if (state.alpha <= 0.002) return;

  // Contact shadow: a small soft ellipse pressed against the implied plane
  // immediately beneath the leaf. It fades out as the leaf peels away, so it
  // never reads as a second shape or as a ground strip.
  const shadowAlpha = state.alpha * (state.shadowAlpha ?? 1);
  if (shadowAlpha > 0.004) {
    const radius = size * 0.32;
    ctx.save();
    ctx.globalAlpha = shadowAlpha;
    ctx.translate(x, y + size * 0.06);
    ctx.fillStyle = getShadowGradient(ctx, radius);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius, size * 0.072, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const path = getLeafPath();
  if (!path) return;

  const flatten = Number.isFinite(state.flatten) ? state.flatten : 0.58;
  ctx.save();
  ctx.globalAlpha = state.alpha;
  ctx.translate(x, y);
  // Foreshorten into the implied plane first, then apply the in-plane pose.
  // The blade reads as lying flat rather than facing the camera, and opens to
  // its full silhouette only as the breeze lifts and turns it.
  ctx.scale(1, flatten);
  ctx.rotate(state.rotation);
  ctx.scale((state.scaleX * size) / 100, (state.scaleY * size) / 100);
  ctx.translate(-50, -50);

  ctx.fillStyle = getFillGradient(ctx, leaf.colour.albedo);
  ctx.fill(path);

  // A narrow moonlit sheen across the upper-left half of the blade.
  ctx.save();
  ctx.clip(path);
  ctx.fillStyle = getSheenGradient(ctx);
  ctx.fillRect(0, 0, 100, 100);
  ctx.restore();

  // Dry veins, radiating from the stem.
  ctx.strokeStyle = `rgba(${rgb(leaf.colour.albedo, 0.38, 0)})`;
  ctx.lineWidth = 0.85;
  ctx.lineCap = 'round';
  const veins = [
    [50, 85, 50, 5],
    [50, 84, 70, 19],
    [50, 84, 30, 19],
    [50, 80, 75, 48],
    [50, 80, 25, 48],
    [50, 78, 63, 38],
    [50, 78, 37, 38],
    [50, 70, 42, 66],
    [50, 70, 58, 66],
  ];
  for (const [x1, y1, x2, y2] of veins) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) / 2 + 1.2, (y1 + y2) / 2, x2, y2);
    ctx.stroke();
  }

  // Edge and stem. The edge is darker than the blade, which is what stops the
  // small shapes reading as flat stickers.
  ctx.strokeStyle = `rgba(${rgb(leaf.colour.albedo, 0.42, 0)})`;
  ctx.lineWidth = 1.4;
  ctx.stroke(path);

  ctx.beginPath();
  ctx.moveTo(50, 86);
  ctx.quadraticCurveTo(49.2, 93, 50, 100);
  ctx.lineWidth = 2.1;
  ctx.stroke();

  ctx.restore();
}

function drawScene(ctx, leaves, elapsedMs, width, height) {
  ctx.clearRect(0, 0, width, height);
  if (!Array.isArray(leaves)) return;

  // No ground plane, pool, strip or horizon is painted: the background stays
  // pure night sky. The surface is implied only by the foreshortened resting
  // leaves, their depth/overlap and each leaf's tight contact shadow.
  const wind = sampleArrivalWind(elapsedMs);
  // The composition is already back-to-front; drawing in that order keeps the
  // mound's overlap stable while the leaves fall in and are lifted one by one.
  for (const leaf of leaves) {
    // Fit the resting origin against the current height first so a resize to a
    // short canvas still starts the lift from the visible resting pose.
    const fittedLeaf = fitArrivalLeaf(leaf, height);
    const state = sampleArrivalLeaf(fittedLeaf, elapsedMs, wind);
    if (state.visible) {
      // Keep the front row and its contact shadow inside the frame even during
      // the small flutter at the start of the lift.
      drawLeaf(ctx, fittedLeaf, fitArrivalLeafState(fittedLeaf, state, height), width, height);
    }
  }
}

export default function LuckyMeterArrivalLeaves({
  active = true,
  onCleared,
  onBreeze,
  onReady,
}) {
  const canvasRef = useRef(null);
  const [phase, setPhase] = useState('resting');
  const onClearedRef = useRef(onCleared);
  const onBreezeRef = useRef(onBreeze);
  const onReadyRef = useRef(onReady);
  const runtimeRef = useRef(null);
  onClearedRef.current = onCleared;
  onBreezeRef.current = onBreeze;
  onReadyRef.current = onReady;

  // The canvas is prepared and painted while the readiness gate still hides
  // it. The first visible frame is therefore the resting pile, and the
  // introduction clock does not start until `active` becomes true.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return undefined;

    const context = canvas.getContext('2d');
    if (!context) {
      // The stage must still be allowed to reveal; the parent's bounded leaf
      // wait is the fallback for a canvas that cannot draw at all.
      onReadyRef.current?.();
      return undefined;
    }

    const reducedMotion = prefersReducedMotion();
    let quality = null;
    try {
      quality = getRenderQuality();
    } catch {
      quality = null;
    }
    const ratio = getCanvasPixelRatio(quality?.maxPixelRatio);

    const leaves = createArrivalLeaves(Math.random, ARRIVAL_LEAF_COUNT, {
      width: window.innerWidth,
      height: window.innerHeight,
    });
    const duration = getArrivalDurationMs(leaves);
    let startedAt = 0;
    let elapsed = 0;
    let breezeAnnounced = false;
    let started = false;
    let cleared = false;
    let disposed = false;
    let size = { width: 1, height: 1 };
    let liftTimer = 0;
    let finishTimer = 0;
    let calmTimer = 0;
    let resizeTimer = 0;
    let stopVisibility = null;

    // The one shared frame scheduler. It owns the resolved cadence, so a 90 Hz
    // display paints the arrival at the plan's 45 FPS instead of every vsync
    // while the leaves move by elapsed time, exactly as authored.
    const loop = createAdaptiveFrameLoop();

    const finish = () => {
      if (disposed || cleared) return;
      cleared = true;
      loop.cancel();
      if (liftTimer) {
        window.clearTimeout(liftTimer);
        liftTimer = 0;
      }
      if (finishTimer) {
        window.clearTimeout(finishTimer);
        finishTimer = 0;
      }
      if (calmTimer) {
        window.clearTimeout(calmTimer);
        calmTimer = 0;
      }
      stopVisibility?.();
      stopVisibility = null;
      onClearedRef.current?.();
      setPhase('gone');
    };

    const resize = () => {
      const width = Math.max(1, canvas.clientWidth || window.innerWidth);
      const height = Math.max(1, canvas.clientHeight || window.innerHeight);
      size = { width, height };
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      drawScene(context, leaves, elapsed, width, height);
    };

    const frame = (stamp) => {
      if (disposed || cleared) return;
      const now = Number.isFinite(stamp) ? stamp : performance.now();
      elapsed = Math.max(0, now - startedAt);
      drawScene(context, leaves, elapsed, size.width, size.height);

      if (!breezeAnnounced && elapsed >= ARRIVAL_TIMING.restMs) {
        // The visual gust and its soundscape start on the same frame.
        breezeAnnounced = true;
        onBreezeRef.current?.();
      }

      if (elapsed >= duration) {
        // The resting scene and the breeze are over: the caller may now show
        // Start after its own short pause.
        finish();
      }
    };

    // A resize re-composes the same leaves at the new fractions instead of
    // stretching the old drawing.
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(resize, 120);
    };

    const start = () => {
      if (disposed || cleared || started) return;
      started = true;
      // Resume from the already-painted resting frame; the first visible frame
      // is never a blank canvas.
      startedAt = performance.now() - elapsed;
      setPhase('resting');

      if (reducedMotion) {
        // No animation means no animation frame will ever report completion,
        // and no breeze means no breeze soundscape either.
        calmTimer = window.setTimeout(finish, ARRIVAL_TIMING.restMs);
        return;
      }

      // A completion latch: a paused or throttled frame clock must never leave
      // Start hidden behind a canvas loop that will not run.
      finishTimer = window.setTimeout(finish, duration + 120);
      liftTimer = window.setTimeout(() => {
        if (!disposed && !cleared) setPhase('lifting');
      }, ARRIVAL_TIMING.restMs);

      stopVisibility = onVisibilityChange((visible) => {
        // Completion already cancelled the loop; a later visibility change must
        // not restart it against the detached canvas.
        if (disposed || cleared) return;
        if (visible) {
          // Resume from where the introduction stopped rather than jumping to
          // the end because the tab was hidden. The shared loop restarts on the
          // next request; its own estimator resets after the interruption.
          startedAt = performance.now() - elapsed;
          loop.request(frame);
        } else {
          loop.cancel();
        }
      });

      loop.request(frame);
    };

    const stop = () => {
      if (disposed || cleared) return;
      loop.cancel();
      if (liftTimer) {
        window.clearTimeout(liftTimer);
        liftTimer = 0;
      }
      if (finishTimer) {
        window.clearTimeout(finishTimer);
        finishTimer = 0;
      }
      if (calmTimer) {
        window.clearTimeout(calmTimer);
        calmTimer = 0;
      }
      stopVisibility?.();
      stopVisibility = null;
      started = false;
    };

    const dispose = () => {
      if (disposed) return;
      // Stop before marking disposed: stop() intentionally refuses to touch a
      // disposed runtime, so the timers and visibility listener must be
      // released first.
      stop();
      disposed = true;
      loop.dispose();
      window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', onResize);
    };

    resize();
    window.addEventListener('resize', onResize);
    // The resting pile is on the canvas before the gate can reveal it.
    onReadyRef.current?.();
    runtimeRef.current = { start, stop, dispose };

    return () => {
      runtimeRef.current = null;
      dispose();
    };
  }, []);

  useEffect(() => {
    if (!active) return undefined;
    const runtime = runtimeRef.current;
    if (!runtime) return undefined;
    runtime.start();
    return () => runtime.stop();
  }, [active]);

  if (phase === 'gone') return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="lucky-meter-arrival-leaves"
      data-phase={phase}
      data-leaf-count={ARRIVAL_LEAF_COUNT}
      className="lucky-meter-arrival-leaves pointer-events-none absolute inset-0 z-[22] h-full w-full"
    />
  );
}
