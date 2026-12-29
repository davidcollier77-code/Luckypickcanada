import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Source guard for `specs/341-desktop-hero-welcome-visibility`.
 *
 * The desktop homepage keeps the existing welcome wording, artwork windows and
 * mobile layouts, but arranges the emblem beside the welcome panel in one
 * desktop-only CSS grid media query so the complete introduction is visible
 * in the first viewport without scrolling or shrinking the writing.
 */

const read = (relativePath) =>
  readFileSync(join(process.cwd(), relativePath), 'utf8');

const heroSource = read('app/homepage/Hero.js');
const heroCss = read('themes/default/hero.css');

const DESKTOP_QUERY = '@media (min-width: 1024px)';

/** Returns the content of the first CSS block opened after `header`. */
function blockAfter(css, header) {
  const start = css.indexOf(header);
  if (start === -1) return '';
  const open = css.indexOf('{', start);
  if (open === -1) return '';
  let depth = 0;
  for (let index = open; index < css.length; index += 1) {
    if (css[index] === '{') depth += 1;
    else if (css[index] === '}') {
      depth -= 1;
      if (depth === 0) return css.slice(open + 1, index);
    }
  }
  return '';
}

const desktopCss = blockAfter(heroCss, DESKTOP_QUERY);

describe('Desktop homepage welcome visibility', () => {
  it('scopes every new layout rule to one desktop-only min-width media query', () => {
    expect(desktopCss).not.toBe('');
    expect(heroCss.match(/@media \(min-width: 1024px\)/g) ?? []).toHaveLength(
      1,
    );
    expect(heroCss.match(/@media \(min-width:/g) ?? []).toHaveLength(1);
    expect(desktopCss).not.toContain('max-width');
    expect(heroCss.indexOf(DESKTOP_QUERY)).toBeGreaterThan(
      heroCss.lastIndexOf('@media (max-width:'),
    );
    expect(heroCss).not.toMatch(
      /@media \(max-width: (?!680px\)|620px\)|380px\))/,
    );
  });

  it('does not hide, clip, scale or shrink the welcome writing on desktop', () => {
    for (const forbidden of [
      'font-size',
      'display: none',
      'visibility: hidden',
      'opacity:',
      'overflow: hidden',
      'text-overflow',
      'white-space: nowrap',
      'transform:',
      'clip-path',
    ]) {
      expect(desktopCss).not.toContain(forbidden);
    }
    // The existing welcome typography and panel styling stay defined once in the base rules.
    expect(heroCss).toContain('font-size: clamp(.86rem, 2vw, .95rem);');
    expect(heroCss).toContain('font-size: clamp(1.05rem, 3.3vw, 1.55rem);');
    expect(heroCss).toContain('font-size: clamp(.9rem, 1.5vw, 1rem);');
    expect(heroCss).toContain('border: 1px solid rgba(246, 202, 95, .72);');
  });

  it('places the emblem beside the welcome panel using the existing hero windows', () => {
    expect(desktopCss).toContain('display: grid;');
    expect(desktopCss).toContain('width: min(100%, 88.5rem);');
    expect(desktopCss).toContain(
      'grid-template-columns: minmax(0, 1fr) minmax(0, 40.5rem);',
    );
    expect(desktopCss).toContain(
      'grid-template-rows: 1fr auto auto auto auto 1fr;',
    );
    expect(desktopCss).toContain('align-items: center;');
    expect(desktopCss).toContain('justify-items: center;');
    expect(desktopCss).toMatch(
      /\.hero-art-slice--emblem \{\s*grid-column: 1;\s*grid-row: 1 \/ -1;\s*\}/,
    );
    expect(desktopCss).toMatch(
      /\.hero-art-divider--top,\s*\.hero-welcome,\s*\.hero-art-divider--bottom,\s*\.hero-art-slice--explore \{\s*grid-column: 2;\s*width: 100%;\s*\}/,
    );
    expect(desktopCss).toContain('.hero-art-divider--top { grid-row: 2; }');
    expect(desktopCss).toContain('.hero-welcome { grid-row: 3; }');
    expect(desktopCss).toContain('.hero-art-divider--bottom { grid-row: 4; }');
    expect(desktopCss).toContain('.hero-art-slice--explore { grid-row: 5; }');
  });

  it('keeps the artwork proportions, sources and base/mobile rules untouched', () => {
    // Base column sizing and measured artwork window ratios remain in the stylesheet.
    expect(heroCss).toContain('width: min(100%, 46rem);');
    expect(heroCss).toContain(
      '.hero-art-slice--emblem { aspect-ratio: 1024 / 1090; }',
    );
    expect(heroCss).toContain(
      '.hero-art-slice--divider { aspect-ratio: 1024 / 84; --hero-art-offset: calc(-1222 / 84 * 100%); }',
    );
    expect(heroCss).toContain(
      '.hero-art-slice--explore { aspect-ratio: 1024 / 200; --hero-art-offset: calc(-1306 / 200 * 100%); }',
    );
    // The mobile/tablet breakpoint blocks are still present and unmodified.
    const mobileBlock = blockAfter(heroCss, '@media (max-width: 620px)');
    expect(mobileBlock).toContain(
      '.hero-artwork-column { padding-inline: .35rem; }',
    );
    expect(mobileBlock).toContain(
      '.hero-welcome { padding: .55rem .8rem .6rem; }',
    );
    expect(mobileBlock).toContain(
      '.hero-welcome-copy { font-size: .875rem; line-height: 1.35; }',
    );
    expect(heroCss).not.toMatch(/url\(/);
  });

  it('keeps the existing hero markup, wording and Explore control in place', () => {
    expect(heroSource).toContain(
      '<h1 className="hero-welcome-title">Lucky Pick Canada</h1>',
    );
    expect(heroSource).toContain(
      'A fun, free place to explore what luck means to you.',
    );
    expect(heroSource).toContain(
      'Try the Luck Generator for a daily reading, ask the Crystal Ball a question, and read',
    );
    expect(heroSource).toContain(
      'Lucky Community Stories shared from across Canada.',
    );
    expect(heroSource).toContain('<ExploreLuckButton />');
    expect(heroSource).toContain('hero-gold-shimmer');
    expect(heroSource).toContain('/homepage-hero-lucky-pick-canada.avif');
  });
});
