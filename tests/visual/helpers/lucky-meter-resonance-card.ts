import { expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import sharp from 'sharp';
export {
  ENTERTAINMENT_DISCLAIMER,
  SHARE_URL,
} from '../../../app/lib/lucky-meter/config';
import {
  LITTLE_SPARKS,
  RETIRED_WINTER_COLOURS,
  getPaletteForSeasonKey,
} from '../../../app/lib/lucky-meter/sparks-and-seasonal-colours';
import { buildShareText } from '../../../app/lib/lucky-meter/share';
export { buildShareText };
import { STORAGE_KEY, buildState, seed } from './lucky-meter-state';

export const EVIDENCE = 'specs/318-resonance-card-worker-rendering/evidence';
export const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export type CardSeed = {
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

export type RealVisitor = {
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

export const SUMMER_PALETTE = getPaletteForSeasonKey('summer');
export const SPRING_PALETTE = getPaletteForSeasonKey('spring');
export const AUTUMN_PALETTE = getPaletteForSeasonKey('autumn');
export const RETIRED_EVERGREEN = RETIRED_WINTER_COLOURS.find(
  (colour) => colour.id === 'winter-evergreen',
)!;

// Boundary fixture only: 5% / 5 is a valid reading, never a production
// default, the primary preview, or saved evidence for the card experience.
export const BOUNDARY_FIVE: CardSeed = {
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

export const SEASONAL_SEEDS: CardSeed[] = [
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
export const REAL_VISITORS: RealVisitor[] = [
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

export const MOBILE_REAL_VISITOR: Record<string, string> = {
  'mobile-390': 'spring',
  'mobile-412': 'summer',
};

export function seedState(seedSpec: CardSeed) {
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

export async function fixDate(
  page: import('@playwright/test').Page,
  dateKey: string,
) {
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

export async function installFixedDate(page: import('@playwright/test').Page) {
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

export async function seedCardOnPage(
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

/**
 * Wait for the generated Resonance Card preview. A loaded CI runner can push
 * the production 60 s generation budget to its explicit timeout error; recover
 * once through the app's real Retry control for that exact timeout code only,
 * then keep every visibility and image-size assertion unchanged.
 */
export async function waitForSharePreview(
  page: import('@playwright/test').Page,
) {
  const image = page.getByTestId('resonance-share-image');
  const error = page.getByTestId('resonance-share-error');
  const retry = page.getByTestId('resonance-share-retry');
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await expect(image).toBeVisible({ timeout: 65_000 });
      return image;
    } catch (caught) {
      const code =
        attempt === 0
          ? await error.getAttribute('data-error-code').catch(() => null)
          : null;
      if (code !== 'timeout' || !(await retry.isEnabled().catch(() => false))) {
        throw caught;
      }
      await retry.click();
    }
  }
  throw new Error('Resonance Card preview did not become visible');
}

export async function openShare(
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
  const image = await waitForSharePreview(page);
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

export async function openShareOnSeededPage(
  page: import('@playwright/test').Page,
) {
  const share = page.getByTestId('lucky-meter-share');
  await expect(share).toBeVisible({ timeout: 45_000 });
  await page.waitForTimeout(3000);
  await share.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible({ timeout: 10_000 });
  const image = await waitForSharePreview(page);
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

export function expectPreviewAlt(alt: string | null, seedSpec: CardSeed) {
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

export function verifyPng(buffer: Buffer, label: string) {
  expect(
    buffer.subarray(0, 8).equals(Buffer.from(PNG_SIGNATURE)),
    `${label} PNG signature`,
  ).toBe(true);
  expect(buffer.readUInt32BE(16), `${label} IHDR width`).toBe(1200);
  expect(buffer.readUInt32BE(20), `${label} IHDR height`).toBe(1500);
  expect(buffer.length, `${label} bytes`).toBeGreaterThan(10_000);
}

export type CardWorkerRecord = {
  url: string;
  stages: string[];
  stageTimes: Record<string, number>;
  messages: string[];
  terminated: boolean;
  terminatedAt: number | null;
  error: { code?: string; message?: string; detail?: string } | null;
  timings: any;
};

export async function installCardWorkerTracker(
  page: import('@playwright/test').Page,
  options: { query?: string } = {},
) {
  await page.evaluate((query) => {
    const w = window as any;
    w.__cardWorkers = [];
    const NativeWorker = w.Worker;
    w.__cardNativeWorker = NativeWorker;
    w.Worker = class TrackedCardWorker extends NativeWorker {
      constructor(url: string | URL, config?: WorkerOptions) {
        const raw = String(url);
        const target = query
          ? `${raw}${raw.includes('?') ? '&' : '?'}${query}`
          : raw;
        super(target, config);
        const record = {
          url: target,
          stages: [] as string[],
          stageTimes: {} as Record<string, number>,
          messages: [] as string[],
          terminated: false,
          terminatedAt: null as number | null,
          error: null as any,
          timings: null as any,
        };
        w.__cardWorkers.push(record);
        const onMessage = (event: MessageEvent) => {
          const data = event.data || {};
          record.messages.push(String(data.type));
          if (data.type === 'stage') {
            const stage = String(data.stage);
            record.stages.push(stage);
            record.stageTimes[stage] = performance.now();
          }
          if (data.type === 'done') record.timings = data.timings || null;
          if (data.type === 'error') {
            record.error = {
              code: data.code,
              message: data.message,
              detail: data.detail,
            };
          }
        };
        const onError = (event: ErrorEvent) => {
          record.error = { message: String(event.message || 'worker error') };
        };
        this.addEventListener('message', onMessage);
        this.addEventListener('error', onError);
        const nativeTerminate = this.terminate.bind(this);
        this.terminate = () => {
          record.terminated = true;
          record.terminatedAt = performance.now();
          this.removeEventListener('message', onMessage);
          this.removeEventListener('error', onError);
          return nativeTerminate();
        };
      }
    };
  }, options.query ?? '');
}

export async function readCardWorkers(
  page: import('@playwright/test').Page,
): Promise<CardWorkerRecord[]> {
  return page.evaluate(() =>
    JSON.parse(JSON.stringify((window as any).__cardWorkers || [])),
  );
}

export async function waitForWorkerStage(
  page: import('@playwright/test').Page,
  stage: string,
  timeout = 30_000,
) {
  await expect
    .poll(
      async () =>
        page.evaluate((wanted) => {
          const workers = (window as any).__cardWorkers || [];
          const worker = workers[workers.length - 1];
          return Boolean(worker?.stages?.includes(wanted));
        }, stage),
      { timeout },
    )
    .toBe(true);
}

export async function beginMainThreadProbe(
  page: import('@playwright/test').Page,
) {
  await page.evaluate(() => {
    const w = window as any;
    const probe = {
      startedAt: performance.now(),
      running: true,
      longtasks: [] as { start: number; duration: number }[],
      maxGap: 0,
      gaps: [] as { t: number; gap: number }[],
      observer: null as PerformanceObserver | null,
      frame: 0,
    };
    w.__cardProbe = probe;
    try {
      probe.observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.startTime >= probe.startedAt) {
            probe.longtasks.push({
              start: entry.startTime,
              duration: entry.duration,
            });
          }
        }
      });
      probe.observer.observe({ entryTypes: ['longtask'] });
    } catch {
      // Long Task observation is diagnostic; the rAF heartbeat runs anyway.
    }
    let last = performance.now();
    let frames = 0;
    const heartbeat = () => {
      if (!probe.running) return;
      const now = performance.now();
      frames += 1;
      if (frames > 1) {
        const gap = now - last;
        if (gap > probe.maxGap) probe.maxGap = gap;
        if (gap > 80) probe.gaps.push({ t: last, gap });
      }
      last = now;
      probe.frame = requestAnimationFrame(heartbeat);
    };
    probe.frame = requestAnimationFrame(heartbeat);
  });
}

export async function readMainThreadProbe(
  page: import('@playwright/test').Page,
) {
  return page.evaluate(() => {
    const probe = (window as any).__cardProbe;
    if (!probe) return null;
    probe.running = false;
    try {
      probe.observer?.disconnect();
    } catch {
      // The observer may already be gone.
    }
    if (probe.frame) cancelAnimationFrame(probe.frame);
    return {
      longtasks: probe.longtasks,
      maxLongtask: probe.longtasks.reduce(
        (max: number, entry: { duration: number }) =>
          Math.max(max, entry.duration),
        0,
      ),
      maxGap: probe.maxGap,
      gaps: probe.gaps,
      startedAt: probe.startedAt,
    };
  });
}

export const CONTEXT_LOSS_WORKER_QUERY = 'card-context-loss=1';
export const CONTEXT_LOSS_ROUTE = /card-context-loss=1/;

export async function installWorkerContextLossRoute(
  page: import('@playwright/test').Page,
) {
  let injected = false;
  await page.route(CONTEXT_LOSS_ROUTE, async (route) => {
    if (injected) {
      await route.continue();
      return;
    }
    injected = true;
    const response = await route.fetch();
    const body = await response.text();
    const injection = `(() => {
      const NativeOffscreenCanvas = self.OffscreenCanvas;
      if (typeof NativeOffscreenCanvas !== 'function') return;
      class ContextLossOffscreenCanvas extends NativeOffscreenCanvas {
        constructor(...args) {
          super(...args);
          if (args[0] !== 1200 || args[1] !== 1500) return;
          const nativeGetContext = this.getContext.bind(this);
          this.getContext = (type, ...rest) => {
            const context = nativeGetContext(type, ...rest);
            if (context && /^webgl/.test(String(type)) && !this.__cardContextLossScheduled) {
              this.__cardContextLossScheduled = true;
              // The worker builds the scene and renders its still back-to-back
              // after the dynamic import, so a timer never gets a turn. A
              // microtask runs after the stage attaches its context-loss
              // listener and before the worker renders.
              queueMicrotask(() => {
                try {
                  context
                    .getExtension('WEBGL_lose_context')
                    ?.loseContext?.();
                } catch (error) {
                  console.warn(
                    'Resonance Card test route could not lose the worker context',
                    error,
                  );
                }
                try {
                  this.dispatchEvent(
                    new Event('webglcontextlost', { cancelable: true }),
                  );
                } catch (error) {
                  console.warn(
                    'Resonance Card test route could not dispatch worker context loss',
                    error,
                  );
                }
              });
            }
            return context;
          };
        }
      }
      try {
        self.OffscreenCanvas = ContextLossOffscreenCanvas;
      } catch {
        Object.defineProperty(self, 'OffscreenCanvas', {
          value: ContextLossOffscreenCanvas,
          configurable: true,
          writable: true,
        });
      }
    })();\n`;
    await route.fulfill({ response, body: injection + body });
  });
}

export const EXPENSIVE_WORKER_QUERY = 'card-expensive-readback=1';
export const EXPENSIVE_ROUTE = /card-expensive-readback=1/;

export async function installWorkerExpensiveReadbackRoute(
  page: import('@playwright/test').Page,
) {
  await page.route(EXPENSIVE_ROUTE, async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    // Keep the production worker code unchanged, but make its readback
    // deliberately expensive inside the worker. This reproduces a heavy
    // software-GL readback on any machine while the main thread stays free.
    const injection = `(() => {
      const proto = self.OffscreenCanvas && self.OffscreenCanvas.prototype;
      if (!proto || typeof proto.transferToImageBitmap !== 'function') return;
      const nativeTransfer = proto.transferToImageBitmap;
      proto.transferToImageBitmap = function (...args) {
        const before = performance.now() + 2500;
        while (performance.now() < before) {}
        const bitmap = nativeTransfer.apply(this, args);
        const after = performance.now() + 2500;
        while (performance.now() < after) {}
        return bitmap;
      };
    })();\n`;
    await route.fulfill({ response, body: injection + body });
  });
}

export async function expectHomeNavigationWithoutReload(
  page: import('@playwright/test').Page,
) {
  await page.evaluate(() => {
    (window as any).__homeNavigationMarker = 'preserved';
  });
  const startedAt = Date.now();
  await page
    .getByRole('link', { name: 'Home', exact: true })
    .first()
    .click({ timeout: 10_000 });
  await expect
    .poll(() => new URL(page.url()).pathname, { timeout: 15_000 })
    .toBe('/');
  expect(
    await page.evaluate(() => (window as any).__homeNavigationMarker ?? null),
  ).toBe('preserved');
  return Date.now() - startedAt;
}

export async function savePng(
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

export type CardMeasurements = {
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

export async function readPreviewDigest(
  image: import('@playwright/test').Locator,
) {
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

export async function startCardTextCapture(
  page: import('@playwright/test').Page,
) {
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

export async function measureCard(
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

export async function expectRealVisitorCard(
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

export function expectCompleteInstrument(measurements: CardMeasurements) {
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
