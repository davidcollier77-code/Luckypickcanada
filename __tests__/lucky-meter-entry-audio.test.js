import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Entry preparation depth for the Lucky Meter sound set.
 *
 * A capable connection prepares every cue; a constrained tier, Save-Data or a
 * slow connection prepares the opening six plus the finale cue. The cue set,
 * its sources, volumes and playback owner are unchanged.
 */

const howls = vi.hoisted(() => []);
const plan = vi.hoisted(() => ({ current: null }));

vi.mock('../app/lib/adaptive-performance.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    getAdaptivePlan: () => plan.current,
  };
});

vi.mock('howler', () => ({
  Howl: vi.fn().mockImplementation(function MockHowl(options) {
    this.options = options;
    this._state = 'unloaded';
    this._listeners = [];
    this.once = vi.fn((_event, listener) => this._listeners.push(listener));
    this.off = vi.fn();
    this.state = vi.fn(() => this._state);
    this.load = vi.fn(() => {
      this._state = 'loading';
      queueMicrotask(() => {
        this._state = 'loaded';
        for (const listener of this._listeners.splice(0)) listener();
      });
    });
    this.unload = vi.fn();
    this.play = vi.fn(() => 1);
    howls.push(this);
  }),
}));

const CORE = [
  'buildup',
  'segmentOpen',
  'colourPour',
  'dockChime',
  'arrivalWind',
  'arrivalRustle',
];

async function loadAudio() {
  vi.resetModules();
  howls.length = 0;
  return import('../app/lib/lucky-meter/audio');
}

describe('Lucky Meter entry audio scope', () => {
  beforeEach(() => {
    plan.current = {
      tier: 'high',
      prefetch: 'full',
      audioPreload: 'speculative',
      saveData: false,
    };
  });

  afterEach(() => {
    vi.resetModules();
    plan.current = null;
  });

  it('prepares the complete set on a capable connection', async () => {
    const audio = await loadAudio();
    expect(audio.getLuckyMeterEntrySoundKeys()).toEqual(
      audio.LUCKY_METER_SOUND_KEYS,
    );
    expect(audio.getLuckyMeterEntrySoundKeys()).toHaveLength(16);
    expect(audio.getLuckyMeterEntrySoundKeys()).toEqual(
      expect.arrayContaining([
        'impactMeteor',
        'impactLightning',
        'fireworkBurst',
        'thunderRumble',
      ]),
    );
  });

  it('prepares the opening cues and both finale layers when the plan is constrained', async () => {
    const audio = await loadAudio();
    for (const constrained of [
      { tier: 'constrained', prefetch: 'full', audioPreload: 'speculative' },
      { tier: 'high', prefetch: 'none', audioPreload: 'speculative' },
      { tier: 'high', prefetch: 'full', audioPreload: 'intent' },
      {
        tier: 'high',
        prefetch: 'full',
        audioPreload: 'speculative',
        saveData: true,
      },
    ]) {
      plan.current = constrained;
      expect(audio.getLuckyMeterEntrySoundKeys()).toEqual([
        ...CORE,
        'finaleBoom',
        'fireworkBurst',
      ]);
    }
  });

  it('requests only the scoped cues and keeps every source and volume', async () => {
    plan.current = {
      tier: 'constrained',
      prefetch: 'full',
      audioPreload: 'speculative',
    };
    const audio = await loadAudio();
    await audio.prepareLuckyMeterEntryAudio({ trigger: 'entry:homepage-cta' });

    const loaded = howls.filter((howl) => howl.load.mock.calls.length > 0);
    expect(loaded).toHaveLength(8);
    const sources = loaded.map((howl) => howl.options.src[0]);
    expect(sources).toEqual([
      '/freesound_community-starship-rail-gun-charge-35904.mp3',
      '/sounds/crystal-ball-leaf.mp3',
      '/sounds/mixkit-magic-sparkles.mp3',
      '/sounds/chime-sound.mp3',
      '/sounds/lucky-meter-arrival-wind.wav',
      '/sounds/lucky-meter-arrival-rustle.wav',
      '/sounds/lucky-meter-firework-burst.wav',
      '/sounds/lucky-meter-finale-boom.wav',
    ]);
    expect(loaded.every((howl) => howl.options.preload === false)).toBe(true);
  });

  it('keeps route preparation on the opening set', async () => {
    plan.current = {
      tier: 'high',
      prefetch: 'full',
      audioPreload: 'speculative',
    };
    const audio = await loadAudio();
    await audio.prepareLuckyMeterEntryAudio({ trigger: 'route' });

    const loaded = howls.filter((howl) => howl.load.mock.calls.length > 0);
    expect(loaded).toHaveLength(6);
    const sources = loaded.map((howl) => howl.options.src[0]);
    expect(sources).toEqual([
      '/freesound_community-starship-rail-gun-charge-35904.mp3',
      '/sounds/crystal-ball-leaf.mp3',
      '/sounds/mixkit-magic-sparkles.mp3',
      '/sounds/chime-sound.mp3',
      '/sounds/lucky-meter-arrival-wind.wav',
      '/sounds/lucky-meter-arrival-rustle.wav',
    ]);
  });

  it('defers the sound set from hover and focus runs to the committed press', async () => {
    plan.current = {
      tier: 'high',
      prefetch: 'full',
      audioPreload: 'speculative',
    };
    const audio = await loadAudio();

    for (const trigger of ['hover', 'focus-or-press', 'homepage-idle']) {
      const result = await audio.prepareLuckyMeterEntryAudio({ trigger });
      expect(result).toEqual({
        skipped: true,
        reason: 'entry-audio-awaiting-commit',
      });
    }
    expect(
      howls.filter((howl) => howl.load.mock.calls.length > 0),
    ).toHaveLength(0);
  });

  it('keeps the opening set for an on-screen creative experience', async () => {
    plan.current = {
      tier: 'high',
      prefetch: 'full',
      audioPreload: 'speculative',
    };
    const audio = await loadAudio();

    await audio.prepareLuckyMeterEntryAudio({ trigger: 'creative-experience' });
    expect(
      howls.filter((howl) => howl.load.mock.calls.length > 0),
    ).toHaveLength(6);

    // A manual request shares the already-loaded opening set and adds nothing.
    await audio.prepareLuckyMeterEntryAudio({ trigger: 'manual' });
    expect(
      howls.filter((howl) => howl.load.mock.calls.length > 0),
    ).toHaveLength(6);
  });

  it('keeps the Start activation for the event cues', async () => {
    const audio = await loadAudio();
    plan.current = {
      tier: 'constrained',
      prefetch: 'full',
      audioPreload: 'speculative',
    };
    await audio.prepareLuckyMeterAudio({ loadEventCues: true });
    expect(howls).toHaveLength(16);
    expect(howls.every((howl) => howl.load.mock.calls.length > 0)).toBe(true);

    // The entry scope is a real subset: the six event-family cues are left for
    // activation on a constrained device.
    const entryKeys = audio.getLuckyMeterEntrySoundKeys();
    expect(entryKeys.length).toBe(8);
    expect(entryKeys).not.toContain('impactMeteor');
    expect(entryKeys).not.toContain('thunderRumble');
  });
});
