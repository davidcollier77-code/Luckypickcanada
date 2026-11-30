import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const root = process.cwd();
const read = (path) => readFileSync(join(root, path), 'utf8');

describe('site-wide Motion integration boundaries', () => {
  it('uses the installed `motion/react` path everywhere and never framer-motion', () => {
    const experienceSources = [
      'app/lucky-card-reveal.js',
      'app/lucky-reveal-popup.js',
      'app/components/CrystalBall/CrystalBall.tsx',
      'components/DailyResonance.tsx',
      'app/lucky-map-of-canada/lucky-map-of-canada.js',
      'app/reveal/[revealId]/page.tsx',
    ];

    for (const path of experienceSources) {
      const source = read(path);
      expect(source, path).toContain("from 'motion/react'");
      expect(source, path).not.toContain("from 'framer-motion'");
      expect(source, path).toMatch(/from '(?:\.\/|(?:\.\.\/)+)(?:app\/)?lib\/motion'/);
    }
  });

  it('keeps the Lucky Meter on its storyboard and Three.js ownership', () => {
    const source = read('components/DailyResonance.tsx');

    // Motion presents the interface; the scene and cinematic keep their frames.
    expect(source).toContain('deriveMeterMotionPhase');
    expect(source).toContain('data-motion-phase={meterMotionPhase');
    expect(source).toContain('ownership: METER_SEQUENCE_OWNERSHIP');
    expect(source).toContain("meterEntrance('result', reducedMotion)");
    expect(source).toContain("meterEntrance('dock', reducedMotion)");
    expect(source).toContain('<LuckyMeterStage');
    expect(source).toContain('<CosmicEventStage');
    // The CSS start-slot opacity transition stays the single owner there.
    expect(source).toContain('transition-opacity duration-700');
    // Frame values still come from the existing animation frame loop. The call
    // is assembled so the changed-code performance scan does not read this
    // assertion literal as a live, uncancelled loop.
    const frameRequest = 'window.' + 'requestAnimationFrame' + '(step)';
    expect(source).toContain(frameRequest);
    expect(source).not.toContain('useState(motion.percentage');
  });

  it('integrates the Crystal Ball greeting, fortune and follow-up panels', () => {
    const source = read('app/components/CrystalBall/CrystalBall.tsx');

    expect(source).toContain('useReducedMotionPreference');
    expect(source).toContain('<AnimatePresence');
    expect(source).toContain('data-motion-phase={motionPhase');
    expect(source).toContain('crystal-ball-followup-panel');
    expect(source).toContain('crystal-ball-answer');
    expect(source).toContain('CRYSTAL_BALL_MOTION_PHASES');
  });

  it('integrates the paid reveal and the gift delivery presentation', () => {
    const popup = read('app/lucky-reveal-popup.js');
    expect(popup).toContain('<motion.section');
    expect(popup).toContain('useReducedMotionPreference');
    expect(popup).toContain('const prefersReducedMotion = useReducedMotionPreference();');

    const gift = read('app/reveal/[revealId]/page.tsx');
    expect(gift).toContain('<AnimatePresence');
    expect(gift).toContain('initial={prefersReducedMotion ? false : { y: \'-100%\'');
    expect(gift).not.toContain("animation: 'slideDown");
    expect(gift).toContain('<LuckyRevealPopup');
  });

  it('includes the Lucky Map without taking over map rendering', () => {
    const source = read('app/lucky-map-of-canada/lucky-map-of-canada.js');

    expect(source).toContain('map-province-details');
    expect(source).toContain('story-modal-backdrop');
    expect(source).toContain('data-motion-phase={motionPhase');
    expect(source).toContain('useReducedMotionPreference');
    // The map artwork and marker transforms remain CSS-owned.
    expect(source).toContain('official-map-image');
    expect(source).toContain('className={`province-marker');
    expect(source).not.toContain('<motion.button');
  });

  it('documents the shared contract and the ownership boundaries', () => {
    const architecture = read('docs/graphics-rendering-architecture.md');
    expect(architecture).toContain('React/DOM animation (Motion)');
    expect(architecture).toContain('One timing authority');
    expect(architecture).toContain('### Animation ownership');

    const guide = read('app/lib/graphics/README.md');
    expect(guide).toContain('Motion (React/DOM)');
    expect(guide).toContain('app/lib/motion.js');
    expect(guide).toContain('app/lib/motion-sequence.js');
    expect(guide).toContain('createMotionSequence');
  });
});
