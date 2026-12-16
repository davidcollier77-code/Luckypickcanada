import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  TRANSFER_BEAM,
  beamStreakPose,
  transferBeamPresence,
} from '../app/lib/lucky-meter/transfer-beam';
import {
  ARRIVAL_TIMELINE,
  ARRIVAL_TIMING,
  createArrivalLeaves,
  getArrivalDurationMs,
} from '../app/lib/lucky-meter/arrival-leaves';
import { ARRIVAL_TOTAL_MS } from '../app/lib/lucky-meter/storyboard';

const sceneSource = readFileSync(
  join(process.cwd(), 'app/lib/lucky-meter/meter-scene.js'),
  'utf8',
);
const arrivalCss = readFileSync(
  join(process.cwd(), 'components/LuckyMeterArrival.module.css'),
  'utf8',
);

describe('the illuminated transfer path', () => {
  it('runs with the token, never ahead of it, and yields at the plaque', () => {
    expect(transferBeamPresence(0).visible).toBe(false);
    expect(transferBeamPresence(0.001).visible).toBe(false);
    expect(transferBeamPresence(0.01).visible).toBe(true);

    for (let transfer = 0.01; transfer < 0.99; transfer += 0.01) {
      const presence = transferBeamPresence(transfer);
      // The light's head is the token's own progress, so they cannot separate.
      expect(presence.length).toBeCloseTo(transfer, 6);
      expect(presence.visible).toBe(true);
      expect(presence.core).toBeGreaterThanOrEqual(0);
      expect(presence.core).toBeLessThanOrEqual(TRANSFER_BEAM.coreOpacity);
      expect(presence.glow).toBeLessThan(presence.core + 0.001);
    }

    const middle = transferBeamPresence(0.5);
    expect(middle.core).toBeGreaterThan(0.7);
    expect(middle.head).toBeGreaterThan(0.6);
    // No ghost is left beside the reading once the plaque has the number.
    expect(transferBeamPresence(0.99).core).toBeLessThan(0.02);
    expect(transferBeamPresence(0.996).visible).toBe(false);
    expect(transferBeamPresence(0.996).seated).toBe(true);
  });

  it('draws two ribbons from the number’s own samples and hides them at settle', () => {
    expect(sceneSource).toContain('transferBeamPresence(state.beam)');
    expect(sceneSource).toMatch(/beamRibbonGeometry\(\s*THREE,\s*flightPoints/);
    expect(sceneSource).toContain('setDrawRange(0, indexCount)');
    expect(sceneSource).toContain('TRANSFER_BEAM.glowWidth');
    expect(sceneSource).toContain('TRANSFER_BEAM.coreWidth');
    expect(sceneSource).toMatch(
      /beamPresence\.visible\s*&&\s*beamCore !== null\s*&&\s*beamGlow !== null\s*&&\s*!state\.numberSettled/,
    );
  });

  it('poses the CSS fallback’s streak along the real cup-to-plaque line', () => {
    const pose = beamStreakPose(
      { left: 20, top: 70 },
      { left: 70, top: 60 },
      0.5,
    );
    expect(pose.left).toBe('20%');
    expect(pose.top).toBe('70%');
    const expectedAngle = (Math.atan2(-10 / 0.76, 50) * 180) / Math.PI;
    const match = pose.transform.match(
      /rotate\((-?[\d.]+)deg\) scaleX\(([\d.]+)\)/,
    );
    expect(match).not.toBeNull();
    expect(Number(match[1])).toBeCloseTo(expectedAngle, 2);
    expect(Number(match[2])).toBeCloseTo(0.5, 4);
    expect(pose.opacity).toBeCloseTo(0.9, 6);
    expect(
      beamStreakPose({ left: 20, top: 70 }, { left: 70, top: 60 }, 0).opacity,
    ).toBe(0);
  });
});

describe('one introduction timeline', () => {
  it('derives every duration from the storyboard', () => {
    // There is no assembly phase any more: the pile is already resting when the
    // scene appears, so the hold covers the whole settled moment.
    expect(ARRIVAL_TIMELINE).not.toHaveProperty('assembleMs');
    expect(ARRIVAL_TIMING).not.toHaveProperty('assembleMs');
    expect(ARRIVAL_TIMELINE.holdMs).toBe(ARRIVAL_TIMING.restMs);
    expect(ARRIVAL_TIMELINE.totalMs).toBe(
      ARRIVAL_TIMELINE.holdMs + ARRIVAL_TIMELINE.breezeMs,
    );
    // The instrument, the pile and Start all fit the approved window.
    expect(ARRIVAL_TIMELINE.totalMs + ARRIVAL_TIMELINE.startDelayMs).toBe(
      ARRIVAL_TOTAL_MS,
    );

    const leaves = createArrivalLeaves(() => 0.5, 34, {
      width: 390,
      height: 844,
    });
    expect(getArrivalDurationMs(leaves)).toBeLessThanOrEqual(
      ARRIVAL_TIMELINE.totalMs,
    );
  });

  it('leaves the scene box static and takes only the bloom from that timeline', () => {
    // The readiness gate reveals the complete scene. There is no wheel-first
    // fade, translation or scale entrance on the scene box any more.
    expect(arrivalCss).not.toContain('animation: luckyMeterArrive');
    expect(arrivalCss).not.toContain('@keyframes luckyMeterArrive');
    expect(arrivalCss).not.toContain('62%');
    // The light bloom is the one retained presentation curve: it comes up with
    // the reveal and brightens at 55 percent of the breeze.
    expect(arrivalCss).toContain('@keyframes luckyMeterArrivalBloom');
    expect(arrivalCss).toContain('55%');
    expect(arrivalCss).toContain('var(--meter-arrive-ms');
    expect(arrivalCss).toContain('var(--meter-hold-ms');
    expect(arrivalCss).toContain('var(--meter-breeze-ms');
    expect(arrivalCss).toContain('animation: none');
    expect(arrivalCss).not.toContain('4500ms');
  });
});
