import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let hub;

async function loadHub() {
  vi.resetModules();
  hub = await import('../app/lib/resource-readiness.js');
  hub.resetResourceReadiness();
  return hub;
}

async function flushMicrotasks() {
  for (let index = 0; index < 10; index += 1) {
    await Promise.resolve();
  }
}

beforeEach(async () => {
  await loadHub();
});

afterEach(() => {
  hub.resetResourceReadiness();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('single-resource preparation', () => {
  it('requests only the named resource and returns its prepared payload', async () => {
    const calls = [];
    hub.registerResourceAdapter('image', async (resource) => {
      calls.push(resource.url);
      return { image: { src: resource.url } };
    });
    hub.registerExperienceResources({
      id: 'meter',
      version: 1,
      resources: [
        { id: 'artwork', kind: 'image', url: '/assets/artwork.avif' },
        { id: 'sky', kind: 'image', url: '/images/sky.avif' },
      ],
    });

    const entry = await hub.prepareResource('meter', 'artwork');

    expect(calls).toEqual(['/assets/artwork.avif']);
    expect(entry.state).toBe('ready');
    expect(hub.getPreparedResourceResult('meter', 'artwork')).toEqual({
      image: { src: '/assets/artwork.avif' },
    });
    expect(hub.getPreparedResourceResult('meter', 'sky')).toBeNull();
  });

  it('returns null for an unknown experience or resource', async () => {
    expect(await hub.prepareResource('missing', 'artwork')).toBeNull();
    hub.registerExperienceResources({
      id: 'meter',
      version: 1,
      resources: [{ id: 'artwork', kind: 'image', url: '/assets/artwork.avif' }],
    });
    expect(await hub.prepareResource('meter', 'missing')).toBeNull();
    expect(hub.getPreparedResourceResult('meter', 'artwork')).toBeNull();
  });

  it('awaits an in-flight preparation instead of starting a second request', async () => {
    let resolveRequest;
    let calls = 0;
    hub.registerResourceAdapter('image', () => {
      calls += 1;
      return new Promise((resolve) => {
        resolveRequest = () => resolve({ image: { src: '/assets/artwork.avif' } });
      });
    });
    hub.registerExperienceResources({
      id: 'meter',
      version: 1,
      resources: [{ id: 'artwork', kind: 'image', url: '/assets/artwork.avif' }],
    });

    const started = hub.prepareResource('meter', 'artwork');
    await flushMicrotasks();
    const awaited = hub.whenPreparedResource('meter', 'artwork');
    await flushMicrotasks();
    expect(calls).toBe(1);
    expect(hub.getPreparedResourceResult('meter', 'artwork')).toBeNull();

    resolveRequest();
    await flushMicrotasks();

    expect(await started).toMatchObject({ state: 'ready' });
    expect(await awaited).toEqual({ image: { src: '/assets/artwork.avif' } });
  });

  it('resolves to null for a resource nobody requested', async () => {
    hub.registerExperienceResources({
      id: 'meter',
      version: 1,
      resources: [{ id: 'artwork', kind: 'image', url: '/assets/artwork.avif' }],
    });
    expect(await hub.whenPreparedResource('meter', 'artwork')).toBeNull();
  });

  it('keeps a leased payload while it is in use and releases it afterwards', async () => {
    const dispose = vi.fn();
    hub.registerResourceAdapter('texture', async () => ({ bitmap: { close: dispose }, dispose }));
    hub.registerExperienceResources({
      id: 'meter',
      version: 1,
      resources: [{ id: 'artwork', kind: 'texture', url: '/assets/artwork.avif' }],
    });

    const entry = await hub.prepareResource('meter', 'artwork');
    const release = hub.leasePreparedResource('meter', 'artwork');

    // The lease keeps the payload; a release cannot dispose it underneath the
    // renderer, so invalidation only retires the record.
    expect(hub.invalidatePreparedResource('meter', 'artwork', 'released')).toBe(false);
    expect(dispose).not.toHaveBeenCalled();
    expect(entry.state).toBe('ready');
    expect(hub.getPreparedResourceResult('meter', 'artwork')).not.toBeNull();

    release();
    expect(dispose).toHaveBeenCalledTimes(1);
    expect(hub.getPreparedResourceResult('meter', 'artwork')).toBeNull();
  });

  it('drops the experience snapshot when a prepared resource is invalidated', async () => {
    hub.registerResourceAdapter('audio', async () => ({ prepared: true }));
    hub.registerExperienceResources({
      id: 'meter',
      version: 1,
      resources: [{ id: 'meter-audio', kind: 'audio', prepare: async () => true }],
    });

    await hub.prepareResource('meter', 'meter-audio');
    expect(hub.isExperiencePrepared('meter')).toBe(false);

    await hub.prepareExperience('meter');
    expect(hub.isExperiencePrepared('meter')).toBe(true);

    hub.invalidatePreparedResource('meter', 'meter-audio', 'audio-released');
    expect(hub.isExperiencePrepared('meter')).toBe(false);
    expect(hub.getExperienceReadiness('meter')).toBeNull();
  });

  it('does not publish ready when a resource is released during preparation', async () => {
    let finishLoad;
    hub.registerResourceAdapter(
      'audio',
      () =>
        new Promise((resolve) => {
          finishLoad = () => resolve({ prepared: true });
        }),
    );
    hub.registerExperienceResources({
      id: 'meter',
      version: 1,
      resources: [{ id: 'meter-audio', kind: 'audio', prepare: async () => true }],
    });

    const preparation = hub.prepareExperience('meter');
    await flushMicrotasks();

    // The owner releases the set while the adapter is still loading.
    hub.invalidatePreparedResource('meter', 'meter-audio', 'audio-released');
    finishLoad();
    await flushMicrotasks();
    const snapshot = await preparation;

    // The late load must not resurrect a reusable READY snapshot.
    expect(snapshot.state).not.toBe('ready');
    expect(hub.isExperiencePrepared('meter')).toBe(false);
    expect(hub.getPreparedResourceResult('meter', 'meter-audio')).toBeNull();
  });
});

describe('texture adapter', () => {
  function stubFetch() {
    const blob = { type: 'image/avif' };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, blob: async () => blob })),
    );
    return blob;
  }

  it('decodes one flipped bitmap that a renderer can upload directly', async () => {
    const blob = stubFetch();
    const close = vi.fn();
    const bitmap = { width: 1400, height: 1400, close };
    const createBitmap = vi.fn(async () => bitmap);
    vi.stubGlobal('createImageBitmap', createBitmap);

    const { installGraphicsResourceAdapters } = await import(
      '../app/lib/graphics/adapters.js'
    );
    const uninstall = installGraphicsResourceAdapters();
    try {
      hub.registerExperienceResources({
        id: 'meter',
        version: 1,
        resources: [{ id: 'artwork', kind: 'texture', url: '/assets/artwork.avif' }],
      });

      const prepared = await hub.prepareResource('meter', 'artwork');
      expect(prepared.state).toBe('ready');
      expect(createBitmap).toHaveBeenCalledWith(blob, {
        imageOrientation: 'flipY',
        premultiplyAlpha: 'none',
      });
      expect(hub.getPreparedResourceResult('meter', 'artwork')).toEqual({
        bitmap,
        orientation: 'flip-y',
        dispose: expect.any(Function),
      });

      hub.getPreparedResourceResult('meter', 'artwork').dispose();
      expect(close).toHaveBeenCalledTimes(1);
    } finally {
      uninstall();
    }
  });

  it('falls back to a decoded image and reports its orientation', async () => {
    stubFetch();
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => {
        throw new TypeError('options unsupported');
      }),
    );
    const createObjectURL = vi.fn(() => 'blob:artwork');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      value: createObjectURL,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: revokeObjectURL,
      configurable: true,
      writable: true,
    });

    // jsdom's Image does not fetch a blob URL, so the stand-in resolves on src.
    vi.stubGlobal(
      'Image',
      class FakeImage {
        constructor() {
          this._src = '';
          this.onload = null;
          this.onerror = null;
          this._width = 1400;
        }

        set src(value) {
          this._src = value;
          queueMicrotask(() => this.onload?.());
        }

        get src() {
          return this._src;
        }

        get naturalWidth() {
          return this._width;
        }
      },
    );

    const { installGraphicsResourceAdapters } = await import(
      '../app/lib/graphics/adapters.js'
    );
    const uninstall = installGraphicsResourceAdapters();
    try {
      hub.registerExperienceResources({
        id: 'meter',
        version: 1,
        resources: [{ id: 'artwork', kind: 'texture', url: '/assets/artwork.avif' }],
      });

      const prepared = await hub.prepareResource('meter', 'artwork');
      expect(prepared.state).toBe('ready');
      expect(prepared.result.orientation).toBe('image-element');
      expect(prepared.result.image.src).toBe('blob:artwork');

      prepared.result.dispose();
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:artwork');
    } finally {
      uninstall();
    }
  });
});
