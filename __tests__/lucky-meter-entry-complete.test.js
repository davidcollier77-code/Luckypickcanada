import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * The complete-experience warm-up.
 *
 * These tests prove that the entry preparation can wait for real work inside a
 * chunk (the finale's display face), and that an unavailable warm-up reports
 * skipped rather than ready. No test creates a real GPU context: the
 * celebration's shader programs compile in the engine's own context at Start,
 * because a temporary surface cannot remove that compile.
 */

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
    load: load ?? vi.fn(() => Promise.resolve([{}])),
  };
}

describe('module resources with extra warm-up', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('awaits prepareForExperience before the resource is ready', async () => {
    chunks.load.mockReset();
    const { prepareModuleResource } = await loadAdapter();
    const order = [];
    let release;
    chunks.load.mockResolvedValue({
      prepareForExperience: () => {
        order.push('warm-start');
        return new Promise((resolve) => {
          release = () => resolve({ ready: true, reason: 'loaded' });
        });
      },
    });

    const state = [];
    const pending = prepareModuleResource(
      { chunk: 'sparkFont' },
      { report: (next) => state.push(next), priority: 'critical' },
    );
    await Promise.resolve();
    expect(order).toEqual(['warm-start']);

    release();
    const result = await pending;
    expect(result.warm).toEqual({ ready: true, reason: 'loaded' });
    // FETCHED -> INITIALIZED, and the caller only receives the result after the
    // warm-up resolves.
    expect(state).toEqual(['fetched', 'initialized']);
  });

  it('reports skipped when the warm-up cannot run', async () => {
    chunks.load.mockReset();
    const { prepareModuleResource } = await loadAdapter();
    chunks.load.mockResolvedValue({
      prepareForExperience: () => ({ skipped: true, reason: 'load-failed' }),
    });
    const result = await prepareModuleResource(
      { chunk: 'sparkFont' },
      { report: () => {}, priority: 'critical' },
    );
    expect(result).toEqual({ skipped: true, reason: 'load-failed' });
  });

  it('keeps plain engine chunks ready without extra work', async () => {
    chunks.load.mockReset();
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

  it('reports an empty face set as skipped', async () => {
    const { warmSparkFont } = await import('../app/lib/lucky-meter/font-readiness.js');
    const fonts = fakeFonts({ load: () => Promise.resolve([]) });
    await expect(warmSparkFont({ fonts, family: 'Face One' })).resolves.toEqual({
      skipped: true,
      reason: 'no-matching-face',
    });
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
