import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Lucky Meter audio delivery and readiness.
 *
 * Constructing the shared Howl set must make no request. Preparation loads the
 * requested cues explicitly and resolves only after each one reports loaded and
 * decoded, which is what lets the readiness hub report a true state. The set,
 * the authored mix and the activation behaviour are unchanged.
 */

const howls = vi.hoisted(() => []);
// Per-test load behaviour: 'load' resolves the cue, 'error' emits a load error,
// 'silent' never settles so the timeout path can be exercised.
const behaviour = vi.hoisted(() => ({ onLoad: () => 'load' }));

vi.mock('howler', () => ({
  Howl: vi.fn().mockImplementation(function MockHowl(options) {
    this.options = options;
    this._state = 'unloaded';
    this._listeners = { load: [], loaderror: [] };
    this.once = vi.fn((event, listener) => {
      (this._listeners[event] ??= []).push(listener);
    });
    this.off = vi.fn((event, listener) => {
      const list = this._listeners[event];
      if (!list) return;
      this._listeners[event] = list.filter((entry) => entry !== listener);
    });
    this._emit = (event, ...args) => {
      const list = this._listeners[event] ?? [];
      this._listeners[event] = [];
      for (const listener of list) listener(...args);
    };
    this.state = vi.fn(() => this._state);
    this.load = vi.fn(() => {
      this._state = 'loading';
      const outcome = behaviour.onLoad(this.options);
      if (outcome === 'load') {
        queueMicrotask(() => {
          this._state = 'loaded';
          this._emit('load');
        });
      } else if (outcome === 'error') {
        queueMicrotask(() => {
          this._state = 'unloaded';
          options.onloaderror?.(1, 'Network error');
          this._emit('loaderror', 1, 'Network error');
        });
      }
    });
    this.unload = vi.fn(() => {
      this._state = 'unloaded';
    });
    this.play = vi.fn(() => 1);
    howls.push(this);
  }),
}));

const CORE_KEYS = [
  'wheelTurn',
  'wheelStop',
  'percentageMotion',
  'messageWrite',
  'sparkWrite',
  'colourPour',
  'vesselFull',
  'numberArrival',
  'arrivalWind',
  'arrivalRustle',
];
const EVENT_KEYS = [
  'impactMeteor',
  'meteorSizzle',
  'meteorBurn',
  'impactLightning',
  'fireworkBurst',
  'fireworkBurstAlt',
  'willowCrackle',
  'fireworkLaunch',
  'finaleBoom',
  'thunderRumble',
];

async function loadAudioModule() {
  vi.resetModules();
  howls.length = 0;
  return import('../app/lib/lucky-meter/audio');
}

function byKey(audio) {
  return Object.fromEntries(
    audio.LUCKY_METER_SOUND_KEYS.map((key, index) => [key, howls[index]]),
  );
}

describe('Lucky Meter audio delivery', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    behaviour.onLoad = () => 'load';
  });

  afterEach(() => {
    vi.resetModules();
  });

  it('keeps the twenty cues, their sources, volumes and the file list', async () => {
    const audio = await loadAudioModule();
    expect(audio.LUCKY_METER_SOUND_KEYS).toEqual([...CORE_KEYS, ...EVENT_KEYS]);
    expect(audio.LUCKY_METER_CORE_SOUND_KEYS).toEqual(CORE_KEYS);
    expect(Object.isFrozen(audio.LUCKY_METER_CORE_SOUND_KEYS)).toBe(true);
    expect(audio.LUCKY_METER_AUDIO_FILES).toEqual([
      '/sounds/lucky-meter-wheel-turn.wav',
      '/sounds/lucky-meter-wheel-stop.wav',
      '/sounds/lucky-meter-percentage-counter.wav',
      '/sounds/lucky-meter-message-write.wav',
      '/sounds/lucky-meter-spark-write.wav',
      '/sounds/lucky-meter-colour-pour.wav',
      '/sounds/lucky-meter-vessel-full.wav',
      '/sounds/lucky-meter-number-arrival.wav',
      '/sounds/lucky-meter-arrival-wind.wav',
      '/sounds/lucky-meter-arrival-rustle.wav',
      '/sounds/lucky-meter-meteor-whoosh.wav',
      '/sounds/lucky-meter-meteor-sizzle.wav',
      '/sounds/lucky-meter-meteor-burn.wav',
      '/sounds/lucky-meter-lightning-strike.wav',
      '/sounds/lucky-meter-firework-burst.wav',
      '/sounds/lucky-meter-silver-burst.wav',
      '/sounds/lucky-meter-willow-crackle.wav',
      '/sounds/mixkit-firework-whistle.mp3',
      '/sounds/lucky-meter-finale-boom.wav',
      '/sounds/lucky-meter-thunder-rumble.wav',
    ]);
    expect(audio.LUCKY_METER_SOUND_KEYS).toHaveLength(20);
    expect(audio.LUCKY_METER_AUDIO_FILES).toHaveLength(20);
    expect(audio.LUCKY_METER_AUDIO_FILES).not.toContain(
      '/sounds/mixkit-meteor.mp3',
    );
    for (const removed of ['percentageTick', 'segmentOpen', 'dockChime']) {
      expect(audio.LUCKY_METER_SOUND_KEYS, removed).not.toContain(removed);
    }

    // Constructing the set must not fetch anything: no cue is eager any more.
    await audio.prepareLuckyMeterAudio({ timeoutMs: 50 }).catch(() => {});
    const set = byKey(audio);
    for (const key of [...CORE_KEYS, ...EVENT_KEYS]) {
      expect(set[key].options.preload, key).toBe(false);
    }
    expect(set.wheelTurn.options.volume).toBe(0.8);
    expect(set.wheelTurn.options.src).toEqual([
      '/sounds/lucky-meter-wheel-turn.wav',
    ]);
    expect(set.percentageMotion.options.src).toEqual([
      '/sounds/lucky-meter-percentage-counter.wav',
    ]);
    expect(set.messageWrite.options.src).toEqual([
      '/sounds/lucky-meter-message-write.wav',
    ]);
    expect(set.sparkWrite.options.src).toEqual([
      '/sounds/lucky-meter-spark-write.wav',
    ]);
    expect(set.colourPour.options.src).toEqual([
      '/sounds/lucky-meter-colour-pour.wav',
    ]);
    expect(set.numberArrival.options.src).toEqual([
      '/sounds/lucky-meter-number-arrival.wav',
    ]);
    expect(set.thunderRumble.options.volume).toBe(0.24);
    expect(set.finaleBoom.options.src).toEqual([
      '/sounds/lucky-meter-finale-boom.wav',
    ]);
    expect(set.arrivalWind.options.src).toEqual([
      '/sounds/lucky-meter-arrival-wind.wav',
    ]);
    expect(set.arrivalRustle.options.src).toEqual([
      '/sounds/lucky-meter-arrival-rustle.wav',
    ]);
    // Meteors and lightning no longer share a recording: the strike is a
    // natural recorded thunder strike, and the meteor cues use the trimmed
    // rush and burn files.
    expect(set.impactLightning.options.src).toEqual([
      '/sounds/lucky-meter-lightning-strike.wav',
    ]);
    expect(set.impactMeteor.options.src).toEqual([
      '/sounds/lucky-meter-meteor-whoosh.wav',
    ]);
    expect(set.meteorSizzle.options.src).toEqual([
      '/sounds/lucky-meter-meteor-sizzle.wav',
    ]);
    expect(set.meteorBurn.options.src).toEqual([
      '/sounds/lucky-meter-meteor-burn.wav',
    ]);
  });

  it('loads only the ten opening cues and resolves after they are loaded', async () => {
    const audio = await loadAudioModule();
    const set = await audio.prepareLuckyMeterAudio();
    expect(set).not.toBeNull();
    expect(howls).toHaveLength(20);

    const set_ = byKey(audio);
    for (const key of CORE_KEYS) {
      expect(set_[key].load, key).toHaveBeenCalledTimes(1);
      expect(set_[key].state(), key).toBe('loaded');
    }
    for (const key of EVENT_KEYS) {
      expect(set_[key].load, key).not.toHaveBeenCalled();
      expect(set_[key].state(), key).toBe('unloaded');
    }

    const readiness = audio.getLuckyMeterAudioReadiness();
    expect(readiness.ready).toBe(true);
    expect(readiness.loaded).toEqual(CORE_KEYS);
    expect(readiness.pending).toEqual([]);
    expect(readiness.failed).toEqual([]);
    expect(
      audio.getLuckyMeterAudioReadiness({ loadEventCues: true }).ready,
    ).toBe(false);
  });

  it('loads every celebration cue only when activation asks for them', async () => {
    const audio = await loadAudioModule();
    await audio.prepareLuckyMeterAudio();

    const set = byKey(audio);
    expect(set.impactMeteor.load).not.toHaveBeenCalled();

    await audio.prepareLuckyMeterAudio({ loadEventCues: true });
    for (const key of EVENT_KEYS) {
      expect(
        set[key].load,
        `${key} should be requested at activation`,
      ).toHaveBeenCalledTimes(1);
      expect(set[key].state(), key).toBe('loaded');
    }
    expect(
      audio.getLuckyMeterAudioReadiness({ loadEventCues: true }).ready,
    ).toBe(true);
    expect(howls).toHaveLength(20);
  });

  it('does not reload a cue on a second preparation', async () => {
    const audio = await loadAudioModule();
    await audio.prepareLuckyMeterAudio();
    await audio.prepareLuckyMeterAudio({ loadEventCues: true });

    const set = byKey(audio);
    await audio.prepareLuckyMeterAudio({ loadEventCues: true });

    expect(howls).toHaveLength(20);
    for (const key of [...CORE_KEYS, ...EVENT_KEYS]) {
      expect(set[key].load, `${key} should load once`).toHaveBeenCalledTimes(1);
    }
  });

  it('rejects an unloadable cue instead of reporting it ready', async () => {
    behaviour.onLoad = (options) =>
      options.src[0].includes('arrival-wind') ? 'error' : 'load';
    const audio = await loadAudioModule();

    await expect(audio.prepareLuckyMeterAudio()).rejects.toThrow(/arrivalWind/);
    const readiness = audio.getLuckyMeterAudioReadiness();
    expect(readiness.ready).toBe(false);
    expect(readiness.failed).toEqual(['arrivalWind']);
    expect(readiness.loaded).toEqual(
      CORE_KEYS.filter((key) => key !== 'arrivalWind'),
    );
  });

  it('reports a failed reading cue and keeps the rest of the opening set usable', async () => {
    behaviour.onLoad = (options) =>
      options.src[0].includes('wheel-turn') ? 'error' : 'load';
    const audio = await loadAudioModule();

    await expect(audio.prepareLuckyMeterAudio()).rejects.toThrow(/wheelTurn/);
    const readiness = audio.getLuckyMeterAudioReadiness();
    expect(readiness.ready).toBe(false);
    expect(readiness.failed).toEqual(['wheelTurn']);
    expect(readiness.loaded).toEqual(
      CORE_KEYS.filter((key) => key !== 'wheelTurn'),
    );
    expect(readiness.errors.wheelTurn).toMatch(/failed to load/);
  });

  it('reports a failed percentage motion cue without blocking the other reading cues', async () => {
    behaviour.onLoad = (options) =>
      options.src[0].includes('percentage-counter') ? 'error' : 'load';
    const audio = await loadAudioModule();

    await expect(audio.prepareLuckyMeterAudio()).rejects.toThrow(
      /percentageMotion/,
    );
    const readiness = audio.getLuckyMeterAudioReadiness();
    expect(readiness.ready).toBe(false);
    expect(readiness.failed).toEqual(['percentageMotion']);
    expect(readiness.loaded).toEqual(
      CORE_KEYS.filter((key) => key !== 'percentageMotion'),
    );
    expect(readiness.errors.percentageMotion).toMatch(/failed to load/);
  });

  it('rejects a cue that never settles instead of waiting forever', async () => {
    behaviour.onLoad = () => 'silent';
    const audio = await loadAudioModule();

    await expect(
      audio.prepareLuckyMeterAudio({ timeoutMs: 20 }),
    ).rejects.toThrow(/did not load/);
    expect(audio.getLuckyMeterAudioReadiness().ready).toBe(false);
  });

  it('creates a fresh set and loads it again after a release', async () => {
    const audio = await loadAudioModule();
    await audio.prepareLuckyMeterAudio();
    audio.releaseLuckyMeterAudio();

    const before = howls.length;
    await audio.prepareLuckyMeterAudio({ loadEventCues: true });
    const recreated = howls.slice(before);

    expect(recreated).toHaveLength(20);
    expect(recreated.every((howl) => howl.options.preload === false)).toBe(
      true,
    );
    expect(recreated.every((howl) => howl.load.mock.calls.length === 1)).toBe(
      true,
    );
  });

  it('tells the readiness hub when the shared set is released', async () => {
    vi.resetModules();
    howls.length = 0;
    const hub = await import('../app/lib/resource-readiness.js');
    const audio = await import('../app/lib/lucky-meter/audio');
    hub.resetResourceReadiness();

    hub.registerExperienceResources({
      id: 'lucky-meter',
      version: 1,
      resources: [
        {
          id: 'lucky-meter-audio',
          kind: 'audio',
          prepare: () => audio.prepareLuckyMeterAudio(),
        },
      ],
    });

    const snapshot = await hub.prepareExperience('lucky-meter');
    expect(snapshot.state).toBe('ready');
    expect(hub.isExperiencePrepared('lucky-meter')).toBe(true);

    audio.releaseLuckyMeterAudio();

    expect(hub.isExperiencePrepared('lucky-meter')).toBe(false);
    expect(hub.getExperienceReadiness('lucky-meter')).toBeNull();
  });
});
