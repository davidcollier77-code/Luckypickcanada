import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const repoRoot = process.cwd();
const packageJson = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8'));
const lockfile = readFileSync(join(repoRoot, 'pnpm-lock.yaml'), 'utf8');

const PATCHED_BY_MAJOR = {
  6: '6.29.1',
  7: '7.30.2',
  8: '8.13.1',
};

function parseVersion(version) {
  const parts = String(version).split('.');

  if (!parts.every((part) => /^\d+$/.test(part))) {
    throw new Error(`Unsupported version "${version}": expected numeric dot-separated segments.`);
  }

  return parts.map(Number);
}

function compareVersions(left, right) {
  const leftParts = parseVersion(left);
  const rightParts = parseVersion(right);

  for (let index = 0; index < Math.max(leftParts.length, rightParts.length); index += 1) {
    const difference = (leftParts[index] ?? 0) - (rightParts[index] ?? 0);
    if (difference !== 0) return difference;
  }

  return 0;
}

function uniqueSorted(values) {
  return [...new Set(values)].sort(compareVersions);
}

function extractTopLevelSection(source, sectionName) {
  const headingPattern = new RegExp('^' + sectionName + ':[ \t]*const packagesSection = extractTopLevelSection(lockfile, 'packages');
const snapshotsSection = extractTopLevelSection(lockfile, 'snapshots');
const packageVersions = [...packagesSection.matchAll(/^  undici@(\d+\.\d+\.\d+):/gm)]
  .map((match) => match[1]);
const snapshotVersions = [...snapshotsSection.matchAll(/^  undici@(\d+\.\d+\.\d+):/gm)]
  .map((match) => match[1]);
const resolvedVersions = [...lockfile.matchAll(/^[ \t]+undici:[ \t]+(\d+\.\d+\.\d+)[ \t]*$/gm)]
  .map((match) => match[1]);

describe('Undici security overrides', () => {
  it('scopes each supported major to its patched release and keeps no global pin', () => {
    const overrides = packageJson.pnpm?.overrides ?? {};

    expect(overrides.undici).toBeUndefined();
    expect(overrides['undici@6']).toBe(PATCHED_BY_MAJOR[6]);
    expect(overrides['undici@7']).toBe(PATCHED_BY_MAJOR[7]);
    expect(overrides['undici@8']).toBe(PATCHED_BY_MAJOR[8]);
  });

  it('enforces the configured patched release for every Undici major in the lockfile graph', () => {
    // pnpm records only packages used by the current dependency graph. A
    // major-scoped override remains required in package.json even when that
    // major has no consumer and therefore has no lockfile snapshot or edge.
    expect(packageVersions.length).toBeGreaterThan(0);
    expect(snapshotVersions.length).toBeGreaterThan(0);
    expect(resolvedVersions.length).toBeGreaterThan(0);

    const snapshotVersionSet = uniqueSorted(snapshotVersions);
    const edgeVersionSet = uniqueSorted(resolvedVersions);
    expect(snapshotVersionSet).toEqual(edgeVersionSet);

    // Validate package metadata as well as the graph's actual snapshots.
    for (const version of uniqueSorted([...packageVersions, ...snapshotVersions])) {
      const major = Number(version.split('.')[0]);
      const patchedVersion = PATCHED_BY_MAJOR[major];

      expect(patchedVersion, \`Unexpected Undici major \${major} (\${version})\`).toBeDefined();
      expect(version, \`Undici \${major}.x must resolve to \${patchedVersion}\`).toBe(patchedVersion);
    }

    expect(lockfile).not.toMatch(/^[ \t]+undici:[ \t]+8\.12\.\d+[ \t]*$/m);
  });

  it('keeps every resolved version at or above its major patched floor', () => {
    const versions = uniqueSorted([...packageVersions, ...snapshotVersions, ...resolvedVersions]);

    // Without this, an unparseable lockfile would make this test pass vacuously.
    expect(versions.length).toBeGreaterThan(0);

    for (const version of versions) {
      const major = Number(version.split('.')[0]);
      const floor = PATCHED_BY_MAJOR[major];

      expect(floor, `Unexpected Undici major ${major} (${version})`).toBeDefined();
      expect(compareVersions(version, floor)).toBeGreaterThanOrEqual(0);
    }
  });
});
, 'gm');
  const headings = [...source.matchAll(headingPattern)];

  if (headings.length !== 1) {
    throw new Error('Expected exactly one top-level ' + sectionName + ': section in pnpm-lock.yaml.');
  }

  const sectionStart = headings[0].index + headings[0][0].length;
  const remaining = source.slice(sectionStart);
  const nextSectionStart = remaining.search(/^[A-Za-z][A-Za-z0-9_-]*:[ \t]*$/m);

  return nextSectionStart === -1 ? remaining : remaining.slice(0, nextSectionStart);
}

const packageVersions = [...lockfile.matchAll(/^  undici@(\d+\.\d+\.\d+):/gm)]
  .map((match) => match[1]);
const resolvedVersions = [...lockfile.matchAll(/^[ \t]+undici:[ \t]+(\d+\.\d+\.\d+)[ \t]*$/gm)]
  .map((match) => match[1]);

describe('Undici security overrides', () => {
  it('scopes each supported major to its patched release and keeps no global pin', () => {
    const overrides = packageJson.pnpm?.overrides ?? {};

    expect(overrides.undici).toBeUndefined();
    expect(overrides['undici@6']).toBe(PATCHED_BY_MAJOR[6]);
    expect(overrides['undici@7']).toBe(PATCHED_BY_MAJOR[7]);
    expect(overrides['undici@8']).toBe(PATCHED_BY_MAJOR[8]);
  });

  it('enforces the configured patched release for every Undici major in the lockfile graph', () => {
    // pnpm records only packages used by the current dependency graph. A
    // major-scoped override remains required in package.json even when that
    // major has no consumer and therefore has no lockfile snapshot or edge.
    expect(packageVersions.length).toBeGreaterThan(0);
    expect(resolvedVersions.length).toBeGreaterThan(0);

    const snapshotVersions = uniqueSorted(packageVersions);
    const edgeVersions = uniqueSorted(resolvedVersions);
    expect(snapshotVersions).toEqual(edgeVersions);

    for (const version of snapshotVersions) {
      const major = Number(version.split('.')[0]);
      const patchedVersion = PATCHED_BY_MAJOR[major];

      expect(patchedVersion, `Unexpected Undici major ${major} (${version})`).toBeDefined();
      expect(version, `Undici ${major}.x must resolve to ${patchedVersion}`).toBe(patchedVersion);
    }

    expect(lockfile).not.toMatch(/^[ \t]+undici:[ \t]+8\.12\.\d+[ \t]*$/m);
  });

  it('keeps every resolved version at or above its major patched floor', () => {
    const versions = uniqueSorted([...packageVersions, ...resolvedVersions]);

    // Without this, an unparseable lockfile would make this test pass vacuously.
    expect(versions.length).toBeGreaterThan(0);

    for (const version of versions) {
      const major = Number(version.split('.')[0]);
      const floor = PATCHED_BY_MAJOR[major];

      expect(floor, `Unexpected Undici major ${major} (${version})`).toBeDefined();
      expect(compareVersions(version, floor)).toBeGreaterThanOrEqual(0);
    }
  });
});
