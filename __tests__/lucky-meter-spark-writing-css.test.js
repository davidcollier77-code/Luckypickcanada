import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const moduleCss = readFileSync(
  resolve(process.cwd(), 'components/LuckyMeterSkyWriting.module.css'),
  'utf8',
);
const globalCss = readFileSync(resolve(process.cwd(), 'app/globals.css'), 'utf8');

/** Returns the declarations inside one keyframe stop. */
function stop(block, percent) {
  const match = block.match(new RegExp(`${percent}\\s*\\{([^}]*)\\}`));
  return match ? match[1] : '';
}

describe('Spark ink wipe stylesheet', () => {
  it('keeps the approved 300 ms window and curve, but as a directional clip', () => {
    expect(moduleCss).toMatch(
      /\.char\.char\[data-state='revealed'\]\s*\{[^}]*animation:\s*luckyMeterInkWipe 300ms cubic-bezier\(0\.2, 0\.8, 0\.2, 1\)/,
    );
    const block = moduleCss.slice(moduleCss.indexOf('@keyframes luckyMeterInkWipe'));
    expect(stop(block, '0%')).toContain('inset(-0.25em 100% -0.25em 0)');
    // Mid-window the glyph is partially clipped: the front has crossed it, but
    // the right edge is still inside the box.
    expect(stop(block, '60%')).toContain('inset(-0.25em -0.08em -0.25em 0)');
    expect(stop(block, '100%')).toContain('inset(-4em)');
  });

  it('never animates a layout property, so the line cannot move', () => {
    const block = moduleCss.slice(
      moduleCss.indexOf('@keyframes luckyMeterInkWipe'),
      moduleCss.indexOf('@keyframes luckyMeterInkFront'),
    );
    expect(block).not.toMatch(/\b(width|height|margin|padding|top|left|right|display)\s*:/);
    // Only the clip changes; the glyph's arrival is no longer an opacity or
    // transform fade.
    expect(block).not.toMatch(/\b(opacity|transform)\s*:/);
  });

  it('rides a clipped wet edge on the ink front and removes it when resumed', () => {
    expect(moduleCss).toMatch(/\.char\.char\[data-state='revealed'\]::after\s*\{/);
    expect(moduleCss).toMatch(/animation:\s*luckyMeterInkFront 300ms/);
    expect(moduleCss).toMatch(/luckyMeterInkFront/);
    expect(moduleCss).toMatch(/\.char\[data-resumed='true'\]::after\s*\{[^}]*display:\s*none/);
  });

  it('is disabled under reduced motion and leaves the global fade untouched', () => {
    expect(moduleCss).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
    expect(moduleCss).toMatch(/clip-path:\s*none !important/);
    expect(moduleCss).toMatch(/\.char\.char\[data-state='revealed'\]::after\s*\{[^}]*display:\s*none/);
    // The protected global stylesheet still owns the old rule; the override is
    // scoped to the component's module.
    expect(globalCss).toContain('@keyframes luckySkyChar');
    expect(globalCss).toContain(".lucky-sky-writing__char[data-state='revealed']");
    expect(globalCss).not.toContain('luckyMeterInkWipe');
  });
});
