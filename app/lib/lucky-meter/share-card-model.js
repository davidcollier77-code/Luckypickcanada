/**
 * Pure Resonance Card view derived from one saved Daily Resonance result.
 *
 * The card never invents a season, palette, colour, percentage, Lucky Number,
 * Spark or date. It reads the production definitions and preserves the stored
 * colour record, including retired winter palettes and legacy colours that no
 * longer occupy a chamber.
 */

import {
  ENTERTAINMENT_DISCLAIMER,
  LUCKY_COLOUR_LABEL,
  LUCKY_NUMBER_LABEL,
  SHARE_URL,
} from './config';
import {
  CHAMBER_DEGREES,
  POINTER_ANGLE_DEGREES,
  normalizeDegrees,
  selectedChamberIndex,
} from './meter-layout';
import {
  hasValidLuckyNumber,
  normalizeStoredColour,
  validateDailyResult,
} from './selection';
import {
  dateFromLocalKey,
  getPaletteForSeasonKey,
  getPaletteForStoredColour,
  getSeasonForDateKey,
} from './sparks-and-seasonal-colours';

export class ResonanceCardError extends Error {
  /**
   * @param {string} code Stable machine-readable reason.
   * @param {string} message Human-readable explanation for logs/tests.
   * @param {{ stage?: string, cause?: unknown }} [options]
   */
  constructor(code, message, options = {}) {
    super(message);
    this.name = 'ResonanceCardError';
    this.code = code;
    this.stage = options.stage || code;
    if (options.cause !== undefined) this.cause = options.cause;
  }
}

const CARD_ERROR_REASONS = Object.freeze({
  'invalid-result': 'The saved reading is incomplete or could not be read.',
  'invalid-date': 'The saved reading date is not valid.',
  'invalid-season': 'The saved reading season is not valid.',
  'invalid-palette': 'The saved seasonal palette is not available.',
  'text-overflow': 'The saved reading does not fit the card layout.',
  'environment-unavailable': 'The card needs a browser page to prepare.',
  'fonts-unavailable': 'The card fonts could not be loaded.',
  'assets-unavailable': 'The card artwork could not be loaded.',
  'canvas-unavailable': 'The card canvas is not available on this device.',
  'webgl-unavailable': 'The 3D card renderer is not available on this device.',
  'scene-create-failed': 'The 3D card scene could not be created.',
  'context-lost': 'The 3D card renderer lost its graphics context.',
  'render-failed': 'The Lucky Meter scene could not finish drawing.',
  'compose-failed': 'The card artwork could not be composed.',
  'encode-failed': 'The card PNG could not be encoded.',
  'file-create-failed': 'The card file could not be created.',
  'preview-url-failed': 'The card preview link could not be created.',
  'preview-decode-failed':
    'The generated card PNG could not be decoded for preview.',
  timeout: 'Preparing the card took too long and was stopped.',
});

/**
 * Human-readable reason for one typed card error code.
 *
 * @param {{ code?: string } | string | null | undefined} error
 * @returns {string}
 */
export function describeResonanceCardError(error) {
  const code = typeof error === 'string' ? error : error?.code;
  return (
    CARD_ERROR_REASONS[code] ||
    'An unexpected error stopped the card from being prepared.'
  );
}

function rejectInvalid(message = 'The saved resonance reading is incomplete.') {
  throw new ResonanceCardError('invalid-result', message);
}

function ordinalDay(year, month, day) {
  return (
    Math.round(
      (Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 1)) / 86400000,
    ) + 1
  );
}

function formatDate(year, month, day) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

function urlHost(url) {
  try {
    return new URL(url).host.replace(/^www\./i, '');
  } catch {
    return 'luckypickcanada.ca';
  }
}

/**
 * Builds the frozen card model for one validated reading.
 *
 * @param {object} result A saved Daily Resonance result.
 * @returns {Readonly<object>}
 */
export function buildResonanceCardModel(result) {
  if (!result || typeof result !== 'object') {
    rejectInvalid();
  }
  const dateKey = result.dateKey;
  const parsedDate = dateFromLocalKey(dateKey);
  if (!parsedDate) {
    throw new ResonanceCardError(
      'invalid-date',
      'The reading date is invalid.',
    );
  }
  const season = getSeasonForDateKey(dateKey);
  if (!season) {
    throw new ResonanceCardError(
      'invalid-season',
      'The reading season is invalid.',
    );
  }

  // A saved reading owns both numbers. The card never rolls or invents a
  // missing Lucky Number; the normal validator's random argument is a guard.
  if (!hasValidLuckyNumber(result)) {
    rejectInvalid('The saved Lucky Number is missing.');
  }
  const validated = validateDailyResult(result, dateKey, () => {
    rejectInvalid('The saved Lucky Number is missing.');
  });
  if (!validated) rejectInvalid();

  const colour = normalizeStoredColour(result.colour) || validated.colour;
  if (!colour) rejectInvalid('The saved Lucky Colour is invalid.');

  const activePalette = getPaletteForSeasonKey(season.key);
  const palette = getPaletteForStoredColour(colour, activePalette);
  if (!Array.isArray(palette) || palette.length !== 12) {
    throw new ResonanceCardError(
      'invalid-palette',
      'The seasonal palette is unavailable.',
    );
  }

  const selectedIndex = selectedChamberIndex(palette, colour.id);
  const wheelAngleDeg =
    selectedIndex >= 0
      ? normalizeDegrees(
          POINTER_ANGLE_DEGREES - selectedIndex * CHAMBER_DEGREES,
        )
      : 0;

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) {
    throw new ResonanceCardError(
      'invalid-date',
      'The reading date is invalid.',
    );
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const editionNumber = ordinalDay(year, month, day);
  const formattedDate = formatDate(year, month, day);

  const storedSpark =
    typeof result.spark?.message === 'string' && result.spark.message.trim()
      ? result.spark.message.trim()
      : validated.spark.message;

  const paletteEntries = Object.freeze([...palette]);
  const frozenColour = Object.freeze({
    ...colour,
    texture: Object.freeze({ ...colour.texture }),
  });
  const frozenSpark = Object.freeze({
    id: validated.spark.id,
    message: storedSpark,
  });

  return Object.freeze({
    dateKey,
    formattedDate,
    editionNumber,
    dateLabel: `${formattedDate.toUpperCase()} · No. ${editionNumber}`,
    percentage: validated.percentage,
    tierId: validated.tier.id,
    tierLabel: validated.tier.label,
    tierMessage: validated.tier.message,
    eventId: validated.event.id,
    eventName: validated.event.name,
    luckyNumber: validated.luckyNumber,
    spark: frozenSpark,
    sparkMessage: storedSpark,
    seasonKey: season.key,
    season: Object.freeze({
      key: season.key,
      name: season.name,
      label: season.label,
      accent: season.accent,
    }),
    seasonName: season.name,
    seasonEditionLabel: `${season.name.toUpperCase()} EDITION`,
    palette: paletteEntries,
    paletteLength: paletteEntries.length,
    paletteLabel: `${season.name} Palette`,
    colour: frozenColour,
    colourIndex: selectedIndex,
    wheelAngleDeg,
    hasChamber: selectedIndex >= 0,
    ambient: Object.freeze({
      season: season.accent,
      colour: colour.hex,
    }),
    labels: Object.freeze({
      colourHeading: `YOUR ${LUCKY_COLOUR_LABEL.toUpperCase()}`,
      numberHeading: LUCKY_NUMBER_LABEL.toUpperCase(),
      sparkHeading: 'LITTLE SPARK',
      resonanceHeading: 'RESONANCE',
      range: '1 – 50',
    }),
    url: SHARE_URL,
    urlHost: urlHost(SHARE_URL),
    notice: ENTERTAINMENT_DISCLAIMER,
  });
}
