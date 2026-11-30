'use client';

import { useEffect, useMemo, useRef, useState, useCallback } from 'react';

import IntentPrefetchLink from '../components/IntentPrefetchLink';
import CollectionBinder from './collection-binder';
import { Howl } from 'howler';
import { motion, useAnimate } from 'motion/react';
import { LUCKY_CARDS, selectWeightedLuckyCard, selectRandomQuote } from './lucky-card-data';
import { getLuckyCardTierPresentation } from './lucky-card-presentation';
import LuckyCardShare from './lucky-card-share';
import { playButtonClick } from './lib/audio';
import { beginActiveExperience } from './lib/resource-readiness';
import { getCanvas2DContext, watchContextLoss } from './lib/graphics-capabilities';
import { entranceMotion, resolveMotionTransition, useReducedMotionPreference, useSequencePhase } from './lib/motion';
import { createMotionSequence } from './lib/motion-sequence';
import MidnightCountdown from '../components/midnight-countdown';

const STORAGE_KEY = 'lucky-pick-canada-todays-lucky-moment';

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const TIER_HITS = {
  standard: 3,
  premium: 4,
  flagship: 5
};

// The reveal already owns its one-shot sequence through `useAnimate`. This list
// only names the interface milestones so the shared Motion layer and the
// existing sequence can be observed together; it adds no clock and no driver.
const REVEAL_MOTION_PHASES = ['idle', 'charging', 'revealed', 'presented'];

function deriveRevealMotionPhase({ isGenerating, isRevealed, isReady }) {
  if (isReady && isRevealed) return 'presented';
  if (isRevealed) return 'revealed';
  if (isGenerating) return 'charging';
  return 'idle';
}

// Hit durations in seconds
const HIT_DURATION = 1.6;
// Hit-to-contact timing offset used for audio and visual synchronization.
// This value represents the time from hit start to the actual contact/wrap moment.
const HIT_CONTACT_OFFSET = 0.4;

// Final-hit timing is split so the post-flip material gets a full 4.2s to
// travel, drip, spark, smolder, and cleanly extinguish after the 1.8s flip.
const FINAL_FLIP_TIME = 0.6;
const FINAL_FLIP_DURATION = 1.2;
const FINAL_FLIP_END = FINAL_FLIP_TIME + FINAL_FLIP_DURATION;
const POST_FLIP_DISSIPATION = 4.2;
const FINAL_HIT_DISSIPATE = FINAL_FLIP_END + POST_FLIP_DISSIPATION;

// ---------------------------------------------------------------------------
// Premium card finish and cinematic stage (specs/101-lucky-card-reveal-cinematics)
//
// Presentation only: these layers sit above the authored artwork and below the
// interaction layer. They never repaint, re-encode or replace a card image, and
// every card — including `coast-to-coast-tale` — receives the same finish on
// both faces. Only the tier strengths come from `lucky-card-presentation`.
// ---------------------------------------------------------------------------

const CARD_GLOSS_STYLE = {
  pointerEvents: 'none',
  borderRadius: 'inherit',
  background:
    'linear-gradient(158deg, rgba(255, 255, 255, 0.30) 0%, rgba(255, 255, 255, 0.10) 17%, rgba(255, 255, 255, 0) 40%, rgba(0, 0, 0, 0.02) 58%, rgba(0, 0, 0, 0.26) 100%)',
};

const CARD_SPECULAR_STYLE = {
  pointerEvents: 'none',
  borderRadius: 'inherit',
  background:
    'radial-gradient(120% 78% at 20% 3%, rgba(255, 255, 255, 0.42) 0%, rgba(255, 255, 255, 0.12) 24%, rgba(255, 255, 255, 0) 56%)',
};

const CARD_BEVEL_STYLE = {
  pointerEvents: 'none',
  borderRadius: 'inherit',
  boxShadow:
    'inset 0 1px 0 rgba(255, 255, 255, 0.26), inset 0 -1px 0 rgba(0, 0, 0, 0.34), inset 0 0 24px rgba(0, 0, 0, 0.18)',
};

// Deterministic ember offsets around the card centre. They rise once as the
// card settles, then stay gone; a re-render cannot restart or duplicate them.
const REVEAL_EMBERS = [
  { x: -108, y: 86, rise: 138, delay: 0.04, size: 3 },
  { x: -64, y: 150, rise: 184, delay: 0.16, size: 2 },
  { x: -22, y: 118, rise: 158, delay: 0.3, size: 2.5 },
  { x: 26, y: 154, rise: 192, delay: 0.1, size: 2 },
  { x: 72, y: 108, rise: 146, delay: 0.24, size: 3 },
  { x: 110, y: 70, rise: 124, delay: 0.38, size: 2 },
];

/**
 * The one glossy finish shared by every card face.
 *
 * Gloss, specular highlight and bevel are always present and identical for all
 * cards. The tier bloom and the single glint pass are added only on the revealed
 * front, so the back never gives the pull away. Under reduced motion the static
 * layers still read as gloss and no one-shot animation is mounted.
 */
function CardFinish({ tierPresentation, revealed, shouldReduceMotion }) {
  const accent = tierPresentation.accentRgb;

  return (
    <div
      aria-hidden="true"
      data-card-finish={tierPresentation.id}
      data-card-finish-state={revealed ? 'revealed' : 'idle'}
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ borderRadius: 'inherit' }}
    >
      <div data-card-finish-layer="gloss" className="absolute inset-0" style={CARD_GLOSS_STYLE} />
      <div data-card-finish-layer="specular" className="absolute inset-0" style={CARD_SPECULAR_STYLE} />
      <div data-card-finish-layer="bevel" className="absolute inset-0" style={CARD_BEVEL_STYLE} />

      {revealed && (
        <motion.div
          data-card-finish-layer="tier-bloom"
          className="absolute inset-0"
          style={{
            borderRadius: 'inherit',
            background: `radial-gradient(92% 128% at 50% 106%, rgba(${accent}, ${tierPresentation.glossOpacity}) 0%, rgba(${accent}, ${Number((tierPresentation.glossOpacity * 0.4).toFixed(3))}) 44%, rgba(${accent}, 0) 68%)`,
          }}
          {...entranceMotion(shouldReduceMotion, { opacity: 0 }, {
            duration: Number((tierPresentation.revealDuration * 1.2).toFixed(2)),
          })}
          animate={{ opacity: 1 }}
        />
      )}

      {revealed && !shouldReduceMotion && (
        <motion.div
          data-card-finish-layer="glint"
          className="absolute -inset-y-6 w-1/2"
          style={{
            left: '-40%',
            background:
              'linear-gradient(104deg, rgba(255, 255, 255, 0) 0%, rgba(255, 255, 255, 0.32) 44%, rgba(255, 255, 255, 0.08) 58%, rgba(255, 255, 255, 0) 100%)',
            filter: 'blur(1px)',
            willChange: 'transform, opacity',
          }}
          initial={{ x: '-20%', opacity: 0 }}
          animate={{ x: '280%', opacity: [0, 0.9, 0.85, 0] }}
          transition={{ duration: tierPresentation.sweepDuration, delay: 0.1, ease: 'easeInOut' }}
        />
      )}
    </div>
  );
}

export default function LuckyCardReveal() {
  const [selectedCard, setSelectedCard] = useState(null);
  const [previousCardId, setPreviousCardId] = useState(null);
  const [previousQuote, setPreviousQuote] = useState(null);
  const [isRevealed, setIsRevealed] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [imageError, setImageError] = useState(false);

  // The existing `useAnimate` timeline keeps ownership of the card. This shared
  // sequence mirrors its phases for the interface layer only.
  const motionSequence = useMemo(
    () => createMotionSequence({ phases: REVEAL_MOTION_PHASES }),
    [],
  );
  const revealMotionPhase = useSequencePhase(motionSequence);
  const targetRevealPhase = deriveRevealMotionPhase({ isGenerating, isRevealed, isReady });

  useEffect(() => {
    motionSequence.enter(targetRevealPhase);
  }, [motionSequence, targetRevealPhase]);

  useEffect(() => () => motionSequence.dispose(), [motionSequence]);

  const shouldReduceMotion = useReducedMotionPreference();

  const [scope, animate] = useAnimate();
  const isGeneratingRef = useRef(false);
  const audioTransactionIdRef = useRef(0);
  const activeTimeoutsRef = useRef([]);
  const isMountedRef = useRef(true);
  const animationControlsRef = useRef(null);
  const cardRef = useRef(null);
  const cardFrontRef = useRef(null);
  const cardFlipRef = useRef(null);

  const bgCanvasRef = useRef(null);
  const fgCanvasRef = useRef(null);
  const rafRef = useRef(null);
  const rafStartTimeRef = useRef(0);
  const activeTierRef = useRef('standard');
  const isRevealedRef = useRef(false);
  const activeCardRef = useRef(null);
  const cardMetricsRef = useRef({ cx: 140, cy: 202.5, w: 280, h: 405 });
  const fallbackTimerRef = useRef(null);

  const particlesRef = useRef([]);

  const audioRefs = useRef({
    beamApproach: null,
    beamEnergy: null,
    beamImpact: null,
    finalLockOn: null,
    finalDischarge: null,
    revealSnap: null,
    electricalArc: null
  });

  const standardAudioRefs = useRef({
    beamShot: null,
    finalBeam: null,
    beamImpact: null,
    finalLock: null,
    finalDischarge: null,
    revealSnap: null,
    electricalArc: null,
    cardShake: null
  });

  const audioTimersRef = useRef([]);

  const audioCtxRef = useRef(null);
  const audioBuffersRef = useRef({});
  const rawAudioDataRef = useRef({});
  const webAudioNodesRef = useRef([]);
  const webAudioOriginRef = useRef(0);
  const standardAudioPreloadRef = useRef(null);

  // Creates the standard-tier Howl instances. They receive the already fetched
  // bytes through object URLs, so Howler's own preload never asks the network for
  // a cue this effect just downloaded. The authored volumes are unchanged.
  const createStandardHowls = useCallback((sources) => {
    standardAudioRefs.current.beamShot = new Howl({
      src: [sources.beamShot],
      volume: 0.46,
      preload: true
    });
    standardAudioRefs.current.finalBeam = new Howl({
      src: [sources.finalBeam],
      volume: 0.62,
      preload: true
    });
    standardAudioRefs.current.beamImpact = new Howl({
      src: [sources.beamImpact],
      volume: 0.7,
      preload: true
    });
    standardAudioRefs.current.finalLock = new Howl({
      src: [sources.finalLock],
      volume: 0.74,
      preload: true
    });
    standardAudioRefs.current.finalDischarge = new Howl({
      src: [sources.finalDischarge],
      volume: 0.78,
      preload: true
    });
    standardAudioRefs.current.revealSnap = new Howl({
      src: [sources.revealSnap],
      volume: 0.28,
      preload: true
    });
    standardAudioRefs.current.electricalArc = new Howl({
      src: [sources.electricalArc],
      volume: 0.18,
      preload: true
    });
    standardAudioRefs.current.cardShake = new Howl({
      src: [sources.cardShake],
      volume: 0.15,
      preload: true
    });
  }, []);

  // Fetch each standard-tier cue exactly once. The Web Audio path decodes these
  // buffers and Howler receives the same bytes as blob URLs, so one scripted
  // reveal used to download all eight files twice (audit: 8 duplicates).
  useEffect(() => {
    const audioSources = {
      beamShot: '/sounds/standard_beam_shot.mp3',
      finalBeam: '/sounds/standard_final_beam.mp3',
      beamImpact: '/sounds/standard_beam_impact.mp3',
      finalLock: '/sounds/standard_final_lock.mp3',
      finalDischarge: '/sounds/standard_final_discharge.mp3',
      revealSnap: '/sounds/standard_reveal_snap.mp3',
      electricalArc: '/sounds/standard_electrical_arc.mp3',
      cardShake: '/sounds/standard_card_shake.mp3'
    };
    const objectUrls = [];
    let disposed = false;

    standardAudioPreloadRef.current = Promise.all(
      Object.entries(audioSources).map(async ([key, url]) => {
        const response = await fetch(url);
        if (!response.ok) {
          throw new Error(`HTTP ${response.status} while loading ${url}`);
        }
        const arrayBuffer = await response.arrayBuffer();
        rawAudioDataRef.current[key] = arrayBuffer;
        return [key, arrayBuffer];
      })
    )
      .then(entries => {
        if (disposed) return false;
        const blobSources = {};
        entries.forEach(([key, arrayBuffer]) => {
          const objectUrl = URL.createObjectURL(new Blob([arrayBuffer], { type: 'audio/mpeg' }));
          objectUrls.push(objectUrl);
          blobSources[key] = objectUrl;
        });
        createStandardHowls(blobSources);
        return true;
      })
      .catch(err => {
        console.error('Standard reveal audio preload failed:', err);
        // A blocked fetch must not silence the tier: Howler still has the
        // authored URLs and the premium set remains the final fallback.
        if (!disposed) createStandardHowls(audioSources);
        return false;
      });

    return () => {
      disposed = true;
      standardAudioPreloadRef.current = null;
      objectUrls.forEach(objectUrl => URL.revokeObjectURL(objectUrl));
      objectUrls.length = 0;
    };
  }, [createStandardHowls]);


  // Pre-load only the authored reveal cues that fit the measured timing windows.
  // Howler play() returns a unique sound id for each one-shot, so repeated hits can
  // overlap safely without introducing a persistent reveal-owned audio bed.
  useEffect(() => {
    // Legacy reveal assets are retained only as a compatibility fallback for unexpected tier states.
    audioRefs.current.beamApproach = new Howl({
      src: ['/sounds/mixkit-cinematic-whoosh.mp3'],
      volume: 0.42,
      preload: true
    });
    audioRefs.current.beamEnergy = new Howl({
      src: ['/sounds/beam_energy.mp3'],
      volume: 0.2,
      preload: true
    });
    audioRefs.current.beamImpact = new Howl({
      src: ['/sounds/beam_impact.mp3'],
      volume: 0.8,
      preload: true
    });
    audioRefs.current.finalLockOn = new Howl({
      src: ['/sounds/final_lock_on.mp3'],
      volume: 0.86,
      preload: true
    });
    audioRefs.current.finalDischarge = new Howl({
      src: ['/sounds/final_discharge.mp3'],
      volume: 0.9,
      preload: true
    });
    audioRefs.current.revealSnap = new Howl({
      src: ['/sounds/reveal_snap.mp3'],
      volume: 0.52,
      preload: true
    });
    audioRefs.current.electricalArc = new Howl({
      src: ['/sounds/electrical_arc.mp3'],
      volume: 0.28,
      preload: true
    });

    // The standard-tier Howls are created by the preload effect above, from the
    // bytes it already fetched, so no second network request is issued here.
    return () => {
      Object.values(audioRefs.current).forEach(sound => {
        if (sound) {
          sound.stop();
          sound.unload();
        }
      });
      Object.values(standardAudioRefs.current).forEach(sound => {
        if (sound) {
          sound.stop();
          sound.unload();
        }
      });
      audioTimersRef.current.forEach(clearTimeout);
      audioTimersRef.current = [];
    };
  }, []);


  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.revealDate === localDateKey()) {
          const card = LUCKY_CARDS.find(c => c.id === parsed.cardId);
          if (card) {
            setSelectedCard({ ...card, quote: parsed.quote || card.quote });
            setIsRevealed(true);
          }
        } else {
          setPreviousCardId(parsed.cardId);
          setPreviousQuote(parsed.quote);
        }
      }
    } catch (e) {}
    setIsReady(true);
  }, []);

  const stopAll = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (animationControlsRef.current) animationControlsRef.current.stop();
    if (fallbackTimerRef.current) clearTimeout(fallbackTimerRef.current);
    activeTimeoutsRef.current.forEach(clearTimeout);
    activeTimeoutsRef.current = [];

    audioTimersRef.current.forEach(clearTimeout);
    audioTimersRef.current = [];
    Object.values(audioRefs.current).forEach(sound => {
      if (sound) sound.stop();
    });
    Object.values(standardAudioRefs.current).forEach(sound => {
      if (sound) sound.stop();
    });

    webAudioNodesRef.current.forEach(({ source, gainNode }) => {
      try {
        // Cancel scheduled fades
        const ctx = audioCtxRef.current;
        const now = ctx ? ctx.currentTime : 0;
        gainNode.gain.cancelScheduledValues(now);
        gainNode.gain.setValueAtTime(0, now);
        source.stop();
      } catch (e) {}
    });
    webAudioNodesRef.current = [];

  }, []);

  useEffect(() => {
    return () => {
      isGeneratingRef.current = false;
      audioTransactionIdRef.current = -1;
      isMountedRef.current = false;
      stopAll();
    };
  }, [stopAll]);

  // The reveal owns the frames and the Web Audio cues while it runs. The shared
  // readiness hub pauses only its queued background work for that window and
  // resumes afterwards; the reveal itself is untouched.
  useEffect(() => {
    if (!isGenerating) return undefined;
    return beginActiveExperience('lucky-card-reveal');
  }, [isGenerating]);

  // A lost 2D context must not leave the loop running against an invalid canvas.
  // The CSS/Framer reveal and its fallback timer continue independently.
  useEffect(() => {
    if (!isGenerating) return undefined;
    const canvas = bgCanvasRef.current;
    if (!canvas) return undefined;

    return watchContextLoss(canvas, {
      onLost: () => {
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      },
    });
  }, [isGenerating]);

  const executeRevealState = useCallback(() => {
    if (isRevealedRef.current) return;
    isRevealedRef.current = true;
    setIsRevealed(true);

    if (fallbackTimerRef.current) {
        clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
    }

    if (activeCardRef.current && typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
          cardId: activeCardRef.current.id,
          quote: activeCardRef.current.quote,
          revealDate: localDateKey()
        }));

        // Also update the unlockedCards collection
        const storedCollection = window.localStorage.getItem('unlockedCards');
        let collection = [];
        if (storedCollection) {
          const parsedCollection = JSON.parse(storedCollection);
          collection = Array.isArray(parsedCollection) ? parsedCollection : [];
        }
        if (!collection.includes(activeCardRef.current.id)) {
          collection.push(activeCardRef.current.id);
          window.localStorage.setItem('unlockedCards', JSON.stringify(collection));
          window.dispatchEvent(new Event('unlockedCardsUpdated'));
        }
      } catch (e) {}
    }

    if (cardFrontRef.current) {
        cardFrontRef.current.style.maskImage = 'none';
        cardFrontRef.current.style.webkitMaskImage = 'none';
    }
  }, []);

  // Helpers for lightning drawing
  const drawContinuousBeam = (bgCtx, fgCtx, originX, originY, targetX, targetY, radius, wrapProgress, width, color, isSecondary, timestamp) => {
    const dx = targetX - originX;
    const dy = targetY - originY;
    const dist = Math.sqrt(dx * dx + dy * dy);

    // 3D Ellipse properties
    const radiusX = radius;
    const radiusY = radius * 0.35; // Squashed for 3D perspective
    const rotation = isSecondary ? -0.15 : 0.15; // Slight tilt

    const angleToTarget = Math.atan2(dy, dx);
    const tangentOffsetAngle = isSecondary ? -0.8 : 0.8;
    const hitAngle = angleToTarget + tangentOffsetAngle;

    // Contact point on the ellipse
    const contactX = targetX + Math.cos(rotation)*radiusX*Math.cos(hitAngle) - Math.sin(rotation)*radiusY*Math.sin(hitAngle);
    const contactY = targetY + Math.sin(rotation)*radiusX*Math.cos(hitAngle) + Math.cos(rotation)*radiusY*Math.sin(hitAngle);

    const time = (timestamp - rafStartTimeRef.current) / (isSecondary ? 150 : 250);
    const offsetMag = dist * (isSecondary ? 0.3 : 0.15);
    const offset = Math.sin(time + originX) * offsetMag;

    // Add turbulence to control points
    const turbX = (Math.random() - 0.5) * 20;
    const turbY = (Math.random() - 0.5) * 20;

    const cp1X = originX + dx * 0.4 - Math.sin(angleToTarget) * offset + turbX;
    const cp1Y = originY + dy * 0.4 + Math.cos(angleToTarget) * offset + turbY;

    const cpDistance = radius * 1.5;
    const tangentDirection = isSecondary ? -1 : 1;
    const cp2X = contactX + Math.sin(hitAngle) * cpDistance * tangentDirection + (Math.random() - 0.5) * 15;
    const cp2Y = contactY - Math.cos(hitAngle) * cpDistance * tangentDirection + (Math.random() - 0.5) * 15;

    const drawCurve = (ctx, drawFn) => {
      // Deep ambient glow
      ctx.beginPath();
      ctx.moveTo(originX, originY);
      drawFn(ctx);
      ctx.lineWidth = width * 6.0;
      ctx.strokeStyle = color.replace(/,[\s\d.]+\)$/, ', 0.15)');
      ctx.lineCap = 'round';
      ctx.stroke();

      // Outer glow
      ctx.beginPath();
      ctx.moveTo(originX, originY);
      drawFn(ctx);
      ctx.lineWidth = width * 3.5;
      ctx.strokeStyle = color.replace(/,[\s\d.]+\)$/, ', 0.45)');
      ctx.lineCap = 'round';
      ctx.stroke();

      // Main colored plasma (thicker, organic)
      ctx.beginPath();
      ctx.moveTo(originX, originY);
      drawFn(ctx);
      ctx.lineWidth = width * 1.8;
      ctx.strokeStyle = color.replace(/,[\s\d.]+\)$/, ', 0.9)');
      ctx.lineCap = 'round';
      ctx.stroke();

      // White hot core (smaller, tighter)
      ctx.beginPath();
      ctx.moveTo(originX, originY);
      drawFn(ctx);
      ctx.lineWidth = width * 0.3;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.lineCap = 'round';
      ctx.stroke();
    };

    if (wrapProgress <= 0) {
      if (fgCtx) {
        drawCurve(fgCtx, (ctx) => {
          const t = Math.max(0, Math.min(1, 1 + wrapProgress * 2));
          const ptX = Math.pow(1-t, 3)*originX + 3*Math.pow(1-t, 2)*t*cp1X + 3*(1-t)*Math.pow(t, 2)*cp2X + Math.pow(t, 3)*contactX;
          const ptY = Math.pow(1-t, 3)*originY + 3*Math.pow(1-t, 2)*t*cp1Y + 3*(1-t)*Math.pow(t, 2)*cp2Y + Math.pow(t, 3)*contactY;
          const subCp1X = originX + (cp1X - originX) * t;
          const subCp1Y = originY + (cp1Y - originY) * t;
          const subCp2X = subCp1X + (cp2X - cp1X) * t;
          const subCp2Y = subCp1Y + (cp2Y - cp1Y) * t;

          // Introduce micro-jitter on approach
          const jitterX = (Math.random() - 0.5) * 5 * t;
          const jitterY = (Math.random() - 0.5) * 5 * t;

          ctx.bezierCurveTo(subCp1X, subCp1Y, subCp2X, subCp2Y, ptX + jitterX, ptY + jitterY);
        });
      }
    } else {
      if (fgCtx) {
        drawCurve(fgCtx, (ctx) => {
          ctx.bezierCurveTo(cp1X, cp1Y, cp2X, cp2Y, contactX, contactY);
        });

        // Impact flare at contact point
        if (wrapProgress < 0.2) { // Just hit
            const flareSize = width * (3 + Math.random() * 2);
            fgCtx.beginPath();
            fgCtx.arc(contactX, contactY, flareSize, 0, Math.PI * 2);
            fgCtx.fillStyle = 'rgba(255, 255, 255, 0.6)';
            fgCtx.fill();

            fgCtx.beginPath();
            fgCtx.arc(contactX, contactY, flareSize * 2, 0, Math.PI * 2);
            // Flare with adjusted alpha
            const alphaMatch = color.match(/rgba?\([^)]+,\s*([\d.]+)\)/);
            const newAlpha = 0.5;
            fgCtx.fillStyle = alphaMatch
              ? color.replace(/,\s*[\d.]+\)$/, `, ${newAlpha})`) : color.replace(')', `, ${newAlpha})`);
            fgCtx.fill();
        }
      }

      const wrapEndAngle = hitAngle + (isSecondary ? -1 : 1) * (Math.PI * 2 * wrapProgress);

      const startA = isSecondary ? wrapEndAngle : hitAngle;
      const endA = isSecondary ? hitAngle : wrapEndAngle;

      const segments = 32;
      const step = (endA - startA) / segments;

      for(let i=0; i<segments; i++) {
        const a1 = startA + i*step;
        const a2 = startA + (i+1)*step;
        const midA = (a1 + a2) / 2;

        let normA = midA % (Math.PI * 2);
        if (normA < 0) normA += Math.PI * 2;
        const isFront = normA > 0 && normA < Math.PI;

        const ctx = isFront ? fgCtx : bgCtx;
        if (ctx) {
          // Add irregularity to the wrapping ring
          const radiusJitterX = (Math.random() - 0.5) * width * 0.5;
          const radiusJitterY = (Math.random() - 0.5) * width * 0.5;

          // Outer wrap glow
          ctx.beginPath();
          ctx.ellipse(targetX, targetY, radiusX + radiusJitterX, radiusY + radiusJitterY, rotation, a1, a2, false);
          ctx.lineWidth = width * 2;
          ctx.strokeStyle = color.replace(')', ', 0.3)').replace('rgba', 'rgba');
          ctx.lineCap = 'round';
          ctx.stroke();

          // Main wrap
          ctx.beginPath();
          ctx.ellipse(targetX, targetY, radiusX + radiusJitterX, radiusY + radiusJitterY, rotation, a1, a2, false);
          ctx.lineWidth = width;
          ctx.strokeStyle = color;
          ctx.lineCap = 'round';
          ctx.stroke();

          // Wrap core
          ctx.beginPath();
          ctx.ellipse(targetX, targetY, radiusX + radiusJitterX, radiusY + radiusJitterY, rotation, a1, a2, false);
          ctx.lineWidth = width * 0.3;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
          ctx.lineCap = 'round';
          ctx.stroke();
        }
      }

      if (wrapProgress > 0.1) {
         let normEnd = wrapEndAngle % (Math.PI * 2);
         if (normEnd < 0) normEnd += Math.PI * 2;
         const isFront = normEnd > 0 && normEnd < Math.PI;
         const ctx = isFront ? fgCtx : bgCtx;
         if (ctx) {
           const edgeSize = 0.3 + Math.random() * 0.2; // Flickering edge
           ctx.beginPath();
           ctx.ellipse(targetX, targetY, radiusX, radiusY, rotation, wrapEndAngle - (isSecondary ? -edgeSize : edgeSize), wrapEndAngle, isSecondary);
           ctx.lineWidth = width * 2; // Thicker bright head
           const edgeAlpha = Number(color.split(',').pop().replace(')', '').trim() || 1);
           ctx.strokeStyle = `rgba(255, 255, 255, ${edgeAlpha * (0.8 + Math.random() * 0.2)})`;
           ctx.stroke();
         }
      }
    }
  };



  const clamp01 = (value) => Math.min(1, Math.max(0, value));
  const smoothstep = (edge0, edge1, value) => {
    const t = clamp01((value - edge0) / (edge1 - edge0));
    return t * t * (3 - 2 * t);
  };

  // Post-flip material is a short physical event:
  // 1) a thick electric charge wraps the card edge,
  // 2) hot molten material snaps/pop-splashes from that charge,
  // 3) one or two attached bottom-edge drips finish the event.
  // Post-flip VFX is tier-driven, not card-driven.
  // Blue electricity is universal; the hot-metal material changes only by tier.
  // Two canvas passes create depth: rear energy shell + foreground molten/spark layer.
  const drawMoltenBurnout = (ctx, metrics, hitColor, tier, t, material, layer = 'front') => {
    if (!ctx || !material || t >= 1) return;

    const { cx, cy, w: cardW, h: cardH } = metrics;
    const halfW = cardW / 2;
    const halfH = cardH / 2;
    const tierRgb = tier === 'premium' ? '200, 204, 208' : tier === 'flagship' ? '238, 166, 50' : '224, 148, 64';
    const tierHot = tier === 'premium' ? '240, 242, 245' : tier === 'flagship' ? '255, 244, 194' : '255, 230, 196';
    const tierDeep = tier === 'premium' ? '70, 74, 80' : tier === 'flagship' ? '104, 54, 8' : '106, 50, 18';
    const electricRgb = '46, 166, 255';
    const electricHot = '226, 249, 255';
    const rgba = (rgb, alpha) => 'rgba(' + rgb + ', ' + Math.max(0, alpha) + ')';

    const fade = 1 - smoothstep(0.88, 1, t);
    const heat = 1 - smoothstep(0.62, 0.96, t);
    const pulse = 0.94 + Math.sin(t * 30 + material.seed) * 0.06;
    const energyFade = (1 - smoothstep(0.66, 0.92, t)) * fade;
    const shellAlpha = 0.82 * energyFade;
    const moltenAlpha = (0.96 - (1 - heat) * 0.36) * fade * pulse;
    const toPoint = (u, v, depth = 0) => ({ x: cx + (halfW + depth) * u, y: cy + (halfH + depth) * v });

    const strokeSmooth = (points, width, style, composite = 'source-over', shadow = 0) => {
      if (points.length < 2 || width <= 0) return;
      ctx.save();
      ctx.globalCompositeOperation = composite;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = width;
      ctx.strokeStyle = style;
      if (shadow > 0) { ctx.shadowBlur = shadow; ctx.shadowColor = style; }
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i += 1) {
        const prev = points[i - 1];
        const point = points[i];
        const mx = (prev.x + point.x) / 2;
        const my = (prev.y + point.y) / 2;
        ctx.quadraticCurveTo(prev.x, prev.y, mx, my);
      }
      const last = points[points.length - 1];
      const prev = points[points.length - 2];
      ctx.quadraticCurveTo(prev.x, prev.y, last.x, last.y);
      ctx.stroke();
      ctx.restore();
    };


    const drawEnergyArc = (arc, strength) => {
      const rawProgress = (t - arc.delay) / Math.max(0.001, arc.duration);
      if (rawProgress <= 0 || rawProgress > 1.08) return;
      const progress = clamp01(rawProgress);
      const reveal = smoothstep(0, 0.84, progress);

      const segs = Math.max(4, Math.ceil(18 * reveal)); // More segments for smoother organic curves

      const generatePoints = (offsetX, offsetY, noiseMult, phaseOffset, zScaleMult) => {
        const points = [];
        for (let i = 0; i <= segs; i += 1) {
          const q = reveal * (i / segs);
          const baseU = arc.startU + (arc.endU - arc.startU) * q;
          const baseV = arc.startV + (arc.endV - arc.startV) * q;
          const envelope = Math.sin(Math.PI * q); // Tapers at ends
          const curve = Math.sin(Math.PI * q) * arc.curve;

          // Organic, turbulent noise rather than simple sine
          const tNoise1 = Math.sin(i * 1.8 + material.seed + t * 80 + arc.phase + phaseOffset);
          const tNoise2 = Math.cos(i * 3.4 - t * 120 + arc.phase * 1.5);
          const noise = (tNoise1 * 0.7 + tNoise2 * 0.3) * arc.jag * envelope * noiseMult;

          // 3D Blow out effect: Arcs push outward and slightly rotate
          const zBlow = smoothstep(0.3, 1.0, progress) * (arc.behind ? -0.3 : 0.45) * envelope * zScaleMult;
          const projScale = Math.max(0.4, 1.0 + zBlow);

          // Add parallax drift based on z depth to really sell 3D
          const parallaxX = (arc.behind ? -1 : 1) * zBlow * 15 * (1 - envelope);
          const parallaxY = zBlow * 10;

          points.push({
            x: cx + (halfW * baseU + arc.curveN * curve + arc.nx * noise) * projScale + offsetX + parallaxX,
            y: cy + (halfH * baseV + arc.curveT * curve + arc.ny * noise) * projScale + offsetY + parallaxY,
            z: zBlow
          });
        }
        return points;
      };

      const points = generatePoints(0, 0, 1.0, 0, 1.0);

      const fadeIn = smoothstep(0.02, 0.16, progress);
      const fadeOut = 1 - smoothstep(0.64, 1, progress); // Faster fadeout for snap
      const flicker = 0.85 + 0.15 * Math.sin(t * 180 + arc.phase * 3);
      const a = strength * fadeIn * fadeOut * flicker;
      const width = arc.width * (0.8 + 0.2 * Math.sin(t * 60 + arc.phase));

      if (a <= 0.01) return;

      // Draw secondary tendrils branching off main arc for "plasma" look
      if (width > 3 && reveal > 0.4) {
        const tendrilPoints1 = generatePoints(arc.nx * 6, arc.ny * 6, 1.5, 2.0, 0.8);
        const tendrilPoints2 = generatePoints(-arc.nx * 4, -arc.ny * 4, 1.8, 4.0, 1.1);
        strokeSmooth(tendrilPoints1, width * 0.4, rgba(electricRgb, a * 0.5), 'screen', 2);
        strokeSmooth(tendrilPoints2, width * 0.25, rgba(electricHot, a * 0.6), 'screen', 1);
      }

      // Draw the main volumetric plasma arc
      // Broad ambient glow
      strokeSmooth(points, width * 4.2, rgba(electricRgb, a * 0.12), 'screen', width * 2.5);
      // Outer shell
      strokeSmooth(points, width * 2.2, rgba(electricRgb, a * 0.6), 'screen', width * 1.2);
      // Mid hot core
      strokeSmooth(points, width * 0.9, rgba(electricHot, a * 0.9), 'screen', width * 0.5);
      // Intense white center line (very thin)
      strokeSmooth(points, Math.max(0.8, width * 0.25), rgba('255,255,255', a), 'source-over', 0);

      const headIndex = Math.min(points.length - 1, Math.floor(reveal * (points.length - 1)));
      if (headIndex >= 0 && points[headIndex]) {
        const head = points[headIndex];
        ctx.save();
        ctx.globalCompositeOperation = 'screen';

        // Ensure gradient rect bounds are strictly defined to avoid full screen fill (Optimization rule)
        const rad = width * 6.5;
        const flash = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, rad);
        flash.addColorStop(0, rgba('255, 255, 255', a * 0.95));
        flash.addColorStop(0.15, rgba(electricHot, a * 0.7));
        flash.addColorStop(0.4, rgba(electricRgb, a * 0.25));
        flash.addColorStop(1, rgba(electricRgb, 0));

        ctx.fillStyle = flash;
        ctx.fillRect(head.x - rad, head.y - rad, rad * 2, rad * 2);
        ctx.restore();
      }
    };



    const drawMoltenBurst = (burst) => {
      const p = smoothstep(burst.delay, burst.delay + burst.duration, t);
      if (p <= 0 || p >= 1) return;

      const x = cx + halfW * burst.u;
      const y = cy + halfH * burst.v;

      // 3D pop effect for bursts (coming outward)
      const popScale = 1.0 + Math.sin(p * Math.PI) * 0.4;

      const rad = burst.radius * Math.sin(p * Math.PI) * popScale;
      // Smoother alpha curve for burst
      const a = moltenAlpha * burst.opacity * Math.pow(1 - p, 1.5) * (0.85 + 0.15 * Math.sin(t * 50 + burst.phase));
      if (a <= 0.01) return;

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // Keep rect localized
      const gRad = rad * 3.2;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, gRad);
      grad.addColorStop(0, rgba(tierHot, a));
      grad.addColorStop(0.15, rgba(tierRgb, a * 0.8));
      grad.addColorStop(0.5, rgba(tierDeep, a * 0.3));
      grad.addColorStop(1, rgba(tierRgb, 0));

      ctx.fillStyle = grad;
      // Constrain fillRect to exactly the bounding box of the gradient (Exploration Rule)
      ctx.fillRect(Math.floor(x - gRad), Math.floor(y - gRad), Math.ceil(gRad * 2), Math.ceil(gRad * 2));
      ctx.restore();
    };
    const drawDroplet = (drop, splatter = false) => {
      const p = smoothstep(drop.delay, drop.delay + drop.duration, t);
      if (p <= 0) return;
      const vanish = 1 - smoothstep(0.8, 1, p);

      // 3D Projection: Splatter moves along Z axis, affecting scale and XY offset
      // Z increases as p increases, creating a 3D blowing away effect
      const zMotion = p * drop.outwardZ;
      const z = Math.max(0.1, 0.72 + drop.depth * 0.55 + zMotion);
      const projScale = splatter ? (1.5 / z) : 1;

      // Add slight drag for more realistic particle physics
      const drag = 1.0 - (p * 0.4);
      const x = cx + (drop.x - cx) * projScale + drop.vx * p * drag * (1/z);
      const y = cy + (drop.y - cy) * projScale + drop.vy * p * drag * (1/z) + drop.gravity * p * p * (1/z);

      const size = Math.max(0.1, drop.size * (0.72 + z * 0.56) * projScale);
      const alpha = moltenAlpha * drop.brightness * vanish;
      ctx.save(); ctx.globalCompositeOperation = 'screen';
      ctx.beginPath();
      ctx.ellipse(x, y, size * (splatter ? 1.7 : 1.05), size * (splatter ? 0.62 : 1.8), Math.atan2(drop.vy, drop.vx), 0, Math.PI * 2);
      ctx.fillStyle = rgba(tierHot, alpha * 0.92); ctx.shadowBlur = splatter ? 7 : 5; ctx.shadowColor = rgba(tierRgb, alpha); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, Math.max(0.8, size * 0.55), 0, Math.PI * 2); ctx.fillStyle = rgba(tierRgb, alpha * 0.9); ctx.fill();
      ctx.restore();
    };

    if (layer === 'behind') {
      material.energyArcs.filter((arc) => arc.behind).forEach((arc) => drawEnergyArc(arc, shellAlpha));
      material.backPools.forEach((pool) => {
        const p = smoothstep(pool.delay, pool.delay + pool.duration, t); if (p <= 0) return;

        // 3D Projection: Push background pools slightly deeper over time
        const zPush = p * 0.15;
        const projScale = 1.0 - zPush;

        const alpha = shellAlpha * pool.opacity;
        const x = cx + (halfW * pool.u) * projScale;
        const y = cy + (halfH * pool.v) * projScale;
        const r = pool.radius * (0.7 + 0.3 * Math.sin(t * 8 + pool.phase)) * projScale;

        ctx.save(); ctx.globalCompositeOperation = 'screen';
        const g = ctx.createRadialGradient(x, y, 0, x, y, r * 4); g.addColorStop(0, rgba(electricHot, alpha * 0.45)); g.addColorStop(0.2, rgba(electricRgb, alpha * 0.34)); g.addColorStop(1, rgba(electricRgb, 0));
        ctx.beginPath(); ctx.arc(x, y, r * 4, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill(); ctx.restore();
      });
      material.splatter.filter((drop) => drop.behind).forEach((drop) => drawDroplet(drop, true));
      return;
    }

    material.energyArcs.filter((arc) => !arc.behind).forEach((arc) => drawEnergyArc(arc, 0.96 * energyFade));

    material.surfaceFilaments.forEach((filament) => {
      const p = smoothstep(filament.delay, filament.delay + filament.duration, t); if (p <= 0) return;
      const points = [];
      const segs = 14;
      for (let i = 0; i <= segs; i += 1) {
        const q = i / segs;
        const x = cx + halfW * (filament.startU + (filament.endU - filament.startU) * q);
        const y = cy + halfH * (filament.startV + (filament.endV - filament.startV) * q);

        // Multi-layered noise for crackling surface electricity
        const n1 = Math.sin(q * 16 + filament.phase + t * 90);
        const n2 = Math.cos(q * 28 - t * 140 + filament.phase * 2.1);
        const jitter = (n1 * 0.6 + n2 * 0.4) * filament.jag * Math.sin(Math.PI * q);

        // Push outward from card surface based on jitter intensity
        const zPush = Math.abs(jitter) * 0.15 + 1.0;

        points.push({
          x: cx + ((x - cx) + filament.nx * jitter) * zPush,
          y: cy + ((y - cy) + filament.ny * jitter) * zPush
        });
      }
      const a = energyFade * filament.opacity * (0.8 + 0.2 * Math.sin(t * 200 + filament.phase));
      if (a <= 0.01) return;

      strokeSmooth(points, filament.width * 3.5, rgba(electricRgb, a * 0.15), 'screen', 6);
      strokeSmooth(points, filament.width * 1.5, rgba(electricRgb, a * 0.7), 'screen', 3);
      strokeSmooth(points, Math.max(0.6, filament.width * 0.3), rgba('255,255,255', a * 0.9), 'screen', 1);
    });
    
    material.bursts.forEach(drawMoltenBurst);
    material.splatter.filter((drop) => !drop.behind).forEach((drop) => drawDroplet(drop, true));


  };

  const renderCanvas = (timestamp) => {
    if (!bgCanvasRef.current || shouldReduceMotion) return;
    if (!rafStartTimeRef.current) rafStartTimeRef.current = timestamp;

    let elapsed = (timestamp - rafStartTimeRef.current) / 1000;

    const bgCtx = getCanvas2DContext(bgCanvasRef.current);
    const fgCtx = fgCanvasRef.current ? getCanvas2DContext(fgCanvasRef.current) : null;
    if (!bgCtx) return;
    const w = bgCanvasRef.current.width;
    const h = bgCanvasRef.current.height;

    const { cx, cy, w: cardW, h: cardH } = cardMetricsRef.current;
    const tier = activeTierRef.current;
    const totalHits = TIER_HITS[tier] || 3;
    const finalHitStartTime = (totalHits - 1) * HIT_DURATION;
    const maxLifetime = finalHitStartTime + FINAL_HIT_DISSIPATE;

    bgCtx.clearRect(0, 0, w, h);
    if (fgCtx) fgCtx.clearRect(0, 0, w, h);

    bgCtx.save();
    bgCtx.globalCompositeOperation = 'screen';
    if (fgCtx) {
      fgCtx.save();
      fgCtx.globalCompositeOperation = 'screen';
    }

    const colors = {
      blue: '14, 165, 233',
      pink: '217, 70, 239',
      standard: '224, 148, 64', // Richer Bronze/Gold
      premium: '200, 204, 208', // True Pewter/Silver (less blue)
      flagship: '218, 165, 32', // Rich Gold/Antique-Gold
    };

    let activeHitIndex = Math.floor(elapsed / HIT_DURATION);
    let hitLocalTime = elapsed % HIT_DURATION;

    // Force final hit state if we are past its start time
    if (elapsed >= finalHitStartTime) {
      activeHitIndex = totalHits - 1;
      hitLocalTime = elapsed - finalHitStartTime;
    }

    if (activeHitIndex < totalHits) {
      const isFinalHit = activeHitIndex === totalHits - 1;
      const hitColor = isFinalHit ? colors[tier] : (activeHitIndex % 2 === 0 ? colors.blue : colors.pink);

      let intensityMult = 1;
      if (isFinalHit) {
        if (tier === 'premium') intensityMult = 1.5;
        if (tier === 'flagship') intensityMult = 2.5;
      }

      // Beam origin: alternate corners for visual interest
      const originX = (activeHitIndex % 2 === 0) ? 0 : w;
      const originY = (activeHitIndex % 3 === 0) ? 0 : (activeHitIndex % 3 === 1 ? h : h/2);

      // Phase calculation
      const P_ENTER = 0.2;
      const P_WRAP = 0.4;
      const P_HOLD = 1.0;
      const P_SHAKE = 1.2;
      const P_RETRACT = 1.4; // up to 1.6 is idle handoff

      // Draw ambient environmental glow behind the card on the background canvas
      if (hitLocalTime > P_ENTER && hitLocalTime < P_RETRACT) {
         const glowAlpha = Math.sin((hitLocalTime - P_ENTER) / (P_RETRACT - P_ENTER) * Math.PI) * 0.15;
         if (glowAlpha > 0.01) {
             bgCtx.save();
             const envGlowRad = cardW * 1.5;
             const envGlow = bgCtx.createRadialGradient(cx, cy, cardW * 0.3, cx, cy, envGlowRad);
             envGlow.addColorStop(0, `rgba(${hitColor}, ${glowAlpha})`);
             envGlow.addColorStop(0.5, `rgba(${hitColor}, ${glowAlpha * 0.4})`);
             envGlow.addColorStop(1, `rgba(${hitColor}, 0)`);
             bgCtx.fillStyle = envGlow;
             bgCtx.globalCompositeOperation = 'screen';
             bgCtx.fillRect(cx - envGlowRad, cy - envGlowRad, envGlowRad * 2, envGlowRad * 2);
             bgCtx.restore();
         }
      }

      if (!isFinalHit) {
        if (hitLocalTime < P_RETRACT) {
          let alpha = 1;
          let currentTargetX = cx;
          let currentTargetY = cy;
          let showWrap = false;
          let wrapProgress = 0;

          if (hitLocalTime < P_ENTER) {
            // Entering
            const t = hitLocalTime / P_ENTER;
            currentTargetX = originX + (cx - originX) * t;
            currentTargetY = originY + (cy - originY) * t;
          } else if (hitLocalTime < P_WRAP) {
            // Wrapping around
            showWrap = true;
            wrapProgress = (hitLocalTime - P_ENTER) / (P_WRAP - P_ENTER);
          } else if (hitLocalTime < P_HOLD) {
            // Holding
            showWrap = true;
            wrapProgress = 1;
          } else if (hitLocalTime < P_SHAKE) {
            // Shaking / Breaking Grip
            showWrap = true;
            wrapProgress = 1;
            // Lock beam target to card center during shake
            currentTargetX = cx;
            currentTargetY = cy;
            alpha = 1 - ((hitLocalTime - P_HOLD) / (P_SHAKE - P_HOLD)) * 0.5; // Starts fading/losing energy
          } else {
            // Retracting
            const t = (hitLocalTime - P_SHAKE) / (P_RETRACT - P_SHAKE);
            currentTargetX = cx + (originX - cx) * t;
            currentTargetY = cy + (originY - cy) * t;
            alpha = 1 - t;
          }

          if (alpha > 0) {
            const beamWidth = 8 + Math.random() * 4;
            // Negative progress during approach
            const approachProgress = (hitLocalTime < P_ENTER) ? (hitLocalTime / P_ENTER) - 1 : wrapProgress;
            const radius = cardW * 0.7;

            // Main beam
            drawContinuousBeam(bgCtx, fgCtx, originX, originY, currentTargetX, currentTargetY, radius, approachProgress, beamWidth, `rgba(${hitColor}, ${alpha * 0.8})`, false, timestamp);
            drawContinuousBeam(bgCtx, fgCtx, originX, originY, currentTargetX, currentTargetY, radius, approachProgress, beamWidth/2, `rgba(255, 255, 255, ${alpha})`, false, timestamp);

            // Secondary opposing beam
            drawContinuousBeam(bgCtx, fgCtx, originX, originY, currentTargetX, currentTargetY, radius + 15, approachProgress * 0.8, 4, `rgba(${hitColor}, ${alpha * 0.5})`, true, timestamp);

            // Draw contact flash at the target point if it's currently wrapping/holding
            if (showWrap && alpha > 0.1) {
              fgCtx.save();
              const flashRad = 60 + Math.random() * 20;
              const flashGrad = fgCtx.createRadialGradient(currentTargetX, currentTargetY, 0, currentTargetX, currentTargetY, flashRad);
              flashGrad.addColorStop(0, `rgba(255, 255, 255, ${alpha * 0.8})`);
              flashGrad.addColorStop(0.2, `rgba(${hitColor}, ${alpha * 0.6})`);
              flashGrad.addColorStop(1, `rgba(${hitColor}, 0)`);
              fgCtx.fillStyle = flashGrad;
              fgCtx.globalCompositeOperation = 'screen';
              fgCtx.fillRect(currentTargetX - flashRad, currentTargetY - flashRad, flashRad * 2, flashRad * 2);
              fgCtx.restore();
            }
          }
        }
      } else {
        // FINAL HIT
        // Strong impact -> Wrap -> Lock -> Flip -> Afterglow
        const F_ENTER = 0.2;
        const F_WRAP = 0.4;
        const F_FLIP_TIME = 0.6;
        const F_AFTERGLOW_START = F_FLIP_TIME + 1.2; // Ignition point after the flip finishes

        let alpha = 1;

        if (hitLocalTime < F_AFTERGLOW_START) {
           // Still locking / flipping
           let currentTargetX = cx;
           let currentTargetY = cy;
           let showWrap = false;
           let wrapProgress = 1;

           if (hitLocalTime < F_ENTER) {
             const t = hitLocalTime / F_ENTER;
             currentTargetX = originX + (cx - originX) * t;
             currentTargetY = originY + (cy - originY) * t;
           } else if (hitLocalTime < F_WRAP) {
             showWrap = true;
             wrapProgress = (hitLocalTime - F_ENTER) / (F_WRAP - F_ENTER);
           } else {
             showWrap = true;
             wrapProgress = 1;
             // Lock becomes tighter right before flip
             if (hitLocalTime > F_FLIP_TIME - 0.2 && hitLocalTime < F_FLIP_TIME) {
                alpha = 1 + (Math.random() * 0.5); // flash tighter
             }
           }

           const beamWidth = (12 * intensityMult) + Math.random() * 6;
           const baseRadius = cardW * 0.7;
           const lockTightness = (hitLocalTime > F_FLIP_TIME) ? Math.max(0.4, 1 - (hitLocalTime - F_FLIP_TIME)*2) : 1; // Pull tight fast
           const radius = baseRadius * lockTightness;
           const approachProgress = (hitLocalTime < F_ENTER) ? (hitLocalTime / F_ENTER) - 1 : wrapProgress;

           // Calculate dynamic Y tracking during the launch (throw)
           // Framer Motion launches it y: -60 at F_FLIP_TIME over 0.4s
           let trackingY = currentTargetY;
           if (hitLocalTime >= F_FLIP_TIME && hitLocalTime < F_FLIP_TIME + 0.4) {
               const launchT = (hitLocalTime - F_FLIP_TIME) / 0.4;
               // Ease out roughly matches framer's easeOut
               const easeOut = 1 - Math.pow(1 - launchT, 3);
               trackingY = cy - (60 * easeOut);
           } else if (hitLocalTime >= F_FLIP_TIME + 0.4) {
               // Settle back down
              // Match card settle: y: -5, duration: 0.8s, easeInOut
              const settleT = Math.min(1, (hitLocalTime - (F_FLIP_TIME + 0.4)) / 0.8);
              // easeInOut (smoothstep)
              const easeInOut = settleT * settleT * (3 - 2 * settleT);
              // Settle from y: -60 to y: -5
              trackingY = (cy - 60) + (55 * easeInOut);
           }

           // Draw the main tight gripping beam
           drawContinuousBeam(bgCtx, fgCtx, originX, originY, currentTargetX, trackingY, radius, approachProgress * (lockTightness < 1 ? 1.5 : 1), beamWidth, `rgba(${hitColor}, ${alpha * 0.9})`, false, timestamp);
           drawContinuousBeam(bgCtx, fgCtx, originX, originY, currentTargetX, trackingY, radius, approachProgress * (lockTightness < 1 ? 1.5 : 1), beamWidth/2, `rgba(255, 255, 255, ${alpha})`, false, timestamp);

           // Secondary counter-wrap
           drawContinuousBeam(bgCtx, fgCtx, originX, originY, currentTargetX, trackingY, radius + 20, approachProgress * 0.8, 6 * intensityMult, `rgba(${hitColor}, ${alpha * 0.6})`, true, timestamp);
           drawContinuousBeam(bgCtx, fgCtx, originX, originY, currentTargetX, trackingY, radius + 20, approachProgress * 0.8, 2 * intensityMult, `rgba(255, 255, 255, ${alpha * 0.8})`, true, timestamp);

           // Massive final contact flash
           if (showWrap && alpha > 0.1) {
              fgCtx.save();
              const flashRad = (100 * intensityMult) + Math.random() * 40;
              const flashGrad = fgCtx.createRadialGradient(currentTargetX, trackingY, 0, currentTargetX, trackingY, flashRad);
              flashGrad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
              flashGrad.addColorStop(0.3, `rgba(${hitColor}, ${alpha * 0.8})`);
              flashGrad.addColorStop(1, `rgba(${hitColor}, 0)`);
              fgCtx.fillStyle = flashGrad;
              fgCtx.globalCompositeOperation = 'screen';
              fgCtx.fillRect(currentTargetX - flashRad, trackingY - flashRad, flashRad * 2, flashRad * 2);
              fgCtx.restore();
           }
        } else {

           // AFTERGLOW / MOLTEN RUNOFF
           // The post-flip effect stays attached to the lower card edges and
           // drains downward under gravity before cooling into sparks/embers.
           const afterglowTime = hitLocalTime - F_AFTERGLOW_START;
           const dissipateDuration = FINAL_HIT_DISSIPATE - F_AFTERGLOW_START;
           if (afterglowTime < dissipateDuration) {
             // Create a natural easing for the dissipation so it collapses gracefully
             const linearT = clamp01(afterglowTime / dissipateDuration);
             const t = linearT * linearT * (3 - 2 * linearT); // smoothstep ease-in-out
             if (bgCtx) {
               drawMoltenBurnout(bgCtx, cardMetricsRef.current, hitColor, tier, t, particlesRef.current, 'behind');
             }
             if (fgCtx) {
               drawMoltenBurnout(fgCtx, cardMetricsRef.current, hitColor, tier, t, particlesRef.current, 'front');
             }
           }

        }
      }
    }

    bgCtx.restore();
    if (fgCtx) fgCtx.restore();

    // Trigger executeRevealState exactly at the end of the lock/flip moment
    if (elapsed >= finalHitStartTime + FINAL_FLIP_END && !isRevealedRef.current) {
        executeRevealState();
    }

    if (elapsed < maxLifetime) {
      rafRef.current = requestAnimationFrame(renderCanvas);
    } else {
      fallbackTimerRef.current = setTimeout(() => {
        isGeneratingRef.current = false;
        setIsGenerating(false);
      }, 100);
    }
  };

  const triggerCardDraw = async () => {
    if (isGeneratingRef.current || isGenerating) return;
    isGeneratingRef.current = true;
    const currentTransactionId = ++audioTransactionIdRef.current;

    stopAll();
    playButtonClick();

    const card = selectWeightedLuckyCard(previousCardId);
    activeTierRef.current = card.tier;
    activeCardRef.current = card;
    card.quote = selectRandomQuote(previousQuote);
    isRevealedRef.current = false;

    setSelectedCard(card);
    setIsRevealed(false);
    setIsGenerating(true);
    setImageError(false);

    let webAudioReady = false;

    // Use own-property check to prevent inherited property lookup (e.g., toString, constructor)
    // and validate that the tier hit count is a positive integer
    const hasTier = Object.hasOwn(TIER_HITS, card.tier);
    const tierHits = hasTier ? TIER_HITS[card.tier] : null;
    if (hasTier && Number.isInteger(tierHits) && tierHits > 0) {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;

      if (AudioContextCtor) {
        try {
          if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
            audioCtxRef.current = new AudioContextCtor();
          }

          const ctx = audioCtxRef.current;

          // Resume immediately from the user gesture before any asynchronous preload/decode wait.
          if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
            await ctx.resume();
          }

          // Check if component is still mounted and operation is still current
          if (!isMountedRef.current || audioTransactionIdRef.current !== currentTransactionId) {
            webAudioReady = false;
            return;
          }

          const preloadPromise = standardAudioPreloadRef.current;
          const preloadSucceeded = preloadPromise ? await preloadPromise : false;

          // Do not allow a stale/unmounted draw to fall through to the Howler fallback.
          if (!isMountedRef.current || audioTransactionIdRef.current !== currentTransactionId) {
            return;
          }

          if (preloadSucceeded) {
            const requiredKeys = [
              'beamShot',
              'finalBeam',
              'beamImpact',
              'finalLock',
              'finalDischarge',
              'revealSnap',
              'electricalArc',
              'cardShake'
            ];

            await Promise.all(
              requiredKeys.map(async key => {
                if (!audioBuffersRef.current[key]) {
                  const arrayBuffer = rawAudioDataRef.current[key];
                  if (!arrayBuffer) {
                    throw new Error(`Missing preloaded audio data for ${key}`);
                  }

                  const clonedBuffer = arrayBuffer.slice(0);
                  audioBuffersRef.current[key] = await ctx.decodeAudioData(clonedBuffer);
                }
              })
            );

            // Abort stale or unmounted operations before either audio scheduling path.
            if (!isMountedRef.current || audioTransactionIdRef.current !== currentTransactionId) {
              return;
            }

            webAudioReady = ctx.state === 'running';
          }
        } catch (err) {
          // A stale/unmounted transaction must stop here rather than scheduling fallback audio.
          if (!isMountedRef.current || audioTransactionIdRef.current !== currentTransactionId) {
            return;
          }

          webAudioReady = false;
        }
      } else {
        console.warn('Web Audio API is unavailable; using Howler fallback for recognized-tier reveal audio.');
      }
    }

    const innerWidth = window.innerWidth;
    const innerHeight = window.innerHeight;

    let initialMetrics = null;
    if (cardRef.current) {
        const rect = cardRef.current.getBoundingClientRect();
        if (rect && rect.width > 0 && rect.height > 0) {
            initialMetrics = {
                cx: rect.left + rect.width / 2,
                cy: rect.top + rect.height / 2,
                w: rect.width,
                h: rect.height
            };
        }
    }

    requestAnimationFrame(() => {
      if (bgCanvasRef.current) {
        if (bgCanvasRef.current.width !== innerWidth) bgCanvasRef.current.width = innerWidth;
        if (bgCanvasRef.current.height !== innerHeight) bgCanvasRef.current.height = innerHeight;
      }
      if (fgCanvasRef.current) {
        if (fgCanvasRef.current.width !== innerWidth) fgCanvasRef.current.width = innerWidth;
        if (fgCanvasRef.current.height !== innerHeight) fgCanvasRef.current.height = innerHeight;
      }

      if (!shouldReduceMotion) {
        rafRef.current = requestAnimationFrame(renderCanvas);
      }
    });
    rafStartTimeRef.current = 0;

    if (initialMetrics) {
      cardMetricsRef.current = initialMetrics;
    }
  // cardMetricsRef.current is updated here (synchronously), before renderCanvas
  // runs. renderCanvas is launched via a nested requestAnimationFrame inside the
  // outer RAF above, so it always executes at least one frame later and will see
  // the updated metrics. There is no synchronous call path to renderCanvas.


    const { cx, cy, w: cardW, h: cardH } = cardMetricsRef.current;
    particlesRef.current = {
      seed: Math.random() * Math.PI * 2,
      rimFlows: [
        { edge: 'top', start: -0.82, end: 0.62, spread: 0.022, wobble: 1.8, width: 5.8, opacity: 0.78, delay: 0.16, duration: 0.11, phase: 0.7 },
        { edge: 'right', start: -0.72, end: 0.86, spread: 0.018, wobble: 2.1, width: 5.4, opacity: 0.74, delay: 0.18, duration: 0.12, phase: 2.1 },
        { edge: 'bottom', start: -0.86, end: 0.84, spread: 0.026, wobble: 2.3, width: 6.6, opacity: 0.86, delay: 0.2, duration: 0.13, phase: 3.5 },
        { edge: 'left', start: 0.7, end: -0.7, spread: 0.018, wobble: 1.9, width: 5.2, opacity: 0.7, delay: 0.17, duration: 0.12, phase: 4.8 }
      ],
      pools: [
        { u: -0.58, v: 0.78, rx: 18, ry: 9, angle: -0.22, opacity: 0.72, delay: 0.18, duration: 0.22, phase: 0.7 },
        { u: 0.58, v: 0.78, rx: 19, ry: 10, angle: 0.24, opacity: 0.76, delay: 0.2, duration: 0.24, phase: 2.4 },
        { u: 0.0, v: 0.94, rx: 24, ry: 8, angle: 0, opacity: 0.78, delay: 0.22, duration: 0.22, phase: 4.1 }
      ],
      bursts: [
        { u: -0.72, v: -0.88, radius: 13, opacity: 0.9, delay: 0.18, duration: 0.17, angle: -0.45, phase: 0.2 },
        { u: 0.68, v: -0.72, radius: 14, opacity: 0.88, delay: 0.2, duration: 0.18, angle: 0.36, phase: 1.7 },
        { u: -0.82, v: 0.44, radius: 12, opacity: 0.82, delay: 0.22, duration: 0.18, angle: -0.62, phase: 3.0 },
        { u: 0.8, v: 0.5, radius: 13, opacity: 0.86, delay: 0.24, duration: 0.18, angle: 0.48, phase: 4.4 }
      ],
      backPools: Array.from({ length: 7 }, (_, index) => ({
        u: -0.86 + Math.random() * 1.72, v: -0.92 + Math.random() * 1.84, radius: 12 + Math.random() * 18,
        opacity: 0.55 + Math.random() * 0.28, delay: 0.02 + Math.random() * 0.16, duration: 0.3 + Math.random() * 0.25, phase: index * 1.7 + Math.random() * 0.8
      })),
      energyArcs: [
        { startU: -1.03, startV: -0.98, endU: 0.96, endV: -0.98, nx: 0, ny: 1, curveN: 0, curveT: 0, curve: 0, jag: 4.5, width: 5.8, delay: 0.015, duration: 0.13, phase: 0.2, behind: true },
        { startU: 0.98, startV: -1.02, endU: 0.98, endV: 0.96, nx: 1, ny: 0, curveN: 1, curveT: 0, curve: 0, jag: 4.8, width: 5.5, delay: 0.04, duration: 0.14, phase: 1.4, behind: false },
        { startU: 1.02, startV: 0.98, endU: -0.96, endV: 0.98, nx: 0, ny: 1, curveN: 0, curveT: 0, curve: 0, jag: 4.2, width: 6.2, delay: 0.075, duration: 0.15, phase: 2.8, behind: true },
        { startU: -0.98, startV: 1.02, endU: -0.98, endV: -0.9, nx: 1, ny: 0, curveN: 1, curveT: 0, curve: 0, jag: 4.5, width: 5.6, delay: 0.1, duration: 0.14, phase: 4.1, behind: false },
        { startU: -0.98, startV: -0.66, endU: -0.38, endV: -0.2, nx: 0.62, ny: -0.78, curveN: 0, curveT: 0, curve: 0, jag: 6.2, width: 4.2, delay: 0.17, duration: 0.08, phase: 0.9, behind: false },
        { startU: 0.96, startV: -0.44, endU: 0.42, endV: 0.18, nx: -0.75, ny: -0.66, curveN: 0, curveT: 0, curve: 0, jag: 6.1, width: 4.1, delay: 0.2, duration: 0.08, phase: 2.4, behind: false },
        { startU: -0.86, startV: 0.48, endU: -0.26, endV: 0.72, nx: -0.37, ny: 0.93, curveN: 0, curveT: 0, curve: 0, jag: 5.8, width: 3.8, delay: 0.23, duration: 0.07, phase: 3.9, behind: true },
        { startU: 0.82, startV: 0.52, endU: 0.22, endV: 0.72, nx: -0.32, ny: -0.95, curveN: 0, curveT: 0, curve: 0, jag: 5.8, width: 3.8, delay: 0.25, duration: 0.07, phase: 5.1, behind: false }
      ],
      surfaceFilaments: Array.from({ length: 5 }, (_, index) => {
        const starts = [-0.72,-0.36,0.02,0.34,0.66];
        const startU = starts[index] + (Math.random()-0.5)*0.06;
        const endU = startU + (Math.random()-0.5)*0.18;
        const startV = -0.64 + Math.random()*0.92;
        const endV = startV + 0.26 + Math.random()*0.48;
        const dx=endU-startU; const dy=endV-startV; const len=Math.max(0.001,Math.hypot(dx,dy));
        return { startU,startV,endU,endV,nx:-dy/len,ny:dx/len,jag:2.2+Math.random()*2.2,width:1.3+Math.random()*0.8,opacity:0.52+Math.random()*0.24,delay:0.19+Math.random()*0.14,duration:0.08+Math.random()*0.1,phase:Math.random()*Math.PI*2 };
      }),
      drips: [
        { u: -0.62, v: 0.98, length: 34, sway: -7, width: 5.4, opacity: 0.92, delay: 0.34, duration: 0.34, phase: 0.7 },
        { u: 0.62, v: 0.98, length: 42, sway: 8, width: 5.8, opacity: 0.94, delay: 0.37, duration: 0.38, phase: 2.8 }
      ],
      splatter: Array.from({ length: 22 }, (_, index) => {
        const anchors = [[-0.72,-0.88],[0.68,-0.72],[-0.82,0.44],[0.8,0.5]];
        const [au,av] = anchors[index % anchors.length];
        const angle = Math.random() * Math.PI * 2;
        const radius = cardW * (0.015 + Math.random() * 0.05);
        const startX = cx + au * (cardW / 2) + Math.cos(angle) * radius;
        const startY = cy + av * (cardH / 2) + Math.sin(angle) * radius * 0.75;
        const outward = 20 + Math.random() * 58;
        const foreground = index % 6 === 0;
        return {
          x:startX,
          y:startY,
          vx:Math.cos(angle)*outward+(Math.random()-0.5)*18,
          vy:Math.sin(angle)*outward*0.8-10+Math.random()*18,
          gravity:28+Math.random()*45, // Slightly heavier gravity for more realistic drop
          size:(foreground ? 2.4 : 1.1)+Math.random()*(foreground ? 2.1 : 2.4),
          depth:foreground ? 1.55 : 0.55+Math.random()*0.7,
          outwardZ: (foreground ? -1.2 : 0.8) * Math.random(), // Z-axis velocity
          brightness:0.42+Math.random()*0.5,
          delay:0.16+Math.random()*0.22,
          duration:0.14+Math.random()*0.26,
          behind:index%4===0
        };
      })
    };

    // --- NEW FRAMER MOTION CHOREOGRAPHY ---
    const sequence = [];
    const totalHits = TIER_HITS[card.tier] || 3;
    const finalHitStartTime = (totalHits - 1) * HIT_DURATION;

    // Initial prep
    sequence.push([cardRef.current, { y: 0, scale: 1.0, rotateZ: 0, opacity: 1, filter: "brightness(0.7)" }, { duration: 0 }]);
    sequence.push([cardFlipRef.current, { rotateY: 0 }, { duration: 0 }]);

    let currentTime = 0;

    // Recognized-tier Web Audio scheduling treats audio as a single physical/cinematic
    // sound event rather than isolated MP3 triggers, with the existing Howler path
    // retained as the fallback for recognized tiers when native Web Audio is unavailable.
    
    // Premium/Flagship retain the verified current choreography unchanged.
    audioTimersRef.current.forEach(clearTimeout);
    audioTimersRef.current = [];
    Object.values(audioRefs.current).forEach(sound => {
      if (sound) sound.stop();
    });
    Object.values(standardAudioRefs.current).forEach(sound => {
      if (sound) sound.stop();
    });

    webAudioNodesRef.current.forEach(({ source, gainNode }) => {
      try {
        // Cancel scheduled fades
        const ctx = audioCtxRef.current;
        const now = ctx ? ctx.currentTime : 0;
        gainNode.gain.cancelScheduledValues(now);
        gainNode.gain.setValueAtTime(0, now);
        source.stop();
      } catch (e) {}
    });
    webAudioNodesRef.current = [];


    const scheduleAudio = (callback, delayMs) => {
      const timerId = setTimeout(callback, Math.max(0, delayMs));
      audioTimersRef.current.push(timerId);
      return timerId;
    };

    const totalHitsForAudio = TIER_HITS[card.tier] || 3;
    const finalHitStartTimeForAudio = (totalHitsForAudio - 1) * HIT_DURATION;
    const finalFlipStartForAudio = finalHitStartTimeForAudio + FINAL_FLIP_TIME;
    const finalFlipEndForAudio = finalFlipStartForAudio + FINAL_FLIP_DURATION;

    // Native Web Audio scheduling for all recognized tiers
    if (webAudioReady) {
      if (audioCtxRef.current) {
        webAudioOriginRef.current = audioCtxRef.current.currentTime;
      }
      const scheduleWebAudio = (bufferKey, delaySec, volume, fadeDurationSec = 0, seekOffsetSec = 0, durationSec = null) => {
        const ctx = audioCtxRef.current;
        const buffer = audioBuffersRef.current[bufferKey];
        if (!ctx || !buffer) return;

        const source = ctx.createBufferSource();
        source.buffer = buffer;

        const gainNode = ctx.createGain();
        gainNode.gain.value = 0; // Initialize at 0 to avoid any initial pop before the ramp starts

        source.connect(gainNode);
        gainNode.connect(ctx.destination);

        const startTime = webAudioOriginRef.current + delaySec;

        // Micro-fade in (attack ramp) to eliminate abrupt start transients
        const attackSec = 0.015;
        gainNode.gain.setValueAtTime(0, startTime);
        gainNode.gain.linearRampToValueAtTime(volume, startTime + attackSec);

        if (fadeDurationSec > 0 && durationSec !== null) {
          const fadeStartTime = startTime + durationSec - fadeDurationSec;
          // Hold the sustained volume until the fade starts
          gainNode.gain.setValueAtTime(volume, Math.max(startTime + attackSec, fadeStartTime));
          gainNode.gain.linearRampToValueAtTime(0.001, startTime + durationSec);
        }

        if (durationSec !== null) {
          source.start(startTime, seekOffsetSec, durationSec);
        } else {
          source.start(startTime, seekOffsetSec);
        }

        const nodeRecord = { source, gainNode };
        source.onended = () => {
          const nodes = webAudioNodesRef.current;
          const index = nodes.indexOf(nodeRecord);
          if (index !== -1) {
            nodes.splice(index, 1);
          }
          try {
            source.disconnect();
          } catch (e) {}
          try {
            gainNode.disconnect();
          } catch (e) {}
        };
        webAudioNodesRef.current.push(nodeRecord);
      };

      for (let i = 0; i < totalHitsForAudio; i += 1) {
        const hitStart = i * HIT_DURATION;
        const contact = hitStart + HIT_CONTACT_OFFSET;
        const isFinalHit = i === totalHitsForAudio - 1;

        if (isFinalHit) {
          // Standard final beam is intentionally distinct from the two strike/miss beams.
          scheduleWebAudio('finalBeam', hitStart, 0.68, 0.9, 0.45, 1.45);
        } else {
          // Regular beam: clean sci-fi energy shot, with its measured peak landing at visual contact.
          scheduleWebAudio('beamShot', hitStart, 0.46 + i * 0.035, 0.5, 0, 0.75);
        }

        // Physical card hit: the source is windowed around its measured impact transient.
        scheduleWebAudio(
          'beamImpact',
          contact - 0.19,
          isFinalHit ? 0.88 : 0.66 + i * 0.04,
          0.75,
          0.72,
          1.0
        );

        // The first two beams physically knock the card and shake it loose.
        if (!isFinalHit) {
          scheduleWebAudio(
            'cardShake',
            contact - 0.14,
            0.15 + i * 0.02,
            0.45,
            0,
            0.6
          );
        }

        if (isFinalHit) {
          // Mechanical lock lands on the card at final contact.
          scheduleWebAudio('finalLock', hitStart + 0.13, 0.80, 0.5, 0, 0.8);

          // Broad electrical discharge begins with the flip and carries into the payoff.
          scheduleWebAudio('finalDischarge', finalFlipStartForAudio, 0.78, 1.7, 0, 2.1);

          // Subtle card/page motion peaks near the end of the physical flip.
          scheduleWebAudio(
            'revealSnap',
            Math.max(0, finalFlipEndForAudio - 0.65),
            0.28,
            0.4,
            0.65,
            0.65
          );

          // Add a few irregular, low-gain electrical flickers during the burnout so the
          // final discharge feels physically active rather than like one clean tone.
          const finalFlickers = [
            { delay: 0.20, seek: 0.08, volume: 0.10, fade: 0.06, duration: 0.18 },
            { delay: 0.52, seek: 0.42, volume: 0.08, fade: 0.05, duration: 0.15 },
            { delay: 0.87, seek: 0.74, volume: 0.10, fade: 0.07, duration: 0.21 },
            { delay: 1.18, seek: 1.02, volume: 0.065, fade: 0.05, duration: 0.17 }
          ];

          finalFlickers.forEach(({ delay, seek, volume, fade, duration }) => {
            scheduleWebAudio(
              'electricalArc',
              finalFlipStartForAudio + delay,
              volume,
              fade,
              seek,
              duration
            );
          });

          // Electrical residue continues after the flip completes.
          const postFlipStart = finalFlipEndForAudio + 0.05;
          scheduleWebAudio('electricalArc', postFlipStart, 0.30, 1.8, 0, 2.0);
        }
      }
    } else if (hasTier && Number.isInteger(tierHits) && tierHits > 0) {
      // Howler fallback for recognized tiers when native Web Audio is unavailable or not ready
      for (let i = 0; i < totalHitsForAudio; i += 1) {
        const hitStart = i * HIT_DURATION;
        const contact = hitStart + HIT_CONTACT_OFFSET;
        const isFinalHit = i === totalHitsForAudio - 1;

        const beam = isFinalHit ? standardAudioRefs.current.finalBeam : standardAudioRefs.current.beamShot;
        if (beam) {
          scheduleAudio(() => {
            const id = beam.play();
            beam.seek(isFinalHit ? 0.45 : 0, id);
            const volume = isFinalHit ? 0.68 : 0.46 + i * 0.035;
            beam.volume(volume, id);
            beam.fade(volume, 0, isFinalHit ? 900 : 500, id);
            scheduleAudio(() => beam.stop(id), isFinalHit ? 1450 : 750);
          }, hitStart * 1000);
        }

        const impact = standardAudioRefs.current.beamImpact;
        if (impact) {
          scheduleAudio(() => {
            const id = impact.play();
            impact.seek(0.72, id);
            const volume = isFinalHit ? 0.88 : 0.66 + i * 0.04;
            impact.volume(volume, id);
            impact.fade(volume, 0, 750, id);
            scheduleAudio(() => impact.stop(id), 1000);
          }, (contact - 0.19) * 1000);
        }

        if (!isFinalHit) {
          const shake = standardAudioRefs.current.cardShake;
          if (shake) {
            scheduleAudio(() => {
              const id = shake.play();
              const volume = 0.15 + i * 0.02;
              shake.volume(volume, id);
              shake.fade(volume, 0, 450, id);
              scheduleAudio(() => shake.stop(id), 600);
            }, (contact - 0.14) * 1000);
          }
        }

        if (isFinalHit) {
          const lock = standardAudioRefs.current.finalLock;
          if (lock) {
            scheduleAudio(() => {
              const id = lock.play();
              lock.volume(0.80, id);
              lock.fade(0.80, 0, 500, id);
              scheduleAudio(() => lock.stop(id), 800);
            }, (hitStart + 0.13) * 1000);
          }

          const discharge = standardAudioRefs.current.finalDischarge;
          if (discharge) {
            scheduleAudio(() => {
              const id = discharge.play();
              discharge.volume(0.78, id);
              discharge.fade(0.78, 0, 1700, id);
              scheduleAudio(() => discharge.stop(id), 2100);
            }, finalFlipStartForAudio * 1000);
          }

          const snap = standardAudioRefs.current.revealSnap;
          if (snap) {
            scheduleAudio(() => {
              const id = snap.play();
              snap.seek(0.65, id);
              snap.volume(0.28, id);
              snap.fade(0.28, 0, 400, id);
              scheduleAudio(() => snap.stop(id), 650);
            }, Math.max(0, finalFlipEndForAudio - 0.65) * 1000);
          }

          const arc = standardAudioRefs.current.electricalArc;
          if (arc) {
            // Mirror the Web Audio micro-flicker texture in the Howler fallback.
            const finalFlickers = [
              { delay: 0.20, seek: 0.08, volume: 0.10, fade: 60, duration: 180 },
              { delay: 0.52, seek: 0.42, volume: 0.08, fade: 50, duration: 150 },
              { delay: 0.87, seek: 0.74, volume: 0.10, fade: 70, duration: 210 },
              { delay: 1.18, seek: 1.02, volume: 0.065, fade: 50, duration: 170 }
            ];

            finalFlickers.forEach(({ delay, seek, volume, fade, duration }) => {
              scheduleAudio(() => {
                const id = arc.play();
                arc.seek(seek, id);
                arc.volume(volume, id);
                arc.fade(volume, 0, fade, id);
                scheduleAudio(() => arc.stop(id), duration);
              }, (finalFlipStartForAudio + delay) * 1000);
            });

            // Preserve the existing post-flip electrical residue.
            const postFlipStart = finalFlipEndForAudio + 0.05;
            scheduleAudio(() => {
              const id = arc.play();
              arc.volume(0.30, id);
              arc.fade(0.30, 0, 1800, id);
              scheduleAudio(() => arc.stop(id), 2000);
            }, postFlipStart * 1000);
          }
        }
      }
    } else {
      // Premium / Flagship: preserve the verified current choreography unchanged.
      for (let i = 0; i < totalHitsForAudio; i += 1) {
        const hitStart = i * HIT_DURATION;
        const contact = hitStart + HIT_CONTACT_OFFSET;
        const isFinalHit = i === totalHitsForAudio - 1;

        scheduleAudio(() => {
          const sound = audioRefs.current.beamApproach;
          if (!sound) return;
          const id = sound.play();
          sound.seek(0.64, id);
          const volume = isFinalHit ? 0.58 : Math.min(0.5 + i * 0.035, 0.58);
          sound.volume(volume, id);
          scheduleAudio(() => sound.fade(volume, 0, 800, id), 400);
          scheduleAudio(() => sound.stop(id), 1200);
        }, hitStart * 1000);

        scheduleAudio(() => {
          const sound = audioRefs.current.beamImpact;
          if (!sound) return;
          const id = sound.play();
          const volume = isFinalHit ? 0.9 : Math.min(0.68 + i * 0.06, 0.82);
          sound.volume(volume, id);
          sound.fade(volume, 0, 1500, id);
          scheduleAudio(() => sound.stop(id), 1600);
        }, (contact - 0.13) * 1000);

        if (isFinalHit) {
          scheduleAudio(() => {
            const sound = audioRefs.current.finalLockOn;
            if (!sound) return;
            const id = sound.play();
            sound.volume(0.86, id);
            sound.fade(0.86, 0, 1100, id);
            scheduleAudio(() => sound.stop(id), 1150);
          }, (hitStart + 0.18) * 1000);

          scheduleAudio(() => {
            const sound = audioRefs.current.finalDischarge;
            if (!sound) return;
            const id = sound.play();
            sound.volume(0.9, id);
            sound.fade(0.9, 0, 3000, id);
            scheduleAudio(() => sound.stop(id), 3000);
          }, finalFlipStartForAudio * 1000);

          scheduleAudio(() => {
            const sound = audioRefs.current.revealSnap;
            if (!sound) return;
            const id = sound.play();
            sound.volume(0.52, id);
            sound.fade(0.52, 0, 2000, id);
            scheduleAudio(() => sound.stop(id), 2500);
          }, Math.max(0, (finalFlipEndForAudio - 0.06) * 1000));

          const postFlipStart = finalFlipEndForAudio + 0.06;
          scheduleAudio(() => {
            const sound = audioRefs.current.electricalArc;
            if (!sound) return;
            const id = sound.play();
            sound.volume(0.28, id);
            sound.fade(0.28, 0, 2100, id);
            scheduleAudio(() => sound.stop(id), 2200);
          }, postFlipStart * 1000);

          scheduleAudio(() => {
            Object.values(audioRefs.current).forEach(sound => {
              if (sound) sound.stop();
            });
            audioTimersRef.current = [];
          }, (postFlipStart + 4.0) * 1000);
        }
      }
    }

    // Non-final hits choreography
    for (let i = 0; i < totalHits - 1; i++) {
        // Timeline for this hit
        const hitStart = i * HIT_DURATION;
        const P_ENTER = 0.2;
        const P_WRAP = 0.4;
        const P_HOLD = 1.0;
        const P_SHAKE = 1.2;

        // Card reaction on EVERY IMPACT (wrap/hit moment) - perfectly synchronized with contact
        // Contact occurs at P_WRAP
        sequence.push([
            cardRef.current,
            { filter: "brightness(1.5)", scale: 0.98, x: [-8, 8, -4, 4, 0], rotateZ: [-1.5, 1.5, -0.5, 0.5, 0] },
            { at: hitStart + P_WRAP, duration: 0.2, ease: "easeInOut" }
        ]);

        // Card fights the grip starting exactly at contact (P_WRAP) until release (P_SHAKE)
        // Wrap phase starts at P_WRAP and holds until P_SHAKE
        const fightDuration = P_SHAKE - P_WRAP;
        sequence.push([
            cardRef.current,
            { x: [-6, 6, -5, 5, -7, 7, -4, 4, -2, 2, 0], y: [-2, 2, -1, 1, -2, 2, -1, 1, 0, 0, 0], rotateZ: [-1.2, 1.2, -0.8, 0.8, -1.5, 1.5, -0.5, 0.5, 0], filter: "brightness(1.2)" },
            { at: hitStart + P_WRAP, duration: fightDuration, ease: "linear" }
        ]);

        // Relax after release
        sequence.push([cardRef.current, { scale: 1.0, filter: "brightness(0.7)" }, { at: hitStart + P_SHAKE, duration: 0.2 }]);
    }

    // FINAL HIT
    const F_ENTER = 0.2;
    const F_FLIP_TIME = FINAL_FLIP_TIME; // exact lock and start of flip

    // Final Impact - tension grab (Energy Transfer)
    sequence.push([
      cardRef.current,
      { filter: "brightness(2.5)", scale: 0.91, y: 18, rotateZ: -1 },
      { at: finalHitStartTime + HIT_CONTACT_OFFSET, duration: 0.2, ease: "easeOut" }
    ]);

    // The Reveal Flip / Throw
    const flipAbsTime = finalHitStartTime + F_FLIP_TIME;

    // Throw upwards and scale out with a bright hero exposure, initiating a 3D tumble
    sequence.push([cardRef.current, { y: -60, scale: 1.08, rotateZ: 2, rotateX: 10, filter: "brightness(1.5)" }, { at: flipAbsTime, duration: 0.4, ease: "easeOut" }]);

    // Settle back down, maintaining a subtle physical float
    sequence.push([cardRef.current, { y: -5, scale: 1.0, rotateZ: -1, rotateX: -5, filter: "brightness(1.1)" }, { at: flipAbsTime + 0.4, duration: 0.8, ease: "easeInOut" }]);

    // Continuous slow drift during the post-flip dissipation
    sequence.push([cardRef.current, { y: 0, rotateZ: 0, rotateX: 0, filter: "brightness(1)" }, { at: flipAbsTime + 1.2, duration: 3.0, ease: "easeOut" }]);

    // Flip with overshoot
    sequence.push([cardFlipRef.current, { rotateY: 180 }, { at: flipAbsTime, duration: 1.2, ease: "circOut" }]);

    if (!shouldReduceMotion) {
      animationControlsRef.current = animate(sequence, { autoplay: true });
    } else {
      if (cardRef.current) {
        cardRef.current.style.opacity = '1';
        cardRef.current.style.filter = 'brightness(1)';
      }
      if (cardFlipRef.current) {
        cardFlipRef.current.style.transform = 'rotateY(180deg)';
      }
      executeRevealState();
    }
  };

  // Neutral material polish applied at the presentation layer only.
  // Existing card image assets, colors, artwork, and copy remain untouched.
  const cardPolishFrameStyle = {
    border: '1px solid rgba(255, 255, 255, 0.14)',
    boxShadow:
      '0 24px 48px rgba(0, 0, 0, 0.48), 0 8px 18px rgba(0, 0, 0, 0.30), inset 0 0 0 1px rgba(255, 255, 255, 0.08)',
  };

  const preserveCoastToCoastPolish = selectedCard?.id === 'coast-to-coast-tale';

  // Tier presentation for the revealed card: chip, name caption, halo and frame.
  // Values come from the shared tier module so all three tiers stay in one place.
  const tierPresentation = getLuckyCardTierPresentation(selectedCard?.tier);

  return (
    <div
      className="w-full max-w-sm mx-auto flex flex-col items-center px-4 py-2 md:py-4 space-y-3 md:space-y-6 select-none relative z-10"
      data-motion-phase={revealMotionPhase ?? 'idle'}
    >

      {/* Cinematic Deep Space Background */}
      <div className="fixed inset-0 z-[-20] w-full h-full pointer-events-none">
        <picture className="absolute inset-0 w-full h-full">
          <source
            type="image/avif"
            srcSet="/NGC4216_crawford-1280w.avif 1280w, /NGC4216_crawford-1920w.avif 1920w, /NGC4216_crawford.avif 2949w"
            sizes="100vw"
          />
          <source
            type="image/webp"
            srcSet="/NGC4216_crawford-1280w.webp 1280w, /NGC4216_crawford-1920w.webp 1920w, /NGC4216_crawford.webp 2949w"
            sizes="100vw"
          />
          <source type="image/jpeg" srcSet="/NGC4216_crawford.jpg" sizes="100vw" />
          <img
            src="/NGC4216_crawford.jpg"
            alt="Cosmic Space Background"
            width={2949}
            height={2847}
            className="w-full h-full object-cover object-center"
            aria-hidden="true"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
          />
        </picture>
      </div>

      {/* Existing Background Canvas */}

      
      {isGenerating && (
        <canvas
          ref={bgCanvasRef}
          className="fixed inset-0 w-full h-full pointer-events-none z-[-10]"
          style={{ mixBlendMode: 'screen' }}
        />
      )}
      {isGenerating && (
        <canvas
          ref={fgCanvasRef}
          className="fixed inset-0 w-full h-full pointer-events-none z-[30]"
        />
      )}

      <div className="w-full flex flex-col items-center text-center space-y-2">
        {isReady && isRevealed && selectedCard && (
          <div className="text-lg font-bold text-gray-300">
            Resets in: <MidnightCountdown fallback="--h --m --s"/>
          </div>
        )}

        {isReady && !isRevealed && !selectedCard && (
          <div className="flex w-full flex-col items-center gap-2.5">
          <button
            type="button"
            onClick={triggerCardDraw}
            disabled={isGenerating}
            aria-disabled={isGenerating}
            aria-describedby="lucky-card-reveal-hint"
            className="gold-3d-btn mt-4 flex w-full cursor-pointer touch-manipulation select-none items-center justify-center px-10 py-4 rounded-full font-extrabold text-lg tracking-wide transition-all disabled:cursor-not-allowed disabled:opacity-75 disabled:hover:scale-100 disabled:active:scale-100 relative overflow-hidden group focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 sm:w-auto"
            style={{ minHeight: 56 }}
          >
            <span className="relative z-10 flex items-center justify-center">{!isGenerating && <span className="gold-cta-emoji" aria-hidden="true">♠</span>}{isGenerating && <svg aria-hidden="true" className="animate-spin -ml-1 mr-2 h-5 w-5 text-current inline-block" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>}{isGenerating ? 'Revealing...' : "Reveal Today's Luck"}</span>
          </button>
          <p id="lucky-card-reveal-hint" className="max-w-[19rem] text-sm font-medium text-white/70">
            {isGenerating ? 'Drawing your Lucky Card…' : 'Tap to reveal today’s Lucky Card'}
          </p>
          </div>
        )}
      </div>

      <div
        ref={scope}
        className="w-full flex justify-center pt-6 pb-2 md:pt-16 md:pb-4 flex-shrink-0 relative"
        style={{ perspective: '1200px' }}
      >
        {/* Tier-tinted charging aura while the beams strike. Decorative only. */}
        {isGenerating && selectedCard && (
          <div
            aria-hidden="true"
            data-reveal-charge={tierPresentation.id}
            className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center"
          >
            <motion.div
              className="absolute"
              style={{
                width: 340,
                height: 470,
                left: '50%',
                top: '50%',
                marginLeft: -170,
                marginTop: -235,
                borderRadius: 30,
                background: `radial-gradient(50% 50% at 50% 50%, rgba(${tierPresentation.accentRgb}, 0.34) 0%, rgba(${tierPresentation.accentRgb}, 0.12) 52%, rgba(${tierPresentation.accentRgb}, 0) 80%)`,
                filter: 'blur(20px)',
                willChange: 'opacity, transform',
              }}
              initial={shouldReduceMotion ? false : { opacity: 0.16, scale: 0.94 }}
              animate={shouldReduceMotion ? { opacity: 0.32, scale: 1 } : { opacity: 0.6, scale: 1.05 }}
              transition={resolveMotionTransition(
                { duration: 4.2, ease: 'easeIn' },
                { reducedMotion: shouldReduceMotion },
              )}
            />
          </div>
        )}

        {/* Cinematic reveal stage: light shaft, spotlight, tier halo and rim,
            shockwave, embers and floor shadow. Decorative only: hidden from
            assistive tech and never intercepting pointer events. */}
        {isRevealed && selectedCard && (
          <div
            aria-hidden="true"
            data-reveal-stage={tierPresentation.id}
            className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center"
          >
            <motion.div
              data-reveal-shaft={tierPresentation.id}
              className="absolute"
              style={{
                width: 360,
                height: 620,
                left: '50%',
                top: '50%',
                marginLeft: -180,
                marginTop: -374,
                background: `linear-gradient(180deg, rgba(${tierPresentation.accentRgb}, ${Number((tierPresentation.spotlightOpacity * 0.8).toFixed(3))}) 0%, rgba(${tierPresentation.accentRgb}, 0.1) 46%, rgba(${tierPresentation.accentRgb}, 0) 78%)`,
                clipPath: 'polygon(41% 0%, 59% 0%, 100% 100%, 0% 100%)',
                filter: 'blur(10px)',
              }}
              {...entranceMotion(shouldReduceMotion, { opacity: 0 }, { duration: 0.8 })}
              animate={{ opacity: 1 }}
            />
            <motion.div
              data-reveal-spotlight={tierPresentation.id}
              className="absolute rounded-full"
              style={{
                width: 520,
                height: 520,
                left: '50%',
                top: '50%',
                marginLeft: -260,
                marginTop: -260,
                background: `radial-gradient(circle at 50% 46%, rgba(${tierPresentation.accentRgb}, ${tierPresentation.spotlightOpacity}) 0%, rgba(${tierPresentation.accentRgb}, ${Number((tierPresentation.spotlightOpacity * 0.35).toFixed(3))}) 44%, rgba(${tierPresentation.accentRgb}, 0) 74%)`,
                filter: 'blur(6px)',
              }}
              {...entranceMotion(shouldReduceMotion, { opacity: 0, scale: 0.9 }, { duration: 0.9 })}
              animate={{ opacity: 1, scale: 1 }}
            />
            <motion.div
              data-card-halo={tierPresentation.id}
              className="absolute"
              style={{
                width: 430,
                height: 560,
                left: '50%',
                top: '50%',
                marginLeft: -215,
                marginTop: -280,
                borderRadius: '50%',
                background: `radial-gradient(50% 50% at 50% 50%, rgba(${tierPresentation.accentRgb}, ${tierPresentation.haloOpacity}) 0%, rgba(${tierPresentation.accentRgb}, 0.16) 44%, rgba(${tierPresentation.accentRgb}, 0) 76%)`,
                filter: `blur(${tierPresentation.haloBlur}px)`,
                willChange: 'opacity',
              }}
              {...entranceMotion(shouldReduceMotion, { opacity: 0 }, { duration: tierPresentation.revealDuration })}
              animate={{ opacity: 1 }}
            />
            <motion.div
              className="absolute"
              style={{
                width: 296,
                height: 421,
                left: '50%',
                top: '50%',
                marginLeft: -148,
                marginTop: -210.5,
                borderRadius: 24,
                boxShadow: `0 0 0 1px rgba(${tierPresentation.accentRgb}, ${tierPresentation.rimOpacity}), 0 0 ${tierPresentation.rimBlur}px rgba(${tierPresentation.accentRgb}, ${Number((tierPresentation.rimOpacity * 0.8).toFixed(3))})`,
              }}
              {...entranceMotion(shouldReduceMotion, { opacity: 0 }, { duration: tierPresentation.revealDuration })}
              animate={{ opacity: 1 }}
            />

            {!shouldReduceMotion && (
              <>
                <motion.div
                  data-reveal-shockwave="primary"
                  className="absolute rounded-2xl"
                  style={{
                    width: 288,
                    height: 413,
                    left: '50%',
                    top: '50%',
                    marginLeft: -144,
                    marginTop: -206.5,
                    boxShadow: `0 0 0 1.5px rgba(${tierPresentation.accentRgb}, 0.9), 0 0 34px rgba(${tierPresentation.accentRgb}, 0.5)`,
                  }}
                  initial={{ opacity: 0, scale: 0.86 }}
                  animate={{
                    opacity: [0, tierPresentation.shockwaveOpacity, 0],
                    scale: [0.86, tierPresentation.shockwaveScale, Number((tierPresentation.shockwaveScale * 1.06).toFixed(2))],
                  }}
                  transition={{ duration: 1.05, delay: 0.04, ease: 'easeOut' }}
                />
                <motion.div
                  data-reveal-shockwave="echo"
                  className="absolute rounded-2xl"
                  style={{
                    width: 288,
                    height: 413,
                    left: '50%',
                    top: '50%',
                    marginLeft: -144,
                    marginTop: -206.5,
                    boxShadow: `0 0 0 1px rgba(${tierPresentation.accentRgb}, 0.55)`,
                  }}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{
                    opacity: [0, Number((tierPresentation.shockwaveOpacity * 0.6).toFixed(3)), 0],
                    scale: [0.9, Number((tierPresentation.shockwaveScale * 0.92).toFixed(2)), tierPresentation.shockwaveScale],
                  }}
                  transition={{ duration: 1.25, delay: 0.16, ease: 'easeOut' }}
                />
                {REVEAL_EMBERS.map((ember, index) => (
                  <motion.span
                    key={`ember-${index}`}
                    data-reveal-ember=""
                    className="absolute rounded-full"
                    style={{
                      left: '50%',
                      top: '50%',
                      width: ember.size,
                      height: ember.size,
                      marginLeft: ember.x,
                      marginTop: ember.y,
                      backgroundColor: `rgba(${tierPresentation.accentRgb}, 0.95)`,
                      boxShadow: `0 0 8px rgba(${tierPresentation.accentRgb}, 0.8)`,
                    }}
                    initial={{ opacity: 0, y: 0, scale: 0.6 }}
                    animate={{
                      opacity: [0, tierPresentation.emberOpacity, 0],
                      y: -ember.rise,
                      scale: [0.6, 1, 0.35],
                    }}
                    transition={{ duration: 2.1 + index * 0.12, delay: ember.delay, ease: 'easeOut' }}
                  />
                ))}
              </>
            )}
            <motion.div
              data-reveal-floor={tierPresentation.id}
              className="absolute rounded-[50%]"
              style={{
                width: 300,
                height: 54,
                left: '50%',
                bottom: -14,
                marginLeft: -150,
                background: 'radial-gradient(50% 50% at 50% 50%, rgba(0, 0, 0, 0.62) 0%, rgba(0, 0, 0, 0.26) 48%, rgba(0, 0, 0, 0) 80%)',
                filter: 'blur(6px)',
              }}
              {...entranceMotion(shouldReduceMotion, { opacity: 0, scaleX: 0.82 }, { duration: 0.7 })}
              animate={{ opacity: 1, scaleX: 1 }}
            />
          </div>
        )}

        <motion.div
          ref={cardRef}
          className="card-container relative z-20 w-[280px] h-[405px] cursor-pointer mx-auto flex-shrink-0 [WebkitTapHighlightColor:transparent] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-400 rounded-2xl"
        >
          <div className="relative w-full h-full">
            <div
              ref={cardFlipRef}
              className="w-full h-full relative"
              style={{
                transformStyle: 'preserve-3d',
              }}
            >
              <div
                className="absolute inset-0"
                style={{ backfaceVisibility: 'hidden' }}
              >
                <div
                  className="absolute inset-0 rounded-2xl overflow-hidden shadow-2xl"
                  style={cardPolishFrameStyle}
                >
                  <picture className="absolute inset-0 w-full h-full">
                    <source type="image/avif" srcSet="/IMG_20260728_220305_112042.avif" />
                    <source type="image/webp" srcSet="/IMG_20260728_220305_112042.webp" />
                    <img alt="Card Back Face" className="w-full h-full object-cover rounded-2xl" src="/IMG_20260728_220305_112042.webp" />
                  </picture>
                  <CardFinish tierPresentation={tierPresentation} revealed={false} shouldReduceMotion={shouldReduceMotion} />
                </div>
              </div>

              <div
                ref={cardFrontRef}
                className={`absolute inset-0 rounded-2xl transition-shadow duration-700`}
                style={{
                  backfaceVisibility: 'hidden',
                  transform: 'rotateY(180deg)',
                }}
              >
                <div
                  data-card-frame={preserveCoastToCoastPolish ? 'authored' : 'polish'}
                  className="absolute inset-0 rounded-2xl overflow-hidden shadow-2xl"
                  style={preserveCoastToCoastPolish ? undefined : cardPolishFrameStyle}
                >
                  {selectedCard && selectedCard.image && !imageError ? (
                    <picture className="absolute inset-0 w-full h-full">
                      <source type="image/avif" srcSet={selectedCard.image} />
                      <source type="image/webp" srcSet={selectedCard.image.replace('.avif', '.webp')} />
                      <img alt={selectedCard.title || 'Revealed Card'} className="w-full h-full object-cover rounded-2xl" onError={() => setImageError(true)} src={selectedCard.image.replace('.avif', '.webp')} />
                    </picture>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-center p-4 text-amber-200">
                      Lucky Pick 🍁 Canada.ca
                    </div>
                  )}
                  <CardFinish tierPresentation={tierPresentation} revealed={isRevealed} shouldReduceMotion={shouldReduceMotion} />
                  {isRevealed && (
                    <div
                      aria-hidden="true"
                      data-tier={tierPresentation.id}
                      className="pointer-events-none absolute inset-0"
                      style={{
                        borderRadius: 'inherit',
                        boxShadow: `inset 0 0 0 2px rgba(${tierPresentation.accentRgb}, ${tierPresentation.frameOpacity}), inset 0 0 26px rgba(${tierPresentation.accentRgb}, ${tierPresentation.innerGlow})`,
                      }}
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      <div className="w-full flex items-center justify-center gap-3 pt-6 pb-2 relative z-40 shrink-0">
        <CollectionBinder />
        <IntentPrefetchLink
          href="/"
          className="flex-1 min-w-0 inline-flex items-center justify-center min-h-11 px-4 py-2.5 rounded-xl bg-black/40 backdrop-blur-md border border-white/10 text-white/90 text-sm font-semibold tracking-wide whitespace-nowrap shadow-[0_4px_12px_rgba(0,0,0,0.3)] hover:bg-white/10 hover:border-white/20 hover:text-white active:scale-[0.98] transition-all duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
        >
          Return to Home
        </IntentPrefetchLink>
      </div>

      {isReady && isRevealed && selectedCard && (
        <div className="w-full flex flex-col items-center space-y-4 pt-1 animate-fade-in">
          <motion.div
            data-tier={tierPresentation.id}
            className="flex flex-col items-center gap-1.5 text-center"
            {...entranceMotion(shouldReduceMotion, { opacity: 0, y: 12 }, { duration: 0.55, delay: 0.12 })}
            animate={{ opacity: 1, y: 0 }}
          >
            <span
              className="inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-[0.8rem] font-bold uppercase tracking-[0.22em]"
              style={{
                color: tierPresentation.chipText,
                backgroundColor: `rgba(${tierPresentation.accentRgb}, 0.12)`,
                boxShadow: `inset 0 0 0 1px rgba(${tierPresentation.accentRgb}, 0.45)`,
              }}
            >
              <span style={{ color: tierPresentation.accent }} aria-hidden="true">{tierPresentation.glyph}</span>
              {tierPresentation.label} Tier
            </span>
            <h2 className="text-2xl font-black tracking-tight text-white drop-shadow-lg">{selectedCard.title}</h2>
            <p className="text-[0.8rem] font-semibold uppercase tracking-[0.18em] text-white/50">Series 1 · Added to your collection</p>
          </motion.div>
          <motion.div
            className="w-full p-6 bg-black/40 backdrop-blur-xl rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.4)] border border-white/10 text-center relative overflow-hidden"
            style={{ borderColor: `rgba(${tierPresentation.accentRgb}, 0.3)` }}
            {...entranceMotion(shouldReduceMotion, { opacity: 0, y: 10 }, { duration: 0.5, delay: 0.24 })}
            animate={{ opacity: 1, y: 0 }}
          >
            <p className="text-lg italic text-amber-50/90 font-serif leading-relaxed drop-shadow-md">
              "{selectedCard.quote || 'Your lucky moment awaits.'}"
            </p>
          </motion.div>
          <motion.div
            className="w-full flex justify-center pb-4"
            {...entranceMotion(shouldReduceMotion, { opacity: 0, y: 8 }, { duration: 0.45, delay: 0.34 })}
            animate={{ opacity: 1, y: 0 }}
          >
            <LuckyCardShare card={selectedCard}/>
          </motion.div>
        </div>
      )}
    </div>
  );
}
