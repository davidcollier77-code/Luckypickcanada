import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  DEFAULT_OPTIONS,
  MAIN_REF,
  isQaCacheKey,
  parseArguments,
  planDeletions,
  renderSummary,
  retentionOptions,
  selectPrunableCaches,
  summarizeSelection,
} from '../.github/scripts/prune-actions-caches.mjs';

/**
 * Guards `specs/245-actions-cache-optimization`.
 *
 * The pruning rules are executed against real cache records, so the retention
 * decisions — including the ones that must refuse to delete — are verified
 * behaviour rather than pattern matches. The workflow assertions then confirm
 * that those decisions are wired to the only trigger that may write a trusted
 * default-branch cache.
 */

const root = process.cwd();
const seedingWorkflow = readFileSync(
  join(root, '.github', 'workflows', 'cache-seeding.yml'),
  'utf8',
);
const visualWorkflow = readFileSync(
  join(root, '.github', 'workflows', 'visual-qa.yml'),
  'utf8',
);

const NOW = Date.parse('2026-11-30T12:00:00Z');
const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;
const CHROMIUM_KEY = 'playwright-chromium-Linux-1.65.1';
const PNPM_KEY =
  'node-cache-Linux-x64-pnpm-c5d0006296903c3b872758e2c53dbf8970b279257fb2beeb24066a343587199e';

let nextId = 1;

/** A cache record shaped like the Actions caches API response. */
function makeCache({
  id = (nextId += 1),
  key = CHROMIUM_KEY,
  ref = 'refs/pull/101/merge',
  version = 'b11b119d',
  size = 307_000_000,
  ageDays = 3,
  // Defaults to creation, which is what the API reports for an entry that was
  // written and not restored since. `null` models a record with no access time.
  lastAccessedAt,
} = {}) {
  const createdAt = new Date(NOW - ageDays * DAY_MS).toISOString();
  return {
    id,
    key,
    ref,
    version,
    size_in_bytes: size,
    created_at: createdAt,
    last_accessed_at: lastAccessedAt === undefined ? createdAt : lastAccessedAt,
  };
}

function select(caches, options = {}) {
  return selectPrunableCaches(caches, options, NOW);
}

describe('QA cache identity', () => {
  it('recognises only the cache families this repository creates for QA', () => {
    expect(isQaCacheKey(CHROMIUM_KEY)).toBe(true);
    expect(isQaCacheKey(PNPM_KEY)).toBe(true);
    // Created by an earlier CI step, not by the QA jobs.
    expect(isQaCacheKey('setup-uv-2-x86_64-unknown-linux-gnu-ubuntu-26.04-3.14.4')).toBe(false);
    expect(isQaCacheKey('codeql-trap-1-2.27.6-javascript-abc')).toBe(false);
    expect(isQaCacheKey('node-cache-Linux-x64-npm-abc')).toBe(false);
    expect(isQaCacheKey('')).toBe(false);
    expect(isQaCacheKey(undefined)).toBe(false);
  });
});

describe('redundant pull-request copies', () => {
  it('releases a copy whose exact key and version exist on the default branch', () => {
    const main = makeCache({ ref: MAIN_REF, ageDays: 1 });
    const copy = makeCache({ ref: 'refs/pull/101/merge', ageDays: 2 });

    const { deletions, kept } = select([main, copy]);

    expect(deletions).toHaveLength(1);
    expect(deletions[0]).toMatchObject({
      id: copy.id,
      ref: 'refs/pull/101/merge',
      reason: 'duplicate-of-main',
      sizeInBytes: copy.size_in_bytes,
    });
    expect(kept.map((entry) => entry.id)).toEqual([main.id]);
  });

  it('never releases the default-branch entry the copy matched', () => {
    const main = makeCache({ ref: MAIN_REF, ageDays: 3 });
    const { deletions } = select([main]);
    expect(deletions).toEqual([]);
  });

  it('does not treat a matching key with a different version as redundant', () => {
    // The cache service matches on key *and* version, so this entry is not
    // interchangeable with the default branch's copy.
    const main = makeCache({ ref: MAIN_REF, version: 'new-build' });
    const other = makeCache({ ref: 'refs/pull/101/merge', version: 'old-build' });

    const { deletions, kept } = select([main, other]);

    expect(deletions).toEqual([]);
    expect(kept.map((entry) => entry.id)).toContain(other.id);
  });

  it('keeps a pull-request entry that has no default-branch equivalent yet', () => {
    const copy = makeCache({ key: PNPM_KEY, ageDays: 5 });
    const { deletions } = select([copy]);
    expect(deletions).toEqual([]);
  });

  it('releases a pull-request entry older than the retention window', () => {
    const old = makeCache({ key: PNPM_KEY, ageDays: 31 });
    const fresh = makeCache({ key: PNPM_KEY, ageDays: 29 });
    const main = makeCache({ key: 'setup-uv-2-linux', ref: MAIN_REF, ageDays: 2 });

    const { deletions } = select([old, fresh, main]);

    expect(deletions).toHaveLength(1);
    expect(deletions[0]).toMatchObject({ id: old.id, reason: 'stale-pull-request' });
  });

  it('leaves entries untouched while a run might still be using them', () => {
    const main = makeCache({ ref: MAIN_REF, ageDays: 2 });
    const justUsed = makeCache({
      ref: 'refs/pull/102/merge',
      ageDays: 30 / (24 * 60),
    });

    const { deletions } = select([main, justUsed]);
    expect(deletions).toEqual([]);
  });

  it('never prunes a cache family this repository does not create for QA', () => {
    const main = makeCache({ key: 'setup-uv-2-linux', ref: MAIN_REF, ageDays: 2 });
    const copy = makeCache({ key: 'setup-uv-2-linux', ref: 'refs/pull/103/merge', ageDays: 200 });

    const { deletions } = select([main, copy]);
    expect(deletions).toEqual([]);
  });
});

describe('recency guard', () => {
  it('protects an old entry that a run restored inside the window', () => {
    // FR-008 and acceptance scenario 3 protect an entry created *or accessed*
    // inside the window, because an active run may still be holding it.
    const lastAccessedAt = new Date(NOW - 10 * MINUTE_MS).toISOString();
    const oldButActive = makeCache({
      key: PNPM_KEY,
      ref: 'refs/pull/104/merge',
      ageDays: 45,
      lastAccessedAt,
    });

    const { deletions, kept } = select([oldButActive]);

    expect(deletions).toEqual([]);
    expect(kept.map((entry) => entry.id)).toEqual([oldButActive.id]);
    expect(kept[0].lastAccessedAt).toBe(lastAccessedAt);
  });

  it('falls back to creation when the API reports no access time', () => {
    // `null` and an empty field both mean "never restored", not "unreadable".
    const withoutAccessTime = makeCache({
      key: PNPM_KEY,
      ageDays: 2 / 24,
      lastAccessedAt: null,
    });
    const withEmptyAccessTime = makeCache({
      key: PNPM_KEY,
      ageDays: 2 / 24,
      lastAccessedAt: '',
    });

    const { deletions, kept } = select([withoutAccessTime, withEmptyAccessTime]);

    expect(deletions).toEqual([]);
    expect(kept.map((entry) => entry.id)).toEqual([
      withoutAccessTime.id,
      withEmptyAccessTime.id,
    ]);
  });

  it('refuses to guess when an access time is present but unreadable', () => {
    const ambiguous = makeCache({
      key: PNPM_KEY,
      ageDays: 45,
      lastAccessedAt: 'not-a-timestamp',
    });

    const selection = select([ambiguous]);

    expect(selection.deletions).toEqual([]);
    expect(selection.skipped).toEqual([
      expect.objectContaining({ id: ambiguous.id, reason: 'incomplete-metadata' }),
    ]);
  });
});

describe('CodeQL trap caches on the default branch', () => {
  const trap = (ageDays, id) =>
    makeCache({
      id,
      key: `codeql-trap-1-2.27.6-javascript-${String(id).padStart(8, '0')}`,
      ref: MAIN_REF,
      ageDays,
      size: 43_000_000,
    });

  it('keeps the newest trap caches whatever their age', () => {
    const caches = [trap(30, 1), trap(25, 2), trap(20, 3), trap(15, 4), trap(10, 5)];
    const { deletions } = select(caches);
    expect(deletions).toEqual([]);
  });

  it('releases a trap cache for a commit that can no longer be re-analysed', () => {
    const caches = [trap(1, 1), trap(2, 2), trap(3, 3), trap(4, 4), trap(5, 5), trap(9, 6)];
    const { deletions } = select(caches);
    expect(deletions.map((entry) => entry.id)).toEqual([6]);
    expect(deletions[0].reason).toBe('stale-codeql-trap');
  });

  it('keeps the trap caches used most recently, not the ones created most recently', () => {
    // One commit was re-analysed eight days ago after being created thirty days
    // ago; another was created ten days ago and never restored. Both are past the
    // window, so the newest-N floor decides, and it reads the same "used" time as
    // the age guard above.
    const reanalysed = makeCache({
      id: 71,
      key: 'codeql-trap-1-2.27.6-javascript-00000071',
      ref: MAIN_REF,
      ageDays: 30,
      lastAccessedAt: new Date(NOW - 8 * DAY_MS).toISOString(),
      size: 43_000_000,
    });
    const untouched = makeCache({
      id: 72,
      key: 'codeql-trap-1-2.27.6-javascript-00000072',
      ref: MAIN_REF,
      ageDays: 10,
      size: 43_000_000,
    });

    const { deletions, kept } = select([reanalysed, untouched], { codeqlKeepNewest: 1 });

    expect(kept.map((entry) => entry.id)).toEqual([reanalysed.id]);
    expect(deletions.map((entry) => entry.id)).toEqual([untouched.id]);
  });

  it('keeps exactly the newest entries and ages out the rest', () => {
    const caches = [trap(40, 1), trap(30, 2), trap(20, 3), trap(10, 4), trap(8, 5), trap(7, 6)];
    const { deletions } = select(caches, { codeqlKeepNewest: 2 });
    // The two newest (ids 5 and 6) are kept by the floor; the other four are past
    // the window, oldest first. Numeric sort: the default is lexicographic.
    expect(deletions.map((entry) => entry.id).sort((a, b) => a - b)).toEqual([1, 2, 3, 4]);
  });
});

describe('fail-closed behaviour', () => {
  it('refuses to select an entry whose metadata is incomplete', () => {
    const complete = makeCache({ key: PNPM_KEY, ageDays: 400 });
    const withoutVersion = { ...makeCache({ key: PNPM_KEY, ageDays: 400 }) };
    delete withoutVersion.version;
    const withoutId = { ...makeCache({ key: PNPM_KEY, ageDays: 400 }), id: undefined };
    const withoutDate = { ...makeCache({ key: PNPM_KEY }), created_at: 'not-a-date' };

    const selection = select([complete, withoutVersion, withoutId, withoutDate]);

    // Only the fully readable entry is considered, and only it is deleted. A
    // missing version is not proof that an entry is redundant.
    expect(selection.deletions.map((entry) => entry.id)).toEqual([complete.id]);
    expect(selection.skipped).toHaveLength(3);
  });

  it('rejects a non-array cache list instead of deleting on a guess', () => {
    expect(() => selectPrunableCaches(null, {}, NOW)).toThrow(TypeError);
    expect(() => selectPrunableCaches({ actions_caches: [] }, {}, NOW)).toThrow(TypeError);
  });
});

describe('selection summary', () => {
  it('reports counts and reclaimed bytes per reason', () => {
    const main = makeCache({ ref: MAIN_REF, ageDays: 1 });
    const copy = makeCache({ ref: 'refs/pull/101/merge', ageDays: 2, size: 307_000_000 });
    const stale = makeCache({ key: PNPM_KEY, version: 'older', ageDays: 40, size: 280_000_000 });
    const kept = makeCache({ key: PNPM_KEY, ref: MAIN_REF, ageDays: 2 });

    const totals = summarizeSelection(select([main, copy, stale, kept]));

    expect(totals.deletionCount).toBe(2);
    expect(totals.totalBytes).toBe(587_000_000);
    expect(totals.byReason).toEqual({ 'duplicate-of-main': 1, 'stale-pull-request': 1 });
    expect(totals.skippedCount).toBe(0);
  });
});

describe('deletion planning and reporting', () => {
  const entry = (id, sizeInBytes) => ({
    id,
    key: `node-cache-${id}`,
    ref: 'refs/pull/105/merge',
    reason: 'duplicate-of-main',
    sizeInBytes,
    createdAt: new Date(NOW - id * DAY_MS).toISOString(),
    lastAccessedAt: null,
  });

  it('caps the batch without changing the selection order', () => {
    const selection = {
      deletions: [entry(1, 10), entry(2, 20), entry(3, 30)],
      kept: [],
      skipped: [],
    };

    const plan = planDeletions(selection, 2);

    expect(plan.planned.map((candidate) => candidate.id)).toEqual([1, 2]);
    expect(plan.deferred).toBe(1);
  });

  it('reports only the bytes this run freed, and the deferred count', () => {
    const selection = {
      deletions: [entry(1, 307_000_000), entry(2, 280_000_000)],
      kept: [],
      skipped: [],
    };
    const totals = summarizeSelection(selection);
    const plan = planDeletions(selection, 1);

    const summary = renderSummary({
      dryRun: false,
      listed: 2,
      totals,
      results: { deleted: plan.planned, failed: [] },
      plan,
    });

    expect(summary).toContain('- Selected for deletion: 2');
    expect(summary).toContain('- Deleted: 1');
    expect(summary).toContain('Reclaimed: 292.78 MiB (307000000 bytes)');
    expect(summary).toContain('- Deferred beyond --max-deletions: 1');
    // The deferred entry's 280 MB must not be counted as reclaimed.
    expect(summary).not.toContain('559.81 MiB');
  });

  it('reports the plan rather than zero in a dry run', () => {
    const selection = { deletions: [entry(1, 307_000_000)], kept: [], skipped: [] };
    const totals = summarizeSelection(selection);
    const plan = planDeletions(selection, 200);

    const summary = renderSummary({
      dryRun: true,
      listed: 1,
      totals,
      results: { deleted: [], failed: [] },
      plan,
    });

    expect(summary).toContain('- Would delete: 1');
    expect(summary).toContain('Would reclaim: 292.78 MiB');
    expect(summary).not.toContain('- Deleted: 0');
  });

  it('accepts only a repository value that cannot reshape the API path', () => {
    // The workflow passes `github.repository`, which is always `owner/repo`. The
    // guard is here so a hand-run cannot reach a different endpoint.
    expect(parseArguments(['--repository', 'davidcollier77-code/Luckypickcanada']).repository).toBe(
      'davidcollier77-code/Luckypickcanada',
    );
    for (const repository of [
      'owner/repo/../other',
      'owner/repo?ref=main',
      'owner/repo#fragment',
      'owner/..',
      'owner',
      'owner/re po',
      '',
    ]) {
      expect(() => parseArguments(['--repository', repository])).toThrow(
        /--repository must be given as owner\/repo/,
      );
    }
  });

  it('maps every retention flag onto its rule setting', () => {
    const options = parseArguments([
      '--repository',
      'owner/repo',
      '--min-age-minutes',
      '90',
      '--stale-pull-request-days',
      '14',
      '--stale-codeql-trap-days',
      '3',
      '--codeql-keep-newest',
      '2',
    ]);

    expect(retentionOptions(options)).toEqual({
      minAgeMinutes: 90,
      stalePullRequestDays: 14,
      staleCodeqlTrapDays: 3,
      codeqlKeepNewest: 2,
    });
  });

  it('rejects an unknown flag and a retention value that is not a count', () => {
    expect(() => parseArguments(['--repository', 'owner/repo', '--delete-everything'])).toThrow(
      /unknown argument/,
    );
    expect(() =>
      parseArguments(['--repository', 'owner/repo', '--min-age-minutes', 'soon']),
    ).toThrow(/non-negative integer/);
    expect(() => parseArguments(['--repository', 'owner/repo', '--max-deletions', '0'])).toThrow(
      /positive integer/,
    );
  });

  it('forwards only retention settings to the selection rules', () => {
    expect(retentionOptions({ repository: 'owner/repo', dryRun: true, maxDeletions: 5 })).toEqual(
      {},
    );
    expect(retentionOptions({ repository: 'owner/repo', staleCodeqlTrapDays: 3 })).toEqual({
      staleCodeqlTrapDays: 3,
    });
    // Every default is reachable from the command line, so none is silently dropped.
    for (const key of Object.keys(DEFAULT_OPTIONS)) {
      expect(retentionOptions({ [key]: 7 })).toEqual({ [key]: 7 });
    }
  });
});

describe('cache seeding workflow trust boundary', () => {
  /** The `on:` block only, so trigger assertions cannot be satisfied by prose. */
  function triggerBlock(workflow) {
    const start = workflow.indexOf('\non:');
    expect(start).toBeGreaterThan(-1);
    const rest = workflow.slice(start + 1);
    const end = rest.search(/\n[a-z]/);
    return end === -1 ? rest : rest.slice(0, end);
  }

  it('runs only from a trusted main-branch push or a manual dispatch', () => {
    const triggers = triggerBlock(seedingWorkflow);

    expect(triggers).toMatch(/^on:\n/);
    expect(triggers).toContain('  push:\n    branches: [main]');
    expect(triggers).toContain('workflow_dispatch');
    // None of these events may reach a workflow that writes the trusted scope.
    expect(triggers).not.toMatch(/pull_request|pull_request_target|issue_comment|workflow_run|schedule/);
    expect(seedingWorkflow).not.toContain('github.event.pull_request');
  });

  it('writes nothing outside the cache API', () => {
    expect(seedingWorkflow).toMatch(/\npermissions:\n  contents: read\n/);
    // The only elevated job is the pruner, and only for the cache API. Comment
    // lines are allowed between the scope entries.
    const pruneJob = seedingWorkflow.slice(seedingWorkflow.indexOf('  prune:'));
    expect(pruneJob).toMatch(
      /permissions:\n(?: {6}#.*\n)* {6}contents: read\n(?: {6}#.*\n)* {6}actions: write/,
    );
    expect(seedingWorkflow).not.toMatch(/actions: write[\s\S]*?security-events|packages: write/);
  });

  it('refuses to seed or prune from a non-default-branch dispatch', () => {
    // `workflow_dispatch` can target any ref, so the revision guard is explicit.
    const seedJob = seedingWorkflow.slice(
      seedingWorkflow.indexOf('  seed:'),
      seedingWorkflow.indexOf('  prune:'),
    );
    expect(seedJob).toContain("if: github.ref == 'refs/heads/main'");
  });

  it('prunes only after the canonical cache has been seeded', () => {
    const prune = seedingWorkflow.slice(seedingWorkflow.indexOf('  prune:'));
    expect(prune).toContain('needs: seed');
    expect(prune).toContain('node .github/scripts/prune-actions-caches.mjs');
  });
});

describe('canonical cache key parity with the visual QA job', () => {
  it('restores the identical Chromium path and key', () => {
    for (const workflow of [visualWorkflow, seedingWorkflow]) {
      expect(workflow).toContain('path: ~/.cache/ms-playwright');
      expect(workflow).toContain(
        'key: playwright-chromium-${{ runner.os }}-${{ steps.playwright-version.outputs.version }}',
      );
      expect(workflow).toContain('pnpm exec playwright --version');
      expect(workflow).toContain('pnpm exec playwright install --with-deps chromium');
    }
  });

  it('keeps the pnpm store key in setup-node hands in both workflows', () => {
    for (const workflow of [visualWorkflow, seedingWorkflow]) {
      expect(workflow).toContain('cache: pnpm');
      expect(workflow).toContain('cache-dependency-path: pnpm-lock.yaml');
      // pnpm must exist before setup-node resolves its cache. Match the step
      // declarations, not prose in the workflow comments.
      expect(workflow.indexOf('uses: pnpm/action-setup')).toBeLessThan(
        workflow.indexOf('uses: actions/setup-node'),
      );
    }
  });

  it('introduces no partial restore that could hand out a stale browser', () => {
    for (const workflow of [visualWorkflow, seedingWorkflow]) {
      expect(workflow).not.toContain('restore-keys');
    }
  });

  it('keeps the required dependency and browser installation in the seeding job', () => {
    expect(seedingWorkflow).toContain('pnpm install --frozen-lockfile');
    expect(seedingWorkflow).toContain("PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD: '1'");
    // The install must stay unconditional so a partial directory is repaired.
    const install = seedingWorkflow.slice(
      seedingWorkflow.indexOf('- name: Install Chromium with its system dependencies'),
    );
    expect(install.slice(0, install.indexOf('\n\n'))).not.toContain('if:');
  });
});
