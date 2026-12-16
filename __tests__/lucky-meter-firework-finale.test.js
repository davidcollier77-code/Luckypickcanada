import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const control = vi.hoisted(() => ({
  quality: {
    tier: 'high',
    haze: false,
    foreground: true,
    maxPixelRatio: 2,
    particleScale: 1.2,
    sparkBudget: 900,
  },
  plan: { frameRate: 60, visible: true },
  rafCallback: null,
  nextRafId: 1,
  visibilityListener: null,
  frameDraws: [],
  frameCues: [],
  captureRaw: false,
}));

function createGlStub(canvas) {
  const buffers = new Map();
  let bound = null;
  const target = {
    POINTS: 0,
    TRIANGLES: 4,
    createBuffer() {
      return { id: Symbol('buffer') };
    },
    bindBuffer(_target, buffer) {
      bound = buffer;
    },
    bufferData(_target, data) {
      if (bound) buffers.set(bound, data);
    },
    getAttribLocation: () => 0,
    getUniformLocation: () => ({}),
    drawArrays(mode, _first, count) {
      if (mode !== 0) return;
      const surface = canvas.getAttribute('data-surface') ?? 'unknown';
      if (!control.captureRaw) {
        control.frameDraws.push({ surface, count });
        return;
      }
      const arrays = [...buffers.values()].filter((array) => array && array.length);
      const positions = arrays.find((array) => array.length === count * 2);
      const colors = arrays.find((array) => array.length === count * 4);
      const sizes = arrays.find((array) => array.length === count);
      control.frameDraws.push({
        surface,
        count,
        positions,
        colors,
        sizes,
      });
    },
    isContextLost: () => false,
  };
  return new Proxy(target, {
    get(object, property) {
      if (property in object) return object[property];
      return () => {};
    },
  });
}

vi.mock('../app/lib/graphics-capabilities', () => ({
  getRenderQuality: () => control.quality,
  getWebGLContext: (canvas) => canvas.__gl ?? (canvas.__gl = createGlStub(canvas)),
  onVisibilityChange: (listener) => {
    control.visibilityListener = listener;
    return () => {
      control.visibilityListener = null;
    };
  },
  prefersReducedMotion: () => false,
  watchContextLoss: () => () => {},
}));

vi.mock('../app/lib/gpu-particles', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    POINT_FRAGMENT_SHADER: '',
    POINT_VERTEX_SHADER: '',
    createProgram: () => ({}),
    readMaxPointSize: () => 128,
  };
});

vi.mock('../app/lib/gpu-lighting', () => ({
  createSkyLightProgram: () => ({
    program: {},
    attributes: { uv: 0 },
    uniforms: {
      resolution: 0,
      time: 0,
      global: 0,
      lightCount: 0,
      lights: 0,
      lightColors: 0,
    },
  }),
}));

vi.mock('../app/lib/gpu-scene-light', () => ({
  publishSceneLights: vi.fn(),
  clearSceneLights: vi.fn(),
}));

vi.mock('../app/lib/lucky-meter/event-audio', () => ({
  getThunderCue: () => 'thunder',
  getThunderDelayMs: () => 250,
}));

vi.mock('../app/lib/adaptive-performance', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    getAdaptivePlan: () => control.plan,
    recordFrameSample: vi.fn(),
  };
});

import { createCosmicEventEngine } from '../components/cosmic-event-engine.js';
import {
  FINALE_SHELLS,
  FIREWORK_CRACKLE_FADE_CUE,
  FIREWORK_CRACKLE_STOP_CUE,
  FIREWORK_FINALE_LEAD_MS,
  FIREWORK_PALETTES,
  GOLDEN_RAIN_TUNING,
  OPENING_BURST_TUNING,
  WILLOW_CRACKLE_FADE_MS,
  getFinaleCrackleSchedule,
  getFireworkFinaleTiming,
} from '../app/lib/lucky-meter/firework-finale.js';
import { resetEngineDiagnostics } from '../app/lib/lucky-meter/engine-diagnostics.js';
import { CELEBRATION_MS } from '../app/lib/lucky-meter/storyboard.js';

const HIGH_QUALITY = Object.freeze({
  tier: 'high',
  haze: false,
  foreground: true,
  maxPixelRatio: 2,
  particleScale: 1.2,
  sparkBudget: 900,
});
const BALANCED_QUALITY = Object.freeze({
  tier: 'balanced',
  haze: true,
  foreground: true,
  maxPixelRatio: 2,
  particleScale: 0.85,
  sparkBudget: 560,
});
const CONSTRAINED_QUALITY = Object.freeze({
  tier: 'constrained',
  haze: true,
  foreground: false,
  maxPixelRatio: 1.5,
  particleScale: 0.55,
  sparkBudget: 280,
});

let originalRaf;
let originalCancelRaf;
let activeEngine = null;

function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function flushFrame(timestamp) {
  const callback = control.rafCallback;
  if (!callback) throw new Error('engine did not schedule a frame');
  control.rafCallback = null;
  control.frameDraws = [];
  control.frameCues = [];
  callback(timestamp);
  return {
    draws: control.frameDraws.slice(),
    cues: control.frameCues.slice(),
  };
}

const REGION_TESTS = {
  meter: (x, y) => x >= 0.32 && x <= 0.68 && y >= 0.14 && y <= 0.85,
  colourPanel: (x, y) => x >= 0.35 && x <= 0.65 && y >= 0.72 && y <= 0.9,
  numberPanel: (x, y) => x >= 0.42 && x <= 0.58 && y >= 0.48 && y <= 0.7,
  message: (x, y) => x >= 0.18 && x <= 0.82 && y >= 0.04 && y <= 0.2,
  dockLeft: (x, y) => x <= 0.22 && y <= 0.16,
  dockRight: (x, y) => x >= 0.78 && y <= 0.16,
};

/** Summarises one painted frame while the batch arrays are still current. */
function summarizeDraws(draws, width, height) {
  const summary = {
    farPoints: 0,
    nearPoints: 0,
    far: { gold: 0, red: 0, white: 0, midHeads: 0, strong: 0 },
    near: { gold: 0, red: 0, white: 0, midHeads: 0, strong: 0 },
    nearBounds: { minX: 1, maxX: 0, minY: 1, maxY: 0, count: 0 },
    regions: Object.fromEntries(Object.keys(REGION_TESTS).map((name) => [name, 0])),
  };
  for (const draw of draws) {
    const count = draw.count;
    if (!draw.positions || !draw.colors || !draw.sizes) {
      if (draw.surface === 'far') summary.farPoints += count;
      else if (draw.surface === 'near') summary.nearPoints += count;
      continue;
    }
    if (draw.surface === 'far') summary.farPoints += count;
    else if (draw.surface === 'near') summary.nearPoints += count;
    const bucket = draw.surface === 'near' ? summary.near : summary.far;
    for (let index = 0; index < count; index += 1) {
      const r = draw.colors[index * 4];
      const g = draw.colors[index * 4 + 1];
      const b = draw.colors[index * 4 + 2];
      const alpha = draw.colors[index * 4 + 3];
      const size = draw.sizes[index];
      if (alpha <= 0.02) continue;
      if (r > 0.9 && g > 0.55 && g < 0.95 && b < 0.68) bucket.gold += 1;
      else if (r > 0.85 && g < 0.5 && b < 0.5) bucket.red += 1;
      if (r > 0.93 && g > 0.93 && b > 0.85) bucket.white += 1;
      if (alpha >= 0.45) {
        if (size >= 8 && size <= 60) bucket.midHeads += 1;
        if (size >= 13 && size <= 60) bucket.strong += 1;
      }
      if (draw.surface !== 'near') continue;
      const x = draw.positions[index * 2] / width;
      const y = draw.positions[index * 2 + 1] / height;
      if (x < -0.1 || x > 1.1 || y < -0.1 || y > 1.1) continue;
      const bounds = summary.nearBounds;
      bounds.count += 1;
      if (x < bounds.minX) bounds.minX = x;
      if (x > bounds.maxX) bounds.maxX = x;
      if (y < bounds.minY) bounds.minY = y;
      if (y > bounds.maxY) bounds.maxY = y;
      for (const [name, test] of Object.entries(REGION_TESTS)) {
        if (test(x, y)) summary.regions[name] += 1;
      }
    }
  }
  return summary;
}

function runFireworks({
  quality = HIGH_QUALITY,
  durationMs = CELEBRATION_MS,
  seed = 7,
  eventId = 'fireworks',
  randomSource = null,
  frameMs = 1000 / 60,
} = {}) {
  control.quality = quality;
  const farCanvas = document.createElement('canvas');
  farCanvas.setAttribute('data-surface', 'far');
  const nearCanvas = document.createElement('canvas');
  nearCanvas.setAttribute('data-surface', 'near');
  const cues = [];
  let done = 0;
  let doneAt = null;
  const frames = [];
  const random = randomSource ?? mulberry32(seed);
  const randomSpy = vi.spyOn(Math, 'random').mockImplementation(random);
  const finaleAt = getFireworkFinaleTiming(durationMs).finaleAtMs;
  const width = window.innerWidth;
  const height = window.innerHeight;

  activeEngine = createCosmicEventEngine({
    canvas: farCanvas,
    foregroundCanvas: quality.foreground ? nearCanvas : null,
    eventId,
    durationMs,
    onCue: (cue) => {
      const entry = { cue, wall: currentWall };
      cues.push(entry);
      control.frameCues.push(entry);
    },
    onDone: () => {
      done += 1;
      doneAt = currentWall;
    },
  });
  let currentWall = 0;

  const fixedFrameMs = typeof frameMs === 'function' ? null : frameMs;
  const steps = fixedFrameMs
    ? Math.ceil((durationMs + 250) / fixedFrameMs)
    : Math.ceil((durationMs + 250) / (1000 / 60)) + 20;
  control.captureRaw = false;
  let step = flushFrame(100);
  currentWall = 100;
  let debug = window.__luckyCosmic ? { ...window.__luckyCosmic } : null;
  frames.push({ wall: 100, elapsed: debug?.elapsed ?? 0, ...step, debug });
  for (let index = 1; index <= steps && !done; index += 1) {
    currentWall = fixedFrameMs
      ? 100 + index * fixedFrameMs
      : currentWall + frameMs(index, currentWall, debug);
    const offset = currentWall - 100;
    // Capture raw point buffers sparsely: every 250 ms before the finale and
    // every ~166 ms from just before the finale to the end. Other frames keep
    // only draw counts, so the simulation stays fast.
    control.captureRaw =
      offset < finaleAt - 100
        ? Math.round(offset / (1000 / 60)) % 15 === 0
        : Math.round(offset / (1000 / 60)) % 10 === 0;
    step = flushFrame(currentWall);
    debug = window.__luckyCosmic ? { ...window.__luckyCosmic } : null;
    const summary = control.captureRaw ? summarizeDraws(step.draws, width, height) : null;
    frames.push({
      wall: currentWall,
      elapsed: debug?.elapsed ?? 0,
      cues: step.cues,
      summary,
      debug,
      draws: step.draws.map((draw) => ({ surface: draw.surface, count: draw.count })),
    });
  }
  control.captureRaw = false;
  randomSpy.mockRestore();
  return { engine: activeEngine, frames, cues, done, doneAt, farCanvas, nearCanvas };
}

beforeEach(() => {
  control.quality = HIGH_QUALITY;
  control.plan = { frameRate: 60, visible: true };
  control.rafCallback = null;
  control.nextRafId = 1;
  control.visibilityListener = null;
  control.frameDraws = [];
  control.frameCues = [];
  control.captureRaw = false;
  Object.defineProperty(window, 'innerWidth', { value: 1440, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: 900, configurable: true });
  window.__LUCKY_METER_DEBUG__ = true;
  delete window.__luckyCosmic;
  resetEngineDiagnostics();

  originalRaf = window.requestAnimationFrame;
  originalCancelRaf = window.cancelAnimationFrame;
  window.requestAnimationFrame = (callback) => {
    control.rafCallback = callback;
    control.nextRafId += 1;
    return control.nextRafId;
  };
  window.cancelAnimationFrame = () => {
    control.rafCallback = null;
  };
});

afterEach(() => {
  if (activeEngine) {
    activeEngine.destroy();
    activeEngine = null;
  }
  window.requestAnimationFrame = originalRaf;
  window.cancelAnimationFrame = originalCancelRaf;
  delete window.__LUCKY_METER_DEBUG__;
  delete window.__luckyCosmic;
  vi.restoreAllMocks();
});

describe('firework finale choreography constants', () => {
  it('keeps opening bursts smaller and reserves gold/amber palettes for the finale', () => {
    const openColors = new Set([...FIREWORK_PALETTES.red, ...FIREWORK_PALETTES.silver]);
    for (const colour of ['#ffcf7a', '#ffb020', '#ffd166', '#ffbf3f', '#ffe9a8']) {
      expect(openColors.has(colour)).toBe(false);
    }
    expect(FIREWORK_PALETTES.red.some((colour) => colour === '#ff3b45')).toBe(true);
    expect(FIREWORK_PALETTES.silver.some((colour) => colour === '#cddced')).toBe(true);
    for (const colour of ['#ffffff', '#ffe9a8', '#ffd166', '#ffbf3f', '#ffcf7a', '#ffb020']) {
      expect(FIREWORK_PALETTES.finale).toContain(colour);
    }
    expect(FIREWORK_PALETTES.willow).toEqual(expect.arrayContaining(['#ffd166', '#ffb020', '#ffffff']));
    expect(FIREWORK_PALETTES.goldenRain).toEqual(expect.arrayContaining(['#ffffff', '#ffd166']));

    const openingMaxCount = Math.max(
      ...['red', 'silver'].map((kind) => OPENING_BURST_TUNING[kind].count[1]),
    );
    const openingMaxPrimaryPlusSecondary = openingMaxCount * (1 + OPENING_BURST_TUNING.secondaryCountFactor);
    const openingMaxSpeed = Math.max(
      ...['red', 'silver'].map((kind) => OPENING_BURST_TUNING[kind].speed[1]),
    );
    const finaleCount = FINALE_SHELLS.reduce((sum, shell) => sum + shell.count, 0);
    const main = FINALE_SHELLS[0];
    const width = 1440;
    const height = 900;
    const desktopSpan = Math.max(width, height);
    const phoneSpan = Math.max(390, 844);

    // The main shell alone opens far faster than any pop; the full finale
    // carries several times the particles of a single opening rocket.
    expect(main.speedFactor * desktopSpan).toBeGreaterThan(openingMaxSpeed * 2);
    expect(main.speedFactor * phoneSpan).toBeGreaterThan(
      openingMaxSpeed * OPENING_BURST_TUNING.phoneSpeedScale * 1.5,
    );
    expect(main.count).toBeGreaterThan(openingMaxPrimaryPlusSecondary * 2.3);
    expect(finaleCount).toBeGreaterThan(openingMaxPrimaryPlusSecondary * 4.5);
    // Explicit finale size scaling makes each shell larger than an opening pop.
    const openingMaxSizeFactor = 0.9 + OPENING_BURST_TUNING.sizeMultiplier[1] * 0.18;
    for (const shell of FINALE_SHELLS) {
      const factor = (0.9 + shell.sizeMultiplier * 0.18) * shell.sizeScale;
      expect(factor, shell.id).toBeGreaterThan(openingMaxSizeFactor * 1.25);
    }
    expect(main.kind).toBe('gold');
    expect(FINALE_SHELLS.some((shell) => shell.kind === 'willow')).toBe(true);
    expect(FINALE_SHELLS.some((shell) => shell.kind === 'goldCore')).toBe(true);
  });

  it('keeps foreground rain cascading inside the finale window', () => {
    const latestEnd = GOLDEN_RAIN_TUNING.maxDelayMs + GOLDEN_RAIN_TUNING.maxLifeMs;
    expect(latestEnd).toBeLessThanOrEqual(FIREWORK_FINALE_LEAD_MS);
    expect(latestEnd).toBeGreaterThan(5000);
    expect(GOLDEN_RAIN_TUNING.curtainShare).toBeGreaterThan(0.4);
    expect(GOLDEN_RAIN_TUNING.maxBrightness - GOLDEN_RAIN_TUNING.minBrightness).toBeGreaterThan(0.4);
    expect(GOLDEN_RAIN_TUNING.maxGravity - GOLDEN_RAIN_TUNING.minGravity).toBeGreaterThan(30);
    expect(GOLDEN_RAIN_TUNING.maxSize - GOLDEN_RAIN_TUNING.minSize).toBeGreaterThan(3);
    expect(GOLDEN_RAIN_TUNING.maxDrag - GOLDEN_RAIN_TUNING.minDrag).toBeGreaterThan(0.001);
    expect(GOLDEN_RAIN_TUNING.maxDelayMs).toBeGreaterThan(0);
  });

  it('derives the crackle fade and stop from the actual last spark lifetime', () => {
    const timing = getFireworkFinaleTiming(CELEBRATION_MS);
    expect(timing.finaleAtMs).toBe(CELEBRATION_MS - FIREWORK_FINALE_LEAD_MS);
    expect(timing.launchCueAtMs).toBe(timing.finaleAtMs - 520);

    const normal = getFinaleCrackleSchedule({
      finaleAtMs: timing.finaleAtMs,
      durationMs: CELEBRATION_MS,
      willowCueAtMs: timing.finaleAtMs + 140,
      lastSparkEndMs: timing.finaleAtMs + 5400,
    });
    expect(normal.cueAtMs).toBe(timing.finaleAtMs + 140);
    expect(normal.stopAtMs).toBe(timing.finaleAtMs + 5400);
    expect(normal.fadeAtMs).toBe(normal.stopAtMs - WILLOW_CRACKLE_FADE_MS);
    expect(normal.fadeMs).toBe(WILLOW_CRACKLE_FADE_MS);
    expect(normal.stopAtMs).toBeLessThanOrEqual(CELEBRATION_MS);

    // Earlier particle death moves both fade and stop earlier.
    const early = getFinaleCrackleSchedule({
      finaleAtMs: 6400,
      durationMs: 12000,
      willowCueAtMs: 6540,
      lastSparkEndMs: 9500,
    });
    expect(early.stopAtMs).toBe(9500);
    expect(early.fadeAtMs).toBe(9500 - WILLOW_CRACKLE_FADE_MS);

    // Particle lifetimes reaching past the stage end are bounded by the stage.
    const capped = getFinaleCrackleSchedule({
      finaleAtMs: 6400,
      durationMs: 12000,
      willowCueAtMs: 6540,
      lastSparkEndMs: 13500,
    });
    expect(capped.stopAtMs).toBe(12000);
    expect(capped.fadeAtMs).toBe(12000 - WILLOW_CRACKLE_FADE_MS);

    // A very late custom fade nudge never fades before the crackle starts.
    const late = getFinaleCrackleSchedule({
      finaleAtMs: 6400,
      durationMs: 12000,
      willowCueAtMs: 6540,
      lastSparkEndMs: 6700,
    });
    expect(late.fadeAtMs).toBeGreaterThanOrEqual(late.cueAtMs);
    expect(late.stopAtMs).toBe(6700);
  });
});

describe('cosmic engine firework finale simulation', () => {
  it('emits a larger, brighter gold-and-white finale with spark-synced crackle and foreground rain', () => {
    const run = runFireworks({ quality: HIGH_QUALITY });
    const timing = getFireworkFinaleTiming(CELEBRATION_MS);
    const cueNames = run.cues.map((entry) => entry.cue);

    // Cue vocabulary: opening launch/bursts, finale whistle, boom, willow,
    // then the engine-timeline fade and stop lifecycle markers.
    expect(cueNames[0]).toBe('firework-launch');
    expect(cueNames).toContain('firework-burst');
    expect(cueNames).toContain('firework-burst-silver');
    expect(cueNames.filter((cue) => cue === 'finale-boom')).toHaveLength(1);
    expect(cueNames.filter((cue) => cue === 'firework-willow')).toHaveLength(1);
    expect(cueNames.filter((cue) => cue === FIREWORK_CRACKLE_FADE_CUE)).toHaveLength(1);
    expect(cueNames.filter((cue) => cue === FIREWORK_CRACKLE_STOP_CUE)).toHaveLength(1);
    expect(cueNames.indexOf('firework-finale')).toBeLessThan(cueNames.indexOf('finale-boom'));
    expect(cueNames.indexOf('finale-boom')).toBeLessThan(cueNames.indexOf('firework-willow'));
    expect(cueNames.indexOf('firework-willow')).toBeLessThan(
      cueNames.indexOf(FIREWORK_CRACKLE_FADE_CUE),
    );
    expect(cueNames.indexOf(FIREWORK_CRACKLE_FADE_CUE)).toBeLessThan(
      cueNames.indexOf(FIREWORK_CRACKLE_STOP_CUE),
    );
    // Lifecycle markers are not playable sound cues.
    expect(cueNames).not.toContain('__missing__');

    const finaleFrame = run.frames.find(
      (frame) => frame.elapsed >= timing.finaleAtMs && frame.debug?.finaleSpawned,
    );
    expect(finaleFrame).toBeDefined();
    const finaleDebug = finaleFrame.debug;
    expect(finaleDebug.finaleSparkEndsAt).toBeGreaterThanOrEqual(timing.finaleAtMs + 4600);
    expect(finaleDebug.finaleCrackleStopAt).toBeLessThanOrEqual(runElapsed(run));
    expect(finaleDebug.finaleCrackleStopAt).toBeLessThanOrEqual(CELEBRATION_MS);
    expect(finaleDebug.finaleCrackleStopAt).toBe(
      Math.min(CELEBRATION_MS, finaleDebug.finaleSparkEndsAt),
    );
    expect(finaleDebug.finaleCrackleStopAt - finaleDebug.finaleCrackleFadeAt).toBeGreaterThan(400);

    // The fade and stop cues arrive at the scheduled engine times, not before
    // the willow sound and not after the last visible spark.
    const cueFrame = (name) => run.frames.find((frame) => frame.cues.some((cue) => cue.cue === name));
    const fadeFrame = cueFrame(FIREWORK_CRACKLE_FADE_CUE);
    const stopFrame = cueFrame(FIREWORK_CRACKLE_STOP_CUE);
    expect(fadeFrame).toBeDefined();
    expect(stopFrame).toBeDefined();
    expect(fadeFrame.elapsed).toBeGreaterThanOrEqual(finaleDebug.finaleCrackleFadeAt - 34);
    expect(fadeFrame.elapsed).toBeLessThanOrEqual(finaleDebug.finaleCrackleFadeAt + 34);
    expect(stopFrame.elapsed).toBeGreaterThanOrEqual(finaleDebug.finaleCrackleStopAt - 34);
    expect(stopFrame.elapsed).toBeLessThanOrEqual(finaleDebug.finaleCrackleStopAt + 34);
    expect(stopFrame.elapsed).toBeLessThanOrEqual(CELEBRATION_MS + 34);

    expect(run.done).toBe(1);
    expect(run.doneAt).toBeGreaterThanOrEqual(CELEBRATION_MS);
    expect(run.engine.hasForeground).toBe(true);

    const captured = run.frames.filter((frame) => frame.summary);
    const opening = captured.filter((frame) => frame.elapsed < timing.finaleAtMs - 400);
    const finale = captured.filter((frame) => frame.elapsed >= timing.finaleAtMs + 200);
    const maxBy = (list, getter) => list.reduce((max, item) => Math.max(max, getter(item)), 0);
    const sumBy = (list, getter) => list.reduce((sum, item) => sum + getter(item), 0);
    expect(opening.length).toBeGreaterThan(5);
    expect(finale.length).toBeGreaterThan(5);

    // Nothing in the opening pops uses the gold/amber finale palette.
    for (const frame of opening) {
      expect(frame.summary.far.gold).toBe(0);
      expect(frame.summary.near.gold).toBe(0);
    }
    expect(maxBy(opening, (frame) => frame.summary.far.red)).toBeGreaterThan(500);
    expect(maxBy(opening, (frame) => frame.summary.far.white)).toBeGreaterThan(500);

    // The high tier has enough point headroom for the full finale: not one
    // head, trail, glow or rain spark is dropped at the peak or anywhere else.
    for (const frame of run.frames) {
      expect(frame.debug?.farDropped ?? 0).toBe(0);
      expect(frame.debug?.nearDropped ?? 0).toBe(0);
      expect(frame.debug?.droppedPoints ?? 0).toBe(0);
    }

    // Hierarchy: the finale is much larger, denser and made of stronger heads
    // than any opening pop, on both the back and foreground surfaces.
    const openingPeak = maxBy(
      opening,
      (frame) => frame.summary.farPoints + frame.summary.nearPoints,
    );
    const finalePeak = maxBy(
      finale,
      (frame) => frame.summary.farPoints + frame.summary.nearPoints,
    );
    expect(finalePeak).toBeGreaterThan(openingPeak * 2.5);
    expect(maxBy(finale, (frame) => frame.summary.farPoints)).toBeGreaterThan(
      maxBy(opening, (frame) => frame.summary.farPoints) * 1.8,
    );
    expect(maxBy(finale, (frame) => frame.summary.nearPoints)).toBeGreaterThan(
      maxBy(opening, (frame) => frame.summary.nearPoints) * 5,
    );
    const openingStrong = maxBy(
      opening,
      (frame) => frame.summary.far.strong + frame.summary.near.strong,
    );
    expect(openingStrong).toBeLessThan(250);
    expect(maxBy(finale, (frame) => frame.summary.far.strong)).toBeGreaterThan(3000);
    expect(maxBy(finale, (frame) => frame.summary.near.strong)).toBeGreaterThan(2500);

    // White-gold finale bodies: dense gold on both surfaces, plus white core
    // and white-gold sparks, with no loss of either surface.
    expect(maxBy(finale, (frame) => frame.summary.far.gold)).toBeGreaterThan(20000);
    expect(maxBy(finale, (frame) => frame.summary.near.gold)).toBeGreaterThan(15000);
    expect(maxBy(finale, (frame) => frame.summary.far.white)).toBeGreaterThan(5000);
    expect(maxBy(finale, (frame) => frame.summary.near.white)).toBeGreaterThan(5000);

    // Foreground golden rain spans the complete viewport and crosses every
    // region of the result UI late into the cascade, right before the natural
    // fade, while staying on its own near surface.
    expect(Math.min(...finale.map((frame) => frame.summary.nearBounds.minX))).toBeLessThan(0);
    expect(Math.max(...finale.map((frame) => frame.summary.nearBounds.maxX))).toBeGreaterThan(1);
    expect(Math.min(...finale.map((frame) => frame.summary.nearBounds.minY))).toBeLessThan(0);
    expect(Math.max(...finale.map((frame) => frame.summary.nearBounds.maxY))).toBeGreaterThan(1);
    // Every part of the complete result interface — meter, colour result,
    // lucky number, Little Spark message, Share and Home controls — is crossed
    // by foreground rain over the cascade.
    for (const region of Object.keys(REGION_TESTS)) {
      expect(
        sumBy(finale, (frame) => frame.summary.regions[region]),
        `foreground rain in ${region}`,
      ).toBeGreaterThan(500);
    }
    const late = finale.filter(
      (frame) => frame.elapsed >= timing.finaleAtMs + 3600 && frame.elapsed <= CELEBRATION_MS - 500,
    );
    expect(late.length).toBeGreaterThanOrEqual(3);
    for (const region of ['meter', 'colourPanel', 'numberPanel']) {
      expect(
        sumBy(late, (frame) => frame.summary.regions[region]),
        `late foreground rain in ${region}`,
      ).toBeGreaterThan(50);
    }
    const tail = finale.filter((frame) => frame.elapsed >= CELEBRATION_MS - 550);
    expect(tail.length).toBeGreaterThan(0);
    expect(maxBy(tail, (frame) => frame.summary.nearPoints)).toBeGreaterThan(0);

    // The final boom crackle ends with the visible sparks (or the stage end when
    // a spark's authored lifetime would outlast it), never on a fixed timeout.
    expect(finaleDebug.finaleCrackleStopAt).toBeLessThanOrEqual(CELEBRATION_MS);
    expect(finaleDebug.finaleSparkEndsAt).toBeGreaterThanOrEqual(CELEBRATION_MS - 250);
  }, 30000);

  it('holds crackle fade and stop until the rendered finale sparks end on slow frames', () => {
    // 120 ms callbacks advance the wall timeline by 120 ms, while the paint
    // clock caps each particle step at 64 ms. The last willow spark therefore
    // outlives the wall-clock estimate and is only bounded by the stage end.
    const run = runFireworks({
      quality: HIGH_QUALITY,
      randomSource: () => 0,
      frameMs: 120,
    });
    expect(run.done).toBe(1);
    const timing = getFireworkFinaleTiming(CELEBRATION_MS);
    const cueNames = run.cues.map((entry) => entry.cue);
    expect(cueNames).toContain('firework-willow');
    expect(cueNames.filter((cue) => cue === FIREWORK_CRACKLE_FADE_CUE)).toHaveLength(1);
    expect(cueNames.filter((cue) => cue === FIREWORK_CRACKLE_STOP_CUE)).toHaveLength(1);

    const cueFrame = (name) => run.frames.find((frame) => frame.cues.some((cue) => cue.cue === name));
    const fadeFrame = cueFrame(FIREWORK_CRACKLE_FADE_CUE);
    const stopFrame = cueFrame(FIREWORK_CRACKLE_STOP_CUE);
    expect(fadeFrame).toBeDefined();
    expect(stopFrame).toBeDefined();
    // The fixed wall schedule would have faded around finaleAt + 3900 ms and
    // stopped around finaleAt + 4600 ms (well before CELEBRATION_MS); the
    // rendered sparks are still alive then, so the hard stage stop must hold.
    expect(fadeFrame.elapsed).toBeGreaterThanOrEqual(
      CELEBRATION_MS - WILLOW_CRACKLE_FADE_MS,
    );
    expect(stopFrame.elapsed).toBeGreaterThanOrEqual(CELEBRATION_MS);
    expect(stopFrame.elapsed).toBeLessThanOrEqual(CELEBRATION_MS + 120);
    expect(timing.finaleAtMs).toBeLessThan(fadeFrame.elapsed);
  }, 30000);

  it('checks the painted spark step before dispatching crackle fade on a late frame', () => {
    let injectedSlowFrame = false;
    const run = runFireworks({
      quality: HIGH_QUALITY,
      randomSource: () => 0,
      frameMs: (_index, _wall, lastDebug) => {
        if (!injectedSlowFrame && lastDebug?.finaleSpawned) {
          const remaining = lastDebug.finaleSparkEndsAt - lastDebug.elapsed;
          if (remaining > 788 && remaining <= 816) {
            injectedSlowFrame = true;
            return 120;
          }
        }
        return 1000 / 60;
      },
    });
    expect(injectedSlowFrame).toBe(true);
    expect(run.done).toBe(1);
    const cueFrame = (name) => run.frames.find((frame) => frame.cues.some((cue) => cue.cue === name));
    const fadeFrame = cueFrame(FIREWORK_CRACKLE_FADE_CUE);
    expect(fadeFrame).toBeDefined();
    // The late raw callback crossed the old fade deadline by wall time, but
    // the capped 64 ms paint step still leaves more than 700 ms of rendered
    // sparks. The fade cue must wait for a later painted step, not fire early.
    expect(fadeFrame.debug.finaleSparkEndsAt - fadeFrame.elapsed).toBeLessThanOrEqual(
      WILLOW_CRACKLE_FADE_MS + 2,
    );
  }, 30000);

  it('freezes finale diagnostics once the rendered sparks end', () => {
    const run = runFireworks({ quality: HIGH_QUALITY, randomSource: () => 0 });
    expect(run.done).toBe(1);
    const lateFrames = run.frames.filter(
      (frame) => frame.debug && frame.elapsed >= CELEBRATION_MS - 400,
    );
    expect(lateFrames.length).toBeGreaterThan(1);
    expect(new Set(lateFrames.map((frame) => frame.debug.finaleSparkEndsAt)).size).toBe(1);
    const finalDebug = run.frames.at(-1).debug;
    expect(finalDebug.finaleSparkEndsAt).toBeLessThanOrEqual(CELEBRATION_MS - 400);
    expect(finalDebug.finaleCrackleStopAt).toBeLessThanOrEqual(CELEBRATION_MS - 400);
    expect(finalDebug.finaleCrackleFadeDispatchedAt).toBeGreaterThan(0);
    expect(finalDebug.finaleCrackleFadeDispatchedAt).toBe(finalDebug.finaleCrackleFadeAt);
    expect(finalDebug.finaleCrackleStopDispatchedAt).toBeGreaterThan(0);
    expect(finalDebug.finaleCrackleStopDispatchedAt).toBe(finalDebug.finaleCrackleStopAt);
  }, 30000);

  it('never lets still-burning opening bursts suppress the finale shells', () => {
    // A late opening burst can still be alive when the finale opens. Even with
    // that overlap, the four finale shells and their golden rain must all spawn
    // and put the dominant gold-and-white bloom on screen.
    const timing = getFireworkFinaleTiming(CELEBRATION_MS);
    const run = runFireworks({ randomSource: () => 0.9 });
    expect(run.done).toBe(1);
    const finaleFrames = run.frames.filter(
      (frame) => frame.summary && frame.elapsed >= timing.finaleAtMs + 200,
    );
    const maxBy = (list, getter) => list.reduce((max, item) => Math.max(max, getter(item)), 0);
    expect(maxBy(finaleFrames, (frame) => frame.summary.far.gold)).toBeGreaterThan(15000);
    expect(maxBy(finaleFrames, (frame) => frame.summary.far.strong)).toBeGreaterThan(1500);
    expect(maxBy(finaleFrames, (frame) => frame.summary.far.white)).toBeGreaterThan(2500);
    expect(maxBy(finaleFrames, (frame) => frame.summary.near.gold)).toBeGreaterThan(10000);
    expect(maxBy(finaleFrames, (frame) => frame.summary.near.strong)).toBeGreaterThan(1500);
    const goldFrames = finaleFrames.filter((frame) => frame.summary.far.gold > 10000);
    expect(goldFrames.length).toBeGreaterThan(3);
    // Leftover opening pops must not starve the foreground rain either: every
    // result-UI region still receives near-surface sparks during the finale.
    const sumBy = (list, getter) => list.reduce((sum, item) => sum + getter(item), 0);
    for (const region of Object.keys(REGION_TESTS)) {
      expect(
        sumBy(finaleFrames, (frame) => frame.summary.regions[region]),
        `foreground rain in ${region} with overlapping openings`,
      ).toBeGreaterThan(300);
    }
  }, 30000);

  it('keeps balanced tiers fully fed and constrained tiers inside their single-surface safeguard', () => {
    const timing = getFireworkFinaleTiming(CELEBRATION_MS);
    const maxBy = (list, getter) => list.reduce((max, item) => Math.max(max, getter(item)), 0);

    const balanced = runFireworks({ quality: BALANCED_QUALITY });
    expect(balanced.done).toBe(1);
    expect(balanced.engine.hasForeground).toBe(true);
    for (const frame of balanced.frames) {
      expect(frame.debug?.farDropped ?? 0).toBe(0);
      expect(frame.debug?.nearDropped ?? 0).toBe(0);
    }
    const balancedFinale = balanced.frames.filter(
      (frame) => frame.summary && frame.elapsed >= timing.finaleAtMs + 200,
    );
    expect(maxBy(balancedFinale, (frame) => frame.summary.far.gold)).toBeGreaterThan(12000);
    expect(maxBy(balancedFinale, (frame) => frame.summary.near.gold)).toBeGreaterThan(10000);
    expect(maxBy(balancedFinale, (frame) => frame.summary.near.strong)).toBeGreaterThan(1500);
    expect(
      balanced.frames.some((frame) =>
        frame.cues.some((cue) => cue.cue === FIREWORK_CRACKLE_STOP_CUE),
      ),
    ).toBe(true);

    const constrained = runFireworks({ quality: CONSTRAINED_QUALITY });
    expect(constrained.done).toBe(1);
    expect(constrained.engine.hasForeground).toBe(false);
    // The single-surface 11k point ceiling remains the hard safeguard.
    expect(maxBy(constrained.frames, (frame) => frame.debug?.farCount ?? 0)).toBeLessThanOrEqual(
      11000,
    );
    expect(maxBy(constrained.frames, (frame) => frame.debug?.nearCount ?? 0)).toBe(0);
    const constrainedFinale = constrained.frames.filter(
      (frame) => frame.summary && frame.elapsed >= timing.finaleAtMs + 200,
    );
    expect(constrainedFinale.length).toBeGreaterThan(0);
    // Even under the cap, the flagship gold shell is the first layer kept.
    expect(maxBy(constrainedFinale, (frame) => frame.summary.far.gold)).toBeGreaterThan(2000);
    const constrainedCues = constrained.cues.map((entry) => entry.cue);
    expect(constrainedCues).toContain('finale-boom');
    expect(constrainedCues).toContain(FIREWORK_CRACKLE_FADE_CUE);
    expect(constrainedCues).toContain(FIREWORK_CRACKLE_STOP_CUE);
  }, 30000);
});

function runElapsed(run) {
  return run.frames.at(-1)?.elapsed ?? 0;
}
