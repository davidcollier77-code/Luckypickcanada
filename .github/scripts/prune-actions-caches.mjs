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
 *   stale-pull-request   The entry has not been used for a long time and no
 *                        default-branch equivalent exists. It can only serve a
 *                        pull request that old, so it is retained for the grace
 *                        window and then released. The default branch is never
 *                        pruned by this rule, so the only copy of a live
 *                        configuration is never at risk.
 *
 * "Used" means created or restored: GitHub refreshes `last_accessed_at` on every
 * restore, and the recency guard reads the newer of the two timestamps, so an
 * entry an active run restored minutes ago is never released for being old.
 *
 * One rule applies to `refs/heads/main`: `codeql-trap-*` entries are keyed by the
 * exact commit they analysed, so they can never be restored by a later analysis.
 * The most recently used few are always kept, and the rest are released once they
 * are older than the configured window. Without this, CodeQL's per-commit trap
 * caches alone grow faster than the whole rest of the budget.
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
  // The trap caches used most recently are kept regardless of age.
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

function parseTimestamp(value) {
  if (typeof value !== 'string' || value.length === 0) {
    return null;
  }
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * The last moment the entry was provably in use. GitHub updates
 * `last_accessed_at` whenever a run restores an entry, so a five-week-old entry
 * that a run restored a minute ago is as busy as one just written. A missing
 * access time (older records, or an empty field) falls back to creation; a
 * present but unreadable one is incomplete metadata, and the entry is skipped
 * rather than selected.
 */
function lastUsedAt(cache) {
  const createdAt = parseTimestamp(cache.created_at);
  if (createdAt === null) {
    return null;
  }
  const { last_accessed_at: lastAccessedAt } = cache;
  if (lastAccessedAt === undefined || lastAccessedAt === null || lastAccessedAt === '') {
    return createdAt;
  }
  const accessedAt = parseTimestamp(lastAccessedAt);
  return accessedAt === null ? null : Math.max(createdAt, accessedAt);
}

function describe(cache, reason) {
  return {
    id: cache.id,
    key: cache.key,
    ref: cache.ref,
    reason,
    sizeInBytes: Number.isInteger(cache.size_in_bytes) ? cache.size_in_bytes : 0,
    createdAt: cache.created_at ?? null,
    lastAccessedAt: cache.last_accessed_at ?? null,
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
    const lastUsed = lastUsedAt(cache);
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
      lastUsed !== null;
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
    records.push({ ...cache, ageMs: now - lastUsed });
  }

  const mainIdentities = new Set(
    records.filter((cache) => cache.ref === MAIN_REF).map(cacheIdentity),
  );

  // Newest by the same "used" time the age guard reads, so the floor and the
  // window can never disagree about which trap cache is the more recent one.
  const codeqlOnMain = records
    .filter((cache) => cache.ref === MAIN_REF && CODEQL_TRAP_PATTERN.test(cache.key))
    .sort((a, b) => a.ageMs - b.ageMs);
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
      kept.push(describe(cache, 'recently-used'));
      continue;
    }

    if (cache.ref !== MAIN_REF) {
      const qaKey = isQaCacheKey(cache.key);
      if (qaKey && mainIdentities.has(cacheIdentity(cache))) {
        deletions.push(describe(cache, 'duplicate-of-main'));
        continue;
      }
      if (qaKey && ageDays >= settings.stalePullRequestDays) {
        deletions.push(describe(cache, 'stale-pull-request'));
        continue;
      }
      kept.push(describe(cache, 'not-redundant'));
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

    kept.push(describe(cache, 'protected'));
  }

  // Oldest first, so a bounded batch releases the entries least likely to be used.
  deletions.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  return { deletions, skipped, kept };
}

function sumBytes(entries) {
  return entries.reduce((total, entry) => total + (entry.sizeInBytes ?? 0), 0);
}

/** Totals for the step summary and the hand-off report. */
export function summarizeSelection(selection) {
  const byReason = {};
  for (const entry of selection.deletions) {
    byReason[entry.reason] = (byReason[entry.reason] ?? 0) + 1;
  }
  return {
    deletionCount: selection.deletions.length,
    totalBytes: sumBytes(selection.deletions),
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

/** One line carrying the whole message: `gh` writes its reason to stderr. */
function describeError(error) {
  return (
    String(error?.stderr || error?.message || error)
      .replace(/\s+/g, ' ')
      .trim() || 'unknown error'
  );
}

/**
 * Read every cache page. `--slurp` keeps each page intact, so pagination failures
 * surface as an error instead of a silently short list, and any page that does not
 * carry the expected list aborts the run: an unreadable listing is not evidence
 * that an entry is redundant.
 */
function listCaches(repository) {
  const output = execFileSync(
    'gh',
    ['api', '--paginate', '--slurp', `repos/${repository}/actions/caches?per_page=100`],
    { encoding: 'utf8', maxBuffer: 128 * 1024 * 1024 },
  );
  const parsed = JSON.parse(output);
  const flattened = [];
  for (const page of Array.isArray(parsed) ? parsed : [parsed]) {
    if (!page || !Array.isArray(page.actions_caches)) {
      throw new Error('unexpected caches API response: every page needs an actions_caches list');
    }
    flattened.push(...page.actions_caches);
  }
  return flattened;
}

/** Delete one entry by id. A non-zero exit status is the failure signal. */
function deleteCache(repository, id) {
  execFileSync(
    'gh',
    ['api', '--method', 'DELETE', `repos/${repository}/actions/caches/${id}`],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );
}

/**
 * Every retention window is settable from the command line, so the rules can be
 * tuned per run without editing the script. The mapping is also what keeps
 * unrelated CLI options out of {@link selectPrunableCaches}.
 */
const RETENTION_FLAGS = {
  '--min-age-minutes': 'minAgeMinutes',
  '--stale-pull-request-days': 'stalePullRequestDays',
  '--stale-codeql-trap-days': 'staleCodeqlTrapDays',
  '--codeql-keep-newest': 'codeqlKeepNewest',
};

/**
 * The retention settings parsed from the command line, and nothing else. Passing
 * the whole options object would let an unrelated flag look like a rule setting.
 */
export function retentionOptions(options) {
  const selected = {};
  for (const key of Object.keys(DEFAULT_OPTIONS)) {
    if (options[key] !== undefined) {
      selected[key] = options[key];
    }
  }
  return selected;
}

export function parseArguments(argv) {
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
      default: {
        const retentionKey = Object.hasOwn(RETENTION_FLAGS, argument)
          ? RETENTION_FLAGS[argument]
          : undefined;
        if (retentionKey === undefined) {
          throw new Error(`unknown argument: ${argument}`);
        }
        const value = Number.parseInt(next(), 10);
        if (!Number.isInteger(value) || value < 0) {
          throw new Error(`${argument} must be a non-negative integer`);
        }
        options[retentionKey] = value;
      }
    }
  }
  // Only the characters GitHub allows in an owner and repository name: anything
  // else could change the shape of the API path this value is interpolated into.
  if (
    !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(options.repository) ||
    options.repository.split('/').some((part) => part === '.' || part === '..')
  ) {
    throw new Error('--repository must be given as owner/repo');
  }
  if (!Number.isInteger(options.maxDeletions) || options.maxDeletions < 1) {
    throw new Error('--max-deletions must be a positive integer');
  }
  return options;
}

/** Apply the batch cap, keeping the selection's own oldest-first ordering. */
export function planDeletions(selection, maxDeletions) {
  const planned = selection.deletions.slice(0, maxDeletions);
  return { planned, deferred: selection.deletions.length - planned.length };
}

/**
 * The step summary. Counts and bytes describe what this run released — not what
 * it selected — so a capped batch, a refused deletion or a dry run cannot report
 * storage it did not free.
 */
export function renderSummary({ dryRun, listed, totals, results, plan }) {
  const deletedBytes = sumBytes(results.deleted);
  const plannedBytes = sumBytes(plan.planned);
  const lines = [
    '## QA cache pruning',
    '',
    `- Cache entries listed: ${listed}`,
    `- Selected for deletion: ${totals.deletionCount}`,
    dryRun
      ? `- Would delete: ${plan.planned.length}`
      : `- Deleted: ${results.deleted.length}`,
    dryRun
      ? `- Would reclaim: ${formatBytes(plannedBytes)} (${plannedBytes} bytes)`
      : `- Reclaimed: ${formatBytes(deletedBytes)} (${deletedBytes} bytes)`,
    `- Kept: ${totals.keptCount}`,
    `- Skipped (unreadable metadata): ${totals.skippedCount}`,
  ];
  if (plan.deferred > 0) {
    lines.push(`- Deferred beyond --max-deletions: ${plan.deferred}`);
  }
  lines.push('');
  if (dryRun) {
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
  const selection = selectPrunableCaches(caches, retentionOptions(options), Date.now());
  const totals = summarizeSelection(selection);
  const plan = planDeletions(selection, options.maxDeletions);
  const { planned, deferred } = plan;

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
        // The whole diagnostic, flattened to one line: reducing it to the first
        // line hid whether a refusal was a permission problem or a missing entry.
        const message = describeError(error);
        results.failed.push({ id: entry.id, key: entry.key, error: message });
        process.stdout.write(`failed ${entry.id} ${entry.key}: ${message}\n`);
      }
    }
  }

  // Counts, bytes and the entries themselves are grouped per phase, so no figure
  // appears twice: `selected` covers everything eligible, `planned` the batch
  // after `--max-deletions`, and `deleted` only what GitHub confirmed.
  const report = {
    repository: options.repository,
    dryRun: options.dryRun,
    listed: caches.length,
    byReason: totals.byReason,
    kept: totals.keptCount,
    skipped: totals.skippedCount,
    selected: { count: totals.deletionCount, bytes: totals.totalBytes },
    planned: { count: planned.length, bytes: sumBytes(planned), deferred },
    deleted: {
      count: results.deleted.length,
      bytes: sumBytes(results.deleted),
      entries: results.deleted,
    },
    failed: results.failed,
  };

  // Reporting failures are warnings, not deletion failures: the exit status is
  // reserved for entries GitHub refused, which is the signal the workflow acts on.
  if (options.jsonPath) {
    try {
      writeFileSync(options.jsonPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
    } catch (error) {
      process.stdout.write(
        `::warning::could not write the JSON report: ${describeError(error)}\n`,
      );
    }
  }
  const summary = renderSummary({
    dryRun: options.dryRun,
    listed: caches.length,
    totals,
    results,
    plan,
  });
  process.stdout.write(summary);
  if (options.summaryPath) {
    try {
      writeFileSync(options.summaryPath, summary, { flag: 'a', encoding: 'utf8' });
    } catch (error) {
      process.stdout.write(
        `::warning::could not append to the step summary: ${describeError(error)}\n`,
      );
    }
  }

  if (deferred > 0) {
    // An annotation as well as a summary line: a capped batch must be visible in
    // the run's own output, not only in a file someone has to open.
    process.stdout.write(
      `::warning::deferred ${deferred} deletion(s) beyond --max-deletions ${options.maxDeletions}\n`,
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
