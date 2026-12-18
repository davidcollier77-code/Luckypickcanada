import { describe, expect, it } from 'vitest';
import {
  ENTERTAINMENT_DISCLAIMER,
  SHARE_URL,
} from '../app/lib/lucky-meter/config';
import {
  getEventForPercentage,
  getTierForPercentage,
} from '../app/lib/lucky-meter/selection';
import {
  ALL_COLOURS,
  LITTLE_SPARKS,
  RETIRED_WINTER_COLOURS,
  SEASONS,
  getPaletteForSeasonKey,
  getSeasonForDateKey,
} from '../app/lib/lucky-meter/sparks-and-seasonal-colours';
import {
  CHAMBER_DEGREES,
  POINTER_ANGLE_DEGREES,
  normalizeDegrees,
} from '../app/lib/lucky-meter/meter-layout';
import {
  ResonanceCardError,
  buildResonanceCardModel,
  describeResonanceCardError,
} from '../app/lib/lucky-meter/share-card-model';

function makeResult({
  dateKey = '2027-07-15',
  percentage = 5,
  luckyNumber = 5,
  colour,
  spark = LITTLE_SPARKS[0],
  season,
} = {}) {
  const resolvedSeason = getSeasonForDateKey(dateKey);
  const resolvedColour =
    colour || getPaletteForSeasonKey(resolvedSeason.key)[0];
  const tier = getTierForPercentage(percentage);
  const event = getEventForPercentage(percentage);
  return {
    dateKey,
    season: season ?? resolvedSeason.key,
    percentage,
    tier: { id: tier.id, label: tier.label, message: tier.message },
    event: { id: event.id, name: event.name },
    luckyNumber,
    colour: {
      id: resolvedColour.id,
      name: resolvedColour.name,
      hex: resolvedColour.hex,
      light: resolvedColour.light,
      texture: { ...resolvedColour.texture },
    },
    spark: { id: spark.id, message: spark.message },
    createdAt: 1,
  };
}

describe('Resonance Card model — seasons and dates', () => {
  const boundaries = [
    ['2027-02-28', 'winter', 'Winter'],
    ['2028-02-29', 'winter', 'Winter'],
    ['2027-03-01', 'spring', 'Spring'],
    ['2027-05-31', 'spring', 'Spring'],
    ['2027-06-01', 'summer', 'Summer'],
    ['2027-08-31', 'summer', 'Summer'],
    ['2027-09-01', 'autumn', 'Autumn'],
    ['2027-11-30', 'autumn', 'Autumn'],
    ['2027-12-01', 'winter', 'Winter'],
    ['2027-12-31', 'winter', 'Winter'],
    ['2027-01-01', 'winter', 'Winter'],
    ['2028-01-01', 'winter', 'Winter'],
  ];

  it.each(boundaries)(
    'resolves %s to %s from the date, not a stored season field',
    (dateKey, seasonKey, seasonName) => {
      // A stale/corrupt stored season must never override the date.
      const result = makeResult({
        dateKey,
        season: seasonKey === 'winter' ? 'summer' : 'winter',
        colour: getPaletteForSeasonKey(seasonKey)[0],
      });
      const model = buildResonanceCardModel(result);
      expect(model.seasonKey).toBe(seasonKey);
      expect(model.seasonName).toBe(seasonName);
      expect(model.seasonEditionLabel).toBe(
        `${seasonName.toUpperCase()} EDITION`,
      );
      expect(model.palette).toEqual(getPaletteForSeasonKey(seasonKey));
      expect(model.paletteLabel).toBe(`${seasonName} Palette`);
    },
  );

  it('formats the date and ordinal edition deterministically', () => {
    const summer = buildResonanceCardModel(
      makeResult({ dateKey: '2027-07-15' }),
    );
    expect(summer.formattedDate).toBe('July 15, 2027');
    expect(summer.editionNumber).toBe(196);
    expect(summer.dateLabel).toBe('JULY 15, 2027 · No. 196');

    const newYear = buildResonanceCardModel(
      makeResult({ dateKey: '2027-01-01' }),
    );
    expect(newYear.editionNumber).toBe(1);

    const leapEnd = buildResonanceCardModel(
      makeResult({ dateKey: '2028-12-31' }),
    );
    expect(leapEnd.editionNumber).toBe(366);
    expect(leapEnd.dateLabel).toBe('DECEMBER 31, 2028 · No. 366');

    const commonEnd = buildResonanceCardModel(
      makeResult({ dateKey: '2027-12-31' }),
    );
    expect(commonEnd.editionNumber).toBe(365);
  });
});

describe('Resonance Card model — colours and palettes', () => {
  it('maps all 48 seasonal colours to their exact chamber and wheel angle', () => {
    const dates = {
      winter: '2027-01-15',
      spring: '2027-04-15',
      summer: '2027-07-15',
      autumn: '2027-10-15',
    };
    let checked = 0;
    for (const season of SEASONS) {
      const palette = getPaletteForSeasonKey(season.key);
      palette.forEach((colour, index) => {
        const model = buildResonanceCardModel(
          makeResult({
            dateKey: dates[season.key],
            colour,
            season: season.key,
          }),
        );
        expect(model.seasonKey).toBe(season.key);
        expect(model.palette).toEqual(palette);
        expect(model.colourIndex).toBe(index);
        expect(model.hasChamber).toBe(true);
        expect(model.wheelAngleDeg).toBe(
          normalizeDegrees(POINTER_ANGLE_DEGREES - index * CHAMBER_DEGREES),
        );
        expect(model.colour).toMatchObject({
          id: colour.id,
          name: colour.name,
          hex: colour.hex,
          light: colour.light,
          texture: colour.texture,
        });
        expect(model.ambient).toEqual({
          season: season.accent,
          colour: colour.hex,
        });
        checked += 1;
      });
    }
    expect(checked).toBe(48);
    expect(ALL_COLOURS).toHaveLength(48);
  });

  it('keeps the retired winter palette and old Evergreen HEX for historical readings', () => {
    const oldEvergreen = RETIRED_WINTER_COLOURS.find(
      (colour) => colour.id === 'winter-evergreen',
    );
    expect(oldEvergreen.hex).toBe('#2C4A3B');
    const oldModel = buildResonanceCardModel(
      makeResult({
        dateKey: '2026-01-15',
        colour: oldEvergreen,
        season: 'winter',
      }),
    );
    expect(oldModel.palette).toEqual(RETIRED_WINTER_COLOURS);
    expect(oldModel.palette).toHaveLength(12);
    expect(oldModel.colourIndex).toBe(7);
    expect(oldModel.hasChamber).toBe(true);
    expect(oldModel.colour.hex).toBe('#2C4A3B');
    expect(oldModel.colour.name).toBe('Evergreen');

    const newEvergreen = getPaletteForSeasonKey('winter')[0];
    expect(newEvergreen.hex).toBe('#145A32');
    const newModel = buildResonanceCardModel(
      makeResult({
        dateKey: '2027-01-15',
        colour: newEvergreen,
        season: 'winter',
      }),
    );
    expect(newModel.palette).toEqual(getPaletteForSeasonKey('winter'));
    expect(newModel.colourIndex).toBe(0);
    expect(newModel.colour.hex).toBe('#145A32');
  });

  it('preserves a legacy colour with no chamber while keeping the date palette', () => {
    const legacy = {
      id: 'navy-blue',
      name: 'Navy Blue',
      hex: '#1B2A4A',
      light: false,
      texture: { finish: 'satin', grain: 0.08, sheen: 0.3, highlight: 0.2 },
    };
    const model = buildResonanceCardModel(
      makeResult({ dateKey: '2027-07-15', colour: legacy }),
    );
    expect(model.colourIndex).toBe(-1);
    expect(model.hasChamber).toBe(false);
    expect(model.wheelAngleDeg).toBe(0);
    expect(model.palette).toEqual(getPaletteForSeasonKey('summer'));
    expect(model.colour).toMatchObject(legacy);
    expect(model.ambient.colour).toBe('#1B2A4A');
  });
});

describe('Resonance Card model — independent reading values', () => {
  it('keeps all 30 Sparks verbatim', () => {
    expect(LITTLE_SPARKS).toHaveLength(30);
    for (const spark of LITTLE_SPARKS) {
      const model = buildResonanceCardModel(makeResult({ spark }));
      expect(model.spark).toEqual({ id: spark.id, message: spark.message });
      expect(model.sparkMessage).toBe(spark.message);
    }
  });

  it.each([
    [5, 'Low Resonance', 'low'],
    [30, 'Low Resonance', 'low'],
    [31, 'Medium Resonance', 'medium'],
    [65, 'Medium Resonance', 'medium'],
    [66, 'High Resonance', 'high'],
    [100, 'High Resonance', 'high'],
  ])('maps %i%% to %s', (percentage, label, tierId) => {
    const model = buildResonanceCardModel(makeResult({ percentage }));
    expect(model.percentage).toBe(percentage);
    expect(model.tierLabel).toBe(label);
    expect(model.tierId).toBe(tierId);
  });

  it('keeps percentage and Lucky Number independent', () => {
    const lowHigh = buildResonanceCardModel(
      makeResult({ percentage: 5, luckyNumber: 50 }),
    );
    expect(lowHigh.percentage).toBe(5);
    expect(lowHigh.luckyNumber).toBe(50);
    expect(lowHigh.tierLabel).toBe('Low Resonance');

    const highLow = buildResonanceCardModel(
      makeResult({ percentage: 100, luckyNumber: 1 }),
    );
    expect(highLow.percentage).toBe(100);
    expect(highLow.luckyNumber).toBe(1);
    expect(highLow.tierLabel).toBe('High Resonance');

    for (const luckyNumber of [1, 5, 50]) {
      const model = buildResonanceCardModel(makeResult({ luckyNumber }));
      expect(model.luckyNumber).toBe(luckyNumber);
    }
  });

  it('uses the stored Spark message and labels from production config', () => {
    const result = makeResult();
    result.spark = { id: 'spark-01', message: '  A stored custom message.  ' };
    const model = buildResonanceCardModel(result);
    expect(model.sparkMessage).toBe('A stored custom message.');
    expect(model.labels).toEqual({
      colourHeading: 'YOUR LUCKY COLOUR',
      numberHeading: 'YOUR LUCKY NUMBER',
      sparkHeading: 'LITTLE SPARK',
      resonanceHeading: 'RESONANCE',
      range: '1 – 50',
    });
    expect(model.url).toBe(SHARE_URL);
    expect(model.urlHost).toBe('luckypickcanada.ca');
    expect(model.notice).toBe(ENTERTAINMENT_DISCLAIMER);
  });
});

describe('Resonance Card model — validation and immutability', () => {
  it('rejects invalid dates, results and missing values with typed errors', () => {
    const cases = [
      null,
      {},
      { ...makeResult(), dateKey: 'not-a-date' },
      { ...makeResult(), dateKey: '2026-02-30' },
      { ...makeResult(), percentage: 4 },
      { ...makeResult(), percentage: 101 },
      { ...makeResult(), percentage: 5.5 },
      { ...makeResult(), luckyNumber: undefined },
      { ...makeResult(), luckyNumber: 51 },
      {
        ...makeResult(),
        colour: { id: 'not-a-colour', name: 'X', hex: '#000000' },
      },
      { ...makeResult(), spark: { id: 'missing-spark', message: 'X' } },
    ];
    for (const value of cases) {
      expect(() => buildResonanceCardModel(value)).toThrow(ResonanceCardError);
    }
    try {
      buildResonanceCardModel({ ...makeResult(), dateKey: '2026-02-30' });
    } catch (error) {
      expect(error.code).toBe('invalid-date');
    }
  });

  it('returns a frozen model without mutating the input or production palettes', () => {
    const paletteBefore = JSON.stringify(getPaletteForSeasonKey('summer'));
    const result = makeResult({ dateKey: '2027-07-15' });
    const resultBefore = JSON.stringify(result);
    const model = buildResonanceCardModel(result);

    expect(JSON.stringify(result)).toBe(resultBefore);
    expect(JSON.stringify(getPaletteForSeasonKey('summer'))).toBe(
      paletteBefore,
    );
    expect(Object.isFrozen(model)).toBe(true);
    expect(Object.isFrozen(model.season)).toBe(true);
    expect(Object.isFrozen(model.colour)).toBe(true);
    expect(Object.isFrozen(model.colour.texture)).toBe(true);
    expect(Object.isFrozen(model.spark)).toBe(true);
    expect(Object.isFrozen(model.palette)).toBe(true);
    expect(Object.isFrozen(model.ambient)).toBe(true);
    expect(Object.isFrozen(model.labels)).toBe(true);

    // Mutating the caller's input after building cannot change the card.
    result.colour.hex = '#000000';
    result.colour.texture.grain = 0.99;
    result.spark.message = 'Changed';
    expect(model.colour.hex).not.toBe('#000000');
    expect(model.colour.texture.grain).not.toBe(0.99);
    expect(model.sparkMessage).not.toBe('Changed');
  });

  it('exposes stage, cause and human reasons for typed card errors', () => {
    const cause = new Error('network down');
    const error = new ResonanceCardError('fonts-unavailable', 'Fonts failed.', {
      stage: 'fonts',
      cause,
    });
    expect(error.name).toBe('ResonanceCardError');
    expect(error.code).toBe('fonts-unavailable');
    expect(error.stage).toBe('fonts');
    expect(error.cause).toBe(cause);
    expect(describeResonanceCardError(error)).toBe(
      'The card fonts could not be loaded.',
    );
    expect(describeResonanceCardError({ code: 'preview-decode-failed' })).toBe(
      'The generated card PNG could not be decoded for preview.',
    );
    expect(describeResonanceCardError({ code: 'unknown-code' })).toBe(
      'An unexpected error stopped the card from being prepared.',
    );
  });
});
