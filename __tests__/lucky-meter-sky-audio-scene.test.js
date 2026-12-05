import { describe, expect, it, vi } from 'vitest';
import {
  clearSkyAudioVariables,
  createSkyAudioScene,
  SKY_AUDIO_VARIABLES,
  writeSkyAudioVariables,
} from '../app/lib/lucky-meter/sky-audio-scene';

const ENVELOPE = { level: 0.5, bass: 0.25, highs: 0.75, transient: 0.1 };

describe('Lucky Meter sky audio scene', () => {
  it('writes four clamped CSS hooks and clears them', () => {
    const element = document.createElement('div');

    expect(
      writeSkyAudioVariables(element, {
        level: -0.3,
        bass: 0.4567,
        highs: 2,
        transient: Number.NaN,
      }),
    ).toBe(true);
    expect(element.style.getPropertyValue(SKY_AUDIO_VARIABLES.level)).toBe('0.000');
    expect(element.style.getPropertyValue(SKY_AUDIO_VARIABLES.bass)).toBe('0.457');
    expect(element.style.getPropertyValue(SKY_AUDIO_VARIABLES.highs)).toBe('1.000');
    expect(element.style.getPropertyValue(SKY_AUDIO_VARIABLES.transient)).toBe('0.000');

    expect(clearSkyAudioVariables(element)).toBe(true);
    for (const variable of Object.values(SKY_AUDIO_VARIABLES)) {
      expect(element.style.getPropertyValue(variable)).toBe('');
    }
  });

  it('does not write or throw without an element', () => {
    expect(writeSkyAudioVariables(null, ENVELOPE)).toBe(false);
    expect(clearSkyAudioVariables(undefined)).toBe(false);
  });

  it('runs one frame loop and disposes it on stop', () => {
    const element = document.createElement('div');
    const scheduled = [];
    const cancelFrame = vi.fn();
    const dispose = vi.fn();
    const update = vi.fn(() => ENVELOPE);
    let nextFrame = 1;

    const scene = createSkyAudioScene({
      element,
      createReactive: () => ({ update, dispose }),
      scheduleFrame: (callback) => {
        scheduled.push(callback);
        return nextFrame++;
      },
      cancelFrame,
    });

    scene.start();
    scene.start();
    expect(scheduled).toHaveLength(1);

    const tick = scheduled.shift();
    tick(16);
    expect(update).toHaveBeenCalledWith(1 / 60);
    expect(element.style.getPropertyValue(SKY_AUDIO_VARIABLES.level)).toBe('0.500');
    expect(element.style.getPropertyValue(SKY_AUDIO_VARIABLES.bass)).toBe('0.250');
    expect(element.style.getPropertyValue(SKY_AUDIO_VARIABLES.highs)).toBe('0.750');
    expect(element.style.getPropertyValue(SKY_AUDIO_VARIABLES.transient)).toBe('0.100');
    expect(scheduled).toHaveLength(1);

    scene.stop();
    scene.stop();
    expect(cancelFrame).toHaveBeenCalledWith(2);
    expect(dispose).toHaveBeenCalledTimes(1);
    for (const variable of Object.values(SKY_AUDIO_VARIABLES)) {
      expect(element.style.getPropertyValue(variable)).toBe('');
    }
  });

  it('rests without a loop under reduced motion', () => {
    const element = document.createElement('div');
    const createReactive = vi.fn();
    const scheduleFrame = vi.fn();

    const scene = createSkyAudioScene({
      element,
      reducedMotion: true,
      createReactive,
      scheduleFrame,
    });

    expect(() => scene.start()).not.toThrow();
    expect(createReactive).not.toHaveBeenCalled();
    expect(scheduleFrame).not.toHaveBeenCalled();
    for (const variable of Object.values(SKY_AUDIO_VARIABLES)) {
      expect(element.style.getPropertyValue(variable)).toBe('');
    }
  });

  it('rests when the existing audio graph is unavailable or throwing', () => {
    const element = document.createElement('div');
    const scheduleFrame = vi.fn();
    const scene = createSkyAudioScene({
      element,
      createReactive: () => {
        throw new Error('audio unavailable');
      },
      scheduleFrame,
    });

    expect(() => scene.start()).not.toThrow();
    expect(scheduleFrame).not.toHaveBeenCalled();
    for (const variable of Object.values(SKY_AUDIO_VARIABLES)) {
      expect(element.style.getPropertyValue(variable)).toBe('');
    }
  });

  it('keeps the resting sky when an envelope update throws', () => {
    const element = document.createElement('div');
    const scheduled = [];
    const scene = createSkyAudioScene({
      element,
      createReactive: () => ({
        update: () => {
          throw new Error('analyser read failed');
        },
      }),
      scheduleFrame: (callback) => {
        scheduled.push(callback);
        return scheduled.length;
      },
    });

    scene.start();
    expect(() => scheduled.shift()(16)).not.toThrow();
    expect(element.style.getPropertyValue(SKY_AUDIO_VARIABLES.level)).toBe('0.000');
    expect(element.style.getPropertyValue(SKY_AUDIO_VARIABLES.highs)).toBe('0.000');
    scene.stop();
  });

  it('scales each property by its tuning before clamping', () => {
    const element = document.createElement('div');

    expect(
      writeSkyAudioVariables(
        element,
        { level: 0.8, bass: 0.8, highs: 0.8, transient: 0.8 },
        { level: 0.5, bass: 0.25, highs: 2, transient: -1 },
      ),
    ).toBe(true);
    expect(element.style.getPropertyValue(SKY_AUDIO_VARIABLES.level)).toBe('0.400');
    expect(element.style.getPropertyValue(SKY_AUDIO_VARIABLES.bass)).toBe('0.200');
    // A tuning is itself clamped to 0…1, so it can only scale a band down.
    expect(element.style.getPropertyValue(SKY_AUDIO_VARIABLES.highs)).toBe('0.800');
    expect(element.style.getPropertyValue(SKY_AUDIO_VARIABLES.transient)).toBe('0.000');

    // An identity tuning is exactly the production response.
    expect(writeSkyAudioVariables(element, ENVELOPE)).toBe(true);
    expect(element.style.getPropertyValue(SKY_AUDIO_VARIABLES.level)).toBe('0.500');
    expect(element.style.getPropertyValue(SKY_AUDIO_VARIABLES.bass)).toBe('0.250');
  });

  it('applies a live tuning patch without restarting the loop', () => {
    const element = document.createElement('div');
    const scheduled = [];
    const createReactive = vi.fn(() => ({
      update: () => ({ level: 0.8, bass: 0.8, highs: 0.8, transient: 0.8 }),
      dispose: vi.fn(),
    }));
    const scene = createSkyAudioScene({
      element,
      createReactive,
      scheduleFrame: (callback) => {
        scheduled.push(callback);
        return scheduled.length;
      },
    });

    scene.start();
    expect(scheduled).toHaveLength(1);

    expect(scene.setTuning({ level: 0.5 })).toMatchObject({
      level: 0.5,
      bass: 1,
      highs: 1,
      transient: 1,
    });
    expect(scheduled).toHaveLength(1);

    scheduled.shift()(16);
    expect(element.style.getPropertyValue(SKY_AUDIO_VARIABLES.level)).toBe('0.400');
    expect(scheduled).toHaveLength(1);
    expect(createReactive).toHaveBeenCalledTimes(1);

    // Clamping and unknown keys keep a slider or an agent safe.
    expect(scene.setTuning({ bass: 9, highs: -2, unknown: 0.5 })).toMatchObject({
      level: 0.5,
      bass: 1,
      highs: 0,
      transient: 1,
    });
    scheduled.shift()(16);
    expect(element.style.getPropertyValue(SKY_AUDIO_VARIABLES.bass)).toBe('0.800');
    expect(element.style.getPropertyValue(SKY_AUDIO_VARIABLES.highs)).toBe('0.000');
  });
});
