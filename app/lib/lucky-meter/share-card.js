/**
 * Resonance Card composition and PNG export.
 *
 * The instrument is always rendered by the production Three.js scene in its
 * opt-in still mode. This module owns only the Canvas 2D chrome around that
 * transparent still: the cosmic backdrop, gold frame, masthead, medallion
 * overlay, Little Spark, result plaques, footer and export. It never draws a
 * wheel, pointer, spout or vessel substitute.
 */

import { getChoreography, REVEAL_COMPLETE_MS } from './choreography';
import {
  CARD_REGIONS,
  CARD_TEXT_LIMITS,
  SHARE_CARD_HEIGHT,
  SHARE_CARD_WIDTH,
  fitColourName,
  fitLuckyNumber,
  fitPercentage,
  fitSingleLine,
  fitTier,
  fontSpecToCss,
  getShareCardFraming,
  wrapQuote,
} from './share-card-layout';
import {
  ResonanceCardError,
  buildResonanceCardModel,
} from './share-card-model';
import { leasePreparedResource, prepareResource } from '../resource-readiness';

export const RESONANCE_CARD_TIMEOUT_MS = 60000;
const ASSET_TIMEOUT_MS = 4000;
const FONT_TIMEOUT_MS = 5000;
const ARTWORK_TIMEOUT_MS = 4000;

const FONT_VARIABLE_NAMES = Object.freeze({
  cinzel: '--font-cinzel',
  playfair: '--font-playfair',
  manrope: '--font-manrope',
});

function abortError() {
  try {
    return new DOMException('The Resonance Card was cancelled.', 'AbortError');
  } catch {
    const error = new Error('The Resonance Card was cancelled.');
    error.name = 'AbortError';
    return error;
  }
}

function abortReason(signal) {
  if (signal?.reason instanceof Error) return signal.reason;
  return abortError();
}

function throwIfCancelled(signal, timedOut) {
  if (!signal?.aborted) return;
  if (signal.reason instanceof ResonanceCardError) throw signal.reason;
  if (timedOut) {
    throw new ResonanceCardError(
      'timeout',
      'The Resonance Card took too long to prepare.',
    );
  }
  throw abortError();
}

function raceAbort(promise, signal) {
  if (!signal) return Promise.resolve(promise);
  if (signal.aborted) return Promise.reject(abortReason(signal));
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(abortReason(signal));
    signal.addEventListener('abort', onAbort, { once: true });
    Promise.resolve(promise).then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener('abort', onAbort);
        reject(error);
      },
    );
  });
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function yieldToMain() {
  // A macrotask yield lets input, Cancel/Close clicks and a paint run between
  // bounded Canvas 2D sections; card rendering itself runs in the still worker.
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function withTimeout(promise, ms, code, message) {
  let timer = null;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(new ResonanceCardError(code, message));
    }, ms);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

/* ── Color helpers ─────────────────────────────────────────────────────── */

function parseHex(hex) {
  const match = /^#([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!match) return { r: 214, g: 161, b: 31 };
  const value = parseInt(match[1], 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

function mixHex(hex, target, amount) {
  const { r, g, b } = parseHex(hex);
  const t = Math.max(0, Math.min(1, amount));
  const mix = (channel, goal) => Math.round(channel + (goal - channel) * t);
  return `rgb(${mix(r, target[0])}, ${mix(g, target[1])}, ${mix(b, target[2])})`;
}

function hexToRgba(hex, alpha) {
  const { r, g, b } = parseHex(hex);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

function hashString(value) {
  let hash = 2166136261;
  const text = String(value ?? '');
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/* ── Path and text helpers ─────────────────────────────────────────────── */

function roundedRectPath(ctx, x, y, width, height, radius) {
  const r = Math.min(Math.max(0, radius || 0), width / 2, height / 2);
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, width, height, r);
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawDiamond(ctx, cx, cy, rx, ry = rx) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - ry);
  ctx.lineTo(cx + rx, cy);
  ctx.lineTo(cx, cy + ry);
  ctx.lineTo(cx - rx, cy);
  ctx.closePath();
}

function drawSparkle(ctx, cx, cy, radius, points = 4) {
  ctx.save();
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 2.6);
  glow.addColorStop(0, 'rgba(255, 231, 170, 0.5)');
  glow.addColorStop(0.35, 'rgba(255, 214, 140, 0.16)');
  glow.addColorStop(1, 'rgba(255, 214, 140, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f7dc9a';
  ctx.beginPath();
  const total = points * 2;
  for (let index = 0; index < total; index += 1) {
    const angle = (index / total) * Math.PI * 2 - Math.PI / 2;
    const distance = index % 2 === 0 ? radius : radius * 0.28;
    const px = cx + Math.cos(angle) * distance;
    const py = cy + Math.sin(angle) * distance;
    if (index === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function makeGradient(ctx, stops, start = [0, 0], end = [0, 1]) {
  const gradient = ctx.createLinearGradient(start[0], start[1], end[0], end[1]);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  return gradient;
}

const GOLD_TEXT_STOPS = Object.freeze([
  [0, '#fff9e8'],
  [0.34, '#f7df9f'],
  [0.68, '#dfb55d'],
  [1, '#b47d2c'],
]);

function goldTextGradient(ctx, baseline, size) {
  return makeGradient(
    ctx,
    GOLD_TEXT_STOPS,
    [0, baseline - size * 0.82],
    [0, baseline + size * 0.22],
  );
}

function rawTextWidth(ctx, text, spec, families) {
  const value = String(text ?? '');
  ctx.font = fontSpecToCss(spec, families);
  const tracking = Number(spec.tracking) || 0;
  if (tracking > 0) {
    let width = 0;
    for (const char of Array.from(value)) width += ctx.measureText(char).width;
    return width;
  }
  return ctx.measureText(value).width;
}

function createMeasure(ctx, families) {
  return (text, spec) => rawTextWidth(ctx, text, spec, families);
}

function drawText(ctx, text, x, baseline, spec, families, options = {}) {
  const value = String(text ?? '');
  const align = options.align || 'left';
  const tracking = Math.max(0, Number(spec.tracking) || 0);
  const chars = Array.from(value);
  const glyphWidths =
    tracking > 0
      ? chars.map((char) => {
          ctx.font = fontSpecToCss(spec, families);
          return ctx.measureText(char).width;
        })
      : null;
  const baseWidth = glyphWidths
    ? glyphWidths.reduce((sum, width) => sum + width, 0)
    : rawTextWidth(ctx, value, { ...spec, tracking: 0 }, families);
  const width = baseWidth + tracking * Math.max(0, chars.length - 1);
  let cursor =
    align === 'center' ? x - width / 2 : align === 'right' ? x - width : x;

  ctx.save();
  ctx.font = fontSpecToCss(spec, families);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = options.fill || '#f5d690';
  if (options.shadow !== false) {
    ctx.shadowColor = options.shadowColor || 'rgba(0, 0, 0, 0.62)';
    ctx.shadowBlur = options.shadowBlur ?? Math.max(2, spec.size * 0.08);
    ctx.shadowOffsetY = options.shadowOffsetY ?? Math.max(1, spec.size * 0.05);
  }
  if (tracking > 0) {
    for (let index = 0; index < chars.length; index += 1) {
      ctx.fillText(chars[index], cursor, baseline);
      cursor += glyphWidths[index] + tracking;
    }
  } else {
    ctx.fillText(value, cursor, baseline);
  }
  ctx.restore();
  return width;
}

function drawHorizontalRule(ctx, x1, x2, y, alpha = 0.5) {
  const gradient = makeGradient(
    ctx,
    [
      [0, 'rgba(231, 197, 122, 0)'],
      [0.22, `rgba(231, 197, 122, ${alpha})`],
      [0.78, `rgba(231, 197, 122, ${alpha})`],
      [1, 'rgba(231, 197, 122, 0)'],
    ],
    [x1, y],
    [x2, y],
  );
  ctx.save();
  ctx.strokeStyle = gradient;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

/* ── Assets and fonts ──────────────────────────────────────────────────── */

function loadImageSource(src, timeoutMs = ASSET_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    if (typeof Image !== 'function') {
      reject(new Error('Image loading is unavailable.'));
      return;
    }
    const image = new Image();
    image.decoding = 'async';
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error(`Image timed out: ${src}`));
    }, timeoutMs);
    image.onload = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(image);
    };
    image.onerror = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(new Error(`Image failed: ${src}`));
    };
    image.src = src;
  });
}

function resolveFontFamilies() {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    throw new ResonanceCardError('fonts-unavailable', 'Fonts are unavailable.');
  }
  const styles = window.getComputedStyle(document.documentElement);
  const resolved = {};
  for (const [key, variable] of Object.entries(FONT_VARIABLE_NAMES)) {
    const value = styles.getPropertyValue(variable).trim();
    if (!value) {
      throw new ResonanceCardError(
        'fonts-unavailable',
        `The production font variable ${variable} is missing.`,
      );
    }
    // Next/font exposes the production face and its metric-matched local
    // fallback in the CSS variable (`'Cinzel', 'Cinzel Fallback'`). Load and
    // draw only the production face: asking the Font Loading API to load the
    // local fallback can reject on systems without that local font.
    const primary = value.split(',')[0].trim();
    if (!primary) {
      throw new ResonanceCardError(
        'fonts-unavailable',
        `The production font variable ${variable} is empty.`,
      );
    }
    resolved[key] = primary;
  }
  return resolved;
}

async function waitForProductionFonts(families) {
  if (typeof document === 'undefined' || !document.fonts) {
    throw new ResonanceCardError(
      'fonts-unavailable',
      'Font loading is unavailable.',
    );
  }
  const checks = [
    ['700 64px', families.cinzel],
    ['600 16px', families.cinzel],
    ['700 64px', families.playfair],
    ['italic 600 38px', families.playfair],
    ['500 13px', families.manrope],
    ['600 13px', families.manrope],
    ['700 13px', families.manrope],
    ['800 48px', families.manrope],
  ];
  try {
    await withTimeout(
      Promise.all(
        checks.map(([style, family]) =>
          document.fonts.load(`${style} ${family}`),
        ),
      ).then(() => document.fonts.ready),
      FONT_TIMEOUT_MS,
      'fonts-unavailable',
      'The production card fonts did not load in time.',
    );
  } catch (error) {
    if (error instanceof ResonanceCardError) throw error;
    throw new ResonanceCardError(
      'fonts-unavailable',
      'The production card fonts could not be loaded.',
      { cause: error },
    );
  }
  const missing = checks.filter(
    ([style, family]) => !document.fonts.check(`${style} ${family}`),
  );
  if (missing.length > 0) {
    throw new ResonanceCardError(
      'fonts-unavailable',
      'A production card font is not ready.',
    );
  }
}

/* ── Backdrop and chrome ───────────────────────────────────────────────── */

function drawCoverImage(ctx, image, x, y, width, height) {
  const imageWidth = image.naturalWidth || image.width;
  const imageHeight = image.naturalHeight || image.height;
  if (!imageWidth || !imageHeight) return;
  const scale = Math.max(width / imageWidth, height / imageHeight);
  const drawWidth = imageWidth * scale;
  const drawHeight = imageHeight * scale;
  ctx.drawImage(
    image,
    x + (width - drawWidth) / 2,
    y + (height - drawHeight) / 2,
    drawWidth,
    drawHeight,
  );
}

function drawBackdrop(ctx, model, assets) {
  ctx.save();
  ctx.fillStyle = makeGradient(
    ctx,
    [
      [0, '#0a1b2e'],
      [0.48, '#071827'],
      [1, '#02050a'],
    ],
    [0, 0],
    [0, SHARE_CARD_HEIGHT],
  );
  ctx.fillRect(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);

  if (assets.sky) {
    ctx.save();
    ctx.globalAlpha = 0.86;
    // Soften the photographic landscape into a deep cosmic field, matching the
    // approved card's night-sky treatment while keeping the real star texture.
    ctx.filter = 'blur(1.6px) saturate(1.12)';
    drawCoverImage(ctx, assets.sky, 0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);
    ctx.restore();
  }

  // Cosmic depth: a deep navy veil keeps the gold typography legible and the
  // instrument dominant, with a stronger fade behind the plaques and colophon.
  ctx.fillStyle = makeGradient(
    ctx,
    [
      [0, 'rgba(3, 9, 18, 0.8)'],
      [0.3, 'rgba(3, 9, 18, 0.76)'],
      [0.55, 'rgba(2, 7, 14, 0.8)'],
      [0.68, 'rgba(2, 6, 11, 0.9)'],
      [0.82, 'rgba(2, 5, 9, 0.95)'],
      [1, 'rgba(2, 5, 9, 0.98)'],
    ],
    [0, 0],
    [0, SHARE_CARD_HEIGHT],
  );
  ctx.fillRect(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);

  const nebula = ctx.createRadialGradient(600, 120, 20, 600, 120, 560);
  nebula.addColorStop(0, 'rgba(74, 112, 168, 0.2)');
  nebula.addColorStop(0.5, 'rgba(52, 86, 138, 0.08)');
  nebula.addColorStop(1, 'rgba(52, 86, 138, 0)');
  ctx.fillStyle = nebula;
  ctx.fillRect(0, 0, SHARE_CARD_WIDTH, 760);

  const seasonGlow = ctx.createRadialGradient(300, 360, 30, 300, 360, 620);
  seasonGlow.addColorStop(0, hexToRgba(model.ambient.season, 0.16));
  seasonGlow.addColorStop(0.5, hexToRgba(model.ambient.season, 0.05));
  seasonGlow.addColorStop(1, hexToRgba(model.ambient.season, 0));
  ctx.fillStyle = seasonGlow;
  ctx.fillRect(0, 0, SHARE_CARD_WIDTH, 1050);

  const colourGlow = ctx.createRadialGradient(865, 610, 24, 865, 610, 520);
  colourGlow.addColorStop(0, hexToRgba(model.ambient.colour, 0.13));
  colourGlow.addColorStop(0.5, hexToRgba(model.ambient.colour, 0.04));
  colourGlow.addColorStop(1, hexToRgba(model.ambient.colour, 0));
  ctx.fillStyle = colourGlow;
  ctx.fillRect(300, 60, 900, 1000);

  const bannerGlow = ctx.createRadialGradient(600, 220, 20, 600, 220, 420);
  bannerGlow.addColorStop(0, 'rgba(255, 220, 155, 0.12)');
  bannerGlow.addColorStop(0.55, 'rgba(255, 205, 130, 0.04)');
  bannerGlow.addColorStop(1, 'rgba(255, 205, 130, 0)');
  ctx.fillStyle = bannerGlow;
  ctx.fillRect(120, 0, 960, 720);

  const vignette = ctx.createRadialGradient(600, 690, 340, 600, 690, 940);
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(0.62, 'rgba(0, 0, 0, 0.16)');
  vignette.addColorStop(1, 'rgba(0, 0, 0, 0.52)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);

  // A quiet dark band behind the Little Spark keeps the italic quote legible
  // over the photographic sky without creating a visible panel edge.
  ctx.fillStyle = makeGradient(
    ctx,
    [
      [0, 'rgba(2, 5, 9, 0)'],
      [0.35, 'rgba(2, 5, 9, 0.32)'],
      [0.72, 'rgba(2, 5, 9, 0.56)'],
      [1, 'rgba(2, 5, 9, 0.42)'],
    ],
    [0, 730],
    [0, 992],
  );
  ctx.fillRect(0, 730, SHARE_CARD_WIDTH, 262);

  // A handful of deterministic 4-point stars outside the instrument silhouette.
  const stars = [
    [184, 334, 8, 0.85],
    [1010, 306, 10, 0.78],
    [148, 612, 6, 0.62],
    [1058, 574, 7, 0.56],
    [1018, 748, 5, 0.5],
    [218, 782, 5, 0.44],
    [92, 964, 4, 0.4],
    [1112, 948, 4, 0.4],
    [948, 880, 4, 0.34],
  ];
  for (const [x, y, radius, alpha] of stars) {
    ctx.save();
    ctx.globalAlpha = alpha;
    drawSparkle(ctx, x, y, radius, 4);
    ctx.restore();
  }
  ctx.restore();
}

function drawCornerOrnament(ctx, x, y, scaleX, scaleY) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scaleX, scaleY);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const gold = makeGradient(
    ctx,
    [
      [0, '#f7df9d'],
      [0.5, '#c6943f'],
      [1, '#8e6320'],
    ],
    [0, 0],
    [52, 52],
  );
  ctx.strokeStyle = gold;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(4, 42);
  ctx.lineTo(4, 16);
  ctx.quadraticCurveTo(4, 4, 16, 4);
  ctx.lineTo(42, 4);
  ctx.stroke();

  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(248, 220, 159, 0.72)';
  ctx.beginPath();
  ctx.moveTo(14, 34);
  ctx.lineTo(14, 21);
  ctx.quadraticCurveTo(14, 14, 21, 14);
  ctx.lineTo(34, 14);
  ctx.stroke();

  ctx.fillStyle = '#e8c171';
  drawDiamond(ctx, 25, 25, 4.2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 239, 187, 0.75)';
  ctx.beginPath();
  ctx.arc(25, 25, 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFrame(ctx) {
  const outer = CARD_REGIONS.frameOuter;
  const inner = CARD_REGIONS.frameInner;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 4;
  roundedRectPath(
    ctx,
    outer.x,
    outer.y,
    outer.width,
    outer.height,
    outer.radius,
  );
  ctx.strokeStyle = makeGradient(
    ctx,
    [
      [0, '#7b551b'],
      [0.18, '#f4d48b'],
      [0.4, '#b98633'],
      [0.62, '#fff0b7'],
      [0.82, '#9d6c25'],
      [1, '#e7c274'],
    ],
    [outer.x, outer.y],
    [outer.x + outer.width, outer.y + outer.height],
  );
  ctx.lineWidth = 4.6;
  ctx.stroke();
  ctx.restore();

  ctx.save();
  roundedRectPath(
    ctx,
    outer.x,
    outer.y,
    outer.width,
    outer.height,
    outer.radius,
  );
  ctx.strokeStyle = 'rgba(255, 239, 190, 0.3)';
  ctx.lineWidth = 1;
  ctx.stroke();

  roundedRectPath(
    ctx,
    inner.x,
    inner.y,
    inner.width,
    inner.height,
    inner.radius,
  );
  ctx.strokeStyle = 'rgba(236, 200, 124, 0.58)';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.restore();

  // Small ornaments inside each outer corner.
  drawCornerOrnament(ctx, 55, 55, 1, 1);
  drawCornerOrnament(ctx, 1145, 55, -1, 1);
  drawCornerOrnament(ctx, 55, 1445, 1, -1);
  drawCornerOrnament(ctx, 1145, 1445, -1, -1);
}

function drawSealFallback(ctx, cx, cy, radius) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();
  const background = ctx.createRadialGradient(cx, cy, 2, cx, cy, radius);
  background.addColorStop(0, '#1a2c20');
  background.addColorStop(1, '#070d09');
  ctx.fillStyle = background;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  const scale = radius / 34;
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#c9302c';
  ctx.beginPath();
  const leaf = [
    [0, -23],
    [4, -12],
    [12, -18],
    [9, -7],
    [20, -4],
    [11, 2],
    [16, 13],
    [5, 8],
    [2, 20],
    [0, 17],
    [-2, 20],
    [-5, 8],
    [-16, 13],
    [-11, 2],
    [-20, -4],
    [-9, -7],
    [-12, -18],
    [-4, -12],
  ];
  leaf.forEach(([x, y], index) => {
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3b9a58';
  ctx.beginPath();
  ctx.arc(0, 1, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSeal(ctx, image, cx, cy, radius) {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ctx.shadowBlur = Math.max(6, radius * 0.35);
  ctx.shadowOffsetY = Math.max(2, radius * 0.12);
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 1, 0, Math.PI * 2);
  ctx.fillStyle = '#070c0a';
  ctx.fill();
  ctx.restore();

  if (image) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 0.5, 0, Math.PI * 2);
    ctx.clip();
    const size = radius * 2;
    ctx.drawImage(image, cx - radius, cy - radius, size, size);
    ctx.restore();
  } else {
    drawSealFallback(ctx, cx, cy, radius);
  }

  ctx.save();
  ctx.strokeStyle = makeGradient(
    ctx,
    [
      [0, '#fff0b6'],
      [0.45, '#c89335'],
      [1, '#7f561d'],
    ],
    [cx - radius, cy - radius],
    [cx + radius, cy + radius],
  );
  ctx.lineWidth = Math.max(2, radius * 0.085);
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 238, 184, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 2.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawMasthead(ctx, model, layout, assets, families) {
  const sealImage = assets.seal;
  drawSeal(ctx, sealImage, 132, 107, 34);

  const brandFill = goldTextGradient(ctx, 101, layout.brand.size);
  drawText(
    ctx,
    'LUCKY PICK CANADA',
    180,
    101,
    {
      size: layout.brand.size,
      weight: 700,
      familyKey: 'cinzel',
      tracking: layout.brand.tracking,
    },
    families,
    { fill: brandFill, shadowBlur: 4, shadowOffsetY: 2 },
  );
  drawText(
    ctx,
    'DAILY RESONANCE',
    182,
    128,
    { size: 13, weight: 600, familyKey: 'manrope', tracking: 4.8 },
    families,
    {
      fill: 'rgba(244, 223, 181, 0.82)',
      shadowBlur: 2,
      shadowOffsetY: 1,
    },
  );

  const editionFill = goldTextGradient(ctx, 101, layout.seasonEdition.size);
  drawText(
    ctx,
    model.seasonEditionLabel,
    1100,
    101,
    {
      size: layout.seasonEdition.size,
      weight: 700,
      familyKey: 'cinzel',
      tracking: layout.seasonEdition.tracking,
    },
    families,
    { align: 'right', fill: editionFill, shadowBlur: 3, shadowOffsetY: 1 },
  );
  drawText(
    ctx,
    model.dateLabel,
    1100,
    128,
    {
      size: layout.dateLine.size,
      weight: 500,
      familyKey: 'manrope',
      tracking: layout.dateLine.tracking,
    },
    families,
    {
      align: 'right',
      fill: 'rgba(235, 212, 169, 0.9)',
      shadowBlur: 2,
      shadowOffsetY: 1,
    },
  );

  const ruleY = CARD_REGIONS.topRule.y;
  drawHorizontalRule(ctx, 100, 594, ruleY, 0.45);
  drawHorizontalRule(ctx, 606, 1100, ruleY, 0.45);
  ctx.save();
  ctx.fillStyle = '#e9c777';
  drawDiamond(ctx, 600, ruleY, 5, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 240, 194, 0.6)';
  ctx.lineWidth = 1;
  drawDiamond(ctx, 600, ruleY, 10, 11);
  ctx.stroke();
  ctx.restore();
}

/* ── Medallion, Spark, plaques and footer ──────────────────────────────── */

function drawMedallion(ctx, model, layout, families) {
  const cx = CARD_REGIONS.medallion.x;
  const cy = CARD_REGIONS.medallion.y;
  const radius = CARD_REGIONS.medallion.radius;

  ctx.save();
  const scrim = ctx.createRadialGradient(
    cx,
    cy,
    radius * 0.08,
    cx,
    cy,
    radius * 0.98,
  );
  scrim.addColorStop(0, 'rgba(3, 7, 12, 0.46)');
  scrim.addColorStop(0.58, 'rgba(3, 7, 12, 0.32)');
  scrim.addColorStop(0.86, 'rgba(3, 7, 12, 0.1)');
  scrim.addColorStop(1, 'rgba(3, 7, 12, 0)');
  ctx.fillStyle = scrim;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  drawText(
    ctx,
    model.labels.resonanceHeading,
    cx,
    cy - 34,
    { size: 11, weight: 700, familyKey: 'cinzel', tracking: 2.4 },
    families,
    {
      align: 'center',
      fill: 'rgba(244, 226, 188, 0.88)',
      shadowBlur: 2,
      shadowOffsetY: 1,
    },
  );

  const percentage = layout.percentage;
  const totalWidth = percentage.width;
  const startX = cx - totalWidth / 2;
  const baseline = cy + 3 + percentage.size * 0.34;
  const fill = goldTextGradient(ctx, baseline, percentage.size);
  drawText(
    ctx,
    String(model.percentage),
    startX,
    baseline,
    { size: percentage.size, weight: 700, familyKey: 'playfair' },
    families,
    { fill, shadowBlur: 5, shadowOffsetY: 2 },
  );
  drawText(
    ctx,
    '%',
    startX + percentage.numberWidth + percentage.gap,
    baseline - percentage.size * 0.24,
    { size: percentage.percentSize, weight: 700, familyKey: 'playfair' },
    families,
    { fill, shadowBlur: 3, shadowOffsetY: 1 },
  );

  drawText(
    ctx,
    model.tierLabel.toUpperCase(),
    cx,
    cy + 46,
    {
      size: layout.tier.size,
      weight: 700,
      familyKey: 'cinzel',
      tracking: layout.tier.tracking,
    },
    families,
    {
      align: 'center',
      fill: 'rgba(246, 222, 168, 0.96)',
      shadowBlur: 2,
      shadowOffsetY: 1,
    },
  );
}

function drawSpark(ctx, model, layout, families) {
  const labelY =
    layout.spark.lines.length > 1
      ? CARD_REGIONS.sparkLabelTwoLine.y
      : CARD_REGIONS.sparkLabelOneLine.y;

  const labelRuleY = labelY - 5;
  drawHorizontalRule(ctx, 350, 486, labelRuleY, 0.42);
  drawHorizontalRule(ctx, 714, 850, labelRuleY, 0.42);
  ctx.save();
  ctx.fillStyle = '#d8b165';
  drawDiamond(ctx, 494, labelRuleY, 2.4);
  ctx.fill();
  drawDiamond(ctx, 706, labelRuleY, 2.4);
  ctx.fill();
  ctx.restore();

  drawText(
    ctx,
    model.labels.sparkHeading,
    600,
    labelY,
    {
      size: 14,
      weight: 700,
      familyKey: 'cinzel',
      tracking: 5,
    },
    families,
    {
      align: 'center',
      fill: makeGradient(
        ctx,
        [
          [0, '#fff4d6'],
          [0.55, '#e8c37b'],
          [1, '#c49343'],
        ],
        [0, labelY - 12],
        [0, labelY + 3],
      ),
      shadowBlur: 2,
      shadowOffsetY: 1,
    },
  );

  const quote = layout.spark;
  const lines = quote.lines;
  const lineHeight = quote.lineHeight;
  const blockHeight = (lines.length - 1) * lineHeight + quote.size;
  const areaTop = CARD_REGIONS.sparkQuote.y;
  const areaBottom = CARD_REGIONS.sparkOrnament.y;
  const blockTop = areaTop + (areaBottom - areaTop - blockHeight) / 2;
  const quoteFill = makeGradient(
    ctx,
    [
      [0, '#fffaf0'],
      [0.45, '#f7e2b1'],
      [1, '#dcb56b'],
    ],
    [0, blockTop],
    [0, blockTop + blockHeight + quote.size * 0.2],
  );
  lines.forEach((line, index) => {
    const baseline = blockTop + quote.size * 0.82 + index * lineHeight;
    drawText(
      ctx,
      line,
      600,
      baseline,
      {
        size: quote.size,
        weight: 600,
        familyKey: 'playfair',
        style: 'italic',
      },
      families,
      {
        align: 'center',
        fill: quoteFill,
        shadowColor: 'rgba(0, 0, 0, 0.72)',
        shadowBlur: 6,
        shadowOffsetY: 2,
      },
    );
  });

  const ornamentY = CARD_REGIONS.sparkOrnament.y + 4;
  drawHorizontalRule(ctx, 468, 582, ornamentY, 0.48);
  drawHorizontalRule(ctx, 618, 732, ornamentY, 0.48);
  drawSparkle(ctx, 600, ornamentY, 6.5, 8);
  ctx.save();
  ctx.fillStyle = '#d1a85c';
  drawDiamond(ctx, 452, ornamentY, 2);
  ctx.fill();
  drawDiamond(ctx, 748, ornamentY, 2);
  ctx.fill();
  ctx.restore();
}

function drawPlaqueChrome(ctx, rect) {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.58)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  roundedRectPath(ctx, rect.x, rect.y, rect.width, rect.height, rect.radius);
  ctx.fillStyle = makeGradient(
    ctx,
    [
      [0, 'rgba(15, 21, 30, 0.97)'],
      [0.55, 'rgba(8, 12, 18, 0.98)'],
      [1, 'rgba(4, 7, 11, 0.99)'],
    ],
    [rect.x, rect.y],
    [rect.x, rect.y + rect.height],
  );
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundedRectPath(ctx, rect.x, rect.y, rect.width, rect.height, rect.radius);
  ctx.clip();
  const innerGlow = ctx.createRadialGradient(
    rect.x + rect.width * 0.35,
    rect.y + rect.height * 0.1,
    10,
    rect.x + rect.width * 0.35,
    rect.y + rect.height * 0.1,
    rect.width * 0.85,
  );
  innerGlow.addColorStop(0, 'rgba(255, 223, 160, 0.08)');
  innerGlow.addColorStop(1, 'rgba(255, 223, 160, 0)');
  ctx.fillStyle = innerGlow;
  ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
  ctx.restore();

  ctx.save();
  roundedRectPath(ctx, rect.x, rect.y, rect.width, rect.height, rect.radius);
  ctx.strokeStyle = makeGradient(
    ctx,
    [
      [0, '#f6da92'],
      [0.35, '#ca983e'],
      [0.7, '#8d6322'],
      [1, '#ddb568'],
    ],
    [rect.x, rect.y],
    [rect.x + rect.width, rect.y + rect.height],
  );
  ctx.lineWidth = 2.2;
  ctx.stroke();

  roundedRectPath(
    ctx,
    rect.x + 7,
    rect.y + 7,
    rect.width - 14,
    rect.height - 14,
    rect.radius - 5,
  );
  ctx.strokeStyle = 'rgba(244, 214, 148, 0.24)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.fillStyle = 'rgba(238, 208, 144, 0.72)';
  const dots = [
    [rect.x + 18, rect.y + 18],
    [rect.x + rect.width - 18, rect.y + 18],
    [rect.x + 18, rect.y + rect.height - 18],
    [rect.x + rect.width - 18, rect.y + rect.height - 18],
  ];
  for (const [x, y] of dots) {
    drawDiamond(ctx, x, y, 3.2);
    ctx.fill();
  }
  ctx.restore();
}

function drawColourSwatch(ctx, model) {
  const cx = CARD_REGIONS.swatch.x + CARD_REGIONS.swatch.radius;
  const cy = CARD_REGIONS.swatch.y + CARD_REGIONS.swatch.radius;
  const radius = CARD_REGIONS.swatch.radius;
  const texture = model.colour.texture || {};
  const grain = Math.max(0, Number(texture.grain) || 0);
  const sheen = Math.max(0, Number(texture.sheen) || 0);
  const highlight = Math.max(0, Number(texture.highlight) || 0);

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 7;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = model.colour.hex;
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  const body = ctx.createRadialGradient(
    cx - radius * 0.34,
    cy - radius * 0.4,
    radius * 0.08,
    cx,
    cy,
    radius * 1.08,
  );
  body.addColorStop(0, mixHex(model.colour.hex, [255, 255, 255], 0.42));
  body.addColorStop(0.42, model.colour.hex);
  body.addColorStop(0.82, mixHex(model.colour.hex, [0, 0, 0], 0.26));
  body.addColorStop(1, mixHex(model.colour.hex, [0, 0, 0], 0.52));
  ctx.fillStyle = body;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

  // Deterministic pigment grain driven by the stored finish.
  const random = seededRandom(
    hashString(`${model.colour.id}:${model.colour.hex}`),
  );
  const grainCount = Math.round(55 + grain * 180);
  for (let index = 0; index < grainCount; index += 1) {
    const angle = random() * Math.PI * 2;
    const distance = Math.sqrt(random()) * radius;
    const px = cx + Math.cos(angle) * distance;
    const py = cy + Math.sin(angle) * distance;
    const dot = 0.6 + random() * 1.4;
    const alpha = grain * (0.08 + random() * 0.32);
    ctx.fillStyle =
      random() > 0.5
        ? `rgba(255, 255, 255, ${alpha.toFixed(3)})`
        : `rgba(0, 0, 0, ${(alpha * 0.9).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(px, py, dot, 0, Math.PI * 2);
    ctx.fill();
  }

  // Satin sheen crescent.
  ctx.save();
  ctx.globalAlpha = 0.16 + sheen * 0.34;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.lineWidth = radius * 0.1;
  ctx.beginPath();
  ctx.arc(
    cx + radius * 0.08,
    cy + radius * 0.08,
    radius * 0.76,
    Math.PI * 0.95,
    Math.PI * 1.55,
  );
  ctx.stroke();
  ctx.restore();

  // Raised specular highlight at the upper-left shoulder.
  const spec = ctx.createRadialGradient(
    cx - radius * 0.3,
    cy - radius * 0.36,
    1,
    cx - radius * 0.3,
    cy - radius * 0.36,
    radius * 0.44,
  );
  spec.addColorStop(
    0,
    `rgba(255, 252, 240, ${Math.min(0.9, 0.25 + highlight * 1.1).toFixed(3)})`,
  );
  spec.addColorStop(
    0.45,
    `rgba(255, 248, 226, ${Math.min(0.5, 0.08 + highlight * 0.7).toFixed(3)})`,
  );
  spec.addColorStop(1, 'rgba(255, 248, 226, 0)');
  ctx.fillStyle = spec;
  ctx.beginPath();
  ctx.ellipse(
    cx - radius * 0.28,
    cy - radius * 0.34,
    radius * 0.48,
    radius * 0.34,
    -0.65,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = makeGradient(
    ctx,
    [
      [0, '#fff0b8'],
      [0.4, '#d3a348'],
      [0.75, '#8d6322'],
      [1, '#f0cd82'],
    ],
    [cx - radius, cy - radius],
    [cx + radius, cy + radius],
  );
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 0.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 242, 200, 0.48)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawPlaques(ctx, model, layout, families) {
  const left = CARD_REGIONS.plaqueLeft;
  const right = CARD_REGIONS.plaqueRight;
  drawPlaqueChrome(ctx, left);
  drawPlaqueChrome(ctx, right);

  const headingStyle = (size, tracking) => ({
    size,
    weight: 700,
    familyKey: 'cinzel',
    tracking,
  });
  const headingFill = makeGradient(
    ctx,
    [
      [0, '#fff1c9'],
      [0.55, '#e4ba68'],
      [1, '#b88637'],
    ],
    [0, 1002],
    [0, 1018],
  );
  const leftHeading = fitSingleLine(
    createMeasure(ctx, families),
    model.labels.colourHeading,
    {
      maxWidth: 420,
      maxSize: 16,
      minSize: 11,
      tracking: 4.2,
      minTracking: 1.4,
      weight: 700,
      familyKey: 'cinzel',
    },
  );
  drawText(
    ctx,
    model.labels.colourHeading,
    left.x + left.width / 2,
    1016,
    headingStyle(leftHeading.size, leftHeading.tracking),
    families,
    { align: 'center', fill: headingFill, shadowBlur: 2, shadowOffsetY: 1 },
  );
  const rightHeading = fitSingleLine(
    createMeasure(ctx, families),
    model.labels.numberHeading,
    {
      maxWidth: 420,
      maxSize: 16,
      minSize: 11,
      tracking: 4.2,
      minTracking: 1.4,
      weight: 700,
      familyKey: 'cinzel',
    },
  );
  drawText(
    ctx,
    model.labels.numberHeading,
    right.x + right.width / 2,
    1016,
    headingStyle(rightHeading.size, rightHeading.tracking),
    families,
    { align: 'center', fill: headingFill, shadowBlur: 2, shadowOffsetY: 1 },
  );

  drawColourSwatch(ctx, model);

  const colourFill = makeGradient(
    ctx,
    [
      [0, '#fff8e8'],
      [0.5, '#f4e0b6'],
      [1, '#dcb56e'],
    ],
    [0, 1062],
    [0, 1104],
  );
  drawText(
    ctx,
    model.colour.name,
    CARD_REGIONS.colourName.x,
    1097,
    {
      size: layout.colourName.size,
      weight: 700,
      familyKey: 'playfair',
    },
    families,
    { fill: colourFill, shadowBlur: 4, shadowOffsetY: 2 },
  );
  // The owner correction keeps HEX internal for colour matching and artwork;
  // the finished card shows the palette name and colour name only.
  const meta = model.paletteLabel.toUpperCase();
  const metaFit = fitSingleLine(createMeasure(ctx, families), meta, {
    maxWidth: 298,
    maxSize: 12,
    minSize: 9,
    tracking: 1.6,
    minTracking: 0.2,
    weight: 600,
    familyKey: 'manrope',
  });
  drawText(
    ctx,
    meta,
    CARD_REGIONS.colourMeta.x,
    1128,
    {
      size: metaFit.size,
      weight: 600,
      familyKey: 'manrope',
      tracking: metaFit.tracking,
    },
    families,
    {
      fill: 'rgba(217, 188, 132, 0.88)',
      shadowBlur: 2,
      shadowOffsetY: 1,
    },
  );

  const number = layout.luckyNumber;
  const numberFill = goldTextGradient(ctx, 1122, number.size);
  drawText(
    ctx,
    String(model.luckyNumber),
    right.x + right.width / 2,
    1122,
    { size: number.size, weight: 700, familyKey: 'playfair' },
    families,
    {
      align: 'center',
      fill: numberFill,
      shadowColor: 'rgba(0, 0, 0, 0.66)',
      shadowBlur: 7,
      shadowOffsetY: 3,
    },
  );
  const starOrbit = Math.max(76, number.width / 2 + 30);
  drawSparkle(ctx, right.x + right.width / 2 - starOrbit, 1092, 13, 8);
  drawSparkle(ctx, right.x + right.width / 2 + starOrbit, 1092, 13, 8);

  const rangeFit = fitSingleLine(
    createMeasure(ctx, families),
    model.labels.range,
    {
      maxWidth: 150,
      maxSize: 12,
      minSize: 10,
      tracking: 2.2,
      minTracking: 0.6,
      weight: 600,
      familyKey: 'manrope',
    },
  );
  drawText(
    ctx,
    model.labels.range,
    right.x + right.width / 2,
    1152,
    {
      size: rangeFit.size,
      weight: 600,
      familyKey: 'manrope',
      tracking: rangeFit.tracking,
    },
    families,
    {
      align: 'center',
      fill: 'rgba(224, 194, 134, 0.9)',
      shadowBlur: 2,
      shadowOffsetY: 1,
    },
  );
}

function drawFooter(ctx, model, layout, assets, families) {
  const dividerY = CARD_REGIONS.footerDivider.y;
  drawHorizontalRule(ctx, 100, 560, dividerY, 0.38);
  drawHorizontalRule(ctx, 640, 1100, dividerY, 0.38);
  drawSparkle(ctx, 600, dividerY, 6, 8);

  const footerBrand = layout.footerBrand;
  const sealRadius = 19;
  const gap = 16;
  const groupWidth = sealRadius * 2 + gap + footerBrand.width;
  const startX = 600 - groupWidth / 2;
  drawSeal(ctx, assets.seal, startX + sealRadius, 1251, sealRadius);
  const brandX = startX + sealRadius * 2 + gap;
  const brandFill = goldTextGradient(ctx, 1252, footerBrand.size);
  drawText(
    ctx,
    'LUCKY PICK CANADA',
    brandX,
    1252,
    {
      size: footerBrand.size,
      weight: 700,
      familyKey: 'cinzel',
      tracking: footerBrand.tracking,
    },
    families,
    { fill: brandFill, shadowBlur: 3, shadowOffsetY: 1 },
  );
  drawText(
    ctx,
    'THE RESONANCE CARD',
    brandX + 1,
    1273,
    { size: 10, weight: 500, familyKey: 'manrope', tracking: 3 },
    families,
    {
      fill: 'rgba(214, 185, 131, 0.82)',
      shadowBlur: 1,
      shadowOffsetY: 1,
    },
  );

  // Exact 12-segment seasonal palette strip.
  const strip = CARD_REGIONS.paletteStrip;
  ctx.save();
  roundedRectPath(
    ctx,
    strip.x,
    strip.y,
    strip.width,
    strip.height,
    strip.height / 2,
  );
  ctx.clip();
  const segmentWidth = strip.width / 12;
  model.palette.forEach((entry, index) => {
    ctx.fillStyle = entry.hex;
    ctx.fillRect(
      strip.x + index * segmentWidth - (index === 0 ? 0 : 0.5),
      strip.y,
      segmentWidth + 1,
      strip.height,
    );
  });
  const stripHighlight = makeGradient(
    ctx,
    [
      [0, 'rgba(255, 255, 255, 0.28)'],
      [0.45, 'rgba(255, 255, 255, 0.02)'],
      [1, 'rgba(0, 0, 0, 0.28)'],
    ],
    [0, strip.y],
    [0, strip.y + strip.height],
  );
  ctx.fillStyle = stripHighlight;
  ctx.fillRect(strip.x, strip.y, strip.width, strip.height);
  ctx.restore();
  ctx.save();
  roundedRectPath(
    ctx,
    strip.x - 1,
    strip.y - 1,
    strip.width + 2,
    strip.height + 2,
    strip.height / 2 + 1,
  );
  ctx.strokeStyle = 'rgba(244, 214, 148, 0.36)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  const url = layout.url;
  const urlBaseline = 1356;
  const urlFill = goldTextGradient(ctx, urlBaseline, url.size);
  drawText(
    ctx,
    model.urlHost,
    600,
    urlBaseline,
    {
      size: url.size,
      weight: 700,
      familyKey: 'playfair',
      tracking: url.tracking,
    },
    families,
    { align: 'center', fill: urlFill, shadowBlur: 5, shadowOffsetY: 2 },
  );
  const ruleY = urlBaseline - url.size * 0.28;
  const half = url.width / 2;
  const leftEnd = Math.max(CARD_REGIONS.frameInner.x + 46, 600 - half - 26);
  const leftStart = Math.max(CARD_REGIONS.frameInner.x + 36, leftEnd - 142);
  const rightStart = Math.min(
    CARD_REGIONS.frameInner.x + CARD_REGIONS.frameInner.width - 46,
    600 + half + 26,
  );
  const rightEnd = Math.min(
    CARD_REGIONS.frameInner.x + CARD_REGIONS.frameInner.width - 36,
    rightStart + 142,
  );
  if (leftEnd > leftStart)
    drawHorizontalRule(ctx, leftStart, leftEnd, ruleY, 0.5);
  if (rightEnd > rightStart)
    drawHorizontalRule(ctx, rightStart, rightEnd, ruleY, 0.5);

  const noticeText = model.notice.toUpperCase();
  drawText(
    ctx,
    noticeText,
    600,
    1398,
    {
      size: layout.notice.size,
      weight: 600,
      familyKey: 'manrope',
      tracking: layout.notice.tracking,
    },
    families,
    {
      align: 'center',
      fill: 'rgba(214, 189, 138, 0.82)',
      shadowBlur: 2,
      shadowOffsetY: 1,
    },
  );
}

/* ── Layout calculations ───────────────────────────────────────────────── */

function layoutCardText(measure, model) {
  const sparkText = `“${model.sparkMessage}”`;
  const spark = wrapQuote(measure, sparkText, CARD_TEXT_LIMITS.spark);
  const colourName = fitColourName(
    measure,
    model.colour.name,
    CARD_TEXT_LIMITS.colourName,
  );
  const percentage = fitPercentage(
    measure,
    model.percentage,
    CARD_TEXT_LIMITS.percentage,
  );
  const tier = fitTier(
    measure,
    model.tierLabel.toUpperCase(),
    CARD_TEXT_LIMITS.tier,
  );
  const luckyNumber = fitLuckyNumber(
    measure,
    model.luckyNumber,
    CARD_TEXT_LIMITS.luckyNumber,
  );
  const seasonEdition = fitSingleLine(measure, model.seasonEditionLabel, {
    ...CARD_TEXT_LIMITS.seasonEdition,
    weight: 700,
    familyKey: 'cinzel',
  });
  const dateLine = fitSingleLine(measure, model.dateLabel, {
    ...CARD_TEXT_LIMITS.dateLine,
    weight: 500,
    familyKey: 'manrope',
  });
  const brand = fitSingleLine(measure, 'LUCKY PICK CANADA', {
    ...CARD_TEXT_LIMITS.brand,
    weight: 700,
    familyKey: 'cinzel',
  });
  const footerBrand = fitSingleLine(measure, 'LUCKY PICK CANADA', {
    ...CARD_TEXT_LIMITS.footerBrand,
    weight: 700,
    familyKey: 'cinzel',
  });
  const url = fitSingleLine(measure, model.urlHost, {
    ...CARD_TEXT_LIMITS.url,
    weight: 700,
    familyKey: 'playfair',
  });
  const notice = fitSingleLine(measure, model.notice.toUpperCase(), {
    ...CARD_TEXT_LIMITS.notice,
    weight: 600,
    familyKey: 'manrope',
  });

  const failures = [];
  if (!spark.fitted || spark.lines.length > CARD_TEXT_LIMITS.spark.maxLines) {
    failures.push('spark');
  }
  if (!colourName.fitted) failures.push('colourName');
  if (!percentage.fitted) failures.push('percentage');
  if (!tier.fitted) failures.push('tier');
  if (!luckyNumber.fitted) failures.push('luckyNumber');
  if (!seasonEdition.fitted) failures.push('seasonEdition');
  if (!dateLine.fitted) failures.push('dateLine');
  if (!brand.fitted) failures.push('brand');
  if (!footerBrand.fitted) failures.push('footerBrand');
  if (!url.fitted) failures.push('url');
  if (!notice.fitted) failures.push('notice');

  if (failures.length > 0) {
    throw new ResonanceCardError(
      'text-overflow',
      `The card text does not fit its fixed region: ${failures.join(', ')}.`,
    );
  }

  return {
    spark,
    colourName,
    percentage,
    tier,
    luckyNumber,
    seasonEdition,
    dateLine,
    brand,
    footerBrand,
    url,
    notice,
  };
}

/* ── Production still instrument ───────────────────────────────────────── */

function cardStillQuality(baseQuality) {
  // The shared resolver owns the visual tier for the measured 1200 × 1500
  // surface; still mode only fixes the output density.
  return {
    ...(baseQuality || {}),
    maxPixelRatio: 1,
    particleScale: 1,
    surfaceBudgetPixels: null,
  };
}

function buildStillState(model) {
  const choreography = getChoreography(REVEAL_COMPLETE_MS);
  return {
    phase: 'revealed',
    wheelAngle: model.wheelAngleDeg,
    palette: model.palette,
    colour: model.colour.hex,
    colourIndex: model.hasChamber ? model.colourIndex : -1,
    chamberDrain: model.hasChamber ? 1 : 0,
    vesselFill: 1,
    pour: 0,
    beam: 0,
    leafExit: 1,
    numberReveal: 1,
    numberSettled: true,
    choreography: { ...choreography, bowl: 0.25 },
    instant: true,
    reducedMotion: false,
  };
}

/**
 * Creates one off-main-thread image source as an ImageBitmap. The card still
 * worker needs flipped, unpremultiplied bitmaps because it receives no DOM
 * images; aborting rejects with the existing abort/timeout reason and closes
 * a bitmap that arrives late.
 */
function createCardBitmap(source, options, signal) {
  return new Promise((resolve, reject) => {
    if (typeof createImageBitmap !== 'function' || !source) {
      resolve(null);
      return;
    }
    let settled = false;
    const onAbort = () => {
      if (settled) return;
      settled = true;
      reject(abortReason(signal));
    };
    if (signal?.aborted) {
      onAbort();
      return;
    }
    signal?.addEventListener('abort', onAbort, { once: true });
    let pending;
    try {
      pending = createImageBitmap(source, options);
    } catch {
      signal?.removeEventListener('abort', onAbort);
      if (!settled) {
        settled = true;
        resolve(null);
      }
      return;
    }
    Promise.resolve(pending).then(
      (bitmap) => {
        signal?.removeEventListener('abort', onAbort);
        if (settled || signal?.aborted) {
          bitmap?.close?.();
          if (!settled) {
            settled = true;
            reject(abortReason(signal));
          }
          return;
        }
        settled = true;
        resolve(bitmap || null);
      },
      () => {
        signal?.removeEventListener('abort', onAbort);
        if (settled) return;
        settled = true;
        resolve(null);
      },
    );
  });
}

const CARD_WORKER_ERROR_CODES = new Set([
  'webgl-unavailable',
  'scene-create-failed',
  'context-lost',
  'render-failed',
  'compose-failed',
]);

function workerCardError(data) {
  const code = CARD_WORKER_ERROR_CODES.has(data?.code)
    ? data.code
    : 'render-failed';
  const message =
    typeof data?.message === 'string' && data.message
      ? data.message
      : 'The production Lucky Meter scene could not render the card still.';
  const detail = typeof data?.detail === 'string' ? data.detail : '';
  return new ResonanceCardError(
    code,
    message,
    detail ? { cause: new Error(detail) } : undefined,
  );
}

/**
 * Renders the production still in the dedicated OffscreenCanvas worker. Returns
 * null when the browser lacks the required worker/bitmap capability so the
 * caller keeps the existing main-thread still path; every worker failure is a
 * typed ResonanceCardError. The worker is terminated on success, failure or
 * abort and any late bitmap is closed by the message handler.
 */
async function renderStillWithWorker({
  ctx,
  model,
  quality,
  artwork,
  signal,
  checkCancelled,
  createBannerEngravingCanvas,
}) {
  if (
    typeof Worker !== 'function' ||
    typeof OffscreenCanvas !== 'function' ||
    typeof createImageBitmap !== 'function' ||
    typeof createBannerEngravingCanvas !== 'function'
  ) {
    return null;
  }
  checkCancelled();
  const bannerCanvas = createBannerEngravingCanvas();
  if (!bannerCanvas) return null;

  const bitmapOptions = {
    imageOrientation: 'flipY',
    premultiplyAlpha: 'none',
  };
  let bannerBitmap = null;
  let artworkBitmap = null;
  let artworkOrientation = 'flip-y';
  let worker = null;
  let transferred = false;
  try {
    bannerBitmap = await createCardBitmap(bannerCanvas, bitmapOptions, signal);
    if (!bannerBitmap) return null;
    checkCancelled();

    // Reuse the reflection artwork the live stage already fetched and decoded;
    // if it cannot be transferred, the worker still renders with the procedural
    // room exactly like a missing reflection source on the main-thread path.
    try {
      const prepared = await raceAbort(
        Promise.race([
          Promise.resolve(artwork).catch(() => null),
          wait(ARTWORK_TIMEOUT_MS),
        ]),
        signal,
      );
      if (prepared?.bitmap) {
        // The readiness hub already decoded, flipped and unpremultiplied this
        // bitmap. Copy it without flipping again so the shared live resource
        // is never detached, and keep its orientation metadata for the worker.
        artworkBitmap = await createCardBitmap(
          prepared.bitmap,
          { premultiplyAlpha: 'none' },
          signal,
        );
        artworkOrientation = prepared.orientation;
      } else if (prepared?.image) {
        artworkBitmap = await createCardBitmap(
          prepared.image,
          bitmapOptions,
          signal,
        );
      }
    } catch (error) {
      if (error instanceof ResonanceCardError || error?.name === 'AbortError') {
        throw error;
      }
      artworkBitmap = null;
    }
    checkCancelled();

    try {
      worker = new Worker(
        new URL('./resonance-still-worker.js', import.meta.url),
      );
    } catch {
      return null;
    }

    let lastStage = 'scene';
    let sawMessage = false;
    const outcomePromise = new Promise((resolve, reject) => {
      let settled = false;
      const discardLateMessage = (event) => {
        const data = event?.data;
        if (data?.type !== 'done') return;
        try {
          data.bitmap?.close?.();
        } catch {
          // A discarded late bitmap needs no further release.
        }
      };
      const cleanup = () => {
        signal?.removeEventListener('abort', onAbort);
        if (worker) {
          // Keep discarding any message already queued behind the abort/result
          // so a late transferred bitmap is closed instead of left dangling.
          worker.onmessage = discardLateMessage;
          worker.onerror = null;
          worker.onmessageerror = null;
        }
      };
      const terminate = () => {
        try {
          worker?.terminate();
        } catch {
          // A worker that already stopped needs no further teardown.
        }
      };
      const resolveOnce = (value) => {
        if (settled) return;
        settled = true;
        cleanup();
        terminate();
        resolve(value);
      };
      const rejectOnce = (error) => {
        if (settled) return;
        settled = true;
        cleanup();
        terminate();
        reject(error);
      };
      const onAbort = () => rejectOnce(abortReason(signal));
      if (signal?.aborted) {
        onAbort();
        return;
      }
      signal?.addEventListener('abort', onAbort, { once: true });
      worker.onmessage = (event) => {
        sawMessage = true;
        const data = event?.data;
        if (!data || typeof data !== 'object') return;
        if (data.type === 'stage') {
          if (typeof data.stage === 'string') lastStage = data.stage;
          return;
        }
        if (data.type === 'error') {
          rejectOnce(workerCardError(data));
          return;
        }
        if (data.type !== 'done') return;
        if (settled) {
          data.bitmap?.close?.();
          return;
        }
        if (
          !data.bitmap ||
          typeof data.bitmap.width !== 'number' ||
          typeof data.bitmap.height !== 'number'
        ) {
          rejectOnce(
            new ResonanceCardError(
              'render-failed',
              'The production Lucky Meter scene could not render the card still.',
            ),
          );
          return;
        }
        resolveOnce({ bitmap: data.bitmap, timings: data.timings || null });
      };
      worker.onerror = (event) => {
        if (settled) return;
        // A worker whose script never starts has not attempted a render. Let
        // the caller keep the compatibility main-thread still path instead of
        // turning a load failure into a render error.
        if (!sawMessage) {
          resolveOnce({ fallback: true });
          return;
        }
        const detail = event?.message || 'The card render worker failed.';
        const code =
          lastStage === 'readback'
            ? 'compose-failed'
            : lastStage === 'render'
              ? 'render-failed'
              : 'scene-create-failed';
        const message =
          code === 'compose-failed'
            ? 'The rendered Lucky Meter still could not be added to the card.'
            : code === 'render-failed'
              ? 'The production Lucky Meter scene could not render the card still.'
              : 'The production Lucky Meter scene could not be created.';
        rejectOnce(
          new ResonanceCardError(code, message, {
            cause: new Error(detail),
          }),
        );
      };
      worker.onmessageerror = () => {
        rejectOnce(
          new ResonanceCardError(
            'render-failed',
            'The production Lucky Meter scene could not render the card still.',
          ),
        );
      };
      const transfer = [bannerBitmap];
      if (artworkBitmap) transfer.push(artworkBitmap);
      try {
        worker.postMessage(
          {
            type: 'render',
            width: SHARE_CARD_WIDTH,
            height: SHARE_CARD_HEIGHT,
            quality,
            still: {
              framing: getShareCardFraming(),
              hideResultPanels: true,
              bannerText: bannerBitmap,
            },
            artwork: artworkBitmap
              ? { bitmap: artworkBitmap, orientation: artworkOrientation }
              : null,
            state: buildStillState(model),
          },
          transfer,
        );
        transferred = true;
      } catch (error) {
        rejectOnce(
          new ResonanceCardError(
            'scene-create-failed',
            'The production Lucky Meter scene could not be created.',
            { cause: error },
          ),
        );
      }
    });

    const outcome = await outcomePromise;
    if (!outcome || outcome.fallback) return null;
    const bitmap = outcome.bitmap;
    try {
      checkCancelled();
      try {
        ctx.drawImage(bitmap, 0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);
      } catch (error) {
        throw new ResonanceCardError(
          'compose-failed',
          'The rendered Lucky Meter still could not be added to the card.',
          { cause: error },
        );
      }
    } finally {
      try {
        bitmap.close?.();
      } catch {
        // A bitmap already closed by the browser needs no release.
      }
    }
    return { mode: 'worker', timings: outcome.timings || null };
  } finally {
    if (!transferred) {
      try {
        bannerBitmap?.close?.();
      } catch {
        // No bitmap to release.
      }
      try {
        artworkBitmap?.close?.();
      } catch {
        // No bitmap to release.
      }
    }
  }
}

async function drawProductionStill(ctx, model, signal, isTimedOut) {
  const checkCancelled = () =>
    throwIfCancelled(signal, Boolean(isTimedOut?.()));
  if (typeof document === 'undefined') {
    throw new ResonanceCardError(
      'environment-unavailable',
      'A browser is required.',
    );
  }

  let host = null;
  let scene = null;
  let scenePromise = null;
  let releaseArtworkLease = () => {};
  let unavailable = false;
  let frameError = null;
  let contextLost = false;
  let lateSceneDisposed = false;
  const disposeLateScene = (lateScene) => {
    if (!lateScene || lateSceneDisposed) return;
    lateSceneDisposed = true;
    try {
      lateScene.dispose?.();
    } catch {
      // Teardown is best effort; the card already failed or was cancelled.
    }
  };
  const contextLostError = () =>
    new ResonanceCardError(
      'context-lost',
      'The production Lucky Meter scene lost its graphics context.',
    );
  try {
    let getRenderQuality;
    let supportsOffscreenWebGL;
    let createLuckyMeterScene;
    let createBannerEngravingCanvas;
    try {
      const graphics = await raceAbort(
        Promise.all([
          import('../graphics-capabilities'),
          import('./meter-scene'),
        ]),
        signal,
      );
      [
        { getRenderQuality, supportsOffscreenWebGL },
        { createLuckyMeterScene, createBannerEngravingCanvas },
      ] = graphics;
    } catch (error) {
      if (error instanceof ResonanceCardError || error?.name === 'AbortError') {
        throw error;
      }
      throw new ResonanceCardError(
        'scene-create-failed',
        'The production Lucky Meter scene module could not be loaded.',
        { cause: error },
      );
    }
    checkCancelled();

    // Reuse the reflection artwork the live stage already fetched and decoded;
    // otherwise the still's TextureLoader decodes a second copy on software GL.
    let artwork = null;
    try {
      releaseArtworkLease = leasePreparedResource(
        'lucky-meter',
        'lucky-meter-artwork',
        'resonance-card',
      );
      artwork = prepareResource('lucky-meter', 'lucky-meter-artwork')
        .then((entry) => (entry?.state === 'ready' ? entry.result : null))
        .catch(() => null);
    } catch {
      artwork = null;
    }

    let quality;
    try {
      quality = cardStillQuality(
        getRenderQuality({
          renderSurface: {
            width: SHARE_CARD_WIDTH,
            height: SHARE_CARD_HEIGHT,
          },
        }),
      );
    } catch (error) {
      throw new ResonanceCardError(
        'scene-create-failed',
        'The card render quality could not be resolved.',
        { cause: error },
      );
    }

    // Prefer the dedicated worker so the expensive WebGL render/readback never
    // blocks the main thread. Unsupported browsers keep the main-thread still.
    if (
      typeof WebGLRenderingContext !== 'undefined' &&
      typeof supportsOffscreenWebGL === 'function' &&
      supportsOffscreenWebGL()
    ) {
      try {
        const workerOutcome = await renderStillWithWorker({
          ctx,
          model,
          quality,
          artwork,
          signal,
          checkCancelled,
          createBannerEngravingCanvas,
        });
        if (workerOutcome) return workerOutcome;
      } catch (error) {
        if (
          error instanceof ResonanceCardError ||
          error?.name === 'AbortError'
        ) {
          throw error;
        }
        throw new ResonanceCardError(
          'scene-create-failed',
          'The production Lucky Meter scene could not be created.',
          { cause: error },
        );
      }
      checkCancelled();
    }

    host = document.createElement('div');
    host.dataset.resonanceCardHost = 'true';
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText =
      'position:fixed;left:-20000px;top:0;width:1200px;height:1500px;pointer-events:none;';
    const canvas = document.createElement('canvas');
    canvas.width = SHARE_CARD_WIDTH;
    canvas.height = SHARE_CARD_HEIGHT;
    canvas.style.width = `${SHARE_CARD_WIDTH}px`;
    canvas.style.height = `${SHARE_CARD_HEIGHT}px`;
    canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(canvas);
    document.body.appendChild(host);

    scenePromise = Promise.resolve().then(() =>
      createLuckyMeterScene({
        canvas,
        artwork,
        quality,
        reducedMotion: false,
        still: {
          width: SHARE_CARD_WIDTH,
          height: SHARE_CARD_HEIGHT,
          framing: getShareCardFraming(),
          hideResultPanels: true,
        },
        onUnavailable: () => {
          unavailable = true;
        },
        onError: (error) => {
          unavailable = true;
          frameError = error;
        },
        onContextLost: () => {
          contextLost = true;
        },
      }),
    );
    try {
      scene = await raceAbort(scenePromise, signal);
    } catch (error) {
      // If the scene finishes after the card was cancelled or timed out, it
      // must not leak a WebGL context behind the closed dialog.
      scenePromise.then(disposeLateScene).catch(() => {});
      if (error instanceof ResonanceCardError || error?.name === 'AbortError') {
        throw error;
      }
      throw new ResonanceCardError(
        'scene-create-failed',
        'The production Lucky Meter scene could not be created.',
        { cause: error },
      );
    }
    checkCancelled();
    if (contextLost) throw contextLostError();
    if (!scene || unavailable) {
      throw new ResonanceCardError(
        'webgl-unavailable',
        'The production Lucky Meter scene is unavailable on this device.',
      );
    }

    const artworkReady =
      typeof scene.whenArtworkReady === 'function'
        ? scene.whenArtworkReady()
        : Promise.resolve();
    await raceAbort(
      Promise.race([
        Promise.resolve(artworkReady).catch(() => {}),
        wait(ARTWORK_TIMEOUT_MS),
      ]),
      signal,
    );
    checkCancelled();
    if (contextLost) throw contextLostError();

    try {
      scene.setState(buildStillState(model));
    } catch (error) {
      if (contextLost) throw contextLostError();
      throw new ResonanceCardError(
        'render-failed',
        'The production Lucky Meter scene could not apply the card state.',
        { cause: error },
      );
    }

    let rendered = false;
    try {
      rendered =
        typeof scene.renderSettledFrame === 'function'
          ? scene.renderSettledFrame()
          : false;
    } catch (error) {
      if (contextLost) throw contextLostError();
      throw new ResonanceCardError(
        'render-failed',
        'The production Lucky Meter scene could not render the card still.',
        { cause: error },
      );
    }
    if (contextLost) throw contextLostError();
    if (!rendered) {
      throw new ResonanceCardError(
        'render-failed',
        'The production Lucky Meter scene could not render the card still.',
        frameError !== null ? { cause: frameError } : undefined,
      );
    }
    if (contextLost) throw contextLostError();
    // Read the WebGL canvas in this same task, before the browser composites
    // and clears the default drawing buffer.
    try {
      ctx.drawImage(canvas, 0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);
    } catch (error) {
      throw new ResonanceCardError(
        'compose-failed',
        'The rendered Lucky Meter still could not be added to the card.',
        { cause: error },
      );
    }
    return { mode: 'main-thread', timings: null };
  } finally {
    try {
      scene?.dispose?.();
    } catch {
      // Teardown is best effort; the card already has its pixels or failed.
    }
    if (!scene && scenePromise) {
      scenePromise.then(disposeLateScene).catch(() => {});
    }
    try {
      releaseArtworkLease?.();
    } catch {
      // Releasing the shared artwork lease is best effort.
    }
    try {
      host?.remove?.();
    } catch {
      // The host may already be detached.
    }
  }
}

/* ── Export ────────────────────────────────────────────────────────────── */

function canvasToPngBlob(canvas) {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob((blob) => {
        if (!blob) {
          reject(
            new ResonanceCardError(
              'encode-failed',
              'The PNG encoder returned no data.',
            ),
          );
          return;
        }
        if (blob.type && blob.type !== 'image/png') {
          reject(
            new ResonanceCardError(
              'encode-failed',
              'The card was not encoded as PNG.',
            ),
          );
          return;
        }
        resolve(blob);
      }, 'image/png');
    } catch (error) {
      reject(
        error instanceof ResonanceCardError
          ? error
          : new ResonanceCardError(
              'encode-failed',
              'The card could not be encoded.',
              { cause: error },
            ),
      );
    }
  });
}

/**
 * Generates one Resonance Card PNG from a saved Daily Resonance result.
 *
 * @param {object} result Saved Daily Resonance result.
 * @param {{ signal?: AbortSignal, timeoutMs?: number }} [options]
 * @returns {Promise<{ file: File, blob: Blob, model: object, width: number,
 *   height: number, filename: string }>}
 */
export async function createResonanceCard(result, options = {}) {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    throw new ResonanceCardError(
      'environment-unavailable',
      'The card needs a browser.',
    );
  }
  const model = buildResonanceCardModel(result);
  const clock = () =>
    typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? performance.now()
      : Date.now();
  const timings = {};
  let stageStartedAt = clock();
  const timeoutMs = Number.isFinite(options.timeoutMs)
    ? Math.max(1, options.timeoutMs)
    : RESONANCE_CARD_TIMEOUT_MS;
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort(
      new ResonanceCardError(
        'timeout',
        'The Resonance Card took too long to prepare.',
      ),
    );
  }, timeoutMs);
  const externalSignal = options.signal || null;
  const onExternalAbort = () => controller.abort(externalSignal?.reason);
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort(externalSignal.reason);
    else
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    throwIfCancelled(controller.signal, timedOut);
    const families = resolveFontFamilies();
    const assetsPromise = Promise.all([
      loadImageSource('/images/lucky-meter-night-sky.webp'),
      loadImageSource('/logo-official.svg'),
      loadImageSource('/assets/golden-maple-leaf.svg'),
    ]).catch((error) => {
      throw error instanceof ResonanceCardError
        ? error
        : new ResonanceCardError(
            'assets-unavailable',
            'The card artwork could not be loaded.',
            { cause: error },
          );
    });
    const [, [sky, seal, leaf]] = await raceAbort(
      Promise.all([waitForProductionFonts(families), assetsPromise]),
      controller.signal,
    );
    throwIfCancelled(controller.signal, timedOut);
    const assets = { sky, seal, leaf };
    timings.setupMs = Math.round(clock() - stageStartedAt);
    stageStartedAt = clock();

    let canvas;
    let ctx;
    try {
      canvas = document.createElement('canvas');
      canvas.width = SHARE_CARD_WIDTH;
      canvas.height = SHARE_CARD_HEIGHT;
      ctx = canvas.getContext('2d', { alpha: false });
    } catch (error) {
      throw new ResonanceCardError(
        'canvas-unavailable',
        'A 2D canvas is unavailable on this device.',
        { cause: error },
      );
    }
    if (!ctx) {
      throw new ResonanceCardError(
        'canvas-unavailable',
        'A 2D canvas is unavailable on this device.',
      );
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    let layout;
    try {
      layout = layoutCardText(createMeasure(ctx, families), model);
    } catch (error) {
      if (error instanceof ResonanceCardError) throw error;
      throw new ResonanceCardError(
        'compose-failed',
        'The card text could not be composed.',
        { cause: error },
      );
    }
    timings.layoutMs = Math.round(clock() - stageStartedAt);
    stageStartedAt = clock();

    try {
      drawBackdrop(ctx, model, assets);
      drawFrame(ctx);
      drawMasthead(ctx, model, layout, assets, families);
    } catch (error) {
      if (error instanceof ResonanceCardError) throw error;
      throw new ResonanceCardError(
        'compose-failed',
        'The card artwork could not be composed.',
        { cause: error },
      );
    }
    timings.chromeMs = Math.round(clock() - stageStartedAt);
    stageStartedAt = clock();

    await yieldToMain();
    throwIfCancelled(controller.signal, timedOut);
    const stillOutcome = await drawProductionStill(
      ctx,
      model,
      controller.signal,
      () => timedOut,
    );
    throwIfCancelled(controller.signal, timedOut);
    timings.stillMs = Math.round(clock() - stageStartedAt);
    timings.stillMode = stillOutcome?.mode || 'main-thread';
    timings.worker = stillOutcome?.timings || null;
    stageStartedAt = clock();

    try {
      await yieldToMain();
      throwIfCancelled(controller.signal, timedOut);
      drawMedallion(ctx, model, layout, families);
      await yieldToMain();
      throwIfCancelled(controller.signal, timedOut);
      drawSpark(ctx, model, layout, families);
      await yieldToMain();
      throwIfCancelled(controller.signal, timedOut);
      drawPlaques(ctx, model, layout, families);
      await yieldToMain();
      throwIfCancelled(controller.signal, timedOut);
      drawFooter(ctx, model, layout, assets, families);
    } catch (error) {
      if (error instanceof ResonanceCardError || error?.name === 'AbortError') {
        throw error;
      }
      throw new ResonanceCardError(
        'compose-failed',
        'The card artwork could not be composed.',
        { cause: error },
      );
    }
    timings.overlayMs = Math.round(clock() - stageStartedAt);
    stageStartedAt = clock();

    await yieldToMain();
    throwIfCancelled(controller.signal, timedOut);
    let blob;
    try {
      blob = await raceAbort(canvasToPngBlob(canvas), controller.signal);
    } catch (error) {
      if (error instanceof ResonanceCardError || error?.name === 'AbortError') {
        throw error;
      }
      throw new ResonanceCardError(
        'encode-failed',
        'The card could not be encoded.',
        { cause: error },
      );
    }
    timings.encodeMs = Math.round(clock() - stageStartedAt);
    stageStartedAt = clock();
    throwIfCancelled(controller.signal, timedOut);
    if (!blob || !blob.size) {
      throw new ResonanceCardError(
        'encode-failed',
        'The PNG encoder returned no data.',
      );
    }
    const filename = `resonance-card-${model.dateKey}.png`;
    let file;
    try {
      if (typeof File !== 'function') {
        throw new Error('File construction is unavailable.');
      }
      file = new File([blob], filename, { type: 'image/png' });
      if (!file || !file.size) {
        throw new Error('The card file was empty.');
      }
    } catch (error) {
      throw new ResonanceCardError(
        'file-create-failed',
        'The card file could not be created.',
        { cause: error },
      );
    }

    timings.fileMs = Math.round(clock() - stageStartedAt);

    return {
      file,
      blob,
      model,
      width: SHARE_CARD_WIDTH,
      height: SHARE_CARD_HEIGHT,
      filename,
      timings,
    };
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener?.('abort', onExternalAbort);
  }
}
