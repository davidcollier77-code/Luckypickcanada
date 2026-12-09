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
});
