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

type MapStory = {
  id: string;
  firstName: string;
  displayName: string;
  province: string;
  provinceName: string;
  preview: string;
  story: string;
  createdAt: string;
  reactionCount: number;
  isStarterStory: boolean;
  isCreatorNote: boolean;
};

const mapStories: MapStory[] = Array.from({ length: 22 }, (_, index) => {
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

function createMapStory(overrides: Partial<MapStory> & { id: string; province: string }): MapStory {
  const province = PROVINCES.find((entry) => entry.code === overrides.province);
  if (!province) throw new Error(`Unknown province ${overrides.province}`);
  const firstName = overrides.firstName ?? `Starter${overrides.id}`;

  return {
    id: overrides.id,
    firstName,
    displayName: firstName,
    province: province.code,
    provinceName: province.name,
    preview: `Preview ${overrides.id}.`,
    story: `Full story ${overrides.id}.`,
    createdAt: new Date().toISOString(),
    reactionCount: 0,
    isStarterStory: false,
    isCreatorNote: false,
    ...overrides,
  };
}

const provinceCounts = mapStories.reduce<Record<string, number>>((counts, story) => {
  counts[story.province] = (counts[story.province] || 0) + 1;
  return counts;
}, {});

const PROVINCE_ORDER = PROVINCES.map((province) => province.code);

function countByProvince(stories: MapStory[]) {
  return stories.reduce<Record<string, number>>((counts, story) => {
    counts[story.province] = (counts[story.province] || 0) + 1;
    return counts;
  }, {});
}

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

function buildMapPayload(url: URL, stories: MapStory[] = mapStories) {
  const summaryOnly = url.searchParams.get('summary') === '1';
  const hours = url.searchParams.get('hours') === '24';
  const now = Date.now();
  const scopedStories = hours
    ? stories.filter((story) => now - Date.parse(story.createdAt) < 24 * 60 * 60 * 1000)
    : stories;
  const scopedCounts = countByProvince(scopedStories);
  const allCounts = countByProvince(stories);
  const defaultProvinceForStories = pickDefaultProvince(allCounts);
  const requestedProvince = url.searchParams.get('province');
  const selectedProvince = requestedProvince && PROVINCE_ORDER.includes(requestedProvince)
    ? requestedProvince
    : defaultProvinceForStories;
  const provinceStories = scopedStories
    .filter((story) => story.province === selectedProvince)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const limit = Number(url.searchParams.get('limit') ?? 3);
  const offset = Number(url.searchParams.get('offset') ?? 0);
  const storiesPage = summaryOnly ? [] : provinceStories.slice(offset, offset + limit);
  const storyParam = url.searchParams.get('story');

  return {
    stories: storiesPage,
    linkedStory: stories.find((story) => story.id === storyParam) ?? null,
    provinceCounts: scopedCounts,
    allTimeProvinceCounts: allCounts,
    totalStories: stories.length,
    provincesWithStories: Object.keys(allCounts).length,
    recentStories: PROVINCES.flatMap((province) => scopedStories
      .filter((story) => story.province === province.code)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, 3)),
    defaultProvince: defaultProvinceForStories,
    selectedProvince,
    provinceTotal: provinceStories.length,
    pageStoryCount: storiesPage.length,
    generatedAt: new Date(now).toISOString(),
    hasMore: offset + storiesPage.length < provinceStories.length,
    isConfigured: true,
  };
}

/** The Maritime fan-out that the stylesheet applies at each width band. */
const MARITIME_FAN = {
  narrow: { NB: [72.5, 70.5], PE: [80, 69], NS: [84, 80] },
  wide: { NB: [74.5, 77.5], PE: [80, 71], NS: [85.5, 80.5] },
} as const;

type OpenMapOptions = {
  stories?: MapStory[];
  modifyPayload?: (payload: ReturnType<typeof buildMapPayload>, url: URL) => unknown;
  onRequest?: (url: URL) => void;
  delayMs?: (url: URL) => number;
  statusFor?: (url: URL) => number;
};

async function openPopulatedMap(page: Page, options: OpenMapOptions = {}) {
  const { stories = mapStories, modifyPayload, onRequest, delayMs, statusFor } = options;
  await page.route('**/api/lucky-stories*', async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    const url = new URL(route.request().url());
    onRequest?.(url);
    const delay = delayMs?.(url) ?? 0;
    if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
    const payload = buildMapPayload(url, stories);
    const status = statusFor?.(url) ?? 200;
    const body = status === 200 ? (modifyPayload ? modifyPayload(payload, url) : payload) : { error: 'Temporarily unavailable' };
    await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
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
  const expectedMarkers = new Set(stories.map((story) => story.province)).size;
  await expect(page.locator('.province-marker')).toHaveCount(expectedMarkers, { timeout: 30_000 });
  await expect(page.locator('.map-statistics .map-statistic')).toHaveCount(1);
  await expect(page.locator('.map-statistics')).toContainText('Stories on the map (All-time)');
  await expect(page.locator('.map-statistics')).toContainText(String(stories.length));
  if (stories === mapStories) {
    await expect(page.getByText('Sarah', { exact: true })).toBeVisible();
    await expect(page.getByText('Sarah MacLeod', { exact: true })).toHaveCount(0);
  }
  await expect(page.locator('.map-community-intro')).toContainText(
    'The starter stories are imagined examples to give the map something to explore. As people across Canada share their own lucky moments, their stories will join the collection too.',
  );
  await expect(page.locator('.map-community-intro')).not.toContainText(/fictional|vignette/i);
  await expect(page.locator('.map-story-panel')).not.toContainText(/fictional|vignette|visitor submission/i);
  await expect(page.locator('.map-statistics')).not.toContainText('Provinces with lucky moments');
  await expect(page.locator('.map-statistics')).not.toContainText('Mapped story markers');
  await expect(page.locator('.map-statistics')).toContainText(String(stories.length));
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

test('All-Time and Last 24 Hours agree across markers, province feed, counts and nationwide activity', async ({ page }) => {
  test.setTimeout(120_000);
  const requests: URL[] = [];
  await openPopulatedMap(page, { onRequest: (url) => requests.push(url) });

  // All-Time: all 22 stories are visible everywhere and the all-time total stays intact.
  await expect(page.locator('.province-marker')).toHaveCount(13);
  await expect(page.locator('.province-marker.has-stories')).toHaveCount(13);
  await expect(page.locator('.province-marker[data-province="YT"]')).toHaveAttribute('aria-label', 'Yukon: 2 lucky stories');
  await expect(page.locator('.province-marker[data-province="NT"]')).toHaveAttribute('aria-label', 'Northwest Territories: 2 lucky stories');
  await expect(page.locator('.map-story-panel')).toContainText('Ontario');
  await expect(page.locator('.map-story-panel')).toContainText('2 lucky stories');
  await expect(page.locator('.map-story-card')).toHaveCount(2);
  await expect(page.locator('.province-select-card').filter({ hasText: 'Ontario' })).toContainText('2 stories');
  const activityCards = page.locator('.map-activity-card');
  await expect(activityCards).toHaveCount(22);

  requests.length = 0;
  await page.getByRole('button', { name: 'Last 24 Hours' }).click();

  // Only the two rolling-window stories remain in every surface.
  await expect(page.locator('.province-marker')).toHaveCount(13);
  await expect(page.locator('.province-marker.has-stories')).toHaveCount(2);
  await expect(page.locator('.province-marker[data-province="YT"]')).toHaveAttribute('aria-label', 'Yukon: 1 lucky story');
  await expect(page.locator('.province-marker[data-province="NT"]')).toHaveAttribute('aria-label', 'Northwest Territories: 1 lucky story');
  await expect(page.locator('.province-marker[data-province="ON"]')).toHaveAttribute('aria-label', 'Ontario: 0 lucky stories');
  await expect(page.locator('.province-marker[data-province="YT"] .marker-count')).toHaveText('1');
  await expect(page.locator('.province-marker[data-province="ON"] .marker-count')).toHaveText('0');
  // Ontario has no story inside the rolling window: the panel and feed agree with the map.
  await expect(page.locator('.map-story-panel')).toContainText('0 lucky stories');
  await expect(page.locator('.map-story-panel')).toContainText('No stories from Ontario in the last 24 hours yet');
  await expect(page.locator('.map-story-card')).toHaveCount(0);
  await expect(page.locator('.province-select-card').filter({ hasText: 'Yukon' })).toContainText('1 story');
  await expect(page.locator('.province-select-card').filter({ hasText: 'Ontario' })).toContainText('0 stories');
  await expect(activityCards).toHaveCount(2);
  await expect(page.locator('.map-community-section')).not.toContainText('Tester');
  // Nationwide activity only groups the provinces that have stories in the window.
  await expect(page.locator('.map-community-section section[aria-label="Yukon recent stories"]')).toHaveCount(1);
  await expect(page.locator('.map-community-section section[aria-label="Northwest Territories recent stories"]')).toHaveCount(1);
  await expect(page.locator('.map-community-section section[aria-label="Ontario recent stories"]')).toHaveCount(0);
  await expect(page.locator('.map-statistics')).toContainText('Stories on the map (All-time)');
  await expect(page.locator('.map-statistics')).toContainText('22');

  // A province with one windowed story shows exactly that story in its feed.
  await page.locator('.province-marker[data-province="YT"]').click();
  await expect(page.locator('.map-story-panel')).toContainText('Yukon');
  await expect(page.locator('.map-story-panel')).toContainText('1 lucky story');
  await expect(page.locator('.map-story-card')).toHaveCount(1);
  await expect(page.locator('#story-1')).toBeVisible();
  await expect(page.locator('#story-14')).toHaveCount(0);

  // Both the feed and summary refresh carried the rolling window.
  expect(requests.some((url) => url.searchParams.get('hours') === '24' && url.searchParams.get('summary') === '1')).toBe(true);
  expect(requests.some((url) => url.searchParams.get('hours') === '24' && url.searchParams.get('summary') !== '1' && url.searchParams.get('province') === 'ON')).toBe(true);
  expect(requests.some((url) => url.searchParams.get('hours') === '24' && url.searchParams.get('summary') !== '1' && url.searchParams.get('province') === 'YT')).toBe(true);
  expect(requests.some((url) => url.searchParams.get('hours') !== '24' && url.searchParams.get('summary') !== '1')).toBe(false);

  // Switching back to All-Time restores the full collection and counts.
  await page.getByRole('button', { name: 'All-Time' }).click();
  await expect(page.locator('.province-marker')).toHaveCount(13);
  await expect(page.locator('.province-marker.has-stories')).toHaveCount(13);
  await expect(page.locator('.province-marker[data-province="YT"]')).toHaveAttribute('aria-label', 'Yukon: 2 lucky stories');
  await expect(page.locator('.map-story-panel')).toContainText('2 lucky stories');
  await expect(page.locator('.map-story-card')).toHaveCount(2);
  await expect(activityCards).toHaveCount(22);
  await expect(page.locator('.map-statistics')).toContainText('Stories on the map (All-time)');
  await expect(page.locator('.map-statistics')).toContainText('22');
});

test('Last 24 Hours shows timeframe-aware empty states without stale activity, feed or counts', async ({ page }) => {
  test.setTimeout(120_000);
  const allOldStories = mapStories.map((story, index) => ({
    ...story,
    createdAt: new Date(Date.now() - (48 + index) * 3_600_000).toISOString(),
  }));
  const requests: URL[] = [];
  await openPopulatedMap(page, { stories: allOldStories, onRequest: (url) => requests.push(url) });
  await expect(page.locator('.map-activity-card')).toHaveCount(22);

  requests.length = 0;
  await page.getByRole('button', { name: 'Last 24 Hours' }).click();

  await expect(page.locator('.province-marker')).toHaveCount(0);
  await expect(page.locator('.map-empty-state')).toContainText('No stories in the last 24 hours yet. Be the first to share!');
  await expect(page.locator('.map-story-panel')).toContainText('0 lucky stories');
  await expect(page.locator('.map-story-panel')).toContainText('No stories from Ontario in the last 24 hours yet');
  await expect(page.locator('.map-story-card')).toHaveCount(0);
  await expect(page.locator('.map-activity-card')).toHaveCount(0);
  await expect(page.locator('.map-community-section')).toContainText('No stories in the last 24 hours yet. Be the first to share!');
  await expect(page.locator('.map-community-section')).not.toContainText('Tester');
  await expect(page.locator('.province-select-card').filter({ hasText: 'Yukon' })).toContainText('0 stories');
  await expect(page.locator('.province-select-card').filter({ hasText: 'Ontario' })).toContainText('0 stories');
  await expect(page.locator('.map-statistics')).toContainText('Stories on the map (All-time)');
  await expect(page.locator('.map-statistics')).toContainText('22');

  expect(requests.some((url) => url.searchParams.get('hours') === '24' && url.searchParams.get('summary') === '1')).toBe(true);
  expect(requests.some((url) => url.searchParams.get('hours') === '24' && url.searchParams.get('summary') !== '1')).toBe(true);
});

test('a stale cached 24-hour summary and a delayed All-Time response cannot bring old stories back', async ({ page }) => {
  test.setTimeout(120_000);
  const allOldStories = mapStories.map((story, index) => ({
    ...story,
    createdAt: new Date(Date.now() - (48 + index) * 3_600_000).toISOString(),
  }));
  let releaseAllTimeSummary: () => void = () => {};
  const allTimeSummaryGate = new Promise<void>((resolve) => {
    releaseAllTimeSummary = resolve;
  });

  await page.route('**/api/lucky-stories*', async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    const url = new URL(route.request().url());
    const payload = buildMapPayload(url, allOldStories);

    if (url.searchParams.get('summary') === '1' && url.searchParams.get('hours') === '24') {
      // Simulate a stale cached windowed summary that still carries older stories.
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ...payload, provinceCounts: {}, recentStories: allOldStories }),
      });
      return;
    }

    if (url.searchParams.get('summary') === '1') {
      await allTimeSummaryGate;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(payload) });
      return;
    }

    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(payload) });
  });

  await page.goto('/map', { waitUntil: 'domcontentloaded' });
  await page.addStyleTag({ content: 'html { scroll-behavior: auto !important; }' });

  // The feed populates markers and activity before the delayed summary refresh resolves.
  await expect(page.locator('.province-marker')).toHaveCount(13, { timeout: 30_000 });
  await expect(page.locator('.map-activity-card')).toHaveCount(22);

  await page.getByRole('button', { name: 'Last 24 Hours' }).click();
  // Resolve the superseded All-Time summary with old data right after the filter changes.
  releaseAllTimeSummary();
  await page.waitForTimeout(300);
  await expect(page.locator('.province-marker')).toHaveCount(0);
  await expect(page.locator('.map-activity-card')).toHaveCount(0);
  await expect(page.locator('.map-community-section')).toContainText('No stories in the last 24 hours yet. Be the first to share!');
  await expect(page.locator('.province-marker')).toHaveCount(0);
  await expect(page.locator('.map-activity-card')).toHaveCount(0);
  await expect(page.locator('.map-empty-state')).toContainText('No stories in the last 24 hours yet. Be the first to share!');
  await expect(page.locator('.map-statistics')).toContainText('Stories on the map (All-time)');
  await expect(page.locator('.map-statistics')).toContainText('22');
});

test('a pending 24-hour timeframe shows loading instead of a confirmed empty state', async ({ page }) => {
  test.setTimeout(120_000);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  const allOldStories = mapStories.map((story, index) => ({
    ...story,
    createdAt: new Date(Date.now() - (48 + index) * 3_600_000).toISOString(),
  }));
  await openPopulatedMap(page, {
    stories: allOldStories,
    delayMs: (url) => (url.searchParams.get('hours') === '24' && url.searchParams.get('summary') !== '1' ? 1500 : 0),
  });

  await page.getByRole('button', { name: 'Last 24 Hours' }).click();
  await expect(page.locator('.map-loading-state')).toBeVisible();
  const loadingBox = await page.locator('.map-loading-state').boundingBox();
  const artworkBox = await page.locator('.official-map-artwork').boundingBox();
  expect(loadingBox).not.toBeNull();
  expect(artworkBox).not.toBeNull();
  expect(loadingBox!.y).toBeGreaterThanOrEqual(artworkBox!.y);
  expect(loadingBox!.y + loadingBox!.height).toBeLessThanOrEqual(artworkBox!.y + artworkBox!.height);
  await expect(page.locator('.map-empty-state')).toHaveCount(0);
  await expect(page.locator('.map-story-panel')).toContainText('Loading stories…');
  await expect(page.locator('.map-community-section')).toContainText('Loading recent stories…');
  await expect(page.locator('.province-select-card').filter({ hasText: 'Ontario' })).toContainText('Loading stories…');
  await expect(page.locator('.map-activity-card')).toHaveCount(0);

  await expect(page.locator('.map-empty-state')).toContainText('No stories in the last 24 hours yet. Be the first to share!', { timeout: 30_000 });
  await expect(page.locator('.map-story-panel')).toContainText('0 lucky stories');
  await expect(page.locator('.province-select-card').filter({ hasText: 'Ontario' })).toContainText('0 stories');
  await expect(page.locator('.map-community-section')).toContainText('No stories in the last 24 hours yet. Be the first to share!');
  expect(pageErrors).toEqual([]);
});

test('a failed 24-hour timeframe shows an error instead of a confirmed empty state', async ({ page }) => {
  test.setTimeout(120_000);
  const allOldStories = mapStories.map((story, index) => ({
    ...story,
    createdAt: new Date(Date.now() - (48 + index) * 3_600_000).toISOString(),
  }));
  await openPopulatedMap(page, {
    stories: allOldStories,
    statusFor: (url) => (url.searchParams.get('hours') === '24' ? 500 : 200),
  });

  await page.getByRole('button', { name: 'Last 24 Hours' }).click();
  await expect(page.locator('.map-error-state')).toBeVisible();
  await expect(page.locator('.map-error-state')).toHaveAttribute('role', 'alert');
  const errorBox = await page.locator('.map-error-state').boundingBox();
  const errorArtworkBox = await page.locator('.official-map-artwork').boundingBox();
  expect(errorBox).not.toBeNull();
  expect(errorArtworkBox).not.toBeNull();
  expect(errorBox!.y).toBeGreaterThanOrEqual(errorArtworkBox!.y);
  expect(errorBox!.y + errorBox!.height).toBeLessThanOrEqual(errorArtworkBox!.y + errorArtworkBox!.height);
  await expect(page.locator('.map-empty-state')).toHaveCount(0);
  await expect(page.locator('.map-story-panel')).toContainText('Stories unavailable');
  await expect(page.locator('.map-story-panel')).toContainText('Unable to load lucky stories right now. Please try again.');
  await expect(page.locator('.map-community-section')).toContainText('Unable to load Recent Canadian Activity right now. Please try again.');
  await expect(page.locator('.province-select-card').filter({ hasText: 'Ontario' })).toContainText('Stories unavailable');
  await expect(page.locator('.province-select-card').filter({ hasText: 'Ontario' })).not.toContainText('0 stories');
  await expect(page.locator('.map-community-section')).not.toContainText('No stories in the last 24 hours yet');
});

test('a late shared-story lookup cannot restore All-Time counts after switching to 24 hours', async ({ page }) => {
  test.setTimeout(120_000);
  const current = Date.now();
  const stories = [
    createMapStory({
      id: '950',
      province: 'ON',
      firstName: 'OldShared',
      createdAt: new Date(current - 48 * 3_600_000).toISOString(),
    }),
    createMapStory({
      id: '951',
      province: 'ON',
      firstName: 'FreshShared',
      createdAt: new Date(current - 3_600_000).toISOString(),
    }),
  ];
  let releaseLinked: () => void = () => {};
  const linkedGate = new Promise<void>((resolve) => {
    releaseLinked = resolve;
  });
  const requests: URL[] = [];

  await page.route('**/api/lucky-stories*', async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    const url = new URL(route.request().url());
    requests.push(url);
    const payload = buildMapPayload(url, stories);
    if (url.searchParams.get('story') === '950') {
      await linkedGate;
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(payload) });
  });

  await page.goto('/map?story=950', { waitUntil: 'domcontentloaded' });
  await page.addStyleTag({ content: 'html { scroll-behavior: auto !important; }' });
  await expect(page.locator('.map-story-card')).toHaveCount(2, { timeout: 30_000 });

  const requestCountAtClick = requests.length;
  await page.getByRole('button', { name: 'Last 24 Hours' }).click();
  await expect(page.locator('.map-story-panel')).toContainText('1 lucky story');
  await expect(page.locator('.map-story-card')).toHaveCount(1);

  releaseLinked();
  await page.waitForTimeout(500);
  await expect(page.locator('.map-story-panel')).toContainText('1 lucky story');
  await expect(page.locator('.map-story-card')).toHaveCount(1);
  await expect(page.locator('#story-950')).toHaveCount(0);
  await expect(page.locator('.province-select-card').filter({ hasText: 'Ontario' })).toContainText('1 story');
  const feedRequestsAfterClick = requests
    .slice(requestCountAtClick)
    .filter((url) => url.searchParams.get('summary') !== '1' && url.searchParams.get('limit') !== '0');
  expect(feedRequestsAfterClick.length).toBeGreaterThan(0);
  expect(feedRequestsAfterClick.every((url) => url.searchParams.get('hours') === '24')).toBe(true);
});

test('Recent Canadian Activity entries stay compact, accessible and open the correct full story', async ({ page }) => {
  test.setTimeout(120_000);
  const now = Date.now();
  const activityStories = PROVINCES.flatMap((province, provinceIndex) => Array.from({ length: 4 }, (_, index) => {
    const isFeatured = province.code === 'ON' && index === 0;
    return createMapStory({
      id: String(3000 + provinceIndex * 10 + index),
      firstName: isFeatured ? 'Nora' : `${province.code}Story${index + 1}`,
      province: province.code,
      preview: isFeatured
        ? 'A very long preview that keeps repeating details so the compact activity entry must shorten it instead of printing the full narrative. Extra tail that should never be repeated in the activity entry.'
        : `Preview line for ${province.code} story ${index + 1}.`,
      story: isFeatured
        ? 'The complete story for Nora ends with a unique full-story sentence that only appears in the province feed.'
        : `Complete narrative for ${province.code} story ${index + 1}.`,
      createdAt: new Date(now - (index + 1) * 3_600_000 - provinceIndex * 60_000).toISOString(),
      isStarterStory: index === 0,
    });
  }));

  await openPopulatedMap(page, { stories: activityStories });

  const activitySection = page.locator('.map-community-section');
  await expect(activitySection.getByRole('heading', { name: 'Recent Canadian Activity' })).toBeVisible();
  const activityCards = activitySection.locator('button.map-activity-card');
  await expect(activityCards).toHaveCount(39);
  const groups = activitySection.locator('section[aria-label$="recent stories"]');
  await expect(groups).toHaveCount(13);
  const groupCounts = await groups.evaluateAll((sections) =>
    sections.map((section) => section.querySelectorAll('button.map-activity-card').length),
  );
  expect(groupCounts.every((count) => count === 3)).toBe(true);

  const ontarioSection = activitySection.locator('section[aria-label="Ontario recent stories"]');
  await expect(ontarioSection.locator('button.map-activity-card')).toHaveCount(3);
  const noraEntry = ontarioSection.locator('button.map-activity-card[data-story-id="3070"]');
  await expect(noraEntry).toBeVisible();
  await expect(ontarioSection.locator('button.map-activity-card[data-story-id="3073"]')).toHaveCount(0);
  await expect(noraEntry).toHaveAccessibleName(/Nora/);
  await expect(noraEntry).toHaveAccessibleName(/Read full story/);
  await expect(noraEntry).toContainText(/ago|just now/i);

  expect(await noraEntry.evaluate((node) => node.tagName)).toBe('BUTTON');
  expect(await noraEntry.evaluate((node) => (node as HTMLButtonElement).type)).toBe('button');
  const previewText = await noraEntry.locator(':scope > span').nth(1).innerText();
  expect(previewText.length).toBeLessThanOrEqual(83);
  expect(previewText).toMatch(/\.\.\.$/);
  expect(previewText).not.toContain('Extra tail that should never be repeated');

  const box = await noraEntry.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.height).toBeGreaterThanOrEqual(44);
  if ((page.viewportSize()?.width ?? 0) <= 620) {
    expect(box!.height).toBeLessThanOrEqual(130);
  }

  // Keyboard activation opens the same story in the province feed and preserves sharing.
  await noraEntry.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.province-marker[data-province="ON"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.map-story-panel')).toContainText('4 lucky stories');
  const storyCard = page.locator('.map-story-card#story-3070');
  await expect(storyCard).toHaveCount(1);
  await expect(storyCard).toContainText('unique full-story sentence that only appears in the province feed');
  await expect(storyCard.getByRole('button', { name: /Share This Story/ })).toBeVisible();
  await expect(storyCard.getByRole('button', { name: /Celebrate/ })).toBeVisible();
  expect(new URL(page.url()).searchParams.get('story')).toBe('3070');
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
