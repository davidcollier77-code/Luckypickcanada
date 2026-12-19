import { describe, expect, it } from 'vitest';
import {
  EVENT_CUE_LAYERS,
  EVENT_CUE_NAMES,
  EVENT_LIFECYCLE_CUES,
  FIREWORK_CRACKLE_FADE_CUE,
  FIREWORK_CRACKLE_STOP_CUE,
  REVEAL_CUE_SOUNDS,
  SUSTAINED_EVENT_SOUNDS,
  THUNDER_DELAY_MS,
  WILLOW_CRACKLE_FADE_MS,
  getCueLayers,
  getCueLoudness,
  getThunderCue,
  getThunderDelayMs,
  isEventCue,
} from '../app/lib/lucky-meter/event-audio';
import {
  FIREWORK_CRACKLE_FADE_CUE as ENGINE_FADE_CUE,
  FIREWORK_CRACKLE_STOP_CUE as ENGINE_STOP_CUE,
  WILLOW_CRACKLE_FADE_MS as ENGINE_FADE_MS,
} from '../app/lib/lucky-meter/firework-finale';
import { LUCKY_METER_SOUND_SOURCES } from '../app/lib/lucky-meter/audio';
import {
  PERCENTAGE_END_MS,
  PERCENTAGE_START_MS,
} from '../app/lib/lucky-meter/choreography';

const neutral = () => 0.5;

describe('event audio cue map', () => {
  it('maps every engine cue to at least one real sound layer', () => {
    expect(EVENT_CUE_NAMES.length).toBeGreaterThan(0);
    for (const cue of EVENT_CUE_NAMES) {
      const layers = getCueLayers(cue, neutral);
      expect(layers.length).toBeGreaterThan(0);
      for (const layer of layers) {
        expect(typeof layer.sound).toBe('string');
        expect(layer.sound.length).toBeGreaterThan(0);
        expect(layer.rate).toBeGreaterThan(0);
        expect(layer.volume).toBeGreaterThan(0);
        // No layer may be authored above unity: stacked cues must not clip.
        expect(layer.volume).toBeLessThanOrEqual(1);
      }
    }
  });

  it('rejects unknown cues instead of inventing a sound', () => {
    expect(isEventCue('meteor-enter')).toBe(true);
    expect(isEventCue('meteor')).toBe(false);
    expect(isEventCue('thunder-close')).toBe(false);
    expect(isEventCue(undefined)).toBe(false);
    expect(getCueLayers('not-a-cue', neutral)).toEqual([]);
    expect(getCueLayers(undefined, neutral)).toEqual([]);
  });

  it('keeps lightning and firework cues on their own immediate recordings', () => {
    expect(getCueLayers('lightning', neutral)).toEqual([
      { sound: 'impactLightning', rate: 1, volume: 0.78 },
    ]);
    // The recorded thunder strike starts at t=0 and peaks inside the first half
    // second, replacing the old electrical arc.
    expect(LUCKY_METER_SOUND_SOURCES.impactLightning.src).toEqual([
      '/sounds/lucky-meter-lightning-strike.wav',
    ]);
    expect(getCueLayers('firework-burst', neutral)).toEqual([
      { sound: 'fireworkBurst', rate: 1.08, volume: 0.55 },
    ]);
    expect(getCueLayers('firework-burst-silver', neutral)).toEqual([
      { sound: 'fireworkBurstAlt', rate: 1.22, volume: 0.58 },
    ]);
    // The trimmed derivatives keep every burst short and immediate.
    expect(LUCKY_METER_SOUND_SOURCES.fireworkBurst.src).toEqual([
      '/sounds/lucky-meter-firework-burst.wav',
    ]);
    expect(LUCKY_METER_SOUND_SOURCES.fireworkBurstAlt.src).toEqual([
      '/sounds/lucky-meter-silver-burst.wav',
    ]);
  });

  it('gives a regular burst one crisp pop and the finale a deeper layered boom', () => {
    const pop = getCueLayers('firework-burst', neutral);
    const finale = getCueLayers('finale-boom', neutral);

    expect(pop).toHaveLength(1);
    expect(finale.length).toBeGreaterThan(pop.length);
    // The finale carries a genuinely lower-register layer than the pop.
    expect(Math.min(...finale.map((layer) => layer.rate))).toBeLessThan(
      pop[0].rate,
    );
    // ...and is audibly louder in total, without any layer exceeding unity.
    expect(getCueLoudness('finale-boom')).toBeGreaterThan(
      getCueLoudness('firework-burst'),
    );
    expect(getCueLoudness('finale-boom')).toBeGreaterThan(
      getCueLoudness('firework-finale'),
    );
    expect(
      Math.max(...finale.map((layer) => layer.volume)),
    ).toBeLessThanOrEqual(1);
  });

  it('uses the measured finale mix that stays below clipping with the crackle', () => {
    // OfflineAudioContext measurement against the trimmed real recordings:
    // the opening red pop peaks at 0.3476, while finaleBoom 0.82 + slowed burst
    // 0.26 alone peak at 0.7769 and at 0.9245 together with the trimmed
    // willowCrackle at 0.48. The old untrimmed crackle at 0.72 peaked at 1.1591
    // and clipped once its leading silence was removed.
    expect(getCueLayers('finale-boom', neutral)).toEqual([
      { sound: 'finaleBoom', rate: 1, volume: 0.82 },
      { sound: 'fireworkBurst', rate: 0.72, volume: 0.26 },
    ]);
    expect(getCueLayers('firework-willow', neutral)).toEqual([
      { sound: 'willowCrackle', rate: 1, volume: 0.48 },
    ]);
    expect(LUCKY_METER_SOUND_SOURCES.willowCrackle.src).toEqual([
      '/sounds/lucky-meter-willow-crackle.wav',
    ]);
    expect(getCueLayers('firework-burst', neutral)[0].volume).toBeCloseTo(
      0.55,
      5,
    );
    expect(
      getCueLayers('firework-burst-silver', neutral)[0].volume,
    ).toBeCloseTo(0.58, 5);
    // The layered finale remains clearly heavier than any earlier pop in sum.
    const finaleSum = getCueLoudness('finale-boom');
    expect(finaleSum).toBeCloseTo(1.08, 5);
    expect(finaleSum).toBeGreaterThan(getCueLoudness('firework-burst') * 1.8);
    expect(finaleSum).toBeGreaterThan(
      getCueLoudness('firework-burst-silver') * 1.8,
    );
  });

  it('keeps the finale crackle lifecycle markers out of the playable cue map', () => {
    expect(FIREWORK_CRACKLE_FADE_CUE).toBe(ENGINE_FADE_CUE);
    expect(FIREWORK_CRACKLE_STOP_CUE).toBe(ENGINE_STOP_CUE);
    expect(WILLOW_CRACKLE_FADE_MS).toBe(ENGINE_FADE_MS);
    expect(WILLOW_CRACKLE_FADE_MS).toBeGreaterThan(0);
    expect(EVENT_LIFECYCLE_CUES).toEqual([ENGINE_FADE_CUE, ENGINE_STOP_CUE]);
    for (const cue of EVENT_LIFECYCLE_CUES) {
      expect(EVENT_CUE_NAMES).not.toContain(cue);
      expect(isEventCue(cue)).toBe(false);
      expect(getCueLayers(cue, neutral)).toEqual([]);
    }
    // The natural percentage counter cue stays; the chime cues and lifecycle
    // markers do not enter the playable map.
    expect(EVENT_CUE_NAMES).toHaveLength(Object.keys(EVENT_CUE_LAYERS).length);
    expect(EVENT_CUE_NAMES).toHaveLength(24);
    expect(EVENT_CUE_NAMES).toContain('firework-willow');
    expect(EVENT_CUE_NAMES).toContain('finale-boom');
    expect(EVENT_CUE_NAMES).toContain('percentage-motion');
    expect(EVENT_CUE_NAMES).toContain('message-write');
    expect(EVENT_CUE_NAMES).toContain('spark-write');
    for (const cue of [
      'percentage-peak',
      'percentage-trough',
      'percentage-rise',
      'percentage-settle',
      'percentage-land',
      'number-depart',
      'segment-open',
      'dock-arrive',
    ]) {
      expect(EVENT_CUE_NAMES, cue).not.toContain(cue);
      expect(isEventCue(cue), cue).toBe(false);
      expect(getCueLayers(cue, neutral), cue).toEqual([]);
    }
  });

  it('gives wheel, percentage, pour and number distinct reading identities', () => {
    expect(getCueLayers('wheel-start', neutral)).toEqual([
      { sound: 'wheelTurn', rate: 1, volume: 0.44 },
    ]);
    expect(getCueLayers('wheel-stop', neutral)).toEqual([
      { sound: 'wheelStop', rate: 1, volume: 0.46 },
    ]);
    expect(LUCKY_METER_SOUND_SOURCES.wheelTurn.src).toEqual([
      '/sounds/lucky-meter-wheel-turn.wav',
    ]);
    expect(LUCKY_METER_SOUND_SOURCES.wheelStop.src).toEqual([
      '/sounds/lucky-meter-wheel-stop.wav',
    ]);

    // The retired tick and chime keys are gone from the sound set.
    for (const key of ['percentageTick', 'segmentOpen', 'dockChime']) {
      expect(LUCKY_METER_SOUND_SOURCES[key], key).toBeUndefined();
    }
    expect(LUCKY_METER_SOUND_SOURCES.messageWrite.src).toEqual([
      '/sounds/lucky-meter-message-write.wav',
    ]);
    expect(LUCKY_METER_SOUND_SOURCES.sparkWrite.src).toEqual([
      '/sounds/lucky-meter-spark-write.wav',
    ]);

    // The natural slowed-counter cue shares the generation window (no water
    // bed) and settles exactly on 11,300 ms through its envelope and the 60 ms
    // stop slack.
    expect(getCueLayers('percentage-motion', neutral)).toEqual([
      {
        sound: 'percentageMotion',
        rate: 1,
        volume: 0.22,
        fadeInMs: 260,
        fadeOutAtMs: 9040,
        fadeOutMs: 300,
      },
    ]);
    expect(LUCKY_METER_SOUND_SOURCES.percentageMotion.src).toEqual([
      '/sounds/lucky-meter-percentage-counter.wav',
    ]);
    const [motion] = getCueLayers('percentage-motion', neutral);
    expect(PERCENTAGE_START_MS + motion.fadeInMs).toBeLessThan(
      PERCENTAGE_END_MS,
    );
    expect(
      PERCENTAGE_START_MS + motion.fadeOutAtMs + motion.fadeOutMs + 60,
    ).toBe(PERCENTAGE_END_MS);
    expect(motion.volume).toBeGreaterThan(0.18);
    expect(motion.volume).toBeLessThanOrEqual(0.22);

    expect(getCueLayers('colour-pour', neutral)).toEqual([
      { sound: 'colourPour', rate: 1, volume: 0.5 },
    ]);
    expect(getCueLayers('bowl-full', neutral)).toEqual([
      { sound: 'vesselFull', rate: 1, volume: 0.26 },
    ]);
    expect(LUCKY_METER_SOUND_SOURCES.colourPour.src).toEqual([
      '/sounds/lucky-meter-colour-pour.wav',
    ]);
    expect(LUCKY_METER_SOUND_SOURCES.vesselFull.src).toEqual([
      '/sounds/lucky-meter-vessel-full.wav',
    ]);

    expect(getCueLayers('number-reveal', neutral)).toEqual([
      { sound: 'numberArrival', rate: 1, volume: 0.48 },
    ]);
    expect(LUCKY_METER_SOUND_SOURCES.numberArrival.src).toEqual([
      '/sounds/lucky-meter-number-arrival.wav',
    ]);

    // The writing cues use their own real pen/paper recordings.
    expect(getCueLayers('message-write', neutral)).toEqual([
      { sound: 'messageWrite', rate: 1, volume: 0.12 },
    ]);
    expect(getCueLayers('spark-write', neutral)).toEqual([
      { sound: 'sparkWrite', rate: 1, volume: 0.2 },
    ]);

    // None of the reading or writing cues reuses the generic charge, twinkle
    // or sparkle, or the retired chime keys.
    for (const cue of [
      'wheel-start',
      'wheel-stop',
      'percentage-motion',
      'colour-pour',
      'bowl-full',
      'number-reveal',
      'message-write',
      'spark-write',
    ]) {
      const sounds = getCueLayers(cue, neutral).map((layer) => layer.sound);
      expect(sounds, cue).not.toContain('buildup');
      expect(sounds, cue).not.toContain('segmentOpen');
      expect(sounds, cue).not.toContain('percentageTick');
      expect(sounds, cue).not.toContain('dockChime');
      expect(sounds, cue).not.toContain('impactMeteor');
    }
    // Authored layer gains stay inside the reading headroom; the offline mix
    // test measures the actual culmination hierarchy against the recordings.
    const reveal = getCueLayers('number-reveal', neutral);
    const vessel = getCueLayers('bowl-full', neutral);
    const motionLayer = getCueLayers('percentage-motion', neutral)[0];
    expect(reveal[0].volume).toBeLessThanOrEqual(0.5);
    expect(reveal[0].volume).toBeGreaterThan(vessel[0].volume);
    expect(reveal[0].volume).toBeGreaterThan(motionLayer.volume);
    expect(getCueLayers('message-write', neutral)[0].volume).toBeLessThan(
      getCueLayers('colour-pour', neutral)[0].volume,
    );
  });

  it('lists the reading sound keys that cancellation cleanup must stop', () => {
    expect(REVEAL_CUE_SOUNDS).toEqual([
      'wheelTurn',
      'wheelStop',
      'percentageMotion',
      'messageWrite',
      'sparkWrite',
      'colourPour',
      'vesselFull',
      'numberArrival',
    ]);
    expect(Object.isFrozen(REVEAL_CUE_SOUNDS)).toBe(true);
    for (const key of REVEAL_CUE_SOUNDS) {
      expect(LUCKY_METER_SOUND_SOURCES[key]).toBeTruthy();
      expect(SUSTAINED_EVENT_SOUNDS).not.toContain(key);
    }
  });

  it('keeps the finale whistle lower and louder than an opening launch', () => {
    const opening = getCueLayers('firework-launch', neutral)[0];
    const finale = getCueLayers('firework-finale', neutral)[0];
    expect(finale.rate).toBeLessThan(opening.rate);
    expect(finale.volume).toBeGreaterThan(opening.volume);
  });

  it('gives meteors a rush, a sizzle and a burn-out without thunder or lightning', () => {
    const entry = getCueLayers('meteor-enter', neutral);
    const impact = getCueLayers('meteor-impact', neutral);
    const finale = getCueLayers('meteor-finale', neutral);
    const finaleImpact = getCueLayers('meteor-finale-impact', neutral);

    // The pass rushes with the trimmed whoosh and sizzles on top of it.
    expect(entry.map((layer) => layer.sound)).toEqual([
      'impactMeteor',
      'meteorSizzle',
    ]);
    expect(LUCKY_METER_SOUND_SOURCES.impactMeteor.src).toEqual([
      '/sounds/lucky-meter-meteor-whoosh.wav',
    ]);
    expect(LUCKY_METER_SOUND_SOURCES.meteorSizzle.src).toEqual([
      '/sounds/lucky-meter-meteor-sizzle.wav',
    ]);
    // The sizzle is a real burning flyby derivative, never an electrical arc.
    expect(LUCKY_METER_SOUND_SOURCES.impactLightning.src).not.toEqual(
      LUCKY_METER_SOUND_SOURCES.meteorSizzle.src,
    );
    // Burnout is its own short burn thud plus a fading rush, not a lightning
    // strike, cinematic impact or thunder rumble.
    expect(impact[0].sound).toBe('meteorBurn');
    expect(impact.map((layer) => layer.sound)).not.toContain('impactLightning');
    expect(finaleImpact[0].sound).toBe('meteorBurn');
    expect(finaleImpact.map((layer) => layer.sound)).not.toContain(
      'impactLightning',
    );
    expect(LUCKY_METER_SOUND_SOURCES.meteorBurn.src).toEqual([
      '/sounds/lucky-meter-meteor-burn.wav',
    ]);
    expect(LUCKY_METER_SOUND_SOURCES.meteorBurn.src).not.toContain(
      '/sounds/mixkit-meteor.mp3',
    );
    for (const layers of [entry, impact, finale, finaleImpact]) {
      expect(layers.map((layer) => layer.sound)).not.toContain(
        'impactLightning',
      );
      expect(layers.map((layer) => layer.sound)).not.toContain('thunderRumble');
    }
    expect(finale[0].volume).toBeGreaterThan(entry[0].volume);
  });

  it('bounds every thunder with its own fade envelope so strikes stay distinct', () => {
    for (const cue of ['thunder-near', 'thunder-far', 'thunder-finale']) {
      const [layer] = getCueLayers(cue, neutral);
      expect(layer.fadeInMs).toBeGreaterThan(0);
      expect(layer.fadeOutAtMs).toBeGreaterThan(0);
      expect(layer.fadeOutMs).toBeGreaterThan(0);
      expect(layer.volume).toBeLessThanOrEqual(0.32);
    }
    // The finale rumble has fully faded and stopped by the end of the 12 s stage.
    const [finale] = getCueLayers('thunder-finale', neutral);
    expect(finale.fadeOutAtMs + finale.fadeOutMs).toBeLessThanOrEqual(2000);
    expect(getCueLoudness('thunder-near')).toBeGreaterThan(
      getCueLoudness('thunder-far'),
    );
    expect(getCueLoudness('thunder-finale')).toBeGreaterThan(
      getCueLoudness('thunder-near'),
    );
  });

  it('applies only the opt-in jitter and is neutral at random() = 0.5', () => {
    expect(getCueLayers('firework-burst', () => 0)[0].rate).toBeCloseTo(
      1.08 * 0.96,
      6,
    );
    expect(getCueLayers('firework-burst', () => 1)[0].rate).toBeCloseTo(
      1.08 * 1.04,
      6,
    );
    // Cues without jitter ignore the random source entirely.
    expect(getCueLayers('finale-boom', () => 0)).toEqual(
      getCueLayers('finale-boom', () => 1),
    );
  });

  it('lists the sounds that must be faded when the stage ends', () => {
    for (const sound of ['thunderRumble', 'willowCrackle', 'finaleBoom']) {
      expect(SUSTAINED_EVENT_SOUNDS).toContain(sound);
    }
    expect(SUSTAINED_EVENT_SOUNDS).not.toContain('fireworkBurst');
  });
});

describe('thunder timing', () => {
  it('delays distant thunder further than close thunder', () => {
    const far = getThunderDelayMs(0.42);
    const near = getThunderDelayMs(1.55);
    const finale = getThunderDelayMs(1.9, true);

    expect(far).toBeGreaterThan(near);
    expect(near).toBeGreaterThan(0);
    expect(far).toBeLessThanOrEqual(THUNDER_DELAY_MS.far);
    expect(near).toBeGreaterThanOrEqual(THUNDER_DELAY_MS.near);
    expect(finale).toBeLessThan(far);
    // Never instant: the flash must be seen before the sound arrives.
    expect(Math.min(far, near, finale)).toBeGreaterThan(0);
  });

  it('is deterministic and safe for missing or invalid depth', () => {
    expect(getThunderDelayMs(1.2)).toBe(getThunderDelayMs(1.2));
    expect(Number.isFinite(getThunderDelayMs(undefined))).toBe(true);
    expect(Number.isFinite(getThunderDelayMs(-10))).toBe(true);
    expect(getThunderDelayMs(-10)).toBe(THUNDER_DELAY_MS.far);
  });

  it('routes near, far and finale strikes to their own rumble cues', () => {
    expect(getThunderCue(0.45)).toBe('thunder-far');
    expect(getThunderCue(1.4)).toBe('thunder-near');
    expect(getThunderCue(0.45, true)).toBe('thunder-finale');
    expect(getThunderCue(1.9, true)).toBe('thunder-finale');
  });

  it('never stacks thunder on top of a lightning cue', () => {
    expect(EVENT_CUE_LAYERS.lightning.map((layer) => layer.sound)).toEqual([
      'impactLightning',
    ]);
    expect(
      EVENT_CUE_LAYERS['lightning-finale'].map((layer) => layer.sound),
    ).toEqual(['impactLightning']);
    for (const cue of ['lightning', 'lightning-finale']) {
      expect(
        getCueLayers(cue, neutral).every(
          (layer) => layer.delayMs === undefined,
        ),
      ).toBe(true);
    }
  });
});
