import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/**
 * Province-marker interaction guard.
 *
 * The map's server render needs a database, and CI has none, so the stories
 * payload is answered from this local fixture instead. The client component,
 * the CSS and the click handlers under test are the real ones.
 */
const PROVINCES = [
  { code: 'YT', name: 'Yukon' },
  { code: 'NT', name: 'Northwest Territories' },
  { code: 'NU', name: 'Nunavut' },
  { code: 'BC', name: 'British Columbia' },
  { code: 'AB', name: 'Alberta' },
  { code: 'SK', name: 'Saskatchewan' },
  { code: 'MB', name: 'Manitoba' },
  { code: 'ON', name: 'Ontario' },
  { code: 'QC', name: 'Quebec' },
  { code: 'NB', name: 'New Brunswick' },
  { code: 'PE', name: 'Prince Edward Island' },
  { code: 'NS', name: 'Nova Scotia' },
  { code: 'NL', name: 'Newfoundland and Labrador' },
];

const mapStories = Array.from({ length: 22 }, (_, index) => {
  const province = PROVINCES[index % PROVINCES.length];
  const isCreatorNote = index === 4;
  const isVisitorStory = index === 21;
  const firstName =
    index === 0
      ? 'Sarah'
      : isCreatorNote
        ? 'David'
        : index < 2
          ? `Recent${index + 1}`
          : isVisitorStory
            ? 'Nora'
            : `Tester${province.code}`;

  return {
    id: String(index + 1),
    firstName,
    displayName: firstName,
    province: province.code,
    provinceName: province.name,
    preview: `Preview for ${province.name}.`,
    story: `Full story for ${province.name}.`,
    createdAt: new Date(Date.now() - (index < 2 ? (index + 1) * 3_600_000 : (48 + index) * 3_600_000)).toISOString(),
    reactionCount: 0,
    isStarterStory: !isCreatorNote && !isVisitorStory,
    isCreatorNote,
  };
});

const provinceCounts = mapStories.reduce<Record<string, number>>((counts, story) => {
  counts[story.province] = (counts[story.province] || 0) + 1;
  return counts;
}, {});

const PROVINCE_ORDER = PROVINCES.map((province) => province.code);

function pickDefaultProvince(counts: Record<string, number>) {
  let code = 'ON';
  let best = 0;
  for (const candidate of PROVINCE_ORDER) {
    const count = counts[candidate] || 0;
    if (count > best) {
      best = count;
      code = candidate;
    }
  }
  return code;
}

const defaultProvince = pickDefaultProvince(provinceCounts);

function buildMapPayload(url: URL) {
  const summaryOnly = url.searchParams.get('summary') === '1';
  const hours = url.searchParams.get('hours') === '24';
  const now = Date.now();
  const scopedStories = hours
    ? mapStories.filter((story) => now - Date.parse(story.createdAt) < 24 * 60 * 60 * 1000)
    : mapStories;
  const scopedCounts = scopedStories.reduce<Record<string, number>>((counts, story) => {
    counts[story.province] = (counts[story.province] || 0) + 1;
    return counts;
  }, {});
  const requestedProvince = url.searchParams.get('province');
  const selectedProvince = requestedProvince && PROVINCE_ORDER.includes(requestedProvince)
    ? requestedProvince
    : defaultProvince;
  const provinceStories = scopedStories
    .filter((story) => story.province === selectedProvince)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const limit = Number(url.searchParams.get('limit') ?? 3);
  const offset = Number(url.searchParams.get('offset') ?? 0);
  const stories = summaryOnly ? [] : provinceStories.slice(offset, offset + limit);
  const storyParam = url.searchParams.get('story');

  return {
    stories,
    linkedStory: mapStories.find((story) => story.id === storyParam) ?? null,
    provinceCounts: scopedCounts,
    allTimeProvinceCounts: provinceCounts,
    totalStories: mapStories.length,
    provincesWithStories: Object.keys(provinceCounts).length,
    recentStories: PROVINCES.flatMap((province) => scopedStories
      .filter((story) => story.province === province.code)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, 3)),
    defaultProvince,
    selectedProvince,
    provinceTotal: provinceStories.length,
    hasMore: offset + stories.length < provinceStories.length,
    isConfigured: true,
  };
}

/** The Maritime fan-out that the stylesheet applies at each width band. */
const MARITIME_FAN = {
  narrow: { NB: [72.5, 70.5], PE: [80, 69], NS: [84, 80] },
  wide: { NB: [74.5, 77.5], PE: [80, 71], NS: [85.5, 80.5] },
} as const;

async function openPopulatedMap(page: Page) {
  await page.route('**/api/lucky-stories*', async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    const url = new URL(route.request().url());
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(buildMapPayload(url)) });
  });
  const initialSummaryResponse = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return url.pathname === '/api/lucky-stories'
      && response.request().method() === 'GET'
      && url.searchParams.get('summary') === '1';
  });
  await page.goto('/map', { waitUntil: 'domcontentloaded' });
  const summaryResponse = await initialSummaryResponse;
  expect(summaryResponse.status()).toBe(200);

  // Interaction is what is under test, not the smooth-scroll animation: with it
  // enabled the artwork keeps moving while Playwright clicks and the click can
  // land beside the marker.
  await page.addStyleTag({ content: 'html { scroll-behavior: auto !important; }' });
  await expect(page.locator('.province-marker')).toHaveCount(PROVINCES.length, { timeout: 30_000 });
  await expect(page.locator('.map-statistics .map-statistic')).toHaveCount(1);
  await expect(page.locator('.map-statistics')).toContainText('Stories on the map (All-time)');
  await expect(page.locator('.map-statistics')).toContainText('22');
  await expect(page.getByText('Sarah', { exact: true })).toBeVisible();
  await expect(page.getByText('Sarah MacLeod', { exact: true })).toHaveCount(0);
  await expect(page.locator('.map-community-intro')).toContainText(
    'The starter stories are imagined examples to give the map something to explore. As people across Canada share their own lucky moments, their stories will join the collection too.',
  );
  await expect(page.locator('.map-community-intro')).not.toContainText(/fictional|vignette/i);
  await expect(page.locator('.map-story-panel')).not.toContainText(/fictional|vignette|visitor submission/i);
  await expect(page.locator('.map-statistics')).not.toContainText('Provinces with lucky moments');
  await expect(page.locator('.map-statistics')).not.toContainText('Mapped story markers');
  await expect(page.locator('.map-statistics')).toContainText('22');
}

test('every province marker selects only its own province when clicked', async ({ page }) => {
  test.setTimeout(120_000);
  await openPopulatedMap(page);
  const pressed = page.locator('.province-marker[aria-pressed="true"]');
  const panelHeading = page.locator('.map-story-panel p').first();

  for (const province of PROVINCES) {
    const marker = page.locator(`.province-marker[data-province="${province.code}"]`);
    // A plain click, not a forced one: this fails if another marker covers the target.
    await marker.click();
    await expect(marker).toHaveAttribute('aria-pressed', 'true');
    await expect(pressed).toHaveCount(1);
    await expect(panelHeading).toHaveText(province.name);
  }

  // Keyboard activation on a native button must reach the same state.
  await page.locator('.province-marker[data-province="BC"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.province-marker[data-province="BC"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(panelHeading).toHaveText('British Columbia');
});

test('the rolling 24-hour filter shows only the two recent stories', async ({ page }) => {
  await openPopulatedMap(page);
  await page.getByRole('button', { name: 'Last 24 Hours' }).click();
  const recentStoryCards = page.locator('.map-community-section section[aria-label$="recent stories"] button');
  await expect(recentStoryCards).toHaveCount(2);
  await expect(page.getByText('Sarah', { exact: true })).toBeVisible();
  await expect(page.getByText('Sarah MacLeod', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Recent2', { exact: true })).toBeVisible();
});

async function captureStoryShare(page: Page, provinceCode: string, storyId: string, storyHeading: string) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async (data: { title?: string; text?: string; url?: string }) => {
        (window as Window & { __luckyStoryShareData?: typeof data }).__luckyStoryShareData = data;
      },
    });
  });

  await openPopulatedMap(page);
  await page.locator(`.province-marker[data-province="${provinceCode}"]`).click();
  const storyCard = page.locator(`.map-story-card#story-${storyId}`);
  await expect(storyCard).toHaveCount(1);
  await expect(storyCard.getByRole('button', { name: storyHeading, exact: true })).toBeVisible();
  await storyCard.getByRole('button', { name: storyHeading, exact: true }).click();
  await storyCard.getByRole('button', { name: /Share This Story/ }).click();

  return page.evaluate(() =>
    (window as Window & {
      __luckyStoryShareData?: { title?: string; text?: string; url?: string };
    }).__luckyStoryShareData,
  );
}

test('shares a starter story with starter context and its original story URL', async ({ page }) => {
  const payload = await captureStoryShare(page, 'YT', '1', 'Sarah');
  expect(payload?.title).toBe('A Lucky Pick Canada starter story');
  expect(payload?.text).toContain('A starter story from Yukon.');
  expect(payload?.text).not.toMatch(/fictional|vignette|visitor submission|MacLeod/i);
  expect(payload?.url).toContain('story=1');
});

test('shares the creator note as a personal creator note', async ({ page }) => {
  const payload = await captureStoryShare(page, 'AB', '5', 'David');
  expect(payload?.title).toBe('A note from the creator of Lucky Pick Canada');
  expect(payload?.text).toContain('A personal note from the creator of Lucky Pick Canada.');
  expect(payload?.url).toContain('story=5');
});

test('shares genuine visitor stories as community submissions with first-name-only attribution', async ({ page }) => {
  const payload = await captureStoryShare(page, 'QC', '22', 'Nora');
  expect(payload?.title).toBe('Lucky Pick Canada community story from Nora');
  expect(payload?.text).toContain('A community story shared with Lucky Pick Canada.');
  expect(payload?.url).toContain('story=22');
});

test('province marker centres are their own hit targets and the Maritime fan is intact', async ({ page }) => {
  await openPopulatedMap(page);
  // The map sits below the fold; elementFromPoint only answers for points
  // inside the viewport, so the artwork must be scrolled into view first.
  await page.locator('.official-map-artwork').scrollIntoViewIfNeeded();
  const geometry = await page.evaluate(() => {
    const artwork = document.querySelector('.official-map-artwork')!.getBoundingClientRect();
    return [...document.querySelectorAll<HTMLElement>('.province-marker')].map((marker) => {
      const rect = marker.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const hit = document.elementFromPoint(cx, cy);
      // The transparent ::before ring is part of the effective target (PR #1774).
      const ring = Number.parseFloat(getComputedStyle(marker, '::before').top);
      const ringPx = Number.isFinite(ring) ? Math.abs(ring) : 0;
      return {
        code: marker.dataset.province!,
        size: Math.round(rect.width * 10) / 10,
        effectiveSize: Math.round((rect.width + ringPx * 2) * 10) / 10,
        cx: Math.round(cx * 10) / 10,
        cy: Math.round(cy * 10) / 10,
        x: Math.round(((cx - artwork.left) / artwork.width) * 1000) / 10,
        y: Math.round(((cy - artwork.top) / artwork.height) * 1000) / 10,
        hitsSelf: hit ? hit.closest('.province-marker') === marker : false,
      };
    });
  });

  for (const marker of geometry) {
    expect(marker.hitsSelf, `${marker.code} centre is covered`).toBe(true);
    expect(marker.effectiveSize, `${marker.code} is below the 24 px target floor`).toBeGreaterThanOrEqual(24);
  }

  for (let i = 0; i < geometry.length; i += 1) {
    for (let j = i + 1; j < geometry.length; j += 1) {
      const a = geometry[i];
      const b = geometry[j];
      const distance = Math.hypot(a.cx - b.cx, a.cy - b.cy);
      expect(distance, `${a.code}/${b.code} markers overlap`).toBeGreaterThan(Math.min(a.size, b.size));
    }
  }

  const width = page.viewportSize()?.width ?? 0;
  const fan = width <= 620 ? MARITIME_FAN.narrow : MARITIME_FAN.wide;
  for (const [code, [x, y]] of Object.entries(fan)) {
    const marker = geometry.find((entry) => entry.code === code)!;
    expect(Math.abs(marker.x - x), `${code} left position`).toBeLessThanOrEqual(0.6);
    expect(Math.abs(marker.y - y), `${code} top position`).toBeLessThanOrEqual(0.6);
  }
});
