import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { faqItems } from '../app/homepage/faq-content';

/**
 * Regression guard for `specs/343-lucky-meter-permanent-naming`.
 *
 * "Lucky Meter" is the single, permanent public name for the /lucky-meter
 * experience. These checks pin every active visitor-facing surface so the
 * experience cannot silently revert to a previous product name. Descriptive
 * wording such as "daily reading", "daily resonance", "Lucky Number" and
 * "Lucky Colour" and the separate Daily Lucky Card generator stay allowed.
 */

const read = (relativePath) =>
  readFileSync(join(process.cwd(), relativePath), 'utf8');

const OLD_PUBLIC_NAMES =
  /Luck Generator|LUCK GENERATOR|Check Luck Generator|luck generator|Daily Resonance Ritual|DAILY RESONANCE RITUAL/;

const OFFICIAL_PAGE_TITLE = 'Lucky Meter | Lucky Pick Canada';
const OFFICIAL_DESCRIPTION =
  'Awaken your Daily Resonance with Lucky Pick Canada. Check your Lucky Meter and reveal your unique digital energy reading.';

const VISITOR_FACING_SOURCES = [
  'app/lucky-meter/page.js',
  'app/lucky-meter/layout.js',
  'app/widget/daily-meter/layout.js',
  'app/layout.js',
  'app/homepage/Hero.js',
  'app/homepage/HomePage.js',
  'app/homepage/faq-content.js',
  'components/AboutSection.tsx',
  'app/about/page.js',
  'app/lucky-meter-client/LuckyMeterClient.js',
  'components/DailyResonance.tsx',
  'components/CosmicBackground.tsx',
];

const meterPage = read('app/lucky-meter/page.js');
const meterLayout = read('app/lucky-meter/layout.js');
const appLayout = read('app/layout.js');
const heroSource = read('app/homepage/Hero.js');
const homePageSource = read('app/homepage/HomePage.js');

describe('Lucky Meter permanent public naming', () => {
  it('uses the official name in the page, Open Graph and Twitter metadata', () => {
    expect(
      meterPage.match(/title: 'Lucky Meter \| Lucky Pick Canada'/g) ?? [],
    ).toHaveLength(3);
    expect(
      meterPage.match(
        /description: 'Awaken your Daily Resonance with Lucky Pick Canada\. Check your Lucky Meter and reveal your unique digital energy reading\.'/g,
      ) ?? [],
    ).toHaveLength(3);
    expect(meterPage).toContain(OFFICIAL_PAGE_TITLE);
    expect(meterPage).toContain(OFFICIAL_DESCRIPTION);
    expect(meterPage).toContain("alternates: { canonical: '/lucky-meter' }");
    expect(meterPage).toContain("url: '/lucky-meter'");
    expect(meterPage).not.toMatch(OLD_PUBLIC_NAMES);

    expect(meterLayout).toContain('title: "Lucky Meter | Lucky Pick Canada"');
    expect(meterLayout).not.toMatch(OLD_PUBLIC_NAMES);
    expect(read('app/widget/daily-meter/layout.js')).toContain(
      'title: "Lucky Meter | Lucky Pick Canada"',
    );
  });

  it('uses Lucky Meter in the navigation, homepage feature and homepage metadata', () => {
    expect(appLayout).toMatch(/href="\/lucky-meter"[^>]*>Lucky Meter</);
    expect(appLayout).not.toMatch(/href="\/lucky-meter"[^>]*>Luck Generator</);
    expect(appLayout).toContain("'lucky meter'");
    expect(appLayout).not.toContain("'luck generator'");

    expect(heroSource).toMatch(
      /href="\/lucky-meter"[\s\S]*?Lucky Meter\s*<\/IntentPrefetchLink>/,
    );
    expect(heroSource).toContain('Try the Lucky Meter for a daily reading');
    expect(heroSource).not.toMatch(OLD_PUBLIC_NAMES);

    expect(homePageSource).toContain(
      '<p className="homepage-offer-kicker">YOUR DAILY READING</p>',
    );
    expect(homePageSource).toContain(
      '<h3 className="text-3xl sm:text-4xl font-bold tracking-tight mb-3">LUCKY METER</h3>',
    );
    expect(homePageSource).toContain(
      "How's your luck looking today? Give the Lucky Meter a try and discover your daily reading.",
    );
    expect(homePageSource).toContain(
      '</span>Check the Lucky Meter <span aria-hidden="true">→</span>',
    );
    expect(homePageSource).toContain("'Opening your Lucky Meter'");
    expect(homePageSource).not.toMatch(OLD_PUBLIC_NAMES);
  });

  it('uses Lucky Meter in the FAQ and keeps the separate Daily Lucky Card generator', () => {
    const text = faqItems
      .map((item) => `${item.question} ${item.answer}`)
      .join('\n');

    expect(text).toContain('What is the Lucky Meter, and how does it work?');
    expect(text).toContain('The Lucky Meter gives you a fun daily reading');
    expect(text).toContain(
      'including the Lucky Meter, Crystal Ball, and Lucky Community Stories',
    );
    expect(text).toContain(
      'Your Daily Lucky Card, Lucky Meter, Crystal Ball fortune',
    );
    expect(text).toContain('experiences like the Lucky Meter and Crystal Ball');
    expect(text).not.toMatch(OLD_PUBLIC_NAMES);
    expect(text).toContain('How does the Daily Lucky Card generator work?');
  });

  it('uses Lucky Meter on the About pages, AboutSection, closing note and reading surfaces', () => {
    const aboutSection = read('components/AboutSection.tsx');
    expect(aboutSection).toContain('interactive Lucky Meter');
    expect(aboutSection).not.toMatch(OLD_PUBLIC_NAMES);

    const aboutPage = read('app/about/page.js');
    expect(aboutPage).toContain('The Lucky Meter, daily cards, numbers');
    expect(aboutPage).toContain('the numbers, the Lucky Meter, the cards');
    expect(aboutPage).not.toMatch(OLD_PUBLIC_NAMES);

    const clientNote = read('app/lucky-meter-client/LuckyMeterClient.js');
    expect(clientNote).toContain(
      'Your Lucky Meter reveals a fresh reading for the day',
    );
    expect(clientNote).not.toMatch(OLD_PUBLIC_NAMES);

    const resonance = read('components/DailyResonance.tsx');
    expect(resonance).toContain('<h1 className="sr-only">Lucky Meter</h1>');
    expect(resonance).toMatch(
      /<p className="mb-4 text-sm tracking-widest text-slate-400 uppercase">\s*Lucky Meter\s*<\/p>/,
    );
    expect(resonance).not.toMatch(OLD_PUBLIC_NAMES);

    expect(read('components/CosmicBackground.tsx')).toContain(
      'aria-label="Lucky Meter interactive dashboard"',
    );
  });

  it('leaves no previous public product name in an active visitor-facing source', () => {
    for (const file of VISITOR_FACING_SOURCES) {
      expect(
        read(file),
        `${file} must not use a previous public product name`,
      ).not.toMatch(OLD_PUBLIC_NAMES);
    }
  });

  it('keeps the existing route, destinations and technical identifiers intact', () => {
    expect(meterPage).toContain("canonical: '/lucky-meter'");
    expect(heroSource).toContain('href="/lucky-meter"');
    expect(homePageSource).toContain('href="/lucky-meter"');
    expect(homePageSource).toContain('beginLuckMeterArrival');
    expect(read('app/lib/resource-readiness-manifest.js')).toContain(
      "id: 'lucky-number-generator'",
    );
    expect(read('app/lib/graphics/experiences.js')).toContain(
      "id: 'lucky-number-generator'",
    );
  });
});
