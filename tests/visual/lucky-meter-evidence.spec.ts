import { expect, test } from '@playwright/test';

/**
 * On-device performance evidence on the real Lucky Meter route.
 *
 * The panel is opt-in: a normal visit must contain no diagnostics DOM at all,
 * and only `?luckyMeterEvidence=1` may render it. When it is present it must
 * stay compact, legible and touch-transparent at every viewport the suite
 * already covers, including a 360 CSS-pixel phone.
 *
 * Runs on the desktop, 390 px and 412 px projects the suite already defines.
 */
test.describe('Lucky Meter performance evidence view', () => {
  test('is completely absent on a normal visit', async ({ page }) => {
    await page.goto('/lucky-meter');

    await expect(page.getByTestId('lucky-meter-evidence')).toHaveCount(0);
    await expect(page.getByText('Lucky Meter evidence')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Start My Lucky Meter/i })).toBeVisible();
  });

  test('is absent when the diagnostic flag is not exactly 1', async ({ page }) => {
    await page.goto('/lucky-meter?luckyMeterEvidence=0');

    await expect(page.getByTestId('lucky-meter-evidence')).toHaveCount(0);
  });

  test('appears for the opt-in flag and stays compact, legible and touch-transparent', async ({
    page,
  }) => {
    // The panel mounts on hydration, which a loaded shard can delay past the
    // default 30 s budget (Visual QA run 48077973939). Wait for the DOM first
    // and give hydration its own generous window instead of shortening an
    // assertion or accepting an unhydrated absence.
    test.setTimeout(120_000);
    await page.goto('/lucky-meter?luckyMeterEvidence=1', { waitUntil: 'domcontentloaded' });

    const panel = page.getByTestId('lucky-meter-evidence');
    await expect(panel).toBeVisible({ timeout: 60_000 });
    await expect(panel).toContainText('Lucky Meter evidence');
    await expect(panel).toContainText('Plan');
    await expect(panel).toContainText('refresh');
    await expect(panel).toContainText('Cosmic');
    await expect(panel).toContainText('Engine');

    const style = await panel.evaluate((element) => {
      const computed = getComputedStyle(element);
      return {
        pointerEvents: computed.pointerEvents,
        fontSize: Number.parseFloat(computed.fontSize),
      };
    });
    // The panel must never intercept a touch or pointer on the meter or Start.
    expect(style.pointerEvents).toBe('none');
    expect(style.fontSize).toBeGreaterThanOrEqual(10);

    const viewport = page.viewportSize();
    const box = await panel.boundingBox();
    expect(box).not.toBeNull();
    expect(viewport).not.toBeNull();
    if (!box || !viewport) return;

    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 0.5);
    // Compact: the panel occupies the upper corner, never the meter or dock.
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height * 0.6);

    const topmost = await page.evaluate(
      ({ x, y }) =>
        document.elementFromPoint(x, y)?.getAttribute('data-testid') ?? null,
      { x: box.x + box.width / 2, y: box.y + box.height / 2 },
    );
    expect(topmost).not.toBe('lucky-meter-evidence');
  });

  test('remains contained and legible at 360 CSS pixels', async ({ page }) => {
    // Same hydration wait as the compact-panel test, with its own budget.
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/lucky-meter?luckyMeterEvidence=1', { waitUntil: 'domcontentloaded' });

    const panel = page.getByTestId('lucky-meter-evidence');
    await expect(panel).toBeVisible({ timeout: 60_000 });

    const box = await panel.boundingBox();
    expect(box).not.toBeNull();
    if (!box) return;

    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(360);
    expect(box.y + box.height).toBeLessThanOrEqual(740 * 0.6);

    const fontSize = await panel.evaluate((element) =>
      Number.parseFloat(getComputedStyle(element).fontSize),
    );
    expect(fontSize).toBeGreaterThanOrEqual(10);
  });
});
