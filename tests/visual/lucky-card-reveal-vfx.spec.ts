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

type CaptureSample = {
  t: number;
  flip: number;
  x: number;
  y: number;
  cy: number;
  ring: number;
  fgRing: number;
  inner: number;
  core: number;
  coreBright: number;
  fgCore: number;
  fgCoreBright: number;
  coreTotal: number;
  fgCoreTotal: number;
  projected: number;
  fgProjectedRing: number;
  stage: boolean;
};

type CaptureSampleState = {
  active: boolean;
  frame: number;
  startedAt: number;
  samples: CaptureSample[];
};

type AudioProbeEvent = { method: string; value: number; time: number };

type AudioProbeSource = {
  bufferDuration: number | null;
  when: number | null;
  callTime: number | null;
  offset: number;
  playDuration: number | null;
  gain: { events: AudioProbeEvent[] } | null;
};

type AudioProbeState = {
  sources: AudioProbeSource[];
  gains: Array<{ events: AudioProbeEvent[] }>;
};

declare global {
  interface Window {
    __revealStorageWrites?: RevealWrite[];
    __revealCollectionEvents?: number;
    __revealProbesCleanup?: () => void;
    __revealRandomnessCleanup?: () => void;
    __revealCleanups?: Array<() => void>;
    __revealTestSetVisibility?: (hidden: boolean, offsetMs?: number) => void;
    __revealCapture?: CaptureSampleState;
    __revealAudioProbe?: AudioProbeState;
    __revealAudioProbeCleanup?: () => void;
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
      cardOffsetX: (() => {
        const transform = card ? getComputedStyle(card).transform : '';
        return transform && transform !== 'none'
          ? new DOMMatrixReadOnly(transform).m41
          : 0;
      })(),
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
  expect(
    Math.abs(revealed.cardOffsetX),
    `${tier.tier} card returns to horizontal center after the throw`,
  ).toBeLessThan(0.05);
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
  // Wait for audio preparation to finish and the Motion sequence to start, so
  // its re-anchored deadlines use real elapsed time before the virtual jump.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const card = document.querySelector('.card-container');
        return card ? getComputedStyle(card).filter : 'none';
      }),
    )
    .not.toBe('none');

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
    const coreShadow = document.querySelector(
      '[data-card-shadow="contact-core"]',
    );
    const reflection = document.querySelector(
      '[data-card-reflection="standard"]',
    );
    const finishCounts = Object.fromEntries(
      [
        'gloss',
        'specular',
        'bevel',
        'brushed',
        'engrave',
        'rim-light',
        'metal-sweep',
        'metal-rim',
      ].map((layer) => [
        layer,
        document.querySelectorAll(`[data-card-finish-layer="${layer}"]`).length,
      ]),
    );
    const metalMotionOpacities = Array.from(
      document.querySelectorAll(
        '[data-card-finish-layer="metal-sweep"], [data-card-finish-layer="metal-rim"]',
      ),
    ).map(
      (element) => Number.parseFloat(getComputedStyle(element).opacity) || 0,
    );
    return {
      guard: guard ? { ...guard } : null,
      overlays,
      finishCounts,
      metalMotionOpacities,
      coreShadow: coreShadow
        ? {
            opacity:
              Number.parseFloat(getComputedStyle(coreShadow).opacity) || 0,
            width: coreShadow.getBoundingClientRect().width,
          }
        : null,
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
  expect(reduced.coreShadow, 'static core contact shadow').not.toBeNull();
  expect(reduced.coreShadow!.opacity).toBeCloseTo(0.55, 2);
  expect(reduced.coreShadow!.width).toBeCloseTo(180, 0);
  // Both faces keep the shared metal finish, while every one-shot metal
  // sweep/rim layer stays clear under reduced motion.
  expect(reduced.finishCounts).toEqual({
    gloss: 2,
    specular: 2,
    bevel: 2,
    brushed: 2,
    engrave: 2,
    'rim-light': 2,
    'metal-sweep': 2,
    'metal-rim': 2,
  });
  expect(reduced.metalMotionOpacities).toHaveLength(4);
  for (const opacity of reduced.metalMotionOpacities) {
    expect(opacity).toBeLessThanOrEqual(0.01);
  }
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
  maxBackMetalSweep: number;
  maxFrontMetalSweep: number;
  maxBackMetalRim: number;
  maxFrontMetalRim: number;
  minShadowOpacity: number;
  minShadowScaleX: number;
  minCoreShadowOpacity: number;
  minCoreShadowScaleX: number;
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
      maxBackMetalSweep: 0,
      maxFrontMetalSweep: 0,
      maxBackMetalRim: 0,
      maxFrontMetalRim: 0,
      minShadowOpacity: 1,
      minShadowScaleX: 1,
      minCoreShadowOpacity: 1,
      minCoreShadowScaleX: 1,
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
      state.maxBackMetalSweep = Math.max(
        state.maxBackMetalSweep,
        readOpacity(
          '[data-card-finish-layer="metal-sweep"][data-card-metal-face="back"]',
        ),
      );
      state.maxFrontMetalSweep = Math.max(
        state.maxFrontMetalSweep,
        readOpacity(
          '[data-card-finish-layer="metal-sweep"][data-card-metal-face="front"]',
        ),
      );
      state.maxBackMetalRim = Math.max(
        state.maxBackMetalRim,
        readOpacity(
          '[data-card-finish-layer="metal-rim"][data-card-metal-face="back"]',
        ),
      );
      state.maxFrontMetalRim = Math.max(
        state.maxFrontMetalRim,
        readOpacity(
          '[data-card-finish-layer="metal-rim"][data-card-metal-face="front"]',
        ),
      );
      const coreShadow = document.querySelector(
        '[data-card-shadow="contact-core"]',
      );
      if (coreShadow) {
        const style = getComputedStyle(coreShadow);
        const opacity = Number.parseFloat(style.opacity);
        if (Number.isFinite(opacity)) {
          state.minCoreShadowOpacity = Math.min(
            state.minCoreShadowOpacity,
            opacity,
          );
        }
        const matrix = style.transform.match(/matrix\(([^)]+)\)/);
        if (matrix) {
          const scaleX = Number.parseFloat(matrix[1].split(',')[0]);
          if (Number.isFinite(scaleX) && scaleX > 0.1) {
            state.minCoreShadowScaleX = Math.min(
              state.minCoreShadowScaleX,
              scaleX,
            );
          }
        }
      }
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
  expect(depth.minCoreShadowOpacity, 'core shadow lifts').toBeLessThan(0.3);
  expect(depth.minCoreShadowScaleX, 'core shadow shrinks').toBeLessThan(0.72);
  expect(depth.maxBackMetalSweep, 'back metal sheen travels').toBeGreaterThan(
    0.25,
  );
  expect(depth.maxFrontMetalSweep, 'front metal sheen travels').toBeGreaterThan(
    0.3,
  );
  expect(depth.maxBackMetalRim, 'back rim catches light').toBeGreaterThan(0.3);
  expect(depth.maxFrontMetalRim, 'front rim catches light').toBeGreaterThan(
    0.35,
  );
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

type FrontCardFixture = {
  id: string;
  title: string;
  tier: 'standard' | 'premium' | 'flagship';
  image: string;
};

const ALL_FRONT_CARD_ASSETS: FrontCardFixture[] = [
  {
    id: 'number-seeker',
    title: 'The Number Seeker',
    tier: 'standard',
    image: '/standard-card-number-seeker.avif',
  },
  {
    id: 'iron-horseshoe',
    title: 'The Iron Horseshoe',
    tier: 'standard',
    image: '/standard-card-iron-horseshoe.avif',
  },
  {
    id: 'emerald-clover',
    title: 'The Emerald Four-Leaf',
    tier: 'standard',
    image: '/standard-card-emerald-four-leaf.avif',
  },
  {
    id: 'guiding-star',
    title: 'The Guiding Star',
    tier: 'standard',
    image: '/standard-card-guiding-star.avif',
  },
  {
    id: 'optimists-path',
    title: "The Optimist's Path",
    tier: 'standard',
    image: '/standard-card-optimists-path.avif',
  },
  {
    id: 'cosmic-flow',
    title: 'Cosmic Flow',
    tier: 'standard',
    image: '/standard-card-cosmic-flow.avif',
  },
  {
    id: 'northern-lights',
    title: 'The Northern Lights',
    tier: 'premium',
    image: '/premium-card-northern-lights.avif',
  },
  {
    id: 'coast-to-coast-tale',
    title: 'Coast-to-Coast Tale',
    tier: 'premium',
    image: '/premium-card-coast-to-coast-tale.avif',
  },
  {
    id: 'lucky-canadian-moose',
    title: 'Lucky Canadian Moose',
    tier: 'premium',
    image: '/a_polished_high_detail_card_illustration_poster_i.avif',
  },
  {
    id: 'flagship-card',
    title: 'The Flagship Card',
    tier: 'flagship',
    image: '/flagship-card-golden-maple-clover.avif',
  },
  {
    id: 'lucky-golden-pick',
    title: 'Lucky Golden Pick',
    tier: 'flagship',
    image: '/flagship-card-lucky-golden-pick.avif',
  },
];

async function currentLocalDateKey(page: Page) {
  return page.evaluate(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0',
    )}-${String(now.getDate()).padStart(2, '0')}`;
  });
}

async function seedStoredReveal(
  page: Page,
  card: FrontCardFixture,
  quote = 'Stored metal collectible reveal check.',
) {
  if (!page.url().startsWith('http')) {
    await page.goto('/reveal', {
      waitUntil: 'domcontentloaded',
      timeout: 60_000,
    });
  }
  const dateKey = await currentLocalDateKey(page);
  await page.evaluate(
    ({ selected, revealDate, storedQuote }) => {
      localStorage.setItem(
        'lucky-pick-canada-todays-lucky-moment',
        JSON.stringify({
          cardId: selected.id,
          quote: storedQuote,
          revealDate,
        }),
      );
      localStorage.setItem('unlockedCards', JSON.stringify([selected.id]));
    },
    { selected: card, revealDate: dateKey, storedQuote: quote },
  );
  await page.goto('/reveal', {
    waitUntil: 'domcontentloaded',
    timeout: 60_000,
  });
  await expect(page.locator(`[data-reveal-stage="${card.tier}"]`)).toBeVisible({
    timeout: 30_000,
  });
  await expect(
    page.getByRole('heading', { name: card.title, exact: true }),
  ).toBeVisible();
  const frontImage = page.locator(`[data-card-front-image="${card.id}"]`);
  await expect(frontImage).toBeVisible({ timeout: 15_000 });
  await expect
    .poll(
      () =>
        page.evaluate((id) => {
          const image = document.querySelector(
            `[data-card-front-image="${id}"]`,
          ) as HTMLImageElement | null;
          return image ? image.complete && image.naturalWidth > 0 : false;
        }, card.id),
      { timeout: 15_000 },
    )
    .toBe(true);
}

test('all 11 front-card assets render with unified metal construction and tier materials', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto('/reveal', {
    waitUntil: 'domcontentloaded',
    timeout: 60_000,
  });

  for (const card of ALL_FRONT_CARD_ASSETS) {
    await seedStoredReveal(page, card);
    const inspection = await page.evaluate((selected) => {
      const container = document.querySelector(
        '.card-container',
      ) as HTMLElement | null;
      if (!container) throw new Error('card-container missing');
      const stack = document.querySelector(
        '[data-card-edge="stack"]',
      ) as HTMLElement | null;
      const flip = stack?.parentElement as HTMLElement | null;
      const frontFrame = container.querySelector(
        '[data-card-frame="polish"]',
      ) as HTMLElement | null;
      const frontFace = frontFrame?.parentElement as HTMLElement | null;
      const frontImage = container.querySelector(
        `[data-card-front-image="${selected.id}"]`,
      ) as HTMLImageElement | null;
      const backArt = container.querySelector(
        '[data-card-back-art="fitted"]',
      ) as HTMLElement | null;
      const backImage = backArt?.querySelector(
        'img',
      ) as HTMLImageElement | null;
      const containerRect = container.getBoundingClientRect();
      const frontFrameRect = frontFrame?.getBoundingClientRect();
      const frontImageRect = frontImage?.getBoundingClientRect();
      const backRect = backImage?.getBoundingClientRect();
      const backArtRect = backArt?.getBoundingClientRect();
      const flipTransform = flip ? getComputedStyle(flip).transform : 'none';
      const flipMatrix =
        flipTransform && flipTransform !== 'none'
          ? new DOMMatrixReadOnly(flipTransform)
          : null;
      const finishLayers = Object.fromEntries(
        [
          'gloss',
          'specular',
          'bevel',
          'brushed',
          'engrave',
          'rim-light',
          'metal-sweep',
          'metal-rim',
        ].map((layer) => [
          layer,
          frontFrame?.querySelectorAll(`[data-card-finish-layer="${layer}"]`)
            .length ?? 0,
        ]),
      );
      const slices = Array.from(
        container.querySelectorAll('[data-card-edge-slice]'),
      ).map((element) => {
        const style = getComputedStyle(element);
        const backgroundImage = style.backgroundImage;
        const match = backgroundImage.match(/rgb\((\d+), (\d+), (\d+)\)/);
        const repeatingIndex = backgroundImage.indexOf(
          'repeating-linear-gradient(',
        );
        const baseMatch = /(?:^|,\s*)linear-gradient\(/.exec(backgroundImage);
        return {
          index: Number(element.getAttribute('data-card-edge-slice')),
          transform: style.transform,
          backgroundImage,
          grainFirst:
            repeatingIndex >= 0 &&
            (!baseMatch || repeatingIndex < baseMatch.index),
          firstRgb: match
            ? [Number(match[1]), Number(match[2]), Number(match[3])]
            : null,
        };
      });
      let assetSample: {
        corners: number[];
        edgeMids: number[];
        centerAlpha: number;
        bezelAverage: { r: number; g: number; b: number; count: number };
      } | null = null;
      if (frontImage && frontImage.complete && frontImage.naturalWidth > 0) {
        const canvas = document.createElement('canvas');
        canvas.width = 560;
        canvas.height = 810;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('2d context unavailable');
        context.drawImage(frontImage, 0, 0, 560, 810);
        const { data } = context.getImageData(0, 0, 560, 810);
        const alphaAt = (x: number, y: number) => data[(y * 560 + x) * 4 + 3];
        let red = 0;
        let green = 0;
        let blue = 0;
        let count = 0;
        for (let y = 0; y < 810; y += 2) {
          for (let x = 0; x < 560; x += 2) {
            if (x >= 18 && x < 542 && y >= 26 && y < 772) continue;
            const index = (y * 560 + x) * 4;
            if (data[index + 3] < 250) continue;
            red += data[index];
            green += data[index + 1];
            blue += data[index + 2];
            count += 1;
          }
        }
        assetSample = {
          corners: [
            alphaAt(0, 0),
            alphaAt(559, 0),
            alphaAt(0, 809),
            alphaAt(559, 809),
          ],
          edgeMids: [
            alphaAt(0, 405),
            alphaAt(559, 405),
            alphaAt(280, 0),
            alphaAt(280, 809),
          ],
          centerAlpha: alphaAt(280, 405),
          bezelAverage: {
            r: red / count,
            g: green / count,
            b: blue / count,
            count,
          },
        };
      }
      const daily = JSON.parse(
        localStorage.getItem('lucky-pick-canada-todays-lucky-moment') ?? '{}',
      ) as { cardId?: string; revealDate?: string };
      return {
        container: {
          width: containerRect.width,
          height: containerRect.height,
          left: containerRect.left,
          right: containerRect.right,
        },
        frontFrame: frontFrame
          ? {
              width: frontFrameRect?.width ?? 0,
              height: frontFrameRect?.height ?? 0,
              backgroundImage: getComputedStyle(frontFrame).backgroundImage,
              backgroundColor: getComputedStyle(frontFrame).backgroundColor,
              frame: frontFrame.getAttribute('data-card-frame'),
              surface: frontFrame.getAttribute('data-card-surface'),
              tierRingCount: frontFrame.querySelectorAll('[data-tier]').length,
            }
          : null,
        frontFace: frontFace
          ? {
              backfaceVisibility:
                getComputedStyle(frontFace).backfaceVisibility,
            }
          : null,
        flipM11: flipMatrix?.m11 ?? null,
        frontImage: frontImage
          ? {
              alt: frontImage.alt,
              src: frontImage.currentSrc,
              complete: frontImage.complete,
              naturalWidth: frontImage.naturalWidth,
              naturalHeight: frontImage.naturalHeight,
              objectFit: getComputedStyle(frontImage).objectFit,
              visible: frontImage.getClientRects().length > 0,
              rect: frontImageRect
                ? {
                    left: frontImageRect.left,
                    top: frontImageRect.top,
                    width: frontImageRect.width,
                    height: frontImageRect.height,
                  }
                : null,
            }
          : null,
        assetSample,
        edgeMaterial: stack?.getAttribute('data-card-edge-material'),
        bodyTier: container.getAttribute('data-card-body'),
        silhouette: container.getAttribute('data-card-silhouette'),
        finishLayers,
        slices,
        backArt: backArt
          ? {
              fitted: backArt.getAttribute('data-card-back-art'),
              imgSrc: backImage?.currentSrc ?? '',
              naturalWidth: backImage?.naturalWidth ?? 0,
              naturalHeight: backImage?.naturalHeight ?? 0,
              inlineWidth: backImage?.style.width ?? '',
              inlineLeft: backImage?.style.left ?? '',
              inlineTop: backImage?.style.top ?? '',
              rect: backRect
                ? {
                    left: backRect.left - containerRect.left,
                    top: backRect.top - containerRect.top,
                    width: backRect.width,
                    height: backRect.height,
                  }
                : null,
              artRect: backArtRect
                ? {
                    left: backArtRect.left - containerRect.left,
                    top: backArtRect.top - containerRect.top,
                    width: backArtRect.width,
                    height: backArtRect.height,
                  }
                : null,
            }
          : null,
        dailyCardId: daily.cardId,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    }, card);

    expect(inspection.container.width, `${card.id} width`).toBeCloseTo(280, 0);
    expect(inspection.container.height, `${card.id} height`).toBeCloseTo(
      405,
      0,
    );
    expect(
      inspection.flipM11,
      `${card.id} stored front orientation`,
    ).toBeCloseTo(-1, 2);
    expect(inspection.frontFace?.backfaceVisibility).toBe('hidden');
    expect(inspection.frontFrame, `${card.id} shared frame`).not.toBeNull();
    expect(inspection.frontFrame!.frame).toBe('polish');
    expect(inspection.frontFrame!.surface).toBe(card.tier);
    // The front face sits 4 px in front of the card's mid-plane inside the
    // 1100 px perspective, so its projected size differs by under 0.4%.
    expect(
      Math.abs(inspection.frontFrame!.width - inspection.container.width) /
        inspection.container.width,
      `${card.id} frame width fit`,
    ).toBeLessThan(0.01);
    expect(
      Math.abs(inspection.frontFrame!.height - inspection.container.height) /
        inspection.container.height,
      `${card.id} frame height fit`,
    ).toBeLessThan(0.01);
    expect(inspection.frontFrame!.backgroundImage).toContain('linear-gradient');
    expect(inspection.frontFrame!.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    expect(inspection.frontFrame!.tierRingCount).toBe(1);
    expect(inspection.bodyTier).toBe(card.tier);
    expect(inspection.edgeMaterial).toBe(card.tier);
    expect(inspection.silhouette).toBe('machined-metal');

    expect(inspection.frontImage, `${card.id} front image`).not.toBeNull();
    const front = inspection.frontImage!;
    expect(front.alt).toBe(card.title);
    expect(front.src).toMatch(new RegExp(`${card.image.replace('.', '\\.')}$`));
    expect(front.complete).toBe(true);
    expect(front.naturalWidth).toBe(560);
    expect(front.naturalHeight).toBe(810);
    expect(front.objectFit).toBe('cover');
    expect(front.visible).toBe(true);
    expect(Math.abs(front.rect!.width - 280) / 280).toBeLessThan(0.01);
    expect(Math.abs(front.rect!.height - 405) / 405).toBeLessThan(0.01);

    // The actual loaded artwork covers the full canvas with transparent corners
    // and opaque metal perimeter, so no transparent margin exposes a backing.
    expect(inspection.assetSample, `${card.id} asset pixels`).not.toBeNull();
    const sample = inspection.assetSample!;
    for (const corner of sample.corners) {
      expect(corner, `${card.id} transparent corner`).toBeLessThanOrEqual(6);
    }
    for (const edge of sample.edgeMids) {
      expect(edge, `${card.id} opaque perimeter`).toBeGreaterThanOrEqual(240);
    }
    expect(sample.centerAlpha).toBeGreaterThanOrEqual(250);
    expect(sample.bezelAverage.count).toBeGreaterThan(1000);
    const { r, g, b } = sample.bezelAverage;
    if (card.tier === 'standard') {
      expect(r, `${card.id} bronze warmth`).toBeGreaterThan(g);
      expect(g).toBeGreaterThan(b);
      expect(r - b).toBeGreaterThanOrEqual(18);
      expect(r - b).toBeLessThan(42);
      expect(g / r).toBeLessThan(0.81);
    } else if (card.tier === 'premium') {
      expect(b, `${card.id} cool pewter`).toBeGreaterThan(r);
      expect(b - r).toBeLessThanOrEqual(28);
      expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThanOrEqual(28);
    } else {
      expect(r, `${card.id} rich gold`).toBeGreaterThan(g);
      expect(g).toBeGreaterThan(b);
      expect(r - b).toBeGreaterThanOrEqual(38);
      expect(g / r).toBeGreaterThanOrEqual(0.77);
    }

    expect(inspection.finishLayers).toEqual({
      gloss: 1,
      specular: 1,
      bevel: 1,
      brushed: 1,
      engrave: 1,
      'rim-light': 1,
      'metal-sweep': 1,
      'metal-rim': 1,
    });
    expect(inspection.slices, `${card.id} edge stack`).toHaveLength(7);
    expect(
      new Set(inspection.slices.map((slice) => slice.transform)).size,
    ).toBe(7);
    for (const slice of inspection.slices.filter(
      (item) => item.index > 0 && item.index < 6,
    )) {
      expect(slice.firstRgb, `${card.id} dark metal slice`).not.toBeNull();
      const maxChannel = Math.max(...slice.firstRgb!);
      expect(
        maxChannel,
        `${card.id} slice ${slice.index} not cream`,
      ).toBeLessThan(190);
      expect(slice.backgroundImage).toContain('repeating-linear-gradient');
      expect(
        slice.grainFirst,
        `${card.id} slice ${slice.index} brushed grain paints above metal`,
      ).toBe(true);
    }

    expect(inspection.backArt, `${card.id} fitted back art`).not.toBeNull();
    const back = inspection.backArt!;
    expect(back.fitted).toBe('fitted');
    expect(back.naturalWidth).toBe(512);
    expect(back.naturalHeight).toBe(512);
    expect(back.imgSrc).toContain('IMG_20260728_220305_112042');
    expect(back.rect).not.toBeNull();
    expect(back.artRect).not.toBeNull();
    // The fitted 512/309 image width is relative to the rendered face, which
    // is perspective-projected inside the 1100 px flip scene.
    expect(
      back.rect!.width / back.artRect!.width,
      `${card.id} fitted back scale`,
    ).toBeCloseTo(512 / 309, 2);
    expect(Math.abs(back.rect!.width - back.rect!.height)).toBeLessThan(1);
    // Map the measured visible back-card bounds ([101,44]-[410,466] of the
    // 512x512 file) onto the rendered face: full width, no crop, centred.
    const visibleLeft =
      back.rect!.left + (101 / 512) * back.rect!.width - back.artRect!.left;
    const visibleRight =
      back.rect!.left + (410 / 512) * back.rect!.width - back.artRect!.left;
    const visibleTop =
      back.rect!.top + (44 / 512) * back.rect!.height - back.artRect!.top;
    const visibleBottom =
      back.rect!.top + (466 / 512) * back.rect!.height - back.artRect!.top;
    expect(Math.abs(visibleLeft), `${card.id} back left fit`).toBeLessThan(1);
    expect(
      Math.abs(visibleRight - back.artRect!.width),
      `${card.id} back right fit`,
    ).toBeLessThan(1);
    expect(visibleTop, `${card.id} back top rail`).toBeGreaterThan(8);
    expect(visibleTop, `${card.id} back top rail`).toBeLessThan(15);
    expect(
      back.artRect!.height - visibleBottom,
      `${card.id} back bottom rail`,
    ).toBeGreaterThan(8);
    expect(
      back.artRect!.height - visibleBottom,
      `${card.id} back bottom rail`,
    ).toBeLessThan(15);

    expect(inspection.dailyCardId).toBe(card.id);
    expect(
      inspection.overflow,
      `${card.id} horizontal overflow`,
    ).toBeLessThanOrEqual(1);
  }

  expect(pageErrors).toEqual([]);
});

test('back presentation fits the untouched artwork and stored reveals show the front', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto('/reveal', {
    waitUntil: 'domcontentloaded',
    timeout: 60_000,
  });
  await expect(
    page.getByRole('button', { name: "Reveal Today's Luck" }),
  ).toBeVisible({ timeout: 30_000 });
  const initial = await page.evaluate(() => {
    const container = document.querySelector('.card-container') as HTMLElement;
    const stack = document.querySelector(
      '[data-card-edge="stack"]',
    ) as HTMLElement;
    const flip = stack.parentElement as HTMLElement;
    const transform = getComputedStyle(flip).transform;
    const matrix =
      transform && transform !== 'none'
        ? new DOMMatrixReadOnly(transform)
        : null;
    const back = document.querySelector(
      '[data-card-back-art="fitted"] img',
    ) as HTMLImageElement;
    const backRect = back.getBoundingClientRect();
    const cardRect = container.getBoundingClientRect();
    return {
      flipM11: matrix?.m11 ?? 1,
      backLoaded: back.complete && back.naturalWidth === 512,
      backAlt: back.alt,
      fitsWidth: backRect.left + (101 / 512) * backRect.width - cardRect.left,
      fitsRight:
        cardRect.right - (backRect.left + (410 / 512) * backRect.width),
      topRail: backRect.top + (44 / 512) * backRect.height - cardRect.top,
      bottomRail:
        cardRect.bottom - (backRect.top + (466 / 512) * backRect.height),
    };
  });
  expect(initial.flipM11).toBeCloseTo(1, 2);
  expect(initial.backLoaded).toBe(true);
  expect(initial.backAlt).toBe('Card Back Face');
  expect(Math.abs(initial.fitsWidth)).toBeLessThan(1.2);
  expect(Math.abs(initial.fitsRight)).toBeLessThan(1.2);
  expect(initial.topRail).toBeGreaterThan(8);
  expect(initial.topRail).toBeLessThan(15);
  expect(initial.bottomRail).toBeGreaterThan(8);
  expect(initial.bottomRail).toBeLessThan(15);

  const goldenPick = ALL_FRONT_CARD_ASSETS.find(
    (card) => card.id === 'flagship-card',
  )!;
  await seedStoredReveal(page, goldenPick);
  const stored = await page.evaluate(() => {
    const stack = document.querySelector(
      '[data-card-edge="stack"]',
    ) as HTMLElement;
    const flip = stack.parentElement as HTMLElement;
    const transform = getComputedStyle(flip).transform;
    const matrix =
      transform && transform !== 'none'
        ? new DOMMatrixReadOnly(transform)
        : null;
    const front = document.querySelector(
      '[data-card-front-image="flagship-card"]',
    ) as HTMLImageElement | null;
    return {
      flipM11: matrix?.m11 ?? 0,
      frontSrc: front?.currentSrc ?? '',
      frontWidth: front?.naturalWidth ?? 0,
      frontAlt: front?.alt ?? '',
    };
  });
  expect(stored.flipM11).toBeCloseTo(-1, 2);
  expect(stored.frontSrc).toMatch(/flagship-card-golden-maple-clover\.avif$/);
  expect(stored.frontWidth).toBe(560);
  expect(stored.frontAlt).toBe('The Flagship Card');
  expect(pageErrors).toEqual([]);
});

test('failed front artwork keeps the shared metal body and never exposes a backing slab', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto('/reveal', {
    waitUntil: 'domcontentloaded',
    timeout: 60_000,
  });
  const goldenPick = ALL_FRONT_CARD_ASSETS.find(
    (card) => card.id === 'lucky-golden-pick',
  )!;
  const dateKey = await currentLocalDateKey(page);
  await page.evaluate(
    ({ selected, revealDate }) => {
      localStorage.setItem(
        'lucky-pick-canada-todays-lucky-moment',
        JSON.stringify({
          cardId: selected.id,
          quote: 'Image failure fallback check.',
          revealDate,
        }),
      );
      localStorage.setItem('unlockedCards', JSON.stringify([selected.id]));
    },
    { selected: goldenPick, revealDate: dateKey },
  );
  await page.route('**/flagship-card-lucky-golden-pick.*', (route) =>
    route.abort(),
  );
  await page.goto('/reveal', {
    waitUntil: 'domcontentloaded',
    timeout: 60_000,
  });
  await expect(page.locator('[data-reveal-stage="flagship"]')).toBeVisible({
    timeout: 30_000,
  });
  await expect(
    page.getByRole('heading', { name: 'Lucky Golden Pick', exact: true }),
  ).toBeVisible();
  await expect(page.locator('[data-card-fallback="metal"]')).toBeVisible({
    timeout: 15_000,
  });
  const fallback = await page.evaluate(() => {
    const container = document.querySelector('.card-container') as HTMLElement;
    const frame = container.querySelector(
      '[data-card-frame="polish"]',
    ) as HTMLElement;
    const fallbackElement = container.querySelector(
      '[data-card-fallback="metal"]',
    ) as HTMLElement;
    const stack = container.querySelector(
      '[data-card-edge="stack"]',
    ) as HTMLElement;
    const flip = stack.parentElement as HTMLElement;
    const transform = getComputedStyle(flip).transform;
    const matrix =
      transform && transform !== 'none'
        ? new DOMMatrixReadOnly(transform)
        : null;
    const rect = container.getBoundingClientRect();
    const frameRect = frame.getBoundingClientRect();
    const layers = [
      'gloss',
      'specular',
      'bevel',
      'brushed',
      'engrave',
      'rim-light',
      'metal-sweep',
      'metal-rim',
    ];
    return {
      width: rect.width,
      height: rect.height,
      frameMatchesCard:
        Math.abs(frameRect.width - rect.width) < 2 &&
        Math.abs(frameRect.height - rect.height) < 2,
      frameBackground: getComputedStyle(frame).backgroundImage,
      frameColor: getComputedStyle(frame).backgroundColor,
      fallbackText: fallbackElement.textContent?.trim() ?? '',
      frontImageCount: container.querySelectorAll('[data-card-front-image]')
        .length,
      finishLayers: Object.fromEntries(
        layers.map((layer) => [
          layer,
          frame.querySelectorAll(`[data-card-finish-layer="${layer}"]`).length,
        ]),
      ),
      reflection: Boolean(
        container.parentElement?.querySelector(
          '[data-card-reflection="flagship"]',
        ),
      ),
      flipM11: matrix?.m11 ?? 0,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  expect(fallback.width).toBeCloseTo(280, 0);
  expect(fallback.height).toBeCloseTo(405, 0);
  expect(fallback.frameMatchesCard).toBe(true);
  expect(fallback.frameBackground).toContain('linear-gradient');
  expect(fallback.frameColor).not.toBe('rgba(0, 0, 0, 0)');
  expect(fallback.fallbackText).toContain('Lucky Pick');
  expect(fallback.frontImageCount).toBe(0);
  expect(fallback.finishLayers).toEqual({
    gloss: 1,
    specular: 1,
    bevel: 1,
    brushed: 1,
    engrave: 1,
    'rim-light': 1,
    'metal-sweep': 1,
    'metal-rim': 1,
  });
  expect(fallback.reflection).toBe(true);
  expect(fallback.flipM11).toBeCloseTo(-1, 2);
  expect(fallback.overflow).toBeLessThanOrEqual(1);
  expect(pageErrors).toEqual([]);
});

test('a 360 px phone viewport keeps the metal card fitted without horizontal overflow', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 360, height: 740 });
  const goldenPick = ALL_FRONT_CARD_ASSETS.find(
    (card) => card.id === 'lucky-golden-pick',
  )!;
  await seedStoredReveal(page, goldenPick);
  const layout = await page.evaluate(() => {
    const container = document.querySelector('.card-container') as HTMLElement;
    const image = container.querySelector(
      '[data-card-front-image="lucky-golden-pick"]',
    ) as HTMLImageElement;
    const rect = container.getBoundingClientRect();
    const imageRect = image.getBoundingClientRect();
    return {
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      card: {
        left: rect.left,
        right: rect.right,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      },
      image: {
        left: imageRect.left,
        right: imageRect.right,
        width: imageRect.width,
        height: imageRect.height,
        naturalWidth: image.naturalWidth,
        naturalHeight: image.naturalHeight,
      },
    };
  });
  expect(layout.innerWidth).toBe(360);
  expect(layout.scrollWidth).toBeLessThanOrEqual(361);
  expect(layout.bodyScrollWidth).toBeLessThanOrEqual(361);
  expect(layout.card.left).toBeGreaterThanOrEqual(-1);
  expect(layout.card.right).toBeLessThanOrEqual(361);
  expect(layout.card.width).toBeGreaterThanOrEqual(240);
  expect(layout.card.width).toBeLessThanOrEqual(300);
  expect(layout.card.height / layout.card.width).toBeCloseTo(405 / 280, 2);
  expect(layout.card.left + layout.card.width / 2).toBeCloseTo(180, 0);
  // Perspective projection changes the 4 px-offset face by under 0.4%; the
  // artwork still fills the visible metal silhouette with no layout overflow.
  expect(
    Math.abs(layout.image.width - layout.card.width) / layout.card.width,
  ).toBeLessThan(0.01);
  expect(
    Math.abs(layout.image.height - layout.card.height) / layout.card.height,
  ).toBeLessThan(0.01);
  expect(Math.abs(layout.image.left - layout.card.left)).toBeLessThan(1.5);
  expect(Math.abs(layout.image.right - layout.card.right)).toBeLessThan(1.5);
  expect(layout.image.width / layout.image.naturalWidth).toBeCloseTo(
    layout.card.height / layout.image.naturalHeight,
    2,
  );
});
async function installCaptureSampler(page: Page) {
  await page.evaluate(() => {
    const state: CaptureSampleState = {
      active: true,
      frame: 0,
      startedAt: 0,
      samples: [],
    };
    window.__revealCapture = state;
    const isElectric = (red: number, green: number, blue: number) =>
      (blue > 145 && blue > red + 45 && green > 66) ||
      (blue > 210 && green > 190 && red > 150 && blue - red > 18);
    let lastSample = 0;
    const tick = () => {
      if (!state.active) return;
      const canvases = Array.from(document.querySelectorAll('canvas'));
      const card = document.querySelector('.card-container');
      if (canvases.length === 2 && card) {
        const now = performance.now();
        if (!state.startedAt) state.startedAt = now;
        if (now - lastSample >= 60) {
          lastSample = now;
          const rect = card.getBoundingClientRect();
          const style = getComputedStyle(card);
          const matrix = new DOMMatrixReadOnly(
            style.transform === 'none' ? undefined : style.transform,
          );
          const stack = document.querySelector('[data-card-edge="stack"]');
          const flipElement = stack?.parentElement ?? null;
          let flip = 0;
          let projected = 1;
          if (flipElement) {
            const flipTransform = getComputedStyle(flipElement).transform;
            if (flipTransform && flipTransform !== 'none') {
              const flipMatrix = new DOMMatrixReadOnly(flipTransform);
              flip = Math.abs(
                (Math.atan2(flipMatrix.m31, flipMatrix.m11) * 180) / Math.PI,
              );
              projected = Math.min(1, Math.abs(flipMatrix.m11));
            }
          }
          const projectedWidth = Math.max(8, rect.width * projected);
          const projectedLeft = rect.left + (rect.width - projectedWidth) / 2;
          const projectedRight = projectedLeft + projectedWidth;
          let ring = 0;
          let fgRing = 0;
          let inner = 0;
          let core = 0;
          let coreBright = 0;
          let fgCore = 0;
          let fgCoreBright = 0;
          let coreTotal = 0;
          let fgCoreTotal = 0;
          let fgProjectedRing = 0;
          const pad = 46;
          for (const canvas of canvases) {
            const context = canvas.getContext('2d');
            if (!context || canvas.width === 0 || canvas.height === 0) continue;
            const scaleX = canvas.width / window.innerWidth;
            const scaleY = canvas.height / window.innerHeight;
            const x0 = Math.max(0, Math.floor((rect.left - pad) * scaleX));
            const y0 = Math.max(0, Math.floor((rect.top - pad) * scaleY));
            const x1 = Math.min(
              canvas.width,
              Math.ceil((rect.right + pad) * scaleX),
            );
            const y1 = Math.min(
              canvas.height,
              Math.ceil((rect.bottom + pad) * scaleY),
            );
            if (x1 <= x0 || y1 <= y0) continue;
            const { data, width, height } = context.getImageData(
              x0,
              y0,
              x1 - x0,
              y1 - y0,
            );
            const isForeground = getComputedStyle(canvas).zIndex === '30';
            for (let y = 0; y < height; y += 3) {
              for (let x = 0; x < width; x += 3) {
                const viewX = (x + x0) / scaleX;
                const viewY = (y + y0) / scaleY;
                const inCard =
                  viewX > rect.left + 8 &&
                  viewX < rect.right - 8 &&
                  viewY > rect.top + 8 &&
                  viewY < rect.bottom - 8;
                const inCore =
                  viewX > rect.left + rect.width * 0.25 &&
                  viewX < rect.right - rect.width * 0.25 &&
                  viewY > rect.top + rect.height * 0.22 &&
                  viewY < rect.bottom - rect.height * 0.22;
                if (inCore) {
                  coreTotal += 1;
                  if (isForeground) fgCoreTotal += 1;
                }
                const index = (y * width + x) * 4;
                const alpha = data[index + 3];
                const electric = isElectric(
                  data[index],
                  data[index + 1],
                  data[index + 2],
                );
                if (electric && alpha >= 24 && isForeground) {
                  const projectedEdgeBand =
                    viewX > projectedLeft - 30 &&
                    viewX < projectedRight + 30 &&
                    viewY > rect.top - 30 &&
                    viewY < rect.bottom + 30 &&
                    (viewX < projectedLeft ||
                      viewX > projectedRight ||
                      viewY < rect.top ||
                      viewY > rect.bottom);
                  if (projectedEdgeBand) fgProjectedRing += 1;
                }
                // Translucent foreground wash echoes count inside the face even
                // when they are below the stronger electric-layer threshold.
                if (electric && inCard && inCore && isForeground) {
                  if (alpha >= 12) {
                    fgCore += 1;
                    if (alpha >= 110) fgCoreBright += 1;
                  }
                  continue;
                }
                if (alpha < 24) continue;
                if (!electric) continue;
                if (inCard) {
                  inner += 1;
                  if (inCore) {
                    core += 1;
                    if (alpha >= 110) coreBright += 1;
                  }
                } else {
                  ring += 1;
                  if (isForeground) fgRing += 1;
                }
              }
            }
          }
          state.samples.push({
            t: Math.round(now - state.startedAt),
            flip: Math.round(flip * 10) / 10,
            x: Math.round(matrix.m41 * 10) / 10,
            y: Math.round(matrix.m42 * 10) / 10,
            cy: Math.round(rect.top + rect.height / 2),
            ring,
            fgRing,
            inner,
            core,
            coreBright,
            fgCore,
            fgCoreBright,
            coreTotal,
            fgCoreTotal,
            projected: Math.round(projected * 1000) / 1000,
            fgProjectedRing,
            stage: document.querySelectorAll('[data-reveal-stage]').length > 0,
          });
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

async function resetRevealPage(page: Page) {
  await page.goto('/reveal', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'domcontentloaded' });
  const button = page.getByRole('button', { name: "Reveal Today's Luck" });
  await expect(button).toBeVisible({ timeout: 30_000 });
  return button;
}

async function clearRevealProbes(page: Page) {
  await page.evaluate(() => {
    window.__revealCleanups?.forEach((cleanup) => cleanup());
    window.__revealCleanups = [];
  });
}

async function installWebAudioScheduleProbe(page: Page) {
  await page.evaluate(() => {
    window.__revealAudioProbeCleanup?.();
    const log: AudioProbeState = { sources: [], gains: [] };
    window.__revealAudioProbe = log;
    const gainRecords = new WeakMap<
      AudioParam,
      { events: AudioProbeEvent[] }
    >();
    const originalGain = AudioContext.prototype.createGain;
    AudioContext.prototype.createGain = function patchedCreateGain(
      this: AudioContext,
    ) {
      const node = originalGain.call(this);
      const record = { events: [] as AudioProbeEvent[] };
      log.gains.push(record);
      gainRecords.set(node.gain, record);
      return node;
    };
    const originalSource = AudioContext.prototype.createBufferSource;
    AudioContext.prototype.createBufferSource = function patchedCreateSource(
      this: AudioContext,
    ) {
      const node = originalSource.call(this);
      const record: AudioProbeSource = {
        bufferDuration: null,
        when: null,
        callTime: null,
        offset: 0,
        playDuration: null,
        gain: null,
      };
      log.sources.push(record);
      const originalConnect = node.connect.bind(node);
      node.connect = function patchedConnect(
        destination: AudioNode,
        ...rest: unknown[]
      ) {
        if (
          destination &&
          'gain' in destination &&
          gainRecords.has(destination.gain as AudioParam)
        ) {
          record.gain = gainRecords.get(destination.gain as AudioParam) ?? null;
        }
        return originalConnect.apply(node, [destination, ...rest] as Parameters<
          typeof originalConnect
        >);
      } as typeof node.connect;
      const originalStart = node.start.bind(node);
      node.start = function patchedStart(
        when = 0,
        offset = 0,
        duration?: number,
      ) {
        record.when = typeof when === 'number' ? when : 0;
        record.callTime = this.context.currentTime;
        record.offset = offset;
        record.playDuration = duration === undefined ? null : duration;
        record.bufferDuration = this.buffer ? this.buffer.duration : null;
        return originalStart(when, offset, duration);
      };
      return node;
    };
    const originalSet = AudioParam.prototype.setValueAtTime;
    AudioParam.prototype.setValueAtTime = function patchedSet(
      value: number,
      time: number,
    ) {
      const record = gainRecords.get(this);
      if (record) record.events.push({ method: 'set', value, time });
      return originalSet.call(this, value, time);
    };
    const originalRamp = AudioParam.prototype.linearRampToValueAtTime;
    AudioParam.prototype.linearRampToValueAtTime = function patchedRamp(
      value: number,
      time: number,
    ) {
      const record = gainRecords.get(this);
      if (record) record.events.push({ method: 'ramp', value, time });
      return originalRamp.call(this, value, time);
    };
    window.__revealAudioProbeCleanup = () => {
      AudioContext.prototype.createGain = originalGain;
      AudioContext.prototype.createBufferSource = originalSource;
      AudioParam.prototype.setValueAtTime = originalSet;
      AudioParam.prototype.linearRampToValueAtTime = originalRamp;
      window.__revealAudioProbeCleanup = undefined;
    };
    window.__revealCleanups ??= [];
    window.__revealCleanups.push(() => window.__revealAudioProbeCleanup?.());
  });
}

const CUE_DURATIONS: Record<string, number> = {
  cardShake: 0.9,
  finalBeam: 3.11,
  beamShot: 1.35,
  revealSnap: 1.45,
  electricalArc: 2.81,
  finalLock: 1.1,
  beamImpact: 6.04,
  finalDischarge: 6.83,
  plasmaCharge: 12.06,
};

function cueForDuration(duration: number | null) {
  if (duration === null) return null;
  let best: [string, number] | null = null;
  for (const [cue, expected] of Object.entries(CUE_DURATIONS)) {
    const delta = Math.abs(duration - expected);
    if (delta < 0.08 && (!best || delta < best[1])) best = [cue, delta];
  }
  return best ? best[0] : null;
}

test('plasma gathers, latches perimeter sites progressively and tracks the card through the final capture and flip', async ({
  page,
}) => {
  test.setTimeout(130_000);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  for (const tier of TIERS) {
    const button = await resetRevealPage(page);
    await installProbes(page);
    await stubRevealRandomness(page, tier.roll);
    await installCaptureSampler(page);
    await clickReveal(page, button, true);
    await expect(
      page.locator(`[data-reveal-stage="${tier.tier}"]`),
    ).toBeVisible({ timeout: 20_000 });
    await expect
      .poll(() => page.locator('canvas').count(), { timeout: 8_000 })
      .toBe(0);
    await expectSingleRevealStorage(page, tier.cardId);
    const samples = await page.evaluate(
      () => window.__revealCapture?.samples ?? [],
    );
    await clearRevealProbes(page);

    const totalHits = { standard: 3, premium: 4, flagship: 5 }[tier.tier];
    const win = (from: number, to: number) =>
      samples.filter((sample) => sample.t >= from && sample.t <= to);
    const maxOf = (items: CaptureSample[], key: keyof CaptureSample) =>
      items.reduce((max, sample) => Math.max(max, Number(sample[key])), 0);
    const avgOf = (items: CaptureSample[], key: keyof CaptureSample) =>
      items.length
        ? items.reduce((sum, sample) => sum + Number(sample[key]), 0) /
          items.length
        : 0;
    const maxAbs = (items: CaptureSample[], key: 'x' | 'y') =>
      items.reduce((max, sample) => Math.max(max, Math.abs(sample[key])), 0);

    expect(samples.length, `${tier.tier} capture samples`).toBeGreaterThan(40);
    const firstMove = samples.find(
      (sample) => Math.abs(sample.x) > 0.5 || Math.abs(sample.y) > 0.5,
    );
    expect(firstMove, `${tier.tier} first strike reaction`).toBeTruthy();
    const firstMoveT = firstMove!.t;

    // 1. The plasma is already gathering and painted outside the card before
    //    the first contact lands; the artwork face stays clear.
    const gatherSamples = samples.filter(
      (sample) => sample.t <= firstMoveT + 40 && sample.ring > 200,
    );
    expect(
      gatherSamples.length,
      `${tier.tier} gathering plasma before first contact`,
    ).toBeGreaterThan(0);
    expect(
      gatherSamples.some(
        (sample) =>
          sample.fgCoreTotal > 0 && sample.fgCore <= sample.fgCoreTotal * 0.12,
      ),
      `${tier.tier} pre-contact artwork face stays clear`,
    ).toBe(true);

    // 2. Every non-final strike connects on its contact milestone, paints wrap
    //    energy around the live card and moves it in the beam direction.
    let contactInnerPeak = 0;
    let contactCorePeak = 0;
    for (let i = 0; i < totalHits - 1; i += 1) {
      const contact = firstMoveT + i * 1600;
      // Keep the contact window wide enough for sparse software-rendered
      // mobile frames while staying clear of the neighbouring hit's contact.
      const strikeWindow = win(contact - 500, contact + 800);
      expect(
        strikeWindow.length,
        `${tier.tier} hit ${i} contact samples`,
      ).toBeGreaterThan(0);
      expect(
        maxOf(strikeWindow, 'ring'),
        `${tier.tier} hit ${i} live contact energy`,
      ).toBeGreaterThan(1500);
      expect(
        maxAbs(strikeWindow, 'x') + maxAbs(strikeWindow, 'y'),
        `${tier.tier} hit ${i} directional card reaction`,
      ).toBeGreaterThan(1);
      contactInnerPeak = Math.max(
        contactInnerPeak,
        maxOf(strikeWindow, 'inner'),
      );
      contactCorePeak = Math.max(
        contactCorePeak,
        maxOf(strikeWindow, 'fgCore'),
      );
    }
    expect(
      contactInnerPeak,
      `${tier.tier} contact energy at card edges`,
    ).toBeGreaterThan(800);
    expect(
      contactCorePeak,
      `${tier.tier} brief contact wash crosses card face`,
    ).toBeGreaterThan(300);

    // 3. Attachments persist after beams retract and accumulate across hits.
    const gap0 = win(firstMoveT + 1000, firstMoveT + 1350);
    const gap1 = win(firstMoveT + 1600 + 1000, firstMoveT + 1600 + 1350);
    expect(
      gap0.length,
      `${tier.tier} post-hit 0 persistence samples`,
    ).toBeGreaterThan(0);
    expect(
      gap1.length,
      `${tier.tier} post-hit 1 persistence samples`,
    ).toBeGreaterThan(0);
    const gap0Ring = avgOf(gap0, 'ring');
    const gap1Ring = avgOf(gap1, 'ring');
    expect(
      gap0Ring,
      `${tier.tier} persistent capture after hit 0`,
    ).toBeGreaterThan(800);
    expect(
      gap1Ring,
      `${tier.tier} persistent capture after hit 1`,
    ).toBeGreaterThan(800);
    expect(
      gap1Ring,
      `${tier.tier} capture grows with hits`,
    ).toBeGreaterThanOrEqual(gap0Ring * 0.85);
    expect(
      avgOf(gap0, 'fgCore'),
      `${tier.tier} post-hit wash clears from card face`,
    ).toBeLessThan(contactCorePeak * 0.5);
    // Review the capture itself (before the flip); the existing post-flip
    // molten/electrical aftermath keeps its own authored behaviour. Anchor to
    // the detected flip rotation, not a fixed offset from the first movement
    // sample, so sparse software-rendered frames cannot pull the flip or
    // aftermath into the pre-flip wash check.
    const flipStart = samples.find((sample) => sample.flip > 0.5);
    const preFlipSamples = samples.filter(
      (sample) => sample.flip < 0.5 && (!flipStart || sample.t <= flipStart.t),
    );
    const maxCoreRatio = Math.max(
      ...preFlipSamples.map((sample) =>
        sample.fgCoreTotal > 0 ? sample.fgCore / sample.fgCoreTotal : 0,
      ),
    );
    const maxCoreBrightRatio = Math.max(
      ...preFlipSamples.map((sample) =>
        sample.fgCoreTotal > 0 ? sample.fgCoreBright / sample.fgCoreTotal : 0,
      ),
    );
    // The brief wash is translucent: even at its peak most of the face is not
    // tinted, and no strong/opaque electric layer ever covers the artwork.
    expect(
      maxCoreRatio,
      `${tier.tier} translucent wash stays bounded`,
    ).toBeLessThan(0.9);
    expect(
      maxCoreBrightRatio,
      `${tier.tier} no strong overlay covers artwork`,
    ).toBeLessThan(0.2);

    // 4. The final latch tightens before the flip, then the capture tracks the
    //    real moving/projected card through the 3D turn and hands off.
    expect(flipStart, `${tier.tier} flip start`).toBeTruthy();
    const flipStartT = flipStart!.t;
    // The final latch is the fixed 200 ms between the final contact
    // (HIT_CONTACT_OFFSET) and the flip start (FINAL_FLIP_TIME). Because
    // `flipStartT` is the first sampled rotation past 0.5 degrees, any
    // zero-rotation sample within 200 ms before it is guaranteed to lie
    // between final contact and flip start instead of in the earlier beam
    // approach or gap, even on sparse software-rendered frames.
    const latchGrip = samples.filter(
      (sample) =>
        sample.flip === 0 &&
        sample.t >= flipStartT - 200 &&
        sample.t <= flipStartT,
    );
    expect(
      latchGrip.length,
      `${tier.tier} final latch samples before flip`,
    ).toBeGreaterThan(0);
    expect(
      maxOf(latchGrip, 'fgRing'),
      `${tier.tier} final grip foreground latch`,
    ).toBeGreaterThan(800);
    expect(
      maxOf(latchGrip, 'ring'),
      `${tier.tier} final grip energy`,
    ).toBeGreaterThan(gap0Ring * 0.75);
    const flipWindow = win(flipStartT + 120, flipStartT + 1150);
    const movedFlip = flipWindow.filter((sample) => Math.abs(sample.y) > 8);
    expect(
      movedFlip.length,
      `${tier.tier} mid-flip movement samples`,
    ).toBeGreaterThan(0);
    expect(
      maxOf(movedFlip, 'flip'),
      `${tier.tier} mid-flip rotation`,
    ).toBeGreaterThan(25);
    expect(
      maxOf(movedFlip, 'ring'),
      `${tier.tier} capture follows flipped card`,
    ).toBeGreaterThan(300);
    expect(
      maxOf(movedFlip, 'fgRing'),
      `${tier.tier} foreground capture follows flipped card`,
    ).toBeGreaterThan(80);
    // Projected-edge tracking on the same substantially rotated frame: at
    // projected width <= 0.7 the static full-width edges sit >30 px outside
    // this sampling band, so only capture that follows the narrowed projected
    // card edges can supply the foreground energy on that frame.
    const projectedFrames = movedFlip.filter(
      (sample) => sample.flip >= 25 && sample.projected <= 0.7,
    );
    expect(
      projectedFrames.length,
      `${tier.tier} projected-width flip samples`,
    ).toBeGreaterThan(0);
    const projectedEdgeFrame = projectedFrames.reduce((best, sample) =>
      sample.fgProjectedRing > best.fgProjectedRing ? sample : best,
    );
    expect(
      projectedEdgeFrame.fgProjectedRing,
      `${tier.tier} same-frame capture follows projected card edges`,
    ).toBeGreaterThan(200);
    const stage = samples.find((sample) => sample.stage);
    expect(stage, `${tier.tier} reveal stage sample`).toBeTruthy();
    expect(
      stage!.t - flipStartT,
      `${tier.tier} stage appears at flip end`,
    ).toBeGreaterThan(800);
    expect(
      stage!.t - flipStartT,
      `${tier.tier} stage appears at flip end`,
    ).toBeLessThan(1900);
    // The reveal stage mounts at flip end, when the short release handoff
    // starts; anchor the release window to that sample.
    const release = win(stage!.t, stage!.t + 650);
    expect(
      release.length,
      `${tier.tier} post-flip release samples`,
    ).toBeGreaterThan(0);
    expect(
      maxOf(release, 'fgRing'),
      `${tier.tier} capture releases into revealed card`,
    ).toBeGreaterThan(60);
  }
  expect(pageErrors).toEqual([]);
});

test('reveal audio schedules crisp contacts, a ramping plasma charge, latch and flip cues in sync for every tier', async ({
  page,
}) => {
  test.setTimeout(60_000);
  for (const tier of TIERS) {
    const button = await resetRevealPage(page);
    await installWebAudioScheduleProbe(page);
    await stubRevealRandomness(page, tier.roll);
    await button.click();
    await page.waitForFunction(
      () => {
        const sources = window.__revealAudioProbe?.sources ?? [];
        return sources.some(
          (source) =>
            source.bufferDuration !== null &&
            Math.abs(source.bufferDuration - 6.83) < 0.08 &&
            source.callTime !== null &&
            source.playDuration !== null &&
            Math.abs(source.playDuration - 2.7) < 0.05,
        );
      },
      null,
      { timeout: 10_000 },
    );
    const records = await page.evaluate(() =>
      (window.__revealAudioProbe?.sources ?? [])
        .filter(
          (source) =>
            source.bufferDuration !== null && source.callTime !== null,
        )
        .map((source) => ({
          duration: source.bufferDuration,
          delay: (source.when ?? 0) - (source.callTime ?? 0),
          offset: source.offset,
          playDuration: source.playDuration,
          events: (source.gain?.events ?? []).map((event) => ({
            method: event.method,
            value: event.value,
            at: event.time - (source.callTime ?? 0),
          })),
        })),
    );
    await clearRevealProbes(page);

    const byCue = new Map<string, typeof records>();
    for (const record of records) {
      const cue = cueForDuration(record.duration);
      if (!cue) continue;
      const list = byCue.get(cue) ?? [];
      list.push(record);
      byCue.set(cue, list);
    }
    const expectClose = (
      actual: number,
      expected: number,
      label: string,
      tolerance = 0.06,
    ) => {
      expect(
        Math.abs(actual - expected),
        `${tier.tier} ${label} (got ${actual.toFixed(3)}, expected ${expected.toFixed(3)})`,
      ).toBeLessThan(tolerance);
    };
    const totalHits = { standard: 3, premium: 4, flagship: 5 }[tier.tier];
    const finalHitStart = (totalHits - 1) * 1.6;
    const finalContact = finalHitStart + 0.4;
    const flipStart = finalHitStart + 0.6;
    const flipEnd = finalHitStart + 1.8;
    const peak = { standard: 0.46, premium: 0.52, flagship: 0.58 }[tier.tier];

    // Continuous plasma charge bed: local cue, gain ramp to tier peak at final
    // contact, held through latch, fade across the flip.
    const charge = byCue.get('plasmaCharge') ?? [];
    expect(charge, `${tier.tier} plasma charge cue`).toHaveLength(1);
    const chargeRecord = charge[0];
    expectClose(chargeRecord.delay, 0, 'plasma charge start');
    expect(chargeRecord.offset).toBe(0);
    expectClose(
      chargeRecord.playDuration ?? -1,
      flipEnd + 0.4,
      'plasma charge duration',
    );
    const chargePeakEvent = chargeRecord.events.find(
      (event) =>
        event.method === 'ramp' && Math.abs(event.value - peak) < 0.002,
    );
    expect(
      chargePeakEvent,
      `${tier.tier} plasma charge ramp peak`,
    ).toBeTruthy();
    expectClose(chargePeakEvent!.at, finalContact, 'plasma charge peak time');
    const chargeHold = chargeRecord.events.find(
      (event) =>
        event.method === 'set' &&
        Math.abs(event.value - peak) < 0.002 &&
        event.at > finalContact,
    );
    expect(
      chargeHold,
      `${tier.tier} plasma charge hold through latch`,
    ).toBeTruthy();
    expectClose(chargeHold!.at, flipStart, 'plasma charge fade start');
    const chargeEnd = chargeRecord.events.find(
      (event) => event.method === 'ramp' && event.value < 0.01,
    );
    expect(chargeEnd, `${tier.tier} plasma charge fade end`).toBeTruthy();
    expectClose(chargeEnd!.at, flipEnd + 0.4, 'plasma charge fade end');

    // Physical impacts: onset-aligned to every contact milestone.
    const impacts = byCue.get('beamImpact') ?? [];
    expect(impacts, `${tier.tier} impact cue count`).toHaveLength(totalHits);
    for (let i = 0; i < totalHits; i += 1) {
      const record = impacts[i];
      const contact = i * 1.6 + 0.4;
      const volume = i === totalHits - 1 ? 0.88 : 0.66 + i * 0.04;
      expectClose(record.delay, contact - 0.02, `hit ${i} impact delay`);
      expectClose(record.offset, 0.24, `hit ${i} impact onset seek`);
      expectClose(record.playDuration ?? -1, 1.2, `hit ${i} impact duration`);
      const attack = record.events.find(
        (event) =>
          event.method === 'ramp' && Math.abs(event.value - volume) < 0.003,
      );
      expect(attack, `${tier.tier} hit ${i} impact volume`).toBeTruthy();
      const end = record.events.find(
        (event) => event.method === 'ramp' && event.value < 0.01,
      );
      expectClose(end!.at, contact - 0.02 + 1.2, `hit ${i} impact fade end`);
    }

    const beams = byCue.get('beamShot') ?? [];
    expect(beams, `${tier.tier} strike beam count`).toHaveLength(totalHits - 1);
    beams.forEach((record, i) => {
      expectClose(record.delay, i * 1.6, `hit ${i} beam delay`);
      expect(record.offset).toBe(0);
      expectClose(record.playDuration ?? -1, 0.75, `hit ${i} beam duration`);
    });
    const finalBeam = byCue.get('finalBeam') ?? [];
    expect(finalBeam, `${tier.tier} final beam count`).toHaveLength(1);
    expectClose(finalBeam[0].delay, finalHitStart, 'final beam delay');
    expectClose(finalBeam[0].offset, 0.45, 'final beam seek');
    expectClose(finalBeam[0].playDuration ?? -1, 1.45, 'final beam duration');

    const shakes = byCue.get('cardShake') ?? [];
    expect(shakes, `${tier.tier} card shake count`).toHaveLength(totalHits - 1);
    shakes.forEach((record, i) => {
      expectClose(record.delay, i * 1.6 + 0.37, `hit ${i} shake delay`);
      expectClose(record.playDuration ?? -1, 0.62, `hit ${i} shake duration`);
      const attack = record.events.find(
        (event) =>
          event.method === 'ramp' &&
          Math.abs(event.value - (0.15 + i * 0.02)) < 0.003,
      );
      expect(attack, `${tier.tier} hit ${i} shake volume`).toBeTruthy();
    });

    // Mechanical lock clicks: contact and pull into the flip.
    const lock = byCue.get('finalLock') ?? [];
    expect(lock, `${tier.tier} final lock count`).toHaveLength(1);
    expectClose(lock[0].delay, finalContact - 0.04, 'final lock delay');
    expect(lock[0].offset).toBe(0);
    expectClose(lock[0].playDuration ?? -1, 0.85, 'final lock duration');
    const lockFade = lock[0].events.find(
      (event) => event.method === 'set' && event.value > 0.7,
    );
    expect(lockFade, `${tier.tier} final lock hold`).toBeTruthy();
    expectClose(
      lockFade!.at,
      finalContact - 0.04 + 0.7,
      'final lock fade start',
    );

    // Discharge swell begins at the flip and lands as the card lands.
    const discharge = byCue.get('finalDischarge') ?? [];
    expect(discharge, `${tier.tier} discharge count`).toHaveLength(1);
    expectClose(discharge[0].delay, flipStart, 'discharge delay');
    expectClose(discharge[0].offset, 1.45, 'discharge seek');
    expectClose(discharge[0].playDuration ?? -1, 2.7, 'discharge duration');
    const dischargeFade = discharge[0].events.find(
      (event) => event.method === 'set' && event.value > 0.7,
    );
    expect(dischargeFade, `${tier.tier} discharge hold`).toBeTruthy();
    expectClose(dischargeFade!.at, flipStart + 1.2, 'discharge fade start');

    // Reveal snap peak lands on flip end.
    const snap = byCue.get('revealSnap') ?? [];
    expect(snap, `${tier.tier} reveal snap count`).toHaveLength(1);
    expectClose(snap[0].delay, flipEnd - 0.62, 'reveal snap delay');
    expectClose(snap[0].offset, 0.6, 'reveal snap seek');
    expectClose(snap[0].playDuration ?? -1, 0.85, 'reveal snap duration');

    // Existing flicker texture and post-flip electrical residue remain.
    const arcs = byCue.get('electricalArc') ?? [];
    expect(arcs, `${tier.tier} electrical arc count`).toHaveLength(5);
    const expectedFlickers = [
      { delay: 0.2, offset: 0.08, duration: 0.18 },
      { delay: 0.52, offset: 0.42, duration: 0.15 },
      { delay: 0.87, offset: 0.74, duration: 0.21 },
      { delay: 1.18, offset: 1.02, duration: 0.17 },
    ];
    expectedFlickers.forEach((flicker, index) => {
      expectClose(
        arcs[index].delay,
        flipStart + flicker.delay,
        `flicker ${index} delay`,
      );
      expectClose(arcs[index].offset, flicker.offset, `flicker ${index} seek`);
      expectClose(
        arcs[index].playDuration ?? -1,
        flicker.duration,
        `flicker ${index} duration`,
      );
    });
    expectClose(arcs[4].delay, flipEnd + 0.05, 'post-flip arc delay');
    expect(arcs[4].offset).toBe(0);
    expectClose(arcs[4].playDuration ?? -1, 2.0, 'post-flip arc duration');
  }
});
