// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const query = vi.fn();
  const templateQuery = vi.fn(async () => []);
  const database = vi.fn(async (strings, ...values) => {
    if (!Array.isArray(strings) || !Object.prototype.hasOwnProperty.call(strings, 'raw')) {
      throw new Error('Neon HTTP SQL client must be called as a tagged template');
    }

    return templateQuery(strings.join(''), values);
  });
  database.query = query;
  const getCloudflareContext = vi.fn(() => {
    throw new Error('not running in Cloudflare');
  });
  return { query, templateQuery, database, getCloudflareContext };
});

vi.mock('../app/lib/db-init', () => ({
  getSql: () => mocks.database,
  initializeDatabase: vi.fn(),
}));

vi.mock('@opennextjs/cloudflare', () => ({
  getCloudflareContext: mocks.getCloudflareContext,
}));

vi.mock('../app/lib/kv-cache', async (importOriginal) => importOriginal());

// The file-level kv-cache mock is required by every test in this file; restore
// mocks after the suite so nothing lingers beyond this test module.
afterAll(() => {
  vi.restoreAllMocks();
});

import {
  buildProvinceFilter,
  getLuckyStoryMap,
  LUCKY_STORIES_MAX_PAGE_SIZE,
  LUCKY_STORIES_PAGE_SIZE,
  parseLuckyStoriesQuery,
  pickDefaultProvince,
  toLuckyStory,
} from '../app/lucky-stories';
import { initializeDatabase } from '../app/lib/db-init';

const countsRow = {
  total: '21',
  BC: '1',
  AB: '1',
  SK: '1',
  MB: '1',
  ON: '7',
  QC: '1',
  NB: '1',
  NS: '4',
  PE: '1',
  NL: '1',
  YT: '1',
  NT: '1',
  NU: '1',
};

function storyRow(overrides = {}) {
  return {
    id: '99',
    display_name: 'Nora Bennett',
    location: 'Toronto, Ontario',
    story: '[dev-seed] A borrowed sled came back with a note.',
    created_at: '2026-11-01T12:00:00.000Z',
    reaction_count: '0',
    ...overrides,
  };
}

function createKv(seed = {}) {
  const entries = new Map(Object.entries(seed));
  return {
    entries,
    get: vi.fn(async (key) => (entries.has(key) ? JSON.parse(JSON.stringify(entries.get(key))) : null)),
    put: vi.fn(async (key, value) => {
      entries.set(key, JSON.parse(value));
    }),
    delete: vi.fn(async (key) => {
      entries.delete(key);
    }),
  };
}

function cacheEntry(value, ttlMs = 60_000, swrMs = 300_000) {
  const current = Date.now();
  return { v: value, e: current + ttlMs, s: current + ttlMs + swrMs };
}

function installDatabase({ feedFactory } = {}) {
  mocks.query.mockImplementation(async (text, params) => {
    if (text.includes('count(*) as total')) return [countsRow];

    if (text.includes('ls.approved = true and (')) {
      const limit = params[params.length - 2];
      const offset = params[params.length - 1];
      if (feedFactory) return feedFactory({ limit, offset, text, params });
      return Array.from({ length: Math.max(0, Math.min(limit, 7 - offset)) }, (_, index) => storyRow({ id: String(offset + index + 1) }));
    }

    if (text.includes('ls.id = $1::bigint')) {
      return params[0] === '20' ? [storyRow({ id: '20', display_name: 'DevLee', location: 'Yellowknife, NT' })] : [];
    }

    if (text.includes('row_number() over')) {
      return [
        storyRow({ id: '99', display_name: 'Rowan', location: 'Halifax, Nova Scotia' }),
        storyRow({ id: '98', display_name: 'Maya', location: 'Sydney, NS' }),
        storyRow({ id: '97', display_name: 'Owen', location: 'Truro, Nova Scotia' }),
        storyRow({ id: '95', display_name: 'Avery', location: 'Toronto, Ontario' }),
        storyRow({ id: '94', display_name: 'Noah', location: 'Ottawa, ON' }),
      ];
    }

    return [];
  });
}

describe('parseLuckyStoriesQuery', () => {
  it('reads a whitelisted province, bounded page and the supported window', () => {
    const parsed = parseLuckyStoriesQuery(
      new URLSearchParams('province=on&offset=6&limit=99&hours=24&story=42'),
    );

    expect(parsed).toEqual({
      province: 'ON',
      offset: 6,
      limit: LUCKY_STORIES_MAX_PAGE_SIZE,
      hours: 24,
      includeFeed: true,
      storyId: '42',
    });
  });

  it('defaults to the three-row page and ignores invalid values', () => {
    expect(parseLuckyStoriesQuery(new URLSearchParams(''))).toEqual({
      province: null,
      offset: 0,
      limit: LUCKY_STORIES_PAGE_SIZE,
      hours: null,
      includeFeed: true,
      storyId: null,
    });

    expect(parseLuckyStoriesQuery(new URLSearchParams('province=ZZ&offset=-5&limit=-2&story=abc'))).toEqual({
      province: null,
      offset: 0,
      limit: 0,
      hours: null,
      includeFeed: false,
      storyId: null,
    });
  });

  it('supports summary-only refreshes without a story feed', () => {
    const parsed = parseLuckyStoriesQuery(new URLSearchParams('summary=1&province=BC&hours=24'));
    expect(parsed.includeFeed).toBe(false);
    expect(parsed.hours).toBe(24);
    expect(parsed.province).toBe('BC');
  });
});

describe('pickDefaultProvince', () => {
  it('returns the highest published count and resolves ties by canonical order', () => {
    expect(pickDefaultProvince({ ON: 7, BC: 2, NS: 4 })).toBe('ON');
    expect(pickDefaultProvince({ ON: 2, BC: 2 })).toBe('BC');
    expect(pickDefaultProvince({ QC: 1, NS: 1 })).toBe('QC');
  });

  it('falls back to the existing Ontario default when nothing is published', () => {
    expect(pickDefaultProvince({})).toBe('ON');
    expect(pickDefaultProvince()).toBe('ON');
  });
});

describe('buildProvinceFilter', () => {
  it('parameterizes province codes and aliases instead of interpolating request text', () => {
    const filter = buildProvinceFilter('ON');
    expect(filter).not.toBeNull();
    expect(filter.params[0]).toBe('(^|[^a-z])on([^a-z]|$)');
    expect(filter.params).toContain('(^|\\s)ontario(\\s|$)');
    expect(filter.params).toContain('(^|\\s)ont(\\s|$)');
    expect(filter.clause).toContain('$1');
    expect(filter.clause).toContain('regexp_replace');
    expect(filter.clause).not.toContain('ontario');
  });

  it('targets the qualified column and rejects unknown regions', () => {
    const filter = buildProvinceFilter('BC', 'ls.location');
    expect(filter.clause).toContain('ls.location');
    expect(buildProvinceFilter('ZZ')).toBeNull();
  });
});

describe('toLuckyStory', () => {
  const STARTER_IDS = ['1', '2', '3', '4', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21'];
  const STARTER_FULL_NAMES = [
    'Sarah MacLeod',
    'Liam Tremblay',
    'Olivia Chen',
    'Noah Bennett',
    'Emma Wilson',
    'Lucas Martin',
    'Ava Thompson',
    'Ethan Roy',
    'Maya Patel',
    'Owen Fraser',
    'Chloe Gagnon',
    'Jack Morrison',
    'Lily Nguyen',
    'Caleb Scott',
    'Zoe Bouchard',
    'Henry Adams',
    'Grace Lee',
    'Nathan Brooks',
    'Ruby Campbell',
    'Leo Turner',
  ];

  it('keeps the author first name and the story text exactly as stored', () => {
    const story = toLuckyStory(storyRow({ display_name: 'DevAvery' }));
    expect(story.firstName).toBe('DevAvery');
    expect(story.displayName).toBe('DevAvery');
    expect(story.story).toBe('[dev-seed] A borrowed sled came back with a note.');
    expect(story.province).toBe('ON');
    expect(story.provinceName).toBe('Ontario');
  });

  it('shows only the first name for all twenty fixed starter story IDs', () => {
    expect(STARTER_IDS).toHaveLength(20);

    STARTER_IDS.forEach((id, index) => {
      const fullName = STARTER_FULL_NAMES[index];
      const [firstName, ...otherNames] = fullName.split(' ');
      const starterStory = toLuckyStory(
        storyRow({
          id,
          display_name: fullName,
          location: 'Toronto, Ontario',
          story: 'A starter narrative that stays exactly as stored.',
          created_at: '2026-11-01T12:00:00.000Z',
          reaction_count: '4',
        }),
      );

      expect(starterStory.id).toBe(id);
      expect(starterStory.firstName).toBe(firstName);
      expect(starterStory.displayName).toBe(firstName);
      expect(starterStory.displayName).not.toBe(fullName);
      expect(JSON.stringify(starterStory)).not.toContain(otherNames.join(' '));
      expect(starterStory.isStarterStory).toBe(true);
      expect(starterStory.isCreatorNote).toBe(false);
      expect(starterStory.province).toBe('ON');
      expect(starterStory.provinceName).toBe('Ontario');
      expect(starterStory.story).toBe('A starter narrative that stays exactly as stored.');
      expect(starterStory.preview).toBe('A starter narrative that stays exactly as stored.');
      expect(starterStory.createdAt).toBe('2026-11-01T12:00:00.000Z');
      expect(starterStory.reactionCount).toBe(4);
    });
  });

  it('keeps the creator note exact and distinct from starter stories', () => {
    const creatorNoteText = 'A personal note from the creator of Lucky Pick Canada, kept exactly as stored.';
    const creatorNote = toLuckyStory(
      storyRow({
        id: '5',
        display_name: 'David',
        location: 'Alberta',
        story: creatorNoteText,
      }),
    );

    expect(creatorNote.firstName).toBe('David');
    expect(creatorNote.displayName).toBe('David');
    expect(creatorNote.story).toBe(creatorNoteText);
    expect(creatorNote.preview).toBe(creatorNoteText);
    expect(creatorNote.province).toBe('AB');
    expect(creatorNote.provinceName).toBe('Alberta');
    expect(creatorNote.isStarterStory).toBe(false);
    expect(creatorNote.isCreatorNote).toBe(true);
  });

  it('preserves stored story timestamps, reactions, province and narrative without rewriting them', () => {
    const stored = storyRow({
      id: '22',
      display_name: 'Nora Bennett',
      location: 'Toronto, Ontario',
      story: 'The exact stored visitor narrative that must not change.',
      created_at: '2026-11-01T12:00:00.000Z',
      reaction_count: '7',
    });
    const story = toLuckyStory(stored);

    expect(story.id).toBe('22');
    expect(story.firstName).toBe('Nora');
    expect(story.story).toBe('The exact stored visitor narrative that must not change.');
    expect(story.createdAt).toBe('2026-11-01T12:00:00.000Z');
    expect(story.reactionCount).toBe(7);
    expect(story.province).toBe('ON');
    expect(story.provinceName).toBe('Ontario');
    expect(story.isStarterStory).toBe(false);
    expect(story.isCreatorNote).toBe(false);
  });

  it('keeps visitor submissions first-name-only and ties provenance to fixed IDs', () => {
    const laterVisitor = toLuckyStory(
      storyRow({
        id: '22',
        display_name: 'Nora Bennett',
        story: 'The starter stories are imagined examples, but this is a visitor submission.',
      }),
    );
    expect(laterVisitor.firstName).toBe('Nora');
    expect(laterVisitor.displayName).toBe('Nora');
    expect(laterVisitor.displayName).not.toBe('Nora Bennett');
    expect(laterVisitor.isStarterStory).toBe(false);
    expect(laterVisitor.isCreatorNote).toBe(false);

    const starterWithVisitorName = toLuckyStory(
      storyRow({ id: '21', display_name: 'Nora Bennett' }),
    );
    expect(starterWithVisitorName.firstName).toBe('Nora');
    expect(starterWithVisitorName.displayName).toBe('Nora');
    expect(starterWithVisitorName.isStarterStory).toBe(true);

    const visitorWithCreatorName = toLuckyStory(
      storyRow({ id: '23', display_name: 'David' }),
    );
    expect(visitorWithCreatorName.isStarterStory).toBe(false);
    expect(visitorWithCreatorName.isCreatorNote).toBe(false);
  });

  it('returns null for a location that is not a Canadian province', () => {
    expect(toLuckyStory(storyRow({ location: 'Atlantis' }))).toBeNull();
  });
});

describe('getLuckyStoryMap paging', () => {
  beforeEach(() => {
    mocks.query.mockReset();
    initializeDatabase.mockReset().mockResolvedValue(undefined);
    mocks.database.mockClear();
    mocks.templateQuery.mockReset().mockResolvedValue([]);
    mocks.getCloudflareContext.mockReset();
    mocks.getCloudflareContext.mockImplementation(() => {
      throw new Error('not running in Cloudflare');
    });
    installDatabase();
  });

  it('waits for shared database initialization before starting map reads', async () => {
    let releaseInitialization;
    const initialization = new Promise((resolve) => {
      releaseInitialization = resolve;
    });
    initializeDatabase.mockReturnValue(initialization);

    const pending = getLuckyStoryMap({ province: 'ON', offset: 0, limit: 3 });
    await Promise.resolve();

    const initializationStarted = initializeDatabase.mock.calls.length === 1;
    const readStartedBeforeInitialization =
      mocks.query.mock.calls.length > 0 || mocks.database.mock.calls.length > 0;

    releaseInitialization();
    const mapData = await pending;

    expect(initializationStarted).toBe(true);
    expect(readStartedBeforeInitialization).toBe(false);
    expect(mapData.isConfigured).toBe(true);
    expect(mocks.query).toHaveBeenCalled();
    expect(mocks.database).not.toHaveBeenCalled();
  });

  it('reads one three-story page while reporting the full province total', async () => {
    const mapData = await getLuckyStoryMap({ province: 'ON', offset: 0, limit: LUCKY_STORIES_PAGE_SIZE });

    expect(mapData.stories).toHaveLength(3);
    expect(mapData.provinceTotal).toBe(7);
    expect(mapData.totalStories).toBe(21);
    expect(mapData.hasMore).toBe(true);
    expect(mapData.defaultProvince).toBe('ON');
    expect(mapData.selectedProvince).toBe('ON');
    expect(mapData.provinceCounts.ON).toBe(7);

    const feedCall = mocks.query.mock.calls.find(([text]) => text.includes('ls.approved = true and ('));
    expect(feedCall).toBeTruthy();
    const [sql, params] = feedCall;
    expect(sql).toContain('order by ls.created_at desc, ls.id desc');
    expect(params).toContain('(^|[^a-z])on([^a-z]|$)');
    expect(params.slice(-2)).toEqual([5, 0]);
  });

  it('requests the next offset and stops once the province is exhausted', async () => {
    const middle = await getLuckyStoryMap({ province: 'ON', offset: 3, limit: 3 });
    expect(middle.stories).toHaveLength(3);
    expect(middle.hasMore).toBe(true);

    const feedCalls = mocks.query.mock.calls.filter(([text]) => text.includes('ls.approved = true and ('));
    expect(feedCalls.at(-1)[1].slice(-2)).toEqual([5, 3]);

    const last = await getLuckyStoryMap({ province: 'ON', offset: 6, limit: 3 });
    expect(last.stories).toHaveLength(1);
    expect(last.hasMore).toBe(false);
  });

  it('does not advertise another page when the last page is full', async () => {
    installDatabase({
      feedFactory: async () => [
        storyRow({ id: '1', location: 'Toronto, ON' }),
        storyRow({ id: '2', location: 'Toronto, ON' }),
        storyRow({ id: '3', location: 'Toronto, ON' }),
      ],
    });

    const mapData = await getLuckyStoryMap({ province: 'ON', offset: 0, limit: 3 });

    expect(mapData.stories).toHaveLength(3);
    expect(mapData.pageStoryCount).toBe(3);
    expect(mapData.hasMore).toBe(false);
  });

  it('does not read story rows for summary-only requests', async () => {
    await getLuckyStoryMap({ includeFeed: false });

    const feedCalls = mocks.query.mock.calls.filter(([text]) => text.includes('ls.approved = true and ('));
    expect(feedCalls).toHaveLength(0);
  });

  it('uses Neon 1.x query() for every parameterized Lucky Stories read', async () => {
    const mapData = await getLuckyStoryMap({ province: 'ON', limit: 3, storyId: '20' });

    expect(mapData.isConfigured).toBe(true);

    const statements = mocks.query.mock.calls.map(([text]) => text);
    expect(statements.some((text) => text.includes('count(*) as total'))).toBe(true);
    expect(statements.some((text) => text.includes('row_number() over'))).toBe(true);
    expect(statements.some((text) => text.includes('limit $') && text.includes('offset $'))).toBe(true);
    expect(statements.some((text) => text.includes('ls.id = $1::bigint'))).toBe(true);

    // The callable client is reserved for true tagged-template calls. A legacy
    // database(sqlText, params) invocation throws in this mock and fails the test.
    expect(mocks.database.mock.calls.every(([strings]) =>
      Array.isArray(strings) && Object.prototype.hasOwnProperty.call(strings, 'raw'),
    )).toBe(true);
  });

  it('returns up to three recent stories per province, not three across Canada', async () => {
    const mapData = await getLuckyStoryMap({ province: 'ON', limit: 0, storyId: '20' });

    expect(mapData.stories).toEqual([]);
    expect(mapData.linkedStory.id).toBe('20');
    expect(mapData.linkedStory.province).toBe('NT');
    expect(mapData.recentStories).toHaveLength(5);

    const countsByProvince = mapData.recentStories.reduce((counts, story) => {
      counts[story.province] = (counts[story.province] || 0) + 1;
      return counts;
    }, {});
    expect(countsByProvince).toEqual({ NS: 3, ON: 2 });

    const recentQuery = mocks.query.mock.calls.find(([text]) => text.includes('row_number() over'));
    expect(recentQuery).toBeTruthy();
    expect(recentQuery[0]).toContain('partition by case');
    expect(recentQuery[0]).toContain('where province_rank <= 3');
    expect(recentQuery[1]).toContain('(^|[^a-z])ns([^a-z]|$)');
    expect(recentQuery[1]).toContain('(^|[^a-z])on([^a-z]|$)');
  });

  it('applies the 24-hour window before ranking recent stories per province', async () => {
    await getLuckyStoryMap({ province: 'ON', limit: 0, hours: 24 });

    const recentQuery = mocks.query.mock.calls.find(([text]) => text.includes('row_number() over'));
    expect(recentQuery).toBeTruthy();
    expect(recentQuery[0]).toContain("ls.created_at >= now() - ($1::int * interval '1 hour')");
    expect(recentQuery[1][0]).toBe(24);
    expect(recentQuery[0]).toContain('partition by case');
  });

  it('applies the 24-hour window to counts, activity and feed, and drops stories that fall outside it', async () => {
    const current = Date.now();
    const freshIso = new Date(current - 2 * 3_600_000).toISOString();
    const oldIso = new Date(current - 25 * 3_600_000).toISOString();

    mocks.query.mockImplementation(async (text, params) => {
      if (text.includes('count(*) as total')) {
        return params[0] === 24 ? [{ total: '21', NS: '1' }] : [countsRow];
      }
      if (text.includes('ls.approved = true and (')) {
        return [
          storyRow({ id: '501', display_name: 'Fresh Feed', location: 'Halifax, NS', created_at: freshIso }),
          storyRow({ id: '502', display_name: 'Old Feed', location: 'Halifax, NS', created_at: oldIso }),
        ];
      }
      if (text.includes('row_number() over')) {
        return [
          storyRow({ id: '601', display_name: 'Fresh Activity', location: 'Halifax, NS', created_at: freshIso }),
          storyRow({ id: '602', display_name: 'Old Activity', location: 'Halifax, NS', created_at: oldIso }),
        ];
      }
      return [];
    });

    const mapData = await getLuckyStoryMap({ province: 'NS', offset: 0, limit: 3, hours: 24 });

    expect(mapData.provinceCounts).toEqual({ NS: 1 });
    expect(mapData.provinceTotal).toBe(1);
    expect(mapData.totalStories).toBe(21);
    expect(mapData.stories.map((story) => story.id)).toEqual(['501']);
    expect(mapData.recentStories.map((story) => story.id)).toEqual(['601']);

    const countCalls = mocks.query.mock.calls.filter(([text]) => text.includes('count(*) as total'));
    expect(countCalls).toHaveLength(2);
    const windowCountCall = countCalls.find(([, params]) => params[0] === 24);
    expect(windowCountCall).toBeTruthy();
    expect(windowCountCall[0]).toContain("created_at >= now() - ($1::int * interval '1 hour')");

    const recentCall = mocks.query.mock.calls.find(([text]) => text.includes('row_number() over'));
    expect(recentCall[0]).toContain("ls.created_at >= now() - ($1::int * interval '1 hour')");
    expect(recentCall[1][0]).toBe(24);

    const feedCall = mocks.query.mock.calls.find(([text]) => text.includes('ls.approved = true and ('));
    const hoursIndex = feedCall[1].indexOf(24);
    expect(hoursIndex).toBeGreaterThan(0);
    expect(feedCall[0]).toContain(`ls.created_at >= now() - ($${hoursIndex + 1}::int * interval '1 hour')`);
    expect(feedCall[1].slice(-2)).toEqual([5, 0]);
  });

  it('never serves a cached 24-hour summary or legacy window key from KV', async () => {
    const current = Date.now();
    const cachedStory = toLuckyStory(
      storyRow({
        id: '701',
        display_name: 'Cached Old',
        location: 'Halifax, NS',
        created_at: new Date(current - 48 * 3_600_000).toISOString(),
      }),
    );
    const legacySummary = {
      provinceCounts: { NS: 9 },
      allTimeProvinceCounts: { NS: 9 },
      totalStories: 9,
      provincesWithStories: 1,
      recentStories: [cachedStory],
    };
    const kv = createKv({
      'lucky-stories-summary': cacheEntry(legacySummary),
      'lucky-stories-summary:window=24h': cacheEntry(legacySummary),
    });
    mocks.getCloudflareContext.mockReturnValue({
      env: { LUCKYPICK_KV: kv },
      ctx: { waitUntil: vi.fn() },
      cf: {},
    });
    const freshIso = new Date(current - 3_600_000).toISOString();
    mocks.query.mockImplementation(async (text) => {
      if (text.includes('count(*) as total')) return [{ total: '21', NS: '1' }];
      if (text.includes('ls.approved = true and (')) {
        return [storyRow({ id: '710', display_name: 'Fresh Feed', location: 'Halifax, NS', created_at: freshIso })];
      }
      if (text.includes('row_number() over')) {
        return [storyRow({ id: '711', display_name: 'Fresh Activity', location: 'Halifax, NS', created_at: freshIso })];
      }
      return [];
    });

    const mapData = await getLuckyStoryMap({ province: 'NS', offset: 0, limit: 3, hours: 24 });

    expect(kv.get).not.toHaveBeenCalled();
    expect(kv.put).not.toHaveBeenCalled();
    expect(mapData.provinceCounts).toEqual({ NS: 1 });
    expect(mapData.stories.map((story) => story.id)).toEqual(['710']);
    expect(mapData.recentStories.map((story) => story.id)).toEqual(['711']);
    expect(mapData.recentStories.some((story) => story.id === '701')).toBe(false);
    expect(mapData.totalStories).toBe(21);
  });

  it('uses KV cache-aside only for the All-Time summary with the OpenNext execution context', async () => {
    const kv = createKv();
    const waitUntil = vi.fn();
    mocks.getCloudflareContext.mockReturnValue({
      env: { LUCKYPICK_KV: kv },
      ctx: { waitUntil },
      cf: {},
    });
    installDatabase();
    const summaryQueryCount = () =>
      mocks.query.mock.calls.filter(([text]) =>
        text.includes('count(*) as total') || text.includes('row_number() over'),
      ).length;

    const first = await getLuckyStoryMap({ province: 'ON', offset: 0, limit: 3 });
    expect(kv.get).toHaveBeenCalledWith('lucky-stories-summary', { type: 'json', cacheTtl: 60 });
    expect(kv.put).toHaveBeenCalledTimes(1);
    expect(kv.put.mock.calls[0][0]).toBe('lucky-stories-summary');
    expect(first.totalStories).toBe(21);

    const queriesAfterFirst = summaryQueryCount();
    const second = await getLuckyStoryMap({ province: 'ON', offset: 0, limit: 3 });
    expect(summaryQueryCount()).toBe(queriesAfterFirst);
    expect(kv.get).toHaveBeenCalledTimes(2);
    expect(second.totalStories).toBe(first.totalStories);
    expect(second.provinceCounts).toEqual(first.provinceCounts);
    expect(second.recentStories).toEqual(first.recentStories);
    expect(waitUntil).not.toHaveBeenCalled();
  });

  it('accepts a top-level waitUntil helper as well as the OpenNext ctx shape', async () => {
    const kv = createKv();
    mocks.getCloudflareContext.mockReturnValue({ env: { LUCKYPICK_KV: kv }, waitUntil: vi.fn() });
    installDatabase();

    await getLuckyStoryMap({ province: 'ON', limit: 0 });

    expect(kv.get).toHaveBeenCalledWith('lucky-stories-summary', { type: 'json', cacheTtl: 60 });
  });

  it('reconciles a stale cached All-Time summary with the live feed before returning counts', async () => {
    const staleSummary = {
      provinceCounts: {},
      allTimeProvinceCounts: {},
      totalStories: 0,
      provincesWithStories: 0,
      recentStories: [],
    };
    const kv = createKv({ 'lucky-stories-summary': cacheEntry(staleSummary) });
    mocks.getCloudflareContext.mockReturnValue({
      env: { LUCKYPICK_KV: kv },
      ctx: { waitUntil: vi.fn() },
      cf: {},
    });

    const first = await getLuckyStoryMap({ province: 'ON', offset: 0, limit: 3 });
    expect(kv.get).toHaveBeenCalledWith('lucky-stories-summary', { type: 'json', cacheTtl: 60 });
    expect(first.provinceCounts.ON).toBe(7);
    expect(first.provinceTotal).toBe(7);
    expect(first.totalStories).toBe(21);
    expect(first.stories).toHaveLength(3);
    expect(first.hasMore).toBe(true);
    expect(kv.delete).toHaveBeenCalledWith('lucky-stories-summary');

    const next = await getLuckyStoryMap({ province: 'ON', offset: 3, limit: 3 });
    expect(next.stories).toHaveLength(3);
    expect(next.hasMore).toBe(true);
  });

  it('uses the raw database page count for hasMore when a boundary row is filtered out', async () => {
    const current = Date.now();
    const freshIso = new Date(current - 2 * 3_600_000).toISOString();
    const oldIso = new Date(current - 25 * 3_600_000).toISOString();
    mocks.query.mockImplementation(async (text, params) => {
      if (text.includes('count(*) as total')) {
        return params[0] === 24 ? [{ total: '21', NS: '3' }] : [countsRow];
      }
      if (text.includes('ls.approved = true and (')) {
        const offset = params[params.length - 1];
        if (offset === 0) {
          return [
            storyRow({ id: '801', location: 'Halifax, NS', created_at: freshIso }),
            storyRow({ id: '802', location: 'Halifax, NS', created_at: freshIso }),
            storyRow({ id: '803', location: 'Halifax, NS', created_at: oldIso }),
            storyRow({ id: '804', location: 'Halifax, NS', created_at: oldIso }),
          ];
        }
        return [storyRow({ id: '804', location: 'Halifax, NS', created_at: oldIso })];
      }
      if (text.includes('row_number() over')) return [];
      return [];
    });

    const first = await getLuckyStoryMap({ province: 'NS', offset: 0, limit: 3, hours: 24 });
    expect(first.stories.map((story) => story.id)).toEqual(['801', '802']);
    expect(first.pageStoryCount).toBe(3);
    expect(first.hasMore).toBe(true);
    expect(Date.parse(first.generatedAt)).toBeGreaterThan(0);

    const last = await getLuckyStoryMap({ province: 'NS', offset: 2, limit: 3, hours: 24 });
    expect(last.stories).toEqual([]);
    expect(last.pageStoryCount).toBe(1);
    expect(last.hasMore).toBe(false);
  });
  it('passes an abort signal to the live province-page query and clears its timer after success', async () => {
    vi.useFakeTimers();
    try {
      const mapData = await getLuckyStoryMap({ province: 'ON', offset: 0, limit: 3 });
      const feedCall = mocks.query.mock.calls.find(([text]) => text.includes('ls.approved = true and ('));
      const signal = feedCall?.[2]?.fetchOptions?.signal;

      expect(mapData.isConfigured).toBe(true);
      expect(signal).toBeInstanceOf(AbortSignal);
      expect(signal.aborted).toBe(false);

      await vi.advanceTimersByTimeAsync(8_000);
      expect(signal.aborted).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('aborts a stalled province-page SQL request after eight seconds and returns the existing safe error payload', async () => {
    vi.useFakeTimers();
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    let feedSignal;
    let abortHandler;

    mocks.query.mockImplementation(async (text, params, options) => {
      if (text.includes('count(*) as total')) return [countsRow];
      if (text.includes('row_number() over')) return [];
      if (text.includes('ls.approved = true and (')) {
        feedSignal = options?.fetchOptions?.signal;
        return new Promise((resolve, reject) => {
          if (!feedSignal) {
            reject(new Error('The map feed query did not receive an abort signal.'));
            return;
          }
          if (feedSignal.aborted) {
            reject(feedSignal.reason || new Error('The map feed query was aborted.'));
            return;
          }
          abortHandler = () => {
            feedSignal.removeEventListener('abort', abortHandler);
            reject(feedSignal.reason || new Error('The map feed query was aborted.'));
          };
          feedSignal.addEventListener('abort', abortHandler, { once: true });
        });
      }
      return [];
    });

    try {
      const pending = getLuckyStoryMap({ province: 'ON', offset: 0, limit: 3 });
      await vi.advanceTimersByTimeAsync(0);

      expect(feedSignal).toBeInstanceOf(AbortSignal);
      expect(feedSignal.aborted).toBe(false);

      await vi.advanceTimersByTimeAsync(7_999);
      expect(feedSignal.aborted).toBe(false);

      await vi.advanceTimersByTimeAsync(1);
      const mapData = await pending;

      expect(feedSignal.aborted).toBe(true);
      expect(mapData).toMatchObject({
        isConfigured: false,
        stories: [],
        pageStoryCount: 0,
        hasMore: false,
      });
    } finally {
      if (feedSignal && abortHandler) {
        feedSignal.removeEventListener('abort', abortHandler);
      }
      vi.useRealTimers();
      consoleError.mockRestore();
    }
  });

});
