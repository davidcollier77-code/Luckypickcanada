import { describe, expect, test } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';

const root = process.cwd();

function isGitIgnored(repositoryPath) {
  try {
    execFileSync('git', ['check-ignore', '--no-index', '--quiet', repositoryPath], {
      cwd: root,
      stdio: 'ignore',
    });
    return true;
  } catch (error) {
    if (error.status === 1) return false;
    throw error;
  }
}

/**
 * Generated visual evidence stays out of repository history.
 *
 * The generated-capture rule is enforced in two places: `.gitignore` keeps the
 * destinations untracked, and the capture harnesses default into them. Both are
 * asserted here, because a destination that is trackable silently turns every
 * routine capture run into a commit candidate.
 */
describe('generated visual evidence retention', () => {
  test.each([
    'artifacts/capture.png',
    'artifacts/nested/capture.png',
    'artifacts/nested/capture.jpg',
    'artifacts/nested/capture.jpeg',
    'artifacts/nested/capture.webp',
    'artifacts/nested/capture.avif',
    'artifacts/nested/capture.gif',
    'artifacts/nested/capture.bmp',
  ])('%s is ignored rather than added to repository history', (file) => {
    expect(isGitIgnored(file)).toBe(true);
  });

  test.each([
    'test-results/browser-proof/luckypickcanada-desktop-1440x900.png',
    'test-results/lucky-meter-dimensional-20261123/after/desktop.png',
    'test-results/lucky-meter-reveal-delivery/fade-visual/300ms-025.png',
    'test-results/results.json',
  ])('%s remains ignored as a generated capture destination', (file) => {
    expect(isGitIgnored(file)).toBe(true);
  });

  test.each(['playwright-report/index.html', 'blob-report/report.zip'])(
    '%s is ignored so a local report never becomes repository content',
    (file) => {
      expect(isGitIgnored(file)).toBe(true);
    },
  );

  test.each(['screenshot-after-fix.png', 'before-state.png', 'capture.webm', 'recording.mp4'])(
    '%s is ignored when dropped into the repository root',
    (file) => {
      expect(isGitIgnored(file)).toBe(true);
    },
  );

  test.each([
    'public/homepage-hero-lucky-pick-canada.avif',
    'public/assets/crystal-ball-pedestal.png',
    'tests/visual/__screenshots__/desktop/homepage-viewport.png',
    'tests/visual/__screenshots__/mobile-390/homepage-viewport.png',
  ])('%s remains trackable', (file) => {
    expect(isGitIgnored(file)).toBe(false);
  });

  test('Spec Kit evidence remains tracked, so a curated image is never silently ignored', () => {
    // `specs/` is deliberately not ignored: a feature record may retain a small,
    // referenced evidence set. What must not happen is a capture harness writing
    // there by default, which the assertions below cover.
    expect(
      isGitIgnored('specs/217-lucky-meter-reveal-delivery/evidence/fade-visual/300ms-025.png'),
    ).toBe(false);
  });

  test('the three approved visual regression baselines are present', () => {
    const baselines = [
      'tests/visual/__screenshots__/desktop/homepage-viewport.png',
      'tests/visual/__screenshots__/mobile-390/homepage-viewport.png',
      'tests/visual/__screenshots__/mobile-412/homepage-viewport.png',
    ];
    for (const file of baselines) {
      expect(existsSync(resolve(root, file)), file).toBe(true);
    }
  });

  test('the responsive-composition capture writes into ignored test-results', () => {
    const source = readFileSync(
      resolve(root, 'tests/visual/lucky-meter-responsive-composition.spec.ts'),
      'utf8',
    );
    expect(source).toContain('test-results/lucky-meter-dimensional-20261123');
    expect(source).not.toContain('artifacts/lucky-meter-dimensional-20261123');
  });

  test('the fade benchmark captures into ignored test-results by default', () => {
    const source = readFileSync(
      resolve(root, 'specs/217-lucky-meter-reveal-delivery/evidence/fade-bench.cjs'),
      'utf8',
    );

    // The default destination is an ignored path, not the directory holding the
    // committed measurement JSON. Writing captures beside that JSON is what put
    // 15 full-page mobile PNGs into the feature record.
    expect(source).toContain(
      "path.join('test-results', 'lucky-meter-reveal-delivery', 'fade-visual')",
    );
    expect(source).not.toContain("path.join(path.dirname(outputFile), 'fade-visual')");

    // Permanent evidence stays possible, but only as an explicit opt-in.
    expect(source).toContain('--allow-tracked-target');
  });

  test('the harness refuses a tracked capture target even when run from outside the repository', () => {
    const harness = resolve(
      root,
      'specs/217-lucky-meter-reveal-delivery/evidence/fade-bench.cjs',
    );
    const trackedTarget = resolve(
      root,
      'specs/217-lucky-meter-reveal-delivery/evidence/fade-visual',
    );

    // Running from a directory that is not a worktree with an absolute tracked
    // destination is the case a source-text assertion cannot reach: the guard
    // must judge the target against the repository that contains it, not the
    // process working directory. It exits before Playwright is used, so no
    // browser binary is required.
    let status = 0;
    let stderr = '';
    try {
      execFileSync(
        process.execPath,
        [harness, 'http://127.0.0.1:9/lucky-meter', '--capture', `--shot-dir=${trackedTarget}`],
        { cwd: tmpdir(), encoding: 'utf8', stdio: ['ignore', 'ignore', 'pipe'] },
      );
    } catch (error) {
      status = error.status;
      stderr = String(error.stderr || '');
    }

    expect(status).toBe(2);
    expect(stderr).toContain('Refusing to capture into');
  });
});
