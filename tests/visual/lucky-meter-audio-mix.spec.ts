import { expect, test } from '@playwright/test';
import {
  LUCKY_METER_CORE_SOUND_KEYS,
  LUCKY_METER_SOUND_SOURCES,
} from '../../app/lib/lucky-meter/audio';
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
import {
  PERCENTAGE_END_MS,
  PERCENTAGE_START_MS,
  getPercentageCueSchedule,
  getRevealCueSchedule,
} from '../../app/lib/lucky-meter/choreography';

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

type Window = [startSeconds: number, endSeconds: number];

type Slices = {
  startSeconds: number;
  endSeconds: number;
  stepSeconds: number;
};

type GapProbe = {
  startSeconds: number;
  endSeconds: number;
  thresholdRms: number;
  stepSeconds?: number;
};

type Job = {
  layers: Layer[];
  seconds: number;
  tailStart?: number;
  windows?: Record<string, Window>;
  slices?: Slices;
  gap?: GapProbe;
};

type WindowMeasurement = {
  peak: number;
  rms: number;
};

type Measurement = {
  peak: number;
  rms2300: number;
  rmsAll: number;
  clipped: number;
  onset: number;
  activeEnd: number;
  tailRms?: number;
  windows?: Record<string, WindowMeasurement>;
  slices?: number[];
  gap?: {
    thresholdRms: number;
    stepSeconds: number;
    binCount: number;
    belowThresholdBins: number;
    longestSeconds: number;
    longestStartSeconds: number;
    longestEndSeconds: number;
  };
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

// The production reading map, placed at the exact storyboard times reported by
// getRevealCueSchedule(). No free-form timing: the same helper the component
// uses drives every layer here.
const READING_SCHEDULE = getRevealCueSchedule();
const percentageSchedule = getPercentageCueSchedule();
const readingLayers: Layer[] = READING_SCHEDULE.flatMap(({ cue, atMs }) =>
  layersFor(cue, atMs / 1000),
);

const READING_JOBS: Record<string, Job> = {
  wheelTurn: {
    layers: layersFor('wheel-start', 0),
    seconds: 4.6,
    windows: { body: [0.3, 4.2], tail: [4.42, 4.6] },
  },
  wheelStop: {
    layers: layersFor('wheel-stop', 0),
    seconds: 0.8,
    windows: { detent: [0, 0.34], tail: [0.38, 0.8] },
  },
  tickPeak: {
    layers: layersFor('percentage-peak', 0),
    seconds: 0.8,
    windows: { body: [0, 0.38], tail: [0.45, 0.8] },
  },
  tickTrough: {
    layers: layersFor('percentage-trough', 0),
    seconds: 0.8,
    windows: { body: [0, 0.42], tail: [0.45, 0.8] },
  },
  tickRise: {
    layers: layersFor('percentage-rise', 0),
    seconds: 0.8,
    windows: { body: [0, 0.38], tail: [0.45, 0.8] },
  },
  tickSettle: {
    layers: layersFor('percentage-settle', 0),
    seconds: 0.8,
    windows: { body: [0, 0.42], tail: [0.45, 0.8] },
  },
  tickLand: {
    layers: layersFor('percentage-land', 0),
    seconds: 0.8,
    windows: { body: [0, 0.5], tail: [0.52, 0.8] },
  },
  colourPour: {
    layers: layersFor('colour-pour', 0),
    seconds: 2.4,
    windows: { body: [0.1, 1.95], tail: [2.05, 2.4] },
    slices: { startSeconds: 0.1, endSeconds: 1.95, stepSeconds: 0.2 },
  },
  vesselFull: {
    layers: layersFor('bowl-full', 0),
    seconds: 1.1,
    windows: { body: [0.02, 0.55], tail: [0.72, 1.1] },
  },
  numberDepart: {
    layers: layersFor('number-depart', 0),
    seconds: 0.6,
    windows: { body: [0, 0.28], tail: [0.32, 0.6] },
  },
  numberArrival: {
    layers: layersFor('number-reveal', 0),
    seconds: 2.6,
    windows: { body: [0.08, 2.1], tail: [2.25, 2.6] },
  },
  // Wheel-only lifecycle at the production times: rotation, detent and silence.
  wheelOnly: {
    layers: [...layersFor('wheel-start', 1.9), ...layersFor('wheel-stop', 6.3)],
    seconds: 7.2,
    tailStart: 6.8,
    windows: {
      beforeWheel: [0, 1.85],
      spin: [2.4, 6.2],
      detent: [6.3, 6.66],
      afterStop: [6.72, 7.2],
    },
  },
  // Continuous motion layer only, at production timing. The 0.003 RMS
  // threshold is about -50.5 dBFS: clearly above browser noise and well below
  // the measured motion body (~0.013 RMS), so it flags real dropouts rather
  // than normal level evolution during the settle fade.
  percentageMotionOnly: {
    layers: layersFor('percentage-motion', PERCENTAGE_START_MS / 1000),
    seconds: 11.8,
    tailStart: 11.35,
    gap: {
      startSeconds: PERCENTAGE_START_MS / 1000,
      endSeconds: PERCENTAGE_END_MS / 1000,
      thresholdRms: 0.003,
    },
    windows: {
      beforeStart: [0, 1.85],
      earlyBody: [2.2, 4.0],
      peakToTroughValley: [5.4, 6.2],
      afterWheelStop: [6.72, 7.7],
      betweenRiseSettle: [8.2, 9.9],
      beforeSettle: [10.4, 10.75],
      fadeOut: [11.05, 11.28],
      afterSettle: [11.32, 11.8],
    },
  },
  // Percentage-only lifecycle at the production times: the continuous motion
  // bed runs through the full generation window, the five accents punctuate
  // it, and both continue after the wheel stops. No wheel layer is present.
  percentageOnly: {
    layers: READING_SCHEDULE.filter(({ cue }) =>
      cue.startsWith('percentage-'),
    ).flatMap(({ cue, atMs }) => layersFor(cue, atMs / 1000)),
    seconds: 12,
    tailStart: 11.85,
    gap: {
      startSeconds: PERCENTAGE_START_MS / 1000,
      endSeconds: PERCENTAGE_END_MS / 1000,
      thresholdRms: 0.003,
    },
    windows: {
      beforeStart: [0, 1.85],
      earlyMotion: [2.4, 4.5],
      peak: [4.72, 5.08],
      valleyAfterPeak: [5.4, 6.2],
      trough: [6.224, 6.65],
      afterWheelStop: [6.72, 7.7],
      rise: [7.728, 8.1],
      betweenRiseSettle: [8.2, 9.9],
      settle: [9.984, 10.36],
      betweenSettleLand: [10.5, 11.25],
      land: [11.3, 11.78],
      afterLanding: [11.85, 12],
    },
  },
  // Cancellation model: the live wheel fades and stops 120 ms after the
  // component's stopReadingAudio hand-off, leaving silence to the end.
  cancelledAtWheel: {
    layers: layersFor('wheel-start', 1.9).map((layer) => ({
      ...layer,
      fadeAtSeconds: 2.5,
      fadeMs: 120,
      stopAtSeconds: 2.68,
    })),
    seconds: 7.5,
    tailStart: 2.75,
    windows: {
      beforeCancel: [2.3, 2.48],
      afterFade: [2.72, 4.5],
    },
  },
  readingFull: {
    layers: readingLayers,
    seconds: 20.2,
    tailStart: 19.96,
    gap: {
      startSeconds: PERCENTAGE_START_MS / 1000,
      endSeconds: PERCENTAGE_END_MS / 1000,
      thresholdRms: 0.003,
    },
    windows: {
      beforeWheel: [0, 1.85],
      wheelBody: [2.4, 6.25],
      detent: [6.3, 6.66],
      afterWheelGap: [6.72, 7.7],
      tickRise: [7.728, 8.1],
      betweenTicks: [8.2, 9.9],
      tickSettle: [9.984, 10.36],
      landingAndPour: [11.3, 11.66],
      pourBody: [11.4, 13.25],
      vesselFull: [13.3, 14.0],
      afterVesselGap: [14.15, 14.8],
      numberDepart: [14.8, 15.08],
      beforeArrival: [15.2, 17.7],
      arrivalBody: [17.7, 19.9],
    },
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
      const windowResults: Record<string, WindowMeasurement> = {};
      for (const [name, [startSeconds, endSeconds]] of Object.entries(
        job.windows ?? {},
      )) {
        const startIndex = Math.max(0, Math.round(startSeconds * SAMPLE_RATE));
        const endIndex = Math.min(
          rendered.length,
          Math.round(endSeconds * SAMPLE_RATE),
        );
        let windowPeak = 0;
        let windowSum = 0;
        let windowCount = 0;
        for (let sample = startIndex; sample < endIndex; sample += 1) {
          const l = left[sample];
          const r = right[sample];
          const magnitude = Math.max(Math.abs(l), Math.abs(r));
          if (magnitude > windowPeak) windowPeak = magnitude;
          windowSum += (l * l + r * r) / 2;
          windowCount += 1;
        }
        windowResults[name] = {
          peak: Number(windowPeak.toFixed(4)),
          rms: Number(
            Math.sqrt(windowSum / Math.max(1, windowCount)).toFixed(5),
          ),
        };
      }
      let sliceRms: number[] | undefined;
      if (job.slices) {
        sliceRms = [];
        const sliceStart = Math.max(
          0,
          Math.round(job.slices.startSeconds * SAMPLE_RATE),
        );
        const sliceEnd = Math.min(
          rendered.length,
          Math.round(job.slices.endSeconds * SAMPLE_RATE),
        );
        const step = Math.max(
          1,
          Math.round(job.slices.stepSeconds * SAMPLE_RATE),
        );
        for (let from = sliceStart; from + step <= sliceEnd; from += step) {
          let sliceSum = 0;
          for (let sample = from; sample < from + step; sample += 1) {
            const l = left[sample];
            const r = right[sample];
            sliceSum += (l * l + r * r) / 2;
          }
          sliceRms.push(Number(Math.sqrt(sliceSum / step).toFixed(5)));
        }
      }
      let gap: Measurement['gap'];
      if (job.gap) {
        const stepSeconds = job.gap.stepSeconds ?? 0.05;
        const stepSamples = Math.max(1, Math.round(stepSeconds * SAMPLE_RATE));
        const from = Math.max(
          0,
          Math.round(job.gap.startSeconds * SAMPLE_RATE),
        );
        const to = Math.min(
          rendered.length,
          Math.round(job.gap.endSeconds * SAMPLE_RATE),
        );
        let binCount = 0;
        let belowThresholdBins = 0;
        let run = 0;
        let longest = 0;
        let runStartSeconds = job.gap.startSeconds;
        let longestStartSeconds = job.gap.startSeconds;
        let longestEndSeconds = job.gap.startSeconds;
        for (
          let start = from;
          start + stepSamples <= to;
          start += stepSamples
        ) {
          let power = 0;
          for (let sample = start; sample < start + stepSamples; sample += 1) {
            const l = left[sample];
            const r = right[sample];
            power += (l * l + r * r) / 2;
          }
          const binRms = Math.sqrt(power / stepSamples);
          binCount += 1;
          if (binRms < job.gap.thresholdRms) {
            belowThresholdBins += 1;
            if (run === 0) runStartSeconds = start / SAMPLE_RATE;
            run += 1;
            if (run * stepSeconds > longest) {
              longest = run * stepSeconds;
              longestStartSeconds = runStartSeconds;
              longestEndSeconds = (start + stepSamples) / SAMPLE_RATE;
            }
          } else {
            run = 0;
          }
        }
        gap = {
          thresholdRms: job.gap.thresholdRms,
          stepSeconds,
          binCount,
          belowThresholdBins,
          longestSeconds: Number(longest.toFixed(2)),
          longestStartSeconds: Number(longestStartSeconds.toFixed(2)),
          longestEndSeconds: Number(longestEndSeconds.toFixed(2)),
        };
      }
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
        ...(Object.keys(windowResults).length > 0
          ? { windows: windowResults }
          : {}),
        ...(sliceRms ? { slices: sliceRms } : {}),
        ...(gap ? { gap } : {}),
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

test.describe('Lucky Meter reading audio mix', () => {
  test('Reading: wheel turns and settles, continuous percentage motion and ticks continue independently, pour fills the vessel and the number arrives as the culmination', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop',
      'Audio mix is measured once.',
    );
    test.setTimeout(120_000);

    // The reading map is exactly the production schedule and uses the seven
    // reading identities, not the retired charge-up, twinkle or sparkle.
    expect(READING_SCHEDULE).toHaveLength(12);
    expect(
      READING_SCHEDULE.filter(({ cue }) => cue.startsWith('percentage-')),
    ).toEqual([
      { cue: 'percentage-motion', atMs: PERCENTAGE_START_MS },
      ...percentageSchedule,
    ]);
    for (const [cue, source] of [
      ['wheel-start', 'wheelTurn'],
      ['wheel-stop', 'wheelStop'],
      ['percentage-motion', 'percentageMotion'],
      ['percentage-peak', 'percentageTick'],
      ['colour-pour', 'colourPour'],
      ['bowl-full', 'vesselFull'],
      ['number-reveal', 'numberArrival'],
    ] as const) {
      const sounds = getCueLayers(cue, () => 0.5).map((layer) => layer.sound);
      expect(sounds, cue).toContain(source);
      expect(LUCKY_METER_SOUND_SOURCES[source].src[0], source).toMatch(
        /^\/sounds\/lucky-meter-[a-z-]+\.wav$/,
      );
      expect(sounds, cue).not.toContain('buildup');
    }
    expect(
      getRevealCueSchedule().find(({ cue }) => cue === 'wheel-stop')?.atMs,
    ).toBe(6300);
    expect(
      getRevealCueSchedule().find(({ cue }) => cue === 'percentage-land')?.atMs,
    ).toBe(11300);
    // Every reading identity is in the core set, so constrained/entry phones
    // prepare the same seven recordings and therefore the same mix.
    expect(LUCKY_METER_CORE_SOUND_KEYS).toEqual(
      expect.arrayContaining([
        'wheelTurn',
        'wheelStop',
        'percentageTick',
        'percentageMotion',
        'colourPour',
        'vesselFull',
        'numberArrival',
      ]),
    );

    const measured = await measure(page, READING_JOBS);
    const w = (name: string, windowName: string) => {
      const value = measured[name]?.windows?.[windowName];
      if (!value) throw new Error(`Missing window ${name}.${windowName}`);
      return value;
    };

    // Wheel rotation: builds and stays full-bodied, ends inside the 4.4 s
    // window and leaves silence after its fade.
    expect(measured.wheelTurn.onset).toBeLessThanOrEqual(0.05);
    expect(measured.wheelTurn.peak).toBeGreaterThan(0.3);
    expect(measured.wheelTurn.peak).toBeLessThan(0.45);
    expect(measured.wheelTurn.activeEnd).toBeLessThanOrEqual(4.4);
    expect(measured.wheelTurn.activeEnd).toBeGreaterThanOrEqual(4.2);
    expect(w('wheelTurn', 'body').rms).toBeGreaterThan(0.04);
    expect(w('wheelTurn', 'tail').rms).toBeLessThan(0.001);

    // Mechanical stop detent: immediate, short and quieter than the rotation.
    expect(measured.wheelStop.onset).toBeLessThanOrEqual(0.05);
    expect(measured.wheelStop.peak).toBeGreaterThan(0.3);
    expect(measured.wheelStop.peak).toBeLessThan(0.5);
    expect(measured.wheelStop.activeEnd).toBeLessThanOrEqual(0.35);
    expect(w('wheelStop', 'detent').rms).toBeGreaterThan(0.015);
    expect(w('wheelStop', 'tail').rms).toBeLessThan(0.001);

    // Percentage ticks: restrained glass ticks with distinct weights, quick
    // clear attacks and no lingering tail. The landing tick is the fullest.
    const tickNames = [
      'tickPeak',
      'tickTrough',
      'tickRise',
      'tickSettle',
      'tickLand',
    ];
    const maxActiveEnd: Record<string, number> = {
      tickPeak: 0.36,
      tickTrough: 0.44,
      tickRise: 0.38,
      tickSettle: 0.41,
      tickLand: 0.5,
    };
    for (const name of tickNames) {
      expect(measured[name].onset, name).toBeLessThanOrEqual(0.05);
      expect(measured[name].peak, name).toBeGreaterThan(0.1);
      expect(measured[name].peak, name).toBeLessThan(0.25);
      expect(measured[name].activeEnd, name).toBeLessThanOrEqual(
        maxActiveEnd[name],
      );
      expect(w(name, 'body').rms, name).toBeGreaterThan(0.008);
      expect(w(name, 'tail').rms, name).toBeLessThan(0.001);
    }
    expect(measured.tickLand.peak).toBeGreaterThan(measured.tickSettle.peak);
    expect(measured.tickPeak.peak).toBeGreaterThan(measured.tickSettle.peak);

    // Colour pour: tangible liquid with a clear body, ending at 2.0 s.
    expect(measured.colourPour.onset).toBeLessThanOrEqual(0.05);
    expect(measured.colourPour.peak).toBeGreaterThan(0.3);
    expect(measured.colourPour.peak).toBeLessThan(0.5);
    expect(measured.colourPour.activeEnd).toBeGreaterThanOrEqual(1.8);
    expect(measured.colourPour.activeEnd).toBeLessThanOrEqual(2.05);
    expect(w('colourPour', 'body').rms).toBeGreaterThan(0.025);
    expect(w('colourPour', 'tail').rms).toBeLessThan(0.001);
    // Continuous liquid body: no 200 ms slice of 0.1–1.95 s is silent, so there
    // is no internal gap approaching the 250 ms limit.
    expect(measured.colourPour.slices).toBeDefined();
    expect(measured.colourPour.slices!.length).toBeGreaterThanOrEqual(8);
    for (const [index, rms] of measured.colourPour.slices!.entries()) {
      expect(rms, `pour slice ${index}`).toBeGreaterThan(0.008);
    }

    // Vessel full: short glass/droplet finish, softer than the pour.
    expect(measured.vesselFull.onset).toBeLessThanOrEqual(0.05);
    expect(measured.vesselFull.peak).toBeGreaterThan(0.1);
    expect(measured.vesselFull.peak).toBeLessThan(0.25);
    expect(measured.vesselFull.activeEnd).toBeLessThanOrEqual(0.72);
    expect(w('vesselFull', 'body').rms).toBeGreaterThan(0.012);
    expect(w('vesselFull', 'tail').rms).toBeLessThan(0.001);

    // Number departure: the quietest release tick in the reading.
    expect(measured.numberDepart.onset).toBeLessThanOrEqual(0.05);
    expect(measured.numberDepart.peak).toBeGreaterThan(0.05);
    expect(measured.numberDepart.peak).toBeLessThan(0.16);
    expect(measured.numberDepart.activeEnd).toBeLessThanOrEqual(0.32);
    expect(w('numberDepart', 'body').rms).toBeGreaterThan(0.008);
    expect(w('numberDepart', 'tail').rms).toBeLessThan(0.001);

    // Lucky-number arrival: warm weight, clear body and a natural finish.
    expect(measured.numberArrival.onset).toBeLessThanOrEqual(0.05);
    expect(measured.numberArrival.peak).toBeGreaterThan(0.35);
    expect(measured.numberArrival.peak).toBeLessThan(0.55);
    expect(measured.numberArrival.activeEnd).toBeGreaterThanOrEqual(1.8);
    expect(measured.numberArrival.activeEnd).toBeLessThanOrEqual(2.25);
    expect(w('numberArrival', 'body').rms).toBeGreaterThan(0.05);
    expect(w('numberArrival', 'tail').rms).toBeLessThan(0.001);

    // Wheel-only lifecycle: rotation and detent end by 6.7 s and the rest is
    // silent, with no percentage or other cue in this job.
    expect(measured.wheelOnly.clipped).toBe(0);
    expect(measured.wheelOnly.peak).toBeGreaterThan(0.3);
    expect(measured.wheelOnly.peak).toBeLessThan(0.45);
    expect(measured.wheelOnly.onset).toBeGreaterThanOrEqual(1.85);
    expect(measured.wheelOnly.onset).toBeLessThanOrEqual(1.95);
    expect(measured.wheelOnly.activeEnd).toBeGreaterThanOrEqual(6.5);
    expect(measured.wheelOnly.activeEnd).toBeLessThanOrEqual(6.7);
    expect(w('wheelOnly', 'beforeWheel').rms).toBeLessThan(0.001);
    expect(w('wheelOnly', 'spin').rms).toBeGreaterThan(0.03);
    expect(w('wheelOnly', 'detent').rms).toBeGreaterThan(0.015);
    expect(w('wheelOnly', 'afterStop').rms).toBeLessThan(0.001);
    expect(measured.wheelOnly.tailRms ?? 1).toBeLessThan(0.001);

    // Continuous percentage motion layer on its own: present throughout the
    // 1.9-11.3 s window including every valley and after wheel stop, dropping
    // to silence before the cue and after the settle. The 0.003 RMS threshold
    // is justified by the measured ~0.013 RMS body level above.
    expect(measured.percentageMotionOnly.clipped).toBe(0);
    expect(measured.percentageMotionOnly.peak).toBeGreaterThan(0.04);
    expect(measured.percentageMotionOnly.peak).toBeLessThan(0.1);
    expect(measured.percentageMotionOnly.onset).toBeGreaterThanOrEqual(1.85);
    expect(measured.percentageMotionOnly.onset).toBeLessThanOrEqual(2.05);
    expect(measured.percentageMotionOnly.activeEnd).toBeGreaterThanOrEqual(
      10.8,
    );
    expect(measured.percentageMotionOnly.activeEnd).toBeLessThanOrEqual(11.3);
    expect(measured.percentageMotionOnly.tailRms ?? 1).toBeLessThan(0.001);
    expect(w('percentageMotionOnly', 'beforeStart').rms).toBeLessThan(0.001);
    expect(w('percentageMotionOnly', 'earlyBody').rms).toBeGreaterThan(0.006);
    for (const name of [
      'earlyBody',
      'peakToTroughValley',
      'afterWheelStop',
      'betweenRiseSettle',
      'beforeSettle',
    ]) {
      expect(w('percentageMotionOnly', name).rms, name).toBeGreaterThan(0.003);
    }
    expect(w('percentageMotionOnly', 'afterWheelStop').rms).toBeGreaterThan(
      0.003,
    );
    expect(w('percentageMotionOnly', 'fadeOut').rms).toBeLessThan(
      w('percentageMotionOnly', 'earlyBody').rms * 0.75,
    );
    expect(w('percentageMotionOnly', 'afterSettle').rms).toBeLessThan(0.001);
    expect(
      measured.percentageMotionOnly.gap?.longestSeconds ?? 1,
    ).toBeLessThanOrEqual(0.4);

    // Percentage-only lifecycle: the continuous motion bed runs through the
    // full generation window, the five milestone accents stay distinct above
    // it, and the landing finishes before the tail. The old "silence between
    // ticks" expectations were wrong for the visible movement experience.
    expect(measured.percentageOnly.clipped).toBe(0);
    expect(measured.percentageOnly.peak).toBeGreaterThan(0.1);
    expect(measured.percentageOnly.peak).toBeLessThan(0.25);
    expect(measured.percentageOnly.onset).toBeGreaterThanOrEqual(1.85);
    expect(measured.percentageOnly.onset).toBeLessThanOrEqual(2.05);
    expect(measured.percentageOnly.activeEnd).toBeGreaterThanOrEqual(11.6);
    expect(measured.percentageOnly.activeEnd).toBeLessThanOrEqual(11.8);
    expect(measured.percentageOnly.tailRms ?? 1).toBeLessThan(0.001);
    expect(w('percentageOnly', 'beforeStart').rms).toBeLessThan(0.001);
    expect(w('percentageOnly', 'earlyMotion').rms).toBeGreaterThan(0.006);
    expect(w('percentageOnly', 'afterLanding').rms).toBeLessThan(0.001);
    for (const name of [
      'valleyAfterPeak',
      'afterWheelStop',
      'betweenRiseSettle',
      'betweenSettleLand',
    ]) {
      expect(w('percentageOnly', name).rms, name).toBeGreaterThan(0.003);
    }
    for (const name of ['peak', 'trough', 'rise', 'settle', 'land']) {
      const accent = w('percentageOnly', name);
      expect(accent.rms, name).toBeGreaterThan(0.008);
      expect(accent.peak, name).toBeGreaterThan(0.08);
      expect(accent.peak, name).toBeLessThan(0.25);
      expect(accent.peak, name).toBeGreaterThan(
        measured.percentageMotionOnly.peak * 1.6,
      );
      expect(accent.rms, name).toBeGreaterThan(
        w('percentageOnly', 'valleyAfterPeak').rms * 1.15,
      );
    }
    expect(
      measured.percentageOnly.gap?.longestSeconds ?? 1,
    ).toBeLessThanOrEqual(0.4);

    // Cancelled reading model: a live wheel fades out completely after the
    // 120 ms cancel hand-off; no stale tail reaches the end of the job.
    expect(measured.cancelledAtWheel.clipped).toBe(0);
    expect(w('cancelledAtWheel', 'beforeCancel').rms).toBeGreaterThan(0.02);
    expect(w('cancelledAtWheel', 'afterFade').rms).toBeLessThan(0.001);
    expect(measured.cancelledAtWheel.activeEnd).toBeGreaterThanOrEqual(2.4);
    expect(measured.cancelledAtWheel.activeEnd).toBeLessThanOrEqual(2.7);
    expect(measured.cancelledAtWheel.tailRms ?? 1).toBeLessThan(0.001);

    // Complete 20.2 s reading sequence at production timings.
    expect(measured.readingFull.clipped).toBe(0);
    expect(measured.readingFull.peak).toBeGreaterThan(0.35);
    expect(measured.readingFull.peak).toBeLessThan(0.5);
    expect(measured.readingFull.onset).toBeGreaterThanOrEqual(1.85);
    expect(measured.readingFull.onset).toBeLessThanOrEqual(2.2);
    expect(measured.readingFull.activeEnd).toBeGreaterThanOrEqual(19.6);
    expect(measured.readingFull.activeEnd).toBeLessThanOrEqual(20.1);
    expect(measured.readingFull.tailRms ?? 1).toBeLessThan(0.001);
    // No pre-reading leak and no wheel sound after its stop; the percentage
    // motion bed now carries the post-wheel valleys instead of dropping out.
    expect(w('readingFull', 'beforeWheel').rms).toBeLessThan(0.001);
    expect(w('readingFull', 'wheelBody').rms).toBeGreaterThan(0.03);
    expect(w('readingFull', 'detent').rms).toBeGreaterThan(0.015);
    expect(w('readingFull', 'detent').peak).toBeLessThan(0.5);
    expect(w('readingFull', 'afterWheelGap').rms).toBeGreaterThan(0.003);
    // The percentage motion and its ticks continue after the wheel stops: the
    // motion bed fills the valleys, the accents still stand clearly above it,
    // and no below-threshold gap in the movement window exceeds 400 ms.
    expect(w('readingFull', 'tickRise').rms).toBeGreaterThan(0.006);
    expect(w('readingFull', 'tickRise').peak).toBeGreaterThan(0.1);
    expect(w('readingFull', 'tickSettle').rms).toBeGreaterThan(0.004);
    expect(w('readingFull', 'tickSettle').peak).toBeGreaterThan(0.08);
    expect(w('readingFull', 'betweenTicks').rms).toBeGreaterThan(0.003);
    expect(measured.readingFull.gap?.longestSeconds ?? 1).toBeLessThanOrEqual(
      0.4,
    );
    expect(w('readingFull', 'tickRise').peak).toBeGreaterThan(
      measured.percentageMotionOnly.peak * 1.6,
    );
    expect(w('readingFull', 'tickSettle').peak).toBeGreaterThan(
      measured.percentageMotionOnly.peak * 1.5,
    );
    expect(w('readingFull', 'tickRise').rms).toBeGreaterThan(
      w('readingFull', 'afterWheelGap').rms * 1.35,
    );
    expect(w('readingFull', 'tickSettle').rms).toBeGreaterThan(
      w('readingFull', 'betweenTicks').rms * 1.25,
    );
    expect(w('readingFull', 'afterWheelGap').rms).toBeLessThan(
      w('readingFull', 'wheelBody').rms * 0.3,
    );
    expect(w('readingFull', 'betweenTicks').rms).toBeLessThan(
      w('readingFull', 'pourBody').rms * 0.5,
    );
    expect(w('readingFull', 'tickRise').peak).toBeLessThan(
      w('readingFull', 'wheelBody').peak * 0.8,
    );
    // The landing tick and pour share the 11.3 s lock frame without clipping;
    // pour body is full but lighter than the wheel, and there is a gap before
    // the number departure and arrival.
    expect(w('readingFull', 'landingAndPour').peak).toBeLessThan(0.65);
    expect(w('readingFull', 'pourBody').rms).toBeGreaterThan(0.02);
    expect(w('readingFull', 'vesselFull').rms).toBeGreaterThan(0.008);
    expect(w('readingFull', 'afterVesselGap').rms).toBeLessThan(0.001);
    expect(w('readingFull', 'numberDepart').rms).toBeGreaterThan(0.004);
    expect(w('readingFull', 'numberDepart').peak).toBeGreaterThan(0.04);
    expect(w('readingFull', 'numberDepart').peak).toBeLessThan(0.16);
    expect(w('readingFull', 'beforeArrival').rms).toBeLessThan(0.001);
    // Arrival is the clear reading culmination: fuller than the pour and wheel,
    // still well below the celebration finale and never clipped.
    expect(w('readingFull', 'arrivalBody').peak).toBeGreaterThan(0.35);
    expect(w('readingFull', 'arrivalBody').peak).toBeLessThan(0.5);
    expect(w('readingFull', 'arrivalBody').rms).toBeGreaterThan(0.05);
    expect(w('readingFull', 'arrivalBody').rms).toBeGreaterThan(
      w('readingFull', 'pourBody').rms * 1.4,
    );
    expect(w('readingFull', 'arrivalBody').rms).toBeGreaterThan(
      w('readingFull', 'wheelBody').rms * 1.15,
    );
    expect(w('readingFull', 'arrivalBody').peak).toBeGreaterThan(
      w('readingFull', 'vesselFull').peak * 1.3,
    );
    expect(w('readingFull', 'wheelBody').rms).toBeGreaterThan(
      w('readingFull', 'pourBody').rms * 1.15,
    );
    for (const name of Object.keys(READING_JOBS)) {
      expect(measured[name].clipped, name).toBe(0);
    }
  });
});
