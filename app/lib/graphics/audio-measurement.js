/**
 * Lucky Meter audio output quality: measurement, reference decoding and preview
 * tuning for the development-only Creative Workbench.
 *
 * The site already owns its audio system — Howler playing same-origin
 * recordings through Web Audio, prepared by the resource-readiness hub. This
 * module adds no player, no context and no second mix. It taps the graph Howler
 * already built with one extra `AnalyserNode` so the audio a visitor would hear
 * can be measured as numbers:
 *
 *   masterGain → AnalyserNode(2048) → GainNode(0) → destination
 *
 * The zero gain keeps the audible mix exactly as it is, and the path to the
 * destination is what makes the browser pull the analyser every render block.
 *
 * The shared analyser that drives the visuals is deliberately untouched. It runs
 * at `fftSize` 64 because its envelope bands are tuned to that bin count; raising
 * it would move every band boundary and change the animation. A second,
 * measurement-only node leaves both jobs intact.
 *
 * Rules it inherits from the rest of the layer:
 *   - Nothing here throws: a missing graph, a suspended context or a blocked
 *     connect resolves to an explicit capability `reason` instead of zeroes
 *     presented as a real measurement.
 *   - It is mounted only by the Workbench panel, which no visitor route imports.
 *   - It never monkey-patches Howler, never creates an `AudioContext` and never
 *     ships an `AudioWorklet` processor (which would need a wider CSP and a
 *     production network request).
 *
 * The analysis core is pure and dependency-free so it can be unit tested without
 * a browser: the live tap and the decoded reference are analysed by the same
 * functions, which is what makes their comparison meaningful.
 */

/** The tap's analysis size. Roughly 46 ms at 44.1 kHz: long enough for bass. */
export const MEASUREMENT_FFT_SIZE = 2048;
/** How many decoded references stay cached. Two is one A/B pair's worth. */
export const MAX_DECODED_REFERENCES = 2;
/** A sample at or above this magnitude counts as clipped. */
export const CLIPPING_THRESHOLD = 0.999;

/**
 * Accepted difference between the live output and its decoded reference.
 *
 * These are the contract the Workbench comparison reports against; do not relax
 * one to make a run pass. A machine that cannot produce samples reports an
 * unsupported capability instead.
 */
export const AUDIO_QUALITY_TOLERANCES = Object.freeze({
  /** |ΔRMS| in dB between the live output and the decoded recording. */
  levelDb: 4,
  /** Share of samples at or above the clipping threshold. */
  clippingShare: 0.001,
  /** A reference below `referenceFloorDb` is treated as silence … */
  referenceFloorDb: -45,
  /** … and the live output must then stay at or below this floor. */
  silenceFloorDb: -60,
  /** Absolute band-share difference. */
  bandShare: 0.1,
  /** Relative spectral-centroid difference. */
  centroid: 0.25,
});

/** Band edges used for the three-way spectral balance. */
export const AUDIO_BAND_EDGES = Object.freeze({ low: 250, high: 2000 });

/**
 * Preview tuning ranges. Howler's own `volume()` is bounded to 0–1, so the
 * multiplier is applied to the authored volume and the result is clamped: a cue
 * already authored at 1.0 can be attenuated but not made louder.
 */
export const PREVIEW_LIMITS = Object.freeze({
  volume: Object.freeze({ min: 0, max: 1.5, step: 0.05 }),
  rate: Object.freeze({ min: 0.5, max: 2, step: 0.05 }),
});

const SILENCE_RMS = 1e-7;
// Below this a frame is noise, not a cue: it neither counts as "the cue has
// started" nor makes a measurement a real measurement. −100 dBFS is far below
// any authored cue, so nothing audible is discarded.
const SIGNAL_FLOOR_RMS = 1e-5;

function clamp(value, min, max) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function round(value, digits = 3) {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function isPowerOfTwo(value) {
  return Number.isInteger(value) && value > 0 && (value & (value - 1)) === 0;
}

function largestPowerOfTwoAtMost(value) {
  if (!Number.isFinite(value) || value < 1) return 0;
  let size = 1;
  while (size * 2 <= value) size *= 2;
  return size;
}

/** Cached Hann window; recreated only when a new size is requested. */
const windowCache = new Map();
function hannWindow(size) {
  const cached = windowCache.get(size);
  if (cached) return cached;
  const window = new Float64Array(size);
  for (let index = 0; index < size; index += 1) {
    window[index] = 0.5 * (1 - Math.cos((2 * Math.PI * index) / (size - 1)));
  }
  windowCache.set(size, window);
  return window;
}

/**
 * In-place iterative radix-2 FFT. Returns the magnitude of each positive
 * frequency bin (size / 2 bins). A small, dependency-free implementation is
 * enough here: the input is one 2048-sample window, not a stream.
 *
 * @param {Float64Array} frame
 * @returns {Float64Array}
 */
function fftMagnitudes(frame) {
  const size = frame.length;
  const real = new Float64Array(size);
  const imaginary = new Float64Array(size);
  real.set(frame);

  for (let index = 1, reversed = 0; index < size; index += 1) {
    let bit = size >> 1;
    for (; reversed & bit; bit >>= 1) reversed ^= bit;
    reversed ^= bit;
    if (index < reversed) {
      const swapReal = real[index];
      real[index] = real[reversed];
      real[reversed] = swapReal;
      const swapImaginary = imaginary[index];
      imaginary[index] = imaginary[reversed];
      imaginary[reversed] = swapImaginary;
    }
  }

  for (let length = 2; length <= size; length <<= 1) {
    const angle = (-2 * Math.PI) / length;
    const stepReal = Math.cos(angle);
    const stepImaginary = Math.sin(angle);
    for (let start = 0; start < size; start += length) {
      let twiddleReal = 1;
      let twiddleImaginary = 0;
      const half = length >> 1;
      for (let offset = 0; offset < half; offset += 1) {
        const evenIndex = start + offset;
        const oddIndex = evenIndex + half;
        const oddReal = real[oddIndex] * twiddleReal - imaginary[oddIndex] * twiddleImaginary;
        const oddImaginary = real[oddIndex] * twiddleImaginary + imaginary[oddIndex] * twiddleReal;
        const evenReal = real[evenIndex];
        const evenImaginary = imaginary[evenIndex];

        real[evenIndex] = evenReal + oddReal;
        imaginary[evenIndex] = evenImaginary + oddImaginary;
        real[oddIndex] = evenReal - oddReal;
        imaginary[oddIndex] = evenImaginary - oddImaginary;

        const nextReal = twiddleReal * stepReal - twiddleImaginary * stepImaginary;
        twiddleImaginary = twiddleReal * stepImaginary + twiddleImaginary * stepReal;
        twiddleReal = nextReal;
      }
    }
  }

  const magnitudes = new Float64Array(size >> 1);
  for (let bin = 0; bin < magnitudes.length; bin += 1) {
    magnitudes[bin] = Math.hypot(real[bin], imaginary[bin]);
  }
  return magnitudes;
}

/**
 * Measures one window of mono samples.
 *
 * @param {Float32Array|Float64Array|number[]} samples
 * @param {number} sampleRate
 * @returns {object|null} Metrics, or null when the window is unusable.
 */
export function analyseSamples(samples, sampleRate) {
  const length = samples?.length ?? 0;
  if (!length) return null;
  const rate = Number.isFinite(sampleRate) && sampleRate > 0 ? sampleRate : 0;

  const size = isPowerOfTwo(length) ? length : largestPowerOfTwoAtMost(length);
  if (size < 64) return null;

  let sumSquares = 0;
  let peak = 0;
  let clipped = 0;
  for (let index = 0; index < size; index += 1) {
    const value = Number(samples[index]) || 0;
    sumSquares += value * value;
    const magnitude = Math.abs(value);
    if (magnitude > peak) peak = magnitude;
    if (magnitude >= CLIPPING_THRESHOLD) clipped += 1;
  }

  const rms = Math.sqrt(sumSquares / size);
  const window = hannWindow(size);
  const frame = new Float64Array(size);
  for (let index = 0; index < size; index += 1) {
    frame[index] = (Number(samples[index]) || 0) * window[index];
  }
  const magnitudes = fftMagnitudes(frame);

  const binHz = rate > 0 ? rate / size : 0;
  let total = 0;
  let weightedFrequency = 0;
  const bands = { low: 0, mid: 0, high: 0 };
  for (let bin = 0; bin < magnitudes.length; bin += 1) {
    const magnitude = magnitudes[bin];
    const frequency = bin * binHz;
    total += magnitude;
    weightedFrequency += frequency * magnitude;
    if (frequency < AUDIO_BAND_EDGES.low) bands.low += magnitude;
    else if (frequency <= AUDIO_BAND_EDGES.high) bands.mid += magnitude;
    else bands.high += magnitude;
  }

  return {
    samples: size,
    sampleRate: rate,
    rms: round(rms, 6),
    rmsDb: round(20 * Math.log10(Math.max(rms, SILENCE_RMS)), 2),
    peak: round(peak, 6),
    clippingShare: round(size ? clipped / size : 0, 6),
    bandShares: {
      low: round(total > 0 ? bands.low / total : 0, 4),
      mid: round(total > 0 ? bands.mid / total : 0, 4),
      high: round(total > 0 ? bands.high / total : 0, 4),
    },
    centroidHz: round(total > 0 ? weightedFrequency / total : 0, 1),
  };
}

/**
 * Measures a decoded recording by its loudest window.
 *
 * Both the live tap and the reference are reduced to "the loudest 2048-sample
 * window of this cue", so a comparison does not depend on where playback started
 * or on the analyser catching the exact same instant. Without that, a cue with
 * a quiet attack would compare its head against its body and fail for no reason.
 *
 * @param {Float32Array} channelData Mono (or first-channel) PCM.
 * @param {number} sampleRate
 * @param {{ fftSize?: number }} [options]
 * @returns {object|null}
 */
export function analysePcm(channelData, sampleRate, { fftSize = MEASUREMENT_FFT_SIZE } = {}) {
  const length = channelData?.length ?? 0;
  if (length < 64) return null;
  const size = largestPowerOfTwoAtMost(Math.min(fftSize, length));
  if (size < 64) return null;

  const hop = Math.max(1, size >> 1);
  let best = null;
  const windows = [];
  for (let start = 0; start + size <= length; start += hop) {
    const metrics = analyseSamples(channelData.subarray(start, start + size), sampleRate);
    if (!metrics) continue;
    windows.push(metrics);
    if (!best || metrics.rms > best.rms) best = metrics;
  }
  const loudest =
    best ??
    // A recording shorter than one window still gets measured, zero-padded.
    analyseSamples(
      (() => {
        const padded = new Float32Array(size);
        padded.set(channelData.subarray(0, size));
        return padded;
      })(),
      sampleRate,
    );
  if (!loudest) return null;
  return { ...loudest, windows: windows.length, aggregate: energyWeighted(windows) };
}

/**
 * Compares a live measurement with its decoded reference.
 *
 * The decoded recording is full-scale; the live output has already been scaled by
 * the cue's authored volume and the preview multiplier. `gain` is that combined
 * factor, so the level check compares like with like instead of failing a quiet
 * cue for being authored quiet.
 *
 * A rate change shifts level, band balance and centroid by design, so the
 * comparison is only meaningful at rate 1 and says so otherwise.
 *
 * @param {object|null} reference Metrics of the decoded recording.
 * @param {object|null} live Metrics of the live output.
 * @param {{ tolerances?: object, gain?: number, rate?: number }} [options]
 * @returns {object} A serialisable report with one check per tolerance.
 */
export function compareMeasurements(
  reference,
  live,
  { tolerances = AUDIO_QUALITY_TOLERANCES, gain = 1, rate = 1 } = {},
) {
  if (!reference || !live) {
    return { supported: false, reason: 'no-measurement', pass: null, checks: [] };
  }

  if (rate !== 1) {
    return {
      supported: true,
      reason: 'non-unit-rate',
      pass: null,
      levelDeltaDb: null,
      bandDeltas: null,
      centroidDelta: null,
      checks: [
        {
          id: 'rate',
          pass: true,
          detail: 'reference comparison requires rate 1; a rate change moves level, bands and centroid',
        },
      ],
    };
  }

  const expectedRmsDb = round(
    reference.rmsDb + 20 * Math.log10(Math.max(Number(gain) || 0, 1e-6)),
    2,
  );
  const levelDeltaDb = round(live.rmsDb - expectedRmsDb, 2);

  // Balance and centroid describe the whole cue, so they use the energy-weighted
  // average over every analysed window when one is available. A single transient
  // frame is the right window for level and the wrong one for brightness.
  const referenceBands = reference.aggregate?.bandShares ?? reference.bandShares;
  const liveBands = live.aggregate?.bandShares ?? live.bandShares;
  const referenceCentroid = reference.aggregate?.centroidHz ?? reference.centroidHz;
  const liveCentroid = live.aggregate?.centroidHz ?? live.centroidHz;
  const spectralFrom = live.aggregate && reference.aggregate ? 'aggregate' : 'loudest-window';

  const bandDeltas = {
    low: round(liveBands.low - referenceBands.low, 4),
    mid: round(liveBands.mid - referenceBands.mid, 4),
    high: round(liveBands.high - referenceBands.high, 4),
  };
  const centroidDelta =
    referenceCentroid > 0 ? round((liveCentroid - referenceCentroid) / referenceCentroid, 4) : null;

  const checks = [];
  if (expectedRmsDb <= tolerances.referenceFloorDb) {
    // A recording this quiet is silence for all practical purposes; comparing a
    // level difference against it would be comparing two noise floors.
    checks.push({
      id: 'silence-floor',
      pass: live.rmsDb <= tolerances.silenceFloorDb,
      expected: `live RMS ≤ ${tolerances.silenceFloorDb} dBFS`,
      actual: live.rmsDb,
    });
  } else {
    checks.push({
      id: 'level',
      pass: Math.abs(levelDeltaDb) <= tolerances.levelDb,
      expected: `|ΔRMS| ≤ ${tolerances.levelDb} dB at gain ${round(Number(gain) || 0, 4)}`,
      actual: levelDeltaDb,
    });
  }

  checks.push({
    id: 'clipping',
    pass: live.clippingShare <= tolerances.clippingShare,
    expected: `clipping share ≤ ${tolerances.clippingShare}`,
    actual: live.clippingShare,
  });

  const bandPass = Object.values(bandDeltas).every(
    (delta) => Math.abs(delta) <= tolerances.bandShare,
  );
  checks.push({
    id: 'band-shares',
    pass: bandPass,
    expected: `|Δ share| ≤ ${tolerances.bandShare} per band`,
    actual: bandDeltas,
  });

  if (centroidDelta !== null) {
    checks.push({
      id: 'centroid',
      pass: Math.abs(centroidDelta) <= tolerances.centroid,
      expected: `|Δ centroid| ≤ ${(tolerances.centroid * 100).toFixed(0)} %`,
      actual: centroidDelta,
    });
  }

  return {
    supported: true,
    reason: null,
    reference: {
      rmsDb: reference.rmsDb,
      peak: reference.peak,
      bandShares: referenceBands,
      centroidHz: referenceCentroid,
    },
    live: {
      rmsDb: live.rmsDb,
      peak: live.peak,
      clippingShare: live.clippingShare,
      bandShares: liveBands,
      centroidHz: liveCentroid,
    },
    spectralFrom,
    gain: round(Number(gain) || 0, 4),
    expectedRmsDb,
    levelDeltaDb,
    bandDeltas,
    centroidDelta,
    checks,
    pass: checks.every((check) => check.pass),
  };
}

/**
 * Counts the Howls Howler knows about. Used by the Workbench recovery check to
 * prove that preview tuning created no sound. Read defensively: an unexpected
 * Howler shape reports zero rather than throwing.
 *
 * @param {any} howler
 * @returns {number}
 */
export function countHowlerSounds(howler) {
  return Array.isArray(howler?._howls) ? howler._howls.length : 0;
}

/**
 * Copies the measured metrics into a serialisable snapshot. Keeps the A/B pair
 * small enough to return from `page.evaluate`.
 *
 * @param {object|null} metrics
 * @returns {object|null}
 */
function summarise(metrics) {
  if (!metrics) return null;
  return {
    rms: metrics.rms,
    rmsDb: metrics.rmsDb,
    peak: metrics.peak,
    clippingShare: metrics.clippingShare,
    bandShares: { ...metrics.bandShares },
    centroidHz: metrics.centroidHz,
    ...(metrics.aggregate ? { aggregate: { ...metrics.aggregate, bandShares: { ...metrics.aggregate.bandShares } } } : {}),
  };
}

/**
 * Energy-weighted average of a set of analysed windows.
 *
 * A cue's spectral balance is a property of the whole cue, not of whichever 46 ms
 * instant happens to be loudest. Weighting each window by its energy means a
 * quiet tail or a silent gap contributes nothing, while a bright hit and a warm
 * body both count in proportion to how much of the cue they are.
 *
 * @param {object[]} windows
 */
function energyWeighted(windows) {
  let energy = 0;
  let low = 0;
  let mid = 0;
  let high = 0;
  let centroid = 0;
  for (const window of windows) {
    const weight = window.rms * window.rms;
    energy += weight;
    low += window.bandShares.low * weight;
    mid += window.bandShares.mid * weight;
    high += window.bandShares.high * weight;
    centroid += window.centroidHz * weight;
  }
  if (!(energy > 0)) {
    return {
      windows: windows.length,
      bandShares: { low: 0, mid: 0, high: 0 },
      centroidHz: 0,
    };
  }
  return {
    windows: windows.length,
    bandShares: {
      low: round(low / energy, 4),
      mid: round(mid / energy, 4),
      high: round(high / energy, 4),
    },
    centroidHz: round(centroid / energy, 1),
  };
}

/** Resolves after a short delay without keeping a timer alive. */
function wait(milliseconds) {
  return new Promise((resolve) => {
    setTimeout(resolve, Math.max(0, milliseconds));
  });
}

/**
 * Creates the development-only measurement tap.
 *
 * @param {{
 *   fftSize?: number,
 *   smoothing?: number,
 *   loadHowler?: () => Promise<any>,
 * }} [options]
 * @returns {object} A handle with `attach`, `sample`, `sampleWindow`, `dispose`.
 */
export function createAudioMeasurement({
  fftSize = MEASUREMENT_FFT_SIZE,
  smoothing = 0,
  loadHowler = () => import('howler'),
} = {}) {
  let analyser = null;
  let silent = null;
  let master = null;
  let context = null;
  let howler = null;
  let attaching = null;
  let disposed = false;
  let lastReason = 'no-graph';
  let data = null;

  function releaseNodes() {
    if (master && analyser) {
      try {
        master.disconnect(analyser);
      } catch {
        // The graph may already be closed.
      }
    }
    if (analyser) {
      try {
        analyser.disconnect();
      } catch {
        // Nothing downstream.
      }
    }
    if (silent) {
      try {
        silent.disconnect();
      } catch {
        // Nothing downstream.
      }
    }
    analyser = null;
    silent = null;
    master = null;
    context = null;
    howler = null;
    data = null;
  }

  async function attach() {
    if (disposed) return { supported: false, reason: 'disposed', sampleRate: 0 };
    if (analyser) {
      return { supported: true, reason: null, sampleRate: context?.sampleRate ?? 0 };
    }
    if (attaching) return attaching;

    attaching = (async () => {
      let namespace;
      try {
        namespace = await loadHowler();
      } catch {
        lastReason = 'unsupported';
        return { supported: false, reason: 'unsupported', sampleRate: 0 };
      }

      const namespaceHowler = namespace?.Howler ?? null;
      const liveContext = namespaceHowler?.ctx ?? null;
      const liveMaster = namespaceHowler?.masterGain ?? null;
      if (!liveContext || !liveMaster || typeof liveContext.createAnalyser !== 'function') {
        // No cue has played yet, so Howler has not created its graph.
        lastReason = 'no-graph';
        return { supported: false, reason: 'no-graph', sampleRate: 0 };
      }
      if (liveContext.state !== 'running') {
        // A suspended context produces exact zeros. Measuring it and reporting
        // "silent" would be a false result; say why instead.
        lastReason = 'context-suspended';
        return { supported: false, reason: 'context-suspended', sampleRate: 0 };
      }

      try {
        const node = liveContext.createAnalyser();
        node.fftSize = fftSize;
        node.smoothingTimeConstant = smoothing;
        const mute = liveContext.createGain();
        mute.gain.value = 0;
        liveMaster.connect(node);
        node.connect(mute);
        mute.connect(liveContext.destination);

        analyser = node;
        silent = mute;
        master = liveMaster;
        context = liveContext;
        howler = namespaceHowler;
        lastReason = null;
        return { supported: true, reason: null, sampleRate: liveContext.sampleRate ?? 0 };
      } catch {
        releaseNodes();
        lastReason = 'unsupported';
        return { supported: false, reason: 'unsupported', sampleRate: 0 };
      }
    })();

    try {
      return await attaching;
    } finally {
      attaching = null;
    }
  }

  /** One 2048-sample frame of the live mix, or null when no tap is attached. */
  function sample() {
    if (!analyser) return null;
    if (!data || data.length !== analyser.fftSize) data = new Float32Array(analyser.fftSize);
    try {
      analyser.getFloatTimeDomainData(data);
    } catch {
      releaseNodes();
      lastReason = 'unsupported';
      return null;
    }
    return analyseSamples(data, context?.sampleRate ?? 0);
  }

  /**
   * Samples the live mix for a short window and reports its loudest frame.
   *
   * A single frame can land on silence between two hits; a few hundred
   * milliseconds covers a cue's body. The loudest frame is the one comparable
   * with the reference's loudest window.
   */
  async function sampleWindow({ frames = 250, intervalMs = 20, isPlaying = null } = {}) {
    const count = Math.max(1, Math.min(600, Math.round(frames)));
    const results = [];
    let withSignalSoFar = 0;
    let wasPlaying = false;
    for (let index = 0; index < count; index += 1) {
      const metrics = sample();
      if (metrics) {
        results.push(metrics);
        if (metrics.rms > SIGNAL_FLOOR_RMS) withSignalSoFar += 1;
      }
      if (index >= count - 1) break;
      // Stop once the cue has finished rather than holding the tap open for the
      // whole cap. "Finished" only means anything after the cue was seen
      // playing: before Howler starts a sound it has no active sound at all, and
      // stopping then would measure silence and call it a quiet cue.
      if (typeof isPlaying === 'function') {
        let playing = true;
        try {
          playing = isPlaying() !== false;
        } catch {
          playing = false;
        }
        if (playing) wasPlaying = true;
        else if (wasPlaying) break;
      }
      await wait(intervalMs);
    }
    if (results.length === 0) {
      return {
        supported: false,
        reason: lastReason ?? 'no-samples',
        metrics: null,
        frames: 0,
        framesWithSignal: 0,
      };
    }

    let loudest = results[0];
    for (const metrics of results) {
      if (metrics.rms > loudest.rms) loudest = metrics;
    }
    const withSignal = withSignalSoFar;
    if (withSignal === 0) {
      return { supported: false, reason: 'no-samples', metrics: null, frames: results.length, framesWithSignal: 0 };
    }
    return {
      supported: true,
      reason: null,
      // Level and clipping come from the loudest frame; balance and centroid from
      // the whole sampled window, weighted by energy.
      metrics: { ...loudest, aggregate: energyWeighted(results) },
      frames: results.length,
      framesWithSignal: withSignal,
    };
  }

  return {
    get supported() {
      return Boolean(analyser);
    },
    get reason() {
      return analyser ? null : lastReason;
    },
    get sampleRate() {
      return context?.sampleRate ?? 0;
    },
    get contextState() {
      return context?.state ?? null;
    },
    get fftSize() {
      return analyser?.fftSize ?? fftSize;
    },
    /**
     * The audio context the tap attached to. The reference cache decodes on this
     * same context, so the Workbench never creates a second one.
     */
    get context() {
      return context;
    },
    /** The Howler namespace the tap attached to, for sound-count checks. */
    get howler() {
      return howler;
    },
    /** Serialisable capability description, safe to return from an API call. */
    capabilities() {
      return {
        supported: Boolean(analyser),
        reason: analyser ? null : lastReason,
        sampleRate: context?.sampleRate ?? 0,
        contextState: context?.state ?? howler?.ctx?.state ?? null,
        fftSize: analyser?.fftSize ?? fftSize,
        smoothing,
      };
    },
    attach,
    sample,
    sampleWindow,
    dispose() {
      disposed = true;
      releaseNodes();
    },
  };
}

/**
 * Decodes the same-origin recordings the Workbench compares against, on the
 * context Howler already created.
 *
 * The cache holds at most `max` entries in least-recently-used order, so a whole
 * cue catalogue cannot pin decoded PCM in memory.
 *
 * @param {{
 *   context?: any,
 *   max?: number,
 *   fftSize?: number,
 *   fetchImpl?: typeof fetch,
 * }} [options]
 */
export function createReferenceCache({
  context = null,
  max = MAX_DECODED_REFERENCES,
  fftSize = MEASUREMENT_FFT_SIZE,
  fetchImpl = typeof fetch === 'function' ? fetch : null,
} = {}) {
  const entries = new Map();

  function remember(url, metrics) {
    entries.set(url, metrics);
    while (entries.size > Math.max(1, max)) {
      const oldest = entries.keys().next().value;
      entries.delete(oldest);
    }
  }

  return {
    get size() {
      return entries.size;
    },
    /** Cached metrics for a URL without decoding again. */
    peek(url) {
      return entries.get(url) ?? null;
    },
    /**
     * Decodes (or returns the cached) reference for a same-origin recording.
     *
     * @param {string} url
     * @returns {Promise<object>} `{ supported, reason, metrics }`
     */
    async load(url) {
      if (!url || typeof url !== 'string') {
        return { supported: false, reason: 'no-source', metrics: null, cached: false };
      }
      if (entries.has(url)) {
        const metrics = entries.get(url);
        entries.delete(url);
        entries.set(url, metrics);
        return { supported: true, reason: null, metrics, cached: true };
      }
      if (!context || typeof context.decodeAudioData !== 'function') {
        return { supported: false, reason: 'no-context', metrics: null, cached: false };
      }
      if (typeof fetchImpl !== 'function') {
        return { supported: false, reason: 'no-fetch', metrics: null, cached: false };
      }

      let bytes;
      try {
        const response = await fetchImpl(url, { cache: 'force-cache' });
        if (!response || response.ok === false) {
          return { supported: false, reason: 'fetch-failed', metrics: null, cached: false };
        }
        bytes = await response.arrayBuffer();
      } catch {
        return { supported: false, reason: 'fetch-failed', metrics: null, cached: false };
      }

      let buffer;
      try {
        buffer = await context.decodeAudioData(bytes);
      } catch {
        return { supported: false, reason: 'decode-failed', metrics: null, cached: false };
      }

      let metrics = null;
      try {
        const channel = buffer?.getChannelData?.(0);
        metrics = analysePcm(channel, buffer?.sampleRate ?? context.sampleRate, { fftSize });
      } catch {
        metrics = null;
      }
      if (!metrics) {
        return { supported: false, reason: 'no-samples', metrics: null, cached: false };
      }

      remember(url, metrics);
      return { supported: true, reason: null, metrics, cached: false };
    },
    dispose() {
      entries.clear();
    },
  };
}

/**
 * Applies a preview volume multiplier and playback rate to an already-loaded
 * Howl.
 *
 * This is the whole point of the tuning control: `volume()` and `rate()` change
 * the existing sound in place. Nothing is downloaded, decoded, reloaded or
 * re-created, so a setting can be judged without the artefact a reload would add.
 *
 * @param {any} sound An existing Howl.
 * @param {{ authoredVolume?: number, volume?: number, rate?: number }} [tuning]
 * @returns {object|null} The applied tuning, or null for a missing sound.
 */
/**
 * The rate a Howl reports, or `fallback` when the sound cannot answer.
 *
 * @param {any} sound
 * @param {number} fallback
 * @returns {number}
 */
function currentRate(sound, fallback) {
  try {
    const reported = sound.rate();
    return Number.isFinite(reported) && reported > 0 ? reported : fallback;
  } catch {
    return fallback;
  }
}

export function applyPreviewTuning(sound, { authoredVolume = 1, volume = 1, rate = 1 } = {}) {
  if (!sound || typeof sound.volume !== 'function') return null;

  const multiplier = clamp(Number(volume), PREVIEW_LIMITS.volume.min, PREVIEW_LIMITS.volume.max);
  const authored = clamp(Number(authoredVolume) || 0, 0, 1);
  const targetVolume = clamp(authored * multiplier, 0, 1);
  const targetRate = clamp(Number(rate), PREVIEW_LIMITS.rate.min, PREVIEW_LIMITS.rate.max);

  sound.volume(targetVolume);

  // Apply the requested rate even when it is 1. A preview at 1.25x that is set
  // back to 1x has to return the loaded sound to its authored speed: reporting
  // `rate: 1` without calling `rate(1)` left the Howl playing fast while the
  // comparison believed it was unit-rate and skipped its own guard.
  let appliedRate = 1;
  let rateError = null;
  if (typeof sound.rate === 'function') {
    try {
      sound.rate(targetRate);
      // Howler queues a rate change until the sound is loaded, so the rate that
      // will apply is the requested one. Reading it back inside that window
      // would report the stale value and look like the change was refused.
      appliedRate = targetRate;
    } catch (error) {
      rateError = error instanceof Error ? error.message : String(error);
      // A refused change leaves whatever rate the sound already had, so report
      // that instead of assuming the requested one took effect.
      appliedRate = currentRate(sound, 1);
    }
  } else if (targetRate !== 1) {
    rateError = 'rate-unsupported';
  }

  return {
    volume: round(targetVolume, 4),
    multiplier: round(multiplier, 4),
    rate: round(appliedRate, 4),
    rateError,
  };
}

/**
 * Puts one sound back to the volume and rate the catalogue authored.
 *
 * @param {any} sound
 * @param {{ authoredVolume?: number }} [options]
 * @returns {{ volume: number, rate: number }|null}
 */
export function restoreAuthoredTuning(sound, { authoredVolume = 1 } = {}) {
  if (!sound || typeof sound.volume !== 'function') return null;
  const authored = clamp(Number(authoredVolume) || 0, 0, 1);
  sound.volume(authored);
  if (typeof sound.rate === 'function') {
    try {
      sound.rate(1);
    } catch {
      // A cue that refuses a rate change already plays at its authored rate.
    }
  }
  return { volume: round(authored, 4), rate: 1 };
}

/** A stable, serialisable summary of one measurement for the API and evidence. */
export { summarise as summariseMeasurement };
