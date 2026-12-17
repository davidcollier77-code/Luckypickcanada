import { expect, test } from '@playwright/test';
import {
  ENTERTAINMENT_DISCLAIMER,
  SHARE_URL,
} from '../../app/lib/lucky-meter/config';
import {
  ALL_COLOURS,
  LITTLE_SPARKS,
  SEASONS,
} from '../../app/lib/lucky-meter/sparks-and-seasonal-colours';
import {
  CARD_REGIONS,
  CARD_TEXT_LIMITS,
  auditCardTextFit,
} from '../../app/lib/lucky-meter/share-card-layout';

type FontSpec = {
  size: number;
  weight?: number;
  familyKey?: string;
  style?: string;
  tracking?: number;
};

type MeasurementRequest = {
  text: string;
  familyKey: string;
  style: string;
  weight: number;
  size: number;
  chars: boolean;
};

const FONT_CHECKS = [
  ['700 64px', 'cinzel'],
  ['600 16px', 'cinzel'],
  ['700 64px', 'playfair'],
  ['italic 600 38px', 'playfair'],
  ['500 13px', 'manrope'],
  ['600 13px', 'manrope'],
  ['700 13px', 'manrope'],
  ['800 48px', 'manrope'],
] as const;

function requestKey(text: string, spec: FontSpec): string {
  const familyKey = spec.familyKey || 'playfair';
  const style = spec.style || 'normal';
  const weight = spec.weight ?? 700;
  const chars = (Number(spec.tracking) || 0) > 0 ? 'chars' : 'whole';
  return `${familyKey}|${style}|${weight}|${spec.size}|${chars}|${text}`;
}

function makeRequest(text: string, spec: FontSpec): MeasurementRequest {
  return {
    text,
    familyKey: spec.familyKey || 'playfair',
    style: spec.style || 'normal',
    weight: spec.weight ?? 700,
    size: spec.size,
    chars: (Number(spec.tracking) || 0) > 0,
  };
}

function dateLabelFor(year: number, month: number, day: number) {
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  const formatted = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
  const ordinal =
    Math.round(
      (Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 1)) / 86400000,
    ) + 1;
  return `${formatted.toUpperCase()} · No. ${ordinal}`;
}

function longestDateLabels() {
  const labels = new Set<string>();
  for (let month = 1; month <= 12; month += 1) {
    const days = new Date(Date.UTC(2028, month, 0)).getUTCDate();
    for (let day = 1; day <= days; day += 1) {
      labels.add(dateLabelFor(2028, month, day));
    }
  }
  const sorted = [...labels].sort(
    (a, b) => b.length - a.length || a.localeCompare(b),
  );
  return [sorted[0], 'DECEMBER 31, 2028 · No. 366', 'JULY 15, 2027 · No. 196'];
}

function sparkCandidates() {
  const candidates = new Set<string>();
  for (const spark of LITTLE_SPARKS) {
    const quoted = `“${spark.message}”`;
    candidates.add(quoted);
    const words = quoted.split(/\s+/).filter(Boolean);
    for (let start = 0; start < words.length; start += 1) {
      for (let end = start; end < words.length; end += 1) {
        candidates.add(words.slice(start, end + 1).join(' '));
      }
    }
  }
  return [...candidates];
}

test.describe('Resonance Card real-font fit audit', () => {
  test('fits all Sparks, colours, percentages, numbers, seasons, dates, URL and notice', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => {
      const styles = window.getComputedStyle(document.documentElement);
      return (
        styles.getPropertyValue('--font-cinzel').trim().length > 0 &&
        styles.getPropertyValue('--font-playfair').trim().length > 0 &&
        styles.getPropertyValue('--font-manrope').trim().length > 0
      );
    });

    const families = await page.evaluate(
      async (checks) => {
        const styles = window.getComputedStyle(document.documentElement);
        const primary = (variable: string) =>
          styles.getPropertyValue(variable).trim().split(',')[0].trim();
        const resolved = {
          cinzel: primary('--font-cinzel'),
          playfair: primary('--font-playfair'),
          manrope: primary('--font-manrope'),
        };
        await Promise.all(
          checks.map(([style, key]) =>
            document.fonts.load(`${style} ${resolved[key]}`),
          ),
        );
        await document.fonts.ready;
        const missing = checks.filter(
          ([style, key]) => !document.fonts.check(`${style} ${resolved[key]}`),
        );
        if (missing.length > 0) {
          throw new Error(
            `Production fonts not ready: ${JSON.stringify(missing)}`,
          );
        }
        return resolved;
      },
      FONT_CHECKS as unknown as [string, 'cinzel' | 'playfair' | 'manrope'][],
    );

    const sparks = LITTLE_SPARKS.map((spark) => `“${spark.message}”`);
    const colours = ALL_COLOURS.map((colour) => colour.name);
    const percentages = Array.from({ length: 96 }, (_, index) => index + 5);
    const tiers = ['LOW RESONANCE', 'MEDIUM RESONANCE', 'HIGH RESONANCE'];
    const numbers = Array.from({ length: 50 }, (_, index) => index + 1);
    const seasons = SEASONS.map(
      (season) => `${season.name.toUpperCase()} EDITION`,
    );
    const dates = longestDateLabels();
    const url = new URL(SHARE_URL).host.replace(/^www\./i, '');
    const notice = ENTERTAINMENT_DISCLAIMER.toUpperCase();

    const content = {
      sparks,
      colours,
      percentages,
      tiers,
      numbers,
      seasons,
      dates,
      url,
      notice,
      brand: 'LUCKY PICK CANADA',
      footerBrand: 'LUCKY PICK CANADA',
    };

    // Pass 1: record every (text, font spec) the production helpers request.
    // Returning an oversized width forces each helper through every size step
    // and tracking reduction so the real-font pass below has every measurement.
    const requests = new Map<string, MeasurementRequest>();
    const record = (text: string, spec: FontSpec) => {
      const key = requestKey(text, spec);
      if (!requests.has(key)) requests.set(key, makeRequest(text, spec));
      return 1e9;
    };
    auditCardTextFit({ measure: record, ...content });

    // wrapQuote measures contiguous word sequences; record every candidate at
    // each Spark size so the real-font pass can wrap without approximations.
    for (const candidate of sparkCandidates()) {
      for (
        let size = CARD_TEXT_LIMITS.spark.maxSize;
        size >= CARD_TEXT_LIMITS.spark.minSize;
        size -= 1
      ) {
        record(candidate, {
          size,
          weight: 600,
          familyKey: 'playfair',
          style: 'italic',
          tracking: 0,
        });
      }
    }

    const requestList = [...requests.values()];
    const widths = await page.evaluate(
      ({ list, resolvedFamilies }) => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('2D canvas unavailable for font audit');
        return list.map((request) => {
          const family = resolvedFamilies[request.familyKey];
          const style = request.style === 'italic' ? 'italic ' : '';
          ctx.font = `${style}${request.weight} ${request.size}px ${family}`;
          if (request.chars) {
            let width = 0;
            for (const char of Array.from(request.text)) {
              width += ctx.measureText(char).width;
            }
            return width;
          }
          return ctx.measureText(request.text).width;
        });
      },
      { list: requestList, resolvedFamilies: families },
    );

    const measured = new Map<string, number>();
    requestList.forEach((request, index) => {
      const key = `${request.familyKey}|${request.style}|${request.weight}|${request.size}|${request.chars ? 'chars' : 'whole'}|${request.text}`;
      measured.set(key, widths[index]);
    });
    const measure = (text: string, spec: FontSpec) => {
      const key = requestKey(text, spec);
      const width = measured.get(key);
      if (width === undefined) {
        throw new Error(`Missing browser measurement for ${key}`);
      }
      return width;
    };

    const audit = auditCardTextFit({ measure, ...content });
    expect(audit.failures).toEqual([]);
    expect(audit.passed).toBe(true);
    expect(audit.checks.sparks).toHaveLength(30);
    expect(audit.checks.colours).toHaveLength(48);
    expect(audit.checks.percentages).toHaveLength(96);
    expect(audit.checks.tiers).toHaveLength(3);
    expect(audit.checks.numbers).toHaveLength(50);
    expect(audit.checks.seasons).toHaveLength(4);
    expect(audit.checks.dates.length).toBeGreaterThanOrEqual(2);

    for (const spark of audit.checks.sparks) {
      expect(spark.passed).toBe(true);
      expect(spark.lines.length).toBeLessThanOrEqual(2);
      expect(spark.size).toBeGreaterThanOrEqual(32);
      expect(spark.size).toBeLessThanOrEqual(38);
      expect(spark.height).toBeLessThanOrEqual(CARD_REGIONS.sparkQuote.height);
      expect(spark.lines.join(' ')).toBe(spark.key);
    }
    for (const colour of audit.checks.colours) {
      expect(colour.passed).toBe(true);
      expect(colour.size).toBeGreaterThanOrEqual(32);
      expect(colour.size).toBeLessThanOrEqual(42);
      expect(colour.width).toBeLessThanOrEqual(
        CARD_TEXT_LIMITS.colourName.maxWidth,
      );
    }
    for (const percentage of audit.checks.percentages) {
      expect(percentage.passed).toBe(true);
      expect(percentage.size).toBeGreaterThanOrEqual(48);
      expect(percentage.size).toBeLessThanOrEqual(64);
      expect(percentage.width).toBeLessThanOrEqual(
        CARD_TEXT_LIMITS.percentage.maxWidth,
      );
    }
    for (const tier of audit.checks.tiers) {
      expect(tier.passed).toBe(true);
      expect(tier.size).toBeGreaterThanOrEqual(10);
      expect(tier.width).toBeLessThanOrEqual(CARD_TEXT_LIMITS.tier.maxWidth);
    }
    for (const number of audit.checks.numbers) {
      expect(number.passed).toBe(true);
      expect(number.size).toBeGreaterThanOrEqual(64);
      expect(number.size).toBeLessThanOrEqual(96);
      expect(number.width).toBeLessThanOrEqual(
        CARD_TEXT_LIMITS.luckyNumber.maxWidth,
      );
    }
    for (const season of audit.checks.seasons) {
      expect(season.passed).toBe(true);
      expect(season.size).toBeGreaterThanOrEqual(14);
    }
    for (const date of audit.checks.dates) {
      expect(date.passed).toBe(true);
      expect(date.size).toBeGreaterThanOrEqual(10);
    }
    expect(audit.checks.url.passed).toBe(true);
    expect(audit.checks.url.size).toBeGreaterThanOrEqual(36);
    expect(audit.checks.notice.passed).toBe(true);
    expect(audit.checks.notice.size).toBeGreaterThanOrEqual(8);
    expect(audit.checks.brand.passed).toBe(true);
    expect(audit.checks.footerBrand.passed).toBe(true);

    // 390 CSS px preview readability thresholds (card backing store is 1200 px).
    const scale = 390 / 1200;
    const minSpark = Math.min(
      ...audit.checks.sparks.map((entry) => entry.size),
    );
    const minColour = Math.min(
      ...audit.checks.colours.map((entry) => entry.size),
    );
    const minPercentage = Math.min(
      ...audit.checks.percentages.map((entry) => entry.size),
    );
    const minNumber = Math.min(
      ...audit.checks.numbers.map((entry) => entry.size),
    );
    expect(minSpark * scale).toBeGreaterThanOrEqual(10);
    expect(minColour * scale).toBeGreaterThanOrEqual(10);
    expect(minPercentage * scale).toBeGreaterThanOrEqual(15);
    expect(minNumber * scale).toBeGreaterThanOrEqual(31);
    expect(audit.checks.url.size * scale).toBeGreaterThanOrEqual(15);
  });
});
