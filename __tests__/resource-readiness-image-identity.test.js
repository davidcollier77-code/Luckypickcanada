import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let hub;
const originalInnerWidth = Object.getOwnPropertyDescriptor(window, 'innerWidth');
const originalDpr = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');

async function loadHub() {
  vi.resetModules();
  hub = await import('../app/lib/resource-readiness.js');
  hub.resetResourceReadiness();
  return hub;
}

async function flushMicrotasks() {
  for (let index = 0; index < 8; index += 1) {
    await Promise.resolve();
  }
}

function useViewport(width, devicePixelRatio) {
  Object.defineProperty(window, 'innerWidth', { value: width, configurable: true });
  Object.defineProperty(window, 'devicePixelRatio', { value: devicePixelRatio, configurable: true });
}

function renderedImage(loadedSrc, naturalWidth = 1024) {
  const image = document.createElement('img');
  image.src = loadedSrc;
  Object.defineProperty(image, 'complete', { value: true, configurable: true });
  Object.defineProperty(image, 'naturalWidth', { value: naturalWidth, configurable: true });
  Object.defineProperty(image, 'currentSrc', { value: loadedSrc, configurable: true });
  document.body.appendChild(image);
  return image;
}

function renderedPicture(srcset, loadedSrc, naturalWidth = 309) {
  const picture = document.createElement('picture');
  const source = document.createElement('source');
  source.setAttribute('srcset', srcset);
  picture.appendChild(source);
  const image = document.createElement('img');
  image.src = loadedSrc;
  Object.defineProperty(image, 'complete', { value: true, configurable: true });
  Object.defineProperty(image, 'naturalWidth', {
    value: naturalWidth,
    configurable: true,
  });
  Object.defineProperty(image, 'currentSrc', {
    value: loadedSrc,
    configurable: true,
  });
  picture.appendChild(image);
  document.body.appendChild(picture);
  return image;
}

function registerImageExperience(id, image) {
  return hub.registerExperienceResources({
    id,
    version: 1,
    dependsOn: [],
    resources: [{ id: `${id}-image`, kind: 'image', ...image }],
  });
}

function trackImages() {
  const images = [];
  class FakeImage {
    constructor() {
      this.complete = false;
      this.naturalWidth = 0;
      images.push(this);
    }

    decode() {
      return Promise.resolve();
    }
  }
  vi.stubGlobal('Image', FakeImage);
  return images;
}

const RESPONSIVE_SKY = {
  url: '/images/lucky-meter-night-sky.avif',
  sizes: '100vw',
  srcset: [
    { url: '/images/lucky-meter-night-sky-640w.avif', width: 640 },
    { url: '/images/lucky-meter-night-sky-1024w.avif', width: 1024 },
    { url: '/images/lucky-meter-night-sky.avif', width: 1400 },
  ],
};

beforeEach(async () => {
  await loadHub();
});

afterEach(() => {
  document.body.innerHTML = '';
  hub.resetResourceReadiness();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  if (originalInnerWidth) Object.defineProperty(window, 'innerWidth', originalInnerWidth);
  if (originalDpr) Object.defineProperty(window, 'devicePixelRatio', originalDpr);
  delete window.matchMedia;
});

describe('imageIdentity', () => {
  it('ignores the width derivative but not the artwork, format or directory', () => {
    expect(hub.imageIdentity('/images/lucky-meter-night-sky-640w.avif')).toBe(
      '/images/lucky-meter-night-sky.avif',
    );
    expect(hub.imageIdentity('/images/lucky-meter-night-sky-1024w.avif')).toBe(
      '/images/lucky-meter-night-sky.avif',
    );
    expect(hub.imageIdentity('/assets/crystal-ball-pedestal-420w.avif?v=2')).toBe(
      '/assets/crystal-ball-pedestal.avif',
    );
    expect(hub.imageIdentity('/assets/crystal-ball-pedestal-716w.avif')).toBe(
      hub.imageIdentity('/assets/crystal-ball-pedestal-420w.avif'),
    );
    expect(hub.imageIdentity('/images/lucky-meter-night-sky-640w.webp')).not.toBe(
      hub.imageIdentity('/images/lucky-meter-night-sky-640w.avif'),
    );
    expect(hub.imageIdentity('/assets/crystal-ball-pedestal-420w.avif')).not.toBe(
      hub.imageIdentity('/images/crystal-ball-pedestal-420w.avif'),
    );
    expect(hub.imageIdentity('https://luckypickcanada.ca/images/lucky-meter-night-sky-1024w.avif')).toBe(
      '/images/lucky-meter-night-sky.avif',
    );
    expect(hub.imageIdentity('/images/sky-640w.avif')).toBe('/images/sky.avif');
    expect(hub.imageIdentity('/images/logo-2024.avif')).toBe('/images/logo-2024.avif');
    expect(hub.imageIdentity('')).toBeNull();
  });

  it('reads the declared width of a derivative', () => {
    expect(hub.imageVariantWidth('/images/lucky-meter-night-sky-640w.avif')).toBe(640);
    expect(hub.imageVariantWidth('/images/lucky-meter-night-sky-1024w.avif')).toBe(1024);
    expect(hub.imageVariantWidth('/images/lucky-meter-night-sky.avif')).toBeNull();
    expect(hub.imageVariantWidth('https://luckypickcanada.ca/x/sky-1400w.avif?v=2')).toBe(1400);
    expect(hub.imageVariantWidth('/images/logo-2024.avif')).toBeNull();
  });
});

describe('responsive image selection', () => {
  it('prepares the derivative a DPR-3 phone selects', async () => {
    useViewport(360, 3);
    const images = trackImages();
    registerImageExperience('lucky-meter', RESPONSIVE_SKY);

    const preparation = hub.prepareExperience('lucky-meter');
    await flushMicrotasks();

    expect(images).toHaveLength(1);
    expect(images[0].sizes).toBe('100vw');
    expect(images[0].srcset).toBe(
      '/images/lucky-meter-night-sky-640w.avif 640w, /images/lucky-meter-night-sky-1024w.avif 1024w, /images/lucky-meter-night-sky.avif 1400w',
    );
    expect(images[0].src).toBe('/images/lucky-meter-night-sky.avif');

    // The browser chose the 1400w file for this rendered box.
    images[0].naturalWidth = 1400;
    images[0].currentSrc = 'https://luckypickcanada.ca/images/lucky-meter-night-sky.avif';
    images[0].onload();
    await flushMicrotasks();

    const snapshot = await preparation;
    expect(snapshot.state).toBe('ready');
    expect(snapshot.resources[0].state).toBe('ready');
  });

  it('reuses the derivative the browser will select when it is already painted', async () => {
    useViewport(360, 3);
    const images = trackImages();
    // The page's `<picture>` already painted the file the phone needs.
    renderedImage('/images/lucky-meter-night-sky.avif', 1400);
    registerImageExperience('lucky-meter', RESPONSIVE_SKY);

    const snapshot = await hub.prepareExperience('lucky-meter');
    expect(images).toHaveLength(0);
    expect(snapshot.state).toBe('ready');
  });

  it('never reports a narrower derivative ready for a wider selection', async () => {
    useViewport(360, 3);
    const images = trackImages();
    // Only the 640w warm-up is present; the phone displays the 1400w file.
    renderedImage('/images/lucky-meter-night-sky-640w.avif', 640);
    registerImageExperience('lucky-meter', RESPONSIVE_SKY);

    const preparation = hub.prepareExperience('lucky-meter');
    await flushMicrotasks();

    expect(images).toHaveLength(1);
    images[0].naturalWidth = 1400;
    images[0].currentSrc = 'https://luckypickcanada.ca/images/lucky-meter-night-sky.avif';
    images[0].onload();
    await flushMicrotasks();
    await preparation;
  });

  it('records the browser currentSrc, so a later narrower request reuses it', async () => {
    useViewport(360, 3);
    const images = trackImages();
    registerImageExperience('first', RESPONSIVE_SKY);
    const first = hub.prepareExperience('first');
    await flushMicrotasks();

    images[0].naturalWidth = 1400;
    images[0].currentSrc = 'https://luckypickcanada.ca/images/lucky-meter-night-sky.avif';
    images[0].onload();
    await flushMicrotasks();
    await first;

    // A desktop-sized request is covered by the loaded 1400w file.
    useViewport(1024, 1);
    registerImageExperience('second', RESPONSIVE_SKY);
    const second = await hub.prepareExperience('second');
    expect(images).toHaveLength(1);
    expect(second.state).toBe('ready');
  });

  it('compares declared source pixels, not density-corrected naturalWidth', async () => {
    useViewport(400, 1);
    const images = trackImages();
    // A 716w source file painted in a 75vw slot reports naturalWidth 300. It
    // still covers the 420w requirement of the requested derivative.
    renderedImage('/assets/crystal-ball-pedestal-716w.avif', 300);
    registerImageExperience('crystal-ball', {
      url: '/assets/crystal-ball-pedestal-420w.avif',
    });

    const snapshot = await hub.prepareExperience('crystal-ball');

    expect(images).toHaveLength(0);
    expect(snapshot.state).toBe('ready');
  });

  it('reads a painted master file width from its picture srcset', async () => {
    useViewport(412, 1.75);
    const images = trackImages();
    // On a phone the 75vw slot paints the 716w master URL, which has no width
    // token; naturalWidth reports only the density-corrected slot width (309).
    // Its picture srcset still declares the true 716w source width.
    renderedPicture(
      '/assets/crystal-ball-pedestal-420w.avif 420w, /assets/crystal-ball-pedestal-576w.avif 576w, /assets/crystal-ball-pedestal.avif 716w',
      '/assets/crystal-ball-pedestal.avif',
      309,
    );
    registerImageExperience('crystal-ball', {
      url: '/assets/crystal-ball-pedestal-420w.avif',
    });

    const snapshot = await hub.prepareExperience('crystal-ball');

    expect(images).toHaveLength(0);
    expect(snapshot.state).toBe('ready');
  });

  it('accepts the painted 576w pedestal candidate for the 420w hub resource', async () => {
    useViewport(412, 1.75);
    const images = trackImages();
    // The DPR 1.75 portrait slot paints the 576w candidate while the hub's
    // registered fallback resource is the 420w derivative. Reading the picture
    // srcset width prevents a duplicate 420w request.
    renderedPicture(
      '/assets/crystal-ball-pedestal-420w.avif 420w, /assets/crystal-ball-pedestal-576w.avif 576w, /assets/crystal-ball-pedestal.avif 716w',
      '/assets/crystal-ball-pedestal-576w.avif',
      309,
    );
    registerImageExperience('crystal-ball', {
      url: '/assets/crystal-ball-pedestal-420w.avif',
    });

    const snapshot = await hub.prepareExperience('crystal-ball');

    expect(images).toHaveLength(0);
    expect(snapshot.state).toBe('ready');
  });

  it('re-prepares the sky after the viewport asks for a wider derivative', async () => {
    useViewport(600, 1);
    const images = trackImages();
    registerImageExperience('lucky-meter', RESPONSIVE_SKY);

    const first = hub.prepareExperience('lucky-meter');
    await flushMicrotasks();
    images[0].naturalWidth = 640;
    images[0].currentSrc = 'https://luckypickcanada.ca/images/lucky-meter-night-sky-640w.avif';
    images[0].onload();
    await flushMicrotasks();
    expect((await first).state).toBe('ready');
    expect(images).toHaveLength(1);

    // The cached READY snapshot and the cached 640w record are both too narrow
    // for 1100 CSS px at DPR 1, so the hub must prepare the 1400w file again.
    useViewport(1100, 1);
    const second = hub.prepareExperience('lucky-meter');
    await flushMicrotasks();
    expect(images).toHaveLength(2);
    // The superseded 640w Image was disposed, not merely dropped from the map.
    expect(images[0].src).toBe('');
    images[1].naturalWidth = 1400;
    images[1].currentSrc = 'https://luckypickcanada.ca/images/lucky-meter-night-sky.avif';
    images[1].onload();
    await flushMicrotasks();
    expect((await second).state).toBe('ready');
  });
});

describe('art-directed image selection', () => {
  const WIDE_SKY = {
    ...RESPONSIVE_SKY,
    artDirection: {
      media: '(min-width: 1024px) and (min-aspect-ratio: 1400/975)',
      url: '/images/lucky-meter-night-sky-wide.avif',
      sizes: '100vw',
      srcset: [
        { url: '/images/lucky-meter-night-sky-wide-1024w.avif', width: 1024 },
        { url: '/images/lucky-meter-night-sky-wide.avif', width: 1400 },
      ],
      bytes: 91_430,
    },
  };

  function useMedia(matches) {
    window.matchMedia = vi.fn((query) => ({ media: query, matches }));
  }

  it('prepares the wide crop after a rotation away from the portrait set', async () => {
    useMedia(false);
    useViewport(820, 2);
    const images = trackImages();
    registerImageExperience('lucky-meter', WIDE_SKY);

    const portrait = hub.prepareExperience('lucky-meter');
    await flushMicrotasks();
    expect(images).toHaveLength(1);
    expect(images[0].src).toBe('/images/lucky-meter-night-sky.avif');
    images[0].naturalWidth = 1400;
    images[0].currentSrc = 'https://luckypickcanada.ca/images/lucky-meter-night-sky.avif';
    images[0].onload();
    await flushMicrotasks();
    expect((await portrait).state).toBe('ready');

    // Landscape now selects the wide crop at the same 1400w width, so the ready
    // portrait record must not satisfy the selection.
    useMedia(true);
    useViewport(1180, 2);
    const wide = hub.prepareExperience('lucky-meter');
    await flushMicrotasks();

    expect(images).toHaveLength(2);
    expect(images[1].srcset).toContain('/images/lucky-meter-night-sky-wide.avif 1400w');
    images[1].naturalWidth = 1400;
    images[1].currentSrc = 'https://luckypickcanada.ca/images/lucky-meter-night-sky-wide.avif';
    images[1].onload();
    await flushMicrotasks();
    expect((await wide).state).toBe('ready');
  });

  it('prepares the portrait set after a rotation back from the wide crop', async () => {
    useMedia(true);
    useViewport(1180, 2);
    const images = trackImages();
    registerImageExperience('lucky-meter', WIDE_SKY);

    const wide = hub.prepareExperience('lucky-meter');
    await flushMicrotasks();
    expect(images).toHaveLength(1);
    images[0].naturalWidth = 1400;
    images[0].currentSrc = 'https://luckypickcanada.ca/images/lucky-meter-night-sky-wide.avif';
    images[0].onload();
    await flushMicrotasks();
    expect((await wide).state).toBe('ready');

    useMedia(false);
    useViewport(820, 2);
    const portrait = hub.prepareExperience('lucky-meter');
    await flushMicrotasks();

    expect(images).toHaveLength(2);
    expect(images[1].srcset).toContain('/images/lucky-meter-night-sky.avif 1400w');
    images[1].naturalWidth = 1400;
    images[1].currentSrc = 'https://luckypickcanada.ca/images/lucky-meter-night-sky.avif';
    images[1].onload();
    await flushMicrotasks();
    expect((await portrait).state).toBe('ready');
  });

  it('reuses a ready record within the same crop family', async () => {
    useMedia(true);
    useViewport(1180, 2);
    const images = trackImages();
    registerImageExperience('lucky-meter', WIDE_SKY);

    const first = hub.prepareExperience('lucky-meter');
    await flushMicrotasks();
    images[0].naturalWidth = 1400;
    images[0].currentSrc = 'https://luckypickcanada.ca/images/lucky-meter-night-sky-wide.avif';
    images[0].onload();
    await flushMicrotasks();
    expect((await first).state).toBe('ready');

    // A wider landscape window still selects 1400w, so the record is reused.
    useViewport(1440, 2);
    const second = await hub.prepareExperience('lucky-meter');
    expect(images).toHaveLength(1);
    expect(second.state).toBe('ready');
  });
});

describe('derivative reuse', () => {
  it('does not request another width when the page has already loaded a wider one', async () => {
    const images = trackImages();
    renderedImage('https://luckypickcanada.ca/images/lucky-meter-night-sky-1024w.avif', 1024);
    registerImageExperience('lucky-meter', {
      url: '/images/lucky-meter-night-sky-640w.avif',
    });

    const snapshot = await hub.prepareExperience('lucky-meter');
    await flushMicrotasks();

    expect(images).toHaveLength(0);
    expect(snapshot.state).toBe('ready');
    expect(snapshot.resources[0].state).toBe('ready');
  });

  it('still requests an image the page has not loaded', async () => {
    const images = trackImages();
    renderedImage('/images/some-other-artwork-1024w.avif', 1024);
    registerImageExperience('crystal-ball', {
      url: '/assets/crystal-ball-pedestal-420w.avif',
    });

    const preparation = hub.prepareExperience('crystal-ball');
    await flushMicrotasks();

    expect(images).toHaveLength(1);
    expect(images[0].src).toBe('/assets/crystal-ball-pedestal-420w.avif');

    images[0].onload();
    await flushMicrotasks();
    expect((await preparation).state).toBe('ready');
  });

  it('does not reuse a narrower hub-loaded derivative for a wider request', async () => {
    const images = trackImages();
    registerImageExperience('first', { url: '/images/lucky-meter-night-sky-640w.avif' });
    const first = hub.prepareExperience('first');
    await flushMicrotasks();
    images[0].naturalWidth = 640;
    images[0].onload();
    await flushMicrotasks();
    await first;

    registerImageExperience('second', { url: '/images/lucky-meter-night-sky-1024w.avif' });
    const preparation = hub.prepareExperience('second');
    await flushMicrotasks();

    expect(images).toHaveLength(2);
    images[1].naturalWidth = 1024;
    images[1].onload();
    await flushMicrotasks();
    expect((await preparation).state).toBe('ready');
  });

  it('reuses a width the browser loaded according to resource timing', async () => {
    const images = trackImages();
    vi.spyOn(performance, 'getEntriesByType').mockImplementation((type) =>
      type === 'resource'
        ? [
            {
              name: 'https://luckypickcanada.ca/assets/crystal-ball-pedestal-716w.avif',
              initiatorType: 'img',
              transferSize: 84_000,
              encodedBodySize: 83_000,
              decodedBodySize: 0,
            },
          ]
        : [],
    );

    registerImageExperience('crystal-ball', {
      url: '/assets/crystal-ball-pedestal-420w.avif',
    });

    const snapshot = await hub.prepareExperience('crystal-ball');
    expect(images).toHaveLength(0);
    expect(snapshot.state).toBe('ready');
    expect(snapshot.resources[0].state).toBe('ready');
  });

  it('ignores resource entries that delivered no bytes', async () => {
    const images = trackImages();
    vi.spyOn(performance, 'getEntriesByType').mockImplementation((type) =>
      type === 'resource'
        ? [{ name: '/assets/crystal-ball-pedestal-716w.avif', transferSize: 0, encodedBodySize: 0 }]
        : [],
    );

    registerImageExperience('crystal-ball', {
      url: '/assets/crystal-ball-pedestal-420w.avif',
    });
    const preparation = hub.prepareExperience('crystal-ball');
    await flushMicrotasks();

    expect(images).toHaveLength(1);
    images[0].onload();
    await flushMicrotasks();
    await preparation;
  });

  it('requires an exact file when the required width is unknown', async () => {
    const images = trackImages();
    renderedImage('/assets/reference-artwork-1024w.avif', 1024);
    registerImageExperience('map', { url: '/assets/reference-artwork.avif' });

    const preparation = hub.prepareExperience('map');
    await flushMicrotasks();
    expect(images).toHaveLength(1);
    images[0].onload();
    await flushMicrotasks();
    await preparation;
  });

  it('forgets hub-loaded derivatives when the hub is reset', async () => {
    const images = trackImages();

    registerImageExperience('first', { url: '/images/lucky-meter-night-sky-640w.avif' });
    const first = hub.prepareExperience('first');
    await flushMicrotasks();
    images[0].onload();
    await flushMicrotasks();
    await first;

    hub.resetResourceReadiness();
    registerImageExperience('second', { url: '/images/lucky-meter-night-sky-1024w.avif' });
    const preparation = hub.prepareExperience('second');
    await flushMicrotasks();

    expect(images).toHaveLength(2);
    images[1].onload();
    await flushMicrotasks();
    await preparation;
  });
});
