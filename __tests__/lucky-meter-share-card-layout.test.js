import { describe, expect, it } from 'vitest';
import {
  CAMERA_FOV,
  CHAMBER_DEGREES,
  METER_LAYOUT,
  POINTER_ANGLE_DEGREES,
  WELL_RADIUS,
  normalizeDegrees,
} from '../app/lib/lucky-meter/meter-layout';
import { LITTLE_SPARKS } from '../app/lib/lucky-meter/sparks-and-seasonal-colours';
import {
  CARD_REGIONS,
  CARD_TEXT_LIMITS,
  SHARE_CARD_HEIGHT,
  SHARE_CARD_WIDTH,
  auditCardTextFit,
  fitColourName,
  fitLuckyNumber,
  fitPercentage,
  fitSingleLine,
  fitTier,
  fontSpecToCss,
  getShareCardFraming,
  projectCardPoint,
  wheelAngleForIndex,
  wrapQuote,
} from '../app/lib/lucky-meter/share-card-layout';

const fakeMeasure =
  (factor = 0.6) =>
  (text, spec) =>
    Array.from(String(text ?? '')).length * spec.size * factor;

describe('Resonance Card framing and fixed regions', () => {
  it('projects the production wheel, banner and vessel into the approved card bounds', () => {
    const framing = getShareCardFraming();
    expect(framing.width).toBe(1200);
    expect(framing.height).toBe(1500);
    expect(framing.aspect).toBeCloseTo(0.8, 6);
    expect(framing.fov).toBe(32);
    expect(framing.fov).toBe(CAMERA_FOV);
    expect(framing.wheelCenterX).toBe(600);
    expect(framing.wheelCenterY).toBe(410);
    expect(framing.wheelLipDiameter).toBe(420);
    expect(framing.wheelLipRadiusPx).toBe(210);
    expect(framing.wellRadiusPx).toBeCloseTo(89.4, 1);
    expect(framing.wellRadiusPx).toBeCloseTo(
      WELL_RADIUS * (420 / (2 * METER_LAYOUT.wheel.lipRadius)),
      6,
    );
    expect(CARD_REGIONS.medallion.radius).toBeCloseTo(framing.wellRadiusPx, 6);

    const wheelCentre = projectCardPoint({
      x: METER_LAYOUT.wheel.x,
      y: METER_LAYOUT.wheel.y,
    });
    expect(wheelCentre.x).toBeCloseTo(600, 6);
    expect(wheelCentre.y).toBeCloseTo(410, 6);

    const lipEdge = projectCardPoint({
      x: METER_LAYOUT.wheel.x + METER_LAYOUT.wheel.lipRadius,
      y: METER_LAYOUT.wheel.y,
    });
    expect((lipEdge.x - wheelCentre.x) * 2).toBeCloseTo(420, 6);

    const bannerTop = projectCardPoint({
      x: METER_LAYOUT.banner.x,
      y: METER_LAYOUT.banner.y + METER_LAYOUT.banner.height / 2,
    });
    expect(bannerTop.y).toBeGreaterThan(152);
    expect(bannerTop.y).toBeLessThan(168);
    expect(Math.abs(bannerTop.y - 160)).toBeLessThan(8);

    const vesselFoot = projectCardPoint({
      x: METER_LAYOUT.vessel.x,
      y: METER_LAYOUT.vessel.y - METER_LAYOUT.vessel.height / 2,
    });
    expect(vesselFoot.y).toBeGreaterThan(774);
    expect(vesselFoot.y).toBeLessThan(790);
    expect(Math.abs(vesselFoot.y - 782)).toBeLessThan(8);
    expect(vesselFoot.x).toBeLessThan(600);
  });

  it('keeps every fixed region inside the frame and clear of its neighbours', () => {
    const frame = CARD_REGIONS.frameInner;
    const inside = (rect) =>
      rect.x >= frame.x &&
      rect.y >= frame.y &&
      rect.x + rect.width <= frame.x + frame.width &&
      rect.y + rect.height <= frame.y + frame.height;

    for (const [name, region] of Object.entries(CARD_REGIONS)) {
      if (
        name === 'frameOuter' ||
        name === 'frameInner' ||
        name === 'medallion'
      ) {
        continue;
      }
      expect(inside(region), `${name} must stay inside the inner frame`).toBe(
        true,
      );
    }
    expect(CARD_REGIONS.frameOuter.x).toBe(24);
    expect(CARD_REGIONS.frameOuter.y).toBe(24);
    expect(CARD_REGIONS.frameOuter.width).toBe(1152);
    expect(CARD_REGIONS.frameOuter.height).toBe(1452);
    expect(CARD_REGIONS.frameInner.x).toBe(40);
    expect(CARD_REGIONS.frameInner.y).toBe(40);
    expect(CARD_REGIONS.frameInner.width).toBe(1120);
    expect(CARD_REGIONS.frameInner.height).toBe(1420);

    const overlaps = (a, b) =>
      a.x < b.x + b.width &&
      a.x + a.width > b.x &&
      a.y < b.y + b.height &&
      a.y + a.height > b.y;

    expect(overlaps(CARD_REGIONS.plaqueLeft, CARD_REGIONS.plaqueRight)).toBe(
      false,
    );
    expect(overlaps(CARD_REGIONS.plaqueLeft, CARD_REGIONS.footer)).toBe(false);
    expect(overlaps(CARD_REGIONS.plaqueRight, CARD_REGIONS.footer)).toBe(false);
    expect(overlaps(CARD_REGIONS.spark, CARD_REGIONS.plaqueLeft)).toBe(false);
    expect(overlaps(CARD_REGIONS.spark, CARD_REGIONS.plaqueRight)).toBe(false);
    expect(overlaps(CARD_REGIONS.masthead, CARD_REGIONS.topRule)).toBe(false);
    expect(overlaps(CARD_REGIONS.brandRow, CARD_REGIONS.url)).toBe(false);
    expect(overlaps(CARD_REGIONS.url, CARD_REGIONS.notice)).toBe(false);
    expect(
      CARD_REGIONS.sparkQuote.y + CARD_REGIONS.sparkQuote.height,
    ).toBeLessThanOrEqual(CARD_REGIONS.sparkOrnament.y);
    expect(
      CARD_REGIONS.sparkOrnament.y + CARD_REGIONS.sparkOrnament.height,
    ).toBeLessThanOrEqual(CARD_REGIONS.plaqueLeft.y);
    expect(CARD_REGIONS.medallion.x).toBe(600);
    expect(CARD_REGIONS.medallion.y).toBe(410);
    expect(CARD_REGIONS.medallion.radius).toBeCloseTo(89.4, 1);
    expect(
      CARD_REGIONS.medallion.x - CARD_REGIONS.medallion.radius,
    ).toBeGreaterThan(CARD_REGIONS.frameInner.x);
    expect(SHARE_CARD_WIDTH).toBe(1200);
    expect(SHARE_CARD_HEIGHT).toBe(1500);
  });

  it('computes the landing angle for every chamber', () => {
    expect(wheelAngleForIndex(0)).toBe(POINTER_ANGLE_DEGREES);
    expect(wheelAngleForIndex(3)).toBe(135);
    expect(wheelAngleForIndex(11)).toBe(
      normalizeDegrees(POINTER_ANGLE_DEGREES - 11 * CHAMBER_DEGREES),
    );
    expect(wheelAngleForIndex(-1)).toBe(0);
    expect(wheelAngleForIndex(1.5)).toBe(0);
  });
});

describe('Resonance Card text fitting', () => {
  it('formats CSS font shorthands from production family keys', () => {
    expect(
      fontSpecToCss({ size: 42, weight: 700, familyKey: 'playfair' }),
    ).toContain('700 42px');
    expect(
      fontSpecToCss({
        size: 38,
        weight: 600,
        familyKey: 'playfair',
        style: 'italic',
      }),
    ).toMatch(/^italic 600 38px/);
    expect(
      fontSpecToCss({ size: 20, weight: 700, family: '"Custom", serif' }),
    ).toBe('700 20px "Custom", serif');
  });

  it('shrinks single-line text only within its floor and never truncates', () => {
    const measure = fakeMeasure(0.55);
    const fits = fitSingleLine(measure, 'Prairie Sunflower', {
      maxWidth: 304,
      maxSize: 42,
      minSize: 32,
      weight: 700,
      familyKey: 'playfair',
    });
    expect(fits.fitted).toBe(true);
    expect(fits.size).toBe(32);
    expect(fits.width).toBeLessThanOrEqual(304);

    const short = fitSingleLine(measure, 'Maple Red', {
      maxWidth: 304,
      maxSize: 42,
      minSize: 32,
    });
    expect(short.size).toBe(42);
    expect(short.fitted).toBe(true);

    const impossible = fitSingleLine(measure, 'A'.repeat(80), {
      maxWidth: 100,
      maxSize: 42,
      minSize: 32,
    });
    expect(impossible.fitted).toBe(false);
    expect(impossible.size).toBe(32);
    expect(impossible.width).toBeGreaterThan(100);
  });

  it('reduces tracking within its bounds before shrinking below the floor', () => {
    const measure = fakeMeasure(0.6);
    const reduced = fitSingleLine(measure, 'ABCDEFGHIJ', {
      maxWidth: 140,
      maxSize: 20,
      minSize: 10,
      tracking: 5,
      minTracking: 1,
    });
    expect(reduced.fitted).toBe(true);
    expect(reduced.size).toBe(20);
    expect(reduced.tracking).toBeLessThan(5);
    expect(reduced.tracking).toBeGreaterThanOrEqual(1);
    expect(reduced.width).toBeLessThanOrEqual(140);

    const shrunk = fitSingleLine(measure, 'ABCDEFGHIJ', {
      maxWidth: 123,
      maxSize: 20,
      minSize: 10,
      tracking: 5,
      minTracking: 1,
    });
    expect(shrunk.fitted).toBe(true);
    expect(shrunk.size).toBe(19);
    expect(shrunk.tracking).toBe(1);

    const floor = fitSingleLine(measure, 'ABCDEFGHIJ', {
      maxWidth: 50,
      maxSize: 20,
      minSize: 10,
      tracking: 5,
      minTracking: 1,
    });
    expect(floor.fitted).toBe(false);
    expect(floor.size).toBe(10);
    expect(floor.tracking).toBe(1);
  });

  it('wraps the longest Spark into at most two lines without dropping words', () => {
    const longest = LITTLE_SPARKS.reduce((current, spark) =>
      spark.message.length > current.message.length ? spark : current,
    );
    const measure = fakeMeasure(0.5);
    const wrapped = wrapQuote(measure, `“${longest.message}”`, {
      ...CARD_TEXT_LIMITS.spark,
    });
    expect(wrapped.fitted).toBe(true);
    expect(wrapped.lines.length).toBeLessThanOrEqual(2);
    expect(wrapped.size).toBeGreaterThanOrEqual(32);
    expect(wrapped.size).toBeLessThanOrEqual(38);
    expect(wrapped.lines.join(' ')).toBe(`“${longest.message}”`);
    expect(wrapped.lineHeight).toBe(Math.round(wrapped.size * 1.24));

    const impossible = wrapQuote(
      fakeMeasure(3),
      'one two three four five six seven eight nine ten',
      { ...CARD_TEXT_LIMITS.spark },
    );
    expect(impossible.fitted).toBe(false);
    expect(impossible.size).toBe(32);
    expect(impossible.lines.join(' ')).toBe(
      'one two three four five six seven eight nine ten',
    );
  });

  it('fits percentages, tiers, colour names and Lucky Numbers within their floors', () => {
    const measure = fakeMeasure(0.55);
    const percentage = fitPercentage(measure, 5);
    expect(percentage.fitted).toBe(true);
    expect(percentage.size).toBe(64);
    expect(percentage.percentSize).toBeCloseTo(64 * 0.42, 6);
    expect(percentage.width).toBeLessThanOrEqual(136);

    const hundred = fitPercentage(measure, 100);
    expect(hundred.fitted).toBe(true);
    expect(hundred.size).toBeGreaterThanOrEqual(48);
    expect(hundred.width).toBeLessThanOrEqual(136);

    const impossiblePercentage = fitPercentage(fakeMeasure(5), 100);
    expect(impossiblePercentage.fitted).toBe(false);
    expect(impossiblePercentage.size).toBe(48);

    const tier = fitTier(measure, 'MEDIUM RESONANCE');
    expect(tier.fitted).toBe(true);
    expect(tier.size).toBeGreaterThanOrEqual(10);
    expect(tier.width).toBeLessThanOrEqual(136);
    expect(fitTier(fakeMeasure(5), 'MEDIUM RESONANCE').fitted).toBe(false);

    const colour = fitColourName(measure, 'Prairie Sunflower');
    expect(colour.fitted).toBe(true);
    expect(colour.size).toBe(32);
    expect(fitColourName(fakeMeasure(5), 'Prairie Sunflower').fitted).toBe(
      false,
    );

    const number = fitLuckyNumber(measure, 50);
    expect(number.fitted).toBe(true);
    expect(number.size).toBe(96);
    expect(number.width).toBeLessThanOrEqual(210);
    const impossibleNumber = fitLuckyNumber(fakeMeasure(5), 50);
    expect(impossibleNumber.fitted).toBe(false);
    expect(impossibleNumber.size).toBe(64);
  });

  it('audits the complete content sets and reports failures instead of hiding them', () => {
    const measure = fakeMeasure(0.45);
    const passing = auditCardTextFit({
      measure,
      sparks: LITTLE_SPARKS.map((spark) => `“${spark.message}”`),
      colours: ['Prairie Sunflower', 'Maple Red', 'Silver Frost'],
      percentages: [5, 31, 66, 100],
      tiers: ['LOW RESONANCE', 'MEDIUM RESONANCE', 'HIGH RESONANCE'],
      numbers: [1, 5, 50],
      seasons: [
        'SPRING EDITION',
        'SUMMER EDITION',
        'AUTUMN EDITION',
        'WINTER EDITION',
      ],
      dates: ['JULY 15, 2027 · No. 196', 'DECEMBER 31, 2028 · No. 366'],
      notice:
        'FOR ENTERTAINMENT ONLY — NOT LOTTERY PREDICTIONS OR PROMISES OF WINNING.',
    });
    expect(passing.passed).toBe(true);
    expect(passing.failures).toEqual([]);
    expect(passing.checks.sparks).toHaveLength(30);
    expect(passing.checks.colours).toHaveLength(3);
    expect(passing.checks.percentages).toHaveLength(4);
    expect(passing.checks.numbers).toHaveLength(3);

    const failing = auditCardTextFit({
      measure: fakeMeasure(5),
      sparks: [
        '“A deliberately overlong Spark that cannot fit in two lines at the floor size.”',
      ],
      colours: ['Prairie Sunflower'],
      percentages: [100],
      numbers: [50],
      notice: 'NOTICE',
    });
    expect(failing.passed).toBe(false);
    expect(failing.failures.length).toBeGreaterThan(0);
    expect(failing.failures.map((failure) => failure.group)).toEqual(
      expect.arrayContaining(['spark', 'colour', 'percentage', 'number']),
    );
  });
});
