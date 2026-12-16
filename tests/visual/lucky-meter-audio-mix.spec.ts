import { expect, test } from '@playwright/test';
import { LUCKY_METER_SOUND_SOURCES } from '../../app/lib/lucky-meter/audio';
import { EVENT_CUE_LAYERS, getCueLayers } from '../../app/lib/lucky-meter/event-audio';
import { WILLOW_CRACKLE_DELAY_MS } from '../../app/lib/lucky-meter/firework-finale';

/**
 * Measures the real finale mix against the real opening pops using Chromium's
 * OfflineAudioContext and the shipped recordings. No audio device is needed.
 *
 * The rendered layers, gains, playback rates, recordings and willow delay come
 * from the production cue map, the sound source table and the finale timing
 * constant. Only the peak and RMS thresholds are authored here, so changing the
 * live mix changes what this test measures.
 */

type Layer = {
  url: string;
  rate: number;
  volume: number;
  atSeconds: number;
};

type Mix = {
  openingRed: Layer[];
  openingSilver: Layer[];
  finaleBoomOnly: Layer[];
  finaleWithCrackle: Layer[];
};

function layersFor(cue: string): Layer[] {
  if (!EVENT_CUE_LAYERS[cue]) throw new Error(`Unknown production cue: ${cue}`);
  return getCueLayers(cue, () => 0.5).map((layer) => {
    const source = LUCKY_METER_SOUND_SOURCES[layer.sound];
    if (!source?.src?.length) {
      throw new Error(`Production cue ${cue} uses an unknown sound: ${layer.sound}`);
    }
    return {
      url: source.src[0],
      rate: layer.rate,
      volume: layer.volume,
      atSeconds: (layer.delayMs ?? 0) / 1000,
    };
  });
}

const MIX: Mix = {
  openingRed: layersFor('firework-burst'),
  openingSilver: layersFor('firework-burst-silver'),
  finaleBoomOnly: layersFor('finale-boom'),
  finaleWithCrackle: [
    ...layersFor('finale-boom'),
    ...layersFor('firework-willow').map((layer) => ({
      ...layer,
      atSeconds: layer.atSeconds + WILLOW_CRACKLE_DELAY_MS / 1000,
    })),
  ],
};

test.describe('Lucky Meter finale audio mix', () => {
  test('the finale boom is clearly heavier than opening pops and never clips', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'Audio mix is measured once.');
    test.setTimeout(120_000);
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const measured = await page.evaluate(async (mix: Mix) => {
      const SAMPLE_RATE = 48_000;
      const RENDER_SECONDS = 3;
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

      const render = async (layers: Layer[]) => {
        const context = new OfflineAudioContext(
          2,
          SAMPLE_RATE * RENDER_SECONDS,
          SAMPLE_RATE,
        );
        for (const layer of layers) {
          const buffer = await decode(context, layer.url);
          const source = context.createBufferSource();
          source.buffer = buffer;
          source.playbackRate.value = layer.rate;
          const gain = context.createGain();
          gain.gain.value = layer.volume;
          source.connect(gain);
          gain.connect(context.destination);
          source.start(layer.atSeconds);
        }
        const rendered = await context.startRendering();
        const channels = [rendered.getChannelData(0), rendered.getChannelData(1)];
        let peak = 0;
        let sumSquares = 0;
        let samples = 0;
        const rmsSamples = Math.min(rendered.length, Math.round(2.3 * SAMPLE_RATE));
        for (const channel of channels) {
          for (let index = 0; index < channel.length; index += 1) {
            const value = channel[index];
            const magnitude = Math.abs(value);
            if (magnitude > peak) peak = magnitude;
            if (index < rmsSamples) {
              sumSquares += value * value;
              samples += 1;
            }
          }
        }
        return {
          peak,
          rms2300: Math.sqrt(sumSquares / Math.max(1, samples)),
        };
      };

      return {
        openingRed: await render(mix.openingRed),
        openingSilver: await render(mix.openingSilver),
        finaleBoomOnly: await render(mix.finaleBoomOnly),
        finaleWithCrackle: await render(mix.finaleWithCrackle),
      };
    }, MIX);

    // Every mix stays below digital full scale: no clipping at the master.
    expect(measured.openingRed.peak).toBeLessThan(0.55);
    expect(measured.openingSilver.peak).toBeLessThan(0.35);
    expect(measured.finaleBoomOnly.peak).toBeLessThan(0.99);
    expect(measured.finaleWithCrackle.peak).toBeLessThan(0.99);

    // The packed finale layers and the crackle stay below full scale while
    // remaining clearly louder than either opening pop.
    expect(measured.finaleWithCrackle.peak).toBeGreaterThan(
      measured.openingRed.peak * 2,
    );
    expect(measured.finaleWithCrackle.peak).toBeGreaterThan(
      measured.openingSilver.peak * 3,
    );
    expect(measured.finaleWithCrackle.rms2300).toBeGreaterThan(
      measured.openingRed.rms2300 * 1.5,
    );
    expect(measured.finaleBoomOnly.rms2300).toBeGreaterThan(
      measured.openingRed.rms2300,
    );
    expect(measured.openingRed.rms2300).toBeGreaterThan(measured.openingSilver.rms2300);
  });
});
