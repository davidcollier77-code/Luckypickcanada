import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const STORAGE_KEY = 'lucky-pick-canada-todays-lucky-moment';
const COLLECTION_KEY = 'unlockedCards';
const WCAG_22_AA_TAGS = [
  'wcag2a',
  'wcag2aa',
  'wcag21a',
  'wcag21aa',
  'wcag22aa',
];

const TIERS = [
  {
    tier: 'standard',
    roll: 0.1,
    cardId: 'number-seeker',
    title: 'The Number Seeker',
  },
  {
    tier: 'premium',
    roll: 0.5,
    cardId: 'northern-lights',
    title: 'The Northern Lights',
  },
  {
    tier: 'flagship',
    roll: 0.9,
    cardId: 'lucky-golden-pick',
    title: 'Lucky Golden Pick',
  },
] as const;

type TierConfig = (typeof TIERS)[number];
type RevealWrite = { key: string; value: string; at: number };

declare global {
  interface Window {
    __revealStorageWrites?: RevealWrite[];
    __revealCollectionEvents?: number;
    __revealProbesCleanup?: () => void;
    __revealRandomnessCleanup?: () => void;
    __revealCleanups?: Array<() => void>;
    __revealTestSetVisibility?: (hidden: boolean, offsetMs?: number) => void;
  }
}

test.afterEach(async ({ page }) => {
  await page
    .evaluate(() => {
      window.__revealCleanups?.forEach((cleanup) => cleanup());
      window.__revealCleanups = [];
    })
    .catch(() => {});
});

async function openReveal(page: Page) {
  await page.goto('/reveal', {
    waitUntil: 'domcontentloaded',
    timeout: 60_000,
  });
  const button = page.getByRole('button', { name: "Reveal Today's Luck" });
  await expect(button).toBeVisible({ timeout: 30_000 });
  return button;
}

async function installProbes(page: Page) {
  await page.evaluate(() => {
    // Re-running the probe must not stack patches or listeners.
    window.__revealProbesCleanup?.();
    window.__revealStorageWrites = [];
    window.__revealCollectionEvents = 0;
    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function patchedSetItem(
      key: string,
      value: string,
    ) {
      if (
        key === 'lucky-pick-canada-todays-lucky-moment' ||
        key === 'unlockedCards'
      ) {
        window.__revealStorageWrites?.push({
          key,
          value,
          at: performance.now(),
        });
      }
      return originalSetItem.call(this, key, value);
    };
    const onCollectionUpdated = () => {
      window.__revealCollectionEvents =
        (window.__revealCollectionEvents ?? 0) + 1;
    };
    window.addEventListener('unlockedCardsUpdated', onCollectionUpdated);
    window.__revealProbesCleanup = () => {
      Storage.prototype.setItem = originalSetItem;
      window.removeEventListener('unlockedCardsUpdated', onCollectionUpdated);
      window.__revealProbesCleanup = undefined;
    };
    window.__revealCleanups ??= [];
    window.__revealCleanups.push(() => window.__revealProbesCleanup?.());
  });
}

async function stubRevealRandomness(page: Page, roll: number) {
  await page.evaluate((tierRoll) => {
    window.__revealRandomnessCleanup?.();
    const originalGetRandomValues = crypto.getRandomValues;
    let firstCall = true;
    crypto.getRandomValues = ((array: ArrayBufferView) => {
      const values = array as unknown as {
        length: number;
        [index: number]: number;
      };
      for (let index = 0; index < values.length; index += 1) values[index] = 0;
      if (firstCall && values.length > 0) {
        values[0] = Math.floor(tierRoll * 0xffffffff);
      }
      firstCall = false;
      return array;
    }) as typeof crypto.getRandomValues;
    window.__revealRandomnessCleanup = () => {
      crypto.getRandomValues = originalGetRandomValues;
      window.__revealRandomnessCleanup = undefined;
    };
    window.__revealCleanups ??= [];
    window.__revealCleanups.push(() => window.__revealRandomnessCleanup?.());
  }, roll);
}

async function clickReveal(
  page: Page,
  button: ReturnType<Page['getByRole']>,
  expectCanvases: boolean,
) {
  await expect(async () => {
    if (expectCanvases) {
      const count = await page.locator('canvas').count();
      if (count < 2) await button.click({ timeout: 3_000 }).catch(() => {});
      await expect
        .poll(() => page.locator('canvas').count(), { timeout: 1_500 })
        .toBe(2);
    } else {
      const stageCount = await page.locator('[data-reveal-stage]').count();
      if (stageCount === 0)
        await button.click({ timeout: 3_000 }).catch(() => {});
      await expect
        .poll(() => page.locator('[data-reveal-stage]').count(), {
          timeout: 1_500,
        })
        .toBe(1);
    }
  }).toPass({ timeout: 20_000, intervals: [200, 400, 800] });
}

async function readWrites(page: Page) {
  return page.evaluate(() => ({
    writes: window.__revealStorageWrites ?? [],
    collectionEvents: window.__revealCollectionEvents ?? 0,
  }));
}

async function expectSingleRevealStorage(page: Page, cardId: string) {
  await expect
    .poll(
      async () => {
        const { writes } = await readWrites(page);
        return {
          daily: writes.filter((write) => write.key === STORAGE_KEY).length,
          collection: writes.filter((write) => write.key === COLLECTION_KEY)
            .length,
        };
      },
      { timeout: 5_000 },
    )
    .toEqual({ daily: 1, collection: 1 });

  const { writes, collectionEvents } = await readWrites(page);
  const dailyWrite = writes.find((write) => write.key === STORAGE_KEY);
  const collectionWrite = writes.find((write) => write.key === COLLECTION_KEY);
  expect(dailyWrite).toBeTruthy();
  expect(collectionWrite).toBeTruthy();
  const daily = JSON.parse(dailyWrite!.value) as {
    cardId: string;
    quote: string;
    revealDate: string;
  };
  expect(daily.cardId).toBe(cardId);
  expect(daily.quote.length).toBeGreaterThan(0);
  expect(daily.revealDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  const collection = JSON.parse(collectionWrite!.value) as string[];
  expect(collection).toEqual([cardId]);
  expect(collectionEvents).toBe(1);
}

type CanvasSample = {
  width: number;
  height: number;
  zIndex: string;
  mixBlendMode: string;
  electric: number;
  metal: number;
  painted: number;
};

async function sampleRevealCanvases(
  page: Page,
  tier: TierConfig['tier'],
): Promise<CanvasSample[]> {
  return page.evaluate((activeTier) => {
    const isMetal = (red: number, green: number, blue: number) => {
      if (activeTier === 'standard') {
        return (
          red > 130 &&
          red > blue + 42 &&
          green > 52 &&
          green < red - 12 &&
          blue < 178
        );
      }
      if (activeTier === 'flagship') {
        return red > 150 && red > blue + 62 && green > 78 && green > blue + 22;
      }
      // Premium is pewter/silver: bright neutral grey with little channel spread.
      return (
        red > 130 &&
        green > 135 &&
        blue > 140 &&
        Math.abs(red - green) < 28 &&
        Math.abs(green - blue) < 28 &&
        blue - red < 34
      );
    };
    const isElectric = (red: number, green: number, blue: number) =>
      (blue > 145 && blue > red + 45 && green > 66) ||
      (blue > 210 && green > 190 && red > 150 && blue - red > 18);

    return Array.from(document.querySelectorAll('canvas')).map((canvas) => {
      const context = canvas.getContext('2d');
      const style = getComputedStyle(canvas);
      if (!context || canvas.width === 0 || canvas.height === 0) {
        return {
          width: canvas.width,
          height: canvas.height,
          zIndex: style.zIndex,
          mixBlendMode: style.mixBlendMode,
          electric: 0,
          metal: 0,
          painted: 0,
        };
      }
      const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
      let electric = 0;
      let metal = 0;
      let painted = 0;
      for (let y = 0; y < canvas.height; y += 2) {
        for (let x = 0; x < canvas.width; x += 2) {
          const index = (y * canvas.width + x) * 4;
          const alpha = data[index + 3];
          if (alpha < 24) continue;
          painted += 1;
          const red = data[index];
          const green = data[index + 1];
          const blue = data[index + 2];
          if (isElectric(red, green, blue)) electric += 1;
          if (isMetal(red, green, blue)) metal += 1;
        }
      }
      return {
        width: canvas.width,
        height: canvas.height,
        zIndex: style.zIndex,
        mixBlendMode: style.mixBlendMode,
        electric,
        metal,
        painted,
      };
    });
  }, tier);
}

type MetalAttachmentSample = {
  card: {
    left: number;
    top: number;
    right: number;
    bottom: number;
    width: number;
    height: number;
  };
  scrollY: number;
  count: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  centroidY: number;
};

async function sampleForegroundMetalAttachment(
  page: Page,
  tier: TierConfig['tier'],
): Promise<MetalAttachmentSample | null> {
  return page.evaluate((activeTier) => {
    const cardElement = document.querySelector('.card-container');
    const canvas = Array.from(document.querySelectorAll('canvas')).find(
      (element) => getComputedStyle(element).zIndex === '30',
    );
    if (!cardElement || !canvas) return null;
    const rect = cardElement.getBoundingClientRect();
    const context = canvas.getContext('2d');
    if (!context || canvas.width === 0 || canvas.height === 0) return null;
    const scaleX = canvas.width / window.innerWidth;
    const scaleY = canvas.height / window.innerHeight;
    const isMetal = (red: number, green: number, blue: number) => {
      if (activeTier === 'standard') {
        return (
          red > 130 &&
          red > blue + 42 &&
          green > 52 &&
          green < red - 12 &&
          blue < 178
        );
      }
      if (activeTier === 'flagship') {
        return red > 150 && red > blue + 62 && green > 78 && green > blue + 22;
      }
      return (
        red > 130 &&
        green > 135 &&
        blue > 140 &&
        Math.abs(red - green) < 28 &&
        Math.abs(green - blue) < 28 &&
        blue - red < 34
      );
    };
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    let count = 0;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let sumY = 0;
    for (let y = 0; y < canvas.height; y += 2) {
      for (let x = 0; x < canvas.width; x += 2) {
        const index = (y * canvas.width + x) * 4;
        if (data[index + 3] < 24) continue;
        if (!isMetal(data[index], data[index + 1], data[index + 2])) continue;
        const cssX = x / scaleX;
        const cssY = y / scaleY;
        count += 1;
        sumY += cssY;
        if (cssX < minX) minX = cssX;
        if (cssX > maxX) maxX = cssX;
        if (cssY < minY) minY = cssY;
        if (cssY > maxY) maxY = cssY;
      }
    }
    return {
      card: {
        left: rect.left,
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height,
      },
      scrollY: window.scrollY,
      count,
      minX,
      minY,
      maxX,
      maxY,
      centroidY: count > 0 ? sumY / count : 0,
    };
  }, tier);
}

async function assertPostFlipVisuals(page: Page, tier: TierConfig) {
  const stage = page.locator(`[data-reveal-stage="${tier.tier}"]`);
  await expect(stage).toBeVisible({ timeout: 18_000 });
  await expect(page.getByRole('heading', { name: tier.title })).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Share/i }).first(),
  ).toBeVisible();

  // The post-flip canvases stay mounted for the 4.2 s material window.
  await expect
    .poll(() => page.locator('canvas').count(), { timeout: 2_000 })
    .toBe(2);
  const layers = await page.locator('canvas').evaluateAll((canvases) =>
    canvases.map((canvas) => {
      const style = getComputedStyle(canvas);
      return {
        zIndex: style.zIndex,
        mixBlendMode: style.mixBlendMode,
        fixed: style.position,
      };
    }),
  );
  expect(layers).toHaveLength(2);
  expect(layers[0]).toMatchObject({
    zIndex: '-10',
    mixBlendMode: 'screen',
    fixed: 'fixed',
  });
  expect(layers[1]).toMatchObject({ zIndex: '30', fixed: 'fixed' });

  // Sample two moments ~1.9-2.25 s into the linear post-flip window so a
  // flickering arc frame cannot produce a false negative: molten side flows,
  // pools and attached drips are present while late blue-white arcs crackle.
  await page.waitForTimeout(1_900);
  const firstSamples = await sampleRevealCanvases(page, tier.tier);
  await page.waitForTimeout(350);
  const secondSamples = await sampleRevealCanvases(page, tier.tier);
  const samples = firstSamples.map((first, index) => ({
    ...first,
    electric: Math.max(first.electric, secondSamples[index]?.electric ?? 0),
    metal: Math.max(first.metal, secondSamples[index]?.metal ?? 0),
    painted: Math.max(first.painted, secondSamples[index]?.painted ?? 0),
  }));
  expect(samples, 'two reveal canvases during post-flip').toHaveLength(2);
  const [background, foreground] = samples;
  expect(background.width).toBeGreaterThan(0);
  expect(foreground.width).toBe(background.width);
  expect(
    background.electric,
    `${tier.tier} background electric pixels`,
  ).toBeGreaterThan(50);
  expect(
    foreground.electric,
    `${tier.tier} foreground electric pixels`,
  ).toBeGreaterThan(60);
  expect(
    foreground.metal,
    `${tier.tier} foreground molten metal pixels`,
  ).toBeGreaterThan(180);
  expect(
    foreground.painted,
    `${tier.tier} foreground painted pixels`,
  ).toBeGreaterThan(350);

  const axe = await new AxeBuilder({ page })
    .withTags(WCAG_22_AA_TAGS)
    .analyze();
  expect(axe.violations, `${tier.tier} revealed-state axe violations`).toEqual(
    [],
  );
}

for (const tier of TIERS) {
  test(`${tier.tier} reveal paints blue-white electricity and ${tier.tier} molten metal, then completes once`, async ({
    page,
  }) => {
    test.setTimeout(50_000);
    let releaseAudio: () => void = () => {};
    const holdStandardAudio = tier.tier === 'standard';
    if (holdStandardAudio) {
      const audioGate = new Promise<void>((resolve) => {
        releaseAudio = resolve;
      });
      await page.route('**/sounds/standard_*.mp3', async (route) => {
        await audioGate;
        await route.continue();
      });
    }
    const button = await openReveal(page);
    await installProbes(page);
    await stubRevealRandomness(page, tier.roll);
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await clickReveal(page, button, true);
    await expect(page.locator('[data-motion-phase="charging"]')).toHaveCount(
      1,
      { timeout: 4_000 },
    );
    await expect.poll(() => page.locator('canvas').count()).toBe(2);

    if (holdStandardAudio) {
      // Hold the preload behind the click, then release it 2 s later. The
      // click-time timers stay bounded, but the normal reveal deadline must
      // follow the delayed animation start instead of revealing before the flip.
      const chargingAt = Date.now();
      await page.waitForTimeout(2_000);
      releaseAudio();
      await page.waitForTimeout(Math.max(0, chargingAt + 5_700 - Date.now()));
      await expect(page.locator('[data-reveal-stage]')).toHaveCount(0);
    }

    await assertPostFlipVisuals(page, tier);

    // Natural completion removes both canvases and leaves the result stable.
    await expect
      .poll(() => page.locator('canvas').count(), { timeout: 6_000 })
      .toBe(0);
    await expect(page.locator('[data-reveal-stage]')).toHaveCount(1);
    await expect(page.getByRole('heading', { name: tier.title })).toBeVisible();
    await expectSingleRevealStorage(page, tier.cardId);

    await page.waitForTimeout(500);
    expect(await page.locator('canvas').count()).toBe(0);
    const { writes, collectionEvents } = await readWrites(page);
    expect(writes.filter((write) => write.key === STORAGE_KEY)).toHaveLength(1);
    expect(writes.filter((write) => write.key === COLLECTION_KEY)).toHaveLength(
      1,
    );
    expect(collectionEvents).toBe(1);
    expect(pageErrors).toEqual([]);
  });
}

test('slow Standard audio outlasting the reveal fallback finishes once without restarting', async ({
  page,
}) => {
  test.setTimeout(30_000);
  let releaseAudio: () => void = () => {};
  const audioGate = new Promise<void>((resolve) => {
    releaseAudio = resolve;
  });
  let audioReleased = false;
  let heldAudioRequests = 0;
  await page.route('**/sounds/standard_*.mp3', async (route) => {
    heldAudioRequests += 1;
    await audioGate;
    await route.continue();
  });
  const button = await openReveal(page);
  await installProbes(page);
  await stubRevealRandomness(page, TIERS[0].roll);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  const clickedAt = Date.now();
  await clickReveal(page, button, true);
  await expect(page.locator('[data-motion-phase="charging"]')).toHaveCount(1, {
    timeout: 4_000,
  });
  await expect.poll(() => page.locator('canvas').count()).toBe(2);

  // The click-time reveal fallback reveals the card while the audio preload
  // is still held; generating and both canvases remain until completion.
  await expect(page.locator('[data-reveal-stage="standard"]')).toBeVisible({
    timeout: 7_000,
  });
  expect(Date.now() - clickedAt).toBeLessThan(8_000);
  expect(audioReleased).toBe(false);
  expect(heldAudioRequests).toBeGreaterThan(0);
  await expect(page.locator('canvas')).toHaveCount(2);

  // Release the audio after the fallback reveal. The late continuation must
  // finish the existing transaction instead of starting a second animation.
  const releasedAt = Date.now();
  audioReleased = true;
  releaseAudio();
  await expect(page.locator('canvas')).toHaveCount(0, { timeout: 2_000 });
  expect(Date.now() - releasedAt).toBeLessThan(2_000);
  await expect(page.locator('[data-motion-phase="presented"]')).toHaveCount(1);
  await expect(page.locator('[data-reveal-stage="standard"]')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: TIERS[0].title }),
  ).toBeVisible();
  await expectSingleRevealStorage(page, TIERS[0].cardId);

  await page.waitForTimeout(700);
  expect(await page.locator('canvas').count()).toBe(0);
  await expect(page.locator('[data-motion-phase="presented"]')).toHaveCount(1);
  const { writes, collectionEvents } = await readWrites(page);
  expect(writes.filter((write) => write.key === STORAGE_KEY)).toHaveLength(1);
  expect(writes.filter((write) => write.key === COLLECTION_KEY)).toHaveLength(
    1,
  );
  expect(collectionEvents).toBe(1);
  expect(pageErrors).toEqual([]);
});

test('post-flip molten metal stays attached to the card after the countdown appears and after a scroll', async ({
  page,
}) => {
  test.setTimeout(35_000);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const button = await openReveal(page);
  await installProbes(page);
  await stubRevealRandomness(page, TIERS[0].roll);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await clickReveal(page, button, true);
  await expect(page.locator('[data-reveal-stage="standard"]')).toBeVisible({
    timeout: 18_000,
  });
  await expect(page.getByText('Resets in:')).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(2);

  await page.waitForTimeout(1_900);
  const beforeScroll = await sampleForegroundMetalAttachment(page, 'standard');
  expect(beforeScroll).not.toBeNull();
  const before = beforeScroll!;
  expect(before.count, 'foreground molten metal pixels').toBeGreaterThan(300);
  // The countdown replaces the pre-reveal button block and moves the card, so
  // the metal must be anchored to the card's current viewport box.
  expect(before.minY).toBeGreaterThanOrEqual(before.card.top - 60);
  expect(before.minY).toBeLessThanOrEqual(before.card.top + 48);
  expect(before.minX).toBeGreaterThanOrEqual(before.card.left - 80);
  expect(before.minX).toBeLessThanOrEqual(before.card.left + 48);
  expect(before.maxX).toBeGreaterThanOrEqual(before.card.right - 48);
  expect(before.maxX).toBeLessThanOrEqual(before.card.right + 80);
  expect(before.maxY).toBeGreaterThanOrEqual(before.card.bottom - 20);

  await page.evaluate(() => window.scrollBy(0, 120));
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThanOrEqual(100);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        let secondFrame = 0;
        const firstFrame = requestAnimationFrame(() => {
          cancelAnimationFrame(firstFrame);
          secondFrame = requestAnimationFrame(() => {
            cancelAnimationFrame(secondFrame);
            resolve();
          });
        });
      }),
  );
  const afterScroll = await sampleForegroundMetalAttachment(page, 'standard');
  expect(afterScroll).not.toBeNull();
  const after = afterScroll!;
  expect(
    after.count,
    'foreground molten metal pixels after scroll',
  ).toBeGreaterThan(300);
  const cardShift = before.card.top - after.card.top;
  const scrollShift = after.scrollY - before.scrollY;
  expect(cardShift).toBeGreaterThan(80);
  expect(Math.abs(cardShift - scrollShift)).toBeLessThanOrEqual(12);
  // The metal moved with the card instead of staying at the old viewport position.
  expect(after.minY).toBeGreaterThanOrEqual(after.card.top - 60);
  expect(after.minY).toBeLessThanOrEqual(after.card.top + 48);
  expect(Math.abs(before.minY - after.minY - cardShift)).toBeLessThanOrEqual(
    30,
  );
  expect(
    Math.abs(before.centroidY - after.centroidY - cardShift),
  ).toBeLessThanOrEqual(40);
  expect(after.minX).toBeGreaterThanOrEqual(after.card.left - 80);
  expect(after.minX).toBeLessThanOrEqual(after.card.left + 48);
  expect(after.maxX).toBeGreaterThanOrEqual(after.card.right - 48);
  expect(after.maxX).toBeLessThanOrEqual(after.card.right + 80);
  expect(after.maxY).toBeGreaterThanOrEqual(after.card.bottom - 20);
  await expect(page.getByText('Resets in:')).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test('tab hide/show reconciles reveal and completion deadlines once', async ({
  page,
}) => {
  test.setTimeout(25_000);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const button = await openReveal(page);
  await installProbes(page);
  await stubRevealRandomness(page, TIERS[0].roll);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.evaluate(() => {
    const documentVisibilityDescriptor = Object.getOwnPropertyDescriptor(
      document,
      'visibilityState',
    );
    const performanceNowDescriptor = Object.getOwnPropertyDescriptor(
      performance,
      'now',
    );
    const originalPerformanceNow = performance.now.bind(performance);
    let hidden = false;
    let offsetMs = 0;
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => (hidden ? 'hidden' : 'visible'),
    });
    Object.defineProperty(performance, 'now', {
      configurable: true,
      value: () => originalPerformanceNow() + offsetMs,
    });
    window.__revealTestSetVisibility = (
      nextHidden,
      nextOffsetMs = offsetMs,
    ) => {
      hidden = nextHidden;
      offsetMs = nextOffsetMs;
      document.dispatchEvent(new Event('visibilitychange'));
    };
    window.__revealCleanups ??= [];
    window.__revealCleanups.push(() => {
      if (documentVisibilityDescriptor) {
        Object.defineProperty(
          document,
          'visibilityState',
          documentVisibilityDescriptor,
        );
      } else {
        Reflect.deleteProperty(document, 'visibilityState');
      }
      if (performanceNowDescriptor) {
        Object.defineProperty(performance, 'now', performanceNowDescriptor);
      } else {
        Reflect.deleteProperty(performance, 'now');
      }
      window.__revealTestSetVisibility = undefined;
    });
  });

  await clickReveal(page, button, true);
  await expect(page.locator('[data-motion-phase="charging"]')).toHaveCount(1, {
    timeout: 4_000,
  });
  await expect.poll(() => page.locator('canvas').count()).toBe(2);

  // Hide while charging and move virtual time past the reveal deadline. No
  // reconciliation may happen until the document becomes visible again.
  await page.evaluate(() => window.__revealTestSetVisibility?.(true, 8_000));
  await expect(page.locator('[data-reveal-stage]')).toHaveCount(0);
  await expect(page.locator('canvas')).toHaveCount(2);

  // Returning after only the reveal deadline reveals once and keeps the
  // generating state and canvases until the completion deadline.
  await page.evaluate(() => window.__revealTestSetVisibility?.(false, 8_000));
  await expect(page.locator('[data-reveal-stage="standard"]')).toBeVisible({
    timeout: 1_500,
  });
  await expect(page.locator('canvas')).toHaveCount(2);
  await expect(page.locator('[data-reveal-charge="standard"]')).toHaveCount(1);
  await expectSingleRevealStorage(page, TIERS[0].cardId);

  // Returning after the completion deadline finishes the same transaction
  // once without another storage write.
  await page.evaluate(() => window.__revealTestSetVisibility?.(true, 14_000));
  await page.evaluate(() => window.__revealTestSetVisibility?.(false, 14_000));
  await expect(page.locator('canvas')).toHaveCount(0, { timeout: 1_500 });
  await expect(page.locator('[data-reveal-charge="standard"]')).toHaveCount(0);
  await expect(page.locator('[data-motion-phase="presented"]')).toHaveCount(1);
  await expect(
    page.getByRole('heading', { name: TIERS[0].title }),
  ).toBeVisible();
  await expect(page.locator('[data-reveal-stage="standard"]')).toBeVisible();

  await page.waitForTimeout(500);
  expect(await page.locator('canvas').count()).toBe(0);
  const { writes, collectionEvents } = await readWrites(page);
  expect(writes.filter((write) => write.key === STORAGE_KEY)).toHaveLength(1);
  expect(writes.filter((write) => write.key === COLLECTION_KEY)).toHaveLength(
    1,
  );
  expect(collectionEvents).toBe(1);
  expect(pageErrors).toEqual([]);
});

test('reduced motion reveals the card immediately, clears generating state and writes once', async ({
  page,
}) => {
  test.setTimeout(25_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const button = await openReveal(page);
  await installProbes(page);
  await stubRevealRandomness(page, TIERS[0].roll);

  const clickedAt = Date.now();
  await clickReveal(page, button, false);
  await expect(page.locator('[data-reveal-stage="standard"]')).toBeVisible({
    timeout: 2_000,
  });
  expect(Date.now() - clickedAt).toBeLessThan(2_500);
  await expect(page.locator('canvas')).toHaveCount(0);
  await expect(page.locator('[data-motion-phase="presented"]')).toHaveCount(1);
  await expect(page.getByText('Drawing your Lucky Card…')).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: TIERS[0].title }),
  ).toBeVisible();
  await expectSingleRevealStorage(page, TIERS[0].cardId);

  await page.waitForTimeout(700);
  expect(await page.locator('canvas').count()).toBe(0);
  const { writes, collectionEvents } = await readWrites(page);
  expect(writes.filter((write) => write.key === STORAGE_KEY)).toHaveLength(1);
  expect(writes.filter((write) => write.key === COLLECTION_KEY)).toHaveLength(
    1,
  );
  expect(collectionEvents).toBe(1);
});

test('unavailable Canvas 2D fails open at the flip boundary without sticking in generating state', async ({
  page,
}) => {
  test.setTimeout(30_000);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const button = await openReveal(page);
  await installProbes(page);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.evaluate(() => {
    const originalGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function patchedGetContext(
      this: HTMLCanvasElement,
      contextId: string,
      ...args: unknown[]
    ) {
      // Only the foreground canvas loses its 2D context; the background pass
      // still works, so the partial failure must take the same fallback.
      if (contextId === '2d' && this.className.includes('z-[30]')) return null;
      return originalGetContext.apply(this, [contextId, ...args] as Parameters<
        typeof originalGetContext
      >);
    } as typeof HTMLCanvasElement.prototype.getContext;
    window.__revealCleanups ??= [];
    window.__revealCleanups.push(() => {
      HTMLCanvasElement.prototype.getContext = originalGetContext;
    });
  });
  await stubRevealRandomness(page, TIERS[0].roll);

  const clickedAt = Date.now();
  await clickReveal(page, button, true);
  await expect(page.locator('[data-motion-phase="charging"]')).toHaveCount(1, {
    timeout: 4_000,
  });
  await expect(page.locator('[data-reveal-stage="standard"]')).toBeVisible({
    timeout: 8_500,
  });
  expect(Date.now() - clickedAt).toBeLessThan(9_000);
  await expect
    .poll(() => page.locator('canvas').count(), { timeout: 2_000 })
    .toBe(0);
  await expect(page.locator('[data-motion-phase="presented"]')).toHaveCount(1);
  await expect(
    page.getByRole('heading', { name: TIERS[0].title }),
  ).toBeVisible();
  await expectSingleRevealStorage(page, TIERS[0].cardId);
  expect(pageErrors).toEqual([]);
});

test('a canvas rendering exception fails open at the flip boundary without sticking', async ({
  page,
}) => {
  test.setTimeout(30_000);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const button = await openReveal(page);
  await installProbes(page);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.evaluate(() => {
    const originalCreateRadialGradient =
      CanvasRenderingContext2D.prototype.createRadialGradient;
    CanvasRenderingContext2D.prototype.createRadialGradient =
      function failingGradient() {
        throw new Error('simulated canvas rendering failure');
      };
    window.__revealCleanups ??= [];
    window.__revealCleanups.push(() => {
      CanvasRenderingContext2D.prototype.createRadialGradient =
        originalCreateRadialGradient;
    });
  });
  await stubRevealRandomness(page, TIERS[0].roll);

  const clickedAt = Date.now();
  await clickReveal(page, button, true);
  await expect(page.locator('[data-motion-phase="charging"]')).toHaveCount(1, {
    timeout: 4_000,
  });
  await expect(page.locator('[data-reveal-stage="standard"]')).toBeVisible({
    timeout: 8_500,
  });
  expect(Date.now() - clickedAt).toBeLessThan(9_000);
  await expect
    .poll(() => page.locator('canvas').count(), { timeout: 2_000 })
    .toBe(0);
  await expect(page.locator('[data-motion-phase="presented"]')).toHaveCount(1);
  await expect(
    page.getByRole('heading', { name: TIERS[0].title }),
  ).toBeVisible();
  await expectSingleRevealStorage(page, TIERS[0].cardId);
  expect(pageErrors).toEqual([]);
});

test('context loss before reveal fails open at the flip boundary and ignores a late restore', async ({
  page,
}) => {
  test.setTimeout(30_000);
  const button = await openReveal(page);
  await installProbes(page);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await stubRevealRandomness(page, TIERS[0].roll);

  const clickedAt = Date.now();
  await clickReveal(page, button, true);
  await expect.poll(() => page.locator('canvas').count()).toBe(2);
  await page.waitForTimeout(450);
  await page
    .locator('canvas')
    .first()
    .evaluate((canvas) => {
      canvas.dispatchEvent(new Event('contextlost'));
    });
  await page.waitForTimeout(80);
  await page
    .locator('canvas')
    .first()
    .evaluate((canvas) => {
      canvas.dispatchEvent(new Event('contextrestored'));
    });

  await expect(page.locator('[data-reveal-stage="standard"]')).toBeVisible({
    timeout: 8_500,
  });
  expect(Date.now() - clickedAt).toBeLessThan(9_000);
  await expect
    .poll(() => page.locator('canvas').count(), { timeout: 2_000 })
    .toBe(0);
  await expect(
    page.getByRole('heading', { name: TIERS[0].title }),
  ).toBeVisible();
  await expectSingleRevealStorage(page, TIERS[0].cardId);

  await page.waitForTimeout(500);
  const { writes, collectionEvents } = await readWrites(page);
  expect(writes.filter((write) => write.key === STORAGE_KEY)).toHaveLength(1);
  expect(writes.filter((write) => write.key === COLLECTION_KEY)).toHaveLength(
    1,
  );
  expect(collectionEvents).toBe(1);
  expect(pageErrors).toEqual([]);
});

type DepthSampleState = {
  active: boolean;
  sampleCount: number;
  maxBackShade: number;
  maxFrontShade: number;
  maxBackPlasma: number;
  maxFrontPlasma: number;
  maxMoltenLight: number;
  minShadowOpacity: number;
  minShadowScaleX: number;
  intermediateRotation: boolean;
};

async function installDepthSampler(page: Page) {
  await page.evaluate(() => {
    const state: DepthSampleState & { frame: number } = {
      frame: 0,
      active: true,
      sampleCount: 0,
      maxBackShade: 0,
      maxFrontShade: 0,
      maxBackPlasma: 0,
      maxFrontPlasma: 0,
      maxMoltenLight: 0,
      minShadowOpacity: 1,
      minShadowScaleX: 1,
      intermediateRotation: false,
    };
    (window as unknown as { __revealDepth?: typeof state }).__revealDepth =
      state;
    const readOpacity = (selector: string) => {
      const element = document.querySelector(selector);
      if (!element) return 0;
      const value = Number.parseFloat(getComputedStyle(element).opacity);
      return Number.isFinite(value) ? value : 0;
    };
    const tick = () => {
      if (!state.active) return;
      state.sampleCount += 1;
      state.maxBackShade = Math.max(
        state.maxBackShade,
        readOpacity('[data-card-lighting="back-shade"]'),
      );
      state.maxFrontShade = Math.max(
        state.maxFrontShade,
        readOpacity('[data-card-lighting="front-shade"]'),
      );
      state.maxBackPlasma = Math.max(
        state.maxBackPlasma,
        readOpacity('[data-card-lighting="back-plasma"]'),
      );
      state.maxFrontPlasma = Math.max(
        state.maxFrontPlasma,
        readOpacity('[data-card-lighting="front-plasma"]'),
      );
      state.maxMoltenLight = Math.max(
        state.maxMoltenLight,
        readOpacity('[data-card-lighting="front-molten"]'),
      );
      const shadow = document.querySelector('[data-card-shadow="contact"]');
      if (shadow) {
        const style = getComputedStyle(shadow);
        const opacity = Number.parseFloat(style.opacity);
        if (Number.isFinite(opacity)) {
          state.minShadowOpacity = Math.min(state.minShadowOpacity, opacity);
        }
        const matrix = style.transform.match(/matrix\(([^)]+)\)/);
        if (matrix) {
          const scaleX = Number.parseFloat(matrix[1].split(',')[0]);
          if (Number.isFinite(scaleX) && scaleX > 0.1) {
            state.minShadowScaleX = Math.min(state.minShadowScaleX, scaleX);
          }
        }
      }
      const card = document.querySelector('.card-container');
      if (card && !state.intermediateRotation) {
        for (const element of Array.from(card.querySelectorAll('*'))) {
          const transform = getComputedStyle(element).transform;
          if (!transform.startsWith('matrix3d(')) continue;
          const m11 = Number.parseFloat(transform.slice(9).split(',')[0]);
          if (Number.isFinite(m11) && Math.abs(m11) < 0.96) {
            state.intermediateRotation = true;
            break;
          }
        }
      }
      state.frame = requestAnimationFrame(tick);
    };
    state.frame = requestAnimationFrame(tick);
    window.__revealCleanups ??= [];
    window.__revealCleanups.push(() => {
      state.active = false;
      cancelAnimationFrame(state.frame);
    });
  });
}

test('card body thickness, directional lighting and contact shadow add physical depth', async ({
  page,
}) => {
  test.setTimeout(40_000);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const button = await openReveal(page);
  await installProbes(page);
  await stubRevealRandomness(page, TIERS[1].roll);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await installDepthSampler(page);
  await clickReveal(page, button, true);
  await expect(page.locator('[data-motion-phase="charging"]')).toHaveCount(1, {
    timeout: 4_000,
  });
  await expect.poll(() => page.locator('canvas').count()).toBe(2);

  // Card body: seven edge slices with distinct depth offsets sit between the
  // two backface-hidden art faces inside the preserve-3d flip container.
  const body = await page.evaluate(() => {
    const card = document.querySelector('.card-container');
    const flipPerspectiveWrapper = card?.firstElementChild;
    const stack = document.querySelector('[data-card-edge="stack"]');
    const slices = Array.from(
      document.querySelectorAll('[data-card-edge-slice]'),
    );
    const backfaceHidden = Array.from(card?.querySelectorAll('div') ?? [])
      .filter(
        (element) => getComputedStyle(element).backfaceVisibility === 'hidden',
      )
      .map((element) => getComputedStyle(element).transform);
    const lightingMarkers = [
      'back-plasma',
      'back-shade',
      'front-plasma',
      'front-molten',
      'front-shade',
    ].filter((name) =>
      document.querySelector(`[data-card-lighting="${name}"]`),
    );
    const plasmaAngles = ['back', 'front'].map((name) => {
      const element = document.querySelector(
        `[data-card-lighting="${name}-plasma"]`,
      );
      const background = element
        ? getComputedStyle(element).backgroundImage
        : '';
      const match = background.match(/^linear-gradient\(([^,]+),/);
      return match ? Number.parseFloat(match[1]) : null;
    });
    return {
      plasmaAngles,
      slices: slices.length,
      sliceTransforms: slices.map((el) => getComputedStyle(el).transform),
      slicePointerEvents: slices.map(
        (el) => getComputedStyle(el).pointerEvents,
      ),
      thickness: stack?.getAttribute('data-card-thickness'),
      stackTransformStyle: stack ? getComputedStyle(stack).transformStyle : '',
      flipPerspective: flipPerspectiveWrapper
        ? getComputedStyle(flipPerspectiveWrapper).perspective
        : '',
      backfaceHidden,
      shadowPresent: Boolean(
        document.querySelector('[data-card-shadow="contact"]'),
      ),
      lightingMarkers,
    };
  });
  expect(body.slices).toBe(7);
  expect(body.thickness).toBe('8');
  expect(body.stackTransformStyle).toBe('preserve-3d');
  expect(body.flipPerspective).toBe('1100px');
  expect(new Set(body.sliceTransforms).size).toBe(7);
  expect(body.sliceTransforms.every((transform) => transform !== 'none')).toBe(
    true,
  );
  // The middle slice sits on z = 0 and computes as a 2D matrix; the other six
  // report their depth offset as matrix3d.
  expect(
    body.sliceTransforms.filter((transform) =>
      transform.startsWith('matrix3d('),
    ),
  ).toHaveLength(6);
  expect(body.slicePointerEvents.every((value) => value === 'none')).toBe(true);
  expect(body.backfaceHidden).toHaveLength(2);
  expect(
    body.backfaceHidden.some((transform) =>
      transform.startsWith('matrix3d(1,'),
    ),
  ).toBe(true);
  expect(
    body.backfaceHidden.some((transform) =>
      transform.startsWith('matrix3d(-1,'),
    ),
  ).toBe(true);
  expect(body.shadowPresent).toBe(true);
  expect(body.lightingMarkers).toEqual([
    'back-plasma',
    'back-shade',
    'front-plasma',
    'front-molten',
    'front-shade',
  ]);
  // Premium's final beam sits at the top-right (225deg); the revealed front is
  // not mirrored, so both faces share the same screen-space beam angle.
  expect(body.plasmaAngles[0]).toBeCloseTo(225, 0);
  expect(body.plasmaAngles[1]).toBeCloseTo(225, 0);

  // Natural completion, tier reflection and one storage write.
  await expect(page.locator('[data-reveal-stage="premium"]')).toBeVisible({
    timeout: 18_000,
  });
  await expect(
    page.getByRole('heading', { name: TIERS[1].title }),
  ).toBeVisible();
  await expect
    .poll(() => page.locator('canvas').count(), { timeout: 7_000 })
    .toBe(0);
  await expect(page.locator('[data-reveal-stage="premium"]')).toBeVisible();
  await expect(page.locator('[data-card-reflection="premium"]')).toBeVisible();
  await expectSingleRevealStorage(page, TIERS[1].cardId);

  const collected = await page.evaluate(() => {
    const state = (window as unknown as { __revealDepth?: DepthSampleState })
      .__revealDepth;
    const read = (selector: string) => {
      const element = document.querySelector(selector);
      if (!element) return 0;
      return Number.parseFloat(getComputedStyle(element).opacity) || 0;
    };
    return {
      state: state ? { ...state } : null,
      finalMolten: read('[data-card-lighting="front-molten"]'),
      finalPlasma: read('[data-card-lighting="front-plasma"]'),
      finalBackPlasma: read('[data-card-lighting="back-plasma"]'),
      finalFrontShade: read('[data-card-lighting="front-shade"]'),
      finalBackShade: read('[data-card-lighting="back-shade"]'),
    };
  });
  expect(collected.state).not.toBeNull();
  const depth = collected.state!;
  expect(depth.sampleCount).toBeGreaterThan(30);
  expect(depth.intermediateRotation, 'card turns through 3D').toBe(true);
  expect(depth.maxBackShade, 'back-face shade peaks').toBeGreaterThan(0.4);
  expect(depth.maxFrontShade, 'front-face shade peaks').toBeGreaterThan(0.4);
  expect(depth.maxBackPlasma, 'back plasma light peaks').toBeGreaterThan(0.4);
  expect(depth.maxFrontPlasma, 'front plasma light peaks').toBeGreaterThan(0.4);
  expect(depth.maxMoltenLight, 'molten under-light peaks').toBeGreaterThan(0.5);
  expect(depth.minShadowOpacity, 'contact shadow lifts').toBeLessThan(0.4);
  expect(depth.minShadowScaleX, 'contact shadow shrinks').toBeLessThan(0.8);
  // Every lighting overlay returns to rest once the sequence ends.
  expect(collected.finalMolten).toBeLessThan(0.1);
  expect(collected.finalPlasma).toBeLessThan(0.1);
  expect(collected.finalBackPlasma).toBeLessThan(0.1);
  expect(collected.finalFrontShade).toBeLessThan(0.1);
  expect(collected.finalBackShade).toBeLessThan(0.1);
  expect(pageErrors).toEqual([]);
});

test('context loss after reveal completes immediately without a second write', async ({
  page,
}) => {
  test.setTimeout(35_000);
  const button = await openReveal(page);
  await installProbes(page);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await stubRevealRandomness(page, TIERS[0].roll);

  await clickReveal(page, button, true);
  await expect(page.locator('[data-reveal-stage="standard"]')).toBeVisible({
    timeout: 12_000,
  });
  await expect.poll(() => page.locator('canvas').count()).toBe(2);
  await expectSingleRevealStorage(page, TIERS[0].cardId);

  const lostAt = Date.now();
  await page
    .locator('canvas')
    .last()
    .evaluate((canvas) => {
      canvas.dispatchEvent(new Event('contextlost'));
    });
  await expect
    .poll(() => page.locator('canvas').count(), { timeout: 2_000 })
    .toBe(0);
  expect(Date.now() - lostAt).toBeLessThan(2_000);
  await expect(page.locator('[data-reveal-stage="standard"]')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: TIERS[0].title }),
  ).toBeVisible();

  await page.waitForTimeout(500);
  const { writes, collectionEvents } = await readWrites(page);
  expect(writes.filter((write) => write.key === STORAGE_KEY)).toHaveLength(1);
  expect(writes.filter((write) => write.key === COLLECTION_KEY)).toHaveLength(
    1,
  );
  expect(collectionEvents).toBe(1);
  expect(pageErrors).toEqual([]);
});
