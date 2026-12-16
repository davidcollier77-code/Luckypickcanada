import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The locally bundled Lucky Meter welcome voice.
 *
 * It is one prerecorded WAV owned by the existing Lucky Meter Howler module,
 * outside the 16-cue set and hub-readiness wait. Playback is requested only by
 * a committed homepage entry, resumes the shared context synchronously, plays
 * once per call, and never rejects or throws when the asset or context fails.
 */

const howler = vi.hoisted(() => {
  const Howler = {
    volume: vi.fn(),
    usingWebAudio: false,
    state: undefined,
    ctx: null,
    _autoResume: vi.fn(),
  };
  return {
    instances: [],
    mode: 'load',
    constructorThrows: false,
    playThrows: false,
    unlock: vi.fn(() => Promise.resolve(true)),
    Howler,
  };
});

vi.mock('../app/lib/audio.js', () => ({
  unlockAudioContext: howler.unlock,
}));

vi.mock('../app/lib/resource-readiness.js', () => ({
  invalidatePreparedResource: vi.fn(),
}));

vi.mock('howler', () => ({
  Howler: howler.Howler,
  Howl: vi.fn().mockImplementation(function MockHowl(options) {
    if (howler.constructorThrows) throw new Error('Howler failed to construct');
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
      const mode = howler.mode;
      if (mode === 'load') {
        queueMicrotask(() => {
          this._state = 'loaded';
          this._emit('load');
        });
      } else if (mode === 'error') {
        queueMicrotask(() => {
          this._state = 'unloaded';
          this._emit('loaderror', 1, 'Network error');
        });
      }
      // 'manual' stays in flight until the test emits the load event itself.
      // 'silent' never settles.
      void mode;
    });
    this.stop = vi.fn();
    this.play = vi.fn(() => {
      if (howler.playThrows) throw new Error('Audio context blocked');
      return 1;
    });
    this.unload = vi.fn(() => {
      this._state = 'unloaded';
    });
    howler.instances.push(this);
  }),
}));

const VOICE_URL = '/sounds/lucky-meter-welcome-voice.wav';

async function loadAudio() {
  vi.resetModules();
  howler.instances.length = 0;
  return import('../app/lib/lucky-meter/audio');
}

describe('Lucky Meter welcome voice playback', () => {
  let warn;

  beforeEach(() => {
    howler.mode = 'load';
    howler.constructorThrows = false;
    howler.playThrows = false;
    howler.Howler.usingWebAudio = false;
    howler.Howler.state = undefined;
    howler.Howler.ctx = null;
    howler.Howler._autoResume = vi.fn();
    howler.unlock.mockReset();
    howler.unlock.mockResolvedValue(true);
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    warn.mockRestore();
    vi.restoreAllMocks();
  });

  it('loads only when played, through the shared unlocked context, and plays once', async () => {
    const audio = await loadAudio();

    // Nothing is constructed or requested merely by importing the module.
    expect(howler.instances).toHaveLength(0);
    expect(howler.unlock).not.toHaveBeenCalled();

    const pending = audio.playLuckyMeterWelcomeVoice();
    // The shared context is resumed synchronously from the committed gesture.
    expect(howler.unlock).toHaveBeenCalledTimes(1);
    await expect(pending).resolves.toBe(true);

    expect(howler.instances).toHaveLength(1);
    const sound = howler.instances[0];
    expect(sound.options.src).toEqual([VOICE_URL]);
    expect(sound.options.volume).toBe(0.9);
    expect(sound.options.preload).toBe(false);
    expect(sound.load).toHaveBeenCalledTimes(1);
    expect(sound.play).toHaveBeenCalledTimes(1);
    expect(sound.stop).toHaveBeenCalledTimes(1);

    // A later deliberate entry reuses the decoded recording instead of creating
    // a second player or refetching the file.
    await expect(audio.playLuckyMeterWelcomeVoice()).resolves.toBe(true);
    expect(howler.instances).toHaveLength(1);
    expect(sound.load).toHaveBeenCalledTimes(1);
    expect(sound.play).toHaveBeenCalledTimes(2);
  });

  it('keeps the 16-cue opening set and readiness scope unchanged', async () => {
    const audio = await loadAudio();
    expect(audio.LUCKY_METER_SOUND_KEYS).toHaveLength(16);
    expect(audio.LUCKY_METER_AUDIO_FILES).not.toContain(VOICE_URL);

    await audio.prepareLuckyMeterAudio();
    expect(howler.instances).toHaveLength(16);
    expect(
      howler.instances.every((sound) => sound.options.src[0] !== VOICE_URL),
    ).toBe(true);

    await audio.playLuckyMeterWelcomeVoice();
    expect(howler.instances).toHaveLength(17);
    expect(howler.instances[16].options.src).toEqual([VOICE_URL]);
    // The existing opening set is still loaded and ready; the voice is extra.
    expect(audio.getLuckyMeterAudioReadiness().ready).toBe(true);
  });

  it('resolves false without throwing when the voice fails to load, then retries later', async () => {
    const audio = await loadAudio();
    howler.mode = 'error';

    await expect(audio.playLuckyMeterWelcomeVoice()).resolves.toBe(false);
    expect(warn).toHaveBeenCalled();
    expect(howler.instances[0].play).not.toHaveBeenCalled();
    expect(howler.instances[0].unload).toHaveBeenCalled();

    // Failure is not cached permanently: a later deliberate entry retries.
    howler.mode = 'load';
    await expect(audio.playLuckyMeterWelcomeVoice()).resolves.toBe(true);
    expect(howler.instances).toHaveLength(2);
    expect(howler.instances[1].play).toHaveBeenCalledTimes(1);
  });

  it('resolves false when construction or playback throws', async () => {
    const audio = await loadAudio();

    howler.constructorThrows = true;
    await expect(audio.playLuckyMeterWelcomeVoice()).resolves.toBe(false);
    expect(warn).toHaveBeenCalled();

    howler.constructorThrows = false;
    howler.playThrows = true;
    // The first bad construction reset the pending load; this creates a fresh
    // sound whose play() throws and is caught by the same non-blocking guard.
    await expect(audio.playLuckyMeterWelcomeVoice()).resolves.toBe(false);
    expect(howler.instances[0].play).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it('skips playback when the requesting entry closes while the voice is loading', async () => {
    const audio = await loadAudio();
    howler.mode = 'manual';
    let active = true;
    const pending = audio.playLuckyMeterWelcomeVoice({
      shouldPlay: () => active,
    });
    await vi.waitFor(() => expect(howler.instances).toHaveLength(1));
    const sound = howler.instances[0];

    active = false;
    sound._state = 'loaded';
    sound._emit('load');
    await expect(pending).resolves.toBe(false);
    expect(sound.stop).not.toHaveBeenCalled();
    expect(sound.play).not.toHaveBeenCalled();

    // The decoded recording stays reusable by a later active entry.
    active = true;
    await expect(
      audio.playLuckyMeterWelcomeVoice({ shouldPlay: () => active }),
    ).resolves.toBe(true);
    expect(sound.play).toHaveBeenCalledTimes(1);
  });

  it('waits until Howler reports the resumed context running before playing', async () => {
    const audio = await loadAudio();
    let releaseResume;
    const resume = new Promise((resolve) => {
      releaseResume = resolve;
    });
    const context = { state: 'suspended', resume: vi.fn(() => resume) };
    howler.Howler.usingWebAudio = true;
    howler.Howler.ctx = context;
    howler.Howler.state = 'suspended';
    howler.Howler._autoResume = vi.fn(() => {
      resume.then(() => {
        context.state = 'running';
        howler.Howler.state = 'running';
      });
    });

    const pending = audio.playLuckyMeterWelcomeVoice();
    await vi.waitFor(() => expect(context.resume).toHaveBeenCalled());
    const sound = howler.instances[0];
    expect(sound.play).not.toHaveBeenCalled();

    releaseResume();
    await expect(pending).resolves.toBe(true);
    expect(sound.play).toHaveBeenCalledTimes(1);
  });

  it('does not play if the entry closes while the context is still resuming', async () => {
    const audio = await loadAudio();
    let releaseResume;
    const resume = new Promise((resolve) => {
      releaseResume = resolve;
    });
    const context = { state: 'suspended', resume: vi.fn(() => resume) };
    howler.Howler.usingWebAudio = true;
    howler.Howler.ctx = context;
    howler.Howler.state = 'suspended';
    howler.Howler._autoResume = vi.fn(() => {
      resume.then(() => {
        context.state = 'running';
        howler.Howler.state = 'running';
      });
    });

    let active = true;
    const pending = audio.playLuckyMeterWelcomeVoice({
      shouldPlay: () => active,
    });
    await vi.waitFor(() => expect(context.resume).toHaveBeenCalled());
    const sound = howler.instances[0];
    active = false;
    releaseResume();

    await expect(pending).resolves.toBe(false);
    expect(sound.play).not.toHaveBeenCalled();
  });

  it('does not load or play when the requesting entry is already inactive', async () => {
    const audio = await loadAudio();
    const shouldPlay = vi.fn(() => false);

    await expect(
      audio.playLuckyMeterWelcomeVoice({ shouldPlay }),
    ).resolves.toBe(false);
    expect(shouldPlay).toHaveBeenCalledTimes(1);
    expect(howler.unlock).not.toHaveBeenCalled();
    expect(howler.instances).toHaveLength(0);
  });

  it('stops, unloads and ignores an in-flight load after release', async () => {
    const audio = await loadAudio();
    howler.mode = 'manual';
    const pending = audio.playLuckyMeterWelcomeVoice();
    await vi.waitFor(() => expect(howler.instances).toHaveLength(1));
    const sound = howler.instances[0];
    expect(sound.load).toHaveBeenCalledTimes(1);
    expect(sound.play).not.toHaveBeenCalled();

    audio.releaseLuckyMeterAudio();
    expect(sound.stop).toHaveBeenCalled();
    expect(sound.unload).toHaveBeenCalled();

    // The late load resolves after release, but the generation guard refuses to
    // play the unloaded sound.
    sound._state = 'loaded';
    sound._emit('load');
    await expect(pending).resolves.toBe(false);
    expect(sound.play).not.toHaveBeenCalled();

    // A later entry after release creates its own sound and plays normally.
    howler.mode = 'load';
    await expect(audio.playLuckyMeterWelcomeVoice()).resolves.toBe(true);
    expect(howler.instances).toHaveLength(2);
    expect(howler.instances[1].play).toHaveBeenCalledTimes(1);
  });
});

describe('Lucky Meter welcome voice asset', () => {
  it('ships the documented local WAV with the exact phrase metadata', () => {
    const wavPath = join(
      process.cwd(),
      'public/sounds/lucky-meter-welcome-voice.wav',
    );
    const docPath = join(
      process.cwd(),
      'public/sounds/lucky-meter-welcome-voice-sources.md',
    );
    expect(existsSync(wavPath)).toBe(true);
    expect(existsSync(docPath)).toBe(true);

    const wav = readFileSync(wavPath);
    expect(wav.subarray(0, 4).toString('ascii')).toBe('RIFF');
    expect(wav.subarray(8, 12).toString('ascii')).toBe('WAVE');
    expect(wav.byteLength).toBe(75_296);

    const doc = readFileSync(docPath, 'utf8');
    expect(doc).toContain('Welcome to your Lucky Meter.');
    expect(doc).toContain('lucky-meter-welcome-voice.wav');
    expect(doc).toMatch(/Apache License 2\.0/);
    expect(doc).toContain('af_heart');
    expect(doc).toMatch(/No remote speech service/);
  });
});
