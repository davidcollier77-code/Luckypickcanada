import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { LUCKY_CARDS } from '../app/lucky-card-data';
import {
  SHARE_ARTWORK_BOX,
  getContainedImageRect,
} from '../app/lib/lucky-card-share-layout';

/**
 * Structural guard for `specs/094-lucky-card-reveal-polish` (entry affordance,
 * tier chip, halo/rim) and `specs/101-lucky-card-reveal-cinematics` (cinematic
 * stage, shared two-face finish, staged arrival).
 *
 * `app/lucky-card-reveal.js` is a JSX-in-`.js` Next.js component: the Vitest
 * pipeline refuses to parse JSX in `.js` files, so the component itself cannot
 * be rendered in jsdom the way `app/lucky-reveal-celebration.jsx` is. This guard
 * therefore pins the exact markup contract, the executed tier values that drive
 * it live in `__tests__/lucky-card-tier-presentation.test.js`, and the rendered
 * behaviour is measured by `artifacts/reveal-card-cinematics/probe.cjs`.
 */

const componentPath = resolve(process.cwd(), 'app/lucky-card-reveal.js');
const source = readFileSync(componentPath, 'utf8');
const cardFinishUsages = source.match(/<CardFinish[^>]*\/>/g) || [];

describe('Lucky Card reveal presentation markup', () => {
  it('reserves the card footprint before the card mounts', () => {
    const scopeIndex = source.indexOf('ref={scope}');
    const scopeEnd = source.indexOf('>', scopeIndex);
    const scopeMarkup = scopeIndex >= 0 && scopeEnd > scopeIndex
      ? source.slice(scopeIndex, scopeEnd)
      : '';

    expect(scopeMarkup).toContain('min-h-[437px]');
    expect(scopeMarkup).toContain('md:min-h-[485px]');
    expect(scopeMarkup).toContain("style={{ perspective: '1200px' }}");
  });

  it('renders the entry control as a large, described, tappable button', () => {
    const button = source.slice(
      source.indexOf('<button'),
      source.indexOf('</button>'),
    );

    expect(button).toContain('onClick={triggerCardDraw}');
    expect(button).toContain('aria-describedby="lucky-card-reveal-hint"');
    expect(button).toContain('gold-3d-btn');
    // px, not rem: the page root font-size drops to 15px on mobile, so a rem-based
    // minimum would fall below the 56 px touch target.
    expect(button).toContain('style={{ minHeight: 56 }}');
    expect(button).toContain('cursor-pointer');
    expect(button).toContain('touch-manipulation');
    expect(button).toContain('w-full');
    expect(button).toContain('sm:w-auto');
    // The accessible name is produced by the visible label only.
    expect(button).toContain(
      "{isGenerating ? 'Revealing...' : \"Reveal Today's Luck\"}",
    );
    expect(button).toMatch(
      /<span className="gold-cta-emoji" aria-hidden="true">\s*♠\s*<\/span>/,
    );

    expect(source).toContain('id="lucky-card-reveal-hint"');
    expect(source).toContain("'Tap to reveal today’s Lucky Card'");
    expect(source).toContain("'Drawing your Lucky Card…'");
  });

  it('drives the revealed presentation from the shared tier module', () => {
    expect(source).toContain(
      "import { getLuckyCardTierPresentation } from './lucky-card-presentation';",
    );
    expect(source).toContain(
      'const tierPresentation = getLuckyCardTierPresentation(selectedCard?.tier);',
    );

    // Tier chip, card name and collection caption.
    expect(source).toContain('data-tier={tierPresentation.id}');
    expect(source).toContain('{tierPresentation.label} Tier');
    expect(source).toMatch(
      /<h2 className="text-2xl font-black tracking-tight text-white drop-shadow-lg">\s*\{selectedCard\.title\}\s*<\/h2>/,
    );
    expect(source).toContain('Series 1 · Added to your collection');
    expect(source).toContain('color: tierPresentation.chipText');
    expect(source).toContain(
      'backgroundColor: `rgba(${tierPresentation.accentRgb}, 0.12)`',
    );

    // Quote panel border picks up the tier accent without changing its layout.
    expect(source).toContain(
      'style={{ borderColor: `rgba(${tierPresentation.accentRgb}, 0.3)` }}',
    );
  });

  it('paints one glossy finish on both faces of every card', () => {
    expect(cardFinishUsages).toHaveLength(2);
    expect(cardFinishUsages[0]).toContain('revealed={false}');
    expect(cardFinishUsages[1]).toContain('revealed={isRevealed}');

    // Both faces receive the same three always-on layers, plus the revealed-only
    // tier bloom and single glint pass, all from the one finish component.
    expect(source).toContain('data-card-finish={tierPresentation.id}');
    expect(source).toContain(
      "data-card-finish-state={revealed ? 'revealed' : 'idle'}",
    );
    for (const layer of ['gloss', 'specular', 'bevel', 'tier-bloom', 'glint']) {
      expect(
        source.match(new RegExp(`data-card-finish-layer="${layer}"`, 'g')) ||
          [],
      ).toHaveLength(1);
    }
    // Shared manufactured-metal layers on both faces, driven by the same
    // CardFinish component and the existing one-shot Motion sequence.
    for (const layer of [
      'brushed',
      'engrave',
      'rim-light',
      'metal-sweep',
      'metal-rim',
    ]) {
      expect(
        source.match(new RegExp(`data-card-finish-layer="${layer}"`, 'g')) ||
          [],
      ).toHaveLength(1);
    }
    expect(source).toContain('CARD_GLOSS_STYLE');
    expect(source).toContain('CARD_SPECULAR_STYLE');
    expect(source).toContain('CARD_BEVEL_STYLE');
    expect(source).toContain('CARD_BRUSHED_STYLE');
    expect(source).toContain('CARD_ENGRAVE_STYLE');
    expect(source).toContain('CARD_RIM_LIGHT_STYLE');

    // The old single flat sheen is gone, so no card can fall back to it.
    expect(source).not.toContain('cardPolishSheenStyle');
    expect(source).not.toContain('{!preserveCoastToCoastPolish && (');

    // Reduced motion never mounts the reveal canvases.
    expect(source).toMatch(
      /\{isGenerating && !shouldReduceMotion && \(\s*<canvas\s+ref=\{bgCanvasRef\}/,
    );
    expect(source).toMatch(
      /\{isGenerating && !shouldReduceMotion && \(\s*<canvas\s+ref=\{fgCanvasRef\}/,
    );

    // Every card, including Coast-to-Coast Tale, receives the same shared
    // frame, dark metal surface and finish; there is no per-card styling bypass.
    expect(source).not.toContain('preserveCoastToCoastPolish');
    expect(source).toContain('data-card-frame="polish"');
    expect(
      source.match(
        /\.\.\.cardPolishFrameStyle,\s*backgroundColor: cardMetalSurface\.base,\s*backgroundImage: cardMetalSurface\.body,/g,
      ) || [],
    ).toHaveLength(2);
  });

  it('adds a cinematic, tier-scaled stage behind the revealed card', () => {
    expect(source).toContain('data-reveal-stage={tierPresentation.id}');
    expect(source).toContain('data-reveal-charge={tierPresentation.id}');
    expect(source).toContain('data-reveal-spotlight={tierPresentation.id}');
    expect(source).toContain('data-reveal-shaft={tierPresentation.id}');
    expect(source).toContain('data-reveal-shockwave="primary"');
    expect(source).toContain('data-reveal-shockwave="echo"');
    expect(source).toContain('data-reveal-ember=""');
    expect(source).toContain('data-reveal-floor={tierPresentation.id}');
    expect(source).toContain('const REVEAL_EMBERS = [');

    // Every stage value comes from the tier module, not from local magic numbers.
    for (const value of [
      'tierPresentation.spotlightOpacity',
      'tierPresentation.shockwaveOpacity',
      'tierPresentation.shockwaveScale',
      'tierPresentation.glossOpacity',
      'tierPresentation.sweepDuration',
      'tierPresentation.emberOpacity',
    ]) {
      expect(source).toContain(value);
    }

    // Decorative only: never announced, never interactive.
    expect(source).toContain('aria-hidden="true"');
    expect(source).toContain(
      'className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center"',
    );
  });

  it('keeps the reveal moment accessible under reduced motion', () => {
    // The static lighting stays visible without a fade...
    expect(source).toContain('data-card-halo={tierPresentation.id}');
    expect(source).toMatch(
      /entranceMotion\(\s*shouldReduceMotion,\s*\{ opacity: 0 \},\s*\{\s*duration: 0\.8,?\s*\},?\s*\)/,
    );
    expect(source).toMatch(
      /entranceMotion\(\s*shouldReduceMotion,\s*\{ opacity: 0 \},\s*\{\s*duration: tierPresentation\.revealDuration,?\s*\},?\s*\)/,
    );
    expect(source).toContain('filter: `blur(${tierPresentation.haloBlur}px)`');
    expect(source).toMatch(
      /entranceMotion\(\s*shouldReduceMotion,\s*\{ opacity: 0, scale: 0\.9 \},\s*\{\s*duration: 0\.9,?\s*\},?\s*\)/,
    );
    expect(source).toMatch(
      /entranceMotion\(\s*shouldReduceMotion,\s*\{ opacity: 0, scaleX: 0\.82 \},\s*\{\s*duration: 0\.7,?\s*\},?\s*\)/,
    );

    // ...while every one-shot layer is not mounted at all.
    const oneShotSection = source.slice(
      source.indexOf('{!shouldReduceMotion && ('),
      source.indexOf('data-reveal-floor'),
    );
    expect(oneShotSection).toContain('data-reveal-shockwave="primary"');
    expect(oneShotSection).toContain('data-reveal-ember=""');
    expect(source).toContain('{revealed && !shouldReduceMotion && (');

    // The tier accent ring on the revealed front is unchanged.
    expect(source).toContain(
      'boxShadow: `inset 0 0 0 2px rgba(${tierPresentation.accentRgb}, ${tierPresentation.frameOpacity}), inset 0 0 26px rgba(${tierPresentation.accentRgb}, ${tierPresentation.innerGlow})`',
    );
  });

  it('settles the revealed presentation in sequence', () => {
    expect(source).toContain('{ duration: 0.55, delay: 0.12 }');
    expect(source).toContain('{ duration: 0.5, delay: 0.24 }');
    expect(source).toContain('{ duration: 0.45, delay: 0.34 }');

    // Copy, order and layout of the revealed blocks are unchanged.
    const chipIndex = source.indexOf('{tierPresentation.label} Tier');
    const titleIndex = source.indexOf('{selectedCard.title}');
    const quoteIndex = source.indexOf('{selectedCard.quote');
    const shareIndex = source.indexOf('<LuckyCardShare card={selectedCard} />');
    expect(chipIndex).toBeGreaterThan(0);
    expect(titleIndex).toBeGreaterThan(chipIndex);
    expect(quoteIndex).toBeGreaterThan(titleIndex);
    expect(shareIndex).toBeGreaterThan(quoteIndex);
  });

  it('preserves the existing reveal functionality and artwork delivery', () => {
    // Draw weighting, anti-repeat and daily lock are untouched.
    expect(source).toContain(
      "const STORAGE_KEY = 'lucky-pick-canada-todays-lucky-moment';",
    );
    expect(source).toContain('selectWeightedLuckyCard(previousCardId)');
    expect(source).toContain('selectRandomQuote(previousQuote)');
    // The quote is attached to a copy, never by mutating the shared card record.
    expect(source).not.toContain('card.quote = selectRandomQuote');
    expect(source).toMatch(/quote: selectRandomQuote\(previousQuote\),/);
    expect(source).toMatch(
      /window\.localStorage\.setItem\(\s*'unlockedCards',\s*JSON\.stringify\(collection\),?\s*\);/,
    );

    // Tier hit counts and the flip timings that drive the canvas/audio choreography.
    expect(source).toMatch(
      /const TIER_HITS = \{\s*standard: 3,\s*premium: 4,\s*flagship: 5,?\s*\};/,
    );
    expect(source).toContain('const FINAL_FLIP_TIME = 0.6;');
    expect(source).toContain('const FINAL_FLIP_DURATION = 1.2;');

    // Authored audio cues are still the ones scheduled by the reveal.
    for (const cue of [
      '/sounds/standard_beam_shot.mp3',
      '/sounds/standard_final_beam.mp3',
      '/sounds/standard_beam_impact.mp3',
      '/sounds/standard_final_lock.mp3',
      '/sounds/standard_final_discharge.mp3',
      '/sounds/standard_reveal_snap.mp3',
      '/sounds/standard_electrical_arc.mp3',
      '/sounds/standard_card_shake.mp3',
    ]) {
      expect(source).toContain(cue);
    }

    // AVIF-first with WebP fallback, the shared backdrop and the card back art.
    expect(source).toContain('srcSet={selectedCard.image}');
    expect(source).toContain("selectedCard.image.replace('.avif', '.webp')");
    expect(source).toContain('srcSet="/IMG_20260728_220305_112042.avif"');
    expect(source).toContain('/NGC4216_crawford-1280w.avif 1280w');
    expect(source).toContain('/NGC4216_crawford-1920w.avif 1920w');
    expect(source).toContain('/NGC4216_crawford.avif 2949w');

    // Sharing, the collection binder and the return-home link still render.
    expect(source).toContain('<LuckyCardShare card={selectedCard} />');
    expect(source).toContain('<CollectionBinder />');
    expect(source).toContain('Return to Home');

    // No third-party runtime beyond the repository's Motion dependency. The
    // shared graphics helper, the Motion foundation and the resource-readiness
    // hold are the only local modules this reveal imports beyond its own
    // presentation.
    const importModules = [...source.matchAll(/from\s+'([^']+)';/g)].map(
      (match) => match[1],
    );
    expect(importModules).toEqual([
      'react',
      '../components/IntentPrefetchLink',
      './collection-binder',
      'howler',
      'motion/react',
      './lucky-card-data',
      './lucky-card-presentation',
      './lucky-card-share',
      './lib/audio',
      './lib/resource-readiness',
      './lib/graphics-capabilities',
      './lib/motion',
      './lib/motion-sequence',
      '../components/midnight-countdown',
    ]);

    // The existing one-shot sequence and the shared phase bridge coexist: the
    // card timeline stays authoritative and the interface mirrors its phases.
    expect(source).toContain(
      "const REVEAL_MOTION_PHASES = ['idle', 'charging', 'revealed', 'presented'];",
    );
    expect(source).toContain(
      'createMotionSequence({ phases: REVEAL_MOTION_PHASES })',
    );
    expect(source).toContain('data-motion-phase={revealMotionPhase');
    expect(source).toContain('resolveMotionTransition(');
  });
});

describe('Lucky Card reveal VFX and lifecycle contract', () => {
  it('keeps electrical energy blue-white and molts tier metal separately', () => {
    expect(source).not.toContain('217, 70, 239');
    expect(source).not.toContain('colors.pink');
    expect(source).toContain('const ELECTRIC = {');
    expect(source).toContain('const TIER_METAL = {');
    for (const tier of ['standard', 'premium', 'flagship']) {
      expect(source).toContain(`${tier}: {`);
    }
    expect(source).toContain('material.rimFlows.forEach(drawRimFlow)');
    expect(source).toContain('drawPoolBand(material.pools)');
    expect(source).toContain('material.drips.forEach(drawDrip)');
  });

  it('routes all completion and fallback paths through one guarded completion path', () => {
    expect(source).toMatch(
      /const finishReveal = useCallback\(\s*\(transactionId = audioTransactionIdRef\.current\) => \{/,
    );
    expect(source).toMatch(
      /const handleRevealFailure = useCallback\(\s*\(transactionId, error\) => \{/,
    );
    expect(source).toMatch(
      /const reconcileRevealDeadlines = useCallback\(\(\) => \{/,
    );
    expect(source).toContain(
      'if (completedTransactionRef.current === transactionId) return false;',
    );
    expect(source).toContain('revealTimerRef.current = setTimeout(() => {');
    expect(source).toContain('fallbackTimerRef.current = setTimeout(() => {');
    expect(source).toContain('watchContextLoss(canvas, {');
    expect(source).toContain('onVisibilityChange((visible) => {');
    expect(source).toContain('isMountedRef.current = true;');
    expect(source).toContain('motionSequence.dispose();');
    expect(source).toContain('queueMicrotask(() => {');
    expect(source).toContain('getGraphicsProfile()');
    expect(source).toMatch(
      /executeRevealState\(currentTransactionId\);\s+finishReveal\(currentTransactionId\);/,
    );
    // Foreground-only context failure, delayed audio preparation and post-flip
    // geometry stay on the same guarded path.
    expect(source).toContain('if (!bgCtx || !fgCtx) {');
    expect(source).toContain(
      'scheduleRevealDeadlineTimers(performance.now());',
    );
    expect(source).toContain('function readCardMetrics(cardElement) {');
    expect(source).toContain('readCardMetrics(cardRef.current)');
  });
});

describe('Lucky Card reveal physical depth contract', () => {
  it('gives the card an 8 px edge body between two backface-hidden art faces', () => {
    expect(source).toContain('const CARD_THICKNESS_PX = 8;');
    expect(source).toContain('const CARD_EDGE_SLICES = 7;');
    expect(source).toContain(
      'const CARD_FACE_BACK_TRANSFORM = `translateZ(${CARD_THICKNESS_PX / 2}px)`;',
    );
    expect(source).toContain(
      'const CARD_FACE_FRONT_TRANSFORM = `rotateY(180deg) translateZ(${CARD_THICKNESS_PX / 2}px)`;',
    );
    expect(source).toContain(
      "function getCardEdgeSliceStyle(index, accentRgb, tierId = 'standard') {",
    );
    expect(source).toContain('const sliceDepth = CARD_THICKNESS_PX / 2 - 0.6;');
    expect(source).toContain('const CARD_SIDE_METAL = {');
    expect(source).toContain('const CARD_METAL_SURFACES = {');
    expect(source).toContain('data-card-edge="stack"');
    expect(source).toContain('data-card-thickness={CARD_THICKNESS_PX}');
    expect(source).toContain('data-card-edge-material={tierPresentation.id}');
    expect(source).toContain('data-card-edge-slice={slice.index}');
    expect(source).toContain('data-card-silhouette="machined-metal"');
    expect(source).toContain('data-card-body={tierPresentation.id}');
    expect(source).toContain('data-card-surface={tierPresentation.id}');
    expect(source).toMatch(
      /getCardEdgeSliceStyle\(\s*index,\s*tierPresentation\.accentRgb,\s*tierPresentation\.id,?\s*\)/,
    );
    // The old lit paper/cream core is gone: inner slices now use dark metal.
    expect(source).not.toContain('const light = Math.round(252 * shade);');
    expect(source).not.toContain('rgb(${light}, ${light - 6}, ${light - 18})');
    expect(source).toContain('transform: CARD_FACE_BACK_TRANSFORM,');
    expect(source).toContain('transform: CARD_FACE_FRONT_TRANSFORM,');
    expect(source).toContain("perspective: '1100px'");
    // Both the flip container and the edge stack must preserve 3D.
    expect(source.match(/transformStyle: 'preserve-3d'/g) || []).toHaveLength(
      2,
    );

    // Both art faces stay backface-hidden and the artwork delivery is untouched.
    expect(source.match(/backfaceVisibility: 'hidden'/g) || []).toHaveLength(2);
    expect(source).toContain('srcSet="/IMG_20260728_220305_112042.avif"');
    expect(source).toContain('srcSet={selectedCard.image}');
  });

  it('adds directional lighting, shadows, reflections and light-reactive overlays', () => {
    for (const marker of [
      'data-card-shadow="contact"',
      'data-card-reflection={tierPresentation.id}',
      'data-card-lighting="back-plasma"',
      'data-card-lighting="back-shade"',
      'data-card-lighting="front-plasma"',
      'data-card-lighting="front-molten"',
      'data-card-lighting="front-shade"',
    ]) {
      expect(source).toContain(marker);
    }
    expect(source).toContain('function getBeamKnockDirection(hitIndex) {');
    expect(source).toContain('function getBeamLightDirection(tier) {');
    expect(source).toContain('function getCardPlasmaLightStyles(beamLight) {');
    expect(source).toContain(
      'const cardBeamLight = getBeamLightDirection(selectedCard?.tier);',
    );
    expect(source).toContain('const drawCardStrikeLighting = ({');
    expect(source).toContain(
      'const traceRoundedRectPath = (ctx, x, y, width, height, radius) => {',
    );
    expect(source).toContain('drawCardStrikeLighting({');

    // Overlays and the lift shadow ride the existing one-shot sequence.
    expect(source).toContain(
      'const finalContactAbs = finalHitStartTime + HIT_CONTACT_OFFSET;',
    );
    expect(source).toContain(
      'const flipEndAbs = flipAbsTime + FINAL_FLIP_DURATION;',
    );
    expect(source).toContain(
      "{ at: flipEndAbs, duration: POST_FLIP_DISSIPATION, ease: 'linear' },",
    );
    expect(source).toContain(
      "{ at: flipAbsTime, duration: FINAL_FLIP_DURATION, ease: 'linear' },",
    );

    // Review follow-ups: the unmirrored front angle, projected flip rim width,
    // clean replay baseline and both plasma overlays ending at zero.
    expect(source).toContain('frontAngle: angle,');
    expect(source).toContain(
      'function readProjectedCardWidth(cardWidth, flipElement) {',
    );
    expect(source).toContain('rimWidth = cardW,');
    expect(source).toContain('const rimWidth = readProjectedCardWidth(');
    // Shared lighting definitions stay consolidated and byte-identical.
    expect(source).toContain('const CARD_PLASMA_GRADIENT_STOPS = [');
    expect(source).toContain("rgba(${rgb.join(', ')}, ${alpha}) ${position}%");
    expect(source).toContain('const CARD_LIGHT_OVERLAY_STYLE = {');
    expect(source).toContain('const LIGHT_FLOOR_ELLIPSE_SQUASH = 0.26;');
    expect(source).toContain('bgCtx.scale(1, LIGHT_FLOOR_ELLIPSE_SQUASH);');
    expect(source).toContain('ctx.scale(1, LIGHT_FLOOR_ELLIPSE_SQUASH);');
    expect(source).toContain("const electricRgb = ELECTRIC.blue.join(', ');");
    expect(source).not.toContain("const electricRgb = '14, 165, 233';");
    expect(source).toContain('const CARD_LIGHTING_KEYFRAMES = {');
    expect(source).toContain('shade: [0, 0.92, 0.5, 0],');
    expect(source).toContain('backPlasma: [0, 0.92, 0.72, 0],');
    expect(source).toContain('frontPlasma: [0, 0.9, 0.66, 0],');
    expect(source).toContain('molten: [0, 0.82, 1, 0.55, 0],');
    expect(source).toContain('const CARD_LIGHTING_FADE_AFTER_FLIP = {');
    expect(source).toContain('backPlasma: 0.9,');
    expect(source).toContain('frontPlasma: 0.45,');
    expect(source).toContain('opacity: CARD_LIGHTING_KEYFRAMES.shade');
    expect(source).toContain('opacity: CARD_LIGHTING_KEYFRAMES.backPlasma');
    expect(source).toContain('opacity: CARD_LIGHTING_KEYFRAMES.frontPlasma');
    expect(source).toContain('opacity: CARD_LIGHTING_KEYFRAMES.molten');
    expect(source).toContain('CARD_LIGHTING_FADE_AFTER_FLIP.backPlasma');
    expect(source).toContain('CARD_LIGHTING_FADE_AFTER_FLIP.frontPlasma');
    expect(source.match(/\.\.\.CARD_LIGHT_OVERLAY_STYLE,/g) || []).toHaveLength(
      3,
    );
    // Two shade overlays plus the shared style definition.
    expect(
      source.match(/\.\.\.CARD_LIGHT_OVERLAY_BASE_STYLE,/g) || [],
    ).toHaveLength(3);
    expect(source).not.toContain('let currentTime = 0;');
    expect(source).toContain(
      'backShadeRef,\n      frontShadeRef,\n      backPlasmaRef,\n      plasmaLightRef,\n      moltenLightRef,',
    );
    expect(source).toContain('{ opacity: 0.5, scaleX: 1, scaleY: 1 },');
  });

  it('renders tapered discharges, depth-separated arcs and lightning-lit molten metal', () => {
    expect(source).toContain('const shape = points.map((_, index) => {');
    expect(source).toContain('pass(5.4, ELECTRIC.deep, a * 0.14);');
    expect(source).toContain(
      'if (options.hotCore !== false) pass(0.27, ELECTRIC.white, a);',
    );
    expect(source).toContain('taper: 0.86, pinchSeed: branch');
    expect(source).toContain('const depthScale = arc.behind ? 1.055 : 1;');
    expect(source).toContain('const depthShiftY = arc.behind ? 3 : 0;');
    expect(source).toContain('hotCore: !arc.behind && arc.width > 1.2,');
    expect(source).toContain('const sparkDepth = spark.behind ? 1.06 : 1;');
    expect(source).toContain('const metalArcTemplates = [');
    expect(source).toContain(
      'metalArcs: metalArcSelection.map((index) => metalArcTemplates[index]),',
    );
    expect(source).toContain('const drawMetalArc = (link) => {');
    expect(source).toContain('material.metalArcs.forEach(drawMetalArc);');
    expect(source).toContain(
      'const floorAlpha = clamp01(moltenFade * floorProgress * 0.36);',
    );
    expect(source).toContain('const cardSpill =');
    expect(source).toContain('mixRgb(sheenRgb, ELECTRIC.hot, 0.55)');

    // Electrical identity and tier metal palettes stay unchanged.
    expect(source).not.toContain('217, 70, 239');
    expect(source).toContain('const ELECTRIC = {');
    expect(source).toContain('const TIER_METAL = {');
  });

  it('keeps impact reactions directional and every timing unchanged', () => {
    expect(source).toContain(
      'const { knockX, knockY } = getBeamKnockDirection(i);',
    );
    expect(source).toContain('x: [0, 13 * knockX, -7 * knockX, 5 * knockX],');
    expect(source).toContain(
      'rotateY: [0, -8 * knockX, 5 * knockX, -2 * knockX],',
    );
    expect(source).toContain(
      'const finalKnock = getBeamLightDirection(card.tier);',
    );
    expect(source).toContain('x: 8 * finalKnock.knockX,');
    expect(source).toContain('const finalKickY = 18 + 6 * finalKnock.knockY;');
    expect(source).toContain(
      'y: finalKnock.knockY < 0 ? -finalKickY : finalKickY,',
    );
    expect(source).toContain('rotateY: 6 * finalKnock.knockX,');
    // The final-impact segment must end exactly where the throw starts so
    // Motion keeps its kick target keyframes for every tier's hit count.
    expect(source).toContain(
      'const finalContactAbs = finalHitStartTime + HIT_CONTACT_OFFSET;',
    );
    expect(source).toContain('const FINAL_IMPACT_DURATION = 0.2;');
    expect(source).toContain('at: finalContactAbs,');
    expect(source).toContain('duration: FINAL_IMPACT_DURATION,');
    expect(source).toContain(
      'const flipAbsTime = finalContactAbs + FINAL_IMPACT_DURATION;',
    );
    expect(source).toContain('const FINAL_FLIP_TIME = 0.6;');
    expect(source).toContain('const FINAL_FLIP_DURATION = 1.2;');
    expect(source).toContain('const POST_FLIP_DISSIPATION = 4.2;');
  });

  it('fits the untouched card back inside the metal body and shows the front on stored reveals', () => {
    expect(source).toContain('const CARD_BACK_ART_STYLE = {');
    expect(source).toContain('512 / 309');
    expect(source).toContain('data-card-back-art="fitted"');
    expect(source).toContain('style={CARD_BACK_ART_STYLE}');
    // The back artwork file names are unchanged; presentation alone fits the
    // visible card, with no object-cover crop of the back design.
    expect(source).toContain('srcSet="/IMG_20260728_220305_112042.avif"');
    expect(source).toContain('src="/IMG_20260728_220305_112042.webp"');
    expect(source).toContain('className="absolute"');
    expect(source).not.toContain(
      'className="h-full w-full rounded-2xl object-cover"\n                      src="/IMG_20260728_220305_112042.webp"',
    );
    // A same-day stored reveal mounts without the timeline; the flip wrapper
    // renders the revealed orientation statically instead of exposing the back.
    expect(source).toContain('isReady && isRevealed && !isGenerating');
    expect(source).toContain("? 'rotateY(180deg)'");
    expect(source).toContain('data-card-front-art={selectedCard.id}');
    expect(source).toContain('data-card-front-image={selectedCard.id}');
    expect(source).toContain('data-card-fallback="metal"');
  });

  it('choreographs anticipation, traveling metal reflections and a deeper lift shadow', () => {
    // Coil/anticipation before the final kick, on the existing milestones.
    expect(source).toContain(
      '// Anticipation: the card coils away from the beam',
    );
    expect(source).toContain('at: Math.max(0, finalContactAbs - 0.3),');
    expect(source).toContain('scale: 0.94,');
    expect(source).toContain('rotateX: -5,');
    // Anticipation and throw stay on the kick's side of rest on every kicked
    // axis, so sparse mobile frames cannot sample a zero-crossing.
    expect(source).toContain('y: finalKickY * 0.22,');
    expect(source).toContain('x: 2.4 * finalKnock.knockX,');
    expect(source).toContain('rotateY: 2.4 * finalKnock.knockX,');

    // Off-axis tumble adds perspective depth to the 180-degree flip.
    expect(source).toContain('rotateX: [0, 6, 2.5, 0],');
    expect(source).toContain('rotateZ: [0, -2, 1.1, 0],');
    // The throw keeps the kick's tilt direction so sparse mobile frames cannot
    // sample a zero-crossing instead of the authored directional reaction.
    expect(source).toContain('rotateY: 3.2 * finalKnock.knockX,');
    expect(source).toContain('x: 2.5 * finalKnock.knockX,');

    // Traveling sheen and rim highlights on both faces; all end clear so the
    // settled artwork stays the focal point.
    for (const ref of [
      'backMetalSweepRef',
      'frontMetalSweepRef',
      'backMetalRimRef',
      'frontMetalRimRef',
    ]) {
      expect(source).toContain(`const ${ref} = useRef(null);`);
    }
    expect(source).toContain(
      "{ x: ['0%', '330%'], opacity: [0, 0.58, 0.4, 0] },",
    );
    expect(source).toContain(
      "{ x: ['0%', '330%'], opacity: [0, 0.72, 0.55, 0] },",
    );
    expect(source).toContain('{ opacity: [0, 0.68, 0.3, 0] },');
    expect(source).toContain('{ opacity: [0, 0.8, 0.52, 0] },');
    expect(source).toContain('metalSweepRef={backMetalSweepRef}');
    expect(source).toContain('metalSweepRef={frontMetalSweepRef}');
    expect(source).toContain('metalRimRef={backMetalRimRef}');
    expect(source).toContain('metalRimRef={frontMetalRimRef}');

    // Tighter core contact shadow adds weight to the lift and landing.
    expect(source).toContain('const cardCoreShadowRef = useRef(null);');
    expect(source).toContain('data-card-shadow="contact-core"');
    expect(source).toContain('scaleX: [1, 0.56, 1],');
    expect(source).toContain('opacity: [0.55, 0.18, 0.55],');
  });
});

describe('Lucky Card reveal plasma capture choreography contract', () => {
  it('keeps a living plasma force gathering with core, filaments and tendrils', () => {
    expect(source).toContain('const drawPlasmaGather = ({');
    expect(source).toContain('const drawPlasmaCapture = ({');
    expect(source).toContain('const drawCaptureRelease = ({');
    expect(source).toContain(
      'const plasmaPerimeterPoint = (frame, u, v, push = 0) => {',
    );
    expect(source).toContain(
      'const cardPerimeterPointAtAngle = (frame, angle) => {',
    );
    expect(source).toContain(
      'const buildCardPerimeterPolyline = (frame, inset = 0) => {',
    );
    expect(source).toContain(
      'const plasmaCorePoint = (frame, originX, originY, pull = 0.5) => {',
    );
    // Gathering runs from reveal start through the flip, not inside hit windows only.
    expect(source).toContain('const gatherProgress = clamp01(');
    expect(source).toContain('progress: gatherProgress,');
    expect(source).toContain(
      'const tendrilCount = Math.max(1, Math.round((2 + power * 0.7) * detail));',
    );
    expect(source).toContain(
      'const filamentCount = Math.max(2, Math.round((4 + power * 1.2) * detail));',
    );
    expect(source).toContain('const coreHalo = bgCtx.createRadialGradient(');
    // Gather and capture stay drawn only while the pre-flip stage owns the card.
    expect(source).toContain('if (elapsed < flipEndTime) {');
  });

  it('latches progressive perimeter sites that follow the live card and flip', () => {
    expect(source).toContain('const PLASMA_CAPTURE_SITES = [');
    const siteBlock = source.slice(
      source.indexOf('const PLASMA_CAPTURE_SITES = ['),
      source.indexOf('// Short post-flip handoff'),
    );
    expect((siteBlock.match(/\{ u:/g) || []).length).toBe(12);
    expect(source).toContain('const completedBeforeHit = isFinalHit');
    expect(source).toContain('const captureLevel = clamp01(');
    expect(source).toContain(
      'const grip = clamp01(level * siteCount - index);',
    );
    expect(source).toContain('if (index % 2 === 0 || grip > 0.86) {');
    expect(source).toContain(
      'const hookReach = (7 + frame.w * 0.022) * settle * (0.85 + grip * 0.3);',
    );
    expect(source).toContain('const ringScale = 1.22 - 0.2 * lock;');
    // Live frame reads position, scale and projected flip width each frame.
    expect(source).toContain(
      'readCardMetrics(cardRef.current) ?? fallbackMetrics',
    );
    expect(source).toContain('const projectedWidth = readProjectedCardWidth(');
    expect(source).toContain('const captureFrame = {');
    expect(source).toContain('const flipTracking =');
    expect(source).toContain('const lockTightness =');
    // Contact lands on the existing 0.4 s milestones and beams aim at the perimeter.
    expect(source).toContain('const P_CONTACT = HIT_CONTACT_OFFSET;');
    expect(source).toContain('const F_CONTACT = HIT_CONTACT_OFFSET;');
    expect(source).toContain('contactX: contactPoint.x,');
    expect(source).toContain('contactY: contactPoint.y,');
    expect(source).toContain('radiusY: radiusYOverride = null,');
    expect(source).toContain('contactX: contactOverrideX = null,');
    // Wrap currents start from the live contact's ellipse angle and attach to
    // the real endpoint instead of the legacy fixed hit angle.
    expect(source).toContain('const wrapStartAngle = Math.atan2(');
    expect(source).toContain('contactEllipseY / radiusY,');
    expect(source).toContain('contactEllipseX / radiusX,');
    expect(source).toContain('attachPoint.x = contactX;');
    expect(source).toContain('attachPoint.y = contactY;');
    // Corner release sites are derived from the site flag, not index stride.
    expect(source).toContain(
      'const PLASMA_CAPTURE_CORNER_SITES = PLASMA_CAPTURE_SITES.filter(',
    );
    expect(source).not.toContain('PLASMA_CAPTURE_SITES[corner * 3]');
    // No hand-computed final tracking curve remains: the live card frame drives it.
    expect(source).not.toContain('let trackingY = currentTargetY;');
    expect(source).not.toContain('trackingY = cy - 60 * easeOut;');
    // Final grip completes before the flip begins.
    expect(source).toContain('isFinalHit ? FINAL_FLIP_TIME : 0.64,');
    expect(source).toContain('const F_GRIP_END = FINAL_FLIP_TIME;');
  });

  it('suggests the hidden card with outline light and a bounded wash without touching artwork', () => {
    expect(source).toContain(
      'const tracerFrac = (time * 0.38 + seed * 0.13) % 1;',
    );
    expect(source).toContain('const washWindow = isFinal ? 0.8 : 0.34;');
    expect(source).toContain(
      'const peak = (isFinal ? 0.17 : 0.12) * envelope;',
    );
    expect(source).toContain("fgCtx.globalCompositeOperation = 'screen';");
    expect(source).toContain(
      'traceRoundedRectPath(fgCtx, x0, y0, frame.w, frame.h, 18);',
    );
    expect(source).toContain('fgCtx.clip();');
    // Canvas never repaints, replaces or alters the artwork, and the DOM lighting
    // layers stay the pinned five from Spec 327.
    expect(source).not.toContain('drawImage');
    expect((source.match(/data-card-lighting=/g) || []).length).toBe(5);
  });

  it('hands the capture off into the unchanged post-flip aftermath', () => {
    expect(source).toContain('const PLASMA_CAPTURE_RELEASE_SECONDS = 0.55;');
    expect(source).toContain(
      'if (afterglowTime < PLASMA_CAPTURE_RELEASE_SECONDS) {',
    );
    expect(source).toContain('drawCaptureRelease({');
    expect(source).toContain('drawMoltenBurnout(\n                bgCtx,');
    expect(source.indexOf('drawCaptureRelease({')).toBeLessThan(
      source.indexOf('drawMoltenBurnout(\n                bgCtx,'),
    );
    // The existing pre/post flip lifecycle, timings and drawing remain intact.
    expect(source).toContain('drawElectricalStrike({');
    expect(source).toContain('drawCardStrikeLighting({');
    expect(source).toContain('const rimWidth = readProjectedCardWidth(');
    expect(source).toContain('const FINAL_FLIP_TIME = 0.6;');
    expect(source).toContain('const FINAL_FLIP_DURATION = 1.2;');
    expect(source).toContain('const POST_FLIP_DISSIPATION = 4.2;');
  });
});

describe('Lucky Card reveal plasma capture audio sync contract', () => {
  it('schedules one local licensed plasma-charge bed through the existing system', () => {
    expect(source).toContain('/sounds/lucky-card-plasma-charge.mp3');
    expect(source.match(/lucky-card-plasma-charge\.mp3/g) || []).toHaveLength(
      1,
    );
    expect(source).toContain(
      'standardAudioRefs.current.plasmaCharge = new Howl({',
    );
    expect(source).toContain('plasmaCharge: null,');
    expect(source).toContain("'plasmaCharge',");
    expect(source).toContain('const plasmaChargePeak =');
    expect(source).toContain(
      "card.tier === 'flagship' ? 0.58 : card.tier === 'premium' ? 0.52 : 0.46;",
    );
    expect(source).toContain(
      '{ to: plasmaChargePeak, duration: Math.max(0.3, finalContactForAudio) },',
    );
    expect(source).toContain('finalFlipEndForAudio + 0.4,');
    expect(source).toContain(
      '() => plasmaCharge.fade(plasmaChargePeak, 0, 1600, id),',
    );
    // Burst cues are retimed to their measured envelopes on the existing milestones.
    expect(source).toContain('if (ramp) {');
    expect(source).toContain(
      "scheduleWebAudio('finalLock', contact - 0.04, 0.8, 0.15, 0, 0.85);",
    );
    expect(source).toContain(
      "          'beamImpact',\n          contact - 0.02,\n          isFinalHit ? 0.88 : 0.66 + i * 0.04,\n          0.85,\n          0.24,\n          1.2,",
    );
    expect(source).toContain(
      "            'cardShake',\n            contact - 0.03,\n            0.15 + i * 0.02,\n            0.35,\n            0,\n            0.62,",
    );
    expect(source).toContain(
      "            'finalDischarge',\n            finalFlipStartForAudio,\n            0.78,\n            1.5,\n            1.45,\n            2.7,",
    );
    expect(source).toContain(
      '            Math.max(0, finalFlipEndForAudio - 0.62),\n            0.28,\n            0.25,\n            0.6,\n            0.85,',
    );
    // Recognized tiers share the Howler fallback; unrecognized tiers keep the
    // legacy audio path with an accurate comment.
    expect(source).toContain(
      '} else if (hasTier && Number.isInteger(tierHits) && tierHits > 0) {',
    );
    expect(source).toContain(
      '// Unrecognized tiers: preserve the existing legacy audio choreography unchanged.',
    );
    expect(source).not.toContain('Premium / Flagship: preserve');
    // Howler fallback mirrors the offsets, seeks and delayed fades.
    expect(source).toContain('(contact - 0.02) * 1000,');
    expect(source).toContain('(contact - 0.03) * 1000,');
    expect(source).toContain('(contact - 0.04) * 1000,');
    expect(source).toContain('impact.seek(0.24, id);');
    expect(source).toContain('discharge.seek(1.45, id);');
    expect(source).toContain('snap.seek(0.6, id);');
    expect(source).toContain('() => discharge.fade(0.78, 0, 1500, id), 1200);');
    expect(source).toContain(
      'Math.max(0, finalFlipEndForAudio - 0.62) * 1000,',
    );
    // Existing authored flicker texture and post-flip residue stay.
    expect(source).toContain('const finalFlickers = [');
    expect(source).toContain(
      "scheduleWebAudio('electricalArc', postFlipStart, 0.3, 1.8, 0, 2.0);",
    );
  });
});

const FRONT_CARD_ASSETS = LUCKY_CARDS.map((card) => {
  const avifPath = resolve(
    process.cwd(),
    'public',
    card.image.replace(/^\//, ''),
  );
  return {
    id: card.id,
    tier: card.tier,
    avifPath,
    basePath: avifPath.replace(/\.avif$/, ''),
  };
});

function readAlphaBounds(data, width, height, threshold = 10) {
  let x0 = width;
  let y0 = height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * 4 + 3] > threshold) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  return { x0, y0, x1, y1 };
}

describe('Lucky Card engraved metal asset family', () => {
  it('ships every front as PNG, WebP and AVIF in the shared 560x810 silhouette', async () => {
    expect(FRONT_CARD_ASSETS).toHaveLength(11);

    for (const card of FRONT_CARD_ASSETS) {
      for (const extension of ['png', 'webp', 'avif']) {
        const file = `${card.basePath}.${extension}`;
        const metadata = await sharp(file).metadata();
        expect(metadata.width, `${card.id}.${extension} width`).toBe(560);
        expect(metadata.height, `${card.id}.${extension} height`).toBe(810);
        expect(metadata.hasAlpha, `${card.id}.${extension} alpha`).toBe(true);

        const { data, info } = await sharp(file)
          .ensureAlpha()
          .raw()
          .toBuffer({ resolveWithObject: true });
        const alphaAt = (x, y) => data[(y * info.width + x) * 4 + 3];
        // Rounded corners are transparent; edge midpoints are opaque, so the
        // visible card spans the full 560x810 canvas with no stray margin.
        for (const [x, y] of [
          [0, 0],
          [559, 0],
          [0, 809],
          [559, 809],
        ]) {
          expect(
            alphaAt(x, y),
            `${card.id}.${extension} corner ${x},${y}`,
          ).toBeLessThanOrEqual(4);
        }
        for (const [x, y] of [
          [0, 405],
          [559, 405],
          [280, 0],
          [280, 809],
        ]) {
          expect(
            alphaAt(x, y),
            `${card.id}.${extension} edge midpoint ${x},${y}`,
          ).toBeGreaterThanOrEqual(240);
        }
        const bounds = readAlphaBounds(data, info.width, info.height);
        expect(bounds, `${card.id}.${extension} visible bounds`).toEqual({
          x0: 0,
          y0: 0,
          x1: 559,
          y1: 809,
        });
        // No transparent hole inside the rounded card or the art aperture.
        let interiorOpaque = true;
        const step = extension === 'png' ? 1 : 13;
        for (let y = 20; y <= 789 && interiorOpaque; y += step) {
          for (let x = 20; x <= 539; x += step) {
            if (alphaAt(x, y) < 250) {
              interiorOpaque = false;
              break;
            }
          }
        }
        expect(
          interiorOpaque,
          `${card.id}.${extension} has a transparent interior hole`,
        ).toBe(true);
        expect(alphaAt(280, 405)).toBeGreaterThanOrEqual(250);
        expect(alphaAt(2, 2)).toBeLessThanOrEqual(6);
        expect(alphaAt(280, 10)).toBeGreaterThanOrEqual(250);
      }

      // The old transparent-margin canvases were wide landscape or tall
      // portraits; the normalized assets are local and reasonably sized.
      expect(statSync(`${card.basePath}.png`).size).toBeLessThan(1_600_000);
      expect(statSync(`${card.basePath}.webp`).size).toBeLessThan(220_000);
      expect(statSync(`${card.basePath}.avif`).size).toBeLessThan(120_000);
    }
  });

  it('keeps Standard bronze, Premium pewter and Flagship gold material identities', async () => {
    const averages = [];
    for (const card of FRONT_CARD_ASSETS) {
      const { data, info } = await sharp(`${card.basePath}.png`)
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      let red = 0;
      let green = 0;
      let blue = 0;
      let count = 0;
      for (let y = 0; y < info.height; y += 1) {
        for (let x = 0; x < info.width; x += 1) {
          if (x >= 18 && x < 542 && y >= 26 && y < 772) continue;
          const index = (y * info.width + x) * 4;
          if (data[index + 3] < 250) continue;
          red += data[index];
          green += data[index + 1];
          blue += data[index + 2];
          count += 1;
        }
      }
      const average = {
        id: card.id,
        tier: card.tier,
        r: red / count,
        g: green / count,
        b: blue / count,
        count,
      };
      averages.push(average);
    }

    const standard = averages.filter((item) => item.tier === 'standard');
    const premium = averages.filter((item) => item.tier === 'premium');
    const flagship = averages.filter((item) => item.tier === 'flagship');
    expect(standard).toHaveLength(6);
    expect(premium).toHaveLength(3);
    expect(flagship).toHaveLength(2);

    for (const item of standard) {
      expect(item.r, `${item.id} warm bronze`).toBeGreaterThan(item.g);
      expect(item.g).toBeGreaterThan(item.b);
      expect(
        item.r - item.b,
        `${item.id} bronze chroma`,
      ).toBeGreaterThanOrEqual(20);
      expect(item.r - item.b, `${item.id} not flagship gold`).toBeLessThan(40);
      expect(item.g / item.r).toBeLessThan(0.8);
    }
    for (const item of premium) {
      expect(item.b, `${item.id} cool pewter`).toBeGreaterThan(item.r);
      expect(item.b - item.r, `${item.id} cool cast`).toBeLessThanOrEqual(25);
      expect(
        Math.max(item.r, item.g, item.b) - Math.min(item.r, item.g, item.b),
      ).toBeLessThanOrEqual(25);
    }
    for (const item of flagship) {
      expect(item.r, `${item.id} rich gold`).toBeGreaterThan(item.g);
      expect(item.g).toBeGreaterThan(item.b);
      expect(item.r - item.b, `${item.id} gold chroma`).toBeGreaterThanOrEqual(
        40,
      );
      expect(item.g / item.r, `${item.id} gold balance`).toBeGreaterThanOrEqual(
        0.78,
      );
    }
  });

  it('keeps the untouched card back outside the 11-asset front normalization', async () => {
    for (const extension of ['png', 'webp', 'avif']) {
      const metadata = await sharp(
        resolve(
          process.cwd(),
          `public/IMG_20260728_220305_112042.${extension}`,
        ),
      ).metadata();
      expect(metadata.width).toBe(512);
      expect(metadata.height).toBe(512);
    }
  });
});

describe('Lucky Card share image layout', () => {
  const shareSource = readFileSync(
    resolve(process.cwd(), 'app/lucky-card-share.js'),
    'utf8',
  );

  it('contains the complete 560x810 portrait card inside the share artwork box', () => {
    const placement = getContainedImageRect(560, 810);
    expect(placement).not.toBeNull();
    const box = SHARE_ARTWORK_BOX;
    expect(placement.x).toBeGreaterThanOrEqual(box.x);
    expect(placement.x + placement.width).toBeLessThanOrEqual(
      box.x + box.width,
    );
    expect(placement.y).toBeGreaterThanOrEqual(box.y);
    expect(placement.y + placement.height).toBeLessThanOrEqual(
      box.y + box.height,
    );
    expect(placement.width / placement.height).toBeCloseTo(560 / 810, 5);
    // The full card spans the box height: title top and bottom hallmark remain
    // inside the share artwork area instead of being cover-cropped.
    expect(placement.y).toBeCloseTo(box.y, 5);
    expect(placement.height).toBeCloseTo(box.height, 5);
    expect(placement.x).toBeGreaterThan(box.x);
    expect(placement.x + placement.width).toBeLessThan(box.x + box.width);
  });

  it('fits the share canvas through the contained placement helper', () => {
    expect(shareSource).toContain("from './lib/lucky-card-share-layout'");
    expect(shareSource).toContain('getContainedImageRect(');
    expect(shareSource).not.toContain('drawCoverImage');
    for (const [width, height] of [
      [560, 810],
      [704, 384],
      [512, 512],
    ]) {
      const placement = getContainedImageRect(width, height);
      expect(placement).not.toBeNull();
      expect(placement.width / placement.height).toBeCloseTo(width / height, 5);
      expect(placement.x).toBeGreaterThanOrEqual(SHARE_ARTWORK_BOX.x);
      expect(placement.y).toBeGreaterThanOrEqual(SHARE_ARTWORK_BOX.y);
      expect(placement.x + placement.width).toBeLessThanOrEqual(
        SHARE_ARTWORK_BOX.x + SHARE_ARTWORK_BOX.width,
      );
      expect(placement.y + placement.height).toBeLessThanOrEqual(
        SHARE_ARTWORK_BOX.y + SHARE_ARTWORK_BOX.height,
      );
    }
    expect(getContainedImageRect(0, 810)).toBeNull();
    expect(getContainedImageRect(560, 0)).toBeNull();
  });
});
