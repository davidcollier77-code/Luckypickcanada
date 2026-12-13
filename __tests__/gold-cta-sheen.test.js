import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (file) => readFileSync(path.join(process.cwd(), file), 'utf8');

/**
 * Return a complete CSS block, counting nested braces. A flat search for the
 * next `\n}` stops at the first keyframe stop when a formatter puts each stop's
 * closing brace on its own line, so it cannot prove the whole block.
 */
function cssBlock(source, selector) {
  const start = source.indexOf(selector);
  if (start < 0) throw new Error(`CSS block not found: ${selector}`);
  let depth = 0;
  for (let index = start; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1;
    else if (source[index] === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(start, index + 1);
    }
  }
  throw new Error(`Unclosed CSS block: ${selector}`);
}

const css = read('app/globals.css');
const startButton = read('components/ResonanceButton.tsx');
const meter = read('components/DailyResonance.tsx');

describe('Lucky Meter gold CTA sheen', () => {
  it('moves the sheen with a transform inside a clipped layer', () => {
    expect(css).toContain('.gold-3d-btn.gold-sheen::after {');
    expect(css).toMatch(/\.gold-3d-btn\.gold-sheen::after\s*\{[^}]*animation:\s*none;/);

    expect(css).toContain('.gold-sheen__clip {');
    expect(css).toMatch(/\.gold-sheen__clip\s*\{[^}]*border-radius:\s*inherit;[^}]*overflow:\s*hidden;/);

    expect(css).toContain('.gold-sheen__clip::before {');
    expect(css).toMatch(/\.gold-sheen__clip::before\s*\{[^}]*width:\s*260%;/);
    expect(css).toMatch(/\.gold-sheen__clip::before\s*\{[^}]*transform:\s*translateX\(-98\.4615%\);/);

    const block = cssBlock(css, '@keyframes goldCtaSheenTransform');
    expect(block).toContain('0%, 58% { transform: translateX(-98.4615%); }');
    expect(block).toContain('88%, 100% { transform: translateX(36.9231%); }');
  });

  it('leaves no background-position animation on the new keyframes', () => {
    const block = cssBlock(css, '@keyframes goldCtaSheenTransform');
    expect(block.length).toBeGreaterThan(0);
    expect(block).not.toContain('background-position');
    expect(block).toContain('transform: translateX');
  });

  it('stops and hides the clipped sheen for reduced motion', () => {
    const block = cssBlock(css, '@media (prefers-reduced-motion: reduce) {\n  .gold-3d-btn {');
    expect(block).toMatch(/\.gold-sheen__clip::before\s*\{[^}]*animation:\s*none\s*!important;/);
    expect(block).toMatch(/\.gold-sheen__clip::before\s*\{[^}]*opacity:\s*0;/);
  });

  it('applies the clipped layer to the four Lucky Meter gold controls', () => {
    expect(startButton).toContain('gold-3d-btn gold-sheen');
    expect(startButton).toContain('gold-sheen__clip');

    expect(meter.match(/gold-3d-btn gold-sheen/g)?.length).toBe(3);
    expect(meter.match(/gold-sheen__clip/g)?.length).toBe(3);
  });

  it('keeps the shared background-position sheen for every other gold CTA', () => {
    expect(css).toContain('@keyframes goldCtaSheen {');
    expect(css).toContain('background-position: 160% 0');
    expect(css).toContain('background-position: -60% 0');
  });
});
