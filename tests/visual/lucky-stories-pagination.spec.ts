import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/**
 * Paged province feed guard.
 *
 * The database is not configured in CI, so the stories payload is answered from
 * this fixture. The real map component, its request URLs, scrolling behaviour
 * and rendering are under test.
 */
const PROVINCE_ORDER = ['BC', 'AB', 'SK', 'MB', 'ON', 'QC', 'NB', 'NS', 'PE', 'NL', 'YT', 'NT', 'NU'];

const onStories = Array.from({ length: 7 }, (_, index) => ({
  id: String(100 + index),
  firstName: index === 0 ? 'Nora' : `Ontario${index + 1}`,
  displayName: index === 0 ? 'Nora' : `Ontario${index + 1}`,
  province: 'ON',
  provinceName: 'Ontario',
  preview: `Ontario preview ${index + 1}.`,
  story: `Ontario story ${index + 1}.`,
  createdAt: new Date(Date.now() - (index + 1) * 3_600_000).toISOString(),
  reactionCount: 0,
  isStarterStory: false,
}));

const FORM_LUCK_COPY =
  'Luck includes kindness, coincidences, meaningful connections, second chances, fresh starts, life-changing moments and small everyday experiences. Share a lucky moment that matters to you. Your story does not need to involve winning money or receiving a prize.';
const PREVIOUS_LONG_FORM_COPY =
  'Luck means something different to everyone. Share a lucky moment that matters to you. It might be kindness, an unexpected helping hand, funny coincidences, meaningful connections, second chances, fresh starts, close calls, life-changing moments, or small everyday experiences. Your story does not need to involve winning money or receiving a prize. Every story, big or small, has a place here.';
const OLD_FORM_COPY =
  'Share your lucky moments, funny experiences, memorable days, or little wins with the LuckyPickCanada community.';

const bcStories = Array.from({ length: 2 }, (_, index) => ({
  id: String(200 + index),
  firstName: `Coastal${index + 1}`,
  province: 'BC',
  provinceName: 'British Columbia',
  preview: `British Columbia preview ${index + 1}.`,
  story: `British Columbia story ${index + 1}.`,
  createdAt: new Date(Date.now() - (index + 12) * 3_600_000).toISOString(),
  reactionCount: 0,
}));

type Story = {
  id: string;
  firstName: string;
  displayName?: string;
  province: string;
  provinceName: string;
  preview: string;
  story: string;
  createdAt: string;
  reactionCount: number;
  isStarterStory?: boolean;
};

const allStories: Story[] = [...onStories, ...bcStories];

function countByProvince(stories: Story[]) {
  return stories.reduce<Record<string, number>>((counts, story) => {
    counts[story.province] = (counts[story.province] || 0) + 1;
    return counts;
  }, {});
}

function pickDefault(counts: Record<string, number>) {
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

function buildPayload(url: URL, stories: Story[] = allStories) {
  const summaryOnly = url.searchParams.get('summary') === '1';
  const hours = url.searchParams.get('hours') === '24';
  const now = Date.now();
  const windowedStories = hours
    ? stories.filter((story) => now - Date.parse(story.createdAt) <= 24 * 60 * 60 * 1000)
    : stories;
  const allCounts = countByProvince(stories);
  const windowCounts = countByProvince(windowedStories);
  const provinceParam = url.searchParams.get('province');
  const selectedProvince = PROVINCE_ORDER.includes(provinceParam ?? '')
    ? (provinceParam as string)
    : pickDefault(windowCounts);
  const provinceStories = windowedStories
    .filter((story) => story.province === selectedProvince)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const limit = Number(url.searchParams.get('limit') ?? 3);
  const offset = Number(url.searchParams.get('offset') ?? 0);
  const pageStories = summaryOnly ? [] : provinceStories.slice(offset, offset + limit);
  const storyParam = url.searchParams.get('story');

  return {
    stories: pageStories,
    linkedStory: stories.find((story) => story.id === storyParam) ?? null,
    provinceCounts: windowCounts,
    allTimeProvinceCounts: allCounts,
    totalStories: stories.length,
    provincesWithStories: Object.keys(allCounts).length,
    recentStories: PROVINCE_ORDER.flatMap((province) => windowedStories
      .filter((story) => story.province === province)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, 3)),
    defaultProvince: pickDefault(windowCounts),
    selectedProvince,
    provinceTotal: provinceStories.length,
    pageStoryCount: pageStories.length,
    generatedAt: new Date(now).toISOString(),
    hasMore: offset + pageStories.length < provinceStories.length,
    isConfigured: true,
  };
}

type StoryRequest = { province: string | null; offset: number; limit: number; summary: boolean; hours?: string };

async function openPagedMap(
  page: Page,
  stories: Story[] = allStories,
  options: { modifyPayload?: (payload: ReturnType<typeof buildPayload>, url: URL) => unknown } = {},
) {
  const requests: StoryRequest[] = [];

  await page.route('**/api/lucky-stories*', async (route) => {
    if (route.request().method() !== 'GET') return route.continue();

    const url = new URL(route.request().url());
    const hours = url.searchParams.get('hours');
    requests.push({
      province: url.searchParams.get('province'),
      offset: Number(url.searchParams.get('offset') ?? 0),
      limit: Number(url.searchParams.get('limit') ?? 3),
      summary: url.searchParams.get('summary') === '1',
      ...(hours ? { hours } : {}),
    });

    const payload = buildPayload(url, stories);
    const body = options.modifyPayload ? options.modifyPayload(payload, url) : payload;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(body),
    });
  });

  await page.goto('/map', { waitUntil: 'domcontentloaded' });
  await page.addStyleTag({ content: 'html { scroll-behavior: auto !important; }' });
  await expect(page.locator('.province-marker[data-province="ON"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.map-story-card')).toHaveCount(3);
  await expect(page.locator('.map-community-intro')).toContainText(
    'The starter stories are imagined examples to give the map something to explore. As people across Canada share their own lucky moments, their stories will join the collection too.',
  );

  return requests;
}

test('the first page is three province stories and scrolling loads the rest', async ({ page }) => {
  test.setTimeout(120_000);
  const requests = await openPagedMap(page);

  // The first feed request is one bounded province page, not the collection.
  const feedRequests = requests.filter((request) => !request.summary);
  expect(feedRequests[0]).toEqual({ province: 'ON', offset: 0, limit: 3, summary: false });

  // The heading reports the full province total while only three cards are loaded.
  await expect(page.locator('.map-story-panel')).toContainText('7 lucky stories');
  await expect(page.locator('.province-select-card').filter({ hasText: 'Ontario' })).toContainText('7 stories');

  const cards = page.locator('.map-story-card');
  await expect(cards).toHaveCount(3);
  await expect(cards.first()).toContainText('Nora');
  await expect(cards.first()).not.toContainText('Nora Bennett');
  await expect(cards.first()).not.toContainText(/fictional|vignette|visitor submission/i);

  const sentinel = page.locator('.map-feed-sentinel');
  await sentinel.scrollIntoViewIfNeeded();

  // The sentinel loads with a 400px root margin, so one scroll can legitimately
  // fetch more than one page while the feed fills toward the viewport. Assert
  // that pagination advances in bounded pages and stops at the province total,
  // instead of pinning how many pages a single scroll happens to trigger.
  await expect.poll(async () => cards.count(), { timeout: 30_000 }).toBeGreaterThan(3);
  await expect(cards.nth(4)).toContainText('Ontario5');

  for (let attempt = 0; attempt < 5; attempt += 1) {
    if ((await cards.count()) >= 7) break;
    await sentinel.scrollIntoViewIfNeeded();
    await page.waitForTimeout(250);
  }

  await expect.poll(async () => cards.count(), { timeout: 30_000 }).toBe(7);
  await expect(sentinel).not.toContainText('Scroll for more lucky stories');

  // No card belongs to another province.
  for (const id of await cards.evaluateAll((nodes) => nodes.map((node) => node.id))) {
    expect(id.startsWith('story-1'), `unexpected story from another province: ${id}`).toBe(true);
  }

  // Every page request asked for three rows, and the offsets only move forward.
  // React StrictMode replays the mount effect in development, so the first
  // offset can appear twice; the rendered pages themselves never duplicate.
  const pageRequests = requests.filter((request) => !request.summary);
  expect([...new Set(pageRequests.map((request) => request.offset))]).toEqual([0, 3, 6]);
  expect(pageRequests.every((request) => request.limit === 3)).toBe(true);

  const requestCount = requests.filter((request) => !request.summary).length;
  await page.waitForLoadState('networkidle');
  expect(requests.filter((request) => !request.summary)).toHaveLength(requestCount);
});

test('switching province replaces the feed with that province only', async ({ page }) => {
  test.setTimeout(120_000);
  const requests = await openPagedMap(page);

  await page.locator('.province-marker[data-province="BC"]').click();
  await expect(page.locator('.province-marker[data-province="BC"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.map-story-panel')).toContainText('2 lucky stories');
  await expect(page.locator('.map-story-card')).toHaveCount(2);
  await expect(page.locator('.map-story-card').first()).toContainText('Coastal1');

  const bcRequest = requests.filter((request) => !request.summary).at(-1);
  expect(bcRequest).toMatchObject({ province: 'BC', offset: 0, limit: 3 });
  await expect(page.locator('.map-story-card', { hasText: 'Ontario' })).toHaveCount(0);
});


test('Last 24 Hours keeps three-story pages, keeps hours=24 on every request and hides older stories', async ({ page }) => {
  test.setTimeout(120_000);
  const current = Date.now();
  const recentOn: Story[] = Array.from({ length: 4 }, (_, index) => ({
    id: String(400 + index),
    firstName: `RecentOntario${index + 1}`,
    displayName: `RecentOntario${index + 1}`,
    province: 'ON',
    provinceName: 'Ontario',
    preview: `Recent Ontario preview ${index + 1}.`,
    story: `Recent Ontario story ${index + 1}.`,
    createdAt: new Date(current - (index + 1) * 3_600_000).toISOString(),
    reactionCount: 0,
    isStarterStory: false,
  }));
  const olderOn: Story[] = Array.from({ length: 3 }, (_, index) => ({
    id: String(450 + index),
    firstName: `OlderOntario${index + 1}`,
    displayName: `OlderOntario${index + 1}`,
    province: 'ON',
    provinceName: 'Ontario',
    preview: `Older Ontario preview ${index + 1}.`,
    story: `Older Ontario story ${index + 1}.`,
    createdAt: new Date(current - (48 + index) * 3_600_000).toISOString(),
    reactionCount: 0,
    isStarterStory: false,
  }));
  const stories = [...recentOn, ...olderOn];
  const requests = await openPagedMap(page, stories);

  await expect(page.locator('.map-story-panel')).toContainText('7 lucky stories');
  await expect(page.locator('.map-statistics')).toContainText('Stories on the map (All-time)');
  await expect(page.locator('.map-statistics')).toContainText('7');
  requests.length = 0;

  await page.getByRole('button', { name: 'Last 24 Hours' }).click();
  await expect(page.locator('.map-story-panel')).toContainText('4 lucky stories');
  await expect(page.locator('.province-select-card').filter({ hasText: 'Ontario' })).toContainText('4 stories');
  await expect(page.locator('.map-story-card').first()).toContainText('RecentOntario1');

  const cards = page.locator('.map-story-card');
  const sentinel = page.locator('.map-feed-sentinel');
  for (let attempt = 0; attempt < 6; attempt += 1) {
    if ((await cards.count()) >= 4) break;
    await sentinel.scrollIntoViewIfNeeded();
    await page.waitForTimeout(250);
  }
  await expect.poll(async () => cards.count(), { timeout: 30_000 }).toBe(4);
  await expect(page.locator('.map-story-card', { hasText: 'OlderOntario' })).toHaveCount(0);
  await expect(page.locator('.map-activity-card')).toHaveCount(3);
  await expect(page.locator('.map-community-section')).not.toContainText('OlderOntario');

  const feedRequests = requests.filter((request) => !request.summary);
  expect(feedRequests.length).toBeGreaterThan(0);
  expect(feedRequests.every((request) => request.province === 'ON' && request.limit === 3 && request.hours === '24')).toBe(true);
  expect([...new Set(feedRequests.map((request) => request.offset))]).toEqual([0, 3]);
  expect(requests.filter((request) => request.summary).every((request) => request.hours === '24')).toBe(true);
  for (const id of await cards.evaluateAll((nodes) => nodes.map((node) => node.id))) {
    expect(id.startsWith('story-4')).toBe(true);
  }
  await expect(page.locator('.map-statistics')).toContainText('Stories on the map (All-time)');
  await expect(page.locator('.map-statistics')).toContainText('7');
});

test('the story form shows the broader luck definition and requires one of the thirteen canonical provinces or territories', async ({ page }) => {
  test.setTimeout(120_000);
  const storyPosts: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().includes('/api/lucky-stories')) {
      storyPosts.push(request.url());
    }
  });
  await openPagedMap(page);

  await page.getByRole('button', { name: /share your lucky story/i }).click();

  const dialog = page.getByRole('dialog', { name: 'Community Stories' });
  await expect(dialog).toContainText(FORM_LUCK_COPY);
  await expect(dialog).not.toContainText(OLD_FORM_COPY);
  await expect(dialog).not.toContainText(PREVIOUS_LONG_FORM_COPY);
  expect(FORM_LUCK_COPY.length).toBeLessThan(PREVIOUS_LONG_FORM_COPY.length);

  const nameInput = dialog.locator('input[name="name"]');
  const storyInput = dialog.locator('textarea[name="story"]');
  await expect(dialog.getByLabel('First name', { exact: true })).toHaveAttribute('name', 'name');
  await expect(dialog.locator('label', { hasText: 'First name' })).toBeVisible();
  await expect(dialog.getByText('Name', { exact: true })).toHaveCount(0);
  await expect(nameInput).toBeVisible();
  await expect(nameInput).toHaveAttribute('required', '');
  await expect(nameInput).toHaveAttribute('maxlength', '40');
  await expect(storyInput).toHaveAttribute('required', '');
  await expect(storyInput).toHaveAttribute('minlength', '20');
  await expect(storyInput).toHaveAttribute('maxlength', '600');

  const honeypot = dialog.locator('input[name="website"]');
  await expect(honeypot).toBeAttached();
  await expect(honeypot).toBeHidden();
  await expect(honeypot).toHaveAttribute('tabindex', '-1');
  await expect(honeypot).toHaveAttribute('autocomplete', 'off');

  const provinceSelect = dialog.getByRole('combobox', { name: 'Province or territory', exact: true });
  await expect(provinceSelect).toBeVisible();
  await expect(provinceSelect).toHaveAttribute('id', 'lucky-story-province');
  await expect(provinceSelect).toHaveAttribute('required', '');
  await expect(provinceSelect).toHaveValue('');

  const options = provinceSelect.locator('option:not([disabled])');
  await expect(options).toHaveCount(13);
  expect(await options.allTextContents()).toEqual([
    'Alberta',
    'British Columbia',
    'Manitoba',
    'New Brunswick',
    'Newfoundland and Labrador',
    'Northwest Territories',
    'Nova Scotia',
    'Nunavut',
    'Ontario',
    'Prince Edward Island',
    'Quebec',
    'Saskatchewan',
    'Yukon',
  ]);

  const storyText = 'A memorable lucky moment shared with the Canadian community.';
  await nameInput.fill('Jane Doe');
  await storyInput.fill(storyText);
  await expect(dialog.getByText(`${storyText.length}/600 characters`, { exact: true })).toBeVisible();

  const storyForm = dialog.locator('form[action="/api/lucky-stories"]');
  await expect(storyForm).toHaveAttribute('method', 'post');
  await expect(dialog.locator('#lucky-story-submit')).toContainText('Submit Story');

  // CI intentionally has no Turnstile site key. Require the existing
  // not-configured notice and prove the submit button stays disabled; QA never
  // clicks submit or waits for a live challenge.
  await expect(dialog.getByText(/Spam check is not configured/i)).toBeVisible({
    timeout: 15_000,
  });
  await expect(dialog.locator('#lucky-story-submit')).toBeDisabled();

  // Check native required-field validation directly without submitting.
  await expect.poll(() => provinceSelect.evaluate((select) => (select as HTMLSelectElement).validity.valueMissing)).toBe(true);
  await expect.poll(() => storyForm.evaluate((form) => (form as HTMLFormElement).checkValidity())).toBe(false);

  await provinceSelect.selectOption({ label: 'Nova Scotia' });
  await expect(provinceSelect).toHaveValue('Nova Scotia');
  await expect.poll(() => provinceSelect.evaluate((select) => (select as HTMLSelectElement).validity.valid)).toBe(true);
  await expect.poll(() => storyForm.evaluate((form) => (form as HTMLFormElement).checkValidity())).toBe(true);
  expect(storyPosts).toEqual([]);
});

test('Last 24 Hours aligns to server time and paginates when the browser clock is ahead', async ({ page }) => {
  test.setTimeout(120_000);
  const current = Date.now();
  const stories: Story[] = Array.from({ length: 4 }, (_, index) => ({
    id: String(700 + index),
    firstName: `SkewOntario${index + 1}`,
    displayName: `SkewOntario${index + 1}`,
    province: 'ON',
    provinceName: 'Ontario',
    preview: `Skew preview ${index + 1}.`,
    story: `Skew story ${index + 1}.`,
    createdAt: new Date(current - 23 * 3_600_000 - index * 60_000).toISOString(),
    reactionCount: 0,
    isStarterStory: false,
  }));
  await page.addInitScript(() => {
    const realNow = Date.now.bind(Date);
    Date.now = () => realNow() + 2 * 60 * 60 * 1000;
  });
  const requests = await openPagedMap(page, stories);

  await page.getByRole('button', { name: 'Last 24 Hours' }).click();
  await expect(page.locator('.map-story-panel')).toContainText('4 lucky stories');
  await expect(page.locator('.map-story-card').first()).toContainText('SkewOntario1');
  const cards = page.locator('.map-story-card');
  const sentinel = page.locator('.map-feed-sentinel');
  // The sentinel can auto-load the second page when it is already in view, so
  // require at least the first bounded page and scroll only if more is needed.
  await expect.poll(async () => cards.count(), { timeout: 10_000 }).toBeGreaterThanOrEqual(3);
  for (let attempt = 0; attempt < 6; attempt += 1) {
    if ((await cards.count()) >= 4) break;
    await sentinel.scrollIntoViewIfNeeded();
    await page.waitForTimeout(250);
  }
  await expect.poll(async () => cards.count(), { timeout: 30_000 }).toBe(4);
  await expect(page.locator('.map-activity-card')).toHaveCount(3);
  const feedRequests = requests.filter((request) => !request.summary && request.hours === '24');
  expect(feedRequests.every((request) => request.province === 'ON' && request.limit === 3)).toBe(true);
  expect([...new Set(feedRequests.map((request) => request.offset))]).toEqual([0, 3]);
});

test('Community Stories shows visible success and error feedback and restores a failed draft', async ({ page }) => {
  test.setTimeout(120_000);
  const draftKey = 'lucky-pick-canada-community-story-draft-v1';

  await page.route('**/api/lucky-stories*', async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    const url = new URL(route.request().url());
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(buildPayload(url, allStories)),
    });
  });

  // Seed a same-tab draft before a successful return; success must clear it.
  await page.goto('/map', { waitUntil: 'domcontentloaded' });
  await page.evaluate(
    ([key, value]) => window.sessionStorage.setItem(key, value),
    [
      draftKey,
      JSON.stringify({
        name: 'Draft Name',
        location: 'Nova Scotia',
        story: 'A saved lucky story draft that should be cleared after success.',
      }),
    ],
  );
  await page.goto('/map?storyShared=1', { waitUntil: 'domcontentloaded' });

  const dialog = page.getByRole('dialog', { name: 'Community Stories' });
  await expect(dialog).toBeVisible({ timeout: 30_000 });
  const feedback = dialog.getByTestId('story-form-feedback');
  await expect(feedback).toHaveAttribute('role', 'status');
  await expect(feedback).toHaveAttribute('data-feedback-type', 'success');
  await expect(feedback).toContainText('Your story was shared');
  await expect(dialog.locator('input[name="name"]')).toHaveValue('');
  await expect(dialog.locator('select[name="location"]')).toHaveValue('');
  await expect(dialog.locator('textarea[name="story"]')).toHaveValue('');
  await expect
    .poll(() => page.evaluate((key) => window.sessionStorage.getItem(key), draftKey))
    .toBeNull();
  expect(new URL(page.url()).searchParams.has('storyShared')).toBe(false);

  await dialog.getByRole('button', { name: 'Close story form' }).click();
  await expect(dialog).toBeHidden();

  // Seed a draft and return with a server error; the form must show the error and keep the values.
  const draft = {
    name: 'Draft Name',
    location: 'Nova Scotia',
    story: 'A saved lucky story draft that should return after an error.',
  };
  await page.evaluate(
    ([key, value]) => window.sessionStorage.setItem(key, value),
    [draftKey, JSON.stringify(draft)],
  );
  const errorMessage = 'Spam check failed. Please try again.';
  await page.goto(`/map?storyError=${encodeURIComponent(errorMessage)}`, {
    waitUntil: 'domcontentloaded',
  });

  await expect(dialog).toBeVisible({ timeout: 30_000 });
  const errorFeedback = dialog.getByTestId('story-form-feedback');
  await expect(errorFeedback).toHaveAttribute('role', 'alert');
  await expect(errorFeedback).toHaveAttribute('data-feedback-type', 'error');
  await expect(errorFeedback).toContainText(errorMessage);
  await expect(dialog.locator('input[name="name"]')).toHaveValue(draft.name);
  await expect(dialog.locator('select[name="location"]')).toHaveValue(draft.location);
  await expect(dialog.locator('textarea[name="story"]')).toHaveValue(draft.story);
  expect(new URL(page.url()).searchParams.has('storyError')).toBe(false);

  // A forged error value must show the generic fallback, never the forged text.
  await dialog.getByRole('button', { name: 'Close story form' }).click();
  await expect(dialog).toBeHidden();
  const forgedMessage = 'Your account is locked. Pay now at evil.example.';
  const fallbackMessage =
    'We could not share your story right now. Please check your details and try again.';
  await page.goto(`/map?storyError=${encodeURIComponent(forgedMessage)}`, {
    waitUntil: 'domcontentloaded',
  });

  await expect(dialog).toBeVisible({ timeout: 30_000 });
  const forgedFeedback = dialog.getByTestId('story-form-feedback');
  await expect(forgedFeedback).toHaveAttribute('role', 'alert');
  await expect(forgedFeedback).toContainText(fallbackMessage);
  await expect(forgedFeedback).not.toContainText(forgedMessage);
  expect(new URL(page.url()).searchParams.has('storyError')).toBe(false);
});

test('24-hour pagination advances by the server page count when a boundary row is hidden', async ({ page }) => {
  test.setTimeout(120_000);
  const current = Date.now();
  const stories: Story[] = Array.from({ length: 4 }, (_, index) => ({
    id: String(800 + index),
    firstName: `BoundaryOntario${index + 1}`,
    displayName: `BoundaryOntario${index + 1}`,
    province: 'ON',
    provinceName: 'Ontario',
    preview: `Boundary preview ${index + 1}.`,
    story: `Boundary story ${index + 1}.`,
    createdAt: new Date(current - (index + 1) * 3_600_000).toISOString(),
    reactionCount: 0,
    isStarterStory: false,
  }));
  const requests = await openPagedMap(page, stories, {
    modifyPayload: (payload, url) => {
      if (url.searchParams.get('hours') !== '24' || url.searchParams.get('summary') === '1') return payload;
      const offset = Number(url.searchParams.get('offset') ?? 0);
      if (offset === 0) {
        return {
          ...payload,
          stories: payload.stories.slice(0, 2),
          pageStoryCount: 3,
          provinceTotal: 4,
          provinceCounts: { ON: 4 },
          hasMore: true,
        };
      }
      if (offset === 3) {
        return {
          ...payload,
          stories: payload.stories.slice(0, 1),
          pageStoryCount: 1,
          provinceTotal: 4,
          provinceCounts: { ON: 4 },
          hasMore: false,
        };
      }
      return { ...payload, stories: [], pageStoryCount: 0, hasMore: false };
    },
  });

  await page.getByRole('button', { name: 'Last 24 Hours' }).click();
  await expect(page.locator('.map-story-panel')).toContainText('4 lucky stories');
  const cards = page.locator('.map-story-card');
  const sentinel = page.locator('.map-feed-sentinel');
  for (let attempt = 0; attempt < 6; attempt += 1) {
    if ((await cards.count()) >= 3) break;
    await sentinel.scrollIntoViewIfNeeded();
    await page.waitForTimeout(250);
  }
  await expect.poll(async () => cards.count(), { timeout: 30_000 }).toBe(3);
  const feedRequests = requests.filter((request) => !request.summary && request.hours === '24');
  expect([...new Set(feedRequests.map((request) => request.offset))]).toEqual([0, 3]);
  expect(feedRequests.some((request) => request.offset === 2)).toBe(false);
});
