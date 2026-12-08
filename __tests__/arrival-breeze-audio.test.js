import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The arrival breeze soundscape and the audio unlock that makes it possible.
 *
 * A browser only allows playback after the document has been activated. The
 * press on the homepage's Luck Generator happens in the same document as the
 * client navigation, so resuming the shared Howler context there is what lets
 * the breeze play on arrival. The unlock never plays or loads a cue, and a
 * refusal is never cached.
 */

const howler = vi.hoisted(() => ({ context: null, volume: null }));

vi.mock('howler', () => ({
  Howler: {
    get ctx() {
      return howler.context;
    },
    volume: (...args) => howler.volume?.(...args),
  },
  Howl: vi.fn(),
}));

async function loadSiteAudio() {
  vi.resetModules();
  return import('../app/lib/audio');
}

function runningContext() {
  const context = {
    state: 'running',
    resume: vi.fn(() => Promise.resolve()),
  };
  howler.context = context;
  return context;
}

function suspendedContext() {
  const context = {
    state: 'suspended',
    resume: vi.fn(() => {
      context.state = 'running';
      return Promise.resolve();
    }),
  };
  howler.context = context;
  return context;
}

beforeEach(() => {
  howler.context = null;
  howler.volume = null;
});

afterEach(() => {
  vi.resetModules();
});

// This file is the only one that fakes Howler; hand the real module back so no
// later test can inherit the mock even if file isolation changes. `doUnmock`
// runs here rather than being hoisted like `unmock`.
afterAll(() => {
  vi.doUnmock('howler');
});

describe('audio context unlock', () => {
  it('resumes the shared context for the press that starts the navigation', async () => {
    const context = suspendedContext();
    const audio = await loadSiteAudio();

    await expect(audio.unlockAudioContext()).resolves.toBe(true);
    expect(context.resume).toHaveBeenCalledTimes(1);
    expect(context.state).toBe('running');
  });

  it('does not resume an already running context', async () => {
    const context = runningContext();
    const audio = await loadSiteAudio();

    await expect(audio.unlockAudioContext()).resolves.toBe(true);
    expect(context.resume).not.toHaveBeenCalled();
    expect(howler.volume).toBeNull();
  });

  it('shares one attempt between presses that arrive together', async () => {
    const context = suspendedContext();
    const audio = await loadSiteAudio();

    await Promise.all([audio.unlockAudioContext(), audio.unlockAudioContext()]);

    expect(context.resume).toHaveBeenCalledTimes(1);
  });

  it('re-checks and resumes a context the browser suspended again', async () => {
    const context = suspendedContext();
    const audio = await loadSiteAudio();

    await audio.unlockAudioContext();
    context.state = 'suspended';
    await expect(audio.unlockAudioContext()).resolves.toBe(true);

    // A success is not cached: the later press resumed the live context again.
    expect(context.resume).toHaveBeenCalledTimes(2);
  });

  it('creates the shared context inside the press when no Howl exists yet', async () => {
    howler.volume = vi.fn(() => {
      howler.context = suspendedContext();
    });
    const audio = await loadSiteAudio();

    await expect(audio.unlockAudioContext()).resolves.toBe(true);

    // Howler's public volume getter performs the lazy setup without a Howl.
    expect(howler.volume).toHaveBeenCalledTimes(1);
    expect(howler.context.resume).toHaveBeenCalledTimes(1);
  });

  it('resolves false and retries when the browser refuses the gesture', async () => {
    const refusing = {
      state: 'suspended',
      resume: vi.fn(() => Promise.reject(new Error('blocked'))),
    };
    howler.context = refusing;
    const audio = await loadSiteAudio();

    await expect(audio.unlockAudioContext()).resolves.toBe(false);

    // The refusal must not be cached: the next press can still unlock.
    const context = suspendedContext();
    await expect(audio.unlockAudioContext()).resolves.toBe(true);
    expect(context.resume).toHaveBeenCalledTimes(1);
  });

  it('resolves false without an audio context', async () => {
    const audio = await loadSiteAudio();
    howler.context = null;
    await expect(audio.unlockAudioContext()).resolves.toBe(false);
  });
});

describe('arrival breeze cue', () => {
  it('layers the existing whoosh and leaf recordings as a quiet arrival cue', async () => {
    const {
      EVENT_CUE_NAMES,
      getCueLayers,
      getCueLoudness,
    } = await import('../app/lib/lucky-meter/event-audio');

    expect(EVENT_CUE_NAMES).toContain('arrival-breeze');

    const layers = getCueLayers('arrival-breeze', () => 0.5);
    expect(layers).toHaveLength(2);
    expect(layers[0].sound).toBe('arrivalBreeze');
    // The whoosh is slowed into a breeze and the leaf recording sits under it
    // as a dry rustle.
    expect(layers[0].rate).toBeLessThan(1);
    expect(layers[1].sound).toBe('segmentOpen');
    expect(getCueLoudness('arrival-breeze')).toBeLessThan(0.3);
    for (const layer of layers) {
      expect(layer.volume).toBeGreaterThan(0);
    }
  });

  it('reuses a recording the site already ships and loads it with the opening cues', async () => {
    const audio = await import('../app/lib/lucky-meter/audio');

    expect(audio.LUCKY_METER_CORE_SOUND_KEYS).toContain('arrivalBreeze');
    expect(audio.LUCKY_METER_AUDIO_FILES).toContain('/sounds/mixkit-cinematic-whoosh.mp3');
    // The arrival cue is the only addition: the twelve existing cues remain.
    expect(audio.LUCKY_METER_SOUND_KEYS).toHaveLength(13);
  });
});
