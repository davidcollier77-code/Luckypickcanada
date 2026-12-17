import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ENTERTAINMENT_DISCLAIMER } from '../app/lib/lucky-meter/config';
import {
  getEventForPercentage,
  getTierForPercentage,
} from '../app/lib/lucky-meter/selection';
import {
  LITTLE_SPARKS,
  RETIRED_WINTER_COLOURS,
  getPaletteForSeasonKey,
  getSeasonForDateKey,
} from '../app/lib/lucky-meter/sparks-and-seasonal-colours';
import { createResonanceCard } from '../app/lib/lucky-meter/share-card';
import { ResonanceCardError } from '../app/lib/lucky-meter/share-card-model';
import { getShareCardFraming } from '../app/lib/lucky-meter/share-card-layout';

const sceneFactory = vi.hoisted(() => ({ create: vi.fn() }));
const qualityFactory = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('../app/lib/lucky-meter/meter-scene', () => ({
  createLuckyMeterScene: sceneFactory.create,
}));
vi.mock('../app/lib/graphics-capabilities', () => ({
  getRenderQuality: qualityFactory.get,
}));

function makeResult({
  dateKey = '2027-07-15',
  percentage = 5,
  luckyNumber = 5,
  colour,
  spark = LITTLE_SPARKS[0],
  texture,
} = {}) {
  const season = getSeasonForDateKey(dateKey);
  const base = colour || getPaletteForSeasonKey(season.key)[0];
  const tier = getTierForPercentage(percentage);
  const event = getEventForPercentage(percentage);
  return {
    dateKey,
    season: season.key,
    percentage,
    tier: { id: tier.id, label: tier.label, message: tier.message },
    event: { id: event.id, name: event.name },
    luckyNumber,
    colour: {
      id: base.id,
      name: base.name,
      hex: base.hex,
      light: base.light,
      texture: { ...base.texture, ...(texture || {}) },
    },
    spark: { id: spark.id, message: spark.message },
    createdAt: 1,
  };
}

function createMockContext() {
  const stateStack = [];
  const calls = {
    fillText: [],
    drawImage: [],
    fillRect: [],
    arc: [],
    stroke: [],
    order: [],
  };
  const ctx = {
    fillStyle: '#000',
    strokeStyle: '#000',
    globalAlpha: 1,
    font: '10px sans-serif',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    shadowColor: 'transparent',
    shadowBlur: 0,
    shadowOffsetY: 0,
    textAlign: 'start',
    textBaseline: 'alphabetic',
    imageSmoothingEnabled: true,
    imageSmoothingQuality: 'low',
    filter: 'none',
    save() {
      stateStack.push({
        fillStyle: this.fillStyle,
        strokeStyle: this.strokeStyle,
        globalAlpha: this.globalAlpha,
        font: this.font,
        lineWidth: this.lineWidth,
        shadowColor: this.shadowColor,
        shadowBlur: this.shadowBlur,
        shadowOffsetY: this.shadowOffsetY,
      });
    },
    restore() {
      const state = stateStack.pop();
      if (state) Object.assign(this, state);
    },
    createLinearGradient() {
      return { addColorStop: vi.fn() };
    },
    createRadialGradient() {
      return { addColorStop: vi.fn() };
    },
    fillRect(x, y, width, height) {
      calls.fillRect.push({ x, y, width, height, fillStyle: this.fillStyle });
    },
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    roundRect() {},
    clip() {},
    translate() {},
    scale() {},
    ellipse() {},
    arc(x, y, radius) {
      calls.arc.push({
        x,
        y,
        radius,
        fillStyle: this.fillStyle,
        globalAlpha: this.globalAlpha,
      });
    },
    fill() {},
    stroke() {
      calls.stroke.push({
        strokeStyle: this.strokeStyle,
        lineWidth: this.lineWidth,
        globalAlpha: this.globalAlpha,
      });
    },
    fillText(text, x, y) {
      calls.fillText.push({
        text: String(text),
        x,
        y,
        font: this.font,
        fillStyle: this.fillStyle,
      });
    },
    measureText(text) {
      const match = /(\d+(?:\.\d+)?)px/.exec(this.font);
      const size = match ? Number(match[1]) : 10;
      return { width: Array.from(String(text ?? '')).length * size * 0.55 };
    },
    drawImage(image, ...args) {
      calls.drawImage.push({ image, args });
      calls.order.push({ type: 'drawImage', image });
    },
  };
  return { ctx, calls };
}

describe('Resonance Card renderer and orchestration', () => {
  let createdCanvases;
  let appendedHosts;
  let removedHosts;
  let scenes;
  let sceneOptions;
  let fonts;
  let failedImages;
  let createElementSpy;
  let appendSpy;

  beforeEach(() => {
    createdCanvases = [];
    appendedHosts = [];
    removedHosts = [];
    scenes = [];
    sceneOptions = [];
    failedImages = new Set();
    qualityFactory.get.mockReset();
    qualityFactory.get.mockReturnValue({
      tier: 'high',
      maxPixelRatio: 2,
      particleScale: 1,
      surfaceBudgetPixels: 2400000,
    });
    sceneFactory.create.mockReset();
    sceneFactory.create.mockImplementation(async (options) => {
      sceneOptions.push(options);
      const scene = {
        setState: vi.fn(),
        renderSettledFrame: vi.fn(() => {
          createdCanvases[0]?.__calls?.order?.push({ type: 'render' });
          return true;
        }),
        whenArtworkReady: vi.fn(() => Promise.resolve()),
        dispose: vi.fn(),
      };
      scenes.push(scene);
      return scene;
    });

    document.documentElement.style.setProperty(
      '--font-cinzel',
      "'Cinzel', 'Cinzel Fallback'",
    );
    document.documentElement.style.setProperty(
      '--font-playfair',
      "'Playfair Display', 'Playfair Display Fallback'",
    );
    document.documentElement.style.setProperty(
      '--font-manrope',
      "'Manrope', 'Manrope Fallback'",
    );
    fonts = {
      load: vi.fn().mockResolvedValue([]),
      ready: Promise.resolve(),
      check: vi.fn(() => true),
    };
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: fonts,
    });

    class MockImage {
      constructor() {
        this.naturalWidth = 1200;
        this.naturalHeight = 1500;
        this.width = 1200;
        this.height = 1500;
        this.decoding = 'auto';
      }
      set src(value) {
        this._src = value;
        queueMicrotask(() => {
          if (failedImages.has(value)) this.onerror?.();
          else this.onload?.();
        });
      }
      get src() {
        return this._src;
      }
    }
    vi.stubGlobal('Image', MockImage);

    createElementSpy = vi
      .spyOn(document, 'createElement')
      .mockImplementation((tag) => {
        if (tag === 'canvas') {
          const { ctx, calls } = createMockContext();
          const canvas = {
            width: 0,
            height: 0,
            style: {},
            setAttribute: vi.fn(),
            getContext: vi.fn(() => ctx),
            toBlob: vi.fn((callback, type) => {
              callback(
                new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], {
                  type: type || 'image/png',
                }),
              );
            }),
            __ctx: ctx,
            __calls: calls,
          };
          createdCanvases.push(canvas);
          return canvas;
        }
        const host = {
          dataset: {},
          style: { cssText: '' },
          setAttribute: vi.fn(),
          appendChild: vi.fn(),
          remove: vi.fn(() => {
            removedHosts.push(host);
          }),
        };
        return host;
      });
    appendSpy = vi
      .spyOn(document.body, 'appendChild')
      .mockImplementation((node) => {
        appendedHosts.push(node);
        return node;
      });
  });

  afterEach(() => {
    createElementSpy.mockRestore();
    appendSpy.mockRestore();
    document.documentElement.style.removeProperty('--font-cinzel');
    document.documentElement.style.removeProperty('--font-playfair');
    document.documentElement.style.removeProperty('--font-manrope');
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function generate(result, options = {}) {
    return createResonanceCard(result, options);
  }

  function fillTexts(canvas) {
    return canvas.__calls.fillText.map((call) => call.text);
  }

  function drawnText(canvas) {
    return fillTexts(canvas).join('');
  }

  function textCallsAtSize(canvas, size) {
    return canvas.__calls.fillText
      .filter((call) => call.font.includes(`${size}px`))
      .map((call) => call.text);
  }

  it('renders a 1200 × 1500 PNG File through the production still scene and cleans up', async () => {
    const result = makeResult();
    const card = await generate(result);

    expect(card.width).toBe(1200);
    expect(card.height).toBe(1500);
    expect(card.filename).toBe('resonance-card-2027-07-15.png');
    expect(card.file).toBeInstanceOf(File);
    expect(card.file.name).toBe('resonance-card-2027-07-15.png');
    expect(card.file.type).toBe('image/png');
    expect(card.file.size).toBeGreaterThan(0);
    expect(card.blob.type).toBe('image/png');
    expect(card.model).toMatchObject({
      dateKey: '2027-07-15',
      percentage: 5,
      luckyNumber: 5,
      seasonKey: 'summer',
      colourIndex: 0,
    });

    expect(createdCanvases).toHaveLength(2);
    const [cardCanvas, stillCanvas] = createdCanvases;
    expect(cardCanvas.width).toBe(1200);
    expect(cardCanvas.height).toBe(1500);
    expect(cardCanvas.getContext).toHaveBeenCalledWith('2d', { alpha: false });
    expect(stillCanvas.width).toBe(1200);
    expect(stillCanvas.height).toBe(1500);

    expect(fonts.load).toHaveBeenCalledTimes(8);
    expect(fonts.load).toHaveBeenCalledWith("700 64px 'Cinzel'");
    expect(fonts.load).toHaveBeenCalledWith(
      "italic 600 38px 'Playfair Display'",
    );
    expect(fonts.load).toHaveBeenCalledWith("600 13px 'Manrope'");
    expect(fonts.check).toHaveBeenCalledTimes(8);

    expect(qualityFactory.get).toHaveBeenCalledWith({
      renderSurface: { width: 1200, height: 1500 },
    });
    expect(sceneFactory.create).toHaveBeenCalledTimes(1);
    const options = sceneOptions[0];
    expect(options.canvas).toBe(stillCanvas);
    expect(options.quality).toMatchObject({
      tier: 'high',
      maxPixelRatio: 1,
      particleScale: 1,
      surfaceBudgetPixels: null,
    });
    expect(options.reducedMotion).toBe(false);
    expect(options.still).toMatchObject({
      width: 1200,
      height: 1500,
      hideResultPanels: true,
    });
    expect(options.still.framing).toEqual(getShareCardFraming());
    expect(options.number).toBeUndefined();

    const scene = scenes[0];
    expect(scene.whenArtworkReady).toHaveBeenCalledTimes(1);
    expect(scene.setState).toHaveBeenCalledTimes(1);
    const state = scene.setState.mock.calls[0][0];
    expect(state).toMatchObject({
      phase: 'revealed',
      wheelAngle: 225,
      palette: getPaletteForSeasonKey('summer'),
      colour: getPaletteForSeasonKey('summer')[0].hex,
      colourIndex: 0,
      chamberDrain: 1,
      vesselFill: 1,
      pour: 0,
      beam: 0,
      leafExit: 1,
      numberReveal: 1,
      numberSettled: true,
      instant: true,
      reducedMotion: false,
    });
    expect(state.choreography.bowl).toBe(0.25);
    expect(state.number).toBeUndefined();
    expect(scene.renderSettledFrame).toHaveBeenCalledTimes(1);
    expect(scene.dispose).toHaveBeenCalledTimes(1);

    // The still canvas is copied after the explicit render, in the same task.
    const stillDraw = cardCanvas.__calls.drawImage.find(
      (call) => call.image === stillCanvas,
    );
    expect(stillDraw).toBeDefined();
    expect(stillDraw.args).toEqual([0, 0, 1200, 1500]);
    const order = cardCanvas.__calls.order;
    const renderIndex = order.findIndex((entry) => entry.type === 'render');
    const stillDrawIndex = order.findIndex(
      (entry) => entry.type === 'drawImage' && entry.image === stillCanvas,
    );
    expect(renderIndex).toBeGreaterThanOrEqual(0);
    expect(stillDrawIndex).toBeGreaterThan(renderIndex);

    // The host is appended once and removed on success.
    expect(appendedHosts).toHaveLength(1);
    expect(removedHosts).toEqual(appendedHosts);
    expect(appendedHosts[0].dataset.resonanceCardHost).toBe('true');

    // The card chrome uses the model values, not sample constants.
    const allText = drawnText(cardCanvas);
    for (const expected of [
      'LUCKY PICK CANADA',
      'SUMMER EDITION',
      'JULY 15, 2027 · No. 196',
      'RESONANCE',
      'LOW RESONANCE',
      'LITTLE SPARK',
      'YOUR LUCKY COLOUR',
      'YOUR LUCKY NUMBER',
      'Lake Huron',
      'SUMMER PALETTE · #2E6F8E',
      '1 – 50',
      'luckypickcanada.ca',
      ENTERTAINMENT_DISCLAIMER.toUpperCase(),
    ]) {
      expect(allText).toContain(expected);
    }
    expect(textCallsAtSize(cardCanvas, 64)).toContain('5');
    expect(textCallsAtSize(cardCanvas, 96)).toContain('5');
    expect(fillTexts(cardCanvas)).toContain('%');
    const quoteLines = cardCanvas.__calls.fillText
      .filter((call) => call.font.includes('italic 600'))
      .map((call) => call.text);
    expect(quoteLines.join(' ')).toBe(`“${LITTLE_SPARKS[0].message}”`);
    expect(allText).not.toContain('WINTER EDITION');
    expect(allText).not.toContain('SPRING EDITION');
  });

  it('renders a retired winter reading with the historical palette and stored HEX', async () => {
    const oldEvergreen = RETIRED_WINTER_COLOURS.find(
      (colour) => colour.id === 'winter-evergreen',
    );
    const result = makeResult({
      dateKey: '2026-01-15',
      percentage: 72,
      luckyNumber: 15,
      colour: oldEvergreen,
      spark: LITTLE_SPARKS[29],
    });
    const card = await generate(result);
    const [cardCanvas] = createdCanvases;
    const state = scenes[0].setState.mock.calls[0][0];
    expect(state.palette).toEqual(RETIRED_WINTER_COLOURS);
    expect(state.colour).toBe('#2C4A3B');
    expect(state.colourIndex).toBe(7);
    expect(state.wheelAngle).toBe(225 - 7 * 30);
    expect(state.chamberDrain).toBe(1);

    const allText = drawnText(cardCanvas);
    for (const expected of [
      'WINTER EDITION',
      'JANUARY 15, 2026 · No. 15',
      'Evergreen',
      'WINTER PALETTE · #2C4A3B',
      'HIGH RESONANCE',
    ]) {
      expect(allText).toContain(expected);
    }
    expect(textCallsAtSize(cardCanvas, 64)).toContain('72');
    expect(textCallsAtSize(cardCanvas, 96)).toContain('15');
    expect(allText).not.toContain('SUMMER EDITION');
    expect(card.model.palette).toEqual(RETIRED_WINTER_COLOURS);

    // The 12-segment strip uses the exact retired palette in order.
    const stripRects = cardCanvas.__calls.fillRect.filter(
      (rect) =>
        rect.y === 1288 &&
        rect.height === 5 &&
        typeof rect.fillStyle === 'string' &&
        rect.fillStyle.startsWith('#'),
    );
    expect(stripRects.map((rect) => rect.fillStyle)).toEqual(
      RETIRED_WINTER_COLOURS.map((colour) => colour.hex),
    );
  });

  it('renders a legacy colour with no chamber while keeping the date palette', async () => {
    const legacy = {
      id: 'navy-blue',
      name: 'Navy Blue',
      hex: '#1B2A4A',
      light: false,
      texture: { finish: 'satin', grain: 0.1, sheen: 0.3, highlight: 0.2 },
    };
    const result = makeResult({
      dateKey: '2027-07-15',
      colour: legacy,
    });
    await generate(result);
    const [cardCanvas] = createdCanvases;
    const state = scenes[0].setState.mock.calls[0][0];
    expect(state.palette).toEqual(getPaletteForSeasonKey('summer'));
    expect(state.colour).toBe('#1B2A4A');
    expect(state.colourIndex).toBe(-1);
    expect(state.chamberDrain).toBe(0);
    expect(state.wheelAngle).toBe(0);
    expect(drawnText(cardCanvas)).toContain('Navy Blue');
    expect(drawnText(cardCanvas)).toContain('SUMMER PALETTE · #1B2A4A');
  });

  it('renders non-summer seasons from the date without hard-coded Summer values', async () => {
    for (const [dateKey, seasonKey, colourIndex] of [
      ['2027-04-15', 'spring', 2],
      ['2027-10-15', 'autumn', 5],
    ]) {
      sceneFactory.create.mockClear();
      sceneOptions.length = 0;
      scenes.length = 0;
      createdCanvases.length = 0;
      const palette = getPaletteForSeasonKey(seasonKey);
      const result = makeResult({
        dateKey,
        colour: palette[colourIndex],
        percentage: 31,
        luckyNumber: 1,
      });
      await generate(result);
      const state = scenes[0].setState.mock.calls[0][0];
      expect(state.palette).toEqual(palette);
      expect(state.colour).toBe(palette[colourIndex].hex);
      expect(state.colourIndex).toBe(colourIndex);
      const allText = drawnText(createdCanvases[0]);
      expect(allText).toContain(`${seasonKey.toUpperCase()} EDITION`);
      expect(allText).not.toContain('SUMMER EDITION');
      expect(allText).toContain('MEDIUM RESONANCE');
    }
  });

  it('uses the stored finish grain and sheen on the colour swatch', async () => {
    const colour = getPaletteForSeasonKey('summer')[3];
    const matte = makeResult({
      colour,
      texture: { grain: 0.05, sheen: 0.1, highlight: 0.1 },
    });
    const glossy = makeResult({
      colour,
      texture: { grain: 0.25, sheen: 0.6, highlight: 0.9 },
    });

    await generate(matte);
    const matteCanvas = createdCanvases[0];
    const matteGrain = matteCanvas.__calls.arc.filter(
      (arc) => arc.radius <= 2.5,
    ).length;
    const matteSheen = matteCanvas.__calls.stroke
      .filter(
        (stroke) =>
          stroke.strokeStyle === 'rgba(255, 255, 255, 0.6)' &&
          stroke.lineWidth > 4 &&
          stroke.lineWidth < 5,
      )
      .map((stroke) => stroke.globalAlpha);

    createdCanvases.length = 0;
    scenes.length = 0;
    await generate(glossy);
    const glossyCanvas = createdCanvases[0];
    const glossyGrain = glossyCanvas.__calls.arc.filter(
      (arc) => arc.radius <= 2.5,
    ).length;
    const glossySheen = glossyCanvas.__calls.stroke
      .filter(
        (stroke) =>
          stroke.strokeStyle === 'rgba(255, 255, 255, 0.6)' &&
          stroke.lineWidth > 4 &&
          stroke.lineWidth < 5,
      )
      .map((stroke) => stroke.globalAlpha);

    expect(glossyGrain - matteGrain).toBe(36);
    expect(Math.max(...glossySheen)).toBeGreaterThan(Math.max(...matteSheen));
  });

  it('falls back to the authored gradient when the sky image cannot load', async () => {
    failedImages.add('/images/lucky-meter-night-sky.webp');
    const card = await generate(makeResult());
    const [cardCanvas, stillCanvas] = createdCanvases;
    expect(card.file.name).toBe('resonance-card-2027-07-15.png');
    const drawnImages = cardCanvas.__calls.drawImage.map((call) => call.image);
    expect(drawnImages).toContain(stillCanvas);
    expect(drawnImages).not.toContain(null);
    // The seal and leaf still load; only the sky is missing.
    expect(cardCanvas.__calls.drawImage.length).toBeGreaterThanOrEqual(3);
  });

  it('rejects before any work when already aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      generate(makeResult(), { signal: controller.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' });
    expect(fonts.load).not.toHaveBeenCalled();
    expect(sceneFactory.create).not.toHaveBeenCalled();
    expect(appendedHosts).toHaveLength(0);
  });

  it('aborts between stages and ignores late font completion', async () => {
    const resolvers = [];
    fonts.load.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvers.push(resolve);
        }),
    );
    const controller = new AbortController();
    const promise = createResonanceCard(makeResult(), {
      signal: controller.signal,
    });
    await Promise.resolve();
    controller.abort();
    resolvers.forEach((resolve) => resolve([]));
    await expect(promise).rejects.toMatchObject({ name: 'AbortError' });
    expect(sceneFactory.create).not.toHaveBeenCalled();
    expect(appendedHosts).toHaveLength(0);
  });

  it('rejects with a typed timeout when preparation exceeds the guard', async () => {
    fonts.load.mockImplementation(() => new Promise(() => {}));
    await expect(
      createResonanceCard(makeResult(), { timeoutMs: 15 }),
    ).rejects.toMatchObject({ code: 'timeout' });
    expect(sceneFactory.create).not.toHaveBeenCalled();
    expect(appendedHosts).toHaveLength(0);
  });

  it('rejects when production fonts are unavailable', async () => {
    fonts.load.mockRejectedValue(new Error('network'));
    await expect(createResonanceCard(makeResult())).rejects.toMatchObject({
      code: 'fonts-unavailable',
    });
    expect(sceneFactory.create).not.toHaveBeenCalled();
    expect(appendedHosts).toHaveLength(0);

    document.documentElement.style.removeProperty('--font-cinzel');
    await expect(createResonanceCard(makeResult())).rejects.toMatchObject({
      code: 'fonts-unavailable',
    });
  });

  it('rejects and cleans up when the production scene is unavailable', async () => {
    sceneFactory.create.mockResolvedValueOnce(null);
    await expect(createResonanceCard(makeResult())).rejects.toMatchObject({
      code: 'webgl-unavailable',
    });
    expect(appendedHosts).toHaveLength(1);
    expect(removedHosts).toEqual(appendedHosts);
  });

  it('rejects and cleans up when the still frame cannot render', async () => {
    sceneFactory.create.mockImplementationOnce(async () => {
      const scene = {
        setState: vi.fn(),
        renderSettledFrame: vi.fn(() => false),
        whenArtworkReady: vi.fn(() => Promise.resolve()),
        dispose: vi.fn(),
      };
      scenes.push(scene);
      return scene;
    });
    await expect(createResonanceCard(makeResult())).rejects.toMatchObject({
      code: 'render-failed',
    });
    expect(scenes[0].dispose).toHaveBeenCalledTimes(1);
    expect(removedHosts).toEqual(appendedHosts);
  });

  it('rejects and cleans up when PNG encoding returns null or throws', async () => {
    createElementSpy.mockImplementation((tag) => {
      if (tag === 'canvas') {
        const { ctx } = createMockContext();
        const canvas = {
          width: 0,
          height: 0,
          style: {},
          setAttribute: vi.fn(),
          getContext: vi.fn(() => ctx),
          toBlob: vi.fn((callback) => callback(null)),
        };
        createdCanvases.push(canvas);
        return canvas;
      }
      const host = {
        dataset: {},
        style: { cssText: '' },
        setAttribute: vi.fn(),
        appendChild: vi.fn(),
        remove: vi.fn(() => removedHosts.push(host)),
      };
      return host;
    });
    await expect(createResonanceCard(makeResult())).rejects.toMatchObject({
      code: 'encode-failed',
    });
    expect(scenes[0].dispose).toHaveBeenCalledTimes(1);
    expect(removedHosts).toEqual(appendedHosts);

    scenes.length = 0;
    createdCanvases.length = 0;
    appendedHosts.length = 0;
    removedHosts.length = 0;
    createElementSpy.mockImplementation((tag) => {
      if (tag === 'canvas') {
        const { ctx } = createMockContext();
        const canvas = {
          width: 0,
          height: 0,
          style: {},
          setAttribute: vi.fn(),
          getContext: vi.fn(() => ctx),
          toBlob: vi.fn(() => {
            throw new Error('encoder exploded');
          }),
        };
        createdCanvases.push(canvas);
        return canvas;
      }
      const host = {
        dataset: {},
        style: { cssText: '' },
        setAttribute: vi.fn(),
        appendChild: vi.fn(),
        remove: vi.fn(() => removedHosts.push(host)),
      };
      return host;
    });
    await expect(createResonanceCard(makeResult())).rejects.toMatchObject({
      code: 'encode-failed',
    });
    expect(scenes[0].dispose).toHaveBeenCalledTimes(1);
    expect(removedHosts).toEqual(appendedHosts);
  });

  it('supports sequential generations without leaving hosts or scenes behind', async () => {
    const first = await generate(makeResult({ dateKey: '2027-07-15' }));
    const second = await generate(makeResult({ dateKey: '2027-07-16' }));
    expect(first.filename).toBe('resonance-card-2027-07-15.png');
    expect(second.filename).toBe('resonance-card-2027-07-16.png');
    expect(scenes).toHaveLength(2);
    expect(scenes.every((scene) => scene.dispose.mock.calls.length === 1)).toBe(
      true,
    );
    expect(appendedHosts).toHaveLength(2);
    expect(removedHosts).toEqual(appendedHosts);
  });

  it('rejects invalid results with a typed error before touching the DOM', async () => {
    await expect(
      createResonanceCard({ ...makeResult(), percentage: 4 }),
    ).rejects.toBeInstanceOf(ResonanceCardError);
    expect(appendedHosts).toHaveLength(0);
    expect(sceneFactory.create).not.toHaveBeenCalled();
  });
});
