import { getSql, initializeDatabase } from './lib/db-init';
import { sanitizePlainText, sanitizeSingleLine, validatePlainTextField } from './form-security';
import { cached, cacheKey, invalidate } from './lib/kv-cache';
import crypto from 'crypto';
import { getCloudflareContext } from '@opennextjs/cloudflare';

import { storyProvinces } from './lucky-story-provinces';
export { storyProvinces };

/** Stories fetched for the first page and every automatic follow-up page. */
export const LUCKY_STORIES_PAGE_SIZE = 3;
/** Upper bound accepted from a public query string so one request cannot ask for everything. */
export const LUCKY_STORIES_MAX_PAGE_SIZE = 12;
/** Maximum number of stories shown per province in Recent Canadian Activity. */
const RECENT_STORIES_PER_PROVINCE_LIMIT = 3;
/** KV cache-aside namespace for the province summary aggregates. */
const SUMMARY_CACHE_NAMESPACE = 'lucky-stories-summary';
/** Only the All-Time summary may use the KV cache-aside helper. */
const ALL_TIME_SUMMARY_CACHE_KEY = cacheKey(SUMMARY_CACHE_NAMESPACE);
/** Legacy rolling-window key, deleted on invalidation so old snapshots cannot be reused. */
const LEGACY_24H_SUMMARY_CACHE_KEY = cacheKey(SUMMARY_CACHE_NAMESPACE, { window: '24h' });
const HOUR_IN_MS = 60 * 60 * 1000;
const LUCKY_STORIES_PAGE_QUERY_TIMEOUT_MS = 8_000;

// Stable IDs identify the twenty starter stories. New visitor submissions
// receive different IDs and keep the existing first-name-only display.
const STARTER_STORY_IDS = new Set([
  '1', '2', '3', '4', '6', '7', '8', '9', '10',
  '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21',
]);

// Keep the creator's genuine note distinct from starter stories and later
// visitor submissions. Provenance is resolved before data reaches the UI.
const CREATOR_NOTE_STORY_IDS = new Set(['5']);

// translate() needs a one-to-one character mapping; keep both strings aligned.
const PROVINCE_ACCENT_FROM = 'àáâãäåçèéêëìíîïñòóôõöùúûüýÿ';
const PROVINCE_ACCENT_TO = 'aaaaaaceeeeiiiinoooooouuuuyy';

function normalizeLocation(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Helper function to escape special regex characters
function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// PERFORMANCE OPTIMIZATION (Bolt ⚡):
// Precompile regular expressions for location matching outside the function.
// Previously, these were created dynamically on every call, which became a
// bottleneck when processing many records (e.g., in getLuckyStoryMap).
const PRECOMPILED_PROVINCES = storyProvinces.map((province) => {
  return {
    ...province,
    codeRegex: new RegExp(`(^|[^A-Za-z])${escapeRegExp(province.code)}([^A-Za-z]|$)`, 'i'),
    aliasRegexes: province.aliases
      .map((alias) => {
        const cleanAlias = normalizeLocation(alias);
        if (cleanAlias === province.code.toLowerCase()) {
          return null;
        }
        const escapedAlias = cleanAlias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return new RegExp(`(^|\\s)${escapedAlias}(\\s|$)`, 'i');
      })
      .filter(Boolean),
  };
});

export function getStoryProvince(location) {
  const rawLocation = String(location || '');
  const normalized = normalizeLocation(rawLocation);

  if (!normalized) {
    return null;
  }

  const provinceCodeMatch = PRECOMPILED_PROVINCES.find((province) =>
    province.codeRegex.test(rawLocation),
  );

  if (provinceCodeMatch) {
    return provinceCodeMatch;
  }

  const aliasMatch = PRECOMPILED_PROVINCES.find((province) =>
    province.aliasRegexes.some((regex) => regex.test(normalized)),
  );

  return aliasMatch || null;
}

export function createStoryPreview(story) {
  const cleanStory = sanitizePlainText(story, 300);

  if (cleanStory.length <= 150) {
    return cleanStory;
  }

  return `${cleanStory.slice(0, 147).trim()}...`;
}

/**
 * Checks whether a story timestamp is inside a rolling hour window. This is a
 * final server-side guard that mirrors the SQL window predicate.
 *
 * @param {string|Date} createdAt - Stored creation timestamp.
 * @param {number|null} hours - Rolling window in hours, or null for all-time.
 * @param {number} [now] - Reference time in milliseconds.
 * @returns {boolean} True when the story belongs to the active timeframe.
 */
function isStoryWithinHours(createdAt, hours, now = Date.now()) {
  if (!hours) return true;
  const createdTime = createdAt instanceof Date ? createdAt.getTime() : Date.parse(createdAt);
  if (!Number.isFinite(createdTime)) return false;
  return now - createdTime <= hours * HOUR_IN_MS;
}

export function validateLuckyStory({ name, location, story }) {
  const cleanName = validatePlainTextField({
    value: name,
    label: 'Name',
    minLength: 2,
    maxLength: 40,
    required: true,
    allowUrls: false,
  });
  const cleanLocation = validatePlainTextField({
    value: location,
    label: 'Province or territory',
    maxLength: 80,
    required: true,
    allowUrls: false,
  });
  const cleanStory = validatePlainTextField({
    value: story,
    label: 'Lucky story',
    minLength: 20,
    maxLength: 600,
    required: true,
    allowUrls: false,
  });

  if (cleanName.error) return cleanName;
  if (cleanLocation.error) return cleanLocation;
  if (cleanStory.error) return cleanStory;

  const selectedProvince = storyProvinces.find(
    (province) => normalizeLocation(province.name) === normalizeLocation(cleanLocation.value),
  );
  if (!selectedProvince) {
    return { error: 'Please select a valid province or territory.' };
  }

  return {
    name: sanitizeSingleLine(cleanName.value, 40),
    location: selectedProvince.name,
    story: cleanStory.value,
  };
}

/**
 * Builds the parameterized SQL predicate that matches one province, mirroring
 * getStoryProvince: province/territory codes match word boundaries in the raw
 * location, and aliases match normalized words.
 *
 * @param {Object} province - Entry from storyProvinces.
 * @param {string} column - Trusted column expression such as 'location' or 'ls.location'.
 * @param {number} startIndex - First positional parameter number for this predicate.
 * @returns {{ clause: string, params: string[] }} SQL predicate and its values.
 */
function provinceFilterParts(province, column, startIndex) {
  const params = [];
  const clauses = [];
  const placeholder = (pattern) => {
    params.push(pattern);
    return `$${startIndex + params.length - 1}`;
  };

  clauses.push(
    `lower(coalesce(${column}, '')) ~ ${placeholder(
      `(^|[^a-z])${province.code.toLowerCase()}([^a-z]|$)`,
    )}`,
  );

  const normalizedColumn = `regexp_replace(lower(translate(coalesce(${column}, ''), '${PROVINCE_ACCENT_FROM}', '${PROVINCE_ACCENT_TO}')), '[^a-z0-9.]+', ' ', 'g')`;

  for (const alias of province.aliases) {
    const cleanAlias = normalizeLocation(alias);
    if (!cleanAlias || cleanAlias === province.code.toLowerCase()) continue;
    clauses.push(`${normalizedColumn} ~ ${placeholder(`(^|\\s)${escapeRegExp(cleanAlias)}(\\s|$)`)}`);
  }

  return { clause: `(${clauses.join(' or ')})`, params };
}

/**
 * Returns a parameterized province predicate for a known region code.
 *
 * @param {string} provinceCode - Province or territory code.
 * @param {string} [column] - Trusted column expression to match.
 * @returns {{ clause: string, params: string[] } | null} Null for an unknown code.
 */
export function buildProvinceFilter(provinceCode, column = 'location') {
  const province = storyProvinces.find((entry) => entry.code === provinceCode);
  if (!province) return null;
  return provinceFilterParts(province, column, 1);
}

/**
 * Picks the province with the highest published story count. Ties resolve in
 * the canonical storyProvinces order so every visit makes the same choice.
 *
 * @param {Record<string, number>} provinceCounts - Published counts by code.
 * @returns {string} Province code, or 'ON' when nothing is published.
 */
export function pickDefaultProvince(provinceCounts = {}) {
  let bestCode = null;
  let bestCount = 0;

  for (const province of storyProvinces) {
    const count = Number(provinceCounts[province.code]) || 0;
    if (count > bestCount) {
      bestCode = province.code;
      bestCount = count;
    }
  }

  return bestCode || 'ON';
}

/**
 * Parses the public Lucky Stories query string. Province codes are whitelisted,
 * page size and offset are bounded, and only the supported time window is read.
 *
 * @param {URLSearchParams} searchParams - Request query parameters.
 * @returns {{ province: string|null, offset: number, limit: number, hours: number|null, includeFeed: boolean, storyId: string|null }}
 */
export function parseLuckyStoriesQuery(searchParams) {
  const rawProvince = String(searchParams?.get?.('province') || '').trim().toUpperCase();
  const province = storyProvinces.some((entry) => entry.code === rawProvince) ? rawProvince : null;

  const rawOffset = Number.parseInt(searchParams?.get?.('offset') || '0', 10);
  const offset = Number.isFinite(rawOffset) && rawOffset > 0 ? Math.floor(rawOffset) : 0;

  const rawLimitParam = searchParams?.get?.('limit');
  const rawLimit = rawLimitParam === null || rawLimitParam === undefined ? Number.NaN : Number.parseInt(rawLimitParam, 10);
  const limit = Number.isFinite(rawLimit)
    ? Math.min(Math.max(Math.floor(rawLimit), 0), LUCKY_STORIES_MAX_PAGE_SIZE)
    : LUCKY_STORIES_PAGE_SIZE;

  const hours = searchParams?.get?.('hours') === '24' ? 24 : null;
  const includeFeed = searchParams?.get?.('summary') !== '1' && limit > 0;

  const rawStoryId = String(searchParams?.get?.('story') || '');
  const storyId = /^\d{1,20}$/.test(rawStoryId) ? rawStoryId : null;

  return { province, offset, limit, hours, includeFeed, storyId };
}

/**
 * Maps a lucky_stories row to the public story shape.
 *
 * @param {Object} row - Database row with display_name, location, story, created_at and reaction_count.
 * @returns {Object|null} Public story, or null when the location is not a Canadian province.
 */
export function toLuckyStory(row) {
  if (!row) return null;

  const province = getStoryProvince(row.location);
  if (!province) return null;

  const storyId = String(row.id);
  const safeDisplayName = sanitizeSingleLine(row.display_name, 40);
  const firstName = safeDisplayName.split(' ')[0];
  const isStarterStory = STARTER_STORY_IDS.has(storyId);

  return {
    id: storyId,
    firstName,
    displayName: firstName,
    isStarterStory,
    isCreatorNote: CREATOR_NOTE_STORY_IDS.has(storyId),
    province: province.code,
    provinceName: province.name,
    story: sanitizePlainText(row.story, 600),
    preview: createStoryPreview(row.story),
    createdAt: row.created_at,
    reactionCount: parseInt(row.reaction_count, 10) || 0,
  };
}

async function ensureLuckyStoriesTable(database) {
  await database`
    create table if not exists lucky_stories (
      id bigserial primary key,
      display_name text not null,
      location text,
      story text not null,
      approved boolean not null default true,
      created_at timestamptz not null default now()
    )
  `;
}

/**
 * Reads published province counts with one aggregate query.
 * Counts describe every published row, never just the loaded page.
 *
 * @param {Function} database - Neon SQL client.
 * @param {{ hours?: number|null }} [options] - Restrict to a rolling time window.
 * @returns {Promise<{ counts: Record<string, number>, total: number }>}
 */
async function fetchProvinceCounts(database, { hours = null } = {}) {
  const params = [];
  let nextIndex = 1;
  let windowClause = '';

  if (hours) {
    params.push(hours);
    windowClause = ` and created_at >= now() - ($${nextIndex}::int * interval '1 hour')`;
    nextIndex += 1;
  }

  const selects = [];
  for (const province of storyProvinces) {
    const parts = provinceFilterParts(province, 'location', nextIndex);
    params.push(...parts.params);
    nextIndex += parts.params.length;
    selects.push(`count(*) filter (where ${parts.clause}${windowClause}) as "${province.code}"`);
  }

  const [row] = await database.query(
    `select count(*) as total, ${selects.join(', ')} from lucky_stories where approved = true`,
    params,
  );

  const counts = {};
  for (const province of storyProvinces) {
    const value = parseInt(row?.[province.code], 10);
    if (value > 0) counts[province.code] = value;
  }

  return { counts, total: parseInt(row?.total, 10) || 0 };
}

/**
 * Reads the newest published stories for the Recent Canadian Activity section.
 * The result is bounded to three stories per province and is independent of paging.
 *
 * @param {Function} database - Neon SQL client.
 * @param {{ hours?: number|null }} [options] - Restrict to a rolling time window.
 * @returns {Promise<Array<Object>>} Newest mapped stories.
 */
async function fetchRecentStories(database, { hours = null } = {}) {
  const params = [];
  let nextIndex = 1;
  let windowClause = '';

  if (hours) {
    params.push(hours);
    windowClause = ` and ls.created_at >= now() - ($${nextIndex}::int * interval '1 hour')`;
    nextIndex += 1;
  }

  // Derive the partition key from the same province aliases used by the feed.
  // This keeps activity grouped correctly even when locations use abbreviations.
  const provinceCases = storyProvinces.map((province) => {
    const parts = provinceFilterParts(province, 'ls.location', nextIndex);
    params.push(...parts.params);
    nextIndex += parts.params.length;
    return `when ${parts.clause} then '${province.code}'`;
  });
  const provinceExpression = `case ${provinceCases.join(' ')} else null end`;

  const rows = await database.query(
    `
      with ranked_stories as (
        select
          ls.id,
          ls.display_name,
          ls.location,
          ls.story,
          ls.created_at,
          count(lr.id) as reaction_count,
          row_number() over (
            partition by ${provinceExpression}
            order by ls.created_at desc, ls.id desc
          ) as province_rank
        from lucky_stories ls
        left join lucky_story_reactions lr on ls.id = lr.story_id
        where ls.approved = true${windowClause}
        group by ls.id
      )
      select id, display_name, location, story, created_at, reaction_count
      from ranked_stories
      where province_rank <= ${RECENT_STORIES_PER_PROVINCE_LIMIT}
      order by created_at desc, id desc
    `,
    params,
  );

  return rows.map(toLuckyStory).filter(Boolean);
}

/** Bounds the live province-page Neon HTTP request and releases its timer on settlement. */
async function queryWithTimeout(database, sql, params) {
  const abortController = new AbortController();
  const timeoutId = setTimeout(() => {
    abortController.abort(new Error('Lucky Stories province-page query timed out'));
  }, LUCKY_STORIES_PAGE_QUERY_TIMEOUT_MS);

  try {
    return await database.query(sql, params, {
      fetchOptions: { signal: abortController.signal },
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Reads one province-scoped page of published stories. Province filtering and
 * the optional time window are applied in SQL, so no other province's stories
 * are returned or discarded in the browser.
 *
 * @param {Function} database - Neon SQL client.
 * @param {{ province: string, offset: number, limit: number, hours: number|null }} options - Page request.
 * @returns {Promise<Array<Object>>} Mapped stories for the page.
 */
async function fetchStoryPage(database, { province, offset, limit, hours }) {
  const filter = buildProvinceFilter(province, 'ls.location');
  if (!filter) return [];

  const params = [...filter.params];
  let windowClause = '';

  if (hours) {
    params.push(hours);
    windowClause = ` and ls.created_at >= now() - ($${params.length}::int * interval '1 hour')`;
  }

  params.push(limit, offset);

  const rows = await queryWithTimeout(
    database,
    `
      select ls.id, ls.display_name, ls.location, ls.story, ls.created_at, count(lr.id) as reaction_count
      from lucky_stories ls
      left join lucky_story_reactions lr on ls.id = lr.story_id
      where ls.approved = true and ${filter.clause}${windowClause}
      group by ls.id
      order by ls.created_at desc, ls.id desc
      limit $${params.length - 1} offset $${params.length}
    `,
    params,
  );

  return rows.map(toLuckyStory).filter(Boolean);
}

/**
 * Reads one published story for a shared link.
 *
 * @param {Function} database - Neon SQL client.
 * @param {string} storyId - Validated numeric story id.
 * @returns {Promise<Object|null>} The linked story, or null.
 */
async function fetchLinkedStory(database, storyId) {
  const rows = await database.query(
    `
      select ls.id, ls.display_name, ls.location, ls.story, ls.created_at, count(lr.id) as reaction_count
      from lucky_stories ls
      left join lucky_story_reactions lr on ls.id = lr.story_id
      where ls.approved = true and ls.id = $1::bigint
      group by ls.id
      limit 1
    `,
    [storyId],
  );

  return rows.length ? toLuckyStory(rows[0]) : null;
}

function emptyLuckyStoryMap() {
  return {
    stories: [],
    linkedStory: null,
    provinceCounts: {},
    allTimeProvinceCounts: {},
    totalStories: 0,
    provincesWithStories: 0,
    recentStories: [],
    defaultProvince: 'ON',
    selectedProvince: 'ON',
    provinceTotal: 0,
    pageStoryCount: 0,
    generatedAt: null,
    hasMore: false,
    isConfigured: false,
  };
}

/**
 * Resolves the Cloudflare KV binding and execution context from the OpenNext
 * runtime. Accepts both { env, ctx } and a top-level waitUntil helper.
 *
 * @returns {{ env: Object|null, executionContext: Object|null }} Cache bindings.
 */
function resolveSummaryCacheContext() {
  try {
    const context = getCloudflareContext();
    const env = context?.env || null;
    // OpenNext exposes { env, ctx, cf }; some test doubles expose waitUntil directly.
    const executionContext =
      typeof context?.waitUntil === 'function'
        ? context
        : typeof context?.ctx?.waitUntil === 'function'
          ? context.ctx
          : null;
    return { env, executionContext };
  } catch (e) {
    // getCloudflareContext throws outside the Cloudflare runtime; read Neon directly.
    return { env: null, executionContext: null };
  }
}

/**
 * Computes summary aggregates directly from the database.
 *
 * @param {Function} database - Neon SQL client.
 * @param {number|null} hours - Optional rolling window in hours.
 * @returns {Promise<Object>} Fresh summary aggregates.
 */
async function fetchStorySummary(database, hours) {
  const [allTime, windowCounts, recentStories] = await Promise.all([
    fetchProvinceCounts(database),
    hours ? fetchProvinceCounts(database, { hours }) : Promise.resolve(null),
    fetchRecentStories(database, { hours }),
  ]);

  return {
    provinceCounts: windowCounts ? windowCounts.counts : allTime.counts,
    allTimeProvinceCounts: allTime.counts,
    totalStories: allTime.total,
    provincesWithStories: Object.keys(allTime.counts).length,
    recentStories,
  };
}

/**
 * Loads the province summary aggregates. All-Time uses the KV cache-aside
 * helper when the runtime provides it; rolling windows are always computed
 * fresh because cached window snapshots age out between requests.
 *
 * @param {Function} database - Neon SQL client.
 * @param {number|null} hours - Optional rolling window in hours.
 * @returns {Promise<Object>} Summary aggregates.
 */
async function loadStorySummary(database, hours) {
  const fetcher = () => fetchStorySummary(database, hours);

  // Rolling-window summaries are time-sensitive. A cached 24-hour snapshot can
  // include stories that have since aged out of the window (and can miss new
  // ones), so only All-Time may use the bounded KV cache-aside path.
  if (!hours) {
    const { env, executionContext } = resolveSummaryCacheContext();
    if (env?.LUCKYPICK_KV && executionContext) {
      return cached(env, executionContext, ALL_TIME_SUMMARY_CACHE_KEY, fetcher);
    }
  }

  return fetcher();
}

/**
 * Invalidates the cached All-Time summary and any legacy rolling-window entry
 * after a write that changes stories.
 */
async function invalidateStorySummaryCache() {
  try {
    const ctx = getCloudflareContext();
    if (ctx?.env?.LUCKYPICK_KV) {
      await Promise.all([
        invalidate(ctx.env, ALL_TIME_SUMMARY_CACHE_KEY),
        invalidate(ctx.env, LEGACY_24H_SUMMARY_CACHE_KEY),
      ]);
    }
  } catch (err) {
    console.warn('Failed to invalidate Lucky Stories summary cache', err);
  }
}

export async function createLuckyStory({ name, location, story }) {
  const validated = validateLuckyStory({ name, location, story });

  if (validated.error) {
    return validated;
  }

  const database = getSql();

  if (!database) {
    return { error: 'The Lucky Community Stories database is not configured yet.' };
  }

  try {
    await ensureLuckyStoriesTable(database);
    await initializeDatabase();
    await database`
      insert into lucky_stories (display_name, location, story)
      values (${validated.name}, ${validated.location}, ${validated.story})
    `;
  } catch (error) {
    console.error('Lucky Stories submission failed', error);
    return { error: 'Unable to share your lucky story.' };
  }

  await invalidateStorySummaryCache();

  return { ok: true };
}

/**
 * Reads the Lucky Stories page payload: province summary aggregates, one
 * province-scoped page of stories, the recent activity slice and an optional
 * shared-link story.
 *
 * @param {Object} [options] - Page request.
 * @param {string|null} [options.province] - Requested province code.
 * @param {number} [options.offset] - Page offset.
 * @param {number} [options.limit] - Page size.
 * @param {number|null} [options.hours] - Optional rolling window in hours.
 * @param {boolean} [options.includeFeed] - Whether to read story rows.
 * @param {string|null} [options.storyId] - Linked story id.
 * @returns {Promise<Object>} Map payload.
 */
export async function getLuckyStoryMap({
  province = null,
  offset = 0,
  limit = LUCKY_STORIES_PAGE_SIZE,
  hours = null,
  includeFeed = true,
  storyId = null,
} = {}) {
  const database = getSql();

  if (!database) {
    return emptyLuckyStoryMap();
  }

  try {
    // getSql() starts the shared initializer; wait for it before map reads.
    await initializeDatabase();

    let summary = await loadStorySummary(database, hours);
    const now = Date.now();
    const initialDefaultProvince = pickDefaultProvince(summary.allTimeProvinceCounts);
    const selectedProvince = province && storyProvinces.some((entry) => entry.code === province)
      ? province
      : initialDefaultProvince;
    let provinceTotal = summary.provinceCounts[selectedProvince] || 0;

    const safeOffset = Number.isFinite(offset) && offset > 0 ? Math.floor(offset) : 0;
    const rawLimit = Number.isFinite(limit) ? Math.floor(limit) : 0;
    const pageSize = Math.min(Math.max(rawLimit, 0), LUCKY_STORIES_MAX_PAGE_SIZE);

    // Read the live page even when a cached All-Time summary has a stale
    // province count. Feed availability and pagination come from the live SQL
    // page, so a new submission is never hidden behind an older KV entry.
    let stories = [];
    let pageStoryCount = 0;
    let hasMore = false;
    if (includeFeed && pageSize > 0) {
      const lookahead = 2;
      const rawPageStories = await fetchStoryPage(database, {
        province: selectedProvince,
        offset: safeOffset,
        limit: pageSize + lookahead,
        hours,
      });
      const pageStories = rawPageStories.slice(0, pageSize);
      pageStoryCount = pageStories.length;
      hasMore = rawPageStories.length > pageSize;

      // All-Time counts may still be an eventually-consistent KV snapshot.
      // When the live page proves it undercounts this province, refresh the
      // summary before returning so markers, empty states and cards cannot
      // contradict live rows.
      if (!hours && rawPageStories.length > 0 && safeOffset + rawPageStories.length > provinceTotal) {
        summary = await fetchStorySummary(database, hours);
        await invalidateStorySummaryCache();
        provinceTotal = summary.provinceCounts[selectedProvince] || 0;
      }

      stories = hours
        ? pageStories.filter((story) => isStoryWithinHours(story.createdAt, hours, now))
        : pageStories;
    }

    const defaultProvince = pickDefaultProvince(summary.allTimeProvinceCounts);
    // Keep windowed responses consistent even if a storage or cache layer ever
    // returns a story outside the rolling window; SQL applies the same predicate.
    const recentStories = hours
      ? summary.recentStories.filter((story) => isStoryWithinHours(story.createdAt, hours, now))
      : summary.recentStories;

    const linkedStory = storyId ? await fetchLinkedStory(database, storyId) : null;

    return {
      stories,
      linkedStory,
      provinceCounts: summary.provinceCounts,
      allTimeProvinceCounts: summary.allTimeProvinceCounts,
      totalStories: summary.totalStories,
      provincesWithStories: summary.provincesWithStories,
      recentStories,
      defaultProvince,
      selectedProvince,
      provinceTotal,
      // The raw SQL page count is the pagination cursor even if a defensive
      // window filter removes a boundary row before display.
      pageStoryCount,
      generatedAt: new Date(now).toISOString(),
      hasMore,
      isConfigured: true,
    };
  } catch (error) {
    console.error('Lucky Stories lookup failed', error);
    return emptyLuckyStoryMap();
  }
}

export async function addStoryReaction(storyId, clientIp) {
  const database = getSql();

  if (!database) {
    return { error: 'Database not available.' };
  }

  if (!clientIp) {
    return { error: 'Unable to identify client.' };
  }

  const clientHash = crypto.createHash('sha256').update(clientIp).digest('hex');

  try {
    // Attempt to insert reaction
    await database`
      insert into lucky_story_reactions (story_id, client_hash)
      values (${storyId}, ${clientHash})
      on conflict (story_id, client_hash) do nothing
    `;

    // Fetch the updated count
    const [result] = await database`
      select count(*) as count
      from lucky_story_reactions
      where story_id = ${storyId}
    `;

    await invalidateStorySummaryCache();

    return { ok: true, count: parseInt(result.count, 10) || 0 };
  } catch (error) {
    console.error('Adding story reaction failed', error);
    return { error: 'Unable to add reaction.' };
  }
}
