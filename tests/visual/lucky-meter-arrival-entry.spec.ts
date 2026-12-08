import { expect, test } from '@playwright/test';
import { waitForStart } from './helpers/lucky-meter-state';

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
      const press = { opening: false };
      (window as Window & { __luckyMeterPress?: typeof press }).__luckyMeterPress = press;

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
      };

      // `document.documentElement` is still null at document-start, so observe
      // the document itself, which exists for the whole navigation.
      new MutationObserver(inspect).observe(document, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['data-opening'],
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
        (window as Window & { __luckyMeterPress?: { opening: boolean } })
          .__luckyMeterPress,
    );
    // The control reported the press while the route was still loading. This is
    // the acknowledgement that used to be missing, not an artificial delay.
    expect(press?.opening).toBe(true);

    // The leaves are already in place: there is no assembly or drop phase, and
    // the layer is decorative, so it stays out of the accessibility tree.
    const leaves = page.getByTestId('lucky-meter-arrival-leaves');
    await expect(leaves).toHaveAttribute('aria-hidden', 'true');
    await expect(leaves).toHaveAttribute('data-phase', /^(resting|lifting)$/);

    // The authored arrival still ends at the same gate.
    await waitForStart(page);
  });
});
