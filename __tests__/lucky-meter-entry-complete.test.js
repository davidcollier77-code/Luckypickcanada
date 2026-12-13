import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The complete-experience warm-up.
 *
 * These tests prove that the entry preparation can wait for real work inside a
 * chunk (shader programs, the Spark face), that an unavailable warm-up reports
 * skipped rather than ready, and that the celebration warm-up stays off when
 * the device cannot afford it. No test creates a real GPU context.
 */

const engine = vi.hoisted(() => ({
  warm: vi.fn(() => ({ surfaces: 1 })),
}));

vi.mock('../components/cosmic-event-engine.js', () => ({
  warmCosmicEventPrograms: engine.warm,
}));

const plan = vi.hoisted(() => ({ current: null }));
const reduce = vi.hoisted(() => ({ value: false }));

vi.mock('../app/lib/adaptive-performance.js', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, getAdaptivePlan: () => plan.current };
});

vi.mock('../app/lib/graphics-capabilities.js', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, prefersReducedMotion: () => reduce.value };
});

const chunks = vi.hoisted(() => ({ load: vi.fn() }));

vi.mock('../app/lib/graphics/engine-chunks.js', () => ({
  loadEngineChunk: chunks.load,
}));

async function loadAdapter() {
  vi.resetModules();
  return import('../app/lib/graphics/adapters.js');
}

function fakeFonts({ load } = {}) {
  return {
    check: vi.fn(() => false),
    load: load ?? vi.fn(() => Promise.resolve([])),
  };
}

describe('module resources with extra warm-up', () => {
  beforeEach(() => {
    plan.current = { tier: 'high', prefetch: 'full', audioPreload: 'eager', saveData: false };
    reduce.value = false;
    engine.warm.mockClear();
    chunks.load.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('awaits prepareForExperience before the resource is ready', async () => {
    const { prepareModuleResource } = await loadAdapter();
    const order = [];
    let release;
    chunks.load.mockResolvedValue({
      prepareForExperience: () => {
        order.push('warm-start');
        return new Promise((resolve) => {
          release = () => resolve({ surfaces: 1 });
        });
      },
    });

    const state = [];
    const pending = prepareModuleResource(
      { chunk: 'celebrationWarm' },
      { report: (next) => state.push(next), priority: 'critical' },
    );
    await Promise.resolve();
    expect(order).toEqual(['warm-start']);

    release();
    const result = await pending;
    expect(result.warm).toEqual({ surfaces: 1 });
    // FETCHED -> INITIALIZED, and the caller only receives the result after the
    // warm-up resolves.
    expect(state).toEqual(['fetched', 'initialized']);
  });

  it('reports skipped when the warm-up cannot run', async () => {
    const { prepareModuleResource } = await loadAdapter();
    chunks.load.mockResolvedValue({
      prepareForExperience: () => ({ skipped: true, reason: 'constrained-device' }),
    });
    const result = await prepareModuleResource(
      { chunk: 'celebrationWarm' },
      { report: () => {}, priority: 'critical' },
    );
    expect(result).toEqual({ skipped: true, reason: 'constrained-device' });
  });

  it('keeps plain engine chunks ready without extra work', async () => {
    const { prepareModuleResource } = await loadAdapter();
    chunks.load.mockResolvedValue({ default: {} });
    const result = await prepareModuleResource(
      { chunk: 'three' },
      { report: () => {}, priority: 'critical' },
    );
    expect(result.chunk).toBe('three');
    expect(result.warm).toBeUndefined();
  });
});

describe('celebration program warm-up policy', () => {
  beforeEach(() => {
    plan.current = { tier: 'high', prefetch: 'full', audioPreload: 'eager', saveData: false };
    reduce.value = false;
    engine.warm.mockClear();
  });

  async function loadWarmup() {
    vi.resetModules();
    return import('../app/lib/lucky-meter/celebration-warmup.js');
  }

  it('compiles the shared programs on a capable device', async () => {
    const warmup = await loadWarmup();
    expect(warmup.prepareForExperience()).toEqual({ surfaces: 1 });
    expect(engine.warm).toHaveBeenCalledTimes(1);
  });

  it('skips a constrained tier, Save-Data and a no-prefetch plan', async () => {
    const warmup = await loadWarmup();
    for (const next of [
      { tier: 'constrained', prefetch: 'full', audioPreload: 'intent' },
      { tier: 'high', prefetch: 'full', audioPreload: 'eager', saveData: true },
      { tier: 'high', prefetch: 'none', audioPreload: 'eager' },
    ]) {
      plan.current = next;
      expect(warmup.prepareForExperience()).toEqual({
        skipped: true,
        reason: 'constrained-device',
      });
    }
    expect(engine.warm).not.toHaveBeenCalled();
  });

  it('skips reduced motion, which never creates the engine', async () => {
    reduce.value = true;
    const warmup = await loadWarmup();
    expect(warmup.prepareForExperience()).toEqual({ skipped: true, reason: 'reduced-motion' });
    expect(engine.warm).not.toHaveBeenCalled();
  });
});

describe('Spark face warm-up', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('loads the italic cut and reports ready', async () => {
    const { warmSparkFont } = await import('../app/lib/lucky-meter/font-readiness.js');
    const fonts = fakeFonts();
    await expect(warmSparkFont({ fonts, family: 'Face One' })).resolves.toEqual({
      ready: true,
      reason: 'loaded',
    });
    expect(fonts.load).toHaveBeenCalledWith('italic 600 16px "Face One"');
  });

  it('is already ready when the face is present', async () => {
    const { warmSparkFont } = await import('../app/lib/lucky-meter/font-readiness.js');
    const fonts = fakeFonts();
    fonts.check.mockReturnValue(true);
    await expect(warmSparkFont({ fonts, family: 'Face One' })).resolves.toEqual({
      ready: true,
      reason: 'already-loaded',
    });
    expect(fonts.load).not.toHaveBeenCalled();
  });

  it('never rejects, and never claims a face it did not load', async () => {
    const { warmSparkFont } = await import('../app/lib/lucky-meter/font-readiness.js');
    await expect(
      warmSparkFont({ fonts: fakeFonts({ load: () => Promise.reject(new Error('blocked')) }) }),
    ).resolves.toEqual({ skipped: true, reason: 'load-failed' });
    await expect(warmSparkFont({ fonts: null })).resolves.toEqual({
      skipped: true,
      reason: 'unsupported',
    });
  });

  it('bounds the wait', async () => {
    vi.useFakeTimers();
    const { warmSparkFont } = await import('../app/lib/lucky-meter/font-readiness.js');
    const pending = warmSparkFont({
      fonts: fakeFonts({ load: () => new Promise(() => {}) }),
      timeoutMs: 50,
    });
    await vi.advanceTimersByTimeAsync(60);
    await expect(pending).resolves.toEqual({ skipped: true, reason: 'timeout' });
  });

  it('resolves the real Next.js family, not the literal display name', async () => {
    const { firstFontFamily, resolveSparkFontFamily } = await import(
      '../app/lib/lucky-meter/font-readiness.js'
    );
    // `next/font` exposes a generated family through the CSS variable; the
    // literal "Playfair Display" is only a fallback in the stack.
    expect(firstFontFamily("'__Playfair_Display_abc', '__Playfair_Display_Fallback'")).toBe(
      '__Playfair_Display_abc',
    );
    expect(firstFontFamily('')).toBe('Playfair Display');
    expect(resolveSparkFontFamily({ root: null })).toBe('Playfair Display');
  });
});
