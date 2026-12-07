import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_COLOURS } from '../app/lib/lucky-meter/sparks-and-seasonal-colours';
import { METER_LAYOUT } from '../app/lib/lucky-meter/meter-layout';

const colourCss = readFileSync(
  join(process.cwd(), 'components/LuckyMeterColourBar.module.css'),
  'utf8',
);
const numberCss = readFileSync(
  join(process.cwd(), 'components/LuckyMeterNumberPlaque.module.css'),
  'utf8',
);

describe('the Lucky Colour plaque’s readable inlay', () => {
  it('has room for every one of the 48 seasonal names', () => {
    expect(ALL_COLOURS).toHaveLength(48);
    const longest = ALL_COLOURS.reduce(
      (name, colour) => (colour.name.length > name.length ? colour.name : name),
      '',
    );
    expect(longest.length).toBeLessThanOrEqual(18);
    expect(longest).toBe('Prairie Sunflower');
  });

  it('prints the name on its own line above the season, never ellipsised', () => {
    // The name owns one full-width line; the chip and season share the next.
    expect(colourCss).toContain('section.plaque .name');
    expect(colourCss).toContain('section.plaque .meta');
    expect(colourCss).toContain('flex-direction: column');
    expect(colourCss).not.toContain('text-overflow: ellipsis');
    expect(colourCss).not.toContain('overflow: hidden');

    // Phone floors are readable, and the narrowest phones get a pinned size.
    expect(colourCss).toMatch(/font-size:\s*clamp\(9\.5px,\s*2\.8vw,\s*13px\)/);
    expect(colourCss).toContain('@media (max-width: 360px)');
  });

  it('gives the plaque the height the two-line reading needs', () => {
    const bar = METER_LAYOUT.colourBar;
    const caption = 0.13;
    // The reading is 0.25 world units tall at its two-line phone floor.
    const reading = 0.25;
    expect(bar.height).toBeGreaterThanOrEqual(0.4);
    // Caption inside the frame's top half…
    expect(bar.labelY + caption / 2).toBeLessThanOrEqual(bar.height / 2 + 1e-9);
    // …and the reading clear of it, with air above the frame's bottom edge.
    expect(bar.textY + reading / 2).toBeLessThanOrEqual(bar.labelY - caption / 2 + 1e-9);
    expect(bar.textY - reading / 2).toBeGreaterThanOrEqual(-bar.height / 2 - 1e-9);
    // The bowl, stand and spout keep their own geometry.
    expect(METER_LAYOUT.vessel.height).toBeGreaterThan(0);
    expect(METER_LAYOUT.plaque.height).toBe(0.7);
  });
});

describe('the number plaque’s arrival', () => {
  it('lands the value with one pulse and honours reduced motion', () => {
    expect(numberCss).toContain('@keyframes luckyNumberLand');
    expect(numberCss).toMatch(/420ms/);
    expect(numberCss).toContain('@media (prefers-reduced-motion: reduce)');
    expect(numberCss).toContain('animation: none');
  });
});
