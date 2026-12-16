import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { EXPERIENCE_DEFINITIONS } from '../app/lib/resource-readiness-manifest';

const ROOT = process.cwd();
const PAGE = path.join(ROOT, 'components', 'DailyResonance.tsx');
const IMAGES = path.join(ROOT, 'public', 'images');

const WIDE_FILES = [
  'lucky-meter-night-sky-wide.avif',
  'lucky-meter-night-sky-wide.webp',
  'lucky-meter-night-sky-wide-1024w.avif',
  'lucky-meter-night-sky-wide-1024w.webp',
];

function pictureBlock() {
  const source = readFileSync(PAGE, 'utf8');
  const start = source.indexOf('<picture');
  const end = source.indexOf('</picture>');
  if (start < 0 || end < 0)
    throw new Error('Lucky Meter picture block not found');
  return source.slice(start, end + '</picture>'.length);
}

describe('Lucky Meter night-sky delivery', () => {
  it('declares the landscape crop before the portrait sources', () => {
    const block = pictureBlock();
    const wideAvif = block.indexOf(
      '/images/lucky-meter-night-sky-wide.avif 1400w',
    );
    const wideWebp = block.indexOf(
      '/images/lucky-meter-night-sky-wide.webp 1400w',
    );
    const portraitAvif = block.indexOf(
      '/images/lucky-meter-night-sky.avif 1400w',
    );
    const portraitWebp = block.indexOf(
      '/images/lucky-meter-night-sky.webp 1400w',
    );

    expect(wideAvif).toBeGreaterThan(-1);
    expect(wideWebp).toBeGreaterThan(-1);
    expect(portraitAvif).toBeGreaterThan(-1);
    expect(portraitWebp).toBeGreaterThan(-1);
    // Source order is selection order: the art-directed pair must win on desktop.
    expect(wideAvif).toBeLessThan(wideWebp);
    expect(wideWebp).toBeLessThan(portraitAvif);
    expect(portraitAvif).toBeLessThan(portraitWebp);
  });

  it('selects the landscape crop only for wide, landscape viewports', () => {
    const sources = pictureBlock().match(/<source[\s\S]*?\/>/g) ?? [];
    const wide = sources.filter((source) =>
      source.includes('lucky-meter-night-sky-wide'),
    );

    expect(wide).toHaveLength(2);
    for (const source of wide) {
      expect(source).toContain(
        'media="(min-width: 1024px) and (min-aspect-ratio: 1400/975)"',
      );
      expect(source).toContain('sizes="100vw"');
      expect(source).toMatch(
        /lucky-meter-night-sky-wide-1024w\.(?:avif|webp) 1024w/,
      );
      expect(source).toMatch(/lucky-meter-night-sky-wide\.(?:avif|webp) 1400w/);
    }
    expect(wide.some((source) => source.includes('type="image/avif"'))).toBe(
      true,
    );
    expect(wide.some((source) => source.includes('type="image/webp"'))).toBe(
      true,
    );
  });

  it('keeps the portrait set and the approved image attributes', () => {
    const block = pictureBlock();
    expect(block).toContain('/images/lucky-meter-night-sky-640w.avif 640w');
    expect(block).toContain('/images/lucky-meter-night-sky.webp 1400w');
    expect(block).toContain("style={{ objectPosition: 'center 40%' }}");
    expect(block).toContain('loading="eager"');
    expect(block).toContain('fetchPriority="high"');
    expect(block).toContain('sizes="100vw"');
    // The two media sources are the only ones that may carry a media attribute.
    expect(block.match(/media=/g) ?? []).toHaveLength(2);
  });

  it('prepares the same art-directed file as the picture', () => {
    const definition = EXPERIENCE_DEFINITIONS.find((entry) =>
      (entry.resources ?? []).some(
        (resource) => resource.id === 'lucky-meter-sky',
      ),
    );
    expect(definition).toBeDefined();
    const sky = definition.resources.find(
      (resource) => resource.id === 'lucky-meter-sky',
    );
    expect(sky).toBeDefined();
    const media = '(min-width: 1024px) and (min-aspect-ratio: 1400/975)';

    expect(sky.artDirection.media).toBe(media);
    expect(pictureBlock()).toContain(`media="${media}"`);
    expect(sky.artDirection.url).toBe(
      '/images/lucky-meter-night-sky-wide.avif',
    );
    expect(sky.artDirection.sizes).toBe('100vw');
    expect(sky.artDirection.srcset).toEqual([
      { url: '/images/lucky-meter-night-sky-wide-1024w.avif', width: 1024 },
      { url: '/images/lucky-meter-night-sky-wide.avif', width: 1400 },
    ]);
  });

  it('ships the crop as smaller files than the portrait original', () => {
    const portrait = statSync(
      path.join(IMAGES, 'lucky-meter-night-sky.avif'),
    ).size;
    for (const file of WIDE_FILES) {
      const size = statSync(path.join(IMAGES, file)).size;
      expect(size).toBeGreaterThan(0);
      expect(size).toBeLessThan(portrait / 2);
    }
  });
});
