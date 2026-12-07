import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  NUMBER_GLYPH_LAYOUT,
  NUMBER_TOKEN,
  NUMBER_TOKEN_NUMERAL_Z,
  NUMBER_TOKEN_PLATE_FRONT_Z,
  numberTokenPresence,
} from '../app/lib/lucky-meter/number-token.js';

const sceneSource = readFileSync(
  join(process.cwd(), 'app/lib/lucky-meter/meter-scene.js'),
  'utf8',
);

describe('number token construction', () => {
  it('places the numeral clearly in front of the plate\'s bevelled front face', () => {
    // An extruded bevel adds its thickness beyond `depth`, which is what buried
    // the glyph in the past: 0.082 sat inside a 0.092 front face.
    expect(NUMBER_TOKEN_PLATE_FRONT_Z).toBe(
      NUMBER_TOKEN.plate.depth + NUMBER_TOKEN.plate.bevel,
    );
    expect(NUMBER_TOKEN_NUMERAL_Z).toBeGreaterThan(NUMBER_TOKEN_PLATE_FRONT_Z);
    expect(NUMBER_TOKEN_NUMERAL_Z - NUMBER_TOKEN_PLATE_FRONT_Z).toBeGreaterThanOrEqual(0.005);
  });

  it('lets the numeral fill the plate rather than hide inside it', () => {
    expect(NUMBER_TOKEN.numeral.size).toBeGreaterThanOrEqual(0.48);
    expect(NUMBER_TOKEN.numeral.size).toBeGreaterThan(NUMBER_TOKEN.plate.height);
    // The glyph itself keeps most of the numeral texture face.
    expect(NUMBER_GLYPH_LAYOUT.maxHeightRatio).toBeGreaterThanOrEqual(0.6);
    expect(NUMBER_GLYPH_LAYOUT.maxWidthRatio).toBeGreaterThanOrEqual(0.7);
  });

  it('builds the plane from the shared constants, not a buried literal', () => {
    expect(sceneSource).toContain('numeralPlane.position.z = NUMBER_TOKEN_NUMERAL_Z;');
    expect(sceneSource).toContain('NUMBER_TOKEN.numeral.size');
    expect(sceneSource).not.toContain('numeralPlane.position.z = 0.082;');
  });
});

describe('number token flight presence', () => {
  it('keeps the numeral opaque and the plate quiet for the whole flight', () => {
    for (let transfer = 0.01; transfer < 0.99; transfer += 0.01) {
      const presence = numberTokenPresence(transfer);
      expect(presence.visible).toBe(true);
      expect(presence.numeralOpacity).toBe(1);
      expect(presence.plateEmissive).toBeLessThanOrEqual(0.33);
      expect(presence.haloOpacity).toBeLessThanOrEqual(0.37);
      // The numeral is always brighter than the plate's own glow.
      expect(presence.plateEmissive).toBeLessThan(presence.numeralOpacity);
    }
  });

  it('seats the flying numeral at the DOM plaque’s size', () => {
    // The numeral flies large, then recedes onto the recess's face over the
    // last tenth of the transfer, so the handoff has no size jump.
    const flying = numberTokenPresence(0.5);
    const seating = numberTokenPresence(0.95);
    const seated = numberTokenPresence(1);
    expect(flying.seat).toBe(0);
    expect(seating.seat).toBeGreaterThan(0);
    expect(seating.scale).toBeLessThan(flying.scale);
    expect(seated.seat).toBe(1);
    expect(seated.scale).toBeCloseTo(1.08 * 0.5, 6);
    expect(seated.trailOpacity).toBe(0);
    expect(seated.glowOpacity).toBe(0.3);
  });

  it('uses the whole transfer window and tapers the trail before the plaque', () => {
    expect(numberTokenPresence(0).visible).toBe(false);
    // The numeral stays seated through the settle so the plaque is never blank
    // between the flight and the DOM value; the scene hides it on the handoff.
    expect(numberTokenPresence(1).visible).toBe(true);
    expect(numberTokenPresence(1).seated).toBe(true);
    expect(numberTokenPresence(0.99).seated).toBe(false);
    expect(numberTokenPresence(0.5).trailOpacity).toBeGreaterThan(0.3);
    expect(numberTokenPresence(0.87).trailOpacity).toBeLessThan(0.02);
    expect(numberTokenPresence(0.99).trailOpacity).toBe(0);
    expect(numberTokenPresence(0.5).scale).toBeGreaterThan(1);
    for (let transfer = 0; transfer <= 1; transfer += 0.05) {
      const presence = numberTokenPresence(transfer);
      expect(Number.isFinite(presence.scale)).toBe(true);
      expect(presence.arc).toBeGreaterThanOrEqual(0);
      expect(presence.arc).toBeLessThanOrEqual(1);
    }
  });
});
