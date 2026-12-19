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
    file: 'lucky-meter-percentage-counter.wav',
    duration: 9.4,
    bytes: 829_124,
    mixkit: '1053',
    title: 'Ticking counter',
  },
  {
    file: 'lucky-meter-message-write.wav',
    duration: 0.8,
    bytes: 70_604,
    mixkit: '2367',
    title: 'Writing with a pen on paper',
  },
  {
    file: 'lucky-meter-spark-write.wav',
    duration: 0.68,
    bytes: 60_022,
    mixkit: '2369',
    title: 'Writing scribble on paper',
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
    duration: 0.46,
    bytes: 40_616,
    mixkit: '1317',
    title: 'Water bubble',
  },
  {
    file: 'lucky-meter-number-arrival.wav',
    duration: 2.2,
    bytes: 194_086,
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
  it('ships eight valid mono 44.1 kHz 16-bit WAVs with bounded peaks and no clipping', () => {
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
    // The retired wine-glass tick and the old immutable-URL water/counter
    // filename are gone from the shipped set.
    for (const retired of [
      'lucky-meter-percentage-tick.wav',
      'lucky-meter-percentage-motion.wav',
    ]) {
      expect(existsSync(join(process.cwd(), 'public/sounds', retired))).toBe(
        false,
      );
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

  it('ships the slowed natural counter for percentage generation with short mechanical spaces and a clean fade', () => {
    const motion = readWav('lucky-meter-percentage-counter.wav');
    expect(motion.duration).toBeCloseTo(9.4, 6);
    expect(motion.peak).toBeCloseTo(0.86, 2);
    expect(motion.rms).toBeGreaterThan(0.025);
    expect(motion.rms).toBeLessThan(0.035);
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

    // The real mechanical counter has a regular pulse train with brief natural
    // spaces, not a continuous noise floor: every half-second window of the
    // active body carries real ticks, without any sustained loud bed.
    const bodyBins = [];
    for (let start = 0.3; start + 0.5 <= 8.8; start += 0.05) {
      const rms = windowRms(start, start + 0.5);
      bodyBins.push(rms);
      expect(rms, `motion window ${start.toFixed(2)} s`).toBeGreaterThan(0.02);
      expect(rms, `motion window ${start.toFixed(2)} s`).toBeLessThan(0.06);
    }
    expect(bodyBins.length).toBeGreaterThan(150);
    expect(Math.max(...bodyBins) / Math.min(...bodyBins)).toBeLessThan(2);

    // The natural inter-tick spaces stay short at asset level; no 50 ms run
    // drops below 0.002 RMS for longer than 0.15 s in the active body.
    let quietRun = 0;
    let longestQuietRun = 0;
    for (let start = 0.3; start + 0.05 <= 8.8; start += 0.05) {
      if (windowRms(start, start + 0.05) < 0.002) {
        quietRun += 1;
        longestQuietRun = Math.max(longestQuietRun, quietRun * 0.05);
      } else {
        quietRun = 0;
      }
    }
    expect(longestQuietRun).toBeLessThanOrEqual(0.15);

    // The asset starts and ends at silence, its own 280 ms fade starts at
    // 9.12 s inside the cue's 300 ms fade, and the component stop slack ends
    // it at 11.3 s.
    expect(windowRms(0, 0.02)).toBeLessThan(0.005);
    expect(windowRms(9.38, 9.4)).toBeLessThan(0.005);
    expect(windowRms(9.04, 9.12)).toBeLessThan(windowRms(8.8, 9.04));
    expect(windowRms(9.1, 9.4)).toBeLessThan(windowRms(4, 6) * 0.7);
    expect(windowRms(8.8, 8.86)).toBeGreaterThan(windowRms(9.38, 9.4) * 10);
  });

  it('ships the natural Meteor burn replacement with immediate ignition and no legacy ring-out', () => {
    const burn = readWav('lucky-meter-meteor-burn.wav');
    expect(
      statSync(
        join(process.cwd(), 'public/sounds', 'lucky-meter-meteor-burn.wav'),
      ).size,
    ).toBe(60_020);
    expect(burn.duration).toBeCloseTo(0.68, 3);
    expect(burn.peak).toBeCloseTo(0.72, 2);
    expect(burn.rms).toBeGreaterThan(0.11);
    expect(burn.rms).toBeLessThan(0.14);
    expect(burn.clipped).toBe(0);

    const samples = burn.wav;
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
    expect(windowRms(0, 0.12)).toBeGreaterThan(0.08);
    expect(windowRms(0.1, 0.46)).toBeGreaterThan(0.05);
    expect(windowRms(0.46, 0.68)).toBeLessThan(0.01);
    expect(windowRms(0.66, 0.68)).toBeLessThan(0.005);
    // The legacy ringing MP3 stays on disk for traceability but is replaced by
    // the new WAV derivative in the Lucky Meter mapping.
    expect(
      existsSync(join(process.cwd(), 'public/sounds', 'mixkit-meteor.mp3')),
    ).toBe(true);
  });

  it('isolates the natural droplet and single-bell arrival without secondary chimes', () => {
    const vessel = readWav('lucky-meter-vessel-full.wav');
    expect(vessel.duration).toBeCloseTo(0.46, 3);
    expect(vessel.peak).toBeCloseTo(0.72, 2);
    expect(vessel.rms).toBeGreaterThan(0.07);
    expect(vessel.rms).toBeLessThan(0.11);

    const arrival = readWav('lucky-meter-number-arrival.wav');
    expect(arrival.duration).toBeCloseTo(2.2, 2);
    expect(arrival.peak).toBeCloseTo(0.86, 2);
    expect(arrival.rms).toBeGreaterThan(0.14);
    expect(arrival.rms).toBeLessThan(0.2);

    const message = readWav('lucky-meter-message-write.wav');
    expect(message.duration).toBeCloseTo(0.8, 2);
    expect(message.peak).toBeCloseTo(0.7, 2);
    const spark = readWav('lucky-meter-spark-write.wav');
    expect(spark.duration).toBeCloseTo(0.68, 2);
    expect(spark.peak).toBeCloseTo(0.7, 2);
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
    // The old granular motion bed and layered chimes are no longer sources.
    expect(doc).not.toContain('0x5eed2936');
    expect(doc).not.toContain('granular overlap-add');
    expect(doc).not.toContain('Wine glass clink');
    expect(doc).not.toContain('Cinematic church bell hit');
    expect(doc).not.toContain('Relaxing bell chime');
    expect(doc).toContain('percentage-motion');
    expect(doc).toContain('Spec 322');
    expect(doc).not.toMatch(/percentage-motion\.wav`\s*\|\s*Mixkit 3126/);
    expect(doc).toContain(
      'specs/320-lucky-meter-natural-audio/evidence/measurements.md',
    );
    expect(doc).toContain(
      'specs/322-lucky-meter-audio-refinement/evidence/measurements.md',
    );

    const cinematic = readFileSync(
      join(
        process.cwd(),
        'public/sounds/lucky-meter-cinematic-audio-sources.md',
      ),
      'utf8',
    );
    expect(cinematic).toContain('lucky-meter-instrument-audio-sources.md');
    expect(cinematic).toContain('20-key set and 20 files');
    expect(cinematic).not.toContain('21-key set and 22 files');
    expect(cinematic).toContain('lucky-meter-meteor-burn.wav');
    expect(cinematic).toContain('Mixkit 1326');
    expect(cinematic).toContain(
      'specs/322-lucky-meter-audio-refinement/evidence/measurements.md',
    );
    expect(cinematic).not.toContain('`meteorBurn` → `mixkit-meteor.mp3`');
    for (const [id, title] of [
      ['3023', 'Burning asteroide flyby'],
      ['2405', 'Thunder strike in storm'],
      ['2989', 'Fireworks bang in sky'],
      ['1326', 'Fast ignition fire'],
    ]) {
      expect(cinematic).toContain(id);
      expect(cinematic).toContain(title);
    }
    // The old recordings remain available for their other owners.
    for (const retained of [
      'freesound_community-starship-rail-gun-charge-35904.mp3',
      'mixkit-magic-sparkles.mp3',
      'crystal-ball-leaf.mp3',
      'crystal-ball-leaf.wav',
      'chime-sound.mp3',
      'electrical_arc.mp3',
      'standard_electrical_arc.mp3',
      'mixkit-magical-impact.mp3',
      'mixkit-meteor.mp3',
    ]) {
      expect(
        existsSync(join(process.cwd(), 'public/sounds', retained)) ||
          existsSync(join(process.cwd(), 'public', retained)),
        retained,
      ).toBe(true);
    }
  });
});
