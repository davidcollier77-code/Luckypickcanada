import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Source guard for `specs/339-homepage-seo-metadata-alt`.
 *
 * The homepage publishes one concise, owner-approved description on all four
 * metadata surfaces, and every homepage image has an explicit alternative:
 * meaningful images keep useful text and decorative or repeated artwork keeps
 * `alt=""`. The six empty alternatives reported by Bing are intentional,
 * WCAG-correct markup for decorative or redundant images.
 */

const read = (relativePath) =>
  readFileSync(join(process.cwd(), relativePath), 'utf8');

const APPROVED_DESCRIPTION =
  'Explore daily luck readings, collectible cards, a playful Crystal Ball and Canadian community stories. Entertainment only; no lottery or gambling affiliation.';
const OLD_DESCRIPTION_FRAGMENT =
  'Explore daily lucky picks, collectible cards, playful fortune readings and our interactive Community Map';

const layoutSource = read('app/layout.js');
const skySource = read('app/components/SkyBackdrop.js');
const heroSource = read('app/homepage/Hero.js');
const homePageSource = read('app/homepage/HomePage.js');
const staticSectionsSource = read('app/homepage/HomeStaticSections.js');
const exploreSource = read('app/homepage/ExploreLuckButton.js');

const FEATURE_METADATA_FILES = [
  'app/map/page.js',
  'app/crystal-ball/page.js',
  'app/lucky-meter/page.js',
  'app/reveal/page.tsx',
  'app/lucky-map-of-canada/page.js',
  'app/where-luck-has-been-found-in-canada/page.js',
];

const imgTags = (source) => source.match(/<img\b[^>]*>/g) ?? [];

const featureMetadataBlock = (file) => {
  const source = read(file);
  expect(source, file).not.toContain('siteDescription');
  const start = source.indexOf('export const metadata = {');
  expect(start, `${file} metadata export`).toBeGreaterThan(-1);
  const end = source.indexOf('\n};', start);
  expect(end, `${file} metadata end`).toBeGreaterThan(start);
  return source.slice(start, end);
};

const nestedMetadataBlock = (block, file, name) => {
  const start = block.indexOf(`\n  ${name}: {`);
  expect(start, `${file} ${name} block`).toBeGreaterThan(-1);
  const open = block.indexOf('{', start);
  let depth = 0;
  for (let index = open; index < block.length; index += 1) {
    if (block[index] === '{') depth += 1;
    else if (block[index] === '}') depth -= 1;
    if (depth === 0) return block.slice(open + 1, index);
  }
  throw new Error(`${file} ${name} block is not closed`);
};

describe('homepage description metadata', () => {
  it('publishes the concise approved wording at 158 characters', () => {
    const declaration = layoutSource.match(
      /const siteDescription\s*=\s*\n?\s*'([^']+)';/,
    );

    expect(APPROVED_DESCRIPTION).toHaveLength(158);
    expect(declaration?.[1]).toBe(APPROVED_DESCRIPTION);
    expect(layoutSource).not.toContain(OLD_DESCRIPTION_FRAGMENT);
    expect(layoutSource).not.toContain('Discover Lucky Pick Canada!');
  });

  it('uses one shared constant for all four metadata surfaces', () => {
    expect(layoutSource.match(/const siteDescription\b/g) ?? []).toHaveLength(
      1,
    );
    expect(
      layoutSource.match(/Explore daily luck readings/g) ?? [],
    ).toHaveLength(1);
    expect(
      layoutSource.match(/description:\s*siteDescription/g) ?? [],
    ).toHaveLength(4);

    const metadataStart = layoutSource.indexOf('export const metadata = {');
    const viewportStart = layoutSource.indexOf('export const viewport = {');
    expect(metadataStart).toBeGreaterThan(-1);
    expect(viewportStart).toBeGreaterThan(metadataStart);
    const metadataBlock = layoutSource.slice(metadataStart, viewportStart);

    expect(metadataBlock).toContain('description: siteDescription,');
    expect(metadataBlock).toMatch(
      /openGraph: \{[\s\S]*?description: siteDescription,/,
    );
    expect(metadataBlock).toMatch(
      /twitter: \{[\s\S]*?description: siteDescription,/,
    );
    expect(
      metadataBlock.match(/description:\s*siteDescription/g) ?? [],
    ).toHaveLength(3);

    const websiteSchemaBlock = layoutSource.slice(
      layoutSource.indexOf('const websiteSchema = {'),
      layoutSource.indexOf('return ('),
    );
    expect(websiteSchemaBlock).toMatch(
      /'@type': 'WebSite'[\s\S]*?description: siteDescription,/,
    );
  });

  it('preserves the title, canonical URL, keywords and social image metadata', () => {
    expect(layoutSource).toContain(
      "title: 'Lucky Pick Canada | Daily Lucky Picks, Cards & Stories'",
    );
    expect(layoutSource).toContain(
      "metadataBase: new URL('https://luckypickcanada.ca')",
    );
    expect(layoutSource).toContain("canonical: '/'");
    expect(layoutSource).toContain("url: 'https://luckypickcanada.ca'");

    const keywords = [
      ...(layoutSource
        .match(/keywords:\s*\[([\s\S]*?)\],/)?.[1]
        ?.matchAll(/'([^']+)'/g) ?? []),
    ].map((match) => match[1]);
    expect(keywords).toEqual([
      'luckypickcanada',
      'lucky community stories',
      'luck generator',
      'lucky reveals',
      'fun number picks',
      'canada luck',
      'lucky card',
      'story map',
      'canadian luck',
    ]);
    expect(layoutSource.match(/const socialImage = '([^']+)';/)?.[1]).toBe(
      '/luckypickcanada-home-1200x630.jpg',
    );
    expect(layoutSource).toMatch(
      /const socialImageAlt =\s*'Lucky Pick Canada homepage: the golden maple leaf and four-leaf clover emblem over a Milky Way sky';/,
    );
    expect(layoutSource).toMatch(
      /images:\s*\[\s*\{\s*url: socialImage,\s*width: 1200,\s*height: 630,\s*alt: socialImageAlt,?\s*\},?\s*\],/,
    );
    expect(layoutSource).toMatch(
      /images:\s*\[\s*\{\s*url: socialImage,\s*alt: socialImageAlt,?\s*\}\s*\],/,
    );
    expect(layoutSource).toContain("card: 'summary_large_image'");
    expect(layoutSource).toContain("icon: '/favicon.ico'");
    expect(layoutSource).toContain("apple: '/apple-touch-icon.png'");
  });

  it('keeps feature-page metadata separate from the root constant', () => {
    for (const file of FEATURE_METADATA_FILES) {
      const block = featureMetadataBlock(file);
      const standard = block.match(/\n  description: '([^']+)',/)?.[1];
      expect(standard, `${file} standard description`).toBeTruthy();
      expect(standard, `${file} standard description`).not.toBe(
        APPROVED_DESCRIPTION,
      );

      for (const surface of ['openGraph', 'twitter']) {
        const nested = nestedMetadataBlock(block, file, surface);
        const description = nested.match(/description: '([^']+)'/)?.[1];
        expect(description, `${file} ${surface} description`).toBeTruthy();
        expect(description, `${file} ${surface} description`).not.toBe(
          APPROVED_DESCRIPTION,
        );
      }
    }
  });
});

describe('homepage image alternative text', () => {
  const homepageImageSources = [
    ['app/components/SkyBackdrop.js', skySource],
    ['app/homepage/Hero.js', heroSource],
    ['app/homepage/HomePage.js', homePageSource],
    ['app/homepage/HomeStaticSections.js', staticSectionsSource],
  ];
  const literalImgs = homepageImageSources.flatMap(([path, source]) =>
    imgTags(source).map((tag) => ({ path, tag })),
  );

  it('gives every homepage image an explicit alt attribute', () => {
    expect(literalImgs).toHaveLength(5);
    for (const { path, tag } of literalImgs) {
      expect(tag, `${path} image must declare alt`).toMatch(/\balt=/);
    }
  });

  it('keeps useful alternatives on the meaningful hero emblem and Facebook cover', () => {
    expect(heroSource).toMatch(/function HeroArtwork\(\{ alt = ''/);
    const heroImg = imgTags(heroSource)[0];
    expect(heroImg, 'Hero artwork image').toBeDefined();
    expect(heroImg).toContain('alt={alt}');
    expect(heroSource).toContain(
      'alt="Lucky Pick Canada emblem with a maple leaf and clover set against a starry sky."',
    );
    expect(heroSource.match(/\balt="([^"]+)"/g) ?? []).toEqual([
      'alt="Lucky Pick Canada emblem with a maple leaf and clover set against a starry sky."',
    ]);

    const facebookImg = imgTags(homePageSource).find((tag) =>
      tag.includes('FB_IMG_1785107325979.jpg'),
    );
    expect(facebookImg).toBeDefined();
    expect(facebookImg).toContain(
      'alt="Lucky Pick Canada Community Facebook group cover"',
    );
  });

  it('keeps decorative and repeated artwork at explicit empty alternatives', () => {
    const skyImg = imgTags(skySource)[0];
    expect(skyImg).toContain('alt=""');
    expect(skySource).toContain(
      '<div className="homepage-sky-backdrop" aria-hidden="true">',
    );

    expect(heroSource).toMatch(
      /hero-art-divider--top" aria-hidden="true">\s*<HeroArtwork \/>/,
    );
    expect(heroSource).toMatch(
      /hero-art-divider--bottom" aria-hidden="true">\s*<HeroArtwork \/>/,
    );
    expect(heroSource).toMatch(
      /hero-art-slice--explore[\s\S]*?<HeroArtwork \/>[\s\S]*?<ExploreLuckButton \/>/,
    );
    expect(exploreSource).toContain(
      'aria-label="Explore your luck. Scroll down to the Play and Explore section."',
    );
    expect(exploreSource).toContain(
      '<span className="sr-only">Explore your luck</span>',
    );

    const communityImg = imgTags(staticSectionsSource)[0];
    expect(communityImg).toContain('src="/community-stars-bg.webp"');
    expect(communityImg).toContain('alt=""');
    expect(staticSectionsSource).toMatch(
      /Decorative card backdrop[\s\S]*?<img[^>]*alt=""/,
    );

    const homeImgs = imgTags(homePageSource);
    expect(homeImgs).toHaveLength(2);
    const promoImg = homeImgs.find((tag) => tag.includes('/1784889264858.png'));
    expect(promoImg).toBeDefined();
    expect(promoImg).toContain('alt=""');
  });

  it('matches the six empty alternatives and two meaningful alternatives Bing sees', () => {
    const heroEmptyUsages = (heroSource.match(/<HeroArtwork \/>/g) ?? [])
      .length;
    const heroMeaningfulUsages = (
      heroSource.match(/<HeroArtwork\s+alt="[^"]+"/g) ?? []
    ).length;
    const homeEmptyAlts = imgTags(homePageSource).filter((tag) =>
      tag.includes('alt=""'),
    ).length;

    expect(heroEmptyUsages).toBe(3);
    expect(heroMeaningfulUsages).toBe(1);
    expect(homeEmptyAlts).toBe(1);

    const renderedImageCount =
      1 +
      heroEmptyUsages +
      heroMeaningfulUsages +
      1 +
      imgTags(homePageSource).length;
    const renderedEmptyAltCount = 1 + heroEmptyUsages + 1 + homeEmptyAlts;

    expect(renderedImageCount).toBe(8);
    expect(renderedEmptyAltCount).toBe(6);
  });
});
