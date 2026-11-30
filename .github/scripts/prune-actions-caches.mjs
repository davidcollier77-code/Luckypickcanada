#!/usr/bin/env node
/**
 * prune-actions-caches.mjs — decide which GitHub Actions cache entries are safe
 * to delete, and delete exactly those.
 *
 * GitHub scopes a cache entry to the reference that saved it. A pull request can
 * read the default branch's entries but can never write them, and one pull
 * request cannot read another's. Visual QA, Application Verification and the
 * OpenNext validator therefore used to save one identical copy of the pnpm store
 * and the Chromium build per pull request, which filled the repository's 10 GiB
 * cache budget and evicted the entries that were genuinely reused.
 *
 * `cache-seeding.yml` now saves those keys from `main`, so a warm canonical
 * entry exists for every pull request to restore. This script removes the
 * copies that are now redundant, and only those. Every decision is per entry and
 * every deletion is by cache id; no key prefix is ever cleared wholesale.
 *
 * Two rules apply to entries outside `refs/heads/main`, and both are limited to
 * the QA cache families this repository creates:
 *
 *   duplicate-of-main    The identical key *and* version — the exact identity the
 *                        cache service matches on — already exists on the default
 *                        branch, so this copy adds nothing a pull request can
 *                        use. This is the rule that stops duplicates from
 *                        accumulating, because a default-branch cache is what a
 *                        pull request restores.
 *   stale-pull-request   The entry has not been written for a long time and no
 *                        default-branch equivalent exists. It can only serve a
 *                        pull request that old, so it is retained for the grace
 *                        window and then released. The default branch is never
 *                        pruned by this rule, so the only copy of a live
 *                        configuration is never at risk.
 *
 * One rule applies to `refs/heads/main`: `codeql-trap-*` entries are keyed by the
 * exact commit they analysed, so they can never be restored by a later analysis.
 * The newest few are always kept, and the rest are released once they are older
 * than the configured window. Without this, CodeQL's per-commit trap caches alone
 * grow faster than the whole rest of the budget.
 *
 * Everything else is left untouched. An entry with unreadable or unexpected
 * metadata is never selected: this script fails closed by not deleting.
 */

import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** The reference whose caches every pull request can restore. */
export const MAIN_REF = 'refs/heads/main';

/** The QA cache families this repository creates and this script may prune. */
export const QA_CACHE_PATTERNS = [
  /^playwright-chromium-/,
  /^node-cache-.+-pnpm-[0-9a-f]{16,}$/,
];

/** CodeQL's per-commit trap caches, written only on the default branch. */
export const CODEQL_TRAP_PATTERN = /^codeql-trap-/;

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/**
 * Defaults chosen so that a deletion can never race a live run and so that every
 * distinct compatibility configuration keeps a usable entry.
 */
export const DEFAULT_OPTIONS = {
  // A cache accessed or created within this window may belong to a run that is
  // still going, so it is left alone this time round.
  minAgeMinutes: 60,
  // Pull-request entries with no default-branch equivalent are released after
  // this long; the branch they belong to is either merged or abandoned by then.
  stalePullRequestDays: 30,
  // CodeQL trap caches are single-use, but they are kept for a week so that a
  // re-run of a recent analysis still finds its own.
  staleCodeqlTrapDays: 7,
  // The most recent trap caches are kept regardless of age.
  codeqlKeepNewest: 5,
};

/** True for the pnpm and Chromium cache families this script may prune. */
export function isQaCacheKey(key) {
  return typeof key === 'string' && QA_CACHE_PATTERNS.some((pattern) => pattern.test(key));
}

/**
 * The identity the cache service matches on. A key alone is not enough: two
 * entries with the same key but different versions are not interchangeable, so
 * only a matching key *and* version proves a copy is redundant.
 */
export function cacheIdentity(cache) {
  return `${cache.key}\u0000${cache.version ?? ''}`;
}

function parseCreatedAt(cache) {
  const value = Date.parse(cache.created_at ?? '');
  return Number.isFinite(value) ? value : null;
}

function describe(cache, reason) {
  return {
    id: cache.id,
    key: cache.key,
    ref: cache.ref,
    reason,
    sizeInBytes: Number.isInteger(cache.size_in_bytes) ? cache.size_in_bytes : 0,
    createdAt: cache.created_at ?? null,
  };
}

/**
 * Decide, without side effects, which entries may be deleted.
 *
 * @param {Array<object>} caches cache records as returned by the Actions caches API
 * @param {object} [options] overrides for {@link DEFAULT_OPTIONS}
 * @param {number} [now] current epoch milliseconds, injectable for tests
 * @returns {{deletions: Array<object>, skipped: Array<object>, kept: Array<object>}}
 */
export function selectPrunableCaches(caches, options = {}, now = Date.now()) {
  if (!Array.isArray(caches)) {
    throw new TypeError('caches must be an array');
  }
  const settings = { ...DEFAULT_OPTIONS, ...options };

  const records = [];
  const skipped = [];
  for (const cache of caches) {
    if (!cache || typeof cache !== 'object') {
      skipped.push({ reason: 'malformed-entry' });
      continue;
    }
    const createdAt = parseCreatedAt(cache);
    const usable =
      Number.isInteger(cache.id) &&
      cache.id > 0 &&
      typeof cache.key === 'string' &&
      cache.key.length > 0 &&
      typeof cache.ref === 'string' &&
      cache.ref.length > 0 &&
      // Without the version there is no way to prove an entry is redundant: the
      // cache service matches on key and version together.
      typeof cache.version === 'string' &&
      cache.version.length > 0 &&
      createdAt !== null;
    if (!usable) {
      // Deleting on partial evidence could remove the only usable entry.
      skipped.push({
        id: Number.isInteger(cache.id) ? cache.id : null,
        key: typeof cache.key === 'string' ? cache.key : '',
        ref: typeof cache.ref === 'string' ? cache.ref : '',
        reason: 'incomplete-metadata',
      });
      continue;
    }
    records.push({ ...cache, ageMs: now - createdAt });
  }

  const mainIdentities = new Set(
    records.filter((cache) => cache.ref === MAIN_REF).map(cacheIdentity),
  );

  const codeqlOnMain = records
    .filter((cache) => cache.ref === MAIN_REF && CODEQL_TRAP_PATTERN.test(cache.key))
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  const keepCodeqlIds = new Set(
    codeqlOnMain
      .slice(0, Math.max(0, Number(settings.codeqlKeepNewest) || 0))
      .map((cache) => cache.id),
  );

  const deletions = [];
  const kept = [];

  for (const cache of records) {
    const ageMinutes = cache.ageMs / MINUTE_MS;
    const ageDays = cache.ageMs / DAY_MS;

    if (ageMinutes < settings.minAgeMinutes) {
      kept.push({ ...describe(cache, 'recently-used'), reason: 'recently-used' });
      continue;
    }

    if (cache.ref !== MAIN_REF) {
      if (isQaCacheKey(cache.key) && mainIdentities.has(cacheIdentity(cache))) {
        deletions.push(describe(cache, 'duplicate-of-main'));
        continue;
      }
      if (isQaCacheKey(cache.key) && ageDays >= settings.stalePullRequestDays) {
        deletions.push(describe(cache, 'stale-pull-request'));
        continue;
      }
      kept.push({ ...describe(cache, 'not-redundant'), reason: 'not-redundant' });
      continue;
    }

    if (
      CODEQL_TRAP_PATTERN.test(cache.key) &&
      !keepCodeqlIds.has(cache.id) &&
      ageDays >= settings.staleCodeqlTrapDays
    ) {
      deletions.push(describe(cache, 'stale-codeql-trap'));
      continue;
    }

    kept.push({ ...describe(cache, 'protected'), reason: 'protected' });
  }

  // Oldest first, so a bounded batch releases the entries least likely to be used.
  deletions.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  return { deletions, skipped, kept };
}

/** Totals for the step summary and the hand-off report. */
export function summarizeSelection(selection) {
  const byReason = {};
  let totalBytes = 0;
  for (const entry of selection.deletions) {
    byReason[entry.reason] = (byReason[entry.reason] ?? 0) + 1;
    totalBytes += entry.sizeInBytes;
  }
  return {
    deletionCount: selection.deletions.length,
    totalBytes,
    byReason,
    skippedCount: selection.skipped.length,
    keptCount: selection.kept.length,
  };
}

function formatBytes(bytes) {
  const units = ['B', 'KiB', 'MiB', 'GiB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(unit === 0 ? 0 : 2)} ${units[unit]}`;
}

/**
 * Read every cache page. `--slurp` keeps each page intact, so pagination failures
 * surface as an error instead of a silently short list.
 */
function listCaches(repository) {
  const output = execFileSync(
    'gh',
    ['api', '--paginate', '--slurp', `repos/${repository}/actions/caches?per_page=100`],
    { encoding: 'utf8', maxBuffer: 128 * 1024 * 1024 },
  );
  const pages = JSON.parse(output);
  const flattened = [];
  for (const page of Array.isArray(pages) ? pages : [pages]) {
    if (page && Array.isArray(page.actions_caches)) {
      flattened.push(...page.actions_caches);
    }
  }
  return flattened;
}

/** Delete one entry by id. A non-zero exit status is the only failure signal. */
function deleteCache(repository, id) {
  execFileSync(
    'gh',
    ['api', '--method', 'DELETE', `repos/${repository}/actions/caches/${id}`],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );
}

function parseArguments(argv) {
  const options = {
    repository: '',
    dryRun: false,
    summaryPath: '',
    jsonPath: '',
    maxDeletions: 200,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    const next = () => {
      const value = argv[index + 1];
      if (value === undefined) {
        throw new Error(`${argument} requires a value`);
      }
      index += 1;
      return value;
    };
    switch (argument) {
      case '--repository':
        options.repository = next();
        break;
      case '--summary':
        options.summaryPath = next();
        break;
      case '--json':
        options.jsonPath = next();
        break;
      case '--max-deletions':
        options.maxDeletions = Number.parseInt(next(), 10);
        break;
      case '--dry-run':
        options.dryRun = true;
        break;
      default:
        throw new Error(`unknown argument: ${argument}`);
    }
  }
  if (!/^[^/\s]+\/[^/\s]+$/.test(options.repository)) {
    throw new Error('--repository must be given as owner/repo');
  }
  if (!Number.isInteger(options.maxDeletions) || options.maxDeletions < 1) {
    throw new Error('--max-deletions must be a positive integer');
  }
  return options;
}

function renderSummary(options, totals, results, cacheCount) {
  const lines = [
    '## QA cache pruning',
    '',
    `- Cache entries listed: ${cacheCount}`,
    `- Deleted: ${results.deleted.length}`,
    `- Reclaimed: ${formatBytes(totals.totalBytes)} (${totals.totalBytes} bytes)`,
    `- Kept: ${totals.keptCount}`,
    `- Skipped (unreadable metadata): ${totals.skippedCount}`,
    '',
  ];
  if (options.dryRun) {
    lines.push('**Dry run:** nothing was deleted.', '');
  }
  const reasons = Object.entries(totals.byReason).sort(([a], [b]) => a.localeCompare(b));
  if (reasons.length > 0) {
    lines.push('| Reason | Entries |', '| --- | --- |');
    for (const [reason, count] of reasons) {
      lines.push(`| ${reason} | ${count} |`);
    }
    lines.push('');
  }
  if (results.failed.length > 0) {
    lines.push('**Deletions GitHub refused:**', '');
    for (const failure of results.failed) {
      lines.push(`- id ${failure.id} (${failure.key}): ${failure.error}`);
    }
    lines.push('');
  }
  return `${lines.join('\n')}\n`;
}

export function main(argv = process.argv.slice(2)) {
  const options = parseArguments(argv);
  const caches = listCaches(options.repository);
  const selection = selectPrunableCaches(caches, {}, Date.now());
  const totals = summarizeSelection(selection);

  const planned = selection.deletions.slice(0, options.maxDeletions);
  const deferred = selection.deletions.length - planned.length;

  const results = { deleted: [], failed: [] };
  if (!options.dryRun) {
    for (const entry of planned) {
      try {
        deleteCache(options.repository, entry.id);
        results.deleted.push(entry);
        process.stdout.write(
          `deleted ${entry.id} ${entry.key} ${entry.ref} ${formatBytes(entry.sizeInBytes)} (${entry.reason})\n`,
        );
      } catch (error) {
        const message = String(error.stderr || error.message || error).trim().split('\n')[0];
        results.failed.push({ id: entry.id, key: entry.key, error: message });
        process.stdout.write(`failed ${entry.id} ${entry.key}: ${message}\n`);
      }
    }
  }

  const report = {
    repository: options.repository,
    dryRun: options.dryRun,
    listed: caches.length,
    ...totals,
    deferred,
    deleted: results.deleted,
    failed: results.failed,
  };

  if (options.jsonPath) {
    writeFileSync(options.jsonPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  }
  const summary = renderSummary(options, totals, results, caches.length);
  process.stdout.write(summary);
  if (options.summaryPath) {
    writeFileSync(options.summaryPath, summary, { flag: 'a', encoding: 'utf8' });
  }

  if (deferred > 0) {
    process.stdout.write(
      `deferred ${deferred} deletion(s) beyond --max-deletions ${options.maxDeletions}\n`,
    );
  }
  return results.failed.length === 0 ? 0 : 1;
}

const invokedDirectly =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;

if (invokedDirectly) {
  try {
    process.exitCode = main();
  } catch (error) {
    process.stderr.write(`::error::${String(error.message || error)}\n`);
    process.exitCode = 1;
  }
}
