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
    plasmaAngle: 90,
    kick: { x: 8, y: 18, rotateY: 6 },
  },
  {
    tier: 'premium',
    roll: 0.5,
    cardId: 'northern-lights',
    title: 'The Northern Lights',
    plasmaAngle: 225,
    kick: { x: -8, y: 24, rotateY: -6 },
  },
  {
    tier: 'flagship',
    roll: 0.9,
    cardId: 'lucky-golden-pick',
    title: 'Lucky Golden Pick',
    plasmaAngle: 45,
    kick: { x: 8, y: -12, rotateY: 6 },
  },
] as const;

type TierConfig = (typeof TIERS)[number];
type RevealWrite = { key: string; value: string; at: number };
const EXPECTED_SLICE_DEPTHS = [-3.4, -2.27, -1.13, 0, 1.13, 2.27, 3.4];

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

type KickSample = {
  t: number;
  x: number;
  y: number;
  scale: number;
  rotateY: number;
  brightness: number;
  flip: number;
};

type KickSampleState = {
  active: boolean;
  frame: number;
  samples: KickSample[];
};

async function installKickSampler(page: Page) {
  await page.evaluate(() => {
    const started = performance.now();
    const state: KickSampleState = {
      active: true,
      frame: 0,
      samples: [],
    };
    (window as unknown as { __revealKick?: KickSampleState }).__revealKick =
      state;
    const tick = () => {
      if (!state.active) return;
      const card = document.querySelector('.card-container');
      if (card instanceof HTMLElement) {
        const style = getComputedStyle(card);
        const matrix = new DOMMatrixReadOnly(
          style.transform === 'none' ? undefined : style.transform,
        );
        const brightnessMatch = (style.filter || '').match(
          /brightness\(([^)]+)\)/,
        );
        const stack = document.querySelector('[data-card-edge="stack"]');
        const flipElement = stack?.parentElement;
        let flip = 0;
        if (flipElement) {
          const flipTransform = getComputedStyle(flipElement).transform;
          if (flipTransform !== 'none') {
            const flipMatrix = new DOMMatrixReadOnly(flipTransform);
            flip = (Math.atan2(flipMatrix.m31, flipMatrix.m11) * 180) / Math.PI;
          }
        }
        state.samples.push({
          t: Math.round(performance.now() - started),
          x: Math.round(matrix.m41 * 100) / 100,
          y: Math.round(matrix.m42 * 100) / 100,
          scale:
            Math.round(Math.hypot(matrix.m11, matrix.m12, matrix.m13) * 1000) /
            1000,
          rotateY:
            Math.round(
              ((Math.atan2(matrix.m31, matrix.m11) * 180) / Math.PI) * 10,
            ) / 10,
          brightness: brightnessMatch
            ? Math.round(Number.parseFloat(brightnessMatch[1]) * 1000) / 1000
            : 1,
          flip: Math.round(flip * 10) / 10,
        });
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

async function expectFinalImpactKick(page: Page, tier: TierConfig) {
  const samples = await page.evaluate(
    () =>
      (
        window as unknown as {
          __revealKick?: { samples: KickSample[] };
        }
      ).__revealKick?.samples ?? [],
  );
  expect(samples.length, `${tier.tier} kick samples`).toBeGreaterThan(60);
  const flipIndex = samples.findIndex((sample) => Math.abs(sample.flip) > 0.5);
  expect(flipIndex, `${tier.tier} flip start`).toBeGreaterThan(0);
  const flipStartT = samples[flipIndex].t;
  // The frame that first shows rotation can arrive up to a slow mobile frame
  // interval after the impact ends, so look back far enough to include the
  // 0.2 s final-impact segment plus that detection lag.
  const preFlip = samples.filter(
    (sample) =>
      sample.t >= flipStartT - 500 &&
      sample.t <= flipStartT &&
      Math.abs(sample.flip) < 0.5,
  );
  const nearFlip = samples
    .slice(Math.max(0, flipIndex - 12), flipIndex + 1)
    .map(
      (sample) =>
        `t=${sample.t} x=${sample.x} y=${sample.y} ry=${sample.rotateY} s=${sample.scale} flip=${sample.flip} b=${sample.brightness}`,
    )
    .join('; ');
  expect(
    preFlip.length,
    `${tier.tier} pre-flip samples (flipStartT=${flipStartT}; ${nearFlip})`,
  ).toBeGreaterThan(0);
  const kick = preFlip.reduce((best, sample) =>
    sample.brightness > best.brightness ? sample : best,
  );
  // Motion's native accelerated playback samples long multi-easing spans, and
  // software-rendered mobile frames can be sparse, so the 0.2 s kick can land
  // between samples. Require a clear kick signal and the authored direction
  // rather than an exact peak value.
  expect(
    kick.brightness,
    `${tier.tier} final-impact brightness (flipStartT=${flipStartT}; ${nearFlip})`,
  ).toBeGreaterThan(1.1);
  expect(kick.scale, `${tier.tier} final-impact squash`).toBeLessThan(0.99);
  expect(kick.scale, `${tier.tier} final-impact squash`).toBeGreaterThan(0.85);
  expect(Math.sign(kick.x), `${tier.tier} kick x direction`).toBe(
    Math.sign(tier.kick.x),
  );
  expect(Math.abs(kick.x), `${tier.tier} kick x magnitude`).toBeGreaterThan(
    Math.abs(tier.kick.x) * 0.15,
  );
  expect(Math.abs(kick.x), `${tier.tier} kick x magnitude`).toBeLessThan(
    Math.abs(tier.kick.x) * 1.3,
  );
  expect(Math.sign(kick.y), `${tier.tier} kick y direction`).toBe(
    Math.sign(tier.kick.y),
  );
  expect(Math.abs(kick.y), `${tier.tier} kick y magnitude`).toBeGreaterThan(
    Math.abs(tier.kick.y) * 0.15,
  );
  expect(Math.abs(kick.y), `${tier.tier} kick y magnitude`).toBeLessThan(
    Math.abs(tier.kick.y) * 1.3,
  );
  expect(Math.sign(kick.rotateY), `${tier.tier} kick tilt direction`).toBe(
    Math.sign(tier.kick.rotateY),
  );
  expect(
    Math.abs(kick.rotateY),
    `${tier.tier} kick tilt magnitude`,
  ).toBeGreaterThan(Math.abs(tier.kick.rotateY) * 0.15);
  expect(
    Math.abs(kick.rotateY),
    `${tier.tier} kick tilt magnitude`,
  ).toBeLessThan(Math.abs(tier.kick.rotateY) * 1.3);
}

async function expectTierLightingGeometry(page: Page, tier: TierConfig) {
  const geometry = await page.evaluate(() => {
    const card = document.querySelector('.card-container');
    if (!card) throw new Error('card missing');
    const cardRect = card.getBoundingClientRect();
    const stack = document.querySelector('[data-card-edge="stack"]');
    const flipWrapper = card.firstElementChild;
    const flipElement = stack?.parentElement ?? null;
    const slices = Array.from(
      document.querySelectorAll('[data-card-edge-slice]'),
    );
    const readMatrix = (element: Element | null) => {
      const transform = element ? getComputedStyle(element).transform : '';
      if (!transform || transform === 'none') {
        return { m11: 1, m43: 0 };
      }
      const matrix = new DOMMatrixReadOnly(transform);
      return { m11: matrix.m11, m43: matrix.m43 };
    };
    const faceElements = Array.from(card.querySelectorAll('div')).filter(
      (element) => getComputedStyle(element).backfaceVisibility === 'hidden',
    );
    const findFace = (marker: string) => {
      let element = document.querySelector(
        `[data-card-lighting="${marker}"]`,
      )?.parentElement;
      while (element && element !== card) {
        if (getComputedStyle(element).backfaceVisibility === 'hidden') {
          return element;
        }
        element = element.parentElement;
      }
      return null;
    };
    const names = [
      'back-plasma',
      'back-shade',
      'front-plasma',
      'front-molten',
      'front-shade',
    ];
    const overlays = names.map((name) => {
      const element = document.querySelector(`[data-card-lighting="${name}"]`);
      if (!element) {
        return {
          name,
          present: false,
          ariaHidden: null,
          pointerEvents: '',
          borderRadius: 0,
          parentBorderRadius: 0,
          mixBlendMode: '',
          backgroundImage: '',
          rect: { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 },
        };
      }
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return {
        name,
        present: true,
        ariaHidden: element.getAttribute('aria-hidden'),
        pointerEvents: style.pointerEvents,
        borderRadius: Number.parseFloat(style.borderRadius) || 0,
        parentBorderRadius: element.parentElement
          ? Number.parseFloat(
              getComputedStyle(element.parentElement).borderRadius,
            ) || 0
          : 0,
        mixBlendMode: style.mixBlendMode,
        backgroundImage: style.backgroundImage,
        rect: {
          left: rect.left,
          top: rect.top,
          right: rect.right,
          bottom: rect.bottom,
          width: rect.width,
          height: rect.height,
        },
      };
    });
    const shadowElement = document.querySelector(
      '[data-card-shadow="contact"]',
    );
    const shadowRect = shadowElement?.getBoundingClientRect();
    return {
      card: {
        left: cardRect.left,
        top: cardRect.top,
        right: cardRect.right,
        bottom: cardRect.bottom,
        width: cardRect.width,
        height: cardRect.height,
      },
      slices: slices.length,
      sliceIndexes: slices.map((slice) =>
        Number(slice.getAttribute('data-card-edge-slice')),
      ),
      thickness: stack?.getAttribute('data-card-thickness') ?? null,
      stackTransformStyle: stack ? getComputedStyle(stack).transformStyle : '',
      flipTransformStyle: flipElement
        ? getComputedStyle(flipElement).transformStyle
        : '',
      flipPerspective: flipWrapper
        ? getComputedStyle(flipWrapper).perspective
        : '',
      sliceTransforms: slices.map((slice) => getComputedStyle(slice).transform),
      sliceDepths: slices.map((slice) => readMatrix(slice).m43),
      slicePointerEvents: slices.map(
        (slice) => getComputedStyle(slice).pointerEvents,
      ),
      backfaceHiddenCount: faceElements.length,
      backFace: findFace('back-plasma')
        ? readMatrix(findFace('back-plasma'))
        : null,
      frontFace: findFace('front-plasma')
        ? readMatrix(findFace('front-plasma'))
        : null,
      overlays,
      shadow:
        shadowElement && shadowRect
          ? {
              left: shadowRect.left,
              top: shadowRect.top,
              right: shadowRect.right,
              bottom: shadowRect.bottom,
              width: shadowRect.width,
              height: shadowRect.height,
            }
          : null,
    };
  });
  expect(geometry.slices, `${tier.tier} edge slices`).toBe(7);
  expect(geometry.sliceIndexes, `${tier.tier} edge slice order`).toEqual([
    0, 1, 2, 3, 4, 5, 6,
  ]);
  expect(geometry.thickness, `${tier.tier} thickness`).toBe('8');
  expect(geometry.stackTransformStyle).toBe('preserve-3d');
  expect(geometry.flipTransformStyle, `${tier.tier} flip transform style`).toBe(
    'preserve-3d',
  );
  expect(geometry.flipPerspective).toBe('1100px');
  expect(new Set(geometry.sliceTransforms).size).toBe(7);
  expect(geometry.sliceTransforms.every((value) => value !== 'none')).toBe(
    true,
  );
  expect(geometry.sliceDepths, `${tier.tier} edge slice depths`).toHaveLength(
    7,
  );
  geometry.sliceDepths.forEach((depth, index) => {
    expect(
      Math.abs(depth - EXPECTED_SLICE_DEPTHS[index]),
      `${tier.tier} edge slice ${index} depth ${depth}`,
    ).toBeLessThan(0.02);
    if (index > 0) {
      expect(
        depth,
        `${tier.tier} edge slice ${index} depth order`,
      ).toBeGreaterThan(geometry.sliceDepths[index - 1]);
    }
  });
  expect(
    Math.abs(
      geometry.sliceDepths[geometry.sliceDepths.length - 1] -
        geometry.sliceDepths[0] -
        6.8,
    ),
    `${tier.tier} rendered edge stack depth span`,
  ).toBeLessThan(0.02);
  expect(geometry.slicePointerEvents.every((value) => value === 'none')).toBe(
    true,
  );
  expect(geometry.backfaceHiddenCount).toBe(2);
  expect(geometry.backFace, `${tier.tier} back face`).not.toBeNull();
  expect(geometry.frontFace, `${tier.tier} front face`).not.toBeNull();
  const backFace = geometry.backFace!;
  const frontFace = geometry.frontFace!;
  expect(backFace.m43, `${tier.tier} back face at +4 px`).toBeCloseTo(4, 2);
  expect(frontFace.m43, `${tier.tier} front face at -4 px`).toBeCloseTo(-4, 2);
  expect(backFace.m11, `${tier.tier} back face orientation`).toBeCloseTo(1, 2);
  expect(frontFace.m11, `${tier.tier} front face orientation`).toBeCloseTo(
    -1,
    2,
  );
  expect(
    Math.abs(Math.abs(frontFace.m43 - backFace.m43) - 8),
    `${tier.tier} rendered face separation`,
  ).toBeLessThan(0.02);
  expect(geometry.overlays.map((overlay) => overlay.name)).toEqual([
    'back-plasma',
    'back-shade',
    'front-plasma',
    'front-molten',
    'front-shade',
  ]);
  const expectedGradient = `linear-gradient(${tier.plasmaAngle}deg, rgba(226, 249, 255, 0.9) 0%, rgba(78, 196, 255, 0.52) 14%, rgba(14, 165, 233, 0.18) 36%, rgba(14, 165, 233, 0) 60%)`;
  const cardCenterX = geometry.card.left + geometry.card.width / 2;
  for (const overlay of geometry.overlays) {
    expect(overlay.present, `${tier.tier} ${overlay.name} present`).toBe(true);
    expect(overlay.ariaHidden).toBe('true');
    expect(overlay.pointerEvents).toBe('none');
    expect(overlay.borderRadius).toBeGreaterThan(8);
    expect(overlay.borderRadius).toBeCloseTo(overlay.parentBorderRadius, 2);
    expect(overlay.mixBlendMode).toBe(
      overlay.name.endsWith('shade') ? 'normal' : 'screen',
    );
    expect(
      overlay.rect.width / geometry.card.width,
      `${tier.tier} ${overlay.name} width coverage`,
    ).toBeGreaterThan(0.9);
    expect(
      overlay.rect.height / geometry.card.height,
      `${tier.tier} ${overlay.name} height coverage`,
    ).toBeGreaterThan(0.9);
    expect(overlay.rect.left).toBeGreaterThanOrEqual(geometry.card.left - 6);
    expect(overlay.rect.right).toBeLessThanOrEqual(geometry.card.right + 6);
    expect(overlay.rect.top).toBeGreaterThanOrEqual(geometry.card.top - 6);
    expect(overlay.rect.bottom).toBeLessThanOrEqual(geometry.card.bottom + 6);
  }
  for (const face of ['back-plasma', 'front-plasma']) {
    const overlay = geometry.overlays.find((item) => item.name === face);
    expect(overlay?.backgroundImage, `${tier.tier} ${face} gradient`).toBe(
      expectedGradient,
    );
  }
  expect(geometry.shadow, `${tier.tier} contact shadow`).not.toBeNull();
  const shadow = geometry.shadow!;
  expect(shadow.width).toBeCloseTo(248, 0);
  // h-8 is rem-based, so its pixel height differs with the root font size.
  expect(shadow.height).toBeGreaterThan(24);
  expect(shadow.height).toBeLessThan(40);
  const shadowCenterX = shadow.left + shadow.width / 2;
  expect(Math.abs(shadowCenterX - cardCenterX)).toBeLessThanOrEqual(4);
  expect(shadow.top).toBeGreaterThan(
    geometry.card.top + geometry.card.height * 0.65,
  );
  expect(shadow.bottom).toBeGreaterThan(geometry.card.bottom - 16);
}

async function expectRevealedTierLighting(page: Page, tier: TierConfig) {
  const revealed = await page.evaluate(() => {
    const card = document.querySelector('.card-container');
    const reflection = document.querySelector('[data-card-reflection]');
    if (!card) throw new Error('card missing');
    const cardRect = card.getBoundingClientRect();
    const reflectionRect = reflection?.getBoundingClientRect();
    const names = [
      'back-plasma',
      'back-shade',
      'front-plasma',
      'front-molten',
      'front-shade',
    ];
    return {
      card: {
        left: cardRect.left,
        top: cardRect.top,
        right: cardRect.right,
        bottom: cardRect.bottom,
        width: cardRect.width,
        height: cardRect.height,
      },
      reflection:
        reflection && reflectionRect
          ? {
              tier: reflection.getAttribute('data-card-reflection'),
              opacity: Number.parseFloat(getComputedStyle(reflection).opacity),
              left: reflectionRect.left,
              top: reflectionRect.top,
              right: reflectionRect.right,
              bottom: reflectionRect.bottom,
              width: reflectionRect.width,
              height: reflectionRect.height,
            }
          : null,
      overlayOpacities: names.map((name) => {
        const element = document.querySelector(
          `[data-card-lighting="${name}"]`,
        );
        return {
          name,
          opacity: element
            ? Number.parseFloat(getComputedStyle(element).opacity) || 0
            : 0,
        };
      }),
    };
  });
  expect(revealed.reflection, `${tier.tier} reflection`).not.toBeNull();
  const reflection = revealed.reflection!;
  expect(reflection.tier).toBe(tier.tier);
  expect(reflection.width).toBeCloseTo(264, 0);
  // h-12 is rem-based, so its pixel height differs with the root font size.
  expect(reflection.height).toBeGreaterThan(40);
  expect(reflection.height).toBeLessThan(52);
  const cardCenterX = revealed.card.left + revealed.card.width / 2;
  const reflectionCenterX = reflection.left + reflection.width / 2;
  expect(Math.abs(reflectionCenterX - cardCenterX)).toBeLessThanOrEqual(4);
  expect(reflection.top).toBeGreaterThan(
    revealed.card.top + revealed.card.height * 0.6,
  );
  expect(reflection.bottom).toBeGreaterThan(revealed.card.bottom);
  for (const overlay of revealed.overlayOpacities) {
    expect(
      overlay.opacity,
      `${tier.tier} final ${overlay.name} opacity`,
    ).toBeLessThan(0.1);
  }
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
    await installKickSampler(page);

    await clickReveal(page, button, true);
    await expectTierLightingGeometry(page, tier);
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
    await expectFinalImpactKick(page, tier);
    await expectRevealedTierLighting(page, tier);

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
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.evaluate(() => {
    const state = {
      active: true,
      frame: 0,
      addedCanvases: 0,
      twoDContextRequests: 0,
      overlayCount: 0,
      maxOverlayOpacity: 0,
    };
    (
      window as unknown as { __revealReducedGuard?: typeof state }
    ).__revealReducedGuard = state;
    const originalGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function patchedGetContext(
      this: HTMLCanvasElement,
      contextId: string,
      ...args: unknown[]
    ) {
      if (contextId === '2d') state.twoDContextRequests += 1;
      return originalGetContext.apply(this, [contextId, ...args] as Parameters<
        typeof originalGetContext
      >);
    } as typeof HTMLCanvasElement.prototype.getContext;
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of Array.from(mutation.addedNodes)) {
          if (node instanceof HTMLCanvasElement) state.addedCanvases += 1;
          else if (node instanceof HTMLElement) {
            state.addedCanvases += node.querySelectorAll('canvas').length;
          }
        }
      }
    });
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
    });
    const tick = () => {
      if (!state.active) return;
      const overlays = Array.from(
        document.querySelectorAll('[data-card-lighting]'),
      );
      state.overlayCount = Math.max(state.overlayCount, overlays.length);
      for (const overlay of overlays) {
        const value = Number.parseFloat(getComputedStyle(overlay).opacity);
        if (Number.isFinite(value)) {
          state.maxOverlayOpacity = Math.max(state.maxOverlayOpacity, value);
        }
      }
      state.frame = requestAnimationFrame(tick);
    };
    state.frame = requestAnimationFrame(tick);
    window.__revealCleanups ??= [];
    window.__revealCleanups.push(() => {
      state.active = false;
      cancelAnimationFrame(state.frame);
      observer.disconnect();
      HTMLCanvasElement.prototype.getContext = originalGetContext;
    });
  });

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
  const reduced = await page.evaluate(() => {
    const guard = (
      window as unknown as {
        __revealReducedGuard?: {
          active: boolean;
          addedCanvases: number;
          twoDContextRequests: number;
          overlayCount: number;
          maxOverlayOpacity: number;
        };
      }
    ).__revealReducedGuard;
    const overlays = Array.from(
      document.querySelectorAll('[data-card-lighting]'),
    ).map((element) => ({
      name: element.getAttribute('data-card-lighting'),
      opacity: Number.parseFloat(getComputedStyle(element).opacity) || 0,
    }));
    const shadow = document.querySelector('[data-card-shadow="contact"]');
    const reflection = document.querySelector(
      '[data-card-reflection="standard"]',
    );
    return {
      guard: guard ? { ...guard } : null,
      overlays,
      shadow: shadow
        ? {
            opacity: Number.parseFloat(getComputedStyle(shadow).opacity) || 0,
            width: shadow.getBoundingClientRect().width,
          }
        : null,
      reflection: reflection
        ? {
            opacity:
              Number.parseFloat(getComputedStyle(reflection).opacity) || 0,
            width: reflection.getBoundingClientRect().width,
          }
        : null,
    };
  });
  expect(reduced.guard, 'reduced-motion guard state').not.toBeNull();
  // Reduced motion never mounts a canvas, requests a 2D context or starts a
  // draw loop.
  expect(reduced.guard!.addedCanvases, 'Canvas elements added').toBe(0);
  expect(
    reduced.guard!.twoDContextRequests,
    'Canvas 2D contexts requested',
  ).toBe(0);
  expect(reduced.guard!.overlayCount, 'lighting overlays sampled').toBe(5);
  expect(
    reduced.guard!.maxOverlayOpacity,
    'maximum reduced-motion overlay opacity',
  ).toBeLessThanOrEqual(0.01);
  expect(reduced.overlays.map((overlay) => overlay.name)).toEqual([
    'back-plasma',
    'back-shade',
    'front-plasma',
    'front-molten',
    'front-shade',
  ]);
  for (const overlay of reduced.overlays) {
    expect(
      overlay.opacity,
      `reduced-motion ${overlay.name} opacity`,
    ).toBeLessThanOrEqual(0.01);
  }
  expect(reduced.shadow, 'static contact shadow').not.toBeNull();
  expect(reduced.shadow!.opacity).toBeCloseTo(0.5, 2);
  expect(reduced.shadow!.width).toBeCloseTo(248, 0);
  expect(reduced.reflection, 'static tier reflection').not.toBeNull();
  expect(reduced.reflection!.opacity).toBeGreaterThan(0.9);
  expect(reduced.reflection!.width).toBeCloseTo(264, 0);
  const { writes, collectionEvents } = await readWrites(page);
  expect(writes.filter((write) => write.key === STORAGE_KEY)).toHaveLength(1);
  expect(writes.filter((write) => write.key === COLLECTION_KEY)).toHaveLength(
    1,
  );
  expect(collectionEvents).toBe(1);
  expect(pageErrors).toEqual([]);
});

test('a next-day second draw resets the previous reveal and completes a full new reveal', async ({
  page,
}) => {
  test.setTimeout(55_000);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  // The reveal has no in-place redraw before the stored daily record rolls
  // over: after a draw, the draw button unmounts. Exercise the supported
  // next-day flow by completing the first reveal, moving its stored date to
  // yesterday and reloading.
  let button = await openReveal(page);
  await installProbes(page);
  await stubRevealRandomness(page, TIERS[0].roll);
  await clickReveal(page, button, true);
  await expect(page.locator('[data-reveal-stage="standard"]')).toBeVisible({
    timeout: 18_000,
  });
  await expect(
    page.getByRole('heading', { name: TIERS[0].title }),
  ).toBeVisible();
  await expect(page.locator('[data-card-reflection="standard"]')).toBeVisible();
  await expect
    .poll(() => page.locator('canvas').count(), { timeout: 7_000 })
    .toBe(0);
  await expect(page.locator('[data-reveal-stage="standard"]')).toBeVisible();
  await expect(page.locator('[data-motion-phase="presented"]')).toHaveCount(1);
  await expectSingleRevealStorage(page, TIERS[0].cardId);

  const previousDay = await page.evaluate(() => {
    const key = 'lucky-pick-canada-todays-lucky-moment';
    const stored = JSON.parse(localStorage.getItem(key) ?? '{}') as {
      cardId?: string;
      revealDate?: string;
    };
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const revealDate = `${yesterday.getFullYear()}-${String(
      yesterday.getMonth() + 1,
    ).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
    localStorage.setItem(key, JSON.stringify({ ...stored, revealDate }));
    return { cardId: stored.cardId, revealDate };
  });
  expect(previousDay.cardId).toBe(TIERS[0].cardId);
  expect(previousDay.revealDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);

  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60_000 });
  const resetButton = page.getByRole('button', { name: "Reveal Today's Luck" });
  await expect(resetButton).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('[data-reveal-stage]')).toHaveCount(0);
  await expect(page.locator('[data-card-reflection]')).toHaveCount(0);
  await expect(page.locator('canvas')).toHaveCount(0);
  const baseline = await page.evaluate(() => {
    const readTransform = (element: Element | null) => {
      const transform = element ? getComputedStyle(element).transform : '';
      if (!transform || transform === 'none') {
        return { x: 0, y: 0, scale: 1, rotateY: 0 };
      }
      const matrix = new DOMMatrixReadOnly(transform);
      return {
        x: matrix.m41,
        y: matrix.m42,
        scale: Math.hypot(matrix.m11, matrix.m12, matrix.m13),
        rotateY: (Math.atan2(matrix.m31, matrix.m11) * 180) / Math.PI,
      };
    };
    const card = document.querySelector('.card-container');
    const stack = document.querySelector('[data-card-edge="stack"]');
    const flipElement = stack?.parentElement ?? null;
    return {
      card: readTransform(card),
      flip: readTransform(flipElement),
      overlays: Array.from(
        document.querySelectorAll('[data-card-lighting]'),
      ).map((element) => ({
        name: element.getAttribute('data-card-lighting'),
        opacity: Number.parseFloat(getComputedStyle(element).opacity) || 0,
      })),
      daily: JSON.parse(
        localStorage.getItem('lucky-pick-canada-todays-lucky-moment') ?? '{}',
      ) as { cardId?: string; revealDate?: string },
    };
  });
  expect(baseline.flip.rotateY).toBeCloseTo(0, 1);
  expect(Math.abs(baseline.card.x)).toBeLessThan(0.5);
  expect(Math.abs(baseline.card.y)).toBeLessThan(0.5);
  expect(baseline.card.scale).toBeCloseTo(1, 2);
  expect(baseline.overlays.map((overlay) => overlay.name)).toEqual([
    'back-plasma',
    'back-shade',
    'front-plasma',
    'front-molten',
    'front-shade',
  ]);
  for (const overlay of baseline.overlays) {
    expect(
      overlay.opacity,
      `reset baseline ${overlay.name} opacity`,
    ).toBeLessThanOrEqual(0.01);
  }
  expect(baseline.daily.cardId).toBe(TIERS[0].cardId);
  expect(baseline.daily.revealDate).toBe(previousDay.revealDate);

  await installProbes(page);
  await stubRevealRandomness(page, TIERS[1].roll);
  await installDepthSampler(page);
  await clickReveal(page, resetButton, true);
  await expect(page.locator('[data-motion-phase="charging"]')).toHaveCount(1, {
    timeout: 4_000,
  });
  await expect.poll(() => page.locator('canvas').count()).toBe(2);
  await expect(page.locator('[data-reveal-stage="premium"]')).toBeVisible({
    timeout: 18_000,
  });
  await expect(
    page.getByRole('heading', { name: TIERS[1].title }),
  ).toBeVisible();
  await expect(page.locator('[data-card-reflection="premium"]')).toBeVisible();
  await expect
    .poll(() => page.locator('canvas').count(), { timeout: 7_000 })
    .toBe(0);
  await expect(page.locator('[data-reveal-stage="premium"]')).toBeVisible();

  const replay = await page.evaluate(() => {
    const state = (window as unknown as { __revealDepth?: DepthSampleState })
      .__revealDepth;
    const readOpacity = (selector: string) => {
      const element = document.querySelector(selector);
      if (!element) return 0;
      return Number.parseFloat(getComputedStyle(element).opacity) || 0;
    };
    const stack = document.querySelector('[data-card-edge="stack"]');
    const flipElement = stack?.parentElement ?? null;
    let flipAngle = 0;
    if (flipElement) {
      const transform = getComputedStyle(flipElement).transform;
      if (transform && transform !== 'none') {
        const matrix = new DOMMatrixReadOnly(transform);
        flipAngle = (Math.atan2(matrix.m31, matrix.m11) * 180) / Math.PI;
      }
    }
    return {
      state: state ? { ...state } : null,
      flipAngle,
      reflection: Boolean(
        document.querySelector('[data-card-reflection="premium"]'),
      ),
      finalMolten: readOpacity('[data-card-lighting="front-molten"]'),
      finalPlasma: readOpacity('[data-card-lighting="front-plasma"]'),
      finalBackPlasma: readOpacity('[data-card-lighting="back-plasma"]'),
      finalFrontShade: readOpacity('[data-card-lighting="front-shade"]'),
      finalBackShade: readOpacity('[data-card-lighting="back-shade"]'),
    };
  });
  expect(replay.state, 'second reveal depth sampler').not.toBeNull();
  const depth = replay.state!;
  expect(depth.sampleCount).toBeGreaterThan(30);
  expect(depth.intermediateRotation, 'second reveal turns through 3D').toBe(
    true,
  );
  expect(depth.maxBackShade).toBeGreaterThan(0.4);
  expect(depth.maxFrontShade).toBeGreaterThan(0.4);
  expect(depth.maxBackPlasma).toBeGreaterThan(0.4);
  expect(depth.maxFrontPlasma).toBeGreaterThan(0.4);
  expect(depth.maxMoltenLight).toBeGreaterThan(0.5);
  expect(depth.minShadowOpacity).toBeLessThan(0.4);
  expect(depth.minShadowScaleX).toBeLessThan(0.8);
  expect(Math.abs(Math.abs(replay.flipAngle) - 180)).toBeLessThan(5);
  expect(replay.reflection).toBe(true);
  expect(replay.finalMolten).toBeLessThan(0.1);
  expect(replay.finalPlasma).toBeLessThan(0.1);
  expect(replay.finalBackPlasma).toBeLessThan(0.1);
  expect(replay.finalFrontShade).toBeLessThan(0.1);
  expect(replay.finalBackShade).toBeLessThan(0.1);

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
    revealDate: string;
  };
  expect(daily.cardId).toBe(TIERS[1].cardId);
  expect(daily.revealDate).not.toBe(previousDay.revealDate);
  const collection = JSON.parse(collectionWrite!.value) as string[];
  expect(collection).toEqual([TIERS[0].cardId, TIERS[1].cardId]);
  expect(collectionEvents).toBe(1);
  expect(pageErrors).toEqual([]);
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
    const flipElement = stack?.parentElement ?? null;
    const slices = Array.from(
      document.querySelectorAll('[data-card-edge-slice]'),
    );
    const readMatrix = (element: Element | null) => {
      const transform = element ? getComputedStyle(element).transform : '';
      if (!transform || transform === 'none') {
        return { m11: 1, m43: 0 };
      }
      const matrix = new DOMMatrixReadOnly(transform);
      return { m11: matrix.m11, m43: matrix.m43 };
    };
    const backfaceElements = Array.from(
      card?.querySelectorAll('div') ?? [],
    ).filter(
      (element) => getComputedStyle(element).backfaceVisibility === 'hidden',
    );
    const backfaceHidden = backfaceElements.map(
      (element) => getComputedStyle(element).transform,
    );
    const findFace = (marker: string) => {
      let element = document.querySelector(
        `[data-card-lighting="${marker}"]`,
      )?.parentElement;
      while (element && element !== card) {
        if (getComputedStyle(element).backfaceVisibility === 'hidden') {
          return element;
        }
        element = element.parentElement;
      }
      return null;
    };
    const backFace = findFace('back-plasma');
    const frontFace = findFace('front-plasma');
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
      sliceDepths: slices.map((el) => readMatrix(el).m43),
      slicePointerEvents: slices.map(
        (el) => getComputedStyle(el).pointerEvents,
      ),
      thickness: stack?.getAttribute('data-card-thickness'),
      stackTransformStyle: stack ? getComputedStyle(stack).transformStyle : '',
      flipTransformStyle: flipElement
        ? getComputedStyle(flipElement).transformStyle
        : '',
      flipPerspective: flipPerspectiveWrapper
        ? getComputedStyle(flipPerspectiveWrapper).perspective
        : '',
      backfaceHidden,
      backFaceMatrix: backFace ? readMatrix(backFace) : null,
      frontFaceMatrix: frontFace ? readMatrix(frontFace) : null,
      shadowPresent: Boolean(
        document.querySelector('[data-card-shadow="contact"]'),
      ),
      lightingMarkers,
    };
  });
  expect(body.slices).toBe(7);
  expect(body.thickness).toBe('8');
  expect(body.stackTransformStyle).toBe('preserve-3d');
  expect(body.flipTransformStyle).toBe('preserve-3d');
  expect(body.flipPerspective).toBe('1100px');
  expect(new Set(body.sliceTransforms).size).toBe(7);
  expect(body.sliceTransforms.every((transform) => transform !== 'none')).toBe(
    true,
  );
  expect(body.sliceDepths).toHaveLength(7);
  EXPECTED_SLICE_DEPTHS.forEach((expectedDepth, index) => {
    expect(
      Math.abs(body.sliceDepths[index] - expectedDepth),
      `Premium edge slice ${index} depth`,
    ).toBeLessThan(0.02);
  });
  expect(body.backFaceMatrix, 'Premium back face').not.toBeNull();
  expect(body.frontFaceMatrix, 'Premium front face').not.toBeNull();
  expect(body.backFaceMatrix!.m43, 'Premium back face at +4 px').toBeCloseTo(
    4,
    2,
  );
  expect(body.frontFaceMatrix!.m43, 'Premium front face at -4 px').toBeCloseTo(
    -4,
    2,
  );
  expect(body.backFaceMatrix!.m11, 'Premium back face orientation').toBeCloseTo(
    1,
    2,
  );
  expect(
    body.frontFaceMatrix!.m11,
    'Premium front face orientation',
  ).toBeCloseTo(-1, 2);
  expect(
    Math.abs(
      Math.abs(body.frontFaceMatrix!.m43 - body.backFaceMatrix!.m43) - 8,
    ),
    'Premium rendered face separation',
  ).toBeLessThan(0.02);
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
