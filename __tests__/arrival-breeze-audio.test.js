import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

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
  it('layers the natural wind and two dry-leaf accents without a whoosh', async () => {
    const { EVENT_CUE_NAMES, getCueLayers, getCueLoudness } =
      await import('../app/lib/lucky-meter/event-audio');

    expect(EVENT_CUE_NAMES).toContain('arrival-breeze');

    const layers = getCueLayers('arrival-breeze', () => 0.5);
    expect(layers).toHaveLength(3);
    expect(layers[0]).toMatchObject({
      sound: 'arrivalWind',
      rate: 1,
      volume: 0.5,
      fadeInMs: 700,
      fadeOutAtMs: 2100,
      fadeOutMs: 700,
    });
    expect(layers[1]).toMatchObject({
      sound: 'arrivalRustle',
      rate: 1,
      volume: 0.28,
      delayMs: 120,
      fadeInMs: 400,
      fadeOutAtMs: 420,
      fadeOutMs: 300,
    });
    expect(layers[2]).toMatchObject({
      sound: 'arrivalRustle',
      rate: 0.96,
      volume: 0.18,
      delayMs: 1200,
      fadeInMs: 400,
      fadeOutAtMs: 420,
      fadeOutMs: 300,
    });
    // The exit cannot begin before the entrance completes, or Howler jumps the
    // gain to the target for a moment before fading it down.
    for (const layer of layers) {
      if (layer.fadeInMs && layer.fadeOutAtMs) {
        expect(layer.fadeOutAtMs).toBeGreaterThanOrEqual(layer.fadeInMs);
      }
    }
    // The three layers stay inside a safe mix budget.
    expect(getCueLoudness('arrival-breeze')).toBeLessThan(1);
    for (const layer of layers) {
      expect(layer.volume).toBeGreaterThan(0);
      expect(layer.sound).not.toBe('arrivalBreeze');
      expect(layer.sound).not.toBe('segmentOpen');
    }
  });

  it('finishes the whole arrival cue before the Start gate', async () => {
    const { getCueLayers } = await import('../app/lib/lucky-meter/event-audio');
    const { ARRIVAL_TIMING } =
      await import('../app/lib/lucky-meter/arrival-leaves');
    const { ARRIVAL_TOTAL_MS } =
      await import('../app/lib/lucky-meter/storyboard');

    const layers = getCueLayers('arrival-breeze', () => 0.5);
    const lastEnd = Math.max(
      ...layers.map(
        (layer) =>
          (layer.delayMs ?? 0) +
          (layer.fadeOutAtMs ?? 0) +
          (layer.fadeOutMs ?? 0),
      ),
    );
    expect(ARRIVAL_TIMING.restMs + lastEnd).toBeLessThan(ARRIVAL_TOTAL_MS);
  });

  it('loads both natural recordings with the opening cues and keeps the whoosh elsewhere', async () => {
    const audio = await import('../app/lib/lucky-meter/audio');
    const { readFileSync } = await import('node:fs');
    const { join } = await import('node:path');

    expect(audio.LUCKY_METER_CORE_SOUND_KEYS).toContain('arrivalWind');
    expect(audio.LUCKY_METER_CORE_SOUND_KEYS).toContain('arrivalRustle');
    expect(audio.LUCKY_METER_CORE_SOUND_KEYS).not.toContain('arrivalBreeze');
    expect(audio.LUCKY_METER_AUDIO_FILES).toContain(
      '/sounds/lucky-meter-arrival-wind.wav',
    );
    expect(audio.LUCKY_METER_AUDIO_FILES).toContain(
      '/sounds/lucky-meter-arrival-rustle.wav',
    );
    expect(audio.LUCKY_METER_AUDIO_FILES).not.toContain(
      '/sounds/mixkit-cinematic-whoosh.mp3',
    );
    // The two arrival recordings join the opening cues; the reading and
    // celebration sets keep the total at 20 keys.
    expect(audio.LUCKY_METER_SOUND_KEYS).toHaveLength(20);

    // The cinematic whoosh is still used by the other reveal experience.
    const reveal = readFileSync(
      join(process.cwd(), 'app/lucky-card-reveal.js'),
      'utf8',
    );
    expect(reveal).toContain('/sounds/mixkit-cinematic-whoosh.mp3');
  });
});
