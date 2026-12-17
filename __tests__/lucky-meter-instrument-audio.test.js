import { readFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Static integrity checks for the Lucky Meter reading identities.
 *
 * These verify the shipped WAV derivatives (format, duration, peak, RMS,
 * clipping) and the documented Mixkit sources. The actual mix levels and timing
 * are measured with OfflineAudioContext in tests/visual/lucky-meter-audio-mix.spec.ts.
 */

const READING_ASSETS = [
  {
    file: 'lucky-meter-wheel-turn.wav',
    duration: 4.4,
    bytes: 388_124,
    mixkit: '2642',
    title: 'Noise of spinning rattle',
  },
  {
    file: 'lucky-meter-wheel-stop.wav',
    duration: 0.34,
    bytes: 30_032,
    mixkit: '2858',
    title: 'Gear metallic lock sound',
  },
  {
    file: 'lucky-meter-percentage-tick.wav',
    duration: 0.36,
    bytes: 31_796,
    mixkit: '2936',
    title: 'Wine glass clink',
  },
  {
    file: 'lucky-meter-percentage-motion.wav',
    duration: 9.4,
    bytes: 829_124,
    mixkit: '2936',
    title: 'Wine glass clink',
  },
  {
    file: 'lucky-meter-colour-pour.wav',
    duration: 2.0,
    bytes: 176_444,
    mixkit: '1324',
    title: 'Pouring water to glass',
  },
  {
    file: 'lucky-meter-vessel-full.wav',
    duration: 0.7,
    bytes: 61_784,
    mixkit: '1317',
    title: 'Water bubble',
  },
  {
    file: 'lucky-meter-number-arrival.wav',
    duration: 2.2,
    bytes: 194_084,
    mixkit: '930',
    title: 'Bell of promise',
  },
];

function readWav(file) {
  const path = join(process.cwd(), 'public/sounds', file);
  const wav = readFileSync(path);
  expect(wav.subarray(0, 4).toString('ascii')).toBe('RIFF');
  expect(wav.subarray(8, 12).toString('ascii')).toBe('WAVE');
  expect(wav.subarray(12, 16).toString('ascii')).toBe('fmt ');
  expect(wav.readUInt16LE(20)).toBe(1); // PCM
  const channels = wav.readUInt16LE(22);
  const sampleRate = wav.readUInt32LE(24);
  const bits = wav.readUInt16LE(34);
  expect(channels).toBe(1);
  expect(sampleRate).toBe(44_100);
  expect(bits).toBe(16);
  expect(wav.subarray(36, 40).toString('ascii')).toBe('data');
  const dataBytes = wav.readUInt32LE(40);
  expect(dataBytes).toBe(wav.byteLength - 44);
  const sampleCount = dataBytes / 2;
  let peak = 0;
  let sumSquares = 0;
  let clipped = 0;
  for (let offset = 44; offset < wav.byteLength; offset += 2) {
    const value = wav.readInt16LE(offset) / 32_768;
    const magnitude = Math.abs(value);
    if (magnitude > peak) peak = magnitude;
    if (magnitude >= 0.999) clipped += 1;
    sumSquares += value * value;
  }
  return {
    wav,
    peak,
    rms: Math.sqrt(sumSquares / sampleCount),
    clipped,
    duration: sampleCount / sampleRate,
  };
}

describe('Lucky Meter reading audio assets', () => {
  it('ships seven valid mono 44.1 kHz 16-bit WAVs with bounded peaks and no clipping', () => {
    for (const asset of READING_ASSETS) {
      const path = join(process.cwd(), 'public/sounds', asset.file);
      expect(existsSync(path), asset.file).toBe(true);
      expect(statSync(path).size, asset.file).toBe(asset.bytes);
      const measured = readWav(asset.file);
      expect(measured.duration, asset.file).toBeCloseTo(asset.duration, 2);
      expect(measured.peak, asset.file).toBeGreaterThan(0.5);
      expect(measured.peak, asset.file).toBeLessThanOrEqual(0.9);
      expect(measured.rms, asset.file).toBeGreaterThan(0.02);
      expect(measured.clipped, asset.file).toBe(0);
    }
  });

  it('keeps the wheel rotation long enough for the whole 4,400 ms window and the stop detent short', () => {
    const wheel = readWav('lucky-meter-wheel-turn.wav');
    const stop = readWav('lucky-meter-wheel-stop.wav');
    expect(wheel.duration).toBeCloseTo(4.4, 6);
    expect(stop.duration).toBeLessThanOrEqual(0.35);
    // The final 100 ms of the rotation derivative fades out cleanly; the main
    // body stays active through most of the wheel window.
    const samples = wheel.wav;
    const lastWindowEnergy = (fromSeconds) => {
      let sum = 0;
      let count = 0;
      for (
        let offset = 44 + Math.round(fromSeconds * 44_100) * 2;
        offset < samples.byteLength;
        offset += 2
      ) {
        const value = samples.readInt16LE(offset) / 32_768;
        sum += value * value;
        count += 1;
      }
      return Math.sqrt(sum / Math.max(1, count));
    };
    expect(lastWindowEnergy(4.3)).toBeLessThan(0.02);
    expect(lastWindowEnergy(3.0)).toBeGreaterThan(0.05);
  });

  it('keeps the percentage motion bed continuous, faded and long enough for the 9,400 ms generation window', () => {
    const motion = readWav('lucky-meter-percentage-motion.wav');
    expect(motion.duration).toBeCloseTo(9.4, 6);
    expect(motion.peak).toBeCloseTo(0.56, 2);
    expect(motion.rms).toBeGreaterThan(0.08);
    expect(motion.rms).toBeLessThan(0.13);
    expect(motion.clipped).toBe(0);

    const samples = motion.wav;
    const windowRms = (fromSeconds, toSeconds) => {
      let sum = 0;
      let count = 0;
      const from = Math.max(0, Math.round(fromSeconds * 44_100));
      const to = Math.min(
        Math.floor(samples.byteLength - 44) / 2,
        Math.round(toSeconds * 44_100),
      );
      for (let sample = from; sample < to; sample += 1) {
        const value = samples.readInt16LE(44 + sample * 2) / 32_768;
        sum += value * value;
        count += 1;
      }
      return Math.sqrt(sum / Math.max(1, count));
    };

    // The body is continuously available: no 50 ms slice from 0.3 s to 8.8 s
    // drops below 0.02 RMS, and no slice spikes like a loud transient.
    const bodyBins = [];
    for (let start = 0.3; start + 0.05 <= 8.8; start += 0.05) {
      const rms = windowRms(start, start + 0.05);
      bodyBins.push(rms);
      expect(rms, `motion slice ${start.toFixed(2)} s`).toBeGreaterThan(0.02);
      expect(rms, `motion slice ${start.toFixed(2)} s`).toBeLessThan(0.25);
    }
    expect(bodyBins.length).toBeGreaterThan(150);
    expect(Math.max(...bodyBins) / Math.min(...bodyBins)).toBeLessThan(5);

    // The asset starts and ends at silence with a gradual fade-out inside the
    // final 540 ms; the component envelope finishes the last settle at 11.3 s.
    expect(windowRms(0, 0.02)).toBeLessThan(0.005);
    expect(windowRms(9.38, 9.4)).toBeLessThan(0.005);
    expect(windowRms(9.1, 9.4)).toBeLessThan(windowRms(4, 6) * 0.6);
    expect(windowRms(8.8, 8.86)).toBeGreaterThan(windowRms(9.38, 9.4) * 10);
  });

  it('documents every Mixkit source, licence and derivative in the sources doc', () => {
    const docPath = join(
      process.cwd(),
      'public/sounds/lucky-meter-instrument-audio-sources.md',
    );
    expect(existsSync(docPath)).toBe(true);
    const doc = readFileSync(docPath, 'utf8');
    expect(doc).toMatch(/Mixkit Sound\s+Effects Free License/);
    expect(doc).toContain('https://mixkit.co/license/modal/sfxFree/');
    for (const asset of READING_ASSETS) {
      expect(doc, asset.file).toContain(asset.file);
      expect(doc, asset.mixkit).toContain(asset.mixkit);
      expect(doc, asset.title).toContain(asset.title);
    }
    // A second recording is layered into the vessel-full and arrival files.
    for (const extra of ['1317', '2936', '619', '3109']) {
      expect(doc).toContain(extra);
    }

    const cinematic = readFileSync(
      join(
        process.cwd(),
        'public/sounds/lucky-meter-cinematic-audio-sources.md',
      ),
      'utf8',
    );
    expect(doc).toContain('granular overlap-add');
    expect(doc).toContain('0x5eed2936');
    expect(doc).toContain('percentage-motion');
    expect(doc).toContain('preview-percentage-motion.wav');
    expect(doc).toContain('number-depart');
    expect(cinematic).toContain('lucky-meter-instrument-audio-sources.md');
    expect(cinematic).toContain('21-key set and 22 files');
    expect(cinematic).not.toContain('20-key set and 21 files');
    expect(cinematic).not.toContain('16-key set and 17 files');
    // The old recordings remain available for their other owners.
    for (const retained of [
      'freesound_community-starship-rail-gun-charge-35904.mp3',
      'mixkit-magic-sparkles.mp3',
    ]) {
      expect(
        existsSync(join(process.cwd(), 'public/sounds', retained)) ||
          existsSync(join(process.cwd(), 'public', retained)),
        retained,
      ).toBe(true);
    }
  });
});
