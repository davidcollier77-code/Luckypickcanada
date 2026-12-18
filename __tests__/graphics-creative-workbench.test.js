// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The Creative Workbench catalogue and its deterministic rules. The capability
 * probes are mocked so the same tests cover a WebGL device, a Canvas-only device
 * and the reduced-motion override without depending on the machine.
 */
const probe = vi.hoisted(() => ({
  webgl: true,
  canvas2d: true,
  reduced: false,
}));

vi.mock('../app/lib/graphics-capabilities.js', () => ({
  RENDER_QUALITY: {
    HIGH: 'high',
    BALANCED: 'balanced',
    CONSTRAINED: 'constrained',
  },
  supportsWebGL: () => probe.webgl,
  supportsCanvas2D: () => probe.canvas2d,
  prefersReducedMotion: () => probe.reduced,
  isPageVisible: () => true,
}));

import {
  DEFAULT_WORKBENCH_STATE,
  WORKBENCH_SCENES,
  WORKBENCH_STAGES,
  WORKBENCH_TIERS,
  getWorkbenchScene,
  isWorkbenchCue,
  isWorkbenchEnabled,
  normalizeWorkbenchState,
  resolveWorkbenchPlan,
  resolveWorkbenchStage,
  workbenchCaptureName,
  workbenchHtml5CueSource,
} from '../app/lib/graphics/workbench.js';
import { buildWorkbenchScene } from '../app/lib/graphics/workbench-runtime.js';
import {
  LUCKY_METER_SOUND_KEYS,
  LUCKY_METER_SOUND_SOURCES,
} from '../app/lib/lucky-meter/audio.js';
import { EVENT_CUE_LAYERS } from '../app/lib/lucky-meter/event-audio.js';

beforeEach(() => {
  probe.webgl = true;
  probe.canvas2d = true;
  probe.reduced = false;
  delete window.AudioContext;
  delete window.webkitAudioContext;
});

describe('workbench catalogue', () => {
  it('describes every scene once, with a bounded clock and a real renderer', () => {
    const ids = WORKBENCH_SCENES.map((scene) => scene.id);
    expect(new Set(ids).size).toBe(ids.length);

    for (const scene of WORKBENCH_SCENES) {
      expect(getWorkbenchScene(scene.id)).toBe(scene);
      expect(scene.label.length).toBeGreaterThan(0);
      expect(scene.description.length).toBeGreaterThan(0);
      expect(scene.duration).toBeGreaterThan(0);
      expect(['three', 'canvas2d', 'dom']).toContain(
        scene.requirements.renderer,
      );
      expect(scene.requirements.reactiveAudio).toBe(true);
    }

    expect(WORKBENCH_TIERS.map((tier) => tier.id)).toEqual([
      'high',
      'balanced',
      'constrained',
    ]);
  });

  it('describes the wheel replica and its evaluation controls', () => {
    const scene = getWorkbenchScene('lucky-meter-wheel');
    expect(scene).not.toBeNull();
    expect(scene.studies).toEqual(['classic', 'polished', 'deep']);
    expect(scene.palettes).toBe(true);
    expect(scene.landing).toBe(true);
    expect(scene.stages).toEqual(['mobile', 'tablet', 'desktop']);
    expect(scene.requirements.renderer).toBe('three');
    // The production scene never reaches the sandbox.
    expect(getWorkbenchScene('lucky-meter-wheel').id).not.toBe(
      'lucky-meter-instrument',
    );
  });

  it('mounts the production finale itself instead of a second scene', () => {
    const scene = getWorkbenchScene('sky-answers');
    expect(scene).not.toBeNull();
    expect(scene.preview).toBe('sky-writing');
    expect(scene.cue).toBe(EVENT_CUE_LAYERS['spark-write'][0].sound);
    expect(scene.duration).toBe(5);
    expect(scene.seed).toBe(270);
    // The workbench mounts the real component in a DOM frame, not a canvas
    // copy of it, and that frame never claims a capture surface.
    expect(scene.requirements.renderer).toBe('dom');
    expect(scene.requirements.reactiveAudio).toBe(true);
  });

  it('derives every scene cue from the production event layers', () => {
    expect(getWorkbenchScene('golden-motes').cue).toBe(
      EVENT_CUE_LAYERS['colour-pour'][0].sound,
    );
    expect(getWorkbenchScene('reactive-crystal').cue).toBe(
      EVENT_CUE_LAYERS['wheel-start'][0].sound,
    );
    expect(getWorkbenchScene('sky-answers').cue).toBe(
      EVENT_CUE_LAYERS['spark-write'][0].sound,
    );
    expect(new Set(WORKBENCH_SCENES.map((scene) => scene.cue))).toEqual(
      new Set([
        EVENT_CUE_LAYERS['colour-pour'][0].sound,
        EVENT_CUE_LAYERS['wheel-start'][0].sound,
        EVENT_CUE_LAYERS['spark-write'][0].sound,
      ]),
    );
  });

  it('mounts the production meter beside its Spec 218 prototype', () => {
    const scene = getWorkbenchScene('lucky-meter-stage');
    expect(scene).not.toBeNull();
    expect(scene.preview).toBe('lucky-meter-stage');
    // The mounted preview is the production Three.js meter, so the plan the
    // panel reports has to name that renderer.
    expect(scene.requirements.renderer).toBe('three');
    expect(scene.requirements.dimension).toBe('3d');
    expect(scene.requirements.reactiveAudio).toBe(true);
    expect(scene.stages).toEqual(['mobile', 'tablet', 'desktop']);
    expect(resolveWorkbenchStage(scene, 'mobile')).toMatchObject({
      width: 390,
      height: 844,
    });
    // The Spec 218 prototype is a separate descriptor and stays untouched.
    const prototype = getWorkbenchScene('lucky-meter-instrument');
    expect(prototype.preview).toBeUndefined();
    expect(prototype.requirements.renderer).toBe('three');
  });
});

describe('responsive stage presets', () => {
  it('exposes the three representative stages only on the Lucky Meter prototype', () => {
    const scene = getWorkbenchScene('lucky-meter-instrument');
    expect(scene.stages).toEqual(['mobile', 'tablet', 'desktop']);
    expect(resolveWorkbenchStage(scene, 'mobile')).toMatchObject({
      width: 390,
      height: 844,
    });
    expect(resolveWorkbenchStage(scene, 'tablet')).toMatchObject({
      width: 820,
      height: 1180,
    });
    expect(resolveWorkbenchStage(scene, 'desktop')).toMatchObject({
      width: 1440,
      height: 900,
    });
    expect(WORKBENCH_STAGES.desktop.label).toBe('Desktop');
  });

  it('falls back to the scene default for an unknown stage and leaves other scenes alone', () => {
    const scene = getWorkbenchScene('lucky-meter-instrument');
    expect(resolveWorkbenchStage(scene, 'ultrawide')).toMatchObject({
      id: 'mobile',
    });
    expect(resolveWorkbenchStage(scene, null)).toMatchObject({ id: 'mobile' });
    expect(
      resolveWorkbenchStage(getWorkbenchScene('golden-motes'), 'mobile'),
    ).toBeNull();
    expect(resolveWorkbenchStage(null, 'mobile')).toBeNull();
  });
});

describe('deterministic state', () => {
  it('ignores unknown scenes and tiers instead of throwing', () => {
    const next = normalizeWorkbenchState({ sceneId: 'nope', tier: 'ultra' });
    expect(next.sceneId).toBe(DEFAULT_WORKBENCH_STATE.sceneId);
    expect(next.tier).toBe(DEFAULT_WORKBENCH_STATE.tier);
  });

  it('clamps time to the scene duration and rounds the seed', () => {
    const next = normalizeWorkbenchState({
      sceneId: 'reactive-aurora',
      time: 999,
      seed: 12.6,
    });
    expect(next.time).toBe(getWorkbenchScene('reactive-aurora').duration);
    expect(next.seed).toBe(13);

    expect(normalizeWorkbenchState({ seed: -5 }).seed).toBe(0);
    expect(normalizeWorkbenchState({ seed: 1e9 }).seed).toBe(999_999);
    expect(normalizeWorkbenchState({ time: -1 }).time).toBe(0);
  });

  it('keeps the base value when a patch omits or mistypes a field', () => {
    const next = normalizeWorkbenchState(
      { playing: 'yes', reducedMotion: 1 },
      DEFAULT_WORKBENCH_STATE,
    );
    expect(next.playing).toBe(DEFAULT_WORKBENCH_STATE.playing);
    expect(next.reducedMotion).toBe(DEFAULT_WORKBENCH_STATE.reducedMotion);
  });

  it('keeps the replica\u2019s study, palette and landing inside their real ranges', () => {
    const wheel = normalizeWorkbenchState({ sceneId: 'lucky-meter-wheel' });
    expect(wheel.study).toBe('classic');
    expect(wheel.palette).toBeNull();
    expect(wheel.landing).toBeNull();

    const chosen = normalizeWorkbenchState(
      { study: 'deep', palette: 'autumn', landing: 7 },
      wheel,
    );
    expect(chosen).toMatchObject({
      study: 'deep',
      palette: 'autumn',
      landing: 7,
    });

    // An unknown study, season or chamber falls back instead of throwing.
    const fallback = normalizeWorkbenchState(
      { study: 'chrome', palette: 'monsoon', landing: 90 },
      chosen,
    );
    expect(fallback).toMatchObject({
      study: 'deep',
      palette: 'autumn',
      landing: 7,
    });
    expect(normalizeWorkbenchState({ landing: -1 }, chosen).landing).toBe(7);

    // Every other scene normalises the replica's controls away.
    const motes = normalizeWorkbenchState({
      sceneId: 'golden-motes',
      study: 'deep',
      palette: 'autumn',
    });
    expect(motes.study).toBeNull();
    expect(motes.palette).toBeNull();
    expect(motes.landing).toBeNull();
  });
});

describe('resolved plan', () => {
  it('selects Three.js for a 3D scene at the chosen tier', () => {
    const plan = resolveWorkbenchPlan('golden-motes', { tier: 'high' });
    expect(plan.renderer).toBe('three');
    expect(plan.postProcessing).toBe(true);
    expect(plan.tier).toBe('high');
    expect(plan.fallbacks).toEqual(['canvas2d', 'dom']);
  });

  it('falls back to Canvas 2D and then DOM without WebGL', () => {
    probe.webgl = false;
    expect(
      resolveWorkbenchPlan('reactive-crystal', { tier: 'balanced' }).renderer,
    ).toBe('canvas2d');
    probe.canvas2d = false;
    expect(
      resolveWorkbenchPlan('reactive-crystal', { tier: 'balanced' }).renderer,
    ).toBe('dom');
  });

  it('honours the reduced-motion override deterministically', () => {
    probe.reduced = false;
    const plan = resolveWorkbenchPlan('golden-motes', {
      tier: 'balanced',
      reducedMotion: true,
    });
    // The renderer is not downgraded; only motion and sound reactivity stop.
    expect(plan.renderer).toBe('three');
    expect(plan.motion).toBe('none');
    expect(plan.audioReactive).toBe(false);
    expect(plan.reducedMotion).toBe(true);
  });

  it('enables sound reactivity when the browser can analyse audio', () => {
    window.AudioContext = class {
      createAnalyser() {
        return {};
      }
    };
    const plan = resolveWorkbenchPlan('reactive-aurora', {
      tier: 'constrained',
    });
    expect(plan.renderer).toBe('canvas2d');
    expect(plan.audioReactive).toBe(true);
  });

  it('returns null for an unknown scene', () => {
    expect(resolveWorkbenchPlan('missing', {})).toBeNull();
  });
});

describe('capture naming', () => {
  it('is stable for the same frame and distinct for different frames', () => {
    const first = workbenchCaptureName('golden-motes', {
      tier: 'high',
      time: 2.5,
      seed: 11,
    });
    expect(first).toBe('creative-workbench-golden-motes-high-t2.50-seed11.png');
    expect(
      workbenchCaptureName('golden-motes', {
        tier: 'high',
        time: 2.5,
        seed: 11,
      }),
    ).toBe(first);
    expect(
      workbenchCaptureName('golden-motes', { tier: 'high', time: 3, seed: 11 }),
    ).not.toBe(first);
  });

  it('never puts an unknown or unsafe scene id in a path', () => {
    expect(workbenchCaptureName('../../etc/passwd', {})).toContain(
      'unknown-scene',
    );
    expect(workbenchCaptureName('../../etc/passwd', {})).not.toContain('..');
  });

  it('replaces an unknown tier instead of embedding it in the filename', () => {
    const name = workbenchCaptureName('golden-motes', {
      tier: '../evil',
      time: 1,
      seed: 2,
    });
    expect(name).toBe(
      'creative-workbench-golden-motes-balanced-t1.00-seed2.png',
    );
    expect(name).not.toContain('..');
  });
});

describe('route gate', () => {
  it('allows development and refuses production by default', () => {
    expect(isWorkbenchEnabled({ NODE_ENV: 'development' })).toBe(true);
    expect(isWorkbenchEnabled({ NODE_ENV: 'production' })).toBe(false);
    expect(isWorkbenchEnabled({})).toBe(true);
  });

  it('allows a deliberate review environment to opt in', () => {
    expect(
      isWorkbenchEnabled({ NODE_ENV: 'production', CREATIVE_WORKBENCH: '1' }),
    ).toBe(true);
    expect(
      isWorkbenchEnabled({ NODE_ENV: 'production', CREATIVE_WORKBENCH: '0' }),
    ).toBe(false);
  });
});

describe('cue allowlist', () => {
  it('accepts every Lucky Meter cue, not only the four the scenes reference', () => {
    // Regression: with the narrower list, `playCue('wheelTurn')` failed the
    // check and silently fell back to the mounted scene's cue, so the audio
    // panel measured colourPour while reporting wheelTurn.
    for (const key of LUCKY_METER_SOUND_KEYS) {
      expect(isWorkbenchCue(key)).toBe(true);
    }
    expect(LUCKY_METER_SOUND_KEYS).toHaveLength(20);
    expect(isWorkbenchCue('colourPour')).toBe(true);
    expect(isWorkbenchCue('wheelTurn')).toBe(true);
    expect(isWorkbenchCue('percentageMotion')).toBe(true);
    expect(isWorkbenchCue('numberArrival')).toBe(true);
    expect(isWorkbenchCue('sparkWrite')).toBe(true);
    expect(isWorkbenchCue('messageWrite')).toBe(true);
    expect(isWorkbenchCue('segmentOpen')).toBe(false);
    expect(isWorkbenchCue('dockChime')).toBe(false);
    expect(isWorkbenchCue('percentageTick')).toBe(false);
  });

  it('accepts only the cue names the catalogue declares', () => {
    for (const scene of WORKBENCH_SCENES) {
      expect(isWorkbenchCue(scene.cue)).toBe(true);
    }
    expect(isWorkbenchCue('constructor')).toBe(false);
    expect(isWorkbenchCue('__proto__')).toBe(false);
    expect(isWorkbenchCue('')).toBe(false);
    expect(isWorkbenchCue(undefined)).toBe(false);
  });

  it('reads HTML5 preview cues from the production sound sources', () => {
    const colourPour = EVENT_CUE_LAYERS['colour-pour'][0].sound;
    const wheelTurn = EVENT_CUE_LAYERS['wheel-start'][0].sound;
    const sparkWrite = EVENT_CUE_LAYERS['spark-write'][0].sound;
    expect(workbenchHtml5CueSource(colourPour)).toBe(
      LUCKY_METER_SOUND_SOURCES[colourPour].src[0],
    );
    expect(workbenchHtml5CueSource(wheelTurn)).toBe(
      LUCKY_METER_SOUND_SOURCES[wheelTurn].src[0],
    );
    expect(workbenchHtml5CueSource(sparkWrite)).toBe(
      LUCKY_METER_SOUND_SOURCES[sparkWrite].src[0],
    );
    // Every catalogue scene recording, including wheelTurn for the Reactive
    // crystal scene, is available through the HTML5 preview path.
    for (const scene of WORKBENCH_SCENES) {
      expect(workbenchHtml5CueSource(scene.cue), scene.id).toBe(
        LUCKY_METER_SOUND_SOURCES[scene.cue].src[0],
      );
    }
    expect(workbenchHtml5CueSource('unknown')).toBeNull();
  });
});

describe('scene builders', () => {
  it('declines a surface it does not own instead of taking over its frames', async () => {
    const scene = WORKBENCH_SCENES[0];
    await expect(
      buildWorkbenchScene({ scene, surface: null }),
    ).resolves.toBeNull();
    await expect(
      buildWorkbenchScene({ scene, surface: { kind: 'webgl' } }),
    ).resolves.toBeNull();
  });
});

describe('workbench finale preview', () => {
  const readSource = (path) =>
    readFileSync(resolve(process.cwd(), path), 'utf8');
  const workbench = readSource('components/graphics/CreativeWorkbench.jsx');

  it('promotes the mounted finale to written so it can close itself', () => {
    // The visitor page promotes the Spark when the writer finishes; a fixed
    // \u201cwriting\u201d prop would leave the flourish unrendered and the scene loop
    // running for as long as the sandbox is open.
    expect(workbench).toContain('state={previewState}');
    expect(workbench).toContain("setPreviewState('written')");
    expect(workbench).toContain("setPreviewState('writing')");
    expect(workbench).not.toContain(
      'handlePreviewComplete = useCallback(() => {}, [])',
    );
  });

  it('tunes with the scene module\u2019s own bands instead of a second copy', () => {
    expect(workbench).toContain('SKY_AUDIO_TUNING_BANDS as SKY_TUNING_BANDS');
    expect(workbench).toContain(
      'SKY_AUDIO_TUNING_DEFAULT as DEFAULT_SKY_TUNING',
    );
    expect(workbench).toContain('normalizeTuning as normalizeSkyTuning');
    expect(workbench).not.toContain('function normalizeSkyTuning');
    expect(workbench).not.toContain("const SKY_TUNING_BANDS = ['level'");
  });

  it('mounts the production meter with its forced tier and live tuning', () => {
    // The sandbox shows the real component, not a canvas copy of it, so the
    // selected tier and the four existing sliders reach the scene a visitor
    // receives.
    expect(workbench).toContain(
      "isStagePreview = scene.preview === 'lucky-meter-stage'",
    );
    expect(workbench).toContain('<LuckyMeterStage');
    expect(workbench).toContain('quality={{ tier: stageTier.id');
    expect(workbench).toContain('audioTuning={audioTuning}');
    // A settled meter stops itself, so a cue audition has to hold the mounted
    // preview awake or the sandbox plays the recording against a still frame.
    expect(workbench).toContain('auditioning={auditioning}');
    expect(workbench).toContain("sound.once?.('end', finish, playId)");
    // The preview resolves its season from a real date, so the label is not
    // silently omitted when the scene mounts.
    expect(workbench).toContain(
      "seasonName: getSeasonForDate(new Date())?.name ?? ''",
    );
    // A Howl reports a duration of 0 until its file loads; that must keep the
    // 12 s cap, not collapse the guard to 2 s and sleep while the cue plays.
    expect(workbench).toContain(
      'const knownSeconds = Number.isFinite(seconds) && seconds > 0;',
    );
    expect(workbench).toContain(
      '(knownSeconds ? Math.min(12, seconds + 0.5) : 12) * 1000',
    );
  });
});
