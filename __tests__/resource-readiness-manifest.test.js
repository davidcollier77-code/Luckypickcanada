import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const originalConnection = Object.getOwnPropertyDescriptor(navigator, 'connection');
const originalDeviceMemory = Object.getOwnPropertyDescriptor(navigator, 'deviceMemory');
const originalHardwareConcurrency = Object.getOwnPropertyDescriptor(navigator, 'hardwareConcurrency');

let hub;
let adaptive;
let manifest;

async function loadManifest() {
  vi.resetModules();
  adaptive = await import('../app/lib/adaptive-performance.js');
  hub = await import('../app/lib/resource-readiness.js');
  hub.resetResourceReadiness();
  manifest = await import('../app/lib/resource-readiness-manifest.js');
}

function useCapableProfile() {
  Object.defineProperty(navigator, 'deviceMemory', { value: 8, configurable: true });
  Object.defineProperty(navigator, 'hardwareConcurrency', { value: 8, configurable: true });
  Object.defineProperty(navigator, 'connection', {
    value: { downlink: 30, rtt: 30, addEventListener: vi.fn(), removeEventListener: vi.fn() },
    configurable: true,
  });
  adaptive.refreshAdaptivePlan();
}

beforeEach(async () => {
  await loadManifest();
});

afterEach(() => {
  hub.resetResourceReadiness();
  vi.restoreAllMocks();

  if (originalConnection) Object.defineProperty(navigator, 'connection', originalConnection);
  else delete navigator.connection;
  if (originalDeviceMemory) Object.defineProperty(navigator, 'deviceMemory', originalDeviceMemory);
  else delete navigator.deviceMemory;
  if (originalHardwareConcurrency) {
    Object.defineProperty(navigator, 'hardwareConcurrency', originalHardwareConcurrency);
  } else {
    delete navigator.hardwareConcurrency;
  }
});

describe('experience coverage', () => {
  it('registers every requested experience with a version and at least one resource', () => {
    const ids = hub.getRegisteredExperiences().map((definition) => definition.id);

    expect(ids).toEqual(
      expect.arrayContaining([
        'reveal',
        'lucky-meter',
        'lucky-number-generator',
        'crystal-ball',
        'lucky-map',
        'lucky-stories',
      ]),
    );
    for (const definition of hub.getRegisteredExperiences()) {
      expect(definition.version).toBeGreaterThan(0);
      expect(definition.resources.length).toBeGreaterThan(0);
    }
  });

  it('registers the personal and gift reveals once on the shared reveal route', () => {
    expect(manifest.experiencesForPath('/reveal')).toEqual(['reveal']);
    expect(manifest.experiencesForPath('/reveal/abc123')).toEqual(['reveal']);
    expect(hub.getRegisteredExperiences().filter((definition) => definition.id === 'reveal')).toHaveLength(1);
  });

  it('marks all shared Reveal cue resources as first-intent only', () => {
    const definition = hub.getExperienceDefinition('reveal');
    const audio = definition.resources.filter((resource) => resource.kind === 'audio');

    expect(audio.map((resource) => resource.id)).toEqual([
      'reveal-sparkle-audio',
      'reveal-applause-audio',
      'reveal-confetti-pop-audio',
    ]);
    expect(audio.every((resource) =>
      resource.entryCritical === false && resource.prepareOnIntent === true,
    )).toBe(true);
  });

  it('maps each route to its experiences without matching unrelated paths', () => {
    expect(manifest.experiencesForPath('/lucky-meter')).toEqual(['lucky-meter', 'lucky-number-generator']);
    expect(manifest.experiencesForPath('/crystal-ball')).toEqual(['crystal-ball']);
    expect(manifest.experiencesForPath('/map')).toEqual(['lucky-map', 'lucky-stories']);
    expect(manifest.experiencesForPath('/about')).toEqual([]);
    expect(manifest.experiencesForPath('/reveal-something')).toEqual([]);
    expect(manifest.experiencesForPath('')).toEqual([]);
  });

  it('references only assets that exist in public', () => {
    for (const definition of hub.getRegisteredExperiences()) {
      for (const resource of definition.resources) {
        if (resource.kind !== 'image') continue;
        expect(existsSync(join(process.cwd(), 'public', resource.url)), resource.url).toBe(true);
        for (const candidate of resource.srcset ?? []) {
          expect(
            existsSync(join(process.cwd(), 'public', candidate.url)),
            `${resource.id} ${candidate.url}`,
          ).toBe(true);
        }
      }
    }
  });

  it('registers the night sky as the responsive set the phone actually displays', () => {
    const definition = hub.getExperienceDefinition('lucky-meter');
    const sky = definition.resources.find((resource) => resource.id === 'lucky-meter-sky');
    expect(sky).toBeDefined();
    expect(sky.url).toBe('/images/lucky-meter-night-sky.avif');
    expect(sky.sizes).toBe('100vw');
    expect(sky.srcset.map((candidate) => candidate.width)).toEqual([640, 1024, 1400]);
    expect(sky.background).toBe(false);
    // The 1400w file is the largest candidate and the declared fallback, so the
    // existing byte-size assertion stays exact rather than optimistic.
    expect(sky.bytes).toBe(statSync(join(process.cwd(), 'public', sky.url)).size);
  });

  it('declares the real byte size for every registered image', () => {
    for (const definition of hub.getRegisteredExperiences()) {
      for (const resource of definition.resources) {
        if (resource.kind !== 'image') continue;
        const { size } = statSync(join(process.cwd(), 'public', resource.url));
        expect(resource.bytes, resource.url).toBe(size);
      }
    }
  });

  it('prepares the whole reading, not only the arrival', () => {
    const definition = hub.getExperienceDefinition('lucky-meter');
    const ids = definition.resources.map((resource) => resource.id);

    expect(definition.version).toBe(9);
    for (const id of [
      'lucky-meter-celebrationStage-chunk',
      'lucky-meter-skyWriting-chunk',
      'lucky-meter-sparkFont-chunk',
    ]) {
      expect(ids).toContain(id);
    }
    expect(ids).not.toContain('lucky-meter-cosmic-chunk');
    // The celebration compiles its programs in its own context, so a temporary
    // warm-up surface is not registered: it could not remove that compile.
    expect(ids).not.toContain('lucky-meter-celebrationWarm-chunk');
    expect(ids).toContain('lucky-meter-audio');
  });

  it('separates entry-critical visuals from deferred audio and orders visuals first', () => {
    const definition = hub.getExperienceDefinition('lucky-meter');
    const ids = definition.resources.map((resource) => resource.id);
    const audio = definition.resources.find((resource) => resource.id === 'lucky-meter-audio');
    const critical = definition.resources.filter((resource) => resource.entryCritical !== false);
    const deferred = definition.resources.filter((resource) => resource.entryCritical === false);

    expect(ids).toHaveLength(8);
    expect(critical).toHaveLength(7);
    expect(deferred).toEqual([audio]);
    expect(audio.entryCritical).toBe(false);
    expect(audio.prepareOnIntent).toBe(true);
    for (const id of [
      'lucky-meter-sky',
      'lucky-meter-route',
      'lucky-meter-three-chunk',
      'lucky-meter-celebrationStage-chunk',
      'lucky-meter-skyWriting-chunk',
      'lucky-meter-sparkFont-chunk',
      'lucky-meter-artwork',
    ]) {
      expect(
        definition.resources.find((resource) => resource.id === id)?.entryCritical,
        id,
      ).not.toBe(false);
    }
    // Audio is last so the bounded request queue opens the critical visuals
    // (chunks and artwork) before the multi-megabyte sound set.
    expect(ids.at(-1)).toBe('lucky-meter-audio');
    expect(ids.indexOf('lucky-meter-artwork')).toBeLessThan(ids.indexOf('lucky-meter-audio'));
    expect(ids.indexOf('lucky-meter-three-chunk')).toBeLessThan(ids.indexOf('lucky-meter-audio'));
  });

  it('never warms an API or data endpoint', () => {
    for (const definition of hub.getRegisteredExperiences()) {
      for (const resource of definition.resources) {
        const target = resource.url ?? resource.route ?? '';
        expect(target.startsWith('/api')).toBe(false);
      }
    }
  });
});

describe('shared resources and budgets', () => {
  it('defers explicitly intent-only audio until a committed entry trigger', async () => {
    useCapableProfile();
    const prepare = vi.fn(async () => true);
    const unregister = hub.registerExperienceResources({
      id: 'intent-only-audio-test',
      version: 1,
      routes: [],
      dependsOn: [],
      resources: [{
        id: 'intent-only-cue',
        kind: 'audio',
        prepare,
        prepareOnIntent: true,
      }],
    });

    try {
      await hub.prepareExperience('intent-only-audio-test', {
        priority: 'critical',
        trigger: 'route',
      });
      expect(prepare).not.toHaveBeenCalled();

      await hub.prepareExperience('intent-only-audio-test', {
        priority: 'critical',
        trigger: 'entry:start-intent',
      });
      expect(prepare).toHaveBeenCalledTimes(1);
    } finally {
      unregister();
    }
  });

  it('deduplicates the map route bundle shared by the map and stories experiences', async () => {
    useCapableProfile();
    const prefetch = vi.fn();
    hub.configureRoutePrefetch(prefetch);
    hub.registerResourceAdapter('image', async () => ({}));

    await Promise.all([
      hub.prepareExperience('lucky-map', { priority: 'critical' }),
      hub.prepareExperience('lucky-stories', { priority: 'critical' }),
    ]);

    expect(prefetch.mock.calls.filter(([route]) => route === '/map')).toHaveLength(1);
  });

  it('excludes the share-dialog sky from route prep and keeps Crystal Ball audio deferred', async () => {
    useCapableProfile();
    const images = [];
    const audios = [];
    hub.configureRoutePrefetch(() => {});
    hub.registerResourceAdapter('image', async (resource) => {
      images.push(resource.url);
    });
    hub.registerResourceAdapter('audio', async (resource) => {
      audios.push(resource.id);
    });

    await hub.prepareExperience('lucky-map', { priority: 'background' });
    await hub.prepareExperience('crystal-ball', { priority: 'background' });
    expect(images).not.toContain('/assets/lucky-map-sky.avif');
    expect(audios).toHaveLength(0);

    await hub.prepareExperience('lucky-map', { priority: 'critical' });
    await hub.prepareExperience('crystal-ball', { priority: 'critical' });
    // This 453 KB asset is only the share-story dialog's background.
    expect(images).not.toContain('/assets/lucky-map-sky.avif');
    expect(audios).toEqual(['crystal-ball-audio']);
  });

  it('uses only small derivatives for the homepage idle order', () => {
    for (const id of manifest.HOMEPAGE_LIKELY_NEXT) {
      const definition = hub.getExperienceDefinition(id);
      expect(definition).not.toBeNull();
      for (const resource of definition.resources) {
        if (resource.kind !== 'image' || resource.background !== true) continue;
        expect(resource.bytes).toBeLessThanOrEqual(200_000);
      }
    }
  });
});
