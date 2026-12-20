import { expect, test } from '@playwright/test';
import {
  RETIRED_WINTER_COLOURS,
  getPaletteForSeasonKey,
} from '../../app/lib/lucky-meter/sparks-and-seasonal-colours';
import { colourPointerRotation } from '../../app/lib/lucky-meter/reveal';
import {
  SEASONS,
  SEASON_DATES,
  buildState,
  pinNoon,
  readStoredResult,
  seasonColour,
  seed,
  startReveal,
  waitForStart,
} from './helpers/lucky-meter-state';

/**
 * Daily Resonance stored-state coverage: approved fallbacks and the refresh
 * policy, the seasonal palettes, the resume points, reduced motion and the CSS
 * fallback when WebGL is unavailable.
 *
 * Every test seeds Local Storage before the page loads, so the file is
 * deterministic and independent of the cinematic suite. It was split out of
 * `lucky-meter-daily-resonance.spec.ts` so it can run on a second worker
 * instead of waiting behind the storyboard.
 */
test.describe('Daily Resonance approved fallbacks and refresh policy', () => {
  test('keeps the complete CSS meter when WebGL is unavailable', async ({
    page,
  }) => {
    test.slow();
    await pinNoon(page);
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function getContextWithoutWebGL(
        this: HTMLCanvasElement,
        type: string,
        ...args: unknown[]
      ) {
        if (typeof type === 'string' && /webgl/i.test(type)) return null;
        return (
          original as unknown as (...parameters: unknown[]) => unknown
        ).call(this, type, ...args);
      } as typeof HTMLCanvasElement.prototype.getContext;
    });
    await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('lucky-meter-fallback')).toBeVisible();
    await startReveal(page);

    const ring = page.getByTestId('lucky-meter-ring');
    await expect(ring).toHaveAttribute('data-meter-renderer', 'fallback', {
      timeout: 20_000,
    });
    await expect(ring).toHaveAttribute('data-pointer', '7.5');
    await expect(ring.locator('svg')).toHaveCount(0);
    // The fallback still draws the wheel, pointer, vessel and beam from CSS.
    await expect(page.locator('.lucky-meter-fallback__wheel')).toBeVisible();
    await expect(page.locator('.lucky-meter-fallback__pointer')).toBeVisible();
    await expect(page.locator('.lucky-meter-fallback__arm')).toBeVisible();
    await expect(page.locator('.lucky-meter-fallback__vessel')).toBeVisible();

    const panel = page.getByTestId('lucky-colour-panel');
    await expect(panel).toHaveAttribute('data-vessel-phase', 'filling', {
      timeout: 25_000,
    });
    await expect
      .poll(async () => Number(await panel.getAttribute('data-vessel-fill')))
      .toBeGreaterThan(0);

    await expect(panel).toHaveAttribute('data-vessel-phase', 'settled', {
      timeout: 30_000,
    });
    await expect(panel).toHaveAttribute('data-vessel-fill', '1.000');
    await expect(page.getByTestId('lucky-vessel-highlight')).toHaveClass(
      /is-active/,
    );
    await expect(page.getByTestId('lucky-number-panel')).toBeVisible();
  });

  test('restarts a refresh celebration at the full 12,000 ms (D12)', async ({
    page,
  }) => {
    await pinNoon(page);
    await seed(
      page,
      buildState({
        tierId: 'medium',
        started: true,
        messageCompleted: true,
        eventCompleted: false,
        sparkCompleted: false,
        stageDurationMs: 9000,
      }),
    );

    const stage = page.getByTestId('cosmic-event-stage');
    await expect(stage).toBeVisible({ timeout: 15_000 });
    await expect(stage).toHaveAttribute('data-duration', '12000');
    const stored = (await readStoredResult(page)).result;
    await expect(page.getByTestId('lucky-meter-value')).toHaveAttribute(
      'data-value',
      String(stored.percentage),
    );
    await expect(page.getByTestId('lucky-number-value')).toHaveAttribute(
      'data-value',
      String(stored.luckyNumber),
    );
    // A restored reading keeps its full vessel.
    await expect(page.getByTestId('lucky-colour-panel')).toHaveAttribute(
      'data-vessel-fill',
      '1.000',
    );
    await expect(page.getByTestId('lucky-meter-home')).toHaveCount(0);
  });

  test('presents the reading, Spark and dock at once under reduced motion', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await pinNoon(page);
    await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });

    const button = await waitForStart(page);
    await button.click();
    const stored = (await readStoredResult(page)).result;

    await expect(page.getByTestId('lucky-meter-value')).toHaveAttribute(
      'data-value',
      String(stored.percentage),
    );
    await expect(page.getByTestId('lucky-number-value')).toHaveAttribute(
      'data-value',
      String(stored.luckyNumber),
    );
    await expect(page.getByTestId('lucky-spark-finale')).toHaveAttribute(
      'data-state',
      'written',
    );
    await expect(page.getByTestId('cosmic-event-stage')).toHaveCount(0);
    // The exact sentence is shown whole, with no typing and no fade.
    await expect(page.getByTestId('lucky-tier-message')).toHaveAttribute(
      'data-state',
      'holding',
    );
    await expect(page.getByTestId('lucky-tier-message')).toHaveAttribute(
      'data-settled',
      'true',
    );
    await expect(page.getByTestId('lucky-tier-message')).toContainText(
      stored.tier.message,
    );
    const dock = page.getByTestId('lucky-meter-dock');
    await expect(dock.getByTestId('lucky-meter-home')).toBeVisible();
    await expect(dock.getByTestId('lucky-meter-countdown')).toBeVisible();
    await expect(page.getByTestId('lucky-colour-panel')).toHaveAttribute(
      'data-vessel-fill',
      '1.000',
    );
  });
});

test.describe('Daily Resonance seasonal palettes', () => {
  for (const season of SEASONS) {
    test(`${season} renders its own twelve exact colours and panel values`, async ({
      page,
    }) => {
      test.slow();
      const colour = seasonColour(season, 3);
      const dateKey = SEASON_DATES[season].slice(0, 10);
      await page.clock.setFixedTime(new Date(SEASON_DATES[season]));
      await seed(
        page,
        buildState({
          tierId: 'medium',
          season,
          colour,
          started: true,
          dateKey,
        }),
      );

      const palette = getPaletteForSeasonKey(season);
      const ring = page.getByTestId('lucky-meter-ring');
      // The stored reading hydrates after first paint; wait for its palette.
      // The stage shows a single placeholder chamber until then, so allow the
      // same generous hydration budget the other stored-state waits use.
      await expect
        .poll(
          async () =>
            ((await ring.getAttribute('data-chamber-ids'))?.split(' ') ?? [])
              .length,
          { timeout: 60_000 },
        )
        .toBe(12);
      const ids =
        (await ring.getAttribute('data-chamber-ids'))?.split(' ') ?? [];
      for (const entry of palette) expect(ids).toContain(entry.id);

      // The panel is committed in the same hydration the chamber wait above
      // observes, but the dev server can still navigate the page afterwards
      // (run 46813451482: the panel was missing while Playwright waited for a
      // navigation to finish). Read it with the same budget the sibling
      // stored-state assertion in this block uses instead of the 5 s default.
      const paletteTimeout = { timeout: 30_000 };
      const panel = page.getByTestId('lucky-colour-panel');
      await expect(panel).toContainText(colour.name, paletteTimeout);
      // The colour is presented by its readable name only. The stored HEX must
      // never reach the visitor as text.
      await expect(panel).not.toContainText(colour.hex, paletteTimeout);
      await expect(panel).toContainText(
        season.charAt(0).toUpperCase() + season.slice(1),
        paletteTimeout,
      );
    });
  }

  test('keeps a retired winter reading on its original wheel and chamber', async ({
    page,
  }) => {
    test.slow();
    const dateKey = '2027-01-15';
    const winter = getPaletteForSeasonKey('winter');
    const oldAurora = RETIRED_WINTER_COLOURS[5];
    await page.clock.setFixedTime(new Date('2027-01-15T12:00:00'));
    await seed(
      page,
      buildState({
        tierId: 'medium',
        season: 'winter',
        colour: oldAurora,
        dateKey,
        started: true,
      }),
    );

    const ring = page.getByTestId('lucky-meter-ring');
    await expect(ring).toHaveAttribute(
      'data-chamber-ids',
      RETIRED_WINTER_COLOURS.map((colour) => colour.id).join(' '),
      { timeout: 30_000 },
    );
    await expect(ring).toHaveAttribute('data-colour-id', oldAurora.id, {
      timeout: 30_000,
    });
    await expect(ring).toHaveAttribute(
      'data-wheel-angle',
      colourPointerRotation(oldAurora.id, RETIRED_WINTER_COLOURS).toFixed(2),
      { timeout: 30_000 },
    );

    const panel = page.getByTestId('lucky-colour-panel');
    await expect(panel).toContainText('Aurora Green', { timeout: 30_000 });
    await expect(panel).not.toContainText('#4E9E7E');
    await expect(page.getByTestId('lucky-colour-chip')).toHaveCSS(
      'background-color',
      'rgb(78, 158, 126)',
    );

    const stored = await readStoredResult(page);
    expect(stored.result.colour).toMatchObject({
      id: 'winter-aurora-green',
      name: 'Aurora Green',
      hex: '#4E9E7E',
    });
    // The active season is still winter; only the historical display is retired.
    expect(winter.some((colour) => colour.id === oldAurora.id)).toBe(false);
  });

  test('keeps a legacy stored colour intact instead of rerolling it', async ({
    page,
  }) => {
    test.slow();
    await pinNoon(page);
    const legacy = {
      id: 'maple-red',
      name: 'Maple Red',
      hex: '#B52B32',
      light: false,
      texture: { finish: 'satin', grain: 0.2, sheen: 0.3 },
    };
    await seed(
      page,
      buildState({ tierId: 'medium', colour: legacy, started: true }),
    );

    const panel = page.getByTestId('lucky-colour-panel');
    await expect(panel).toContainText('Maple Red', { timeout: 30_000 });
    // The legacy value is preserved in storage and as the chip's colour, but it
    // is never printed: visitors read the name.
    await expect(panel).not.toContainText('#B52B32');
  });
});

test.describe('Daily Resonance resume points', () => {
  test('resumes the message and celebration after the reveal', async ({
    page,
  }) => {
    test.slow();
    await pinNoon(page);
    const state = buildState({
      tierId: 'medium',
      started: true,
      messageCompleted: false,
      eventCompleted: false,
      sparkCompleted: false,
    });
    await seed(page, state);

    await expect(page.getByTestId('lucky-tier-message')).toHaveAttribute(
      'data-state',
      /writing|holding/,
      { timeout: 60_000 },
    );
    await expect(page.getByTestId('cosmic-event-stage')).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.getByTestId('lucky-meter-home')).toHaveCount(0);
    // The message is written now and cleared before the resumed cinematic.
    await expect(page.getByTestId('lucky-tier-message')).toHaveCount(0);
  });

  test('resumes the Spark writing after the celebration', async ({ page }) => {
    test.slow();
    await pinNoon(page);
    await seed(
      page,
      buildState({
        tierId: 'low',
        started: true,
        messageCompleted: true,
        eventCompleted: true,
        sparkCompleted: false,
      }),
    );

    await expect(page.getByTestId('cosmic-event-stage')).toHaveCount(0);
    await expect(page.getByTestId('lucky-spark-cursor')).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByTestId('lucky-spark-finale')).toHaveAttribute(
      'data-state',
      'written',
      { timeout: 30_000 },
    );
    await expect(page.getByTestId('lucky-meter-home')).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByTestId('lucky-meter-countdown')).toBeVisible();
  });

  test('shows a completed reading without replaying the cinematic', async ({
    page,
  }) => {
    // A loaded mobile runner can spend more than the 5-second expect default
    // hydrating the route before the restored finale mounts.
    test.slow();
    await pinNoon(page);
    await seed(page, buildState({ tierId: 'high', started: true }));

    await expect(page.getByTestId('lucky-spark-finale')).toHaveAttribute(
      'data-state',
      'written',
      { timeout: 30_000 },
    );
    await expect(page.getByTestId('lucky-meter-home')).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByTestId('lucky-meter-countdown')).toBeVisible();
    await expect(page.getByTestId('cosmic-event-stage')).toHaveCount(0);
    await expect(page.getByTestId('lucky-colour-panel')).toHaveAttribute(
      'data-vessel-fill',
      '1.000',
    );
    await expect(page.getByTestId('lucky-tier-message')).toHaveCount(0);
  });
});

test.describe('Daily Resonance reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('presents the whole reading calmly and docks Home at once', async ({
    page,
  }) => {
    await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });
    const button = await waitForStart(page);
    await button.click();

    await expect(page.getByTestId('lucky-number-panel')).toBeVisible();
    await expect(page.getByTestId('lucky-colour-panel')).toBeVisible();
    await expect(page.getByTestId('lucky-spark-finale')).toHaveAttribute(
      'data-state',
      'written',
    );
    await expect(page.getByTestId('lucky-spark-cursor')).toHaveCount(0);
    await expect(page.getByTestId('cosmic-event-stage')).toHaveCount(0);
    await expect(page.getByTestId('lucky-tier-message')).toHaveAttribute(
      'data-state',
      'holding',
    );
    await expect(page.getByTestId('lucky-tier-message')).toHaveAttribute(
      'data-settled',
      'true',
    );
    await expect(page.getByTestId('lucky-meter-home')).toBeVisible();
    await expect(page.getByTestId('lucky-meter-countdown')).toBeVisible();
    await expect(page.getByTestId('lucky-meter-value')).not.toHaveAttribute(
      'data-value',
      '0',
    );

    // The completed vessel is highlighted by its static rim glow, not by the
    // 1.6 s scale and opacity animation used when motion is allowed.
    const highlight = page.getByTestId('lucky-vessel-highlight');
    await expect(highlight).toHaveClass(/is-active/);
    await expect(highlight).toHaveCSS('animation-name', 'none');
  });
});

test.describe('Daily Resonance WebGL fallback', () => {
  test('settles on the CSS meter when WebGL is unavailable', async ({
    page,
  }) => {
    const failures: string[] = [];
    page.on('pageerror', (error) => failures.push(String(error)));

    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function getContext(
        this: HTMLCanvasElement,
        type: string,
        ...rest: unknown[]
      ) {
        if (typeof type === 'string' && type.includes('webgl')) return null;
        return (original as (...args: unknown[]) => unknown).call(
          this,
          type,
          ...rest,
        );
      } as typeof HTMLCanvasElement.prototype.getContext;
    });

    await pinNoon(page);
    await seed(page, buildState({ tierId: 'medium', started: true }));
    const ring = page.getByTestId('lucky-meter-ring');
    await expect(ring).toHaveAttribute('data-meter-renderer', 'fallback');
    await expect(ring.locator('svg')).toHaveCount(0);
    await expect(page.getByTestId('lucky-meter-fallback')).toBeVisible();
    await expect(page.getByTestId('lucky-meter-home')).toBeVisible();
    await expect(page.getByTestId('lucky-number-panel')).toBeVisible();
    await expect(page.getByTestId('lucky-colour-panel')).toHaveAttribute(
      'data-vessel-fill',
      '1.000',
    );
    expect(failures).toEqual([]);
  });
});
