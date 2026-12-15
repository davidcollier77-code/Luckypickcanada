import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { watchSurfaceDensity } from '../app/lib/graphics/surface-density.js';

/**
 * The watcher exists for the one case a content-box ResizeObserver cannot see:
 * the effective display density changes while the canvas CSS box stays the
 * same. These tests pin every signal, the re-armed resolution query and the
 * cleanup contract without a GPU or a real monitor.
 */

const originalDpr = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');
const originalMatchMedia = window.matchMedia;

let stops = [];

function setDpr(value) {
  Object.defineProperty(window, 'devicePixelRatio', { configurable: true, value });
}

function createTarget() {
  return document.createElement('canvas');
}

function installMediaQuery() {
  const queries = [];
  const handlers = new Map();

  window.matchMedia = vi.fn((query) => {
    const mql = {
      media: query,
      matches: false,
      addEventListener: (type, handler) => {
        if (type === 'change') handlers.set(mql, handler);
      },
      removeEventListener: (type, handler) => {
        if (handlers.get(mql) === handler) handlers.delete(mql);
      },
    };
    queries.push(mql);
    return mql;
  });

  return {
    queries,
    handlerCount: () => handlers.size,
    fire() {
      const mql = queries[queries.length - 1];
      const handler = mql ? handlers.get(mql) : null;
      handler?.();
    },
  };
}

function watch(options) {
  const stop = watchSurfaceDensity(options);
  stops.push(stop);
  return stop;
}

beforeEach(() => {
  setDpr(1);
  stops = [];
});

afterEach(() => {
  for (const stop of stops) stop();
  stops = [];
  if (originalMatchMedia) window.matchMedia = originalMatchMedia;
  else delete window.matchMedia;
  if (originalDpr) Object.defineProperty(window, 'devicePixelRatio', originalDpr);
  else delete window.devicePixelRatio;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('watchSurfaceDensity', () => {
  it('measures on a window resize', () => {
    installMediaQuery();
    const onMeasure = vi.fn();
    watch({ target: createTarget(), onMeasure });

    window.dispatchEvent(new Event('resize'));

    expect(onMeasure).toHaveBeenCalledTimes(1);
  });

  it('re-arms the resolution query after every ratio change', () => {
    const media = installMediaQuery();
    const onMeasure = vi.fn();
    watch({ target: createTarget(), onMeasure });

    expect(media.queries).toHaveLength(1);
    expect(media.queries[0].media).toBe('(resolution: 1dppx)');

    setDpr(2);
    media.fire();

    expect(onMeasure).toHaveBeenCalledTimes(1);
    expect(media.queries).toHaveLength(2);
    expect(media.queries[1].media).toBe('(resolution: 2dppx)');
    expect(media.handlerCount()).toBe(1);

    setDpr(3);
    media.fire();

    expect(onMeasure).toHaveBeenCalledTimes(2);
    expect(media.queries).toHaveLength(3);
    expect(media.queries[2].media).toBe('(resolution: 3dppx)');
  });

  it('measures on visibility, bfcache, fullscreen and orientation changes', () => {
    installMediaQuery();
    const onMeasure = vi.fn();
    watch({ target: createTarget(), onMeasure });

    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('pageshow'));
    document.dispatchEvent(new Event('fullscreenchange'));
    window.dispatchEvent(new Event('orientationchange'));

    expect(onMeasure).toHaveBeenCalledTimes(4);
  });

  it('checks the ratio on focus and pointerdown, and measures only on a change', () => {
    installMediaQuery();
    const onMeasure = vi.fn();
    watch({ target: createTarget(), onMeasure });

    window.dispatchEvent(new Event('focus'));
    window.dispatchEvent(new Event('pointerdown'));
    expect(onMeasure).not.toHaveBeenCalled();

    setDpr(2);
    window.dispatchEvent(new Event('pointerdown'));
    expect(onMeasure).toHaveBeenCalledTimes(1);
  });

  it('retries a skipped measurement on the next gesture even at the same ratio', () => {
    installMediaQuery();
    const onMeasure = vi
      .fn()
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    watch({ target: createTarget(), onMeasure });

    setDpr(2);
    window.dispatchEvent(new Event('resize'));
    expect(onMeasure).toHaveBeenCalledTimes(1);

    window.dispatchEvent(new Event('pointerdown'));
    expect(onMeasure).toHaveBeenCalledTimes(2);

    window.dispatchEvent(new Event('pointerdown'));
    expect(onMeasure).toHaveBeenCalledTimes(2);
  });

  it('keeps the content-box observer when the device-pixel box is unsupported', () => {
    const observers = [];
    class FakeResizeObserver {
      constructor(callback) {
        this.callback = callback;
        this.disconnected = false;
        observers.push(this);
      }
      observe(_target, options) {
        if (options?.box === 'device-pixel-content-box') {
          throw new TypeError('device-pixel-content-box is not supported');
        }
      }
      disconnect() {
        this.disconnected = true;
      }
    }
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    installMediaQuery();

    const target = createTarget();
    const onMeasure = vi.fn();
    watch({ target, onMeasure });

    expect(observers).toHaveLength(2);
    expect(observers[0].disconnected).toBe(true);
    observers[1].callback([]);

    expect(onMeasure).toHaveBeenCalledTimes(1);
  });

  it('watches the device-pixel box where it is supported', () => {
    const observers = [];
    class FakeResizeObserver {
      constructor(callback) {
        this.callback = callback;
        this.options = null;
        observers.push(this);
      }
      observe(_target, options) {
        this.options = options;
      }
      disconnect() {}
    }
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    installMediaQuery();

    const onMeasure = vi.fn();
    watch({ target: createTarget(), onMeasure });

    expect(observers).toHaveLength(2);
    expect(observers[0].options).toEqual({ box: 'device-pixel-content-box' });
    expect(observers[1].options).toBeUndefined();

    observers[0].callback([]);
    expect(onMeasure).toHaveBeenCalledTimes(1);
  });

  it('still measures without matchMedia or ResizeObserver', () => {
    window.matchMedia = undefined;
    vi.stubGlobal('ResizeObserver', undefined);
    const onMeasure = vi.fn();
    watch({ target: createTarget(), onMeasure });

    expect(() => window.dispatchEvent(new Event('resize'))).not.toThrow();
    expect(onMeasure).toHaveBeenCalledTimes(1);
  });

  it('removes every listener and observer on stop', () => {
    const observers = [];
    class FakeResizeObserver {
      constructor(callback) {
        this.callback = callback;
        this.disconnected = false;
        observers.push(this);
      }
      observe() {}
      disconnect() {
        this.disconnected = true;
      }
    }
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    const media = installMediaQuery();
    const onMeasure = vi.fn();
    const stop = watch({ target: createTarget(), onMeasure });

    stop();
    stop();

    window.dispatchEvent(new Event('resize'));
    window.dispatchEvent(new Event('pageshow'));
    document.dispatchEvent(new Event('visibilitychange'));
    document.dispatchEvent(new Event('fullscreenchange'));
    window.dispatchEvent(new Event('orientationchange'));
    setDpr(2);
    window.dispatchEvent(new Event('pointerdown'));
    media.fire();

    expect(onMeasure).not.toHaveBeenCalled();
    expect(observers.every((observer) => observer.disconnected)).toBe(true);
    expect(media.handlerCount()).toBe(0);
  });
});
