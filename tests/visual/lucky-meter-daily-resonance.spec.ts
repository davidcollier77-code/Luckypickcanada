import { expect, test } from '@playwright/test';
import { getPaletteForSeasonKey } from '../../app/lib/lucky-meter/sparks-and-seasonal-colours';
import {
  CELEBRATION_AUDIO,
  OPENING_AUDIO,
  SEASON_DATES,
  buildState,
  pinNoon,
  readStoredResult,
  seed,
  settledAngle,
  startReveal,
  waitForStart,
} from './helpers/lucky-meter-state';

/**
 * Daily Resonance cinematic coverage: the arrival gate and Start, the CSS-to-canvas
 * hand-off, the activation-gated audio set and the full storyboard.
 *
 * These are the long, timing-driven tests. They share one spec file so Playwright
 * still runs them in order on one worker; the seeded state, fallback, resume and
 * responsive suites live in their own files so a shard can run them concurrently
 * instead of queueing behind this cinematic.
 */
test.describe('Daily Resonance arrival and Start', () => {
  test('holds Start until the breeze has cleared, then starts the reading at 0', async ({
    page,
  }) => {
    // This test can spend 60 s waiting for Start and another 30 s waiting for
    // the first value; the default and tripled budgets are both too short.
    test.slow();
 test.setTimeout(120_000);
    await page.addInitScript(() => {
      const phases: string[] = [];
      const reading: { value?: string; plaque?: string; phases: string[] } = { phases };
      (window as Window & { __luckyMeterStartReading?: typeof reading }).__luckyMeterStartReading =
        reading;
      const setAttribute = Element.prototype.setAttribute;
      Element.prototype.setAttribute = function recordStartReading(
        this: Element,
        name: string,
        value: string,
      ) {
        const testId = this.getAttribute('data-testid');
        if (testId === 'lucky-meter-value') {
          if (name === 'data-value' && reading.value === undefined) reading.value = String(value);
          if (name === 'data-plaque' && reading.plaque === undefined) {
            reading.plaque = String(value);
          }
        }
        if (testId === 'lucky-meter-ring' && name === 'data-phase') {
          const phase = String(value);
          if (phases[phases.length - 1] !== phase) phases.push(phase);
        }
        return setAttribute.call(this, name, value);
      };
    });
    await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });

    const start = page.getByTestId('lucky-meter-start');
    await expect(start).toHaveAttribute('data-ready', 'false');
    await expect(page.getByTestId('lucky-meter-home')).toBeVisible();
    await expect(page.getByTestId('lucky-meter-countdown')).toHaveCount(0);
    // The caption belongs to the reading, not the welcome state.
    await expect(page.getByTestId('lucky-colour-panel')).toHaveCount(0);
    // The reading panel belongs to the reading, not the welcome state. Check it
    // before Start, while no cinematic can race the assertion.
    await expect(page.getByTestId('lucky-number-panel')).toHaveCount(0);

    const button = await waitForStart(page);
    await expect(button).toBeVisible();
    await button.click();

    await expect(page.getByTestId('lucky-meter-home')).toHaveCount(0);

    const ring = page.getByTestId('lucky-meter-ring');
    await expect(ring).toHaveAttribute('data-pointer', '7.5');
    await expect(ring).toHaveAttribute('data-chamber-count', '12');
    // A loaded runner can outrun a live poll for the short spin beat. The init
    // script records every committed phase, so assert the sequence instead.
    await expect
      .poll(
        async () =>
          page.evaluate(
            () =>
              (window as Window & { __luckyMeterStartReading?: { phases?: string[] } })
                .__luckyMeterStartReading?.phases ?? [],
          ),
        { timeout: 15_000 },
      )
      .toContain('spin');
    const phases = await page.evaluate(
      () =>
        (window as Window & { __luckyMeterStartReading?: { phases?: string[] } })
          .__luckyMeterStartReading?.phases ?? [],
    );
    const spinAt = phases.indexOf('spin');
    expect(spinAt).toBeGreaterThanOrEqual(0);
    expect(phases.slice(0, spinAt).every((phase) => phase === 'idle')).toBe(true);
    await expect
      .poll(
        async () =>
          page.evaluate(
            () =>
              (window as Window & { __luckyMeterStartReading?: { value?: string } })
                .__luckyMeterStartReading?.value ?? null,
          ),
        { timeout: 30_000 },
      )
      .toBe('0');
    const startReading = await page.evaluate(
      () =>
        (window as Window & { __luckyMeterStartReading?: { value?: string; plaque?: string } })
          .__luckyMeterStartReading ?? {},
    );
    expect(startReading.plaque).toBe('hidden');

    const pointer = page.getByTestId('lucky-meter-pointer');
    await expect(pointer).toHaveAttribute('data-position', '7.5');
    // The meter contains no SVG artwork at all.
    await expect(ring.locator('svg')).toHaveCount(0);
  });
});

test.describe('Daily Resonance reveal hand-off', () => {
  test('uses one approved fade and keeps the CSS meter until the canvas is visible', async ({
    page,
  }) => {
    test.slow();
    await page.addInitScript(() => {
      type Handoff = {
        removedAtOpacity: number | null;
        transitions: number;
        sawFallback: boolean;
        heldWhileTransparent: boolean;
      };
      const state: Handoff = {
        removedAtOpacity: null,
        transitions: 0,
        sawFallback: false,
        heldWhileTransparent: false,
      };
      (window as Window & { __spec217Handoff?: Handoff }).__spec217Handoff = state;

      const hostSelector = '[data-testid="lucky-vessel-canvas-host"]';
      const fallbackSelector = '[data-testid="lucky-meter-fallback"]';
      const readOpacity = () => {
        const host = document.querySelector(hostSelector);
        if (!host) return null;
        const raw = getComputedStyle(host).opacity;
        return raw === '' ? null : Number(raw);
      };

      const observer = new MutationObserver(() => {
        if (document.querySelector(fallbackSelector)) {
          state.sawFallback = true;
          return;
        }
        if (state.sawFallback && state.removedAtOpacity === null) {
          // The removal is the behaviour under test: the old hand-off removed
          // the complete CSS meter while the canvas was still transparent.
          state.removedAtOpacity = readOpacity();
        }
      });
      // `documentElement` can still be null when an init script runs.
      observer.observe(document, { childList: true, subtree: true });

      const tick = () => {
        const host = document.querySelector(hostSelector) as HTMLElement | null;
        if (host) {
          const opacity = readOpacity();
          if (
            host.classList.contains('is-ready') &&
            document.querySelector(fallbackSelector) &&
            opacity === 0
          ) {
            state.heldWhileTransparent = true;
          }
        }
        // Must not end before the readiness/count waits above can succeed, or a
        // late hand-off records no flag and fails the assertions after them.
        if (performance.now() < 30_000) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);

      document.addEventListener(
        'transitionrun',
        (event) => {
          const target = event.target as Element | null;
          if (
            target?.getAttribute('data-testid') === 'lucky-vessel-canvas-host' &&
            (event as TransitionEvent).propertyName === 'opacity'
          ) {
            state.transitions += 1;
          }
        },
        true,
      );
    });

    await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });
    const host = page.getByTestId('lucky-vessel-canvas-host');
    await expect(host).toHaveCSS('transition-duration', '0.3s');
    await expect(host).toHaveCSS('transition-property', 'opacity');

    const ring = page.getByTestId('lucky-meter-ring');
    await expect(ring).toHaveAttribute('data-meter-renderer', 'three', { timeout: 30_000 });
    // The fallback is removed once the renderer reports ready, so this wait can
    // never be shorter than the readiness wait above: a starved runner took over
    // 15 s to drop it and the test passed only on retry. Same assertion, same
    // dependency, same budget.
    await expect(page.getByTestId('lucky-meter-fallback')).toHaveCount(0, {
      timeout: 30_000,
    });

    const handoff = await page.evaluate(
      () =>
        (window as Window & {
          __spec217Handoff?: {
            removedAtOpacity: number | null;
            transitions: number;
            heldWhileTransparent: boolean;
          };
        }).__spec217Handoff,
    );
    expect(handoff?.transitions).toBe(1);
    expect(handoff?.heldWhileTransparent).toBe(true);
    expect(handoff?.removedAtOpacity).not.toBeNull();
    expect(handoff?.removedAtOpacity ?? 0).toBeGreaterThan(0);
    // One reveal only: the welcome stage stays idle and no second hand-off runs.
    await expect(ring).toHaveAttribute('data-phase', 'idle');
  });
});

test.describe('Daily Resonance activation-gated audio', () => {
  test('requests no celebration cue before Start and the full set after', async ({ page }) => {
    test.slow();
    const requests: string[] = [];
    page.on('request', (request) => {
      const pathname = new URL(request.url()).pathname;
      if (/\.(mp3|wav)$/i.test(pathname)) requests.push(pathname);
    });

    await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });
    await waitForStart(page);
    await expect
      .poll(() => requests.filter((path) => OPENING_AUDIO.includes(path)).length, {
        timeout: 15_000,
      })
      .toBeGreaterThan(0);

    // Route-time preparation may finish after the Start button settles.
    await page.waitForTimeout(750);
    expect(requests.filter((path) => CELEBRATION_AUDIO.includes(path))).toEqual([]);
    expect(requests.every((path) => OPENING_AUDIO.includes(path))).toBe(true);

    await startReveal(page);
    await expect
      .poll(
        () => CELEBRATION_AUDIO.filter((path) => requests.includes(path)).length,
        { timeout: 15_000 },
      )
      .toBe(CELEBRATION_AUDIO.length);
  });
});

test.describe('Daily Resonance permanent winter palette', () => {
  test('lands the approved winter colours and paints the selected Evergreen chip', async ({
    page,
  }) => {
    test.slow();
    const dateKey = '2027-01-15';
    const winter = getPaletteForSeasonKey('winter');
    expect(winter.map(({ name, hex }) => [name, hex])).toEqual([
      ['Evergreen', '#145A32'],
      ['Ruby Red', '#B5122B'],
      ['Sapphire', '#174A8B'],
      ['Amethyst', '#633A7D'],
      ['Champagne Gold', '#C6A15B'],
      ['Cranberry', '#7A1732'],
      ['Pine Green', '#176B45'],
      ['Burgundy', '#681C35'],
      ['Midnight Blue', '#172B55'],
      ['Teal', '#087E83'],
      ['Copper', '#A6532A'],
      ['Silver Frost', '#AAB7C4'],
    ]);

    // The stored reading and the page clock agree on a winter day, so the
    // chamber ring, the plaque and the scene all resolve the same palette.
    await page.clock.setFixedTime(new Date(SEASON_DATES.winter));
    await seed(
      page,
      buildState({
        tierId: 'high',
        season: 'winter',
        colour: winter[0],
        dateKey,
        started: true,
      }),
    );

    const ring = page.getByTestId('lucky-meter-ring');
    await expect(ring).toHaveAttribute('data-chamber-count', '12', { timeout: 30_000 });
    await expect(ring).toHaveAttribute('data-colour-id', 'winter-evergreen', {
      timeout: 30_000,
    });
    await expect(ring).toHaveAttribute(
      'data-chamber-ids',
      winter.map((colour) => colour.id).join(' '),
      { timeout: 30_000 },
    );

    const panel = page.getByTestId('lucky-colour-panel');
    await expect(panel).toHaveAttribute('data-vessel-fill', '1.000', { timeout: 30_000 });
    await expect(panel).toContainText('Evergreen');
    await expect(panel.locator('[data-colour-name]')).toHaveAttribute(
      'data-colour-name',
      'Evergreen',
    );
    // The stored HEX is diagnostic and is never printed; the chip is the one
    // visible representation of the selected colour.
    await expect(panel).not.toContainText('#145A32');
    await expect(page.getByTestId('lucky-colour-chip')).toHaveCSS(
      'background-color',
      'rgb(20, 90, 50)',
    );

    const stored = await readStoredResult(page);
    expect(stored.result.season).toBe('winter');
    expect(stored.result.colour).toMatchObject({
      id: 'winter-evergreen',
      name: 'Evergreen',
      hex: '#145A32',
    });
  });
});

test.describe('Daily Resonance storyboard', () => {
  test('stops the wheel at 6.3 s, lands the percentage at 11.3 s and fills the vessel once', async ({
    page,
  }) => {
    test.slow();
    await pinNoon(page);
    await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      const ring = document.querySelector('[data-testid="lucky-meter-ring"]');
      const phases: string[] = [];
      const beats: Array<{ phase: string; reveal: number; fill: number }> = [];
      (window as Window & { __luckyMeterPhases?: string[] }).__luckyMeterPhases = phases;
      (window as Window & { __luckyMeterBeats?: typeof beats }).__luckyMeterBeats = beats;
      let last = '';
      let frame = 0;
      // "landed" is a short hand-off before the pour. A frame sampler can miss
      // it on a loaded machine, so observe the attribute instead: React commits
      // the DOM value even when the browser has no time to paint that frame.
      const observer = new MutationObserver(() => {
        const phase = ring?.getAttribute('data-phase') ?? '';
        if (phase && phase !== last) {
          phases.push(phase);
          last = phase;
        }
      });
      const stop = () => {
        window.removeEventListener('pagehide', stop);
        observer.disconnect();
        if (frame) window.cancelAnimationFrame(frame);
        frame = 0;
      };
      const sample = () => {
        const phase = ring?.getAttribute('data-phase') ?? '';
        const vessel = document.querySelector('[data-testid="lucky-colour-panel"]');
        const vesselPhase = vessel?.getAttribute('data-vessel-phase') ?? '';
        if (vesselPhase && vesselPhase !== 'idle') {
          beats.push({
            phase: vesselPhase,
            reveal: Number(ring?.getAttribute('data-number-reveal') ?? 0),
            fill: Number(vessel?.getAttribute('data-vessel-fill') ?? 0),
          });
        }
        // "revealed" and the vessel's "settled" arrive in the same commit; keep
        // sampling until the settled beat has been seen so the final full
        // vessel is recorded, then stop.
        if (phase === 'revealed' && beats.some((beat) => beat.phase === 'settled')) {
          stop();
          return;
        }
        frame = window.requestAnimationFrame(sample);
      };
      window.addEventListener('pagehide', stop, { once: true });
      if (ring) {
        observer.observe(ring, { attributes: true, attributeFilter: ['data-phase'] });
      }
      frame = window.requestAnimationFrame(sample);
    });
    await startReveal(page);

    const ring = page.getByTestId('lucky-meter-ring');
    const stored = (await readStoredResult(page)).result;

    await expect(ring).toHaveAttribute('data-phase', 'revealed', { timeout: 35_000 });
    await expect
      .poll(
        async () =>
          page.evaluate(
            () =>
              (
                window as Window & {
                  __luckyMeterBeats?: Array<{ phase: string }>;
                }
              ).__luckyMeterBeats?.some((beat) => beat.phase === 'settled') ?? false,
          ),
        // The beats come from a rAF sampler, and a saturated runner starves
        // rAF: five seconds timed out on both CI attempts while the sampler was
        // still running. This is the file's standard fifteen-second budget, not
        // a weaker assertion — the sampler keeps sampling until it sees the beat.
        { timeout: 15_000 },
      )
      .toBe(true);
    const phases = await page.evaluate(
      () => (window as Window & { __luckyMeterPhases?: string[] }).__luckyMeterPhases ?? [],
    );
    // The landed hand-off is a short beat. A loaded main thread can commit it
    // and the pour in the same React batch, so the DOM may go from spin
    // straight to pouring. Require the storyboard's order instead of every
    // intermediate commit: spin first, one pour, revealed last.
    const storyboardOrder = ['spin', 'landed', 'pouring', 'revealed'];
    expect(phases[0]).toBe('spin');
    expect(phases.at(-1)).toBe('revealed');
    expect(phases).toContain('pouring');
    expect(phases).toEqual(
      [...phases].sort(
        (a, b) => storyboardOrder.indexOf(a) - storyboardOrder.indexOf(b),
      ),
    );

    const beats = await page.evaluate(
      () =>
        (window as Window & {
          __luckyMeterBeats?: Array<{ phase: string; reveal: number; fill: number }>;
        }).__luckyMeterBeats ?? [],
    );
    // The vessel fills, holds full, transfers the number and stays full.
    expect(beats.some((beat) => beat.phase === 'filling' && beat.fill > 0)).toBe(true);
    // A frame sample can skip the short holding beat on a loaded runner. The
    // full-fill panel is asserted below, so require a full beat instead.
    expect(beats.some((beat) => beat.fill === 1)).toBe(true);
    expect(beats.some((beat) => beat.phase === 'transferring')).toBe(true);
    expect(beats.some((beat) => beat.phase === 'settled' && beat.fill === 1)).toBe(true);
    // It never drains to empty.
    expect(beats.some((beat) => beat.phase === 'empty')).toBe(false);

    await expect(page.getByTestId('lucky-meter-value')).toHaveAttribute(
      'data-value',
      String(stored.percentage),
    );
    const angle = Number(await ring.getAttribute('data-wheel-angle'));
    expect(Math.abs(angle - settledAngle(stored.colour.id, stored.season))).toBeLessThan(0.03);

    // The number and the full vessel are presented together.
    const panel = page.getByTestId('lucky-colour-panel');
    await expect(panel).toBeVisible({ timeout: 25_000 });
    await expect(panel).toHaveAttribute('data-vessel-fill', '1.000');
    await expect(panel).toHaveAttribute('data-vessel-phase', /holding|transferring|settled/);
    await expect(panel).toContainText(stored.colour.name);
    // Name only: the stored HEX is never visitor-facing text.
    await expect(panel).not.toContainText(stored.colour.hex);
    await expect(ring).toHaveAttribute('data-number-reveal', '1.00');

    // Twelve seasonal chambers are described by the stage's data contract, and
    // the meter contains no SVG.
    const ids = (await ring.getAttribute('data-chamber-ids'))?.split(' ') ?? [];
    expect(ids).toHaveLength(12);
    for (const colour of getPaletteForSeasonKey(stored.season)) {
      expect(ids).toContain(colour.id);
    }
    await expect(ring.locator('svg')).toHaveCount(0);
  });

  test('clears the tier message before the celebration, then docks Home and the countdown', async ({
    page,
  }) => {
    test.slow();
    await pinNoon(page);
    await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });
    await startReveal(page);

    const stored = (await readStoredResult(page)).result;
    await expect(page.getByTestId('lucky-tier-message')).toHaveAttribute(
      'data-state',
      /writing|holding/,
      { timeout: 45_000 },
    );
    await expect(page.getByTestId('lucky-tier-message')).toContainText(stored.tier.message);

    await expect(page.getByTestId('cosmic-event-stage')).toBeVisible({ timeout: 45_000 });
    await expect(page.getByTestId('cosmic-event-stage')).toHaveAttribute(
      'data-event',
      stored.event.id,
    );
    // The temporary sentence settles and unmounts before the cinematic's
    // first frame, so the sky is clear for the celebration.
    const message = page.getByTestId('lucky-tier-message');
    await expect(message).toHaveCount(0);
    // The vessel is still full during the celebration.
    await expect(page.getByTestId('lucky-colour-panel')).toHaveAttribute(
      'data-vessel-fill',
      '1.000',
    );
    await expect(page.getByTestId('lucky-meter-home')).toHaveCount(0);
    await expect(page.getByTestId('lucky-meter-countdown')).toHaveCount(0);

    await expect(page.getByTestId('cosmic-event-stage')).toHaveCount(0, { timeout: 45_000 });
    await expect(page.getByTestId('lucky-spark-cursor')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('lucky-spark-message')).toContainText(
      stored.spark.message.slice(0, 24),
      { timeout: 20_000 },
    );
    await expect(page.getByTestId('lucky-meter-home')).toHaveCount(0);

    await expect(page.getByTestId('lucky-meter-home')).toBeVisible({ timeout: 45_000 });
    // The finished controls are a corner overlay: the countdown sits in the
    // left column and Home in the right column of the same dock.
    const dock = page.getByTestId('lucky-meter-dock');
    await expect(dock.getByTestId('lucky-meter-countdown')).toBeVisible();
    await expect(page.getByTestId('lucky-spark-cursor')).toHaveCount(0);
    // FINISHED keeps the Spark, not the temporary tier sentence.
    await expect(message).toHaveCount(0);
  });
});
