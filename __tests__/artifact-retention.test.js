import { describe, expect, test } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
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
    'public/luckypickcanada-homepage-hero.avif',
    'tests/visual/__screenshots__/desktop/homepage-viewport.png',
  ])('%s remains trackable', (file) => {
    expect(isGitIgnored(file)).toBe(false);
  });

  test.each([
    'test-results/browser-proof/luckypickcanada-desktop-1440x900.png',
    'test-results/lucky-meter-dimensional-20261123/after/desktop.png',
  ])('%s remains ignored as a generated capture destination', (file) => {
    expect(isGitIgnored(file)).toBe(true);
  });

  test('the responsive-composition capture writes into ignored test-results', () => {
    const source = readFileSync(
      resolve(root, 'tests/visual/lucky-meter-responsive-composition.spec.ts'),
      'utf8',
    );
    expect(source).toContain('test-results/lucky-meter-dimensional-20261123');
    expect(source).not.toContain('artifacts/lucky-meter-dimensional-20261123');
  });

  test('the site screenshot utility writes its captures and report into ignored test-results', () => {
    const source = readFileSync(
      resolve(root, 'artifacts/capture-site-screenshots.cjs'),
      'utf8',
    );
    expect(source).toContain("'..', 'test-results', 'browser-proof'");
    expect(source).not.toContain("path.join(__dirname, 'browser-proof')");
  });

  test('the curated Spec 170 before/after screenshots remain present', () => {
    const retained = [
      'artifacts/lucky-meter-cinematic-v2-qa/before/desktop-welcome.png',
      'artifacts/lucky-meter-cinematic-v2-qa/before/desktop-meteor-045.png',
      'artifacts/lucky-meter-cinematic-v2-qa/before/desktop-lightning-045.png',
      'artifacts/lucky-meter-cinematic-v2-qa/before/desktop-fireworks-062.png',
      'artifacts/lucky-meter-cinematic-v2-qa/after-desktop/desktop-welcome.png',
      'artifacts/lucky-meter-cinematic-v2-qa/after-desktop/desktop-meteor-045.png',
      'artifacts/lucky-meter-cinematic-v2-qa/after-desktop/desktop-lightning-045.png',
      'artifacts/lucky-meter-cinematic-v2-qa/after-desktop/desktop-fireworks-062.png',
      'artifacts/lucky-meter-cinematic-v2-qa/after-390/mobile-390-fireworks-062.png',
      'artifacts/lucky-meter-cinematic-v2-qa/after-412/mobile-412-meteor-045.png',
    ];
    for (const file of retained) {
      expect(existsSync(resolve(root, file)), file).toBe(true);
    }
  });

  test('the seasonal before-images point to the byte-identical canonical captures', () => {
    const evidence = readFileSync(
      resolve(root, 'specs/192-lucky-meter-seasonal-cinematic/evidence.md'),
      'utf8',
    );
    for (const file of [
      'artifacts/lucky-meter-premium-resonance-20261118/after/desktop-welcome.png',
      'artifacts/lucky-meter-premium-resonance-20261118/after/desktop-result.png',
      'artifacts/lucky-meter-premium-resonance-20261118/after/mobile-390-welcome.png',
      'artifacts/lucky-meter-premium-resonance-20261118/after/mobile-390-result.png',
    ]) {
      expect(evidence).toContain(file);
      expect(existsSync(resolve(root, file)), file).toBe(true);
    }
  });
});
