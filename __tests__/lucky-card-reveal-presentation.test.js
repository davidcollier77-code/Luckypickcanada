import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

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
    expect(source).toContain('CARD_GLOSS_STYLE');
    expect(source).toContain('CARD_SPECULAR_STYLE');
    expect(source).toContain('CARD_BEVEL_STYLE');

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

    // Coast-to-Coast Tale keeps its authored frame and still gets the finish and
    // the tier ring, so all eleven cards share one presentation.
    expect(source).toContain(
      "const preserveCoastToCoastPolish = selectedCard?.id === 'coast-to-coast-tale';",
    );
    expect(source).toMatch(
      /style=\{\s*preserveCoastToCoastPolish\s*\?\s*undefined\s*:\s*cardPolishFrameStyle\s*\}/,
    );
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
      'function getCardEdgeSliceStyle(index, accentRgb) {',
    );
    expect(source).toContain('const sliceDepth = CARD_THICKNESS_PX / 2 - 0.6;');
    expect(source).toContain('data-card-edge="stack"');
    expect(source).toContain('data-card-thickness={CARD_THICKNESS_PX}');
    expect(source).toContain('data-card-edge-slice={slice.index}');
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
});
