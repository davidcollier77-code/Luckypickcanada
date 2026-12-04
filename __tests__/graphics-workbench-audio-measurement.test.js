// @vitest-environment jsdom

import { describe, expect, it, vi } from 'vitest';

/**
 * The pure half of the Workbench audio tooling: the analysis core, the
 * comparison contract, preview tuning and the capability plumbing. None of it
 * needs a real browser or a sound card, which is the point — the browser suite
 * proves the wiring, and these tests prove the maths and the invariants.
 */
import {
  AUDIO_QUALITY_TOLERANCES,
  MEASUREMENT_FFT_SIZE,
  analysePcm,
  analyseSamples,
  applyPreviewTuning,
  compareMeasurements,
  countHowlerSounds,
  createAudioMeasurement,
  createReferenceCache,
  restoreAuthoredTuning,
} from '../app/lib/graphics/audio-measurement.js';

const SAMPLE_RATE = 44100;

function sine({
  frequency = 440,
  amplitude = 0.5,
  size = MEASUREMENT_FFT_SIZE,
  sampleRate = SAMPLE_RATE,
} = {}) {
  const samples = new Float32Array(size);
  for (let index = 0; index < size; index += 1) {
    samples[index] = amplitude * Math.sin((2 * Math.PI * frequency * index) / sampleRate);
  }
  return samples;
}

function metricsOf(overrides = {}) {
  return {
    samples: MEASUREMENT_FFT_SIZE,
    sampleRate: SAMPLE_RATE,
    rms: 0.1,
    rmsDb: -20,
    peak: 0.2,
    clippingShare: 0,
    bandShares: { low: 0.3, mid: 0.5, high: 0.2 },
    centroidHz: 1200,
    ...overrides,
  };
}

describe('analysis core', () => {
  it('measures a sine wave at its known level, peak and frequency', () => {
    const metrics = analyseSamples(sine({ frequency: 440, amplitude: 0.5 }), SAMPLE_RATE);

    // RMS of a 0.5-amplitude sine is 0.5 / √2.
    expect(metrics.rms).toBeCloseTo(0.3536, 2);
    expect(metrics.rmsDb).toBeCloseTo(-9.03, 1);
    expect(metrics.peak).toBeCloseTo(0.5, 2);
    expect(metrics.clippingShare).toBe(0);
    expect(metrics.centroidHz).toBeCloseTo(440, -1);
    expect(metrics.bandShares.mid).toBeGreaterThan(0.9);
    const total = metrics.bandShares.low + metrics.bandShares.mid + metrics.bandShares.high;
    expect(total).toBeCloseTo(1, 2);
  });

  it('places a high tone in the high band and moves the centroid with it', () => {
    const metrics = analyseSamples(sine({ frequency: 4000, amplitude: 0.3 }), SAMPLE_RATE);
    expect(metrics.bandShares.high).toBeGreaterThan(0.9);
    expect(metrics.centroidHz).toBeGreaterThan(3000);
  });

  it('reports silence as a floor instead of a NaN', () => {
    const metrics = analyseSamples(new Float32Array(MEASUREMENT_FFT_SIZE), SAMPLE_RATE);
    expect(metrics.rms).toBe(0);
    expect(metrics.peak).toBe(0);
    expect(metrics.rmsDb).toBe(-140);
    expect(metrics.centroidHz).toBe(0);
    expect(metrics.clippingShare).toBe(0);
  });

  it('counts samples at full scale as clipped', () => {
    const square = new Float32Array(MEASUREMENT_FFT_SIZE);
    for (let index = 0; index < square.length; index += 1) {
      square[index] = index % 2 === 0 ? 1 : -1;
    }
    const metrics = analyseSamples(square, SAMPLE_RATE);
    expect(metrics.clippingShare).toBe(1);
    expect(metrics.peak).toBe(1);
  });

  it('finds the loudest window of a decoded recording', () => {
    // A quiet body with one loud burst in the middle, like a cue with a hit.
    const pcm = sine({ size: 16384, amplitude: 0.05 });
    for (let index = 8192; index < 8192 + MEASUREMENT_FFT_SIZE; index += 1) {
      pcm[index] = 0.9 * Math.sin((2 * Math.PI * 440 * index) / SAMPLE_RATE);
    }

    const metrics = analysePcm(pcm, SAMPLE_RATE);
    // 0.9 / √2 is the loud burst's RMS; the quiet head must not win.
    expect(metrics.rms).toBeGreaterThan(0.5);
    expect(metrics.rmsDb).toBeGreaterThan(-10);
  });

  it('returns null for an unusable buffer instead of a fabricated result', () => {
    expect(analyseSamples(null, SAMPLE_RATE)).toBeNull();
    expect(analyseSamples(new Float32Array(8), SAMPLE_RATE)).toBeNull();
    expect(analysePcm(new Float32Array(8), SAMPLE_RATE)).toBeNull();
  });
});

describe('reference comparison', () => {
  it('passes when the live output matches the recording at the applied gain', () => {
    const reference = metricsOf({ rmsDb: -3 });
    // Authored volume 0.7 is −3.1 dB, so a −6.1 dBFS live reading matches.
    const live = metricsOf({ rmsDb: -6.1 });
    const report = compareMeasurements(reference, live, { gain: 0.7 });

    expect(report.supported).toBe(true);
    expect(report.reason).toBeNull();
    expect(report.expectedRmsDb).toBeCloseTo(-6.1, 1);
    expect(report.levelDeltaDb).toBeCloseTo(0, 1);
    expect(report.checks.map((check) => check.id)).toEqual([
      'level',
      'clipping',
      'band-shares',
      'centroid',
    ]);
    expect(report.pass).toBe(true);
  });

  it('fails the level check beyond the documented 4 dB', () => {
    const report = compareMeasurements(metricsOf({ rmsDb: -3 }), metricsOf({ rmsDb: -14 }), {
      gain: 1,
    });
    const level = report.checks.find((check) => check.id === 'level');
    expect(level.pass).toBe(false);
    expect(report.pass).toBe(false);
  });

  it('fails clipping above 0.1 %', () => {
    const report = compareMeasurements(metricsOf(), metricsOf({ clippingShare: 0.01 }));
    expect(report.checks.find((check) => check.id === 'clipping').pass).toBe(false);
  });

  it('fails a band share that moved more than 0.10', () => {
    const live = metricsOf({ bandShares: { low: 0.5, mid: 0.4, high: 0.1 } });
    const report = compareMeasurements(metricsOf(), live);
    const bands = report.checks.find((check) => check.id === 'band-shares');
    expect(bands.pass).toBe(false);
    expect(bands.actual.low).toBeCloseTo(0.2, 2);
  });

  it('uses the silence floor instead of a level difference for a quiet reference', () => {
    const report = compareMeasurements(metricsOf({ rmsDb: -70 }), metricsOf({ rmsDb: -40 }));
    const silence = report.checks.find((check) => check.id === 'silence-floor');
    expect(silence).toBeDefined();
    expect(silence.pass).toBe(false);

    const quietLive = compareMeasurements(metricsOf({ rmsDb: -70 }), metricsOf({ rmsDb: -80 }));
    expect(quietLive.pass).toBe(true);
  });

  it('does not claim a comparison at a non-unit rate', () => {
    const report = compareMeasurements(metricsOf(), metricsOf(), { rate: 1.25 });
    expect(report.supported).toBe(true);
    expect(report.reason).toBe('non-unit-rate');
    expect(report.pass).toBeNull();
    expect(report.checks.map((check) => check.id)).toEqual(['rate']);
  });

  it('compares spectral balance by energy-weighted average, not one transient frame', () => {
    // The loudest frame is bright; the cue as a whole is mid-dominant. A single
    // transient must not be allowed to fail a band-share tolerance.
    const reference = metricsOf({
      bandShares: { low: 0.1, mid: 0.5, high: 0.4 },
      aggregate: { windows: 40, bandShares: { low: 0.2, mid: 0.7, high: 0.1 }, centroidHz: 1500 },
      centroidHz: 3000,
    });
    const live = metricsOf({
      bandShares: { low: 0.3, mid: 0.3, high: 0.4 },
      aggregate: { windows: 12, bandShares: { low: 0.22, mid: 0.68, high: 0.1 }, centroidHz: 1520 },
      centroidHz: 2900,
    });

    const report = compareMeasurements(reference, live);
    expect(report.spectralFrom).toBe('aggregate');
    expect(report.checks.find((check) => check.id === 'band-shares').pass).toBe(true);
    expect(report.checks.find((check) => check.id === 'centroid').pass).toBe(true);
    expect(report.bandDeltas.low).toBeCloseTo(0.02, 2);
  });

  it('reports an unsupported comparison rather than a pass without measurements', () => {
    expect(compareMeasurements(null, metricsOf()).pass).toBeNull();
    expect(compareMeasurements(metricsOf(), null).supported).toBe(false);
  });

  it('exposes the documented tolerances unchanged', () => {
    expect(AUDIO_QUALITY_TOLERANCES).toMatchObject({
      levelDb: 4,
      clippingShare: 0.001,
      referenceFloorDb: -45,
      silenceFloorDb: -60,
      bandShare: 0.1,
      centroid: 0.25,
    });
  });
});

describe('preview tuning', () => {
  function fakeSound() {
    return {
      volume: vi.fn(),
      rate: vi.fn(),
      load: vi.fn(),
      play: vi.fn(),
      stop: vi.fn(),
      unload: vi.fn(),
      playing: vi.fn(() => false),
    };
  }

  it('applies the multiplier to the authored volume on the existing sound', () => {
    const sound = fakeSound();
    const applied = applyPreviewTuning(sound, { authoredVolume: 0.7, volume: 0.5, rate: 1.25 });

    expect(applied).toMatchObject({ volume: 0.35, multiplier: 0.5, rate: 1.25, rateError: null });
    expect(sound.volume).toHaveBeenCalledTimes(1);
    expect(sound.volume).toHaveBeenCalledWith(0.35);
    expect(sound.rate).toHaveBeenCalledWith(1.25);

    // The whole point: no reload, no re-decode, no re-play to hear the change.
    expect(sound.load).not.toHaveBeenCalled();
    expect(sound.play).not.toHaveBeenCalled();
    expect(sound.unload).not.toHaveBeenCalled();
  });

  it('clamps to Howler’s 0–1 volume range and the preview limits', () => {
    const sound = fakeSound();
    const applied = applyPreviewTuning(sound, { authoredVolume: 1, volume: 5, rate: 99 });
    expect(applied.multiplier).toBe(1.5);
    expect(applied.volume).toBe(1);
    expect(applied.rate).toBe(2);

    const quiet = applyPreviewTuning(fakeSound(), { authoredVolume: 1, volume: -2, rate: 0.1 });
    expect(quiet.volume).toBe(0);
    expect(quiet.rate).toBe(0.5);
  });

  it('returns the loaded sound to 1x instead of only reporting it', () => {
    const sound = fakeSound();
    applyPreviewTuning(sound, { authoredVolume: 0.7, volume: 1, rate: 1.5 });

    const reset = applyPreviewTuning(sound, { authoredVolume: 0.7, volume: 1, rate: 1 });

    // The sound itself must be sent back to unit rate, not just the returned object.
    expect(reset).toMatchObject({ rate: 1, rateError: null });
    expect(sound.rate).toHaveBeenCalledWith(1.5);
    expect(sound.rate).toHaveBeenCalledWith(1);
    expect(sound.rate).toHaveBeenCalledTimes(2);
  });

  it('restores the authored volume and the authored rate', () => {
    const sound = fakeSound();
    const restored = restoreAuthoredTuning(sound, { authoredVolume: 0.7 });
    expect(restored).toEqual({ volume: 0.7, rate: 1 });
    expect(sound.volume).toHaveBeenCalledWith(0.7);
    expect(sound.rate).toHaveBeenCalledWith(1);
    expect(sound.load).not.toHaveBeenCalled();
  });

  it('declines a sound it cannot tune', () => {
    expect(applyPreviewTuning(null)).toBeNull();
    expect(applyPreviewTuning({})).toBeNull();
    expect(restoreAuthoredTuning({})).toBeNull();
  });

  it('reports a refused rate change instead of pretending it applied', () => {
    const sound = fakeSound();
    sound.rate.mockImplementation(() => {
      throw new Error('media element cannot change rate');
    });
    const applied = applyPreviewTuning(sound, { authoredVolume: 1, volume: 1, rate: 1.5 });
    expect(applied.rate).toBe(1);
    expect(applied.rateError).toBe('media element cannot change rate');
  });
});

describe('measurement tap', () => {
  function fakeGraph({ state = 'running', fill } = {}) {
    const connections = [];
    const disconnections = [];
    const analyser = {
      fftSize: 0,
      smoothingTimeConstant: 0,
      frequencyBinCount: MEASUREMENT_FFT_SIZE / 2,
      connect: vi.fn((node) => connections.push(['analyser', node])),
      disconnect: vi.fn(() => disconnections.push('analyser')),
      getFloatTimeDomainData: vi.fn((target) => {
        if (typeof fill === 'function') fill(target);
        else target.fill(0);
      }),
    };
    const silentGain = {
      gain: { value: 1 },
      connect: vi.fn((node) => connections.push(['silent', node])),
      disconnect: vi.fn(() => disconnections.push('silent')),
    };
    const masterGain = {
      connect: vi.fn((node) => connections.push(['master', node])),
      disconnect: vi.fn(() => disconnections.push('master')),
    };
    const context = {
      state,
      sampleRate: SAMPLE_RATE,
      destination: { label: 'destination' },
      createAnalyser: vi.fn(() => analyser),
      createGain: vi.fn(() => silentGain),
    };
    return { context, masterGain, analyser, silentGain, connections, disconnections };
  }

  const howlerLoader = (graph) => async () => ({
    Howler: { ctx: graph.context, masterGain: graph.masterGain },
  });

  it('taps the existing master gain through a silent branch', async () => {
    const graph = fakeGraph();
    const measurement = createAudioMeasurement({ loadHowler: howlerLoader(graph) });

    const attached = await measurement.attach();
    expect(attached).toMatchObject({ supported: true, reason: null, sampleRate: SAMPLE_RATE });
    expect(graph.analyser.fftSize).toBe(MEASUREMENT_FFT_SIZE);
    expect(graph.analyser.smoothingTimeConstant).toBe(0);
    expect(graph.silentGain.gain.value).toBe(0);
    expect(graph.connections).toEqual([
      ['master', graph.analyser],
      ['analyser', graph.silentGain],
      ['silent', graph.context.destination],
    ]);

    measurement.dispose();
    expect(graph.disconnections).toContain('master');
    expect(graph.disconnections).toContain('analyser');
    expect(graph.disconnections).toContain('silent');
    expect(measurement.supported).toBe(false);
  });

  it('reports a graph that does not exist yet instead of measuring zeros', async () => {
    const measurement = createAudioMeasurement({ loadHowler: async () => ({ Howler: {} }) });
    const attached = await measurement.attach();
    expect(attached).toMatchObject({ supported: false, reason: 'no-graph' });
    expect(measurement.capabilities()).toMatchObject({ supported: false, reason: 'no-graph' });
  });

  it('reports a suspended context rather than a silent pass', async () => {
    const graph = fakeGraph({ state: 'suspended' });
    const measurement = createAudioMeasurement({ loadHowler: howlerLoader(graph) });
    const attached = await measurement.attach();
    expect(attached).toMatchObject({ supported: false, reason: 'context-suspended' });
    expect(graph.context.createAnalyser).not.toHaveBeenCalled();
  });

  it('survives a Howler import that fails', async () => {
    const measurement = createAudioMeasurement({
      loadHowler: async () => {
        throw new Error('no chunk');
      },
    });
    await expect(measurement.attach()).resolves.toMatchObject({
      supported: false,
      reason: 'unsupported',
    });
  });

  it('measures a sampled window and reports its loudest frame', async () => {
    const graph = fakeGraph({
      fill: (target) => target.set(sine({ amplitude: 0.5 }).subarray(0, target.length)),
    });
    const measurement = createAudioMeasurement({ loadHowler: howlerLoader(graph) });
    await measurement.attach();

    const window = await measurement.sampleWindow({ frames: 3, intervalMs: 0 });
    expect(window.supported).toBe(true);
    expect(window.frames).toBe(3);
    expect(window.framesWithSignal).toBe(3);
    expect(window.metrics.rms).toBeCloseTo(0.3536, 2);
    expect(window.metrics.clippingShare).toBe(0);
  });

  it('reports no samples when every frame is silent', async () => {
    const graph = fakeGraph({ fill: (target) => target.fill(0) });
    const measurement = createAudioMeasurement({ loadHowler: howlerLoader(graph) });
    await measurement.attach();

    const window = await measurement.sampleWindow({ frames: 2, intervalMs: 0 });
    expect(window).toMatchObject({ supported: false, reason: 'no-samples', framesWithSignal: 0 });
  });
});

describe('reference cache', () => {
  function referenceCacheHarness() {
    const pcm = sine({ size: 8192, amplitude: 0.4 });
    const buffer = { sampleRate: SAMPLE_RATE, getChannelData: () => pcm };
    const context = {
      sampleRate: SAMPLE_RATE,
      decodeAudioData: vi.fn(async () => buffer),
    };
    const fetchImpl = vi.fn(async () => ({
      ok: true,
      arrayBuffer: async () => new ArrayBuffer(1024),
    }));
    return { context, fetchImpl };
  }

  it('decodes a same-origin recording once and reuses the cached result', async () => {
    const { context, fetchImpl } = referenceCacheHarness();
    const cache = createReferenceCache({ context, fetchImpl });

    const first = await cache.load('/sounds/crystal-ball-leaf.mp3');
    expect(first.supported).toBe(true);
    expect(first.cached).toBe(false);
    expect(first.metrics.rms).toBeCloseTo(0.2828, 2);

    const second = await cache.load('/sounds/crystal-ball-leaf.mp3');
    expect(second.cached).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(context.decodeAudioData).toHaveBeenCalledTimes(1);
    expect(cache.size).toBe(1);
  });

  it('keeps at most two decoded references', async () => {
    const { context, fetchImpl } = referenceCacheHarness();
    const cache = createReferenceCache({ context, fetchImpl, max: 2 });

    await cache.load('/sounds/a.mp3');
    await cache.load('/sounds/b.mp3');
    await cache.load('/sounds/c.mp3');

    expect(cache.size).toBe(2);
    expect(cache.peek('/sounds/a.mp3')).toBeNull();
    expect(cache.peek('/sounds/c.mp3')).not.toBeNull();
  });

  it('reports why it cannot decode instead of throwing', async () => {
    const cache = createReferenceCache({ context: null, fetchImpl: async () => ({ ok: true }) });
    await expect(cache.load('/sounds/a.mp3')).resolves.toMatchObject({
      supported: false,
      reason: 'no-context',
    });

    const failingFetch = createReferenceCache({
      context: { sampleRate: SAMPLE_RATE, decodeAudioData: async () => null },
      fetchImpl: async () => ({ ok: false }),
    });
    await expect(failingFetch.load('/sounds/a.mp3')).resolves.toMatchObject({
      supported: false,
      reason: 'fetch-failed',
    });
  });

  it('releases the cache on dispose', async () => {
    const { context, fetchImpl } = referenceCacheHarness();
    const cache = createReferenceCache({ context, fetchImpl });
    await cache.load('/sounds/a.mp3');
    expect(cache.size).toBe(1);
    cache.dispose();
    expect(cache.size).toBe(0);
  });
});

describe('Howler sound counting', () => {
  it('counts known Howls and tolerates an unexpected shape', () => {
    expect(countHowlerSounds({ _howls: [{}, {}] })).toBe(2);
    expect(countHowlerSounds({})).toBe(0);
    expect(countHowlerSounds(null)).toBe(0);
  });
});
