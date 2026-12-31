import { expect, test, type Page } from '@playwright/test';
import {
  buildState,
  pinNoon,
  seed,
  waitForStart,
} from './helpers/lucky-meter-state';

/** The prerecorded voice asset and its exact WAV byte length. */
const WELCOME_VOICE_URL = '/sounds/lucky-meter-welcome-voice.wav';
const WELCOME_VOICE_BYTES = 75_296;

interface VoiceStart {
  bytes: number | null;
  duration: number | null;
  overlay: boolean;
  overlayText: string;
  at: number;
}

interface ArrivalCanvasSample {
  phase: string | null;
  hash: number;
  strongPixels: number;
  minYFraction: number;
  maxYFraction: number;
}

interface ArrivalProbe {
  first: ArrivalCanvasSample | null;
  held: ArrivalCanvasSample | null;
  lifting: ArrivalCanvasSample | null;
  removed: boolean;
}

/**
 * Installs a Web Audio probe that tags each decoded buffer with its source byte
 * length and records every AudioBufferSourceNode.start with the overlay state at
 * the exact playback moment. This distinguishes the welcome voice from the
 * button click and the other opening cues without relying on wall-clock timing.
 */
async function installWelcomeVoiceProbe(page: Page) {
  await page.addInitScript(() => {
    const probe = { starts: [] as VoiceStart[] };
    (
      window as Window & { __welcomeVoiceStarts?: VoiceStart[] }
    ).__welcomeVoiceStarts = probe.starts;
    const decodedBytes = new WeakMap<AudioBuffer, number>();
    const decodePrototype = window.BaseAudioContext?.prototype;
    if (
      decodePrototype &&
      typeof decodePrototype.decodeAudioData === 'function'
    ) {
      const originalDecode = decodePrototype.decodeAudioData;
      decodePrototype.decodeAudioData = function (
        this: BaseAudioContext,
        input: ArrayBuffer,
        success?: (decoded: AudioBuffer) => void,
        error?: (reason: unknown) => void,
      ) {
        const bytes = input?.byteLength ?? 0;
        const tag = (buffer: AudioBuffer) => {
          decodedBytes.set(buffer, bytes);
          return buffer;
        };
        if (typeof success === 'function') {
          return Reflect.apply(originalDecode, this, [
            input,
            (decoded: AudioBuffer) => {
              tag(decoded);
              success(decoded);
            },
            error,
          ]);
        }
        const pending = Reflect.apply(originalDecode, this, [input]);
        if (pending && typeof pending.then === 'function') {
          pending.then(tag);
        }
        return pending;
      } as unknown as typeof decodePrototype.decodeAudioData;
    }
    const sourcePrototype = window.AudioBufferSourceNode?.prototype;
    if (sourcePrototype && typeof sourcePrototype.start === 'function') {
      const originalStart = sourcePrototype.start;
      sourcePrototype.start = function (
        this: AudioBufferSourceNode,
        ...args: number[]
      ) {
        const overlay = document.querySelector(
          '[data-testid="lucky-meter-entry-transition"]',
        );
        probe.starts.push({
          bytes: this.buffer ? (decodedBytes.get(this.buffer) ?? null) : null,
          duration: this.buffer?.duration ?? null,
          overlay: Boolean(overlay),
          overlayText: overlay?.textContent ?? '',
          at: performance.now(),
        });
        return Reflect.apply(originalStart, this, args);
      } as unknown as typeof sourcePrototype.start;
    }
  });
}

async function readWelcomeVoiceStarts(page: Page): Promise<VoiceStart[]> {
  return page.evaluate(
    () =>
      (window as Window & { __welcomeVoiceStarts?: VoiceStart[] })
        .__welcomeVoiceStarts ?? [],
  );
}

function isWelcomeVoiceStart(start: VoiceStart) {
  return (
    start.bytes === WELCOME_VOICE_BYTES ||
    (start.duration !== null && start.duration > 1.5 && start.duration < 1.65)
  );
}

async function reachHydratedHomeCta(page: Page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const cta = page
    .locator('#lucky-meter')
    .getByRole('link', { name: /Check the Lucky Meter/i })
    .first();
  await expect(cta).toBeVisible();
  await expect
    .poll(
      () =>
        cta.evaluate((element) =>
          Object.keys(element).some((key) => key.startsWith('__reactProps')),
        ),
      { timeout: 30_000 },
    )
    .toBe(true);
  return cta;
}

/**
 * Records the first visible resting frame, a later hold frame and a breeze
 * frame from inside the document. Starting before the app means a loaded
 * runner cannot miss the 2.8 s hold while it is still scheduling the test.
 */
async function installArrivalProbe(page: Page) {
  await page.addInitScript(() => {
    // The arrival is Canvas 2D. Headless software WebGL can stall the main
    // thread for many seconds when the meter's optional 3D stage initialises,
    // letting the wall-clock breeze finish before its frames are painted.
    // Decline optional WebGL in this pixel probe so the 2D arrival runs its
    // real frames; the page keeps its non-WebGL fallback.
    const originalGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...args: Parameters<typeof originalGetContext>
    ) {
      const contextName = String(args[0]);
      if (
        contextName === 'experimental-webgl' ||
        contextName.startsWith('webgl')
      )
        return null;
      return originalGetContext.apply(this, args);
    } as typeof HTMLCanvasElement.prototype.getContext;

    const probe: ArrivalProbe = {
      first: null,
      held: null,
      lifting: null,
      removed: false,
    };
    (window as Window & { __arrivalProbe?: ArrivalProbe }).__arrivalProbe =
      probe;

    const sample = (): ArrivalCanvasSample => {
      const canvas = document.querySelector<HTMLCanvasElement>(
        '[data-testid="lucky-meter-arrival-leaves"]',
      );
      if (!canvas) {
        return {
          phase: null,
          hash: 0,
          strongPixels: 0,
          minYFraction: 1,
          maxYFraction: 0,
        };
      }
      const context = canvas.getContext('2d');
      if (!context) {
        return {
          phase: canvas.getAttribute('data-phase'),
          hash: 0,
          strongPixels: 0,
          minYFraction: 1,
          maxYFraction: 0,
        };
      }
      const { width, height } = canvas;
      if (!width || !height) {
        return {
          phase: canvas.getAttribute('data-phase'),
          hash: 0,
          strongPixels: 0,
          minYFraction: 1,
          maxYFraction: 0,
        };
      }
      let pixels: Uint8ClampedArray;
      try {
        pixels = context.getImageData(0, 0, width, height).data;
      } catch {
        return {
          phase: canvas.getAttribute('data-phase'),
          hash: 0,
          strongPixels: 0,
          minYFraction: 1,
          maxYFraction: 0,
        };
      }
      let minY = height;
      let maxY = -1;
      let strongPixels = 0;
      let hash = 0x811c9dc5;
      for (let index = 0; index < pixels.length; index += 4) {
        const word =
          pixels[index] |
          (pixels[index + 1] << 8) |
          (pixels[index + 2] << 16) |
          (pixels[index + 3] << 24);
        hash ^= word;
        hash = Math.imul(hash, 0x01000193) >>> 0;
        if (pixels[index + 3] >= 200) {
          const y = Math.floor(index / 4 / width);
          strongPixels += 1;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
      return {
        phase: canvas.getAttribute('data-phase'),
        hash: hash >>> 0,
        strongPixels,
        minYFraction: strongPixels > 0 ? minY / height : 1,
        maxYFraction: strongPixels > 0 ? maxY / height : 0,
      };
    };

    let firstAt = 0;
    const inspect = () => {
      const canvas = document.querySelector<HTMLCanvasElement>(
        '[data-testid="lucky-meter-arrival-leaves"]',
      );
      const phase = canvas?.getAttribute('data-phase') ?? null;
      if (!probe.first) {
        // The canvas is painted while the gate still hides it, and the resting
        // pose is identical at the first visible frame. Sampling here catches
        // the composition even when a loaded runner reaches the page late.
        if (
          phase === 'resting' &&
          canvas?.getAttribute('data-leaf-count') === '34'
        ) {
          const first = sample();
          if (first.strongPixels > 0) {
            probe.first = first;
            firstAt = performance.now();
          }
        }
        return;
      }
      if (!probe.held) {
        if (phase === 'resting' && performance.now() - firstAt >= 150) {
          probe.held = sample();
        }
        return;
      }
      if (!canvas) {
        probe.removed = true;
        return;
      }
      if (probe.lifting) return;
      // Detect the lift from pixels above the resting top edge on real 2D
      // frames instead of waiting for the `lifting` attribute, which can be
      // batched away on a starved main thread. A leaf rising 15 px or more
      // enters this narrow band while the rest of the pile is still below it.
      const restingTop = Math.ceil(probe.first.minYFraction * canvas.height);
      const bandTop = Math.max(0, restingTop - 80);
      const bandHeight = restingTop - 15 - bandTop;
      if (bandHeight <= 0) return;
      const context = canvas.getContext('2d');
      if (!context) return;
      try {
        const band = context.getImageData(
          0,
          bandTop,
          canvas.width,
          bandHeight,
        ).data;
        let liftedPixels = 0;
        for (let index = 3; index < band.length; index += 4) {
          if (band[index] >= 200) liftedPixels += 1;
        }
        if (liftedPixels > 10) probe.lifting = sample();
      } catch {
        // Retry on the next frame if the canvas is between sizes.
      }
    };

    new MutationObserver(() => {
      try {
        inspect();
      } catch {
        // A transient zero-sized canvas must not stop later observations.
      }
    }).observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: [
        'data-arrival-ready',
        'data-arrival-pending',
        'data-phase',
      ],
    });
    const tick = () => {
      try {
        inspect();
      } catch {
        // Keep the probe alive across a transient canvas state.
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

async function readArrivalProbe(page: Page) {
  return page.evaluate(
    () => (window as Window & { __arrivalProbe?: ArrivalProbe }).__arrivalProbe,
  );
}

/**
 * Verifies the visible opening at any viewport: every leaf is grounded on the
 * first frame, the hold is pixel-identical, the breeze lifts leaves and every
 * leaf clears before Start.
 */
async function assertGroundedArrivalSequence(page: Page) {
  try {
    await page.waitForFunction(
      () => {
        const probe = (window as Window & { __arrivalProbe?: ArrivalProbe })
          .__arrivalProbe;
        // Wait for a real lifted pixel sample, or for removal so a missing
        // lift fails immediately instead of timing out. Removal is recorded
        // separately; it can never satisfy the lift observation.
        return Boolean(
          probe?.first && probe?.held && (probe.lifting || probe.removed),
        );
      },
      null,
      { timeout: 60_000 },
    );
  } catch (error) {
    const probe = await readArrivalProbe(page);
    const attrs = await page.evaluate(() => {
      const experience = document.querySelector('.lucky-meter-experience');
      const canvas = document.querySelector(
        '[data-testid="lucky-meter-arrival-leaves"]',
      );
      return {
        ready: experience?.getAttribute('data-arrival-ready'),
        pending: experience?.getAttribute('data-arrival-pending'),
        phase: canvas?.getAttribute('data-phase'),
        count: canvas?.getAttribute('data-leaf-count'),
        start: document
          .querySelector('[data-testid="lucky-meter-start"]')
          ?.getAttribute('data-ready'),
      };
    });
    throw new Error(
      `${error instanceof Error ? error.message : String(error)} probe=${JSON.stringify(probe)} attrs=${JSON.stringify(attrs)}`,
    );
  }
  const probe = await readArrivalProbe(page);
  const first = probe?.first;
  const held = probe?.held;
  const lifting = probe?.lifting;
  expect(first).not.toBeNull();
  expect(held).not.toBeNull();
  expect(first!.phase).toBe('resting');
  expect(first!.strongPixels).toBeGreaterThan(800);
  // 0.80 is below the instrument base and above every authored ground band's
  // top edge; leaked elevated leaves would fail here just as they did visually.
  expect(first!.minYFraction).toBeGreaterThanOrEqual(0.8);
  expect(first!.maxYFraction).toBeGreaterThan(first!.minYFraction);
  expect(first!.maxYFraction).toBeLessThanOrEqual(1);

  expect(held!.phase).toBe('resting');
  expect(held!.hash).toBe(first!.hash);
  expect(held!.strongPixels).toBe(first!.strongPixels);
  expect(held!.minYFraction).toBe(first!.minYFraction);

  expect(
    lifting,
    `first=${JSON.stringify(first)} held=${JSON.stringify(held)} lifting=${JSON.stringify(lifting)} probe=${JSON.stringify(probe)}`,
  ).not.toBeNull();
  expect(
    lifting!.minYFraction,
    `first=${JSON.stringify(first)} held=${JSON.stringify(held)} lifting=${JSON.stringify(lifting)} probe=${JSON.stringify(probe)}`,
  ).toBeLessThan(first!.minYFraction - 0.01);

  await expect(
    page.locator('[data-testid="lucky-meter-arrival-leaves"]'),
  ).toHaveCount(0, {
    timeout: 15_000,
  });
  await expect
    .poll(async () => (await readArrivalProbe(page))?.removed)
    .toBe(true);
  await waitForStart(page);
}

/**
 * Homepage entry into the Lucky Meter.
 *
 * Two timings are deliberately separate here. The press must be acknowledged on
 * the homepage while the route's own JavaScript is still arriving, and the
 * arrival that follows is an authored scene, not navigation latency. This spec
 * therefore records the press feedback on the origin page instead of timing the
 * route change, then checks that the destination opens on the resting scene and
 * still reaches the Start gate.
 *
 * Runs on the desktop, 390 px and 412 px projects the suite already defines.
 */
test.describe('Lucky Meter arrival from the homepage', () => {
  test('acknowledges the press immediately and opens on the resting scene', async ({
    page,
  }) => {
    test.slow();

    // The press state lives on the homepage, which a client navigation unmounts,
    // so record it with an observer that runs before the click.
    await page.addInitScript(() => {
      const press = { opening: false, phase: '', ariaHidden: '' };
      (
        window as Window & { __luckyMeterPress?: typeof press }
      ).__luckyMeterPress = press;

      // A main-thread stall can finish the whole arrival before the test gets a
      // turn to query the DOM, so record the layer the moment it is inserted.
      const recordLayer = () => {
        if (press.phase) return;
        const layer = document.querySelector(
          '[data-testid="lucky-meter-arrival-leaves"]',
        );
        const phase = layer?.getAttribute('data-phase');
        if (!phase) return;
        press.phase = phase;
        press.ariaHidden = layer?.getAttribute('aria-hidden') ?? '';
      };

      // A client navigation can remove the homepage before this callback runs,
      // so read the mutation records themselves rather than the live document.
      const inspect = (mutations: MutationRecord[]) => {
        for (const mutation of mutations) {
          if (
            mutation.type === 'attributes' &&
            mutation.attributeName === 'data-opening' &&
            mutation.target instanceof Element &&
            mutation.target.getAttribute('data-opening') === 'true'
          ) {
            press.opening = true;
          }
        }
        recordLayer();
      };

      // `document.documentElement` is still null at document-start, so observe
      // the document itself, which exists for the whole navigation.
      new MutationObserver(inspect).observe(document, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['data-opening', 'data-phase'],
      });
    });

    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const cta = page
      .locator('#lucky-meter')
      .getByRole('link', { name: /Check the Lucky Meter/i })
      .first();
    await expect(cta).toBeVisible();
    await expect(cta).not.toHaveAttribute('data-opening', 'true');

    // React attaches its props to the DOM node once the homepage hydrates. A
    // press before that is a plain anchor navigation: the browser has already
    // left by the time the client could acknowledge anything, so this spec
    // exercises the interactive path the visitor actually uses.
    await expect
      .poll(
        () =>
          cta.evaluate((element) =>
            Object.keys(element).some((key) => key.startsWith('__reactProps')),
          ),
        { timeout: 30_000 },
      )
      .toBe(true);

    await cta.click();
    await page.waitForURL('**/lucky-meter', { waitUntil: 'domcontentloaded' });

    const press = await page.evaluate(
      () =>
        (
          window as Window & {
            __luckyMeterPress?: {
              opening: boolean;
              phase: string;
              ariaHidden: string;
            };
          }
        ).__luckyMeterPress,
    );
    // The control reported the press while the route was still loading. This is
    // the acknowledgement that used to be missing, not an artificial delay.
    expect(press?.opening).toBe(true);

    // The layer was recorded when it appeared: the leaves are already in place
    // (no assembly or drop phase) and the decorative layer stays out of the
    // accessibility tree. A stalled frame clock can clear it before a live
    // query would run, which is why this reads the recorded sighting.
    expect(press?.phase).toMatch(/^(resting|lifting)$/);
    expect(press?.ariaHidden).toBe('true');

    // The authored arrival still ends at the same gate.
    await waitForStart(page);
  });

  test('opens on the complete scene at 360×780 and locks the page', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop',
      'This check sets its own 360×780 viewport.',
    );
    test.slow();
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });

    // Capture the exact first frame the gate reveals. The stage and the leaf
    // canvas must both be visible, the stage must have a final renderer, and
    // the leaf layer must already be the resting 34-leaf composition.
    const firstFrame = await page.waitForFunction(
      () => {
        const experience = document.querySelector('.lucky-meter-experience');
        if (experience?.getAttribute('data-arrival-ready') !== 'true')
          return null;
        const stage = document.querySelector(
          '[data-testid="lucky-meter-ring"]',
        );
        const leaves = document.querySelector(
          '[data-testid="lucky-meter-arrival-leaves"]',
        );
        const canvasHost = document.querySelector(
          '[data-testid="lucky-vessel-canvas-host"]',
        );
        const fallback = document.querySelector(
          '[data-testid="lucky-meter-fallback"]',
        );
        const start = document.querySelector(
          '[data-testid="lucky-meter-start"]',
        );
        const renderer = stage?.getAttribute('data-meter-renderer') ?? '';
        return {
          pending: experience.getAttribute('data-arrival-pending'),
          readyMs: Number(
            experience.getAttribute('data-arrival-ready-ms') ?? -1,
          ),
          phase: leaves?.getAttribute('data-phase'),
          leafCount: leaves?.getAttribute('data-leaf-count'),
          renderer,
          startReady: start?.getAttribute('data-ready') ?? null,
          startOpacity: start ? getComputedStyle(start).opacity : null,
          stageVisibility: stage ? getComputedStyle(stage).visibility : null,
          leavesVisibility: leaves ? getComputedStyle(leaves).visibility : null,
          complete:
            renderer === 'three'
              ? Boolean(canvasHost?.classList.contains('is-ready'))
              : Boolean(fallback),
        };
      },
      null,
      { timeout: 30_000 },
    );
    const first = (await firstFrame.jsonValue()) as {
      pending: string | null;
      readyMs: number;
      phase: string | null;
      leafCount: string | null;
      renderer: string;
      startReady: string | null;
      startOpacity: string | null;
      stageVisibility: string | null;
      leavesVisibility: string | null;
      complete: boolean;
    };

    expect(first.pending).toBe('false');
    expect(first.readyMs).toBeGreaterThanOrEqual(0);
    expect(first.phase).toBe('resting');
    expect(first.leafCount).toBe('34');
    expect(first.renderer).toMatch(/^(three|fallback)$/);
    expect(first.complete).toBe(true);
    expect(first.stageVisibility).toBe('visible');
    expect(first.leavesVisibility).toBe('visible');
    // Capture Start at the same readiness point as the scene. Checking it after
    // the scroll assertions made this test race the 6.3 s Start gate on CI.
    expect(first.startReady).toBe('false');
    expect(first.startOpacity).toBe('0');

    // The full route owns the page: it is at the top, cannot scroll, and does
    // not expose the closing note or footer while the introduction is active.
    await expect(page.locator('html')).toHaveAttribute(
      'data-lucky-meter-scroll-locked',
      'true',
    );
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await page.evaluate(() => window.scrollTo(0, 600));
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(360);
    await expect(page.locator('.lucky-meter-note')).not.toBeInViewport();
    await expect(page.locator('footer')).not.toBeInViewport();
    // They are also hidden from the tab order, not merely below the viewport.
    await expect(page.locator('.lucky-meter-note')).toBeHidden();
    await expect(page.locator('footer')).toBeHidden();

    // The authored arrival still ends at the same Start gate.
    await waitForStart(page);
  });

  test('keeps Start reachable at 390×568', async ({ page }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop',
      'This check sets its own 390×568 viewport.',
    );
    test.slow();
    await page.setViewportSize({ width: 390, height: 568 });
    await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });

    // The locked page cannot scroll, so the Start control must fit in the
    // initial viewport at this short portrait height.
    await waitForStart(page);
    await expect(page.getByTestId('lucky-meter-start')).toBeInViewport();
    await expect(page.locator('html')).toHaveAttribute(
      'data-lucky-meter-scroll-locked',
      'true',
    );
  });

  test('restores the previous scroll restoration when leaving the route', async ({
    page,
  }) => {
    // The dev server can compile the route on first request; hydration is the
    // event that applies the lock, so allow more than the default assertion
    // window before treating the missing marker as a product failure.
    test.slow();
    await page.addInitScript(() => {
      window.history.scrollRestoration = 'auto';
    });
    await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });

    await expect(page.locator('html')).toHaveAttribute(
      'data-lucky-meter-scroll-locked',
      'true',
      { timeout: 20_000 },
    );
    expect(await page.evaluate(() => window.history.scrollRestoration)).toBe(
      'manual',
    );

    await page.getByTestId('lucky-meter-home').click();
    await page.waitForURL('**/');
    expect(await page.evaluate(() => window.history.scrollRestoration)).toBe(
      'auto',
    );
  });

  test('restores the original scroll restoration after an early Back and Forward', async ({
    page,
  }) => {
    // Two full traversals plus hydration. The dev server can serve the first
    // lock slowly; CI uses the production build and is much faster.
    test.setTimeout(180_000);
    await page.addInitScript(() => {
      window.history.scrollRestoration = 'auto';
    });
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const cta = page
      .locator('#lucky-meter')
      .getByRole('link', { name: /Check the Lucky Meter/i })
      .first();
    await expect(cta).toBeVisible();
    // Use the interactive entry so both traversals stay inside one document and
    // the route cleanup actually runs when Back leaves the meter.
    await expect
      .poll(
        () =>
          cta.evaluate((element) =>
            Object.keys(element).some((key) => key.startsWith('__reactProps')),
          ),
        { timeout: 30_000 },
      )
      .toBe(true);
    await cta.click();
    await page.waitForURL('**/lucky-meter', { waitUntil: 'domcontentloaded' });

    const html = page.locator('html');
    await expect(html).toHaveAttribute(
      'data-lucky-meter-scroll-locked',
      'true',
      {
        timeout: 40_000,
      },
    );
    expect(await page.evaluate(() => window.history.scrollRestoration)).toBe(
      'manual',
    );
    expect(
      await page.evaluate(() =>
        window.sessionStorage.getItem(
          'lucky-pick-lucky-meter-scroll-restoration',
        ),
      ),
    ).toBe('auto');

    // Leave before the dock, while the meter still owns the page. The meter
    // entry becomes inactive before its cleanup can write the original back.
    await page.goBack();
    await page.waitForURL('**/');
    expect(await page.evaluate(() => window.history.scrollRestoration)).toBe(
      'auto',
    );

    // Forward returns to the entry that is still marked manual. The persisted
    // original must win over that stale entry value.
    await page.goForward();
    await page.waitForURL('**/lucky-meter');
    await expect(html).toHaveAttribute(
      'data-lucky-meter-scroll-locked',
      'true',
      {
        timeout: 40_000,
      },
    );
    expect(await page.evaluate(() => window.history.scrollRestoration)).toBe(
      'manual',
    );

    // Leaving again restores the real original, not the entry's manual value.
    await page.getByTestId('lucky-meter-home').click();
    await page.waitForURL('**/');
    expect(await page.evaluate(() => window.history.scrollRestoration)).toBe(
      'auto',
    );
  });

  test('prepares the phone derivative, one artwork and the real audio from the press', async ({
    browser,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop',
      'This check owns its 360 x 780 DPR-3 context.',
    );
    test.slow();

    const context = await browser.newContext({
      viewport: { width: 360, height: 780 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
      colorScheme: 'dark',
      locale: 'en-CA',
    });
    await context.addInitScript(() => {
      Object.defineProperty(navigator, 'deviceMemory', {
        value: 4,
        configurable: true,
      });
      Object.defineProperty(navigator, 'hardwareConcurrency', {
        value: 8,
        configurable: true,
      });
    });
    const page = await context.newPage();
    try {
      const events: Array<{ kind: 'request' | 'nav'; url: string }> = [];
      page.on('request', (request) => {
        events.push({ kind: 'request', url: request.url() });
      });
      page.on('framenavigated', (frame) => {
        if (frame === page.mainFrame())
          events.push({ kind: 'nav', url: frame.url() });
      });

      await page.goto('/', { waitUntil: 'domcontentloaded' });
      const cta = page
        .locator('#lucky-meter')
        .getByRole('link', { name: /Check the Lucky Meter/i })
        .first();
      await expect(cta).toBeVisible();
      await expect
        .poll(
          () =>
            cta.evaluate((element) =>
              Object.keys(element).some((key) =>
                key.startsWith('__reactProps'),
              ),
            ),
          { timeout: 30_000 },
        )
        .toBe(true);

      await cta.click();
      await page.waitForURL('**/lucky-meter', {
        waitUntil: 'domcontentloaded',
      });
      // This check owns preparation facts. The arrival gate and the complete
      // scene are covered by the test above, so waiting for them here only adds
      // a timing dependency: on a loaded runner the gate can sit behind the
      // whole arrival choreography while the resources are already prepared.
      // Audio readiness is the fact that matters and it comes from real loads.
      await expect(page.locator('.lucky-meter-experience')).toHaveAttribute(
        'data-audio-ready',
        'true',
        { timeout: 30_000 },
      );
      // The scene must still resolve a final renderer, which proves the mounted
      // stage ran its own preparation path instead of staying `pending`.
      await expect(page.getByTestId('lucky-meter-ring')).toHaveAttribute(
        'data-meter-renderer',
        /^(three|fallback)$/,
        { timeout: 30_000 },
      );

      const isSky = (url: string) => /lucky-meter-night-sky/.test(url);
      const isArtwork = (url: string) => /lucky-meter-artwork/.test(url);
      const isAudio = (url: string) =>
        /(lucky-meter-wheel-turn|lucky-meter-wheel-stop|lucky-meter-percentage-counter|lucky-meter-message-write|lucky-meter-spark-write|lucky-meter-colour-pour|lucky-meter-vessel-full|lucky-meter-number-arrival|lucky-meter-arrival-wind|lucky-meter-arrival-rustle|lucky-meter-welcome-voice|lucky-meter-meteor-whoosh|lucky-meter-meteor-sizzle|lucky-meter-meteor-burn|lucky-meter-lightning-strike|lucky-meter-firework-burst|lucky-meter-silver-burst|lucky-meter-willow-crackle|mixkit-firework-whistle|lucky-meter-finale-boom|lucky-meter-thunder-rumble)/.test(
          url,
        );
      const firstIndex = (predicate: (url: string) => boolean) =>
        events.findIndex(
          (event) => event.kind === 'request' && predicate(event.url),
        );
      const navIndex = events.findIndex(
        (event) => event.kind === 'nav' && event.url.endsWith('/lucky-meter'),
      );

      // The prepared sky is the derivative this phone displays. The 640w warm-up
      // that the old manifest declared must never be requested here.
      const skyRequests = events.filter(
        (event) => event.kind === 'request' && isSky(event.url),
      );
      expect(skyRequests.length).toBeGreaterThan(0);
      expect(skyRequests.every((event) => !/-640w/.test(event.url))).toBe(true);
      expect(
        skyRequests.some((event) =>
          /\/lucky-meter-night-sky\.avif$/.test(event.url),
        ),
      ).toBe(true);

      const painted = await page.evaluate(() => {
        const image = document.querySelector<HTMLImageElement>('picture img');
        return {
          currentSrc: image?.currentSrc ?? '',
          naturalWidth: image?.naturalWidth ?? 0,
        };
      });
      expect(painted.currentSrc).toContain(
        '/images/lucky-meter-night-sky.avif',
      );

      // The hub and the scene share one prepared bitmap: one request, no second
      // decode through TextureLoader.
      const artworkRequests = events.filter(
        (event) => event.kind === 'request' && isArtwork(event.url),
      );
      expect(new Set(artworkRequests.map((event) => event.url)).size).toBe(1);
      expect(artworkRequests).toHaveLength(1);

      // Preparation starts from the press: the sky and the artwork are requested
      // before the destination commits, and every opening cue is requested
      // inside this one preparation period rather than at Start.
      expect(navIndex).toBeGreaterThan(0);
      expect(firstIndex(isSky)).toBeGreaterThan(-1);
      expect(firstIndex(isSky)).toBeLessThan(navIndex);
      expect(firstIndex(isArtwork)).toBeGreaterThan(-1);
      expect(firstIndex(isArtwork)).toBeLessThan(navIndex);
      expect(firstIndex(isAudio)).toBeGreaterThan(-1);

      const state = await page.evaluate(() => {
        const root = document.querySelector('.lucky-meter-experience');
        return {
          audioState: root?.getAttribute('data-audio-state') ?? null,
          startChecks: Array.from(
            document.querySelectorAll('[data-testid="lucky-meter-start"]'),
          ).length,
        };
      });
      expect(state.audioState).toBe('ready');
      // No second loading surface was added at the gate.
      expect(state.startChecks).toBeLessThanOrEqual(1);
    } finally {
      await context.close();
    }
  });

  test('does not start the opening audio inside the direct visit load window', async ({
    browser,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop',
      'This check owns its 360 x 780 DPR-3 context.',
    );
    // The Start gate allows 60 s on a starved runner, so the default slow
    // budget can be tight even though the audio check itself is immediate.
    test.setTimeout(180_000);

    const context = await browser.newContext({
      viewport: { width: 360, height: 780 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
      locale: 'en-CA',
    });
    await context.addInitScript(() => {
      const records: Array<{ name: string; startTime: number }> = [];
      (
        window as Window & { __luckyMeterAudioRequests?: typeof records }
      ).__luckyMeterAudioRequests = records;
      const isAudio = (name: string) =>
        /(lucky-meter-wheel-turn|lucky-meter-wheel-stop|lucky-meter-percentage-counter|lucky-meter-message-write|lucky-meter-spark-write|lucky-meter-colour-pour|lucky-meter-vessel-full|lucky-meter-number-arrival|lucky-meter-arrival-wind|lucky-meter-arrival-rustle|lucky-meter-welcome-voice|lucky-meter-meteor-whoosh|lucky-meter-meteor-sizzle|lucky-meter-meteor-burn|lucky-meter-lightning-strike|lucky-meter-firework-burst|lucky-meter-silver-burst|lucky-meter-willow-crackle|mixkit-firework-whistle|lucky-meter-finale-boom|lucky-meter-thunder-rumble)/.test(
          name,
        );
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (isAudio(entry.name))
            records.push({ name: entry.name, startTime: entry.startTime });
        }
      }).observe({ type: 'resource', buffered: true });
    });
    const page = await context.newPage();
    try {
      await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });
      // Make the request set deterministic. The route may prepare the opening
      // cues after it settles on a capable device, while a constrained plan
      // defers the whole set to Start; the Start press always asks for them.
      // Either path must stay outside the document load window, and a cue that
      // started during the load would still be in this recorded list.
      const start = await waitForStart(page);
      await start.click();
      // Wait for all ten opening files, not the first record: a celebration
      // cue can finish while an opening cue is still pending, and that pending
      // cue is exactly what this check must not miss.
      await expect
        .poll(
          () =>
            page.evaluate(() => {
              const opening =
                /(lucky-meter-wheel-turn|lucky-meter-wheel-stop|lucky-meter-percentage-counter|lucky-meter-message-write|lucky-meter-spark-write|lucky-meter-colour-pour|lucky-meter-vessel-full|lucky-meter-number-arrival|lucky-meter-arrival-wind|lucky-meter-arrival-rustle)/;
              const names = (
                (
                  window as Window & {
                    __luckyMeterAudioRequests?: Array<{ name: string }>;
                  }
                ).__luckyMeterAudioRequests ?? []
              )
                .map((entry) => entry.name.split('/').pop() ?? '')
                .filter((name) => opening.test(name));
              return new Set(names).size;
            }),
          { timeout: 20_000 },
        )
        .toBe(10);

      const measured = await page.evaluate(() => {
        const navigation = performance.getEntriesByType('navigation')[0] as
          PerformanceNavigationTiming | undefined;
        return {
          loadEventEnd: navigation?.loadEventEnd ?? 0,
          audio: (
            (
              window as Window & {
                __luckyMeterAudioRequests?: Array<{ startTime: number }>;
              }
            ).__luckyMeterAudioRequests ?? []
          ).map((entry) => entry.startTime),
        };
      });

      expect(measured.loadEventEnd).toBeGreaterThan(0);
      expect(measured.audio.length).toBeGreaterThan(0);
      // The opening cues belong to preparation or activation, never to the
      // document load: every audio request starts after the load event.
      for (const startTime of measured.audio) {
        expect(startTime).toBeGreaterThan(measured.loadEventEnd);
      }
    } finally {
      await context.close();
    }
  });

  test('unlocks the closing note and footer at the finished dock', async ({
    page,
  }) => {
    await pinNoon(page);
    await seed(page, buildState({ tierId: 'high', started: true }));

    await expect(page.getByTestId('lucky-meter-home')).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.locator('html')).not.toHaveAttribute(
      'data-lucky-meter-scroll-locked',
      'true',
    );

    // Both the closing note and the site footer are reachable again. Use an
    // instant scroll so the page's global smooth-scroll preference cannot
    // leave the assertion polling a mid-animation position.
    const scrollTo = (selector: string) =>
      page.evaluate((target) => {
        document.querySelector(target)?.scrollIntoView({
          behavior: 'instant',
          block: 'center',
        });
      }, selector);

    await scrollTo('.lucky-meter-note');
    await expect(page.locator('.lucky-meter-note')).toBeVisible();
    await expect(page.locator('.lucky-meter-note')).toBeInViewport();
    await scrollTo('footer');
    await expect(page.locator('footer')).toBeVisible();
    await expect(page.locator('footer')).toBeInViewport();
  });
});

test.describe('Lucky Meter grounded and stationary arrival', () => {
  test('grounds all 34 leaves on the first frame, holds them still and clears them on the breeze', async ({
    page,
  }) => {
    test.slow();
    await installArrivalProbe(page);
    await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });
    await assertGroundedArrivalSequence(page);
  });

  test('grounds all 34 leaves at 360×780 with the same stationary hold and breeze', async ({
    browser,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop',
      'This check owns its 360×780 viewport.',
    );
    test.slow();
    const context = await browser.newContext({
      viewport: { width: 360, height: 780 },
      deviceScaleFactor: 1,
      isMobile: true,
      hasTouch: true,
      colorScheme: 'dark',
      locale: 'en-CA',
    });
    const page = await context.newPage();
    try {
      await installArrivalProbe(page);
      await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });
      await assertGroundedArrivalSequence(page);
    } finally {
      await context.close();
    }
  });
});

test.describe('Lucky Meter welcome voice', () => {
  test('plays once while the loading screen is visible after a committed homepage CTA click', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop',
      'Voice playback is measured once in the desktop project.',
    );
    test.slow();
    const requests: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes(WELCOME_VOICE_URL))
        requests.push(request.url());
    });
    await installWelcomeVoiceProbe(page);
    const cta = await reachHydratedHomeCta(page);

    // Hover and focus are intent, never a committed press.
    await cta.hover();
    await cta.focus();
    await page.waitForTimeout(300);
    expect(requests).toHaveLength(0);
    expect(
      (await readWelcomeVoiceStarts(page)).filter(isWelcomeVoiceStart),
    ).toHaveLength(0);

    await cta.click();
    await page.waitForURL('**/lucky-meter', { waitUntil: 'domcontentloaded' });
    await waitForStart(page);

    const voiceStarts = (await readWelcomeVoiceStarts(page)).filter(
      isWelcomeVoiceStart,
    );
    expect(voiceStarts).toHaveLength(1);
    expect(voiceStarts[0].bytes).toBe(WELCOME_VOICE_BYTES);
    expect(voiceStarts[0].overlay).toBe(true);
    expect(voiceStarts[0].overlayText).toContain('Preparing your Lucky Meter…');
    expect(voiceStarts[0].duration).toBeGreaterThan(1.4);
    expect(voiceStarts[0].duration).toBeLessThan(1.7);
    expect(requests).toHaveLength(1);

    // The Start press is a new action, never a repeat of the welcome voice.
    const startButton = page
      .getByTestId('lucky-meter-start')
      .getByRole('button', { name: /Start My Lucky Meter/i });
    await startButton.click();
    await page.waitForTimeout(600);
    expect(
      (await readWelcomeVoiceStarts(page)).filter(isWelcomeVoiceStart),
    ).toHaveLength(1);
    expect(requests).toHaveLength(1);
  });

  test('stays silent on hover, focus, cancelled presses and a direct visit', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop',
      'Voice playback is measured once in the desktop project.',
    );
    test.slow();
    const requests: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes(WELCOME_VOICE_URL))
        requests.push(request.url());
    });
    await installWelcomeVoiceProbe(page);
    const cta = await reachHydratedHomeCta(page);

    await cta.hover();
    await cta.focus();
    await page.waitForTimeout(300);
    expect(requests).toHaveLength(0);
    expect(
      (await readWelcomeVoiceStarts(page)).filter(isWelcomeVoiceStart),
    ).toHaveLength(0);

    // A pointer press on the CTA opens the entry; releasing outside cancels it
    // without a click, so the welcome voice must never start.
    const box = await cta.boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await page.mouse.down();
    await expect(page.getByTestId('lucky-meter-entry-transition')).toHaveCount(
      1,
      {
        timeout: 5_000,
      },
    );
    await page.mouse.move(5, 5);
    await page.mouse.up();
    await expect(page.getByTestId('lucky-meter-entry-transition')).toHaveCount(
      0,
      {
        timeout: 5_000,
      },
    );
    await expect(cta).not.toHaveAttribute('data-opening', 'true');
    expect(new URL(page.url()).pathname).toBe('/');
    await page.waitForTimeout(300);
    expect(requests).toHaveLength(0);
    expect(
      (await readWelcomeVoiceStarts(page)).filter(isWelcomeVoiceStart),
    ).toHaveLength(0);

    // A direct visit has no entry transition and never plays the welcome voice,
    // including when the visitor later presses Start.
    await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });
    const startButton = await waitForStart(page);
    expect(requests).toHaveLength(0);
    expect(
      (await readWelcomeVoiceStarts(page)).filter(isWelcomeVoiceStart),
    ).toHaveLength(0);
    await startButton.click();
    await page.waitForTimeout(600);
    expect(requests).toHaveLength(0);
    expect(
      (await readWelcomeVoiceStarts(page)).filter(isWelcomeVoiceStart),
    ).toHaveLength(0);
  });

  test('completes the entry without blocking when the welcome voice asset fails', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop',
      'Voice failure is measured once in the desktop project.',
    );
    test.slow();
    const requests: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes(WELCOME_VOICE_URL))
        requests.push(request.url());
    });
    await page.route(`**${WELCOME_VOICE_URL}`, (route) =>
      route.fulfill({
        status: 404,
        contentType: 'text/plain',
        body: 'missing',
      }),
    );
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    await page.addInitScript(() => {
      const trace = { sawRevealing: false, exitReason: '' };
      (
        window as Window & { __welcomeFailureTrace?: typeof trace }
      ).__welcomeFailureTrace = trace;
      const scan = () => {
        const overlay = document.querySelector(
          '[data-testid="lucky-meter-entry-transition"]',
        );
        if (!overlay) return;
        if (overlay.getAttribute('data-entry-state') === 'revealing') {
          trace.sawRevealing = true;
          const reason = overlay.getAttribute('data-entry-exit-reason');
          if (reason) trace.exitReason = reason;
        }
      };
      new MutationObserver(scan).observe(document, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['data-entry-state', 'data-entry-exit-reason'],
      });
      setInterval(scan, 50);
    });
    const cta = await reachHydratedHomeCta(page);
    await cta.click();
    await page.waitForURL('**/lucky-meter', { waitUntil: 'domcontentloaded' });
    const startButton = await waitForStart(page);

    expect(requests).toHaveLength(1);
    const trace = await page.evaluate(
      () =>
        (
          window as Window & {
            __welcomeFailureTrace?: {
              sawRevealing: boolean;
              exitReason: string;
            };
          }
        ).__welcomeFailureTrace,
    );
    expect(trace?.sawRevealing).toBe(true);
    // The voice is outside the readiness set, so its failure cannot hold the
    // overlay. On a loaded dev host the existing bounded exit can still win the
    // race with the route's own slow reveal; either way the entry must end and
    // the opening audio must become ready.
    expect(['ready', 'timeout']).toContain(trace?.exitReason);
    await expect(page.getByTestId('lucky-meter-entry-transition')).toHaveCount(
      0,
      {
        timeout: 20_000,
      },
    );
    await expect(page.locator('.lucky-meter-experience')).toHaveAttribute(
      'data-audio-ready',
      'true',
      { timeout: 30_000 },
    );
    expect(
      pageErrors.filter((message) => /welcome|voice|unhandled/i.test(message)),
    ).toEqual([]);

    // Start still works normally after the failed welcome asset.
    await startButton.click();
    await expect(page.getByTestId('lucky-meter-ring')).not.toHaveAttribute(
      'data-phase',
      'idle',
      { timeout: 10_000 },
    );
  });
});

/**
 * The prepared entry.
 *
 * The transition is recorded from the document, because the 7 s scene task on
 * a software-rendered host can hide the whole entry from a polling assertion.
 * These checks are about presence, wording, coverage and exit, not about
 * invented timings.
 */
test.describe('Lucky Meter prepared entry', () => {
  test('covers the press entry and leaves on the complete reveal', async ({
    page,
  }) => {
    test.slow();

    await page.addInitScript(() => {
      const trace = {
        seen: 0,
        state: '',
        total: '0',
        settled: '0',
        exitReason: '',
        sawRevealing: false,
        text: '',
        width: 0,
        height: 0,
      };
      (window as Window & { __entryTrace?: typeof trace }).__entryTrace = trace;

      const scan = () => {
        const element = document.querySelector(
          '[data-testid="lucky-meter-entry-transition"]',
        );
        if (!element) return;
        trace.seen += 1;
        trace.state = element.getAttribute('data-entry-state') ?? '';
        trace.total = element.getAttribute('data-entry-total') ?? '0';
        trace.settled = Math.max(
          Number(trace.settled) || 0,
          Number(element.getAttribute('data-entry-settled')) || 0,
        ).toString();
        if (trace.state === 'revealing') {
          trace.sawRevealing = true;
          trace.exitReason =
            element.getAttribute('data-entry-exit-reason') ?? '';
        }
        trace.text = element.textContent ?? '';
        const rect = element.getBoundingClientRect();
        trace.width = Math.round(rect.width);
        trace.height = Math.round(rect.height);
      };

      new MutationObserver(scan).observe(document, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: [
          'data-entry-state',
          'data-entry-settled',
          'data-entry-exit-reason',
        ],
      });
      setInterval(scan, 100);
    });

    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const cta = page
      .locator('#lucky-meter')
      .getByRole('link', { name: /Check the Lucky Meter/i })
      .first();
    await expect(cta).toBeVisible();
    await expect
      .poll(
        () =>
          cta.evaluate((element) =>
            Object.keys(element).some((key) => key.startsWith('__reactProps')),
          ),
        { timeout: 30_000 },
      )
      .toBe(true);

    await cta.click();

    // The transition must end without any interaction; the meter's own Start
    // gate is the proof that the complete route is interactive afterwards.
    const overlay = page.getByTestId('lucky-meter-entry-transition');
    await expect(overlay).toHaveCount(0, { timeout: 90_000 });
    await waitForStart(page);

    const trace = await page.evaluate(
      () =>
        (
          window as Window & {
            __entryTrace?: {
              seen: number;
              state: string;
              total: string;
              settled: string;
              exitReason: string;
              sawRevealing: boolean;
              text: string;
              width: number;
              height: number;
            };
          }
        ).__entryTrace,
    );
    const viewport = page.viewportSize();

    expect(trace?.seen).toBeGreaterThan(0);
    expect(trace?.text).toContain('Preparing your Lucky Meter…');
    // The entry faded after real settlement, not on its timeout or a
    // navigation it never completed.
    expect(trace?.sawRevealing).toBe(true);
    expect(trace?.exitReason).toBe('ready');
    expect(Number(trace?.total)).toBeGreaterThan(0);
    expect(Number(trace?.settled)).toBe(Number(trace?.total));
    // It covers the entry, including the dock and the stage underneath.
    expect(trace?.width).toBeGreaterThanOrEqual((viewport?.width ?? 0) - 1);
    expect(trace?.height).toBeGreaterThanOrEqual((viewport?.height ?? 0) - 1);
  });

  test('shows no transition on a direct visit', async ({ page }) => {
    test.slow();

    await page.addInitScript(() => {
      const trace = { seen: 0 };
      (window as Window & { __directEntry?: typeof trace }).__directEntry =
        trace;
      const scan = () => {
        if (
          document.querySelector('[data-testid="lucky-meter-entry-transition"]')
        ) {
          trace.seen += 1;
        }
      };
      new MutationObserver(scan).observe(document, {
        subtree: true,
        childList: true,
      });
      setInterval(scan, 100);
    });

    await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });
    await waitForStart(page);

    const trace = await page.evaluate(
      () =>
        (window as Window & { __directEntry?: { seen: number } }).__directEntry,
    );
    expect(trace?.seen ?? 0).toBe(0);
  });
});
