import { expect, test } from '@playwright/test';

/**
 * Measures the real finale mix against the real opening pops using Chromium's
 * OfflineAudioContext and the shipped recordings. No audio device is needed.
 *
 * The layer gains and rates mirror EVENT_CUE_LAYERS in
 * app/lib/lucky-meter/event-audio.js: the opening red pop is fireworkBurst at
 * rate 1.08, volume 0.55; the layered finale is finaleBoom 0.95 plus
 * fireworkBurst at rate 0.72, volume 0.34; the willow crackle starts 140 ms
 * after the detonation at volume 0.72.
 */
test.describe('Lucky Meter finale audio mix', () => {
  test('the finale boom is clearly heavier than opening pops and never clips', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'Audio mix is measured once.');
    test.setTimeout(120_000);
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const measured = await page.evaluate(async () => {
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

      type Layer = {
        url: string;
        rate: number;
        volume: number;
        atSeconds?: number;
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
          source.start(layer.atSeconds ?? 0);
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

      const openingRed = await render([
        {
          url: '/freesound_community-fireworks-1-94483.mp3',
          rate: 1.08,
          volume: 0.55,
        },
      ]);
      const openingSilver = await render([
        { url: '/sounds/mixkit-magical-impact.mp3', rate: 1.14, volume: 0.44 },
      ]);
      const finaleBoomOnly = await render([
        { url: '/sounds/lucky-meter-finale-boom.wav', rate: 1, volume: 0.95 },
        {
          url: '/freesound_community-fireworks-1-94483.mp3',
          rate: 0.72,
          volume: 0.34,
        },
      ]);
      const finaleWithCrackle = await render([
        { url: '/sounds/lucky-meter-finale-boom.wav', rate: 1, volume: 0.95 },
        {
          url: '/freesound_community-fireworks-1-94483.mp3',
          rate: 0.72,
          volume: 0.34,
        },
        {
          url: '/sounds/mixkit-firework-crackle.mp3',
          rate: 1,
          volume: 0.72,
          atSeconds: 0.14,
        },
      ]);

      return { openingRed, openingSilver, finaleBoomOnly, finaleWithCrackle };
    });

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
