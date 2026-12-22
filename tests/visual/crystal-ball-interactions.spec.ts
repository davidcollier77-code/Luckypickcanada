import { test, expect, type Page } from '@playwright/test';
import { expectRecognizedCrystalBallGreeting } from './crystal-ball-greeting-assertions';

test.describe.configure({ timeout: 90_000 });

const DAILY_STORAGE_KEY = 'luckyPickCanada:crystalBallDailyFortune:v1';
const CRYSTAL_BALL_SHARE_URL = 'https://luckypickcanada.ca/crystal-ball';

async function seedDailyFortune(page: Page, fortune: string) {
  await page.addInitScript(
    ({ key, reading }) => {
      const now = new Date();
      const date = [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, '0'),
        String(now.getDate()).padStart(2, '0'),
      ].join('-');
      window.localStorage.setItem(
        key,
        JSON.stringify({
          date,
          fortuneUsed: true,
          fortune: reading,
          followUpUsed: false,
        }),
      );
    },
    { key: DAILY_STORAGE_KEY, reading: fortune },
  );
}

test('Crystal Ball delivers a greeting-led daily fortune, the leaf reveal, and one context-aware follow-up', async ({ page }) => {
  // This end-to-end flow includes a cold Next.js dev-server compile plus two
  // complete, intentionally animated responses; keep the test budget realistic.
  const requests: Record<string, unknown>[] = [];
  const fortune = 'A promising opportunity is approaching. Trust your instincts.';
  const followUp = 'The follow-up mists see a warm answer.';

  await page.route('**/api/oracle', async (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    requests.push(body);
    await new Promise((resolve) => setTimeout(resolve, 900));
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        reading: body.mode === 'follow-up' ? followUp : fortune,
        source: 'ai',
      }),
    });
  });

  await page.goto('/crystal-ball');

  const greeting = page.getByTestId('crystal-ball-greeting');
  await expectRecognizedCrystalBallGreeting(page, greeting.locator('.sr-only'));

  await expect(page.getByLabel('Time until daily reset')).toContainText(
    /Daily reset in \d{2}:\d{2}:\d{2}/,
  );

  const generateButton = page.getByRole('button', { name: /Generate My Fortune/i });
  const shareReading = page.getByRole('button', { name: 'Share This Reading' });
  await expect(generateButton).toBeEnabled();
  await expect(shareReading).toHaveCount(0);
  await expect(page.getByRole('textbox')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Ask a Follow-up Question/i })).toHaveCount(0);

  // The pre-reveal flash lasts 700 ms, so polling its class can miss it on a
  // loaded runner and report a flash that did happen as missing. Observe the
  // glow element's class mutations from before the click and assert the
  // recorded sequence instead: a slow poll can no longer hide the phase, and a
  // genuinely skipped phase still fails.
  await page.evaluate(() => {
    const glow = document.querySelector('[class*="ballInnerGlow"]');
    if (!(glow instanceof HTMLElement)) throw new Error('Crystal Ball glow element is missing');

    const readPhase = () => {
      const names = Array.from(glow.classList);
      if (names.some((name) => name.includes('ballInnerGlowPreRevealPulse'))) return 'preRevealPulse';
      if (names.some((name) => name.includes('ballInnerGlowLoading'))) return 'loading';
      if (names.some((name) => name.includes('ballInnerGlowPulse'))) return 'completionPulse';
      return 'idle';
    };

    const recorded = [readPhase()];
    Object.defineProperty(window, '__crystalBallGlowPhases', {
      value: recorded,
      configurable: true,
    });
    new MutationObserver(() => {
      const phase = readPhase();
      if (recorded[recorded.length - 1] !== phase) recorded.push(phase);
    }).observe(glow, { attributes: true, attributeFilter: ['class'] });
  });

  const glowPhases = () => page.evaluate(
    () => (window as unknown as { __crystalBallGlowPhases: string[] }).__crystalBallGlowPhases,
  );

  await generateButton.click();

  // The loading state drives the existing energy-gathering glow.
  await expect(page.getByRole('button', { name: /Consulting the Mists/i })).toBeVisible({ timeout: 2000 });
  await expect(shareReading).toHaveCount(0);
  const glowElement = page.locator('[class*="ballInnerGlow"]');
  await expect(glowElement).toHaveClass(/ballInnerGlowLoading/);

  const fortuneResult = page.locator('div[class*="fortunePanel"]');
  await expect(fortuneResult).toBeVisible({ timeout: 3000 });
  await expect(shareReading).toHaveCount(0);

  // Full text is available to assistive technology while the visible reveal is staged.
  await expect(fortuneResult.locator('.sr-only')).toHaveText(fortune);

  // A gold pre-reveal flash is followed by the duplicate leaf, with no text typed yet.
  await expect
    .poll(async () => (await glowPhases()).includes('preRevealPulse'), {
      timeout: 30_000,
      intervals: [100, 250, 500],
    })
    .toBe(true);
  const phasesSoFar = await glowPhases();
  expect(phasesSoFar.indexOf('preRevealPulse')).toBeGreaterThan(phasesSoFar.indexOf('loading'));
  await expect(page.locator('[class*="fortuneCharVisible"]')).toHaveCount(0);
  await expect(shareReading).toHaveCount(0);

  const fallingLeaf = page.locator('[class*="fallingLeafFlight"]');
  await expect(fallingLeaf).toBeVisible({ timeout: 2000 });
  await expect(shareReading).toHaveCount(0);
  const flightArtwork = fallingLeaf.locator('[class*="fallingLeafArtwork"]');
  await expect(flightArtwork).toBeVisible();

  // Wait until the browser has fully decoded the image before the synchronous evaluate check.
  await page.waitForFunction((el) => {
    const img = (el as HTMLElement).querySelector('img');
    return Boolean(img && img.complete && img.naturalWidth > 0);
  }, await flightArtwork.elementHandle());

  const flightAsset = await flightArtwork.evaluate((node) => {
    const picture = node as HTMLPictureElement;
    const image = picture.querySelector('img');
    return {
      tagName: picture.tagName,
      sources: Array.from(picture.querySelectorAll('source')).map((source) => ({
        type: source.type,
        srcSet: source.srcset,
      })),
      fallback: image?.getAttribute('src'),
      alt: image?.getAttribute('alt'),
      loaded: Boolean(image?.complete && image.naturalWidth > 0),
    };
  });
  expect(flightAsset.tagName).toBe('PICTURE');
  expect(flightAsset.sources).toEqual([
    { type: 'image/avif', srcSet: '/assets/golden-maple-leaf.avif' },
    { type: 'image/webp', srcSet: '/assets/golden-maple-leaf.webp' },
  ]);
  expect(flightAsset.fallback).toBe('/assets/golden-maple-leaf.svg');
  expect(flightAsset.alt).toBe('');
  expect(flightAsset.loaded).toBe(true);

  await expect(page.locator('[class*="fortuneCharVisible"]').first()).toBeVisible({ timeout: 4000 });
  await expect(shareReading).toHaveCount(0);
  const cursorLeaf = page.locator('[class*="goldenLeafCursor"]').first();
  await expect(cursorLeaf).toBeVisible();
  const cursorAsset = await cursorLeaf.evaluate((node) => {
    const picture = node as HTMLPictureElement;
    return {
      sources: Array.from(picture.querySelectorAll('source')).map((source) => ({
        type: source.type,
        srcSet: source.srcset,
      })),
      fallback: picture.querySelector('img')?.getAttribute('src'),
    };
  });
  expect(cursorAsset.sources).toEqual(flightAsset.sources);
  expect(cursorAsset.fallback).toBe(flightAsset.fallback);

  // The completion pulse follows the final typed character.
  await expect(glowElement).toHaveClass(/ballInnerGlowPulse/, { timeout: 15000 });
  await expect(shareReading).toHaveCount(0);

  // The follow-up is offered only after the reveal finishes, initially as a button.
  await expect(
    page.getByText('Curious about your fortune? Ask the Crystal Ball one follow-up question.'),
  ).toBeVisible({ timeout: 15000 });
  await expect(shareReading).toBeVisible();
  const openFollowUp = page.getByRole('button', { name: /Ask a Follow-up Question/i });
  await expect(openFollowUp).toBeVisible();
  await expect(page.getByRole('textbox')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Generate My Fortune/i })).toHaveCount(0);

  // The button is replaced by the designed input panel.
  await openFollowUp.click();
  await expect(openFollowUp).toHaveCount(0);
  const followUpPanel = page.locator('div[class*="followUpPanel"]');
  await expect(followUpPanel).toBeVisible();

  const followUpInput = page.getByRole('textbox', { name: 'Your follow-up question' });
  await expect(followUpInput).toBeVisible();
  await expect(followUpInput).toHaveAttribute('maxlength', '120');
  await expect(followUpInput).toHaveAttribute('rows', '5');

  const followUpButton = page.getByRole('button', { name: /Ask the Crystal Ball/i });
  await expect(followUpButton).toBeDisabled();

  await followUpInput.fill('Should I take the scenic route?');
  await expect(followUpPanel).toContainText('31/120');
  await expect(followUpButton).toBeEnabled();
  await followUpButton.click();

  // The panel is replaced by the question and the typed answer, and the
  // original fortune stays visible above them.
  const answer = page.getByTestId('crystal-ball-followup-answer');
  await expect(answer).toBeVisible({ timeout: 10000 });
  await expect(answer.locator('.sr-only')).toHaveText(followUp);
  await expect(answer).toContainText('You asked:');
  await expect(answer).toContainText('“Should I take the scenic route?”');
  await expect(answer.locator('[class*="goldenLeafCursor"]').first()).toBeVisible();
  await expect(followUpPanel).toHaveCount(0);
  await expect(page.getByRole('textbox')).toHaveCount(0);
  await expect(fortuneResult.locator('.sr-only')).toHaveText(fortune);
  await expect(answer).toContainText('That’s your follow-up for today.');

  expect(requests).toHaveLength(2);
  expect(requests[0]).toMatchObject({ mode: 'fortune' });
  expect(requests[1]).toMatchObject({
    mode: 'follow-up',
    question: 'Should I take the scenic route?',
    fortune,
  });

  // Native sharing receives the actual fortune and canonical page URL, and
  // never includes the visitor's follow-up question or answer.
  await page.evaluate(() => {
    const w = window as unknown as {
      __crystalBallShareCalls: Array<{
        title?: string;
        text?: string;
        url?: string;
      }>;
      __crystalBallClipboardWrites: string[];
    };
    w.__crystalBallShareCalls = [];
    w.__crystalBallClipboardWrites = [];
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async (payload: ShareData) => {
        w.__crystalBallShareCalls.push({
          title: payload.title,
          text: payload.text,
          url: payload.url,
        });
      },
    });
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          w.__crystalBallClipboardWrites.push(text);
        },
      },
    });
  });

  await shareReading.click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as unknown as { __crystalBallShareCalls: unknown[] })
            .__crystalBallShareCalls.length,
      ),
    )
    .toBe(1);
  const shareState = await page.evaluate(() => {
    const w = window as unknown as {
      __crystalBallShareCalls: Array<{
        title?: string;
        text?: string;
        url?: string;
      }>;
      __crystalBallClipboardWrites: string[];
    };
    return {
      calls: w.__crystalBallShareCalls,
      clipboardWrites: w.__crystalBallClipboardWrites,
    };
  });
  expect(shareState.calls).toHaveLength(1);
  const [sharedReading] = shareState.calls;
  expect(sharedReading.title).toContain('Crystal Ball');
  expect(sharedReading.title).toContain('Lucky Pick Canada');
  expect(sharedReading.url).toBe(CRYSTAL_BALL_SHARE_URL);
  expect(sharedReading.text).toContain('Lucky Pick Canada');
  expect(sharedReading.text).toContain(fortune);
  expect(sharedReading.text).not.toContain('Should I take the scenic route?');
  expect(sharedReading.text).not.toContain(followUp);
  expect(shareState.clipboardWrites).toEqual([]);
  await expect(
    page.locator('div[class*="fortuneShare"] [role="status"]'),
  ).toHaveText('Crystal Ball reading shared.');

  // A refresh restores the daily fortune and the used-follow-up allowance, but
  // never the question or the answer text.
  await page.reload();
  await expect(page.locator('div[class*="fortunePanel"] .sr-only')).toHaveText(fortune);
  await expect(shareReading).toBeVisible();
  await expect(shareReading).toBeEnabled();
  await expect(page.getByTestId('crystal-ball-followup-answer')).toHaveCount(0);
  await expect(page.getByText('You asked:', { exact: false })).toHaveCount(0);
  await expect(page.getByRole('textbox')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Ask a Follow-up Question/i })).toHaveCount(0);
  await expect(page.getByText(/You’ve used today’s follow-up question/)).toBeVisible();
  expect(requests).toHaveLength(2);
});

test('Crystal Ball reading share copies the complete message when native sharing is unavailable', async ({
  page,
}) => {
  const fortune = 'A steady library fortune is ready to copy.';
  await seedDailyFortune(page, fortune);
  await page.goto('/crystal-ball');

  const shareReading = page.getByRole('button', { name: 'Share This Reading' });
  await expect(shareReading).toBeVisible({ timeout: 15000 });
  await expect(page.locator('div[class*="fortunePanel"] .sr-only')).toHaveText(fortune);

  await page.evaluate(() => {
    const w = window as unknown as {
      __crystalBallClipboardWrites: string[];
    };
    w.__crystalBallClipboardWrites = [];
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: undefined,
    });
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          w.__crystalBallClipboardWrites.push(text);
        },
      },
    });
  });

  await shareReading.click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as unknown as { __crystalBallClipboardWrites: string[] })
            .__crystalBallClipboardWrites.length,
      ),
    )
    .toBe(1);
  const clipboardWrites = await page.evaluate(
    () =>
      (window as unknown as { __crystalBallClipboardWrites: string[] })
        .__crystalBallClipboardWrites,
  );
  expect(clipboardWrites).toHaveLength(1);
  expect(clipboardWrites[0]).toContain('Lucky Pick Canada');
  expect(clipboardWrites[0]).toContain(fortune);
  expect(clipboardWrites[0]).toContain(CRYSTAL_BALL_SHARE_URL);
  await expect(
    page.locator('div[class*="fortuneShare"] [role="status"]'),
  ).toHaveText('Crystal Ball reading copied.');
});

test('Crystal Ball reading share treats AbortError as a quiet cancellation without clipboard fallback', async ({
  page,
}) => {
  const fortune = 'A cancelled share leaves this fortune available.';
  await seedDailyFortune(page, fortune);
  await page.goto('/crystal-ball');

  const shareReading = page.getByRole('button', { name: 'Share This Reading' });
  await expect(shareReading).toBeVisible({ timeout: 15000 });

  await page.evaluate(() => {
    const w = window as unknown as {
      __crystalBallShareCalls: unknown[];
      __crystalBallClipboardWrites: string[];
    };
    w.__crystalBallShareCalls = [];
    w.__crystalBallClipboardWrites = [];
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async (payload: ShareData) => {
        w.__crystalBallShareCalls.push(payload);
        const error = new Error('Share cancelled');
        error.name = 'AbortError';
        throw error;
      },
    });
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          w.__crystalBallClipboardWrites.push(text);
        },
      },
    });
  });

  await shareReading.click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as unknown as { __crystalBallShareCalls: unknown[] })
            .__crystalBallShareCalls.length,
      ),
    )
    .toBe(1);
  await page.evaluate(() => Promise.resolve());

  const clipboardWrites = await page.evaluate(
    () =>
      (window as unknown as { __crystalBallClipboardWrites: string[] })
        .__crystalBallClipboardWrites,
  );
  expect(clipboardWrites).toEqual([]);
  await expect(
    page.locator('div[class*="fortuneShare"] [role="status"]'),
  ).toHaveCount(0);
  await expect(shareReading).toBeVisible();
  await expect(shareReading).toBeEnabled();
});

test('Crystal Ball reading share offers a visible copy prompt when clipboard access is unavailable', async ({
  page,
}) => {
  const fortune = 'A prompt fallback keeps this complete fortune available.';
  await seedDailyFortune(page, fortune);
  await page.goto('/crystal-ball');

  const shareReading = page.getByRole('button', { name: 'Share This Reading' });
  await expect(shareReading).toBeVisible({ timeout: 15000 });

  await page.evaluate(() => {
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: undefined,
    });
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: undefined,
    });
  });

  let promptMessage = '';
  let promptDefaultValue = '';
  page.once('dialog', async (dialog) => {
    promptMessage = dialog.message();
    promptDefaultValue = dialog.defaultValue();
    await dialog.dismiss();
  });

  await shareReading.click();
  await expect(
    page.locator('div[class*="fortuneShare"] [role="status"]'),
  ).toHaveText('Copy your reading to share it.');
  expect(promptMessage).toBe('Copy your Crystal Ball reading:');
  expect(promptDefaultValue).toContain(fortune);
  expect(promptDefaultValue).toContain(CRYSTAL_BALL_SHARE_URL);
});
