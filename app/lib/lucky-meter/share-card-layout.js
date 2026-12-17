/**
 * Fixed layout and deterministic text fitting for the Resonance Card.
 *
 * All coordinates are in the 1200 × 1500 card backing store. The instrument is
 * never redrawn here: its camera framing is derived from the production
 * `METER_LAYOUT` so the three-dimensional scene lands at the approved card
 * position. The rendered card and the browser fit audit call the same pure
 * helpers, which keeps every measured bound in one place.
 */

import {
  CAMERA_FOV,
  CHAMBER_DEGREES,
  METER_LAYOUT,
  POINTER_ANGLE_DEGREES,
  WELL_RADIUS,
  normalizeDegrees,
} from './meter-layout';

export const SHARE_CARD_WIDTH = 1200;
export const SHARE_CARD_HEIGHT = 1500;
export const SHARE_CARD_ASPECT = SHARE_CARD_WIDTH / SHARE_CARD_HEIGHT;

/** Matches the live scene's CAMERA_FOV. */
export const SHARE_CARD_FOV = CAMERA_FOV;
export const SHARE_CARD_WHEEL_CENTER = Object.freeze({ x: 600, y: 410 });
export const SHARE_CARD_WHEEL_LIP_DIAMETER = 420;

/**
 * The inner reading well's world radius comes from the production layout so the
 * medallion overlay projects from the same geometry the scene built.
 */

export const CARD_REGIONS = Object.freeze({
  frameOuter: Object.freeze({
    x: 24,
    y: 24,
    width: 1152,
    height: 1452,
    radius: 44,
  }),
  frameInner: Object.freeze({
    x: 40,
    y: 40,
    width: 1120,
    height: 1420,
    radius: 32,
  }),
  masthead: Object.freeze({ x: 100, y: 56, width: 1000, height: 84 }),
  topRule: Object.freeze({ x: 100, y: 154, width: 1000, height: 1 }),
  medallion: Object.freeze({
    x: SHARE_CARD_WHEEL_CENTER.x,
    y: SHARE_CARD_WHEEL_CENTER.y,
    radius:
      WELL_RADIUS *
      (SHARE_CARD_WHEEL_LIP_DIAMETER / (2 * METER_LAYOUT.wheel.lipRadius)),
  }),
  spark: Object.freeze({ x: 130, y: 798, width: 940, height: 155 }),
  sparkLabelOneLine: Object.freeze({ x: 360, y: 806, width: 480, height: 16 }),
  sparkLabelTwoLine: Object.freeze({ x: 360, y: 798, width: 480, height: 16 }),
  sparkQuote: Object.freeze({ x: 130, y: 824, width: 940, height: 112 }),
  sparkOrnament: Object.freeze({ x: 500, y: 936, width: 200, height: 16 }),
  plaqueLeft: Object.freeze({
    x: 84,
    y: 974,
    width: 500,
    height: 202,
    radius: 22,
  }),
  plaqueRight: Object.freeze({
    x: 616,
    y: 974,
    width: 500,
    height: 202,
    radius: 22,
  }),
  swatch: Object.freeze({ x: 138, y: 1036, width: 92, height: 92, radius: 46 }),
  colourName: Object.freeze({ x: 252, y: 1058, width: 304, height: 54 }),
  colourMeta: Object.freeze({ x: 254, y: 1120, width: 298, height: 16 }),
  luckyNumber: Object.freeze({ x: 734, y: 1034, width: 264, height: 110 }),
  footer: Object.freeze({ x: 100, y: 1200, width: 1000, height: 242 }),
  footerDivider: Object.freeze({ x: 100, y: 1200, width: 1000, height: 1 }),
  brandRow: Object.freeze({ x: 300, y: 1232, width: 600, height: 48 }),
  paletteStrip: Object.freeze({ x: 438, y: 1288, width: 324, height: 5 }),
  url: Object.freeze({ x: 300, y: 1314, width: 600, height: 52 }),
  notice: Object.freeze({ x: 150, y: 1378, width: 900, height: 16 }),
});

/** Text limits shared by the renderer and the real-font browser audit. */
export const CARD_TEXT_LIMITS = Object.freeze({
  spark: Object.freeze({
    maxWidth: CARD_REGIONS.sparkQuote.width,
    maxSize: 38,
    minSize: 32,
    maxLines: 2,
    lineHeightRatio: 1.24,
  }),
  colourName: Object.freeze({
    maxWidth: CARD_REGIONS.colourName.width,
    maxSize: 42,
    minSize: 32,
    tracking: 0,
    minTracking: 0,
  }),
  percentage: Object.freeze({
    maxWidth: 136,
    maxSize: 64,
    minSize: 48,
    percentScale: 0.42,
    gap: 3,
  }),
  tier: Object.freeze({
    maxWidth: 136,
    maxSize: 12,
    minSize: 10,
    tracking: 1.1,
    minTracking: 0.2,
  }),
  luckyNumber: Object.freeze({
    maxWidth: 210,
    maxSize: 96,
    minSize: 64,
    tracking: 0,
    minTracking: 0,
  }),
  seasonEdition: Object.freeze({
    maxWidth: 270,
    maxSize: 20,
    minSize: 14,
    tracking: 3.4,
    minTracking: 1.2,
  }),
  dateLine: Object.freeze({
    maxWidth: 300,
    maxSize: 13,
    minSize: 10,
    tracking: 1.2,
    minTracking: 0.3,
  }),
  url: Object.freeze({
    maxWidth: 470,
    maxSize: 48,
    minSize: 36,
    tracking: 0.8,
    minTracking: 0,
  }),
  notice: Object.freeze({
    maxWidth: CARD_REGIONS.notice.width,
    maxSize: 11,
    minSize: 8,
    tracking: 2.2,
    minTracking: 0.4,
  }),
  brand: Object.freeze({
    maxWidth: 280,
    maxSize: 34,
    minSize: 22,
    tracking: 5,
    minTracking: 1,
  }),
  footerBrand: Object.freeze({
    maxWidth: 280,
    maxSize: 26,
    minSize: 18,
    tracking: 4,
    minTracking: 1,
  }),
});

/** Canonical font family keys used by `fontSpec`. */
export const CARD_FONT_FAMILIES = Object.freeze({
  cinzel: '"Cinzel", "Times New Roman", serif',
  playfair: '"Playfair Display", "Iowan Old Style", Georgia, serif',
  manrope: '"Manrope", Arial, sans-serif',
});

/**
 * Returns the production camera framing for the card still.
 *
 * The wheel centre and outer-lip diameter are fixed card targets; the camera
 * distance and look-at height are derived from the live wheel dimensions.
 */
export function getShareCardFraming() {
  const pixelsPerUnit =
    SHARE_CARD_WHEEL_LIP_DIAMETER / (2 * METER_LAYOUT.wheel.lipRadius);
  const verticalExtent = SHARE_CARD_HEIGHT / pixelsPerUnit;
  const lookY =
    METER_LAYOUT.wheel.y -
    (SHARE_CARD_HEIGHT / 2 - SHARE_CARD_WHEEL_CENTER.y) / pixelsPerUnit;
  const distance =
    verticalExtent / (2 * Math.tan((SHARE_CARD_FOV * Math.PI) / 360));

  return Object.freeze({
    lookX: METER_LAYOUT.wheel.x,
    lookY,
    distance,
    fov: SHARE_CARD_FOV,
    aspect: SHARE_CARD_ASPECT,
    width: SHARE_CARD_WIDTH,
    height: SHARE_CARD_HEIGHT,
    pixelsPerUnit,
    verticalExtent,
    wheelCenterX: SHARE_CARD_WHEEL_CENTER.x,
    wheelCenterY: SHARE_CARD_WHEEL_CENTER.y,
    wheelLipDiameter: SHARE_CARD_WHEEL_LIP_DIAMETER,
    wheelLipRadiusPx: SHARE_CARD_WHEEL_LIP_DIAMETER / 2,
    wellRadiusPx: WELL_RADIUS * pixelsPerUnit,
  });
}

/** Projects a point on the scene's Z = 0 plane into card pixels. */
export function projectCardPoint(point, framing = getShareCardFraming()) {
  const x = Number.isFinite(point?.x) ? point.x : 0;
  const y = Number.isFinite(point?.y) ? point.y : 0;
  return {
    x: framing.wheelCenterX + (x - framing.lookX) * framing.pixelsPerUnit,
    y:
      framing.wheelCenterY - (y - METER_LAYOUT.wheel.y) * framing.pixelsPerUnit,
  };
}

/** The landing angle for one chamber, matching the production wheel. */
export function wheelAngleForIndex(index) {
  if (!Number.isInteger(index) || index < 0) return 0;
  return normalizeDegrees(POINTER_ANGLE_DEGREES - index * CHAMBER_DEGREES);
}

/** CSS font shorthand for a font spec. */
export function fontSpecToCss(spec, families = CARD_FONT_FAMILIES) {
  const style = spec.style === 'italic' ? 'italic ' : '';
  const family =
    typeof spec.family === 'string' && spec.family.trim()
      ? spec.family
      : families[spec.familyKey] || families.playfair;
  return `${style}${spec.weight ?? 700} ${spec.size}px ${family}`;
}

function charCount(text) {
  return Array.from(String(text ?? '')).length;
}

/**
 * Shrinks one line from `maxSize` down to `minSize` (1 px steps). Tracking is
 * reduced within its fixed bounds only after the size step needs it. Nothing
 * is ever truncated or ellipsized; `fitted` reports whether the floor worked.
 *
 * @param {(text: string, spec: object) => number} measure
 * @param {string} text
 * @param {{ maxWidth: number, maxSize: number, minSize?: number, weight?: number,
 *   familyKey?: string, family?: string, style?: string, tracking?: number,
 *   minTracking?: number }} options
 */
export function fitSingleLine(measure, text, options = {}) {
  const value = String(text ?? '');
  const maxWidth = Math.max(1, Number(options.maxWidth) || 1);
  const maxSize = Math.max(1, Math.round(Number(options.maxSize) || 16));
  const minSize = Math.max(
    1,
    Math.min(maxSize, Math.round(Number(options.minSize) || maxSize)),
  );
  const weight = options.weight ?? 700;
  const familyKey = options.familyKey ?? 'cinzel';
  const family = options.family;
  const style = options.style ?? 'normal';
  const tracking = Math.max(0, Number(options.tracking) || 0);
  const minTracking = Math.max(
    0,
    Math.min(
      tracking,
      Number.isFinite(options.minTracking) ? options.minTracking : tracking,
    ),
  );
  const count = Math.max(1, charCount(value) - 1);

  const specFor = (size, trackingValue) => ({
    size,
    weight,
    familyKey,
    family,
    style,
    tracking: trackingValue,
  });
  const widthAt = (size, trackingValue) =>
    measure(value, specFor(size, trackingValue)) + trackingValue * count;

  let last = null;
  for (let size = maxSize; size >= minSize; size -= 1) {
    const width = widthAt(size, tracking);
    if (width <= maxWidth) {
      return { size, tracking, width, fitted: true };
    }
    if (minTracking < tracking) {
      const excess = width - maxWidth;
      const reduced = Math.max(minTracking, tracking - excess / count);
      const reducedWidth = widthAt(size, reduced);
      if (reducedWidth <= maxWidth) {
        return { size, tracking: reduced, width: reducedWidth, fitted: true };
      }
      last = { size, tracking: reduced, width: reducedWidth, fitted: false };
    } else {
      last = { size, tracking, width, fitted: false };
    }
  }
  return (
    last || {
      size: minSize,
      tracking: minTracking,
      width: maxWidth + 1,
      fitted: false,
    }
  );
}

/**
 * Wraps a quote on word boundaries into at most `maxLines` within `maxWidth`.
 * Size shrinks from `maxSize` to `minSize` in 1 px steps. A word is never split
 * and no ellipsis is added; when even the floor overflows, `fitted` is false
 * and all wrapped lines are returned for the caller to reject.
 */
export function wrapQuote(measure, text, options = {}) {
  const value = String(text ?? '').trim();
  const maxWidth = Math.max(1, Number(options.maxWidth) || 940);
  const maxSize = Math.max(1, Math.round(Number(options.maxSize) || 38));
  const minSize = Math.max(
    1,
    Math.min(maxSize, Math.round(Number(options.minSize) || 32)),
  );
  const maxLines = Math.max(1, Math.round(Number(options.maxLines) || 2));
  const ratio = Number(options.lineHeightRatio) || 1.24;
  const weight = options.weight ?? 600;
  const familyKey = options.familyKey ?? 'playfair';
  const family = options.family;
  const style = options.style ?? 'italic';
  const words = value.split(/\s+/).filter(Boolean);

  const wrapAt = (size) => {
    const spec = { size, weight, familyKey, family, style, tracking: 0 };
    const lines = [];
    let current = '';
    let widest = 0;
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      const width = measure(candidate, spec);
      if (!current || width <= maxWidth) {
        current = candidate;
        widest = Math.max(widest, measure(current, spec));
      } else {
        lines.push(current);
        current = word;
        widest = Math.max(widest, measure(current, spec));
      }
    }
    if (current) lines.push(current);
    const lineWidths = lines.map((line) => measure(line, spec));
    return {
      lines,
      width: Math.max(0, ...lineWidths),
      maxLineWidth: widest,
      lineWidths,
    };
  };

  let result = null;
  for (let size = maxSize; size >= minSize; size -= 1) {
    const wrapped = wrapAt(size);
    const fits =
      wrapped.lines.length <= maxLines &&
      wrapped.lineWidths.every((width) => width <= maxWidth + 0.01);
    result = {
      lines: wrapped.lines,
      size,
      lineHeight: Math.round(size * ratio),
      width: wrapped.width,
      fitted: fits,
    };
    if (fits) return result;
  }
  return result;
}

/** Fits the medallion percentage with its raised percent sign. */
export function fitPercentage(measure, value, options = {}) {
  const limits = { ...CARD_TEXT_LIMITS.percentage, ...options };
  const numberText = String(value ?? '');
  const maxWidth = Number(limits.maxWidth) || 136;
  const maxSize = Math.round(Number(limits.maxSize) || 64);
  const minSize = Math.min(maxSize, Math.round(Number(limits.minSize) || 48));
  const percentScale = Number(limits.percentScale) || 0.42;
  const gap = Number(limits.gap) || 3;

  const measureAt = (size) => {
    const numberWidth = measure(numberText, {
      size,
      weight: 700,
      familyKey: 'playfair',
      style: 'normal',
      tracking: 0,
    });
    const percentWidth = measure('%', {
      size: size * percentScale,
      weight: 700,
      familyKey: 'playfair',
      style: 'normal',
      tracking: 0,
    });
    return {
      numberWidth,
      percentWidth,
      width: numberWidth + gap + percentWidth,
    };
  };

  for (let size = maxSize; size >= minSize; size -= 1) {
    const metrics = measureAt(size);
    const fitted = metrics.width <= maxWidth;
    if (fitted || size === minSize) {
      return {
        size,
        percentSize: size * percentScale,
        gap,
        ...metrics,
        fitted,
      };
    }
  }
  const fallback = measureAt(minSize);
  return {
    size: minSize,
    percentSize: minSize * percentScale,
    gap,
    ...fallback,
    fitted: fallback.width <= maxWidth,
  };
}

/** Fits one of the three production tier labels in the medallion. */
export function fitTier(measure, label, options = {}) {
  return fitSingleLine(measure, label, {
    ...CARD_TEXT_LIMITS.tier,
    ...options,
    weight: options.weight ?? 700,
    familyKey: options.familyKey ?? 'cinzel',
  });
}

export function fitColourName(measure, name, options = {}) {
  return fitSingleLine(measure, name, {
    ...CARD_TEXT_LIMITS.colourName,
    ...options,
    weight: options.weight ?? 700,
    familyKey: options.familyKey ?? 'playfair',
  });
}

export function fitLuckyNumber(measure, number, options = {}) {
  return fitSingleLine(measure, String(number ?? ''), {
    ...CARD_TEXT_LIMITS.luckyNumber,
    ...options,
    weight: options.weight ?? 700,
    familyKey: options.familyKey ?? 'playfair',
  });
}

/**
 * Compact real-font content audit shared by tests and the Playwright fit spec.
 * One measurement per supplied string; no rendered cross product.
 *
 * @param {{ measure: (text: string, spec: object) => number, sparks?: string[],
 *   colours?: string[], percentages?: Array<number|string>, tiers?: string[],
 *   numbers?: Array<number|string>, seasons?: string[], dates?: string[],
 *   url?: string, notice?: string, brand?: string, footerBrand?: string }} options
 */
export function auditCardTextFit({
  measure,
  sparks = [],
  colours = [],
  percentages = [],
  tiers = [],
  numbers = [],
  seasons = [],
  dates = [],
  url = 'luckypickcanada.ca',
  notice = '',
  brand = 'LUCKY PICK CANADA',
  footerBrand = 'LUCKY PICK CANADA',
} = {}) {
  if (typeof measure !== 'function') {
    throw new TypeError('auditCardTextFit requires a measure function');
  }
  const failures = [];
  const record = (group, key, result, context = {}) => {
    const passed = result.fitted === true;
    if (!passed) failures.push({ group, key, ...context, ...result });
    return { key, ...context, ...result, passed };
  };

  const sparkResults = sparks.map((message) => {
    const result = wrapQuote(measure, message, CARD_TEXT_LIMITS.spark);
    const height = result.lines.length * result.lineHeight;
    const passed =
      result.fitted === true &&
      result.lines.length <= CARD_TEXT_LIMITS.spark.maxLines &&
      height <= CARD_REGIONS.sparkQuote.height;
    if (!passed)
      failures.push({ group: 'spark', key: message, ...result, height });
    return { key: message, ...result, height, passed };
  });

  const colourResults = colours.map((name) =>
    record(
      'colour',
      name,
      fitColourName(measure, name, CARD_TEXT_LIMITS.colourName),
    ),
  );

  const percentageResults = percentages.map((percentage) =>
    record(
      'percentage',
      String(percentage),
      fitPercentage(measure, percentage),
    ),
  );

  const tierResults = tiers.map((label) =>
    record('tier', label, fitTier(measure, label)),
  );

  const numberResults = numbers.map((number) =>
    record('number', String(number), fitLuckyNumber(measure, number)),
  );

  const seasonResults = seasons.map((label) =>
    record(
      'season',
      label,
      fitSingleLine(measure, label, {
        ...CARD_TEXT_LIMITS.seasonEdition,
        weight: 700,
        familyKey: 'cinzel',
      }),
    ),
  );

  const dateResults = dates.map((label) =>
    record(
      'date',
      label,
      fitSingleLine(measure, label, {
        ...CARD_TEXT_LIMITS.dateLine,
        weight: 500,
        familyKey: 'manrope',
      }),
    ),
  );

  const urlResult = record(
    'url',
    url,
    fitSingleLine(measure, url, {
      ...CARD_TEXT_LIMITS.url,
      weight: 700,
      familyKey: 'playfair',
    }),
  );
  const noticeResult = record(
    'notice',
    notice,
    fitSingleLine(measure, notice, {
      ...CARD_TEXT_LIMITS.notice,
      weight: 600,
      familyKey: 'manrope',
    }),
  );
  const brandResult = record(
    'brand',
    brand,
    fitSingleLine(measure, brand, {
      ...CARD_TEXT_LIMITS.brand,
      weight: 700,
      familyKey: 'cinzel',
    }),
  );
  const footerBrandResult = record(
    'footerBrand',
    footerBrand,
    fitSingleLine(measure, footerBrand, {
      ...CARD_TEXT_LIMITS.footerBrand,
      weight: 700,
      familyKey: 'cinzel',
    }),
  );

  return {
    passed: failures.length === 0,
    failures,
    checks: {
      sparks: sparkResults,
      colours: colourResults,
      percentages: percentageResults,
      tiers: tierResults,
      numbers: numberResults,
      seasons: seasonResults,
      dates: dateResults,
      url: urlResult,
      notice: noticeResult,
      brand: brandResult,
      footerBrand: footerBrandResult,
    },
  };
}
