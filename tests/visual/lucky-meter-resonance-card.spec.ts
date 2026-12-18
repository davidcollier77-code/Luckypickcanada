import { expect, test } from '@playwright/test';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import sharp from 'sharp';
import {
  ENTERTAINMENT_DISCLAIMER,
  SHARE_URL,
} from '../../app/lib/lucky-meter/config';
import {
  LITTLE_SPARKS,
  RETIRED_WINTER_COLOURS,
  getPaletteForSeasonKey,
} from '../../app/lib/lucky-meter/sparks-and-seasonal-colours';
import { buildShareText } from '../../app/lib/lucky-meter/share';
import { STORAGE_KEY, buildState, seed } from './helpers/lucky-meter-state';

const EVIDENCE = 'specs/316-resonance-card-reliability/evidence';
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

type CardSeed = {
  name: string;
  dateKey: string;
  season: 'spring' | 'summer' | 'autumn' | 'winter';
  tierId: 'low' | 'medium' | 'high';
  percentage: number;
  luckyNumber: number;
  colour: {
    id: string;
    name: string;
    hex: string;
    light: boolean;
    texture: {
      finish: string;
      grain: number;
      sheen: number;
      highlight?: number;
    };
  };
  spark: { id: string; message: string };
  palette: readonly { hex: string }[];
  evidenceFile?: string;
};

type RealVisitor = {
  name: string;
  dateKey: string;
  season: 'winter' | 'spring' | 'summer' | 'autumn';
  randomValues: [number, number, number, number];
  expected: {
    percentage: number;
    tierLabel: string;
    luckyNumber: number;
    colourName: string;
    colourHex: string;
    sparkId: string;
    sparkMessage: string;
  };
  evidenceFile?: string;
};

const SUMMER_PALETTE = getPaletteForSeasonKey('summer');
const SPRING_PALETTE = getPaletteForSeasonKey('spring');
const AUTUMN_PALETTE = getPaletteForSeasonKey('autumn');
const RETIRED_EVERGREEN = RETIRED_WINTER_COLOURS.find(
  (colour) => colour.id === 'winter-evergreen',
)!;

// Boundary fixture only: 5% / 5 is a valid reading, never a production
// default, the primary preview, or saved evidence for the card experience.
const BOUNDARY_FIVE: CardSeed = {
  name: 'boundary-5',
  dateKey: '2027-07-15',
  season: 'summer',
  tierId: 'low',
  percentage: 5,
  luckyNumber: 5,
  colour: SUMMER_PALETTE[3],
  spark: LITTLE_SPARKS[0],
  palette: SUMMER_PALETTE,
};

const SEASONAL_SEEDS: CardSeed[] = [
  {
    name: 'spring',
    dateKey: '2027-04-15',
    season: 'spring',
    tierId: 'high',
    percentage: 72,
    luckyNumber: 15,
    colour: SPRING_PALETTE[1],
    spark: LITTLE_SPARKS[29],
    palette: SPRING_PALETTE,
  },
  {
    name: 'autumn',
    dateKey: '2027-10-15',
    season: 'autumn',
    tierId: 'medium',
    percentage: 52,
    luckyNumber: 42,
    colour: AUTUMN_PALETTE[0],
    spark: LITTLE_SPARKS[14],
    palette: AUTUMN_PALETTE,
  },
  {
    name: 'winter-retired',
    dateKey: '2026-01-15',
    season: 'winter',
    tierId: 'low',
    percentage: 24,
    luckyNumber: 12,
    colour: RETIRED_EVERGREEN,
    spark: LITTLE_SPARKS[4],
    palette: RETIRED_WINTER_COLOURS,
  },
  {
    name: 'high-100',
    dateKey: '2027-07-15',
    season: 'summer',
    tierId: 'high',
    percentage: 100,
    luckyNumber: 50,
    colour: SUMMER_PALETTE[11],
    spark: LITTLE_SPARKS[0],
    palette: SUMMER_PALETTE,
  },
  {
    name: 'medium-31',
    dateKey: '2027-07-15',
    season: 'summer',
    tierId: 'medium',
    percentage: 31,
    luckyNumber: 1,
    colour: SUMMER_PALETTE[4],
    spark: LITTLE_SPARKS[14],
    palette: SUMMER_PALETTE,
  },
];

// Real Start-to-Share visitors. The four random draws are injected only for
// deterministic repeatability; the production flow still creates, persists,
// displays and shares the reading without any test hook in application code.
// These values match the readings observed from a real-random production run.
const REAL_VISITORS: RealVisitor[] = [
  {
    name: 'winter',
    dateKey: '2027-01-15',
    season: 'winter',
    randomValues: [0.7135416666666666, 0.31, 0.04, 0.25],
    expected: {
      percentage: 73,
      tierLabel: 'High Resonance',
      luckyNumber: 16,
      colourName: 'Evergreen',
      colourHex: '#145A32',
      sparkId: 'spark-08',
      sparkMessage:
        'You can be proud of a quiet, unglamorous kind of progress.',
    },
  },
  {
    name: 'spring',
    dateKey: '2027-04-15',
    season: 'spring',
    randomValues: [0.6927083333333334, 0.89, 0.125, 0.75],
    expected: {
      percentage: 71,
      tierLabel: 'High Resonance',
      luckyNumber: 45,
      colourName: 'Blossom Blush',
      colourHex: '#D4809A',
      sparkId: 'spark-23',
      sparkMessage:
        'Say the appreciative thing out loud while the moment is here.',
    },
    evidenceFile: 'card-real-spring.png',
  },
  {
    name: 'summer',
    dateKey: '2027-07-15',
    season: 'summer',
    randomValues: [0.109375, 0.51, 0.20833333333333334, 0.2833333333333333],
    expected: {
      percentage: 15,
      tierLabel: 'Low Resonance',
      luckyNumber: 26,
      colourName: 'Wildflower Gold',
      colourHex: '#E0B23C',
      sparkId: 'spark-09',
      sparkMessage:
        'One honest conversation can clear more space than a week of worrying.',
    },
  },
  {
    name: 'autumn',
    dateKey: '2027-10-15',
    season: 'autumn',
    randomValues: [0.15104166666666667, 0.23, 0.04, 0.7833333333333333],
    expected: {
      percentage: 19,
      tierLabel: 'Low Resonance',
      luckyNumber: 12,
      colourName: 'Maple Red',
      colourHex: '#A83232',
      sparkId: 'spark-24',
      sparkMessage: 'You are more than the list of things you did not finish.',
    },
    evidenceFile: 'card-real-autumn.png',
  },
];

const MOBILE_REAL_VISITOR: Record<string, string> = {
  'mobile-390': 'spring',
  'mobile-412': 'summer',
};

function seedState(seedSpec: CardSeed) {
  const state = buildState({
    tierId: seedSpec.tierId,
    season: seedSpec.season,
    colour: seedSpec.colour as ReturnType<
      typeof buildState
    >['result']['colour'],
    percentage: seedSpec.percentage,
    luckyNumber: seedSpec.luckyNumber,
    dateKey: seedSpec.dateKey,
  });
  state.result.spark = { ...seedSpec.spark };
  state.history.sparks = [seedSpec.spark.id];
  return state;
}

async function fixDate(page: import('@playwright/test').Page, dateKey: string) {
  await page.addInitScript((fixedIso) => {
    const RealDate = Date;
    const fixed = new RealDate(fixedIso).getTime();
    class FixedDate extends RealDate {
      constructor(...args: any[]) {
        if (args.length === 0) super(fixed);
        else super(...(args as [any]));
      }
      static now() {
        return fixed;
      }
    }
    (window as any).Date = FixedDate;
  }, `${dateKey}T12:00:00`);
}

async function installFixedDate(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    const RealDate = Date;
    const stored = window.localStorage.getItem('__cardTestFixedDate');
    const fixed = stored ? Number(stored) : RealDate.now();
    class FixedDate extends RealDate {
      constructor(...args: any[]) {
        if (args.length === 0) super(fixed);
        else super(...(args as [any]));
      }
      static now() {
        return fixed;
      }
    }
    (window as any).Date = FixedDate;
  });
}

async function seedCardOnPage(
  page: import('@playwright/test').Page,
  seedSpec: CardSeed,
  first: boolean,
) {
  const state = JSON.stringify(seedState(seedSpec));
  const fixed = String(new Date(`${seedSpec.dateKey}T12:00:00`).getTime());
  if (first) {
    await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });
  }
  await page.evaluate(
    ([key, value, dateKey, fixedMs]) => {
      window.localStorage.setItem(key, value);
      window.localStorage.setItem('__cardTestFixedDate', fixedMs);
      return dateKey;
    },
    [STORAGE_KEY, state, seedSpec.dateKey, fixed] as const,
  );
  await page.reload({ waitUntil: 'domcontentloaded' });
}

async function openShare(
  page: import('@playwright/test').Page,
  seedSpec: CardSeed,
) {
  await fixDate(page, seedSpec.dateKey);
  await seed(page, seedState(seedSpec));
  const share = page.getByTestId('lucky-meter-share');
  await expect(share).toBeVisible({ timeout: 45_000 });
  await page.waitForTimeout(3000);
  await share.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible({ timeout: 10_000 });
  const image = page.getByTestId('resonance-share-image');
  await expect(image).toBeVisible({ timeout: 60_000 });
  await expect
    .poll(async () =>
      image.evaluate((node: HTMLImageElement) => node.naturalWidth),
    )
    .toBe(1200);
  await expect
    .poll(async () =>
      image.evaluate((node: HTMLImageElement) => node.naturalHeight),
    )
    .toBe(1500);
  return { share, dialog, image };
}

async function openShareOnSeededPage(page: import('@playwright/test').Page) {
  const share = page.getByTestId('lucky-meter-share');
  await expect(share).toBeVisible({ timeout: 45_000 });
  await page.waitForTimeout(3000);
  await share.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible({ timeout: 10_000 });
  const image = page.getByTestId('resonance-share-image');
  await expect(image).toBeVisible({ timeout: 60_000 });
  await expect
    .poll(async () =>
      image.evaluate((node: HTMLImageElement) => node.naturalWidth),
    )
    .toBe(1200);
  await expect
    .poll(async () =>
      image.evaluate((node: HTMLImageElement) => node.naturalHeight),
    )
    .toBe(1500);
  return { share, dialog, image };
}

function expectPreviewAlt(alt: string | null, seedSpec: CardSeed) {
  expect(alt).toBeTruthy();
  expect(alt).toContain(
    `${seedSpec.season[0].toUpperCase()}${seedSpec.season.slice(1)} Resonance Card`,
  );
  expect(alt).toContain(`${seedSpec.percentage}%`);
  expect(alt).toContain(seedSpec.colour.name);
  expect(alt).not.toMatch(/#[0-9a-f]{6}/i);
  expect(alt).not.toContain(seedSpec.colour.hex);
  expect(alt).toContain(`Lucky Number ${seedSpec.luckyNumber}`);
  expect(alt).toContain(seedSpec.spark.message);
}

function verifyPng(buffer: Buffer, label: string) {
  expect(
    buffer.subarray(0, 8).equals(Buffer.from(PNG_SIGNATURE)),
    `${label} PNG signature`,
  ).toBe(true);
  expect(buffer.readUInt32BE(16), `${label} IHDR width`).toBe(1200);
  expect(buffer.readUInt32BE(20), `${label} IHDR height`).toBe(1500);
  expect(buffer.length, `${label} bytes`).toBeGreaterThan(10_000);
}

async function savePng(
  page: import('@playwright/test').Page,
  dateKey: string,
  savePath?: string,
) {
  const downloadPromise = page.waitForEvent('download');
  await page.getByTestId('resonance-share-save').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe(`resonance-card-${dateKey}.png`);
  let buffer: Buffer;
  if (savePath) {
    fs.mkdirSync(EVIDENCE, { recursive: true });
    await download.saveAs(savePath);
    buffer = fs.readFileSync(savePath);
  } else {
    const path = await download.path();
    buffer = fs.readFileSync(path);
  }
  verifyPng(buffer, savePath || download.suggestedFilename());
  return buffer;
}

type CardMeasurements = {
  width: number;
  height: number;
  bannerTop: number;
  wheelLipDiameter: number;
  vesselFootBottom: number;
  wheelSaturationRatio: number;
  medallionBrightPixels: number;
  vesselBrightPixels: number;
  plaqueWarmPixels: number;
  footerBrightPixels: number;
  pointerWarmPixels: number;
  stripDistances: number[];
  swatchDistance: number;
};

async function readPreviewDigest(image: import('@playwright/test').Locator) {
  return image.evaluate(async (node: HTMLImageElement) => {
    await node.decode();
    const src = node.getAttribute('src') || '';
    // The page CSP excludes blob: from connect-src, so fetch() cannot read the
    // preview object URL. Read the exact Blob handed to URL.createObjectURL.
    const blob = (window as any).__cardPreviewBlobs?.get(src) as
      Blob | undefined;
    if (!blob) throw new Error(`No captured preview Blob for ${src}`);
    const buffer = await blob.arrayBuffer();
    const digest = await crypto.subtle.digest('SHA-256', buffer);
    const hash = Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
    return {
      src,
      complete: node.complete,
      width: node.naturalWidth,
      height: node.naturalHeight,
      type: blob.type,
      size: buffer.byteLength,
      hash,
    };
  });
}

async function startCardTextCapture(page: import('@playwright/test').Page) {
  await page.evaluate(() => {
    const w = window as any;
    w.__cardTexts = [];
    const proto = CanvasRenderingContext2D.prototype as any;
    if (proto.__lpcCardTextPatched) return;
    const original = proto.fillText;
    proto.fillText = function patchedFillText(text: any, ...args: any[]) {
      const store = (window as any).__cardTexts;
      if (Array.isArray(store)) {
        store.push({ text: String(text), y: Number(args[1]) });
      }
      return original.call(this, text, ...args);
    };
    proto.__lpcCardTextPatched = true;
  });
}

async function measureCard(
  buffer: Buffer,
  palette: readonly { hex: string }[],
  colourHex: string,
): Promise<CardMeasurements> {
  const { data, info } = await sharp(buffer)
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const px = (x: number, y: number) => {
    const index = (y * width + x) * channels;
    return [data[index], data[index + 1], data[index + 2]] as const;
  };
  const countRegion = (
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    predicate: (r: number, g: number, b: number) => boolean,
  ) => {
    let count = 0;
    for (let y = y0; y < y1; y += 1) {
      for (let x = x0; x < x1; x += 1) {
        const [r, g, b] = px(x, y);
        if (predicate(r, g, b)) count += 1;
      }
    }
    return count;
  };

  let bannerTop = -1;
  for (let y = 120; y < 260; y += 1) {
    let red = 0;
    for (let x = 400; x < 800; x += 1) {
      const [r, g, b] = px(x, y);
      if (r > 90 && r > g * 1.8 && r > b * 1.8 && g < 70) red += 1;
    }
    if (red > 8) {
      bannerTop = y;
      break;
    }
  }

  let minX = -1;
  let maxX = -1;
  for (let x = 300; x < 900; x += 1) {
    const [r, g, b] = px(x, 410);
    if (r > 110 && g > 80 && r > b * 1.15 && g > b * 0.95) {
      if (minX < 0) minX = x;
      maxX = x;
    }
  }

  let vesselFootBottom = -1;
  for (let y = 620; y < 790; y += 1) {
    let warm = 0;
    for (let x = 400; x < 510; x += 1) {
      const [r, g, b] = px(x, y);
      if (r > 85 && g > 65 && r >= b * 1.05 && r + g + b > 220) warm += 1;
    }
    if (warm > 3) vesselFootBottom = y;
  }

  let saturated = 0;
  let annulus = 0;
  for (let y = 200; y < 620; y += 1) {
    for (let x = 380; x < 820; x += 1) {
      const distance = Math.hypot(x - 600, y - 410);
      if (distance > 120 && distance < 200) {
        annulus += 1;
        const [r, g, b] = px(x, y);
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        if (max > 80 && max - min > 35) saturated += 1;
      }
    }
  }

  const stripDistances = palette.map((entry, index) => {
    const x = Math.round(438 + (index + 0.5) * (324 / 12));
    const [r, g, b] = px(x, 1290);
    const expected = [
      parseInt(entry.hex.slice(1, 3), 16),
      parseInt(entry.hex.slice(3, 5), 16),
      parseInt(entry.hex.slice(5, 7), 16),
    ];
    return Math.hypot(r - expected[0], g - expected[1], b - expected[2]);
  });
  const swatch = px(184, 1082);
  const swatchExpected = [
    parseInt(colourHex.slice(1, 3), 16),
    parseInt(colourHex.slice(3, 5), 16),
    parseInt(colourHex.slice(5, 7), 16),
  ];
  const swatchDistance = Math.hypot(
    swatch[0] - swatchExpected[0],
    swatch[1] - swatchExpected[1],
    swatch[2] - swatchExpected[2],
  );

  return {
    width,
    height,
    bannerTop,
    wheelLipDiameter: maxX - minX,
    vesselFootBottom,
    wheelSaturationRatio: saturated / annulus,
    medallionBrightPixels: countRegion(
      545,
      655,
      355,
      465,
      (r, g, b) => r + g + b > 420,
    ),
    vesselBrightPixels: countRegion(
      320,
      590,
      640,
      775,
      (r, g, b) => r + g + b > 330,
    ),
    plaqueWarmPixels: countRegion(
      84,
      1116,
      974,
      1176,
      (r, g, b) => r > 120 && g > 90 && r > b * 1.15,
    ),
    footerBrightPixels: countRegion(
      350,
      850,
      1315,
      1365,
      (r, g, b) => r + g + b > 330,
    ),
    pointerWarmPixels: countRegion(
      330,
      500,
      520,
      650,
      (r, g, b) => r > 110 && g > 80 && r > b * 1.15,
    ),
    stripDistances,
    swatchDistance,
  };
}

async function expectRealVisitorCard(
  browser: import('@playwright/test').Browser,
  visitor: RealVisitor,
  projectName: string,
  testInfo: import('@playwright/test').TestInfo,
) {
  const isPhone = projectName.startsWith('mobile');
  const viewport =
    projectName === 'desktop'
      ? { width: 1440, height: 900 }
      : projectName === 'mobile-390'
        ? { width: 390, height: 844 }
        : { width: 412, height: 915 };
  const context = await browser.newContext({
    baseURL: testInfo.project.use.baseURL,
    viewport,
    deviceScaleFactor: 1,
    locale: 'en-CA',
    colorScheme: 'dark',
    reducedMotion: 'reduce',
    isMobile: isPhone,
    hasTouch: isPhone,
  });
  await context.addInitScript(() => {
    const w = window as any;
    w.__cardPreviewBlobs = new Map<string, Blob>();
    const originalCreate = URL.createObjectURL.bind(URL);
    URL.createObjectURL = ((value: any) => {
      const url = originalCreate(value);
      if (value instanceof Blob) w.__cardPreviewBlobs.set(url, value);
      return url;
    }) as any;
  });
  const page = await context.newPage();
  try {
    await fixDate(page, visitor.dateKey);
    await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });
    expect(
      await page.evaluate(
        (key) => window.localStorage.getItem(key),
        STORAGE_KEY,
      ),
    ).toBeNull();

    const start = page.getByTestId('lucky-meter-start');
    await expect(start).toBeVisible({ timeout: 60_000 });
    await expect(start).toHaveAttribute('data-ready', 'true', {
      timeout: 60_000,
    });

    await page.evaluate((sequence) => {
      const w = window as unknown as {
        __cardRealRandom?: () => number;
      };
      let index = 0;
      w.__cardRealRandom = Math.random;
      Math.random = () => sequence[index++] ?? 0.5;
    }, visitor.randomValues);
    try {
      await start
        .getByRole('button', { name: /Start My Lucky Meter/i })
        .click();
    } finally {
      await page.evaluate(() => {
        const w = window as unknown as {
          __cardRealRandom?: () => number;
        };
        if (w.__cardRealRandom) Math.random = w.__cardRealRandom;
      });
    }

    const share = page.getByTestId('lucky-meter-share');
    await expect(share).toBeVisible({ timeout: 60_000 });

    const stored = await page.evaluate((key) => {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    }, STORAGE_KEY);
    expect(stored).not.toBeNull();
    expect(stored.dateKey).toBe(visitor.dateKey);
    const result = stored.result;
    expect(result.dateKey).toBe(visitor.dateKey);
    expect(result.season).toBe(visitor.season);
    expect(result.percentage).toBe(visitor.expected.percentage);
    expect(result.tier.label).toBe(visitor.expected.tierLabel);
    expect(result.luckyNumber).toBe(visitor.expected.luckyNumber);
    expect(result.colour.name).toBe(visitor.expected.colourName);
    expect(result.colour.hex).toBe(visitor.expected.colourHex);
    expect(result.spark.id).toBe(visitor.expected.sparkId);
    expect(result.spark.message).toBe(visitor.expected.sparkMessage);

    await expect
      .poll(async () =>
        page.getByTestId('lucky-meter-value').getAttribute('data-value'),
      )
      .toBe(String(result.percentage));
    await expect(page.getByTestId('lucky-meter-plaque')).toContainText(
      result.tier.label,
    );

    await startCardTextCapture(page);
    await share.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 10_000 });
    const image = page.getByTestId('resonance-share-image');
    await expect(image).toBeVisible({ timeout: 60_000 });
    await expect
      .poll(async () =>
        image.evaluate((node: HTMLImageElement) => node.naturalWidth),
      )
      .toBe(1200);
    await expect
      .poll(async () =>
        image.evaluate((node: HTMLImageElement) => node.naturalHeight),
      )
      .toBe(1500);
    const preview = await readPreviewDigest(image);
    expect(preview.complete).toBe(true);
    expect(preview.width).toBe(1200);
    expect(preview.height).toBe(1500);
    expect(preview.src.startsWith('blob:')).toBe(true);
    expect(preview.type).toContain('image/png');
    const expectedAlt = `${visitor.season[0].toUpperCase()}${visitor.season.slice(1)} Resonance Card: ${result.percentage}% ${result.tier.label}, ${result.colour.name}, Lucky Number ${result.luckyNumber}. ${result.spark.message}`;
    expect(await image.getAttribute('alt')).toBe(expectedAlt);
    expect(expectedAlt).not.toMatch(/#[0-9a-f]{6}/i);
    expect(expectedAlt).not.toContain(result.colour.hex);
    const cardText = await page.evaluate(() => {
      const calls =
        (
          window as unknown as {
            __cardTexts?: { text: string; y: number }[];
          }
        ).__cardTexts || [];
      const lines: string[] = [];
      let current = '';
      let currentY: number | null = null;
      for (const call of calls) {
        const y = Math.round(call.y * 2) / 2;
        if (currentY === null || Math.abs(y - currentY) <= 1) {
          current += call.text;
          currentY = y;
        } else {
          lines.push(current);
          current = call.text;
          currentY = y;
        }
      }
      if (current) lines.push(current);
      return lines.join(' ').replace(/\s+/g, ' ');
    });
    expect(cardText).toContain(result.colour.name);
    expect(cardText).toContain(`${result.season.toUpperCase()} PALETTE`);
    expect(cardText).toContain(result.tier.label.toUpperCase());
    expect(cardText).toContain(String(result.luckyNumber));
    expect(cardText).toContain(result.spark.message);
    expect(cardText).not.toMatch(/#[0-9a-f]{6}/i);
    expect(cardText).not.toContain(result.colour.hex);

    if (projectName === 'mobile-390') {
      await page.screenshot({ path: `${EVIDENCE}/preview-phone-390.png` });
    }

    const evidencePath =
      projectName === 'desktop' && visitor.evidenceFile
        ? `${EVIDENCE}/${visitor.evidenceFile}`
        : undefined;
    const buffer = await savePng(page, visitor.dateKey, evidencePath);
    const measurements = await measureCard(
      buffer,
      getPaletteForSeasonKey(visitor.season),
      result.colour.hex,
    );
    expectCompleteInstrument(measurements);
    const hash = createHash('sha256').update(buffer).digest('hex');
    expect(preview.hash).toBe(hash);
    expect(preview.size).toBe(buffer.length);

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    return {
      season: visitor.season,
      percentage: result.percentage,
      luckyNumber: result.luckyNumber,
      colourName: result.colour.name,
      sparkId: result.spark.id,
      alt: expectedAlt,
      hash,
      previewHash: preview.hash,
    };
  } finally {
    await context.close();
  }
}

function expectCompleteInstrument(measurements: CardMeasurements) {
  expect(measurements.width).toBe(1200);
  expect(measurements.height).toBe(1500);
  expect(measurements.bannerTop).toBeGreaterThanOrEqual(145);
  expect(measurements.bannerTop).toBeLessThanOrEqual(170);
  expect(measurements.wheelLipDiameter).toBeGreaterThanOrEqual(405);
  expect(measurements.wheelLipDiameter).toBeLessThanOrEqual(435);
  expect(measurements.vesselFootBottom).toBeGreaterThanOrEqual(755);
  expect(measurements.vesselFootBottom).toBeLessThanOrEqual(795);
  expect(measurements.wheelSaturationRatio).toBeGreaterThan(0.35);
  expect(measurements.medallionBrightPixels).toBeGreaterThan(150);
  expect(measurements.vesselBrightPixels).toBeGreaterThan(3000);
  expect(measurements.plaqueWarmPixels).toBeGreaterThan(3000);
  expect(measurements.footerBrightPixels).toBeGreaterThan(1000);
  expect(measurements.pointerWarmPixels).toBeGreaterThan(500);
  for (const distance of measurements.stripDistances) {
    expect(distance).toBeLessThan(40);
  }
  expect(measurements.swatchDistance).toBeLessThan(60);
}

test.describe('Resonance Card', () => {
  test('generates each card from that fresh visitor’s completed reading', async ({
    browser,
  }, testInfo) => {
    test.setTimeout(360_000);
    const projectName = testInfo.project.name;
    const mobileVisitor = MOBILE_REAL_VISITOR[projectName];
    const visitors =
      projectName === 'desktop'
        ? REAL_VISITORS
        : REAL_VISITORS.filter((visitor) => visitor.name === mobileVisitor);
    expect(visitors.length).toBeGreaterThan(0);

    const observed = [];
    for (const visitor of visitors) {
      observed.push(
        await expectRealVisitorCard(browser, visitor, projectName, testInfo),
      );
    }

    expect(new Set(observed.map((entry) => entry.hash)).size).toBe(
      observed.length,
    );
    if (observed.length > 1) {
      expect(new Set(observed.map((entry) => entry.percentage)).size).toBe(4);
      expect(new Set(observed.map((entry) => entry.luckyNumber)).size).toBe(4);
      expect(new Set(observed.map((entry) => entry.colourName)).size).toBe(4);
      expect(new Set(observed.map((entry) => entry.sparkId)).size).toBe(4);
      expect(new Set(observed.map((entry) => entry.season)).size).toBe(4);
      for (const entry of observed) {
        expect(entry.alt).toContain(`${entry.percentage}%`);
        expect(entry.alt).toContain(`Lucky Number ${entry.luckyNumber}`);
        expect(entry.alt).toContain(entry.colourName);
        expect(entry.alt).not.toMatch(/#[0-9a-f]{6}/i);
        expect(entry.previewHash).toBe(entry.hash);
      }
    }
  });

  test('renders the 5% / 5 boundary fixture, saves the exact PNG and closes cleanly', async ({
    page,
  }, testInfo) => {
    test.setTimeout(180_000);
    const { share, image } = await openShare(page, BOUNDARY_FIVE);
    expectPreviewAlt(await image.getAttribute('alt'), BOUNDARY_FIVE);
    await expect(page.getByTestId('resonance-share-preview')).toHaveAttribute(
      'aria-busy',
      'false',
    );

    const isPhone = testInfo.project.name.startsWith('mobile');

    if (isPhone) {
      const viewport = page.viewportSize()!;
      const dialogBox = await page.getByRole('dialog').boundingBox();
      const imageBox = await image.boundingBox();
      expect(dialogBox).not.toBeNull();
      expect(imageBox).not.toBeNull();
      expect(dialogBox!.width).toBeLessThanOrEqual(viewport.width + 1);
      expect(imageBox!.width).toBeGreaterThanOrEqual(viewport.width - 2);
      expect(imageBox!.width).toBeLessThanOrEqual(viewport.width + 1);
      expect(imageBox!.height / imageBox!.width).toBeCloseTo(1.25, 2);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(1);
      const actionTestIds = ['resonance-share-save', 'resonance-share-text'];
      if ((await page.getByTestId('resonance-share-primary').count()) > 0) {
        actionTestIds.unshift('resonance-share-primary');
      }
      for (const testId of actionTestIds) {
        const box = await page.getByTestId(testId).boundingBox();
        expect(box).not.toBeNull();
        expect(box!.height).toBeGreaterThanOrEqual(44);
      }
      const closeBox = await page
        .getByRole('button', { name: 'Close Resonance Card' })
        .boundingBox();
      expect(closeBox).not.toBeNull();
      expect(closeBox!.width).toBeGreaterThanOrEqual(44);
      expect(closeBox!.height).toBeGreaterThanOrEqual(44);
      const scale = imageBox!.width / 1200;
      expect(48 * scale).toBeGreaterThanOrEqual(15);
      expect(32 * scale).toBeGreaterThanOrEqual(10);
      expect(48 * scale).toBeGreaterThanOrEqual(15);
      expect(96 * scale).toBeGreaterThanOrEqual(31);
      expect(32 * scale).toBeGreaterThanOrEqual(10);
    }

    const buffer = await savePng(page, BOUNDARY_FIVE.dateKey);
    const measurements = await measureCard(
      buffer,
      BOUNDARY_FIVE.palette,
      BOUNDARY_FIVE.colour.hex,
    );
    expectCompleteInstrument(measurements);

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    await expect(share).toBeFocused();
    expect(await page.evaluate(() => document.body.style.overflow)).not.toBe(
      'hidden',
    );
  });

  test('renders all four seasons and boundary readings on desktop', async ({
    browser,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop',
      'Representative seasonal renders run on desktop.',
    );
    test.setTimeout(300_000);
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    try {
      await installFixedDate(page);
      for (let index = 0; index < SEASONAL_SEEDS.length; index += 1) {
        const seedSpec = SEASONAL_SEEDS[index];
        await seedCardOnPage(page, seedSpec, index === 0);
        const share = page.getByTestId('lucky-meter-share');
        await expect(share).toBeVisible({ timeout: 45_000 });
        await page.waitForTimeout(3000);
        await share.click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible({ timeout: 10_000 });
        const image = page.getByTestId('resonance-share-image');
        await expect(image).toBeVisible({ timeout: 60_000 });
        await expect
          .poll(async () =>
            image.evaluate((node: HTMLImageElement) => node.naturalWidth),
          )
          .toBe(1200);
        await expect
          .poll(async () =>
            image.evaluate((node: HTMLImageElement) => node.naturalHeight),
          )
          .toBe(1500);
        expectPreviewAlt(await image.getAttribute('alt'), seedSpec);
        const buffer = await savePng(page, seedSpec.dateKey);
        const measurements = await measureCard(
          buffer,
          seedSpec.palette,
          seedSpec.colour.hex,
        );
        expectCompleteInstrument(measurements);
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog')).toBeHidden();
        await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
      }
    } finally {
      await context.close();
    }
  });

  test('shares the image file natively, preserves cancellation, and supports text sharing', async ({
    page,
  }, testInfo) => {
    test.setTimeout(240_000);
    await fixDate(page, BOUNDARY_FIVE.dateKey);
    await seed(page, seedState(BOUNDARY_FIVE));
    await page.evaluate(() => {
      const w = window as any;
      w.__shareMode = 'resolve';
      w.__canShare = true;
      w.__shareCalls = [];
      w.__canShareCalls = [];
      w.__copied = null;
      Object.defineProperty(navigator, 'canShare', {
        configurable: true,
        value: (data: any) => {
          w.__canShareCalls.push({
            hasFiles: Array.isArray(data?.files),
            count: data?.files?.length || 0,
          });
          if (w.__canShare === 'throw') throw new Error('canShare failed');
          return w.__canShare === true;
        },
      });
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async (payload: any) => {
          w.__shareCalls.push({
            title: payload.title,
            text: payload.text,
            url: payload.url,
            files: (payload.files || []).map((file: File) => ({
              name: file.name,
              type: file.type,
              size: file.size,
            })),
          });
          if (w.__shareMode === 'cancel') {
            const error = new Error('Share canceled');
            error.name = 'AbortError';
            throw error;
          }
          if (w.__shareMode === 'fail') throw new Error('No share target');
        },
      });
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (text: string) => {
            w.__copied = text;
          },
        },
      });
    });

    const { image } = await openShareOnSeededPage(page);
    expectPreviewAlt(await image.getAttribute('alt'), BOUNDARY_FIVE);
    await expect(page.getByTestId('resonance-share-primary')).toHaveText(
      /Share image/,
    );
    await expect(page.getByTestId('resonance-share-save')).toBeEnabled();
    await expect(page.getByTestId('resonance-share-text')).toHaveText(
      'Share as text',
    );
    for (const testId of [
      'resonance-share-primary',
      'resonance-share-save',
      'resonance-share-text',
    ]) {
      const box = await page.getByTestId(testId).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }

    // Cancellation keeps the preview open, with no error and no clipboard write.
    await page.evaluate(() => {
      (window as any).__shareMode = 'cancel';
    });
    const callsBeforeCancel = (await page.evaluate(
      () => (window as any).__shareCalls.length,
    )) as number;
    await page.getByTestId('resonance-share-primary').click();
    await expect
      .poll(async () =>
        page.evaluate(() => (window as any).__shareCalls.length),
      )
      .toBe(callsBeforeCancel + 1);
    await expect(page.getByTestId('resonance-share-primary')).toBeEnabled();
    await expect(page.getByTestId('resonance-share-status')).toHaveText('');
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByTestId('resonance-share-image')).toBeVisible();
    expect(await page.evaluate(() => (window as any).__copied)).toBeNull();
    const cancelledShare = await page.evaluate(() =>
      (window as any).__shareCalls.at(-1),
    );
    expect(cancelledShare.files).toHaveLength(1);

    // A confirmed native image share receives the exact file and closes.
    await page.evaluate(() => {
      (window as any).__shareMode = 'resolve';
    });
    await page.getByTestId('resonance-share-primary').click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    const imageShare = await page.evaluate(() =>
      (window as any).__shareCalls.at(-1),
    );
    expect(imageShare.title).toBe('My Daily Resonance');
    expect(imageShare.url).toBe(SHARE_URL);
    expect(imageShare.text).toBe(
      buildShareText(seedState(BOUNDARY_FIVE).result),
    );
    expect(imageShare.files).toHaveLength(1);
    expect(imageShare.files[0].name).toBe('resonance-card-2027-07-15.png');
    expect(imageShare.files[0].type).toBe('image/png');
    expect(imageShare.files[0].size).toBeGreaterThan(10_000);
    const canShareCalls = await page.evaluate(
      () => (window as any).__canShareCalls,
    );
    expect(canShareCalls.at(-1)).toEqual({ hasFiles: true, count: 1 });

    // Unsupported file sharing offers Save PNG and a separately labelled
    // Share as text action without auto-switching or copying.
    await page.evaluate(() => {
      (window as any).__canShare = false;
      (window as any).__shareMode = 'resolve';
      (window as any).__copied = null;
    });
    await openShareOnSeededPage(page);
    await expect(page.getByTestId('resonance-share-primary')).toHaveCount(0);
    await expect(page.getByTestId('resonance-share-save')).toBeEnabled();
    await expect(page.getByTestId('resonance-share-save')).toHaveClass(
      /resonance-share-action--primary/,
    );
    const textAction = page.getByTestId('resonance-share-text');
    await expect(textAction).toHaveText('Share as text');
    await expect(page.getByTestId('resonance-share-status')).toHaveText('');
    expect(await page.evaluate(() => (window as any).__copied)).toBeNull();
    const callsBeforeText = (await page.evaluate(
      () => (window as any).__shareCalls.length,
    )) as number;
    await textAction.click();
    await expect(page.getByRole('dialog')).toBeHidden();
    expect(await page.evaluate(() => (window as any).__shareCalls.length)).toBe(
      callsBeforeText + 1,
    );
    const textShare = await page.evaluate(() =>
      (window as any).__shareCalls.at(-1),
    );
    expect(textShare.files).toEqual([]);
    expect(textShare.text).toBe(
      buildShareText(seedState(BOUNDARY_FIVE).result),
    );
    expect(textShare.url).toBe(SHARE_URL);
    expect(await page.evaluate(() => (window as any).__copied)).toBeNull();
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);

    // A throwing capability check is treated as unsupported image sharing.
    await page.evaluate(() => {
      (window as any).__canShare = 'throw';
    });
    await openShareOnSeededPage(page);
    await expect(page.getByTestId('resonance-share-primary')).toHaveCount(0);
    await expect(page.getByTestId('resonance-share-save')).toBeEnabled();
    await expect(page.getByTestId('resonance-share-text')).toHaveText(
      'Share as text',
    );
    await expect(page.getByTestId('resonance-share-status')).toHaveText('');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);

    // A non-Abort image-share failure reports the outcome, keeps the preview
    // usable and never copies or switches to text sharing automatically.
    await page.evaluate(() => {
      (window as any).__canShare = true;
      (window as any).__shareMode = 'fail';
      (window as any).__copied = null;
    });
    await openShareOnSeededPage(page);
    const callsBeforeFailure = (await page.evaluate(
      () => (window as any).__shareCalls.length,
    )) as number;
    await page.getByTestId('resonance-share-primary').click();
    await expect(page.getByTestId('resonance-share-status')).toHaveText(
      "Couldn't share the image. Save the PNG or share the text instead.",
    );
    expect(await page.evaluate(() => (window as any).__copied)).toBeNull();
    expect(await page.evaluate(() => (window as any).__shareCalls.length)).toBe(
      callsBeforeFailure + 1,
    );
    const failedShare = await page.evaluate(() =>
      (window as any).__shareCalls.at(-1),
    );
    expect(failedShare.files).toHaveLength(1);
    expect(await page.evaluate(() => (window as any).__copied)).toBeNull();
    await expect(page.getByTestId('resonance-share-image')).toBeVisible();
    await expect(page.getByTestId('resonance-share-save')).toBeEnabled();
    await expect(page.getByTestId('resonance-share-text')).toBeEnabled();
    await expect(page.getByTestId('resonance-share-primary')).toBeEnabled();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
  });

  test('shows an actionable stage-specific error with Retry and explicit Share as text when card generation fails', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await fixDate(page, BOUNDARY_FIVE.dateKey);
    await seed(page, seedState(BOUNDARY_FIVE));
    await page.evaluate(() => {
      const w = window as any;
      w.__copied = null;
      const originalToBlob = HTMLCanvasElement.prototype.toBlob;
      HTMLCanvasElement.prototype.toBlob = function patchedToBlob(
        callback: BlobCallback,
        type?: string,
        quality?: any,
      ) {
        if (this.width === 1200 && this.height === 1500) {
          callback(null);
          return;
        }
        return originalToBlob.call(this, callback, type, quality);
      };
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: undefined,
      });
      Object.defineProperty(navigator, 'canShare', {
        configurable: true,
        value: undefined,
      });
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (text: string) => {
            w.__copied = text;
          },
        },
      });
    });

    const share = page.getByTestId('lucky-meter-share');
    await expect(share).toBeVisible({ timeout: 45_000 });
    await page.waitForTimeout(3000);
    await share.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 10_000 });
    const error = page.getByTestId('resonance-share-error');
    await expect(error).toBeVisible({ timeout: 60_000 });
    await expect(error).toHaveAttribute('data-error-code', 'encode-failed');
    await expect(error).toHaveAttribute('data-error-stage', 'encode-failed');
    await expect(error).toHaveAttribute(
      'data-error-detail',
      /PNG encoder returned no data/,
    );
    await expect(error).toContainText("We couldn't prepare the card preview.");
    await expect(error).toContainText('The card PNG could not be encoded.');
    await expect(page.getByTestId('resonance-share-retry')).toBeEnabled();
    await expect(page.getByTestId('resonance-share-text')).toHaveText(
      'Share as text',
    );
    await expect(page.getByTestId('resonance-share-image')).toHaveCount(0);
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).__copied)).toBeNull();
    await expect(dialog).toBeVisible();
    await expect(page.getByTestId('resonance-share-status')).toHaveText('');

    await page.getByTestId('resonance-share-text').click();
    await expect(page.getByTestId('resonance-share-status')).toHaveText(
      'Text copied.',
    );
    const copied = await page.evaluate(() => (window as any).__copied);
    expect(copied).toContain('My Daily Resonance is 5%');
    expect(copied).toContain('Lucky Number: 5');
    expect(copied).toContain(SHARE_URL);
    expect(copied).toContain(ENTERTAINMENT_DISCLAIMER);
    await expect(error).toBeVisible();
    await expect(page.getByTestId('resonance-share-image')).toHaveCount(0);
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
  });

  test('cancels during preparation, aborts generation and leaves no offscreen host', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await fixDate(page, BOUNDARY_FIVE.dateKey);
    await seed(page, seedState(BOUNDARY_FIVE));
    await page.evaluate(() => {
      const originalLoad = document.fonts.load.bind(document.fonts);
      Object.defineProperty(document.fonts, 'load', {
        configurable: true,
        value: async (...args: Parameters<typeof document.fonts.load>) => {
          const result = await originalLoad(...args);
          await new Promise((resolve) => {
            setTimeout(resolve, 3000);
          });
          return result;
        },
      });
    });
    const share = page.getByTestId('lucky-meter-share');
    await expect(share).toBeVisible({ timeout: 45_000 });
    await page.waitForTimeout(3000);
    await share.click();
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('resonance-share-cancel')).toBeEnabled();
    await page.getByTestId('resonance-share-cancel').click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await page.waitForTimeout(3300);
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    await expect(page.getByTestId('resonance-share-image')).toHaveCount(0);
    await expect(share).toBeFocused();
  });

  test('keeps preparing past 15 seconds and succeeds within the 60 second window', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop',
      'Slow-window timing runs once on desktop.',
    );
    test.setTimeout(150_000);
    await fixDate(page, BOUNDARY_FIVE.dateKey);
    await seed(page, seedState(BOUNDARY_FIVE));
    await page.evaluate(() => {
      const originalToBlob = HTMLCanvasElement.prototype.toBlob;
      HTMLCanvasElement.prototype.toBlob = function delayedToBlob(
        this: HTMLCanvasElement,
        callback: BlobCallback,
        type?: string,
        quality?: any,
      ) {
        if (this.width === 1200 && this.height === 1500) {
          window.setTimeout(
            () => originalToBlob.call(this, callback, type, quality),
            12000,
          );
          return;
        }
        return originalToBlob.call(this, callback, type, quality);
      };
    });
    const share = page.getByTestId('lucky-meter-share');
    await expect(share).toBeVisible({ timeout: 45_000 });
    await page.waitForTimeout(3000);
    const startedAt = Date.now();
    await share.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 10_000 });
    const loading = page.getByTestId('resonance-share-loading');
    await expect(loading).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('resonance-share-cancel')).toBeEnabled();
    await expect(loading).toContainText(
      'Still preparing your Resonance Card…',
      { timeout: 40_000 },
    );
    expect(await loading.innerText()).not.toMatch(/\d+\s*%/);
    const image = page.getByTestId('resonance-share-image');
    await expect(image).toBeVisible({ timeout: 60_000 });
    const elapsedMs = Date.now() - startedAt;
    expect(elapsedMs).toBeGreaterThanOrEqual(15_000);
    expect(elapsedMs).toBeLessThan(60_000);
    await expect
      .poll(async () =>
        image.evaluate((node: HTMLImageElement) => node.naturalWidth),
      )
      .toBe(1200);
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('reports fonts, WebGL, asset and context-loss failures and recovers with Retry', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop',
      'Stage-failure matrix runs on desktop.',
    );
    test.setTimeout(240_000);
    await fixDate(page, BOUNDARY_FIVE.dateKey);
    await seed(page, seedState(BOUNDARY_FIVE));
    const share = page.getByTestId('lucky-meter-share');
    await expect(share).toBeVisible({ timeout: 45_000 });
    await page.waitForTimeout(3000);
    const dialog = page.getByRole('dialog');
    const error = page.getByTestId('resonance-share-error');
    const image = page.getByTestId('resonance-share-image');

    await page.evaluate(() => {
      const fonts = document.fonts as any;
      const w = window as any;
      w.__originalFontLoad = fonts.load.bind(fonts);
      Object.defineProperty(fonts, 'load', {
        configurable: true,
        value: async () => {
          throw new Error('font blocked');
        },
      });
    });
    await share.click();
    await expect(dialog).toBeVisible({ timeout: 10_000 });
    await expect(error).toBeVisible({ timeout: 15_000 });
    await expect(error).toHaveAttribute('data-error-code', 'fonts-unavailable');
    await expect(error).toHaveAttribute('data-error-detail', /font blocked/);
    await expect(error).toContainText('The card fonts could not be loaded.');
    await expect(page.getByTestId('resonance-share-retry')).toBeEnabled();
    await expect(page.getByTestId('resonance-share-text')).toHaveText(
      'Share as text',
    );
    await expect(image).toHaveCount(0);
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    await page.evaluate(() => {
      const fonts = document.fonts as any;
      Object.defineProperty(fonts, 'load', {
        configurable: true,
        value: (window as any).__originalFontLoad,
      });
    });
    await page.getByTestId('resonance-share-retry').click();
    await expect(image).toBeVisible({ timeout: 60_000 });
    await expect
      .poll(async () =>
        image.evaluate((node: HTMLImageElement) => node.naturalWidth),
      )
      .toBe(1200);
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(share).toBeFocused();

    await page.evaluate(() => {
      const w = window as any;
      w.__NativeWebGLRenderingContext = window.WebGLRenderingContext;
      Object.defineProperty(window, 'WebGLRenderingContext', {
        configurable: true,
        writable: true,
        value: undefined,
      });
    });
    await share.click();
    await expect(error).toBeVisible({ timeout: 15_000 });
    await expect(error).toHaveAttribute('data-error-code', 'webgl-unavailable');
    await expect(error).toContainText(
      'The 3D card renderer is not available on this device.',
    );
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    await page.evaluate(() => {
      const w = window as any;
      Object.defineProperty(window, 'WebGLRenderingContext', {
        configurable: true,
        writable: true,
        value: w.__NativeWebGLRenderingContext,
      });
    });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    await page.evaluate(() => {
      const w = window as any;
      const proto = HTMLImageElement.prototype;
      const original = Object.getOwnPropertyDescriptor(proto, 'src');
      w.__originalImageSrc = original;
      if (!original?.get || !original?.set) return;
      Object.defineProperty(proto, 'src', {
        configurable: true,
        get() {
          return original.get!.call(this);
        },
        set(value: string) {
          const text = String(value);
          if (
            text.includes('/images/lucky-meter-night-sky.webp') ||
            text.includes('/logo-official.svg') ||
            text.includes('/assets/golden-maple-leaf.svg')
          ) {
            window.setTimeout(() => {
              this.onerror?.(new Event('error'));
            }, 0);
            return;
          }
          original.set!.call(this, value);
        },
      });
    });
    await share.click();
    await expect(error).toBeVisible({ timeout: 15_000 });
    await expect(error).toHaveAttribute(
      'data-error-code',
      'assets-unavailable',
    );
    await expect(error).toHaveAttribute('data-error-detail', /Image failed/);
    await expect(error).toContainText('The card artwork could not be loaded.');
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    await page.evaluate(() => {
      const w = window as any;
      if (w.__originalImageSrc) {
        Object.defineProperty(
          HTMLImageElement.prototype,
          'src',
          w.__originalImageSrc,
        );
      }
    });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    await page.evaluate(() => {
      const w = window as any;
      const originalAdd = EventTarget.prototype.addEventListener;
      w.__originalAddEventListener = originalAdd;
      w.__contextLossPatched = false;
      (EventTarget.prototype as any).addEventListener = function (
        this: EventTarget,
        type: string,
        listener: any,
        options?: any,
      ) {
        const result = (originalAdd as any).call(this, type, listener, options);
        if (
          !w.__contextLossPatched &&
          type === 'webglcontextlost' &&
          this instanceof HTMLCanvasElement &&
          this.parentElement?.dataset?.resonanceCardHost === 'true'
        ) {
          w.__contextLossPatched = true;
          const canvas = this;
          queueMicrotask(() => {
            canvas.dispatchEvent(new Event('webglcontextlost'));
          });
        }
        return result;
      };
    });
    await share.click();
    await expect(error).toBeVisible({ timeout: 20_000 });
    await expect(error).toHaveAttribute('data-error-code', 'context-lost');
    await expect(error).toContainText(
      'The 3D card renderer lost its graphics context.',
    );
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    await page.evaluate(() => {
      const w = window as any;
      (EventTarget.prototype as any).addEventListener =
        w.__originalAddEventListener;
    });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('reports File creation and preview decoding failures and revokes preview URLs', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop',
      'File and preview failure stages run on desktop.',
    );
    test.setTimeout(240_000);
    await fixDate(page, BOUNDARY_FIVE.dateKey);
    await seed(page, seedState(BOUNDARY_FIVE));
    const share = page.getByTestId('lucky-meter-share');
    await expect(share).toBeVisible({ timeout: 45_000 });
    await page.waitForTimeout(3000);
    const dialog = page.getByRole('dialog');
    const error = page.getByTestId('resonance-share-error');
    await page.evaluate(() => {
      const w = window as any;
      w.__NativeFile = window.File;
      (window as any).File = class ThrowingFile {
        constructor() {
          throw new Error('File blocked');
        }
      };
      w.__cardUrls = { created: [] as string[], revoked: [] as string[] };
      const originalCreate = URL.createObjectURL.bind(URL);
      const originalRevoke = URL.revokeObjectURL.bind(URL);
      URL.createObjectURL = ((value: any) => {
        const url = originalCreate(value);
        if (value instanceof Blob && value.type === 'image/png') {
          w.__cardUrls.created.push(url);
        }
        return url;
      }) as any;
      URL.revokeObjectURL = ((url: string) => {
        w.__cardUrls.revoked.push(url);
        return originalRevoke(url);
      }) as any;
    });
    await share.click();
    await expect(dialog).toBeVisible({ timeout: 10_000 });
    await expect(error).toBeVisible({ timeout: 60_000 });
    await expect(error).toHaveAttribute(
      'data-error-code',
      'file-create-failed',
    );
    await expect(error).toHaveAttribute('data-error-detail', /File blocked/);
    await expect(error).toContainText('The card file could not be created.');
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    expect(
      await page.evaluate(() => (window as any).__cardUrls.created.length),
    ).toBe(0);
    await page.evaluate(() => {
      (window as any).File = (window as any).__NativeFile;
    });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    await page.evaluate(() => {
      const w = window as any;
      w.__originalDecode = HTMLImageElement.prototype.decode;
      (HTMLImageElement.prototype as any).decode = function (
        this: HTMLImageElement,
      ) {
        if (String(this.src).startsWith('blob:')) {
          return Promise.reject(new Error('preview decode blocked'));
        }
        return w.__originalDecode.call(this);
      };
    });
    await share.click();
    await expect(dialog).toBeVisible({ timeout: 10_000 });
    await expect(error).toBeVisible({ timeout: 60_000 });
    await expect(error).toHaveAttribute(
      'data-error-code',
      'preview-decode-failed',
    );
    await expect(error).toHaveAttribute(
      'data-error-detail',
      /preview decode blocked/,
    );
    await expect(error).toContainText(
      'The generated card PNG could not be decoded for preview.',
    );
    await expect(page.getByTestId('resonance-share-retry')).toBeEnabled();
    await expect(page.getByTestId('resonance-share-text')).toBeEnabled();
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const w = window as any;
          return {
            created: w.__cardUrls.created.length,
            revoked: w.__cardUrls.revoked.length,
            unrevoked: w.__cardUrls.created.filter(
              (url: string) => !w.__cardUrls.revoked.includes(url),
            ).length,
          };
        }),
      )
      .toMatchObject({ created: 1, revoked: 1, unrevoked: 0 });
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    await page.evaluate(() => {
      HTMLImageElement.prototype.decode = (window as any).__originalDecode;
    });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('generates once on repeated Share activation and cleans up hosts, WebGL contexts and object URLs', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await fixDate(page, BOUNDARY_FIVE.dateKey);
    await seed(page, seedState(BOUNDARY_FIVE));
    const share = page.getByTestId('lucky-meter-share');
    await expect(share).toBeVisible({ timeout: 45_000 });
    await page.waitForTimeout(3000);
    await page.evaluate(() => {
      const w = window as any;
      w.__cardWebgl = [] as any[];
      w.__cardUrls = { created: [] as string[], revoked: [] as string[] };
      const originalGetContext = HTMLCanvasElement.prototype.getContext;
      (HTMLCanvasElement.prototype as any).getContext = function (
        this: HTMLCanvasElement,
        type: string,
        ...args: any[]
      ) {
        const context = (originalGetContext as any).call(this, type, ...args);
        if (
          String(type).startsWith('webgl') &&
          context &&
          this.parentElement?.dataset?.resonanceCardHost === 'true' &&
          !(this as any).__lpcCardTracked
        ) {
          (this as any).__lpcCardTracked = true;
          const entry: {
            lost: boolean;
            ctx: any;
            canvas: HTMLCanvasElement | null;
            onLost: (() => void) | null;
          } = {
            lost: false,
            ctx: context,
            canvas: this,
            onLost: null,
          };
          const onLost = () => {
            entry.lost = true;
          };
          entry.onLost = onLost;
          w.__cardWebgl.push(entry);
          this.addEventListener('webglcontextlost', onLost);
        }
        return context;
      };
      const originalCreate = URL.createObjectURL.bind(URL);
      const originalRevoke = URL.revokeObjectURL.bind(URL);
      URL.createObjectURL = ((value: any) => {
        const url = originalCreate(value);
        if (value instanceof Blob && value.type === 'image/png') {
          w.__cardUrls.created.push(url);
        }
        return url;
      }) as any;
      URL.revokeObjectURL = ((url: string) => {
        w.__cardUrls.revoked.push(url);
        return originalRevoke(url);
      }) as any;
    });
    await page.evaluate(() => {
      const button = document.querySelector(
        '[data-testid="lucky-meter-share"]',
      ) as HTMLButtonElement | null;
      button?.click();
      button?.click();
    });
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 10_000 });
    await expect(dialog).toHaveCount(1);
    const image = page.getByTestId('resonance-share-image');
    await expect(image).toBeVisible({ timeout: 60_000 });
    await expect
      .poll(async () =>
        image.evaluate((node: HTMLImageElement) => node.naturalWidth),
      )
      .toBe(1200);
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const w = window as any;
          return {
            created: w.__cardUrls.created.length,
            contexts: w.__cardWebgl.length,
          };
        }),
      )
      .toEqual({ created: 1, contexts: 1 });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    await expect
      .poll(
        async () =>
          page.evaluate(() => {
            const w = window as any;
            return {
              contexts: w.__cardWebgl.length,
              allReleased: w.__cardWebgl.every((entry: any) =>
                Boolean(entry.lost || entry.ctx?.isContextLost?.()),
              ),
              created: w.__cardUrls.created.length,
              unrevoked: w.__cardUrls.created.filter(
                (url: string) => !w.__cardUrls.revoked.includes(url),
              ).length,
            };
          }),
        { timeout: 15_000 },
      )
      .toMatchObject({
        contexts: 1,
        allReleased: true,
        created: 1,
        unrevoked: 0,
      });
    await page.evaluate(() => {
      const w = window as any;
      for (const entry of w.__cardWebgl || []) {
        entry.canvas?.removeEventListener('webglcontextlost', entry.onLost);
        entry.canvas = null;
        entry.onLost = null;
      }
    });
  });
});
