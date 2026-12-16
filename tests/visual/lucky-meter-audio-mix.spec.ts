import { expect, test } from '@playwright/test';
import { LUCKY_METER_SOUND_SOURCES } from '../../app/lib/lucky-meter/audio';
import {
  EVENT_CUE_LAYERS,
  getCueLayers,
  getThunderCue,
  getThunderDelayMs,
} from '../../app/lib/lucky-meter/event-audio';
import {
  WILLOW_CRACKLE_DELAY_MS,
  getFinaleCrackleSchedule,
} from '../../app/lib/lucky-meter/firework-finale';

/**
 * Measures all three celebration tiers against the real shipped recordings
 * using Chromium's OfflineAudioContext. No audio device is needed and no
 * subjective listening claim is made: these are signal measurements of the
 * production cue map, gains, rates, envelopes, recordings and timing helpers.
 *
 * Only the peak, RMS, onset and tail thresholds are authored here, so changing
 * the live mix changes what these tests measure.
 */

type Layer = {
  url: string;
  rate: number;
  volume: number;
  atSeconds: number;
  fadeInMs?: number;
  fadeOutAtMs?: number;
  fadeOutMs?: number;
  // Willow crackle is faded and stopped by the engine's spark-timed markers.
  stopAtSeconds?: number;
  fadeAtSeconds?: number;
  fadeMs?: number;
};

type Job = {
  layers: Layer[];
  seconds: number;
  tailStart?: number;
};

type Measurement = {
  peak: number;
  rms2300: number;
  rmsAll: number;
  clipped: number;
  onset: number;
  activeEnd: number;
  tailRms?: number;
};

function layersFor(cue: string, atSeconds = 0): Layer[] {
  if (!EVENT_CUE_LAYERS[cue]) throw new Error(`Unknown production cue: ${cue}`);
  return getCueLayers(cue, () => 0.5).map((layer) => {
    const source = LUCKY_METER_SOUND_SOURCES[layer.sound];
    if (!source?.src?.length) {
      throw new Error(
        `Production cue ${cue} uses an unknown sound: ${layer.sound}`,
      );
    }
    return {
      url: source.src[0],
      rate: layer.rate,
      volume: layer.volume,
      atSeconds: atSeconds + (layer.delayMs ?? 0) / 1000,
      ...(Number.isFinite(layer.fadeInMs) ? { fadeInMs: layer.fadeInMs } : {}),
      ...(Number.isFinite(layer.fadeOutAtMs)
        ? { fadeOutAtMs: layer.fadeOutAtMs }
        : {}),
      ...(Number.isFinite(layer.fadeOutMs)
        ? { fadeOutMs: layer.fadeOutMs }
        : {}),
    };
  });
}

const METEOR_JOBS: Record<string, Job> = {
  meteorEnter: { layers: layersFor('meteor-enter', 0), seconds: 2.5 },
  meteorImpact: { layers: layersFor('meteor-impact', 0), seconds: 2.5 },
  meteorPass: {
    layers: [
      ...layersFor('meteor-enter', 0),
      ...layersFor('meteor-impact', 0.75),
    ],
    seconds: 3,
  },
  meteorFinale: {
    layers: [
      ...layersFor('meteor-finale', 0),
      ...layersFor('meteor-finale-impact', 0.8),
    ],
    seconds: 3,
  },
};

const LIGHTNING_STRIKE_TIMES = [0.22, 1.42, 2.62, 3.82, 5.02, 6.22];
const LIGHTNING_DEPTHS = [0.5, 0.95, 1.45, 0.5, 0.95, 1.45];
const lightningSequence: Layer[] = [];
LIGHTNING_STRIKE_TIMES.forEach((at, index) => {
  lightningSequence.push(...layersFor('lightning', at));
  const depth = LIGHTNING_DEPTHS[index];
  lightningSequence.push(
    ...layersFor(getThunderCue(depth), at + getThunderDelayMs(depth) / 1000),
  );
});
lightningSequence.push(...layersFor('lightning-finale', 9.7));
lightningSequence.push(
  ...layersFor('thunder-finale', 9.7 + getThunderDelayMs(1.9, true) / 1000),
);

const LIGHTNING_JOBS: Record<string, Job> = {
  lightning: { layers: layersFor('lightning', 0), seconds: 2.5 },
  lightningFinale: { layers: layersFor('lightning-finale', 0), seconds: 2.5 },
  thunderNear: { layers: layersFor('thunder-near', 0), seconds: 3.2 },
  thunderFar: { layers: layersFor('thunder-far', 0), seconds: 3.2 },
  thunderFinale: { layers: layersFor('thunder-finale', 0), seconds: 2.5 },
  lightningSequence: {
    layers: lightningSequence,
    seconds: 12.1,
    tailStart: 11.95,
  },
};

const openingLayers: Layer[] = [];
for (let index = 0; index < 7; index += 1) {
  const at = 0.6 + index * 0.72;
  openingLayers.push(...layersFor('firework-launch', at - 0.55));
  openingLayers.push(
    ...layersFor(
      index % 2 === 0 ? 'firework-burst' : 'firework-burst-silver',
      at,
    ),
  );
}

const finaleSchedule = getFinaleCrackleSchedule({
  finaleAtMs: 520,
  durationMs: 12000,
  willowCueAtMs: 520 + WILLOW_CRACKLE_DELAY_MS,
  lastSparkEndMs: 5100,
});
const finaleWithCrackleLayers: Layer[] = [
  ...layersFor('firework-finale', 0),
  ...layersFor('finale-boom', 0.52),
  ...layersFor('firework-willow', 0.66).map((layer) => ({
    ...layer,
    stopAtSeconds: finaleSchedule.stopAtMs / 1000,
    fadeAtSeconds: finaleSchedule.fadeAtMs / 1000,
    fadeMs: finaleSchedule.fadeMs,
  })),
];

const fullFireworksSchedule = getFinaleCrackleSchedule({
  finaleAtMs: 6400,
  durationMs: 12000,
  willowCueAtMs: 6400 + WILLOW_CRACKLE_DELAY_MS,
  lastSparkEndMs: 12500,
});
const fullFireworksLayers: Layer[] = [
  ...openingLayers,
  ...layersFor('firework-finale', (6400 - 520) / 1000),
  ...layersFor('finale-boom', 6400 / 1000),
  ...layersFor('firework-willow', (6400 + WILLOW_CRACKLE_DELAY_MS) / 1000).map(
    (layer) => ({
      ...layer,
      stopAtSeconds: fullFireworksSchedule.stopAtMs / 1000,
      fadeAtSeconds: fullFireworksSchedule.fadeAtMs / 1000,
      fadeMs: fullFireworksSchedule.fadeMs,
    }),
  ),
];

const FIREWORKS_JOBS: Record<string, Job> = {
  openingRed: { layers: layersFor('firework-burst', 0), seconds: 3 },
  openingSilver: { layers: layersFor('firework-burst-silver', 0), seconds: 3 },
  fireworksOpening: { layers: openingLayers, seconds: 5.6 },
  finaleBoomOnly: { layers: layersFor('finale-boom', 0.52), seconds: 5.5 },
  finaleWithCrackle: {
    layers: finaleWithCrackleLayers,
    seconds: 5.6,
    tailStart: finaleSchedule.stopAtMs / 1000 + 0.05,
  },
  fireworksFull: {
    layers: fullFireworksLayers,
    seconds: 12.2,
    tailStart: fullFireworksSchedule.stopAtMs / 1000 + 0.05,
  },
};

async function measure(
  page: import('@playwright/test').Page,
  jobs: Record<string, Job>,
) {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  return page.evaluate(async (input: Record<string, Job>) => {
    const SAMPLE_RATE = 48_000;
    const fileCache = new Map<string, AudioBuffer>();
    const decode = async (context: OfflineAudioContext, url: string) => {
      const cached = fileCache.get(url);
      if (cached) return cached;
      const response = await fetch(url);
      const buffer = await response.arrayBuffer();
      const decoded = await context.decodeAudioData(buffer);
      fileCache.set(url, decoded);
      return decoded;
    };

    const render = async (job: Job) => {
      const context = new OfflineAudioContext(
        2,
        Math.ceil(SAMPLE_RATE * job.seconds),
        SAMPLE_RATE,
      );
      for (const layer of job.layers) {
        const buffer = await decode(context, layer.url);
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.playbackRate.value = layer.rate;
        const gain = context.createGain();
        const start = Math.max(0, layer.atSeconds);
        const volume = layer.volume;
        const fadeIn = (layer.fadeInMs ?? 0) / 1000;
        const fadeOutAt =
          layer.fadeOutAtMs != null ? start + layer.fadeOutAtMs / 1000 : null;
        const fadeOut = (layer.fadeOutMs ?? 0) / 1000;

        if (fadeIn > 0) {
          gain.gain.setValueAtTime(0, start);
          gain.gain.linearRampToValueAtTime(volume, start + fadeIn);
        } else {
          gain.gain.setValueAtTime(volume, start);
        }
        if (fadeOutAt != null && fadeOut > 0) {
          gain.gain.setValueAtTime(volume, fadeOutAt);
          gain.gain.linearRampToValueAtTime(0, fadeOutAt + fadeOut);
        }
        if (layer.fadeAtSeconds != null && layer.fadeMs) {
          gain.gain.setValueAtTime(volume, layer.fadeAtSeconds);
          gain.gain.linearRampToValueAtTime(
            0,
            layer.fadeAtSeconds + layer.fadeMs / 1000,
          );
        }
        source.connect(gain);
        gain.connect(context.destination);
        source.start(start);
        const end =
          layer.stopAtSeconds != null
            ? layer.stopAtSeconds
            : fadeOutAt != null && fadeOut > 0
              ? fadeOutAt + fadeOut + 0.06
              : null;
        if (end != null) source.stop(Math.max(end, start + 0.01));
      }

      const rendered = await context.startRendering();
      const left = rendered.getChannelData(0);
      const right = rendered.getChannelData(1);
      const rmsSamples = Math.min(
        rendered.length,
        Math.round(2.3 * SAMPLE_RATE),
      );
      const tailStart =
        job.tailStart != null
          ? Math.round(job.tailStart * SAMPLE_RATE)
          : rendered.length;
      let peak = 0;
      let clipped = 0;
      let sumSquares = 0;
      let rmsSum = 0;
      let tailSum = 0;
      let tailSamples = 0;
      const window = Math.round(SAMPLE_RATE * 0.05);
      const envelope: number[] = [];
      for (let index = 0; index < rendered.length; index += 1) {
        const leftValue = left[index];
        const rightValue = right[index];
        const magnitude = Math.max(Math.abs(leftValue), Math.abs(rightValue));
        if (magnitude > peak) peak = magnitude;
        if (magnitude >= 0.999) clipped += 1;
        const power = (leftValue * leftValue + rightValue * rightValue) / 2;
        sumSquares += power;
        if (index < rmsSamples) rmsSum += power;
        if (index >= tailStart) {
          tailSum += power;
          tailSamples += 1;
        }
        if (index % window === 0) {
          let windowPower = 0;
          let count = 0;
          for (
            let sample = index;
            sample < Math.min(rendered.length, index + window);
            sample += 1
          ) {
            windowPower +=
              (left[sample] * left[sample] + right[sample] * right[sample]) / 2;
            count += 1;
          }
          envelope.push(Math.sqrt(windowPower / Math.max(1, count)));
        }
      }
      const envelopePeak = Math.max(...envelope);
      const first = envelope.findIndex((value) => value > envelopePeak * 0.03);
      let last = 0;
      envelope.forEach((value, index) => {
        if (value > envelopePeak * 0.02) last = index;
      });
      return {
        peak: Number(peak.toFixed(4)),
        rms2300: Number(Math.sqrt(rmsSum / rmsSamples).toFixed(4)),
        rmsAll: Number(Math.sqrt(sumSquares / rendered.length).toFixed(4)),
        clipped,
        onset: Number((first * 0.05).toFixed(2)),
        activeEnd: Number(((last + 1) * 0.05).toFixed(2)),
        ...(tailSamples > 0
          ? { tailRms: Number(Math.sqrt(tailSum / tailSamples).toFixed(5)) }
          : {}),
      };
    };

    const results: Record<string, Measurement> = {};
    for (const [name, job] of Object.entries(input)) {
      results[name] = await render(job);
    }
    return results;
  }, jobs);
}

test.describe('Lucky Meter celebration audio mix', () => {
  test('Meteor Shower: rush, sizzle and burn-out are immediate, short and never thunder', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop',
      'Audio mix is measured once.',
    );
    test.setTimeout(120_000);
    // The production cue map never borrows the lightning strike or thunder for
    // meteor effects; the strike itself is the immediate electrical arc.
    expect(LUCKY_METER_SOUND_SOURCES.impactLightning.src).toEqual([
      '/sounds/electrical_arc.mp3',
    ]);
    expect(LUCKY_METER_SOUND_SOURCES.impactMeteor.src).toEqual([
      '/sounds/lucky-meter-meteor-whoosh.wav',
    ]);
    expect(LUCKY_METER_SOUND_SOURCES.meteorSizzle.src).toEqual([
      '/sounds/lucky-meter-meteor-sizzle.wav',
    ]);
    expect(LUCKY_METER_SOUND_SOURCES.meteorBurn.src).toEqual([
      '/sounds/mixkit-meteor.mp3',
    ]);
    for (const cue of [
      'meteor-enter',
      'meteor-impact',
      'meteor-finale',
      'meteor-finale-impact',
    ]) {
      const sounds = getCueLayers(cue, () => 0.5).map((layer) => layer.sound);
      expect(sounds, cue).not.toContain('impactLightning');
      expect(sounds, cue).not.toContain('thunderRumble');
    }

    const measured = await measure(page, METEOR_JOBS);

    // The trimmed rush and sizzle start on the emitting frame: no leading gap.
    expect(measured.meteorEnter.onset).toBeLessThanOrEqual(0.05);
    expect(measured.meteorImpact.onset).toBeLessThanOrEqual(0.05);
    expect(measured.meteorEnter.peak).toBeLessThan(0.55);
    // Burn-out is a short burn thud, not a sustained explosion.
    expect(measured.meteorImpact.peak).toBeLessThan(0.5);
    expect(measured.meteorImpact.activeEnd).toBeLessThanOrEqual(0.75);
    expect(measured.meteorPass.peak).toBeLessThan(0.55);
    expect(measured.meteorPass.activeEnd).toBeLessThanOrEqual(1.5);
    // The finale meteor is clearly heavier than a regular pass.
    expect(measured.meteorFinale.peak).toBeLessThan(0.85);
    expect(measured.meteorFinale.peak).toBeGreaterThan(
      measured.meteorPass.peak * 1.5,
    );
    expect(measured.meteorFinale.rms2300).toBeGreaterThan(
      measured.meteorPass.rms2300 * 1.5,
    );
    expect(measured.meteorFinale.activeEnd).toBeLessThanOrEqual(1.9);
    for (const name of Object.keys(METEOR_JOBS)) {
      expect(measured[name].clipped, name).toBe(0);
    }
  });

  test('Lightning: strike is immediate, thunder is delayed and bounded, and the sequence never clips', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop',
      'Audio mix is measured once.',
    );
    test.setTimeout(120_000);
    expect(LUCKY_METER_SOUND_SOURCES.impactLightning.src).toEqual([
      '/sounds/electrical_arc.mp3',
    ]);
    expect(EVENT_CUE_LAYERS.lightning.map((layer) => layer.sound)).toEqual([
      'impactLightning',
    ]);
    expect(
      EVENT_CUE_LAYERS['lightning-finale'].map((layer) => layer.sound),
    ).toEqual(['impactLightning']);
    // Near thunder arrives sooner than far thunder; every delayed rumble fades
    // in and is bounded by its own fade-out.
    expect(getThunderDelayMs(1.45)).toBeLessThan(getThunderDelayMs(0.5));
    expect(getThunderDelayMs(1.9, true)).toBeGreaterThan(0);
    for (const cue of ['thunder-near', 'thunder-far', 'thunder-finale']) {
      const [layer] = getCueLayers(cue, () => 0.5);
      expect(layer.fadeInMs, cue).toBeGreaterThan(0);
      expect(layer.fadeOutAtMs, cue).toBeGreaterThan(0);
      expect(layer.fadeOutMs, cue).toBeGreaterThan(0);
    }
    expect(getThunderCue(0.5)).toBe('thunder-far');
    expect(getThunderCue(1.45)).toBe('thunder-near');

    const measured = await measure(page, LIGHTNING_JOBS);

    // The strike starts immediately and peaks inside its first active window.
    expect(measured.lightning.onset).toBeLessThanOrEqual(0.05);
    expect(measured.lightning.peak).toBeGreaterThan(0.6);
    expect(measured.lightning.peak).toBeLessThan(0.8);
    expect(measured.lightning.activeEnd).toBeLessThanOrEqual(2);
    expect(measured.lightningFinale.onset).toBeLessThanOrEqual(0.05);
    expect(measured.lightningFinale.peak).toBeLessThan(0.85);
    expect(measured.lightningFinale.rms2300).toBeGreaterThan(
      measured.lightning.rms2300 * 1.15,
    );
    // Thunder is softer than the strike, starts smoothly and is bounded.
    expect(measured.thunderNear.peak).toBeLessThan(measured.lightning.peak);
    expect(measured.thunderFinale.peak).toBeLessThan(
      measured.lightningFinale.peak,
    );
    expect(measured.thunderFinale.onset).toBeLessThanOrEqual(0.15);
    expect(measured.thunderFinale.activeEnd).toBeLessThanOrEqual(2);
    expect(measured.thunderFar.activeEnd).toBeLessThan(
      measured.thunderNear.activeEnd,
    );
    // A full sequence of six strikes plus the finale stays below clipping and
    // ends before the 12 s stage stops the audio.
    expect(measured.lightningSequence.peak).toBeLessThan(0.9);
    expect(measured.lightningSequence.clipped).toBe(0);
    expect(measured.lightningSequence.activeEnd).toBeLessThanOrEqual(12);
    expect(measured.lightningSequence.tailRms ?? 1).toBeLessThan(0.001);
    for (const name of Object.keys(LIGHTNING_JOBS)) {
      expect(measured[name].clipped, name).toBe(0);
    }
  });

  test('Fireworks: crisp pops, layered finale and spark-bounded crackle stay below clipping', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop',
      'Audio mix is measured once.',
    );
    test.setTimeout(120_000);
    expect(LUCKY_METER_SOUND_SOURCES.fireworkBurst.src).toEqual([
      '/sounds/lucky-meter-firework-burst.wav',
    ]);
    expect(LUCKY_METER_SOUND_SOURCES.fireworkBurstAlt.src).toEqual([
      '/sounds/lucky-meter-silver-burst.wav',
    ]);
    expect(LUCKY_METER_SOUND_SOURCES.willowCrackle.src).toEqual([
      '/sounds/lucky-meter-willow-crackle.wav',
    ]);
    // The engine's crackle schedule ends its fade at the visible last spark
    // and never runs past the stage's own duration.
    expect(fullFireworksSchedule.stopAtMs).toBe(12_000);
    expect(fullFireworksSchedule.fadeAtMs + fullFireworksSchedule.fadeMs).toBe(
      fullFireworksSchedule.stopAtMs,
    );

    const measured = await measure(page, FIREWORKS_JOBS);

    // Opening bursts are crisp and short, with no leading silence.
    expect(measured.openingRed.onset).toBeLessThanOrEqual(0.05);
    expect(measured.openingSilver.onset).toBeLessThanOrEqual(0.05);
    expect(measured.openingRed.peak).toBeLessThan(0.5);
    expect(measured.openingSilver.peak).toBeLessThan(0.4);
    expect(measured.openingRed.activeEnd).toBeLessThanOrEqual(1.6);
    expect(measured.openingSilver.activeEnd).toBeLessThanOrEqual(1.3);
    expect(measured.openingRed.rms2300).toBeGreaterThan(
      measured.openingSilver.rms2300,
    );
    // The packed finale layers stay below full scale while remaining clearly
    // louder than either opening pop.
    expect(measured.finaleBoomOnly.peak).toBeLessThan(0.85);
    expect(measured.finaleBoomOnly.rms2300).toBeGreaterThan(
      measured.openingRed.rms2300,
    );
    expect(measured.finaleWithCrackle.peak).toBeLessThan(0.96);
    expect(measured.finaleWithCrackle.peak).toBeGreaterThan(
      measured.openingRed.peak * 2,
    );
    expect(measured.finaleWithCrackle.peak).toBeGreaterThan(
      measured.openingSilver.peak * 3,
    );
    expect(measured.finaleWithCrackle.rms2300).toBeGreaterThan(
      measured.openingRed.rms2300 * 1.5,
    );
    expect(measured.finaleWithCrackle.rms2300).toBeGreaterThan(
      measured.openingSilver.rms2300 * 3,
    );
    // After the last spark's stop marker the crackle is actually silent.
    expect(measured.finaleWithCrackle.tailRms ?? 1).toBeLessThan(0.001);
    // The complete 12 s firework tier (opening rockets, bursts, finale rocket,
    // boom, crackle and spark-timed stop) stays below clipping and ends in
    // silence inside the stage window.
    expect(measured.fireworksFull.peak).toBeLessThan(0.96);
    expect(measured.fireworksFull.clipped).toBe(0);
    expect(measured.fireworksFull.activeEnd).toBeLessThanOrEqual(12);
    expect(measured.fireworksFull.tailRms ?? 1).toBeLessThan(0.001);
    expect(measured.fireworksFull.peak).toBeGreaterThan(
      measured.fireworksOpening.peak * 1.8,
    );
    for (const name of Object.keys(FIREWORKS_JOBS)) {
      expect(measured[name].clipped, name).toBe(0);
    }
  });
});
