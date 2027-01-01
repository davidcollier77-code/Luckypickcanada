import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Source guard for reveal audio delivery. The JSX-in-JS component cannot be
 * rendered by this Vitest pipeline, so this pins its lazy intent boundary,
 * cue inventory, original mix and existing Web Audio fallback.
 */

const source = readFileSync(
  join(process.cwd(), 'app/lucky-card-reveal.js'),
  'utf8',
);

const STANDARD_CUES = [
  'standard_beam_shot',
  'standard_final_beam',
  'standard_beam_impact',
  'standard_final_lock',
  'standard_final_discharge',
  'standard_reveal_snap',
  'standard_electrical_arc',
  'standard_card_shake',
];

const STANDARD_VOLUMES = {
  beamShot: '0.46',
  finalBeam: '0.62',
  beamImpact: '0.7',
  finalLock: '0.74',
  finalDischarge: '0.78',
  revealSnap: '0.28',
  electricalArc: '0.18',
  cardShake: '0.15',
};

const LEGACY_CUES = [
  'mixkit-cinematic-whoosh',
  'beam_energy',
  'beam_impact',
  'final_lock_on',
  'final_discharge',
  'reveal_snap',
  'electrical_arc',
];

describe('Standard reveal audio delivery', () => {
  it('names each standard cue URL exactly once', () => {
    for (const cue of STANDARD_CUES) {
      const matches =
        source.match(new RegExp('/sounds/' + cue + '\\.mp3', 'g')) || [];
      expect(matches, cue).toHaveLength(1);
    }
  });

  it('fetches the standard byte set only from the first-intent callback', () => {
    expect(source).toContain('const prepareRevealAudio = useCallback(() => {');
    expect(source.match(/await fetch\(url\)/g)).toHaveLength(1);
    expect(source).toContain('const revealAudioPromise = prepareRevealAudio();');
    expect(source).toContain('const standardPreload = Promise.all(');
    expect(source).toMatch(
      /onPointerEnter=\{prepareRevealAudio\}[\s\S]*onPointerDown=\{prepareRevealAudio\}[\s\S]*onFocus=\{prepareRevealAudio\}/,
    );
    expect(source).toContain("trigger: 'entry:reveal-intent'");
    expect(source).toContain('revealIntentPreparationRef.current = preparation;');
  });

  it('hands the fetched bytes to Howler without changing cue sources or volumes', () => {
    for (const key of Object.keys(STANDARD_VOLUMES)) {
      expect(source).toContain(
        'standardAudioRefs.current.' + key + ' = new Howl({\n      src: [sources.' + key + '],',
      );
    }

    expect(source).toMatch(
      /const objectUrl = URL\.createObjectURL\(\s*new Blob\(\[arrayBuffer\], \{ type: 'audio\/mpeg' \}\),?\s*\);/,
    );
    expect(source).toContain('audioObjectUrlsRef.current.push(objectUrl);');
    expect(source).toContain('URL.revokeObjectURL(objectUrl)');
    expect(source).toContain('blobSources[key] = objectUrl;');
    expect(source).toContain('createStandardHowls(blobSources);');

    for (const [key, volume] of Object.entries(STANDARD_VOLUMES)) {
      expect(source, key).toContain(
        'standardAudioRefs.current.' + key + ' = new Howl({\n      src: [sources.' + key + '],\n      volume: ' + volume + ',\n      preload: true',
      );
    }
  });

  it('keeps the Web Audio decode path and failure fallback intact', () => {
    expect(source).toContain('rawAudioDataRef.current[key] = arrayBuffer;');
    expect(source).toContain('const preloadSucceeded = await revealAudioPromise;');
    expect(source).toMatch(
      /audioBuffersRef\.current\[key\]\s*=\s*await ctx\.decodeAudioData\(clonedBuffer\);/,
    );
    expect(source).toContain(
      'if (!audioDisposedRef.current && isMountedRef.current) {',
    );
    expect(source).toContain('audioObjectUrlsRef.current.forEach');
    expect(source).toContain('audit: 8 duplicates');
  });

  it('leaves every premium/flagship cue and its preload in place', () => {
    for (const cue of LEGACY_CUES) {
      expect(source, cue).toContain(cue + '.mp3');
    }
    expect(source).toContain('audioRefs.current.beamApproach = new Howl({');
    expect(source).toContain('audioRefs.current.electricalArc = new Howl({');
  });
});

describe('plasma charge cue delivery', () => {
  it('bundles one local licensed recording and fetches it once through the shared map', () => {
    const matches =
      source.match(/\/sounds\/lucky-card-plasma-charge\.mp3/g) || [];
    expect(matches).toHaveLength(1);
    expect(source.match(/await fetch\(url\)/g)).toHaveLength(1);
    expect(source).toContain(
      "plasmaCharge: '/sounds/lucky-card-plasma-charge.mp3',",
    );
    expect(source).toContain(
      'standardAudioRefs.current.plasmaCharge = new Howl({\n      src: [sources.plasmaCharge],\n      volume: 0.46,\n      preload: true',
    );
    expect(source).toContain("'plasmaCharge'");

    const asset = join(
      process.cwd(),
      'public/sounds/lucky-card-plasma-charge.mp3',
    );
    const size = statSync(asset).size;
    expect(size).toBeGreaterThan(300_000);
    expect(size).toBeLessThan(500_000);
    const doc = readFileSync(
      join(process.cwd(), 'public/sounds/lucky-card-audio-sources.md'),
      'utf8',
    );
    expect(doc).toContain('Electricity reactor buzz');
    expect(doc).toContain('Mixkit Sound Effects Free License');
    expect(doc).toContain('Mixkit sound effect 904');
    expect(doc).toContain('lucky-card-plasma-charge.mp3');
  });
});
