import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Source guard for `specs/333-homepage-page-analysis-findings`.
 *
 * The homepage keeps one H1 and every legitimate section heading. The three
 * "Play & Explore" feature cards sit inside the section headed "Play & Explore",
 * so their titles are H3 like the "Lucky Reveals" card instead of H2 peers of
 * the section heading. Wording, section headings and card styling stay intact.
 */

const read = (relativePath) =>
  readFileSync(join(process.cwd(), relativePath), 'utf8');

const heroSource = read('app/homepage/Hero.js');
const homePageSource = read('app/homepage/HomePage.js');
const staticSectionsSource = read('app/homepage/HomeStaticSections.js');
const faqSource = read('app/homepage/FAQSection.js');
const pageSource = read('app/page.js');
const homepageCss = read('themes/default/homepage.css');
const homepageSources = {
  'app/homepage/Hero.js': heroSource,
  'app/homepage/HomePage.js': homePageSource,
  'app/homepage/HomeStaticSections.js': staticSectionsSource,
  'app/homepage/FAQSection.js': faqSource,
  'app/page.js': pageSource,
};

describe('homepage heading structure', () => {
  it('keeps exactly one H1, owned by the hero welcome panel', () => {
    expect(heroSource).toContain(
      '<h1 className="hero-welcome-title">Lucky Pick Canada</h1>',
    );
    for (const [path, source] of Object.entries(homepageSources)) {
      const h1Count = (source.match(/<h1\b/g) ?? []).length;
      expect(h1Count, `H1 count in ${path}`).toBe(
        path === 'app/homepage/Hero.js' ? 1 : 0,
      );
    }
  });

  it('nests the three Play & Explore card headings as H3 under the section heading', () => {
    const sectionStart = homePageSource.indexOf('<section id="play-explore"');
    const sectionEnd = homePageSource.indexOf('</section>', sectionStart);
    expect(sectionStart).toBeGreaterThan(-1);
    expect(sectionEnd).toBeGreaterThan(sectionStart);
    const playExplore = homePageSource.slice(sectionStart, sectionEnd);

    expect(playExplore).toContain(
      'id="play-explore-heading" title="Play & Explore"',
    );
    expect(playExplore).not.toMatch(/<h2\b|<\/h2>/);
    expect(playExplore).toContain(
      '<h3 className="text-3xl sm:text-4xl font-bold tracking-tight mb-3">LUCK GENERATOR</h3>',
    );
    expect(playExplore).toContain(
      '<h3 className="text-2xl sm:text-3xl font-bold tracking-tight mb-2">Today\'s Lucky Card</h3>',
    );
    expect(playExplore).toContain(
      '<h3 className="text-2xl sm:text-3xl font-bold tracking-tight mb-2">Crystal Ball</h3>',
    );
    expect(playExplore).toContain('<article id="lucky-meter"');
    expect(playExplore).toContain('<article id="daily-card-reveal"');
    expect(playExplore).toContain('<article id="crystal-ball"');
  });

  it('keeps the 13 section and card heading texts with unchanged wording', () => {
    const sectionHeadings = [
      [homePageSource, 'id="play-explore-heading" title="Play & Explore"'],
      [
        staticSectionsSource,
        'id="community-stories-heading" className="text-2xl sm:text-3xl font-bold tracking-tight mb-2">Lucky Community Stories</h2>',
      ],
      [
        homePageSource,
        'id="picks-heading" title="Lucky Reveals — Your Little Touch of Luck"',
      ],
      [
        homePageSource,
        'id="tip-jar-heading" className="homepage-offer-title text-xl sm:text-2xl font-semibold mb-2">Tip Jar — Help Keep the Luck Rolling</h2>',
      ],
      [
        homePageSource,
        'id="community-heading">Keep the good energy moving.</h2>',
      ],
      [
        faqSource,
        "id=\"faq-heading\" style={{ color: 'white', fontSize: '2rem', marginTop: '8px' }}>Frequently Asked Questions</h2>",
      ],
      [
        homePageSource,
        'id="suggestion-box-heading">Suggestion Box — Your Ideas Help Shape What\'s Next</h2>',
      ],
      [staticSectionsSource, '>About the Creator &amp; Our Story</h2>'],
      [pageSource, 'About Lucky Pick Canada\n        </h2>'],
    ];
    for (const [source, heading] of sectionHeadings) {
      expect(source).toContain(heading);
    }

    const cardHeadings = [
      [homePageSource, '>LUCK GENERATOR</h3>'],
      [homePageSource, ">Today's Lucky Card</h3>"],
      [homePageSource, '>Crystal Ball</h3>'],
      [
        homePageSource,
        'className="homepage-offer-title text-xl sm:text-2xl font-semibold mb-2">Lucky Reveals</h3>',
      ],
    ];
    for (const [source, heading] of cardHeadings) {
      expect(source).toContain(heading);
    }

    // Literal H2/H3 tags across the homepage sources: one SectionHeading template
    // (used twice), seven literal H2 section headings and four H3 card headings.
    const h2Tags = Object.values(homepageSources).reduce(
      (total, source) => total + (source.match(/<h2\b/g) ?? []).length,
      0,
    );
    const h3Tags = Object.values(homepageSources).reduce(
      (total, source) => total + (source.match(/<h3\b/g) ?? []).length,
      0,
    );
    expect(h2Tags).toBe(8);
    expect(h3Tags).toBe(4);
    expect((homePageSource.match(/<SectionHeading\b/g) ?? []).length).toBe(2);
  });

  it('keeps every section label reference pointing at its own heading id', () => {
    // SectionHeading forwards its id prop to the rendered H2 element.
    expect(homePageSource).toContain('<h2 id={id}>{title}</h2>');

    let referenceCount = 0;
    for (const [path, source] of Object.entries(homepageSources)) {
      const literalLabels = [...source.matchAll(/aria-labelledby="([^"]+)"/g)];
      const sectionLabels = [
        ...source.matchAll(/<section\b[^>]*\baria-labelledby="([^"]+)"/g),
      ];
      expect(
        literalLabels.length,
        `${path}: every literal aria-labelledby must belong to a section`,
      ).toBe(sectionLabels.length);

      for (const match of sectionLabels) {
        referenceCount += 1;
        const id = match[1];
        const sectionEnd = source.indexOf('</section>', match.index);
        expect(
          sectionEnd,
          `${path}: section labelled by #${id} must close`,
        ).toBeGreaterThan(match.index);
        const section = source.slice(match.index, sectionEnd);
        const ownHeading = new RegExp(
          `<(?:h[1-6]\\b[^>]*|SectionHeading\\b[^>]*)\\bid="${id}"`,
        );
        expect(
          ownHeading.test(section),
          `${path}: section labelled by #${id} must contain its own heading`,
        ).toBe(true);
      }
    }
    expect(referenceCount).toBeGreaterThan(0);
  });

  it('keeps the card heading typography rules for the H3 headings', () => {
    expect(homepageCss).toContain(
      '.homepage-offer h3, .homepage-community-card h2, .homepage-community-card h3, .homepage-offer-title { margin: 0 0 0.5rem 0; color: #fff0bd; line-height: 1.15; font-family: var(--lpc-display); }',
    );
    expect(homepageCss).toContain(
      '.homepage-community-card h2, .homepage-community-card h3 { font-size: clamp(1.5rem, 3vw, 2.25rem); }',
    );
    expect(homepageCss).toContain(
      '.homepage-offer h3, .homepage-community-card h2, .homepage-community-card h3 { font-size: clamp(1.45rem, 7vw, 1.9rem); }',
    );
    expect(homepageCss).toContain(
      '.homepage-experience .homepage-community-card h3,',
    );
  });
});
