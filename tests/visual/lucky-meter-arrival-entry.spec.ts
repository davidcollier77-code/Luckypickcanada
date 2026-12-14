import { expect, test } from '@playwright/test';
import {
  buildState,
  pinNoon,
  seed,
  waitForStart,
} from './helpers/lucky-meter-state';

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
      (window as Window & { __luckyMeterPress?: typeof press }).__luckyMeterPress = press;

      // A main-thread stall can finish the whole arrival before the test gets a
      // turn to query the DOM, so record the layer the moment it is inserted.
      const recordLayer = () => {
        if (press.phase) return;
        const layer = document.querySelector('[data-testid="lucky-meter-arrival-leaves"]');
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
      .getByRole('link', { name: /Check Luck Generator/i })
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
        (window as Window & { __luckyMeterPress?: { opening: boolean; phase: string; ariaHidden: string } })
          .__luckyMeterPress,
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
        if (experience?.getAttribute('data-arrival-ready') !== 'true') return null;
        const stage = document.querySelector('[data-testid="lucky-meter-ring"]');
        const leaves = document.querySelector(
          '[data-testid="lucky-meter-arrival-leaves"]',
        );
        const canvasHost = document.querySelector(
          '[data-testid="lucky-vessel-canvas-host"]',
        );
        const fallback = document.querySelector('[data-testid="lucky-meter-fallback"]');
        const start = document.querySelector('[data-testid="lucky-meter-start"]');
        const renderer = stage?.getAttribute('data-meter-renderer') ?? '';
        return {
          pending: experience.getAttribute('data-arrival-pending'),
          readyMs: Number(experience.getAttribute('data-arrival-ready-ms') ?? -1),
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
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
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
    expect(await page.evaluate(() => window.history.scrollRestoration)).toBe('manual');

    await page.getByTestId('lucky-meter-home').click();
    await page.waitForURL('**/');
    expect(await page.evaluate(() => window.history.scrollRestoration)).toBe('auto');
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
      .getByRole('link', { name: /Check Luck Generator/i })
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
    await expect(html).toHaveAttribute('data-lucky-meter-scroll-locked', 'true', {
      timeout: 40_000,
    });
    expect(await page.evaluate(() => window.history.scrollRestoration)).toBe('manual');
    expect(
      await page.evaluate(() =>
        window.sessionStorage.getItem('lucky-pick-lucky-meter-scroll-restoration'),
      ),
    ).toBe('auto');

    // Leave before the dock, while the meter still owns the page. The meter
    // entry becomes inactive before its cleanup can write the original back.
    await page.goBack();
    await page.waitForURL('**/');
    expect(await page.evaluate(() => window.history.scrollRestoration)).toBe('auto');

    // Forward returns to the entry that is still marked manual. The persisted
    // original must win over that stale entry value.
    await page.goForward();
    await page.waitForURL('**/lucky-meter');
    await expect(html).toHaveAttribute('data-lucky-meter-scroll-locked', 'true', {
      timeout: 40_000,
    });
    expect(await page.evaluate(() => window.history.scrollRestoration)).toBe('manual');

    // Leaving again restores the real original, not the entry's manual value.
    await page.getByTestId('lucky-meter-home').click();
    await page.waitForURL('**/');
    expect(await page.evaluate(() => window.history.scrollRestoration)).toBe('auto');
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
      Object.defineProperty(navigator, 'deviceMemory', { value: 4, configurable: true });
      Object.defineProperty(navigator, 'hardwareConcurrency', { value: 8, configurable: true });
    });
    const page = await context.newPage();
    try {
      const events: Array<{ kind: 'request' | 'nav'; url: string }> = [];
      page.on('request', (request) => {
        events.push({ kind: 'request', url: request.url() });
      });
      page.on('framenavigated', (frame) => {
        if (frame === page.mainFrame()) events.push({ kind: 'nav', url: frame.url() });
      });

      await page.goto('/', { waitUntil: 'domcontentloaded' });
      const cta = page
        .locator('#lucky-meter')
        .getByRole('link', { name: /Check Luck Generator/i })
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
      await page.waitForURL('**/lucky-meter', { waitUntil: 'domcontentloaded' });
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
        /(freesound_community-starship|sounds\/crystal-ball-leaf|sounds\/mixkit-magic-sparkles|sounds\/chime-sound|lucky-meter-arrival-wind|lucky-meter-arrival-rustle|dragon-studio-whoosh|sounds\/mixkit-cinematic-impact|freesound_community-fireworks-1|sounds\/mixkit-magical-impact|sounds\/mixkit-firework-crackle|sounds\/mixkit-firework-whistle|lucky-meter-finale-boom|lucky-meter-thunder-rumble)/.test(
          url,
        );
      const firstIndex = (predicate: (url: string) => boolean) =>
        events.findIndex((event) => event.kind === 'request' && predicate(event.url));
      const navIndex = events.findIndex(
        (event) => event.kind === 'nav' && event.url.endsWith('/lucky-meter'),
      );

      // The prepared sky is the derivative this phone displays. The 640w warm-up
      // that the old manifest declared must never be requested here.
      const skyRequests = events.filter((event) => event.kind === 'request' && isSky(event.url));
      expect(skyRequests.length).toBeGreaterThan(0);
      expect(skyRequests.every((event) => !/-640w/.test(event.url))).toBe(true);
      expect(skyRequests.some((event) => /\/lucky-meter-night-sky\.avif$/.test(event.url))).toBe(
        true,
      );

      const painted = await page.evaluate(() => {
        const image = document.querySelector<HTMLImageElement>('picture img');
        return { currentSrc: image?.currentSrc ?? '', naturalWidth: image?.naturalWidth ?? 0 };
      });
      expect(painted.currentSrc).toContain('/images/lucky-meter-night-sky.avif');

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
      (window as Window & { __luckyMeterAudioRequests?: typeof records })
        .__luckyMeterAudioRequests = records;
      const isAudio = (name: string) =>
        /(freesound_community-starship|sounds\/crystal-ball-leaf|sounds\/mixkit-magic-sparkles|sounds\/chime-sound|lucky-meter-arrival-wind|lucky-meter-arrival-rustle|dragon-studio-whoosh|sounds\/mixkit-cinematic-impact|freesound_community-fireworks-1|sounds\/mixkit-magical-impact|sounds\/mixkit-firework-crackle|sounds\/mixkit-firework-whistle|lucky-meter-finale-boom|lucky-meter-thunder-rumble)/.test(
          name,
        );
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (isAudio(entry.name)) records.push({ name: entry.name, startTime: entry.startTime });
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
      // This check owns a 180 s budget. The shared 60 s gate can still be
      // starved by the 3D scene on a loaded shard, so allow 90 s here.
      const startSlot = page.getByTestId('lucky-meter-start');
      await expect(startSlot).toHaveAttribute('data-ready', 'true', { timeout: 90_000 });
      const start = startSlot.getByRole('button', { name: /Start My Lucky Meter/i });
      await start.click();
      // Wait for all six opening cues, not the first record: a celebration cue
      // can finish while an opening cue is still pending, and that pending cue
      // is exactly what this check must not miss.
      await expect
        .poll(
          () =>
            page.evaluate(() => {
              const opening =
                /(starship-rail-gun-charge|crystal-ball-leaf|mixkit-magic-sparkles|chime-sound|lucky-meter-arrival-wind|lucky-meter-arrival-rustle)/;
              const names = (
                (window as Window & { __luckyMeterAudioRequests?: Array<{ name: string }> })
                  .__luckyMeterAudioRequests ?? []
              )
                .map((entry) => entry.name.split('/').pop() ?? '')
                .filter((name) => opening.test(name));
              return new Set(names).size;
            }),
          { timeout: 20_000 },
        )
        .toBe(6);

      const measured = await page.evaluate(() => {
        const navigation = performance.getEntriesByType(
          'navigation',
        )[0] as PerformanceNavigationTiming | undefined;
        return {
          loadEventEnd: navigation?.loadEventEnd ?? 0,
          audio: ((window as Window & { __luckyMeterAudioRequests?: Array<{ startTime: number }> })
            .__luckyMeterAudioRequests ?? []).map((entry) => entry.startTime),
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

  test('unlocks the closing note and footer at the finished dock', async ({ page }) => {
    await pinNoon(page);
    await seed(page, buildState({ tierId: 'high', started: true }));

    await expect(page.getByTestId('lucky-meter-home')).toBeVisible({ timeout: 15_000 });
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

  test('does not consume the leaf hold while the entry layer is still present', async ({
    page,
  }) => {
    test.slow();

    await page.addInitScript(() => {
      const trace = {
        entrySeen: false,
        removedAt: null as number | null,
        arrivalAt: null as number | null,
        arrivalMarkAt: null as number | null,
        arrivalWhileCovered: false,
        firstLiftAt: null as number | null,
        startAt: null as number | null,
        liftWhileCovered: false,
        phases: [] as Array<{ phase: string; at: number; entry: boolean }>,
      };
      (window as Window & { __arrivalGate?: typeof trace }).__arrivalGate = trace;
      try {
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (
              entry.name === 'lucky-meter-arrival-start' &&
              trace.arrivalMarkAt === null
            ) {
              trace.arrivalMarkAt = entry.startTime;
            }
          }
        }).observe({ type: 'mark', buffered: true });
      } catch {
        // The attribute sample below remains the fallback.
      }
      let lastPhase: string | null = null;
      const scan = () => {
        const now = performance.now();
        const entry = document.querySelector(
          '[data-testid="lucky-meter-entry-transition"]',
        );
        if (entry) trace.entrySeen = true;
        else if (trace.entrySeen && trace.removedAt === null) trace.removedAt = now;

        const stage = document.querySelector('[data-testid="lucky-meter-ring"]');
        if (
          stage?.getAttribute('data-arrival') === 'true' &&
          trace.arrivalAt === null
        ) {
          trace.arrivalAt = now;
          // The entry layer is removed before the arrival may start. Reading
          // the layer in the same sample makes that ordering testable.
          trace.arrivalWhileCovered = Boolean(entry);
        }

        const leaves = document.querySelector(
          '[data-testid="lucky-meter-arrival-leaves"]',
        );
        const phase = leaves?.getAttribute('data-phase') ?? null;
        if (phase && phase !== lastPhase) {
          lastPhase = phase;
          trace.phases.push({ phase, at: now, entry: Boolean(entry) });
          if (phase === 'lifting') {
            if (trace.firstLiftAt === null) trace.firstLiftAt = now;
            if (entry) trace.liftWhileCovered = true;
          }
        }

        const start = document.querySelector('[data-testid="lucky-meter-start"]');
        if (
          start?.getAttribute('data-ready') === 'true' &&
          trace.startAt === null
        ) {
          trace.startAt = now;
        }
      };
      new MutationObserver(scan).observe(document, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['data-entry-state', 'data-arrival', 'data-phase', 'data-ready'],
      });
      const scanId = window.setInterval(scan, 50);
      window.addEventListener('pagehide', () => window.clearInterval(scanId), {
        once: true,
      });
    });

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const cta = page
      .locator('#lucky-meter')
      .getByRole('link', { name: /Check Luck Generator/i })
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
    await waitForStart(page);

    const trace = await page.evaluate(
      () =>
        (window as Window & {
          __arrivalGate?: {
            entrySeen: boolean;
            removedAt: number | null;
            arrivalAt: number | null;
            arrivalMarkAt: number | null;
            arrivalWhileCovered: boolean;
            firstLiftAt: number | null;
            startAt: number | null;
            liftWhileCovered: boolean;
            phases: Array<{ phase: string; at: number; entry: boolean }>;
          };
        }).__arrivalGate,
    );

    expect(trace?.entrySeen).toBe(true);
    expect(trace?.removedAt).toBeGreaterThan(0);
    expect(trace?.arrivalAt).toBeGreaterThan(0);
    // The arrival mark is written before the long render task that can delay
    // the attribute sample. Measure the authored timeline from it.
    expect(trace?.arrivalMarkAt).toBeGreaterThan(0);
    // The destination may commit its arrival in the same mutation batch as the
    // layer removal; allow the sampling interval, not a different timeline.
    expect(trace?.arrivalAt).toBeGreaterThanOrEqual((trace?.removedAt ?? 0) - 150);
    // The arrival itself must not be observed while the opaque entry is still
    // in the page, whatever the sampling interval.
    expect(trace?.arrivalWhileCovered).toBe(false);
    // `arrivalAt` is the first DOM sample that sees the arriving stage, and the
    // entry removal can delay that sample. SC-004 and SC-005 author a lift at
    // 2,700 ms or later and Start at 6,300 ms ± 250 ms. The arrival mark is
    // written at the render that starts the leaf clock; the 100 ms allowance is
    // for the DOM observation, not for a shorter or late timeline.
    const SAMPLE_TOLERANCE_MS = 100;
    const arrivalStart = trace?.arrivalMarkAt ?? 0;
    expect(trace?.firstLiftAt).toBeGreaterThanOrEqual(
      arrivalStart + 2700 - SAMPLE_TOLERANCE_MS,
    );
    expect(trace?.startAt).toBeGreaterThanOrEqual(
      arrivalStart + 6050 - SAMPLE_TOLERANCE_MS,
    );
    expect(trace?.startAt).toBeLessThanOrEqual(
      arrivalStart + 6550 + SAMPLE_TOLERANCE_MS,
    );
    expect(trace?.liftWhileCovered).toBe(false);
    // No recorded lift may belong to a frame where the entry layer was present.
    expect(trace?.phases.find((entry) => entry.phase === 'lifting' && entry.entry)).toBeUndefined();
  });

  test('opens the complete instrument and resting pile at tablet and desktop', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop',
      'This check sets its own tablet and desktop viewports.',
    );
    test.setTimeout(180_000);

    // A software-rendered host can hold the main thread through the whole hold.
    // Record the first arrival frame when it is committed, not when the test
    // finally gets a turn; otherwise the query can find the cleared canvas and
    // mistake a real arrival for a missing one.
    await page.addInitScript(() => {
      const trace = { frame: null as null | Record<string, unknown> };
      (window as Window & { __firstArrivalFrame?: typeof trace }).__firstArrivalFrame =
        trace;
      const capture = () => {
        if (trace.frame) return;
        const stage = document.querySelector('[data-testid="lucky-meter-ring"]');
        if (stage?.getAttribute('data-arrival') !== 'true') return;
        const leaves = document.querySelector(
          '[data-testid="lucky-meter-arrival-leaves"]',
        );
        const fallback = document.querySelector('[data-testid="lucky-meter-fallback"]');
        const host = document.querySelector('[data-testid="lucky-vessel-canvas-host"]');
        const box = stage.getBoundingClientRect();
        // A visible canvas with the correct phase and count can still be blank
        // when the 2D context is refused. Sample the first arrival frame once.
        let paintedPixels: number | null = null;
        if (leaves instanceof HTMLCanvasElement) {
          try {
            const context = leaves.getContext('2d');
            if (context) {
              const pixels = context.getImageData(
                0,
                0,
                leaves.width,
                leaves.height,
              ).data;
              paintedPixels = 0;
              for (let index = 3; index < pixels.length; index += 4) {
                if (pixels[index] > 0) paintedPixels += 1;
              }
            }
          } catch {
            paintedPixels = null;
          }
        }
        trace.frame = {
          renderer: stage.getAttribute('data-meter-renderer') ?? '',
          reason: stage.getAttribute('data-meter-renderer-reason') ?? null,
          phase: leaves?.getAttribute('data-phase') ?? null,
          leafCount: leaves?.getAttribute('data-leaf-count') ?? null,
          leavesVisible: leaves ? getComputedStyle(leaves).visibility : null,
          paintedPixels,
          complete:
            stage.getAttribute('data-meter-renderer') === 'three'
              ? Boolean(host?.classList.contains('is-ready'))
              : Boolean(fallback),
          box: { left: box.left, top: box.top, right: box.right, bottom: box.bottom },
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          innerHeight: window.innerHeight,
        };
      };
      new MutationObserver(capture).observe(document, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['data-arrival', 'data-meter-renderer', 'data-phase'],
      });
      setInterval(capture, 50);
    });

    for (const viewport of [
      { width: 768, height: 1024 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });
      await expect(page.locator('.lucky-meter-experience')).toHaveAttribute(
        'data-arrival-ready',
        'true',
        { timeout: 90_000 },
      );

      const frame = await page.evaluate(
        () =>
          (window as Window & {
            __firstArrivalFrame?: {
              frame: null | {
                renderer: string;
                reason: string | null;
                phase: string | null;
                leafCount: string | null;
                leavesVisible: string | null;
                paintedPixels: number | null;
                complete: boolean;
                box: { left: number; top: number; right: number; bottom: number };
                scrollWidth: number;
                innerWidth: number;
                innerHeight: number;
              };
            };
          }).__firstArrivalFrame?.frame ?? null,
      );
      if (!frame) throw new Error('The first arrival frame was not captured.');

      expect(frame.renderer).toBe('three');
      expect(frame.reason).toBeNull();
      expect(frame.phase).toBe('resting');
      expect(frame.leafCount).toBe('34');
      expect(frame.leavesVisible).toBe('visible');
      // The pile must contain painted pixels, not only the right attributes.
      expect(frame.paintedPixels ?? -1).toBeGreaterThan(0);
      expect(frame.complete).toBe(true);
      expect(frame.box).not.toBeNull();
      expect(frame.box!.left).toBeGreaterThanOrEqual(0);
      expect(frame.box!.top).toBeGreaterThanOrEqual(0);
      expect(frame.box!.right).toBeLessThanOrEqual(frame.innerWidth);
      expect(frame.box!.bottom).toBeLessThanOrEqual(frame.innerHeight);
      expect(frame.scrollWidth).toBe(viewport.width);
    }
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
  test('covers the press entry and leaves on the complete reveal', async ({ page }) => {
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
          trace.exitReason = element.getAttribute('data-entry-exit-reason') ?? '';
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
        attributeFilter: ['data-entry-state', 'data-entry-settled', 'data-entry-exit-reason'],
      });
      setInterval(scan, 100);
    });

    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const cta = page
      .locator('#lucky-meter')
      .getByRole('link', { name: /Check Luck Generator/i })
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
        (window as Window & {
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
        }).__entryTrace,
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
      (window as Window & { __directEntry?: typeof trace }).__directEntry = trace;
      const scan = () => {
        if (document.querySelector('[data-testid="lucky-meter-entry-transition"]')) {
          trace.seen += 1;
        }
      };
      new MutationObserver(scan).observe(document, { subtree: true, childList: true });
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
