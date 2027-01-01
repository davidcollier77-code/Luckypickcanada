'use client';

import { useEffect, useMemo, useRef, useState, useCallback } from 'react';

import IntentPrefetchLink from '../components/IntentPrefetchLink';
import CollectionBinder from './collection-binder';
import { Howl } from 'howler';
import { motion, useAnimate } from 'motion/react';
import {
  LUCKY_CARDS,
  selectWeightedLuckyCard,
  selectRandomQuote,
} from './lucky-card-data';
import { getLuckyCardTierPresentation } from './lucky-card-presentation';
import LuckyCardShare from './lucky-card-share';
import { playButtonClick } from './lib/audio';
import {
  PREPARE_PRIORITY,
  beginActiveExperience,
  prepareExperience,
} from './lib/resource-readiness';
import {
  getCanvas2DContext,
  getGraphicsProfile,
  onVisibilityChange,
  watchContextLoss,
} from './lib/graphics-capabilities';
import {
  entranceMotion,
  resolveMotionTransition,
  useReducedMotionPreference,
  useSequencePhase,
} from './lib/motion';
import { createMotionSequence } from './lib/motion-sequence';
import MidnightCountdown from '../components/midnight-countdown';

const STORAGE_KEY = 'lucky-pick-canada-todays-lucky-moment';

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function readCardMetrics(cardElement) {
  if (!cardElement) return null;
  const rect = cardElement.getBoundingClientRect();
  if (!rect || rect.width <= 0 || rect.height <= 0) return null;
  return {
    cx: rect.left + rect.width / 2,
    cy: rect.top + rect.height / 2,
    w: rect.width,
    h: rect.height,
  };
}

const TIER_HITS = {
  standard: 3,
  premium: 4,
  flagship: 5,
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

// Physical card body for the CSS 3D flip. The two art faces sit on the front
// and back of an 8 px body built from thin edge slices; the slices catch the
// key light as the card turns, so the flip reads as a solid object with real
// thickness. Presentation only: artwork, frames and card data are untouched.
const CARD_THICKNESS_PX = 8;
const CARD_EDGE_SLICES = 7;
const CARD_FACE_BACK_TRANSFORM = `translateZ(${CARD_THICKNESS_PX / 2}px)`;
const CARD_FACE_FRONT_TRANSFORM = `rotateY(180deg) translateZ(${CARD_THICKNESS_PX / 2}px)`;

// Dark metallic side material for the inner body slices. The outer slices stay
// bright tier-tinted foils so the 8 px perimeter catches light, but the core is
// solid metal rather than a lit paper/cream layer.
const CARD_SIDE_METAL = {
  standard: { light: [136, 100, 68], mid: [78, 55, 37], deep: [32, 22, 15] },
  premium: { light: [150, 167, 180], mid: [82, 98, 111], deep: [30, 39, 47] },
  flagship: { light: [178, 137, 62], mid: [105, 76, 29], deep: [38, 26, 8] },
};

// Shared face/body surfaces. Every card gets the same construction; only the
// tier metal changes. The dark base also shows behind a failed card image.
const CARD_METAL_SURFACES = {
  standard: {
    body: 'linear-gradient(135deg, rgb(46, 35, 28) 0%, rgb(24, 18, 15) 52%, rgb(11, 9, 8) 100%)',
    base: 'rgb(20, 15, 12)',
  },
  premium: {
    body: 'linear-gradient(135deg, rgb(42, 53, 62) 0%, rgb(21, 29, 35) 52%, rgb(8, 12, 16) 100%)',
    base: 'rgb(17, 24, 30)',
  },
  flagship: {
    body: 'linear-gradient(135deg, rgb(67, 49, 17) 0%, rgb(32, 23, 8) 52%, rgb(11, 7, 2) 100%)',
    base: 'rgb(26, 18, 6)',
  },
};

// The untouched 512x512 card-back file contains a 309x422 visible card
// ([101,44]-[409,465]). Scale and offset that visible card to fit the 280x405
// body at full width, centred vertically, so no card-back artwork is cropped and
// the narrow top/bottom rails show the shared dark metal body instead of a
// transparent-margin slab.
const CARD_BACK_ART_STYLE = {
  position: 'absolute',
  width: `${((512 / 309) * 100).toFixed(4)}%`,
  maxWidth: 'none',
  height: 'auto',
  left: `${((-101 / 309) * 100).toFixed(4)}%`,
  top: '-7.072%',
};

// Shared finish layers that make the printed metal read as a manufactured
// object: fine brushed grain, recessed/engraved edge shading and a machined rim
// highlight. The sweep and rim layers are animated by the existing one-shot
// Motion sequence on each face.
const CARD_BRUSHED_STYLE = {
  pointerEvents: 'none',
  borderRadius: 'inherit',
  background:
    'repeating-linear-gradient(118deg, rgba(255, 255, 255, 0.055) 0px, rgba(255, 255, 255, 0.055) 1px, rgba(255, 255, 255, 0) 1px, rgba(255, 255, 255, 0) 3px, rgba(0, 0, 0, 0.07) 3px, rgba(0, 0, 0, 0.07) 4px, rgba(0, 0, 0, 0) 4px, rgba(0, 0, 0, 0) 6px)',
  mixBlendMode: 'overlay',
  opacity: 0.7,
};

const CARD_ENGRAVE_STYLE = {
  pointerEvents: 'none',
  borderRadius: 'inherit',
  background:
    'radial-gradient(120% 90% at 18% 8%, rgba(255, 255, 255, 0.10) 0%, rgba(255, 255, 255, 0) 40%), linear-gradient(160deg, rgba(0, 0, 0, 0) 42%, rgba(0, 0, 0, 0.16) 100%)',
  boxShadow:
    'inset 0 0 0 1px rgba(255, 255, 255, 0.16), inset 0 0 0 2px rgba(0, 0, 0, 0.34), inset 0 0 20px rgba(0, 0, 0, 0.24)',
};

const CARD_RIM_LIGHT_STYLE = {
  pointerEvents: 'none',
  borderRadius: 'inherit',
  boxShadow:
    'inset 0 1px 0 rgba(255, 255, 255, 0.42), inset 1px 0 0 rgba(255, 255, 255, 0.2), inset 0 -1px 0 rgba(0, 0, 0, 0.52), inset -1px 0 0 rgba(0, 0, 0, 0.36)',
};

// Shared blue-white electrical palette used by the Canvas passes and the DOM
// plasma gradient, so both lighting layers read one colour source.
const ELECTRIC = {
  deep: [22, 108, 242],
  blue: [14, 165, 233],
  cyan: [78, 196, 255],
  hot: [226, 249, 255],
  white: [255, 255, 255],
};

// DOM plasma gradient stops built from the shared palette. Keep the existing
// stop positions and alphas unchanged so the computed gradient is identical.
const CARD_PLASMA_GRADIENT_STOPS = [
  { rgb: ELECTRIC.hot, alpha: 0.9, position: 0 },
  { rgb: ELECTRIC.cyan, alpha: 0.52, position: 14 },
  { rgb: ELECTRIC.blue, alpha: 0.18, position: 36 },
  { rgb: ELECTRIC.blue, alpha: 0, position: 60 },
];

// Shared overlay presentation styles for the five card lighting layers.
const CARD_LIGHT_OVERLAY_BASE_STYLE = { borderRadius: 'inherit' };
const CARD_LIGHT_OVERLAY_STYLE = {
  ...CARD_LIGHT_OVERLAY_BASE_STYLE,
  mixBlendMode: 'screen',
};

// Shared vertical squash for the elliptical light pools drawn on the floor.
const LIGHT_FLOOR_ELLIPSE_SQUASH = 0.26;

// Shared opacity keyframes and post-flip fade offsets for the lighting overlays.
const CARD_LIGHTING_KEYFRAMES = {
  shade: [0, 0.92, 0.5, 0],
  backPlasma: [0, 0.92, 0.72, 0],
  frontPlasma: [0, 0.9, 0.66, 0],
  molten: [0, 0.82, 1, 0.55, 0],
};
const CARD_LIGHTING_FADE_AFTER_FLIP = {
  backPlasma: 0.9,
  frontPlasma: 0.45,
};

// Capture sites around the live card perimeter, clockwise from the top-left
// corner. Progressive hits latch them in order and the final grip owns all 12;
// their coordinates are normalized so hooks follow position, scale and the
// projected width of the 3D flip.
const PLASMA_CAPTURE_SITES = [
  { u: 0.07, v: 0.035, corner: true },
  { u: 0.3, v: 0.012, corner: false },
  { u: 0.7, v: 0.012, corner: false },
  { u: 0.93, v: 0.035, corner: true },
  { u: 0.992, v: 0.27, corner: false },
  { u: 0.992, v: 0.68, corner: false },
  { u: 0.93, v: 0.965, corner: true },
  { u: 0.7, v: 0.992, corner: false },
  { u: 0.3, v: 0.992, corner: false },
  { u: 0.07, v: 0.965, corner: true },
  { u: 0.008, v: 0.68, corner: false },
  { u: 0.008, v: 0.27, corner: false },
];
const PLASMA_CAPTURE_CORNER_SITES = PLASMA_CAPTURE_SITES.filter(
  (site) => site.corner,
);
// Short post-flip handoff window before the unchanged molten aftermath owns the stage.
const PLASMA_CAPTURE_RELEASE_SECONDS = 0.55;

// The flip rotates the inner face container, not the outer card box, so the
// foreground rim follows the projected width of the turning card body.
function readProjectedCardWidth(cardWidth, flipElement) {
  if (!flipElement) return cardWidth;
  const transform = getComputedStyle(flipElement).transform;
  const matrix = transform.match(/^matrix(?:3d)?\(([^)]+)\)$/);
  if (!matrix) return cardWidth;
  const m11 = Number.parseFloat(matrix[1].split(',')[0]);
  if (!Number.isFinite(m11)) return cardWidth;
  return Math.max(CARD_THICKNESS_PX, cardWidth * Math.min(1, Math.abs(m11)));
}

// Knock-back direction for a beam fired from a screen corner: the card is
// pushed away from that corner. Origin -1 is left/top, 1 is right/bottom.
function getBeamKnockDirection(hitIndex) {
  const originX = hitIndex % 2 === 0 ? -1 : 1;
  const originY = hitIndex % 3 === 0 ? -1 : hitIndex % 3 === 1 ? 1 : 0;
  return { knockX: -originX, knockY: -originY };
}

// Returns the real final-beam corner for a tier so card lighting, impact
// kick-back and the back/front gradient angles all aim from the same side.
function getBeamLightDirection(tier) {
  const hits = Object.hasOwn(TIER_HITS, tier) ? TIER_HITS[tier] : 3;
  const finalIndex = Math.max(0, hits - 1);
  const { knockX, knockY } = getBeamKnockDirection(finalIndex);
  const angle = ((Math.atan2(knockX, -knockY) * 180) / Math.PI + 360) % 360;
  return {
    originX: -knockX,
    originY: -knockY,
    knockX,
    knockY,
    angle,
    // The front face's own rotateY(180deg) and the container's final
    // rotateY(180deg) cancel, so the revealed front is not mirrored and uses
    // the same screen-space beam angle as the back.
    frontAngle: angle,
  };
}

// Blue-white plasma wash used on both faces during the final charge and flip.
// Stops come from the shared palette and match the previous gradient text.
function getCardPlasmaLightStyles(beamLight) {
  const stops = CARD_PLASMA_GRADIENT_STOPS.map(
    ({ rgb, alpha, position }) =>
      `rgba(${rgb.join(', ')}, ${alpha}) ${position}%`,
  ).join(', ');
  const gradient = (angle) =>
    `linear-gradient(${angle.toFixed(1)}deg, ${stops})`;
  return {
    back: gradient(beamLight.angle),
    front: gradient(beamLight.frontAngle),
  };
}

// One layer of the card body. Outer slices are tier-tinted foil rims; inner
// slices are dark brushed metal, lit from the top-left key light with a narrow
// machined highlight so the edge reads as solid metal during the flip.
function getCardEdgeSliceStyle(index, accentRgb, tierId = 'standard') {
  const last = CARD_EDGE_SLICES - 1;
  // Keep the slices 0.6 px clear of the art faces so they never share a plane.
  const sliceDepth = CARD_THICKNESS_PX / 2 - 0.6;
  const z = -sliceDepth + (sliceDepth * 2 * index) / last;
  const isRim = index === 0 || index === last;
  const shade = 0.86 + 0.14 * (Math.abs(index - last / 2) / (last / 2));
  const side = Object.hasOwn(CARD_SIDE_METAL, tierId)
    ? CARD_SIDE_METAL[tierId]
    : CARD_SIDE_METAL.standard;
  if (isRim) {
    const rimLight =
      index === last ? 'rgba(255, 255, 255, 0.94)' : 'rgba(255, 255, 255, 0.5)';
    return {
      transform: `translateZ(${z.toFixed(2)}px)`,
      background: `linear-gradient(180deg, ${rimLight} 0%, rgba(${accentRgb}, 0.96) 20%, rgba(${accentRgb}, 0.7) 54%, rgb(${side.deep.join(', ')}) 100%)`,
      boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.16)',
    };
  }
  const lift = 1 - shade;
  const topLight = side.mid.map((value, channel) =>
    Math.round(value + (side.light[channel] - value) * 0.55 + lift * 80),
  );
  const midTone = side.mid.map((value) =>
    Math.max(0, Math.round(value - 8 + lift * 30)),
  );
  const lowTone = side.deep.map((value) => Math.round(value * 1.1 + lift * 40));
  const deepTone = side.deep.map((value) => Math.round(value * 0.55));
  return {
    transform: `translateZ(${z.toFixed(2)}px)`,
    // The brushed grain is the top background layer; its transparent gaps let
    // the opaque tier-metal gradient below show through.
    background: `repeating-linear-gradient(180deg, rgba(255, 255, 255, 0.07) 0px, rgba(255, 255, 255, 0.07) 1px, rgba(0, 0, 0, 0.14) 1px, rgba(0, 0, 0, 0.14) 3px), linear-gradient(180deg, rgb(${topLight.join(', ')}) 0%, rgb(${midTone.join(', ')}) 26%, rgb(${side.deep.join(', ')}) 66%, rgb(${lowTone.join(', ')}) 88%, rgb(${deepTone.join(', ')}) 100%)`,
    boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.05)',
  };
}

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
function CardFinish({
  tierPresentation,
  revealed,
  shouldReduceMotion,
  face = 'front',
  beamAngle = 0,
  metalSweepRef,
  metalRimRef,
}) {
  const accent = tierPresentation.accentRgb;
  const beamGradientAngle = (beamAngle + 180).toFixed(1);

  return (
    <div
      aria-hidden="true"
      data-card-finish={tierPresentation.id}
      data-card-finish-state={revealed ? 'revealed' : 'idle'}
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ borderRadius: 'inherit' }}
    >
      <div
        data-card-finish-layer="gloss"
        className="absolute inset-0"
        style={CARD_GLOSS_STYLE}
      />
      <div
        data-card-finish-layer="specular"
        className="absolute inset-0"
        style={CARD_SPECULAR_STYLE}
      />
      <div
        data-card-finish-layer="bevel"
        className="absolute inset-0"
        style={CARD_BEVEL_STYLE}
      />
      <div
        data-card-finish-layer="brushed"
        className="absolute inset-0"
        style={CARD_BRUSHED_STYLE}
      />
      <div
        data-card-finish-layer="engrave"
        className="absolute inset-0"
        style={CARD_ENGRAVE_STYLE}
      />
      <div
        data-card-finish-layer="rim-light"
        className="absolute inset-0"
        style={{
          ...CARD_RIM_LIGHT_STYLE,
          background: `linear-gradient(${beamGradientAngle}deg, rgba(${accent}, 0) 26%, rgba(${accent}, 0.16) 41%, rgba(255, 255, 255, 0.36) 49%, rgba(${accent}, 0.18) 57%, rgba(${accent}, 0) 72%)`,
          mixBlendMode: 'screen',
          opacity: 0.58,
        }}
      />

      {revealed && (
        <motion.div
          data-card-finish-layer="tier-bloom"
          className="absolute inset-0"
          style={{
            borderRadius: 'inherit',
            background: `radial-gradient(92% 128% at 50% 106%, rgba(${accent}, ${tierPresentation.glossOpacity}) 0%, rgba(${accent}, ${Number((tierPresentation.glossOpacity * 0.4).toFixed(3))}) 44%, rgba(${accent}, 0) 68%)`,
          }}
          {...entranceMotion(
            shouldReduceMotion,
            { opacity: 0 },
            {
              duration: Number(
                (tierPresentation.revealDuration * 1.2).toFixed(2),
              ),
            },
          )}
          animate={{ opacity: 1 }}
        />
      )}

      {revealed && !shouldReduceMotion && (
        <motion.div
          data-card-finish-layer="glint"
          className="absolute -inset-y-6 w-1/2"
          style={{
            left: '-40%',
            background: `linear-gradient(104deg, rgba(255, 255, 255, 0) 0%, rgba(${accent}, 0.2) 30%, rgba(255, 255, 255, 0.46) 46%, rgba(${accent}, 0.22) 56%, rgba(255, 255, 255, 0) 82%)`,
            filter: 'blur(1px)',
            willChange: 'transform, opacity',
          }}
          initial={{ x: '-20%', opacity: 0 }}
          animate={{ x: '280%', opacity: [0, 0.9, 0.85, 0] }}
          transition={{
            duration: tierPresentation.sweepDuration,
            delay: 0.1,
            ease: 'easeInOut',
          }}
        />
      )}

      {/* Orientation-reactive metallic reflection for each face. The one-shot
          reveal sequence moves x/opacity with the flip; at rest it is clear. */}
      <div
        ref={metalSweepRef}
        data-card-finish-layer="metal-sweep"
        data-card-metal-face={face}
        className="pointer-events-none absolute -inset-y-6 left-[-70%] w-[58%]"
        style={{
          background: `linear-gradient(104deg, rgba(255, 255, 255, 0) 0%, rgba(${accent}, 0.18) 24%, rgba(255, 255, 255, 0.54) 48%, rgba(${accent}, 0.22) 64%, rgba(255, 255, 255, 0) 100%)`,
          filter: 'blur(1.5px)',
          mixBlendMode: 'screen',
          opacity: 0,
          transform: 'translateX(0%)',
          willChange: 'transform, opacity',
        }}
      />
      <div
        ref={metalRimRef}
        data-card-finish-layer="metal-rim"
        data-card-metal-face={face}
        className="absolute inset-0"
        style={{
          pointerEvents: 'none',
          borderRadius: 'inherit',
          background: `linear-gradient(${beamGradientAngle}deg, rgba(${accent}, 0) 22%, rgba(${accent}, 0.32) 39%, rgba(255, 255, 255, 0.8) 49%, rgba(${accent}, 0.36) 57%, rgba(${accent}, 0) 74%)`,
          boxShadow: `inset 0 0 0 1px rgba(255, 255, 255, 0.38), inset 0 0 14px rgba(${accent}, 0.24)`,
          mixBlendMode: 'screen',
          opacity: 0,
        }}
      />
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
  const targetRevealPhase = deriveRevealMotionPhase({
    isGenerating,
    isRevealed,
    isReady,
  });

  useEffect(() => {
    motionSequence.enter(targetRevealPhase);
  }, [motionSequence, targetRevealPhase]);

  const motionSequenceDisposePendingRef = useRef(false);

  // Defer disposal by a microtask so React Strict Mode's setup -> cleanup ->
  // setup probe cannot dispose the sequence the remounted component still uses.
  // A real unmount has no re-setup and disposes as soon as the microtask runs.
  useEffect(() => {
    motionSequenceDisposePendingRef.current = false;
    return () => {
      motionSequenceDisposePendingRef.current = true;
      queueMicrotask(() => {
        if (motionSequenceDisposePendingRef.current) {
          motionSequenceDisposePendingRef.current = false;
          motionSequence.dispose();
        }
      });
    };
  }, [motionSequence]);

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
  const cardShadowRef = useRef(null);
  const cardCoreShadowRef = useRef(null);
  const backShadeRef = useRef(null);
  const frontShadeRef = useRef(null);
  const backPlasmaRef = useRef(null);
  const plasmaLightRef = useRef(null);
  const moltenLightRef = useRef(null);
  const backMetalSweepRef = useRef(null);
  const frontMetalSweepRef = useRef(null);
  const backMetalRimRef = useRef(null);
  const frontMetalRimRef = useRef(null);

  const bgCanvasRef = useRef(null);
  const fgCanvasRef = useRef(null);
  const rafRef = useRef(null);
  const rafStartTimeRef = useRef(0);
  const activeTierRef = useRef('standard');
  const isRevealedRef = useRef(false);
  const activeCardRef = useRef(null);
  const cardMetricsRef = useRef({ cx: 140, cy: 202.5, w: 280, h: 405 });
  const fallbackTimerRef = useRef(null);
  const revealTimerRef = useRef(null);
  const failureTimerRef = useRef(null);
  const revealFailureRef = useRef(false);
  const completedTransactionRef = useRef(0);
  const revealDeadlineAtRef = useRef(0);
  const completionDeadlineAtRef = useRef(0);

  const particlesRef = useRef([]);

  const audioRefs = useRef({
    beamApproach: null,
    beamEnergy: null,
    beamImpact: null,
    finalLockOn: null,
    finalDischarge: null,
    revealSnap: null,
    electricalArc: null,
  });

  const standardAudioRefs = useRef({
    beamShot: null,
    finalBeam: null,
    beamImpact: null,
    finalLock: null,
    finalDischarge: null,
    revealSnap: null,
    electricalArc: null,
    cardShake: null,
    plasmaCharge: null,
  });

  const audioTimersRef = useRef([]);

  const audioCtxRef = useRef(null);
  const audioBuffersRef = useRef({});
  const rawAudioDataRef = useRef({});
  const webAudioNodesRef = useRef([]);
  const webAudioOriginRef = useRef(0);
  const revealIntentPreparationRef = useRef(null);
  const audioObjectUrlsRef = useRef([]);
  const audioDisposedRef = useRef(false);

  // Creates the standard-tier Howl instances. They receive the already fetched
  // bytes through object URLs, so Howler's own preload never asks the network for
  // a cue this effect just downloaded. The authored volumes are unchanged.
  const createStandardHowls = useCallback((sources) => {
    standardAudioRefs.current.beamShot = new Howl({
      src: [sources.beamShot],
      volume: 0.46,
      preload: true,
    });
    standardAudioRefs.current.finalBeam = new Howl({
      src: [sources.finalBeam],
      volume: 0.62,
      preload: true,
    });
    standardAudioRefs.current.beamImpact = new Howl({
      src: [sources.beamImpact],
      volume: 0.7,
      preload: true,
    });
    standardAudioRefs.current.finalLock = new Howl({
      src: [sources.finalLock],
      volume: 0.74,
      preload: true,
    });
    standardAudioRefs.current.finalDischarge = new Howl({
      src: [sources.finalDischarge],
      volume: 0.78,
      preload: true,
    });
    standardAudioRefs.current.revealSnap = new Howl({
      src: [sources.revealSnap],
      volume: 0.28,
      preload: true,
    });
    standardAudioRefs.current.electricalArc = new Howl({
      src: [sources.electricalArc],
      volume: 0.18,
      preload: true,
    });
    standardAudioRefs.current.cardShake = new Howl({
      src: [sources.cardShake],
      volume: 0.15,
      preload: true,
    });
    standardAudioRefs.current.plasmaCharge = new Howl({
      src: [sources.plasmaCharge],
      volume: 0.46,
      preload: true,
    });
  }, []);

  // First pointer or keyboard intent prepares both the standard-tier bytes and
  // the shared reveal cue resources. No file, source URL, Howler option, volume
  // or playback sequence changes; the request simply moves off route arrival.
  const prepareRevealAudio = useCallback(() => {
    if (revealIntentPreparationRef.current) {
      return revealIntentPreparationRef.current;
    }

    audioDisposedRef.current = false;
    const audioSources = {
      beamShot: '/sounds/standard_beam_shot.mp3',
      finalBeam: '/sounds/standard_final_beam.mp3',
      beamImpact: '/sounds/standard_beam_impact.mp3',
      finalLock: '/sounds/standard_final_lock.mp3',
      finalDischarge: '/sounds/standard_final_discharge.mp3',
      revealSnap: '/sounds/standard_reveal_snap.mp3',
      electricalArc: '/sounds/standard_electrical_arc.mp3',
      cardShake: '/sounds/standard_card_shake.mp3',
      plasmaCharge: '/sounds/lucky-card-plasma-charge.mp3',
    };

    // Legacy reveal assets are retained only as a compatibility fallback for
    // unexpected tier states. Their original recordings and volumes are kept.
    audioRefs.current.beamApproach = new Howl({
      src: ['/sounds/mixkit-cinematic-whoosh.mp3'],
      volume: 0.42,
      preload: true,
    });
    audioRefs.current.beamEnergy = new Howl({
      src: ['/sounds/beam_energy.mp3'],
      volume: 0.2,
      preload: true,
    });
    audioRefs.current.beamImpact = new Howl({
      src: ['/sounds/beam_impact.mp3'],
      volume: 0.8,
      preload: true,
    });
    audioRefs.current.finalLockOn = new Howl({
      src: ['/sounds/final_lock_on.mp3'],
      volume: 0.86,
      preload: true,
    });
    audioRefs.current.finalDischarge = new Howl({
      src: ['/sounds/final_discharge.mp3'],
      volume: 0.9,
      preload: true,
    });
    audioRefs.current.revealSnap = new Howl({
      src: ['/sounds/reveal_snap.mp3'],
      volume: 0.52,
      preload: true,
    });
    audioRefs.current.electricalArc = new Howl({
      src: ['/sounds/electrical_arc.mp3'],
      volume: 0.28,
      preload: true,
    });

    // Fetch each standard-tier cue exactly once. The Web Audio path decodes
    // these buffers and Howler receives the same bytes as blob URLs, so one
    // scripted reveal still makes only one request for each authored file.
    const standardPreload = Promise.all(
      Object.entries(audioSources).map(async ([key, url]) => {
        const response = await fetch(url);
        if (!response.ok) {
          throw new Error(`HTTP ${response.status} while loading ${url}`);
        }
        const arrayBuffer = await response.arrayBuffer();
        rawAudioDataRef.current[key] = arrayBuffer;
        return [key, arrayBuffer];
      }),
    )
      .then((entries) => {
        if (audioDisposedRef.current || !isMountedRef.current) return false;
        const blobSources = {};
        entries.forEach(([key, arrayBuffer]) => {
          const objectUrl = URL.createObjectURL(
            new Blob([arrayBuffer], { type: 'audio/mpeg' }),
          );
          audioObjectUrlsRef.current.push(objectUrl);
          blobSources[key] = objectUrl;
        });
        createStandardHowls(blobSources);
        return true;
      })
      .catch((err) => {
        console.error('Standard reveal audio preload failed:', err);
        // A blocked fetch must not silence the tier: Howler still has the
        // authored URLs and the premium set remains the final fallback.
        if (!audioDisposedRef.current && isMountedRef.current) {
          createStandardHowls(audioSources);
        }
        return false;
      });

    const sharedAudioPreparation = prepareExperience('reveal', {
      priority: PREPARE_PRIORITY.CRITICAL,
      trigger: 'entry:reveal-intent',
    }).catch((error) => {
      console.warn('Shared reveal audio preparation failed:', error);
      return null;
    });
    const preparation = Promise.all([
      standardPreload,
      sharedAudioPreparation,
    ]).then(([standardAudioReady]) => standardAudioReady);
    revealIntentPreparationRef.current = preparation;
    return preparation;
  }, [createStandardHowls]);

  useEffect(() => {
    return () => {
      audioDisposedRef.current = true;
      revealIntentPreparationRef.current = null;
      audioObjectUrlsRef.current.forEach((objectUrl) =>
        URL.revokeObjectURL(objectUrl),
      );
      audioObjectUrlsRef.current = [];

      Object.values(audioRefs.current).forEach((sound) => {
        if (sound) {
          sound.stop();
          sound.unload();
        }
      });
      Object.values(standardAudioRefs.current).forEach((sound) => {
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
          const card = LUCKY_CARDS.find((c) => c.id === parsed.cardId);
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
    rafRef.current = null;
    if (animationControlsRef.current) animationControlsRef.current.stop();
    if (fallbackTimerRef.current) clearTimeout(fallbackTimerRef.current);
    fallbackTimerRef.current = null;
    if (revealTimerRef.current) clearTimeout(revealTimerRef.current);
    revealTimerRef.current = null;
    if (failureTimerRef.current) clearTimeout(failureTimerRef.current);
    failureTimerRef.current = null;
    activeTimeoutsRef.current.forEach(clearTimeout);
    activeTimeoutsRef.current = [];

    audioTimersRef.current.forEach(clearTimeout);
    audioTimersRef.current = [];
    Object.values(audioRefs.current).forEach((sound) => {
      if (sound) sound.stop();
    });
    Object.values(standardAudioRefs.current).forEach((sound) => {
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
    isMountedRef.current = true;
    return () => {
      isGeneratingRef.current = false;
      audioTransactionIdRef.current += 1;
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

  const executeRevealState = useCallback(
    (transactionId = audioTransactionIdRef.current) => {
      if (!isMountedRef.current) return false;
      if (transactionId !== audioTransactionIdRef.current) return false;
      if (completedTransactionRef.current === transactionId) return false;
      if (isRevealedRef.current) return false;

      isRevealedRef.current = true;
      setIsRevealed(true);

      if (revealTimerRef.current) {
        clearTimeout(revealTimerRef.current);
        revealTimerRef.current = null;
      }

      if (activeCardRef.current && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
              cardId: activeCardRef.current.id,
              quote: activeCardRef.current.quote,
              revealDate: localDateKey(),
            }),
          );

          // Also update the unlockedCards collection
          const storedCollection = window.localStorage.getItem('unlockedCards');
          let collection = [];
          if (storedCollection) {
            const parsedCollection = JSON.parse(storedCollection);
            collection = Array.isArray(parsedCollection)
              ? parsedCollection
              : [];
          }
          if (!collection.includes(activeCardRef.current.id)) {
            collection.push(activeCardRef.current.id);
            window.localStorage.setItem(
              'unlockedCards',
              JSON.stringify(collection),
            );
            window.dispatchEvent(new Event('unlockedCardsUpdated'));
          }
        } catch (e) {}
      }

      if (cardFrontRef.current) {
        cardFrontRef.current.style.maskImage = 'none';
        cardFrontRef.current.style.webkitMaskImage = 'none';
      }

      // If the visual flip never ran (reduced motion or a rendering failure before
      // or during the flip), make sure the revealed front is what the visitor sees.
      if (
        cardFlipRef.current &&
        (!animationControlsRef.current ||
          revealFailureRef.current ||
          shouldReduceMotion)
      ) {
        cardFlipRef.current.style.transform = 'rotateY(180deg)';
      }

      return true;
    },
    [shouldReduceMotion],
  );

  const finishReveal = useCallback(
    (transactionId = audioTransactionIdRef.current) => {
      if (!isMountedRef.current) return false;
      if (transactionId !== audioTransactionIdRef.current) return false;
      if (completedTransactionRef.current === transactionId) return false;

      if (!isRevealedRef.current) {
        executeRevealState(transactionId);
      }

      completedTransactionRef.current = transactionId;
      revealFailureRef.current = false;

      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (revealTimerRef.current) {
        clearTimeout(revealTimerRef.current);
        revealTimerRef.current = null;
      }
      if (fallbackTimerRef.current) {
        clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
      if (failureTimerRef.current) {
        clearTimeout(failureTimerRef.current);
        failureTimerRef.current = null;
      }
      activeTimeoutsRef.current.forEach(clearTimeout);
      activeTimeoutsRef.current = [];

      isGeneratingRef.current = false;
      setIsGenerating(false);
      return true;
    },
    [executeRevealState],
  );

  const handleRevealFailure = useCallback(
    (transactionId, error) => {
      if (!isMountedRef.current) return;
      if (transactionId !== audioTransactionIdRef.current) return;
      if (completedTransactionRef.current === transactionId) return;

      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      revealFailureRef.current = true;
      if (error) {
        console.warn(
          'Lucky Card reveal canvas failed; falling back to the static reveal.',
          error,
        );
      }

      if (isRevealedRef.current) {
        finishReveal(transactionId);
        return;
      }

      if (failureTimerRef.current) return;
      if (revealTimerRef.current) {
        clearTimeout(revealTimerRef.current);
        revealTimerRef.current = null;
      }
      if (fallbackTimerRef.current) {
        clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }

      const remaining = Math.max(
        0,
        revealDeadlineAtRef.current - performance.now(),
      );
      failureTimerRef.current = setTimeout(() => {
        failureTimerRef.current = null;
        if (
          !isMountedRef.current ||
          transactionId !== audioTransactionIdRef.current
        )
          return;
        executeRevealState(transactionId);
        finishReveal(transactionId);
      }, remaining);
    },
    [executeRevealState, finishReveal],
  );

  const reconcileRevealDeadlines = useCallback(() => {
    const transactionId = audioTransactionIdRef.current;
    if (!isMountedRef.current || !isGeneratingRef.current) return;
    if (completedTransactionRef.current === transactionId) return;
    const now = performance.now();
    if (!isRevealedRef.current && now >= revealDeadlineAtRef.current) {
      executeRevealState(transactionId);
    }
    if (now >= completionDeadlineAtRef.current) {
      finishReveal(transactionId);
    }
  }, [executeRevealState, finishReveal]);

  // A lost 2D context must not leave the loop running against an invalid canvas.
  // Both passes fail open through the same transaction-guarded completion path,
  // while the CSS/Framer reveal continues independently.
  useEffect(() => {
    if (!isGenerating) return undefined;
    const cleanups = [];
    [bgCanvasRef.current, fgCanvasRef.current].forEach((canvas) => {
      if (!canvas) return;
      cleanups.push(
        watchContextLoss(canvas, {
          onLost: () => handleRevealFailure(audioTransactionIdRef.current),
        }),
      );
    });
    return () => cleanups.forEach((cleanup) => cleanup());
  }, [isGenerating, handleRevealFailure]);

  useEffect(() => {
    if (!isGenerating) return undefined;
    return onVisibilityChange((visible) => {
      if (visible) reconcileRevealDeadlines();
    });
  }, [isGenerating, reconcileRevealDeadlines]);

  const TIER_METAL = {
    standard: {
      base: [198, 120, 62],
      mid: [226, 158, 90],
      hot: [255, 221, 176],
      deep: [88, 42, 18],
      shadow: [28, 12, 5],
    },
    premium: {
      base: [190, 196, 202],
      mid: [222, 228, 234],
      hot: [248, 251, 255],
      deep: [62, 68, 76],
      shadow: [14, 16, 20],
    },
    flagship: {
      base: [238, 166, 50],
      mid: [252, 198, 82],
      hot: [255, 242, 188],
      deep: [104, 54, 8],
      shadow: [30, 14, 2],
    },
  };
  const rgbaRgb = (rgb, alpha = 1) =>
    `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${Math.max(0, Math.min(1, alpha))})`;
  const clampAlpha = (value) => Math.max(0, Math.min(1, value));
  const mixRgb = (from, to, amount) => {
    const t = clampAlpha(amount);
    return [
      Math.round(from[0] + (to[0] - from[0]) * t),
      Math.round(from[1] + (to[1] - from[1]) * t),
      Math.round(from[2] + (to[2] - from[2]) * t),
    ];
  };
  const hash01 = (value) => {
    const raw = Math.sin(value * 12.9898 + 78.233) * 43758.5453;
    return raw - Math.floor(raw);
  };

  // Jagged lightning path; phase changes every frame to read as flickering plasma.
  const makeBoltPoints = ({
    startX,
    startY,
    endX,
    endY,
    segments = 10,
    jitter = 16,
    phase = 0,
    seed = 0,
    bow = 0,
  }) => {
    const dx = endX - startX;
    const dy = endY - startY;
    const length = Math.hypot(dx, dy) || 1;
    const nx = -dy / length;
    const ny = dx / length;
    const points = [{ x: startX, y: startY }];
    for (let i = 1; i < segments; i += 1) {
      const q = i / segments;
      const envelope = Math.sin(Math.PI * q);
      const alternating = i % 2 === 0 ? 1 : -1;
      const pulse =
        0.42 + 0.58 * Math.abs(Math.sin(phase + i * 1.73 + seed * 0.71));
      const wobble = Math.sin(phase * 0.55 + i * 2.91 + seed) * 0.34;
      const displacement =
        (alternating * pulse * 0.72 + wobble) * jitter * envelope;
      points.push({
        x: startX + dx * q + nx * (displacement + bow * envelope),
        y: startY + dy * q + ny * (displacement + bow * envelope),
      });
    }
    points.push({ x: endX, y: endY });
    return points;
  };

  const makeEllipseCurrentPoints = ({
    cx,
    cy,
    rx,
    ry,
    rotation,
    startAngle,
    endAngle,
    segments,
    jitter,
    phase,
    seed,
  }) => {
    const points = [];
    const cosR = Math.cos(rotation);
    const sinR = Math.sin(rotation);
    for (let i = 0; i <= segments; i += 1) {
      const q = i / segments;
      const angle = startAngle + (endAngle - startAngle) * q;
      const envelope = Math.sin(Math.PI * Math.min(1, Math.max(0, q)));
      const spiky = Math.abs(Math.sin(phase + i * 1.41 + seed)) * 0.75 + 0.25;
      const signed = i % 2 === 0 ? 1 : -0.82;
      const radial = (rx + signed * spiky * jitter * envelope) * (ry / rx);
      const baseRx = rx + signed * spiky * jitter * envelope;
      const baseRy = ry + signed * spiky * jitter * envelope;
      const localX = Math.cos(angle) * baseRx;
      const localY = Math.sin(angle) * baseRy;
      points.push({
        x: cx + localX * cosR - localY * sinR,
        y: cy + localX * sinR + localY * cosR,
        front: Math.sin(angle) >= 0,
        angle,
        radial,
      });
    }
    return points;
  };

  // Real lightning channels narrow toward their tips and carry a hot filament
  // inside a wider body. Each stroke is filled as a variable-width ribbon with
  // layered additive passes instead of constant-width round strokes.
  const strokeElectricalPoints = (ctx, points, width, alpha, options = {}) => {
    if (!ctx || points.length < 2 || alpha <= 0.01 || width <= 0) return;
    const composite = options.composite ?? 'screen';
    const a = clampAlpha(alpha);
    const taperEnd = options.taper ?? 0.6;
    const pinchSeed = options.pinchSeed ?? 0;
    const lastIndex = points.length - 1;
    const shape = points.map((_, index) => {
      const q = lastIndex > 0 ? index / lastIndex : 0;
      const taper = 1 - taperEnd * smoothstep(0.12, 1, q);
      const pinch =
        1 - 0.14 * Math.abs(Math.sin(q * Math.PI * 2.6 + pinchSeed));
      return Math.max(0.2, taper * pinch);
    });
    ctx.save();
    ctx.globalCompositeOperation = composite;
    const pass = (scale, color, passAlpha) => {
      if (passAlpha <= 0.008) return;
      ctx.fillStyle = rgbaRgb(color, clampAlpha(passAlpha));
      traceVariableRibbon(
        ctx,
        points,
        shape.map((factor) => Math.max(0.3, factor * width * scale)),
      );
      ctx.fill();
    };
    pass(5.4, ELECTRIC.deep, a * 0.14);
    pass(3.0, ELECTRIC.blue, a * 0.3);
    pass(1.42, ELECTRIC.cyan, a * 0.78);
    pass(0.64, ELECTRIC.hot, a * 0.92);
    if (options.hotCore !== false) pass(0.27, ELECTRIC.white, a);
    ctx.restore();
  };

  const strokeElectricalCurrents = (
    bgCtx,
    fgCtx,
    points,
    width,
    alpha,
    options = {},
  ) => {
    if (!points.length) return;
    const frontScale = options.frontScale ?? 1;
    let chunk = [];
    let chunkFront = points[0].front;
    const flush = () => {
      if (chunk.length >= 2) {
        const ctx = chunkFront ? fgCtx || bgCtx : bgCtx || fgCtx;
        strokeElectricalPoints(
          ctx,
          chunk,
          width,
          alpha * (chunkFront ? frontScale : 0.82),
          {
            hotCore: chunkFront,
          },
        );
      }
      chunk = [];
    };
    points.forEach((point) => {
      if (point.front !== chunkFront && chunk.length) {
        const previous = chunk[chunk.length - 1];
        flush();
        chunk.push(previous);
        chunkFront = point.front;
      }
      chunk.push(point);
    });
    flush();
  };

  const drawContactFlare = (ctx, x, y, radius, alpha, rays, seed, time) => {
    if (!ctx || alpha <= 0.01) return;
    const boundedRadius = Math.max(4, Math.min(150, radius));
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const flare = ctx.createRadialGradient(x, y, 0, x, y, boundedRadius);
    flare.addColorStop(0, rgbaRgb(ELECTRIC.white, clampAlpha(alpha)));
    flare.addColorStop(0.16, rgbaRgb(ELECTRIC.hot, clampAlpha(alpha * 0.88)));
    flare.addColorStop(0.42, rgbaRgb(ELECTRIC.cyan, clampAlpha(alpha * 0.42)));
    flare.addColorStop(0.72, rgbaRgb(ELECTRIC.blue, clampAlpha(alpha * 0.16)));
    flare.addColorStop(1, rgbaRgb(ELECTRIC.blue, 0));
    ctx.fillStyle = flare;
    ctx.fillRect(
      Math.floor(x - boundedRadius),
      Math.floor(y - boundedRadius),
      Math.ceil(boundedRadius * 2),
      Math.ceil(boundedRadius * 2),
    );

    for (let i = 0; i < rays; i += 1) {
      const angle =
        (i / rays) * Math.PI * 2 +
        seed * 0.37 +
        Math.sin(i * 4.7 + seed) * 0.28;
      const flick =
        0.55 + 0.45 * Math.abs(Math.sin(time * 46 + i * 1.93 + seed));
      const inner = boundedRadius * 0.08;
      const outer =
        boundedRadius * (0.62 + 0.5 * flick) * (i % 3 === 0 ? 1 : 0.68);
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(angle) * inner, y + Math.sin(angle) * inner);
      ctx.lineTo(x + Math.cos(angle) * outer, y + Math.sin(angle) * outer);
      ctx.lineWidth = i % 4 === 0 ? 2.2 : 1.25;
      ctx.strokeStyle =
        i % 2 === 0
          ? rgbaRgb(ELECTRIC.white, alpha * 0.92)
          : rgbaRgb(ELECTRIC.hot, alpha * 0.82);
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    ctx.restore();
  };

  const drawElectricalStrike = ({
    bgCtx,
    fgCtx,
    originX,
    originY,
    targetX,
    targetY,
    radius,
    radiusY: radiusYOverride = null,
    minRadius = 40,
    contactX: contactOverrideX = null,
    contactY: contactOverrideY = null,
    wrapProgress = 0,
    width = 10,
    alpha = 1,
    intensity = 1,
    isSecondary = false,
    timestamp = 0,
    hitLocalTime = 0,
    seed = 0,
  }) => {
    const material = particlesRef.current || {};
    const profileScale = material.profileScale ?? 1;
    const detail = profileScale < 0.9 ? 0.72 : 1;
    const time =
      ((timestamp || 0) - (rafStartTimeRef.current || timestamp || 0)) / 1000;
    const flicker = 0.8 + 0.2 * Math.abs(Math.sin(time * 43 + seed * 1.7));
    const baseAlpha = clampAlpha(alpha);
    const power = Math.max(0.8, intensity);
    const mainCtx = fgCtx || bgCtx;
    const glowCtx = bgCtx && bgCtx !== mainCtx ? bgCtx : null;
    if (!mainCtx) return;

    const radiusX = Math.max(minRadius, radius);
    const radiusY =
      radiusYOverride !== null ? Math.max(4, radiusYOverride) : radiusX * 0.42;
    const rotation = isSecondary ? -0.16 : 0.14;
    const dx = targetX - originX;
    const dy = targetY - originY;
    const dist = Math.hypot(dx, dy) || 1;
    const angleToTarget = Math.atan2(dy, dx);
    const hitAngle = angleToTarget + (isSecondary ? -0.8 : 0.8);
    const cosR = Math.cos(rotation);
    const sinR = Math.sin(rotation);
    // Optional live contact point lets the strike meet the card's real
    // perimeter as it jolts and as the flip narrows its projected width.
    const contactX =
      contactOverrideX !== null
        ? contactOverrideX
        : targetX +
          cosR * radiusX * Math.cos(hitAngle) -
          sinR * radiusY * Math.sin(hitAngle);
    const contactY =
      contactOverrideY !== null
        ? contactOverrideY
        : targetY +
          sinR * radiusX * Math.cos(hitAngle) +
          cosR * radiusY * Math.sin(hitAngle);
    // Start the split-depth wrap currents at the live contact point's angle in
    // the rotated ellipse space, so the wrap always joins the strike endpoint.
    const contactLocalX = contactX - targetX;
    const contactLocalY = contactY - targetY;
    const contactEllipseX = contactLocalX * cosR + contactLocalY * sinR;
    const contactEllipseY = -contactLocalX * sinR + contactLocalY * cosR;
    const wrapStartAngle = Math.atan2(
      contactEllipseY / radiusY,
      contactEllipseX / radiusX,
    );

    const drawBranches = (points, boltWidth, boltAlpha) => {
      if (points.length < 5) return;
      const count = isSecondary
        ? 1
        : Math.max(1, Math.round((1.4 + power * 0.9) * detail));
      for (let branch = 0; branch < count; branch += 1) {
        const anchorIndex = Math.max(
          1,
          Math.min(
            points.length - 2,
            Math.floor(
              points.length *
                (0.26 + branch * 0.19 + hash01(seed + branch * 3.1) * 0.12),
            ),
          ),
        );
        const anchor = points[anchorIndex];
        const next = points[Math.min(points.length - 1, anchorIndex + 1)];
        const tangent = Math.atan2(next.y - anchor.y, next.x - anchor.x);
        const side = branch % 2 === 0 ? 1 : -1;
        const branchAngle =
          tangent + side * (0.48 + hash01(seed + branch * 7.7 + 2) * 0.55);
        const branchLength =
          Math.min(120, dist * (0.16 + hash01(seed + branch * 5.3) * 0.12)) *
          (0.9 + power * 0.12);
        const branchPoints = makeBoltPoints({
          startX: anchor.x,
          startY: anchor.y,
          endX: anchor.x + Math.cos(branchAngle) * branchLength,
          endY: anchor.y + Math.sin(branchAngle) * branchLength,
          segments: Math.max(5, Math.round((5 + power) * detail)),
          jitter: branchLength * 0.22,
          phase: time * 36 + seed + branch * 1.9,
          seed: seed + branch * 2.3,
        });
        if (glowCtx) {
          strokeElectricalPoints(
            glowCtx,
            branchPoints,
            boltWidth * 0.7,
            boltAlpha * 0.22,
            { hotCore: false },
          );
        }
        strokeElectricalPoints(
          mainCtx,
          branchPoints,
          boltWidth * 0.52,
          boltAlpha * 0.72,
          { hotCore: false, taper: 0.86, pinchSeed: branch },
        );
      }
    };

    if (wrapProgress <= 0) {
      const approach = clampAlpha(1 + wrapProgress * 2);
      if (approach <= 0) return;
      const endX = originX + (contactX - originX) * approach;
      const endY = originY + (contactY - originY) * approach;
      const boltAlpha = baseAlpha * (isSecondary ? 0.58 : 0.94) * flicker;
      const segments = Math.max(7, Math.round((8 + power * 1.5) * detail));
      const jitter = Math.min(48, 15 + dist * 0.04) * (0.9 + power * 0.12);
      const mainPoints = makeBoltPoints({
        startX: originX,
        startY: originY,
        endX,
        endY,
        segments,
        jitter,
        phase: time * 34 + seed,
        seed,
      });
      if (glowCtx) {
        strokeElectricalPoints(
          glowCtx,
          mainPoints,
          width * 2.1,
          boltAlpha * 0.34,
          { hotCore: false },
        );
      }
      strokeElectricalPoints(
        mainCtx,
        mainPoints,
        width * (isSecondary ? 0.68 : 1),
        boltAlpha,
      );
      drawBranches(mainPoints, width, boltAlpha);
      drawContactFlare(
        mainCtx,
        endX,
        endY,
        width * (2.6 + power * 0.7),
        boltAlpha * 0.68,
        7,
        seed,
        time,
      );
      return;
    }

    const boltAlpha = baseAlpha * (isSecondary ? 0.56 : 0.82 + 0.18 * flicker);
    const lockedSegments = Math.max(8, Math.round((9 + power * 1.6) * detail));
    const lockedJitter = Math.min(40, 16 + dist * 0.03) * (0.92 + power * 0.1);
    const lockedPoints = makeBoltPoints({
      startX: originX,
      startY: originY,
      endX: contactX,
      endY: contactY,
      segments: lockedSegments,
      jitter: lockedJitter,
      phase: time * 38 + seed,
      seed,
    });
    if (glowCtx) {
      strokeElectricalPoints(
        glowCtx,
        lockedPoints,
        width * 2.2,
        boltAlpha * 0.34,
        { hotCore: false },
      );
    }
    strokeElectricalPoints(
      mainCtx,
      lockedPoints,
      width * (isSecondary ? 0.68 : 1),
      boltAlpha,
    );
    drawBranches(lockedPoints, width, boltAlpha);

    const pulse = 0.68 + 0.32 * Math.abs(Math.sin(time * 33 + seed));
    if (mainCtx) {
      drawContactFlare(
        mainCtx,
        contactX,
        contactY,
        width * (4.2 + power * 2.4) * pulse,
        boltAlpha * 0.95,
        Math.max(8, Math.round((10 + power * 4) * detail)),
        seed,
        time,
      );
    }

    // Jagged perimeter currents replace the smooth wrap ring; the top half
    // renders behind the card and the bottom half in front for real depth.
    const wrapEndAngle =
      wrapStartAngle + (isSecondary ? -1 : 1) * Math.PI * 2 * wrapProgress;
    const startA = isSecondary ? wrapEndAngle : wrapStartAngle;
    const endA = isSecondary ? wrapStartAngle : wrapEndAngle;
    const currentLayers = isSecondary
      ? 1
      : profileScale < 0.9
        ? 2
        : power > 1.45
          ? 3
          : 2;
    for (let layer = 0; layer < currentLayers; layer += 1) {
      const radiusScale = 1 + layer * 0.045;
      const currentPoints = makeEllipseCurrentPoints({
        cx: targetX,
        cy: targetY,
        rx: radiusX * radiusScale,
        ry: radiusY * radiusScale,
        rotation: rotation + (layer === 2 ? -0.08 : 0),
        startAngle: startA + layer * (isSecondary ? -0.12 : 0.1),
        endAngle: endA + layer * (isSecondary ? -0.12 : 0.1),
        segments: Math.max(22, Math.round((30 + power * 6) * detail)),
        jitter: width * (0.75 + layer * 0.22) * (0.9 + power * 0.1),
        phase: time * 30 + seed + layer * 2.17,
        seed: seed + layer * 0.9,
      });
      // Pin the leading end of the wrap to the real contact point so the
      // current visibly joins the strike endpoint on every layer.
      const attachPoint = isSecondary
        ? currentPoints[currentPoints.length - 1]
        : currentPoints[0];
      if (attachPoint) {
        attachPoint.x = contactX;
        attachPoint.y = contactY;
        attachPoint.front = Math.sin(wrapStartAngle) >= 0;
      }
      strokeElectricalCurrents(
        bgCtx,
        fgCtx,
        currentPoints,
        width * (layer === 0 ? 0.8 : 0.56) * (isSecondary ? 0.72 : 1),
        baseAlpha *
          (isSecondary ? 0.56 : 0.9) *
          (0.1 + 0.9 * pulse) *
          (layer === 2 ? 0.62 : 1),
      );
    }

    if (wrapProgress > 0.08) {
      const normEnd =
        ((wrapEndAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const endCtx =
        normEnd > 0 && normEnd < Math.PI ? fgCtx || bgCtx : bgCtx || fgCtx;
      drawContactFlare(
        endCtx,
        contactX,
        contactY,
        width * (1.7 + power * 0.5),
        baseAlpha * 0.8,
        6,
        seed + 4,
        time,
      );
    }

    // Contact-driven directional sparks and secondary discharges. These are tied
    // to the strike contact rather than scattered ambient particles.
    const sparkAge = hitLocalTime - 0.4;
    if (sparkAge >= 0 && sparkAge < 1.2 && wrapProgress > 0) {
      const sparkCount = Math.max(10, Math.round((15 + power * 8) * detail));
      const incoming = Math.atan2(contactY - originY, contactX - originX);
      const sparkFade = (1 - smoothstep(0.3, 1.12, sparkAge)) * baseAlpha;
      for (let i = 0; i < sparkCount; i += 1) {
        const frac = hash01(seed * 1.3 + i * 4.17 + 0.5);
        const outAngle =
          incoming + (frac - 0.5) * 2.7 + Math.sin(i * 2.3 + seed) * 0.18;
        const speed =
          (58 + hash01(seed + i * 9.7) * 128) * (0.85 + power * 0.22);
        const drag = 1 - Math.exp(-sparkAge * 2.4);
        const travel = speed * drag * 0.68;
        const x = contactX + Math.cos(outAngle) * travel;
        const y =
          contactY + Math.sin(outAngle) * travel + sparkAge * sparkAge * 28;
        const tail = Math.min(22, 4 + speed * 0.075 * (1 - sparkAge * 0.45));
        const tailX = x - Math.cos(outAngle) * tail;
        const tailY = y - Math.sin(outAngle) * tail + sparkAge * 12;
        const sparkAlpha = sparkFade * (0.55 + hash01(seed + i * 2.9) * 0.45);
        const sparkCtx = i % 5 === 0 && bgCtx ? bgCtx : mainCtx;
        strokeElectricalPoints(
          sparkCtx,
          [
            { x: tailX, y: tailY },
            { x, y },
          ],
          i % 4 === 0 ? 1.55 : 0.95,
          sparkAlpha,
          { hotCore: i % 3 === 0 },
        );
      }

      const burstWindow =
        smoothstep(0.02, 0.1, sparkAge) *
        (1 - smoothstep(0.32, 0.72, sparkAge));
      if (burstWindow > 0.01) {
        const ringCount = power > 1.4 && profileScale >= 0.9 ? 2 : 1;
        for (let ring = 0; ring < ringCount; ring += 1) {
          const ringAge = Math.max(0, sparkAge - ring * 0.08);
          const ringRadius =
            (radiusX * 0.55 + ringAge * (150 + power * 52)) * (1 + ring * 0.18);
          const ringPoints = makeEllipseCurrentPoints({
            cx: targetX,
            cy: targetY,
            rx: Math.min(ringRadius, radiusX * 2.4),
            ry: Math.min(ringRadius * 0.62, radiusY * 2.6),
            rotation,
            startAngle: incoming - 1.35 + ring * 0.7,
            endAngle: incoming + 1.35 + ring * 0.7,
            segments: 12,
            jitter: 7 + ringAge * 22,
            phase: time * 45 + seed + ring * 3.1,
            seed: seed + ring,
          });
          strokeElectricalCurrents(
            bgCtx,
            fgCtx,
            ringPoints,
            1.5,
            sparkFade * burstWindow * (ring === 0 ? 0.78 : 0.5),
          );
        }
      }
    }
  };

  const clamp01 = (value) => Math.min(1, Math.max(0, value));
  const smoothstep = (edge0, edge1, value) => {
    const t = clamp01((value - edge0) / (edge1 - edge0));
    return t * t * (3 - 2 * t);
  };

  const traceRoundedRectPath = (ctx, x, y, width, height, radius) => {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };

  // Environmental lighting for an active strike. The card edge that faces the
  // beam catches a blue-white rim on the foreground pass; the backdrop on the
  // beam side and the floor below the card catch a bounded pool of the same
  // light on the background pass. Every shape is bounded around the card.
  const drawCardStrikeLighting = ({
    bgCtx,
    fgCtx,
    cx,
    cy,
    w: cardW,
    h: cardH,
    rimWidth = cardW,
    originX,
    originY,
    energy,
  }) => {
    if (energy <= 0.015) return;
    const e = clampAlpha(energy);
    const halfW = cardW / 2;
    const halfH = cardH / 2;
    const dx = cx - originX;
    const dy = cy - originY;
    const length = Math.hypot(dx, dy) || 1;
    const ux = dx / length;
    const uy = dy / length;
    if (fgCtx) {
      const edgeWidth = Math.min(cardW, Math.max(CARD_THICKNESS_PX, rimWidth));
      const edgeHalfW = edgeWidth / 2;
      fgCtx.save();
      fgCtx.globalCompositeOperation = 'screen';
      const rimGradient = fgCtx.createLinearGradient(
        cx - ux * edgeHalfW * 0.92,
        cy - uy * halfH * 0.92,
        cx + ux * edgeHalfW * 0.92,
        cy + uy * halfH * 0.92,
      );
      rimGradient.addColorStop(0, rgbaRgb(ELECTRIC.hot, e * 0.92));
      rimGradient.addColorStop(0.28, rgbaRgb(ELECTRIC.cyan, e * 0.5));
      rimGradient.addColorStop(0.62, rgbaRgb(ELECTRIC.blue, e * 0.14));
      rimGradient.addColorStop(1, rgbaRgb(ELECTRIC.blue, 0));
      traceRoundedRectPath(
        fgCtx,
        cx - edgeHalfW,
        cy - halfH,
        edgeWidth,
        cardH,
        16,
      );
      fgCtx.lineJoin = 'round';
      fgCtx.strokeStyle = rimGradient;
      fgCtx.lineWidth = 9;
      fgCtx.stroke();
      fgCtx.lineWidth = 2.4;
      fgCtx.stroke();
      fgCtx.restore();
    }
    if (bgCtx) {
      bgCtx.save();
      bgCtx.globalCompositeOperation = 'screen';
      const haloX = cx - ux * halfW * 0.85;
      const haloY = cy - uy * halfH * 0.85;
      const haloRadius = cardW * 0.92;
      const halo = bgCtx.createRadialGradient(
        haloX,
        haloY,
        0,
        haloX,
        haloY,
        haloRadius,
      );
      halo.addColorStop(0, rgbaRgb(ELECTRIC.cyan, e * 0.34));
      halo.addColorStop(0.45, rgbaRgb(ELECTRIC.blue, e * 0.18));
      halo.addColorStop(1, rgbaRgb(ELECTRIC.deep, 0));
      bgCtx.fillStyle = halo;
      bgCtx.fillRect(
        haloX - haloRadius,
        haloY - haloRadius,
        haloRadius * 2,
        haloRadius * 2,
      );
      const floorY = cy + halfH + 58;
      const floorRadius = cardW * 1.35;
      bgCtx.save();
      bgCtx.translate(cx, floorY);
      bgCtx.scale(1, LIGHT_FLOOR_ELLIPSE_SQUASH);
      const floor = bgCtx.createRadialGradient(0, 0, 0, 0, 0, floorRadius);
      floor.addColorStop(0, rgbaRgb(ELECTRIC.cyan, e * 0.34));
      floor.addColorStop(0.42, rgbaRgb(ELECTRIC.blue, e * 0.16));
      floor.addColorStop(1, rgbaRgb(ELECTRIC.deep, 0));
      bgCtx.fillStyle = floor;
      bgCtx.fillRect(
        -floorRadius,
        -floorRadius,
        floorRadius * 2,
        floorRadius * 2,
      );
      bgCtx.restore();
      bgCtx.restore();
    }
  };

  // Live capture geometry. Sites are normalized perimeter coordinates so the
  // same hooks wrap the card at any viewport size and collapse with the
  // projected body width while the card turns through the 3D flip.
  const plasmaPerimeterPoint = (frame, u, v, push = 0) => {
    const dx = (u - 0.5) * 2;
    const dy = (v - 0.5) * 2;
    const len = Math.hypot(dx, dy) || 1;
    return {
      x: frame.cx + (u - 0.5) * frame.w + (dx / len) * push,
      y: frame.cy + (v - 0.5) * frame.h + (dy / len) * push,
    };
  };

  // Ray from the live card centre toward a direction, stopped on its edge.
  // Used so every beam first touches the real card perimeter it is aimed at.
  const cardPerimeterPointAtAngle = (frame, angle) => {
    const ux = Math.cos(angle);
    const uy = Math.sin(angle);
    const halfW = Math.max(1, frame.w / 2);
    const halfH = Math.max(1, frame.h / 2);
    const scale = 1 / Math.max(Math.abs(ux) / halfW, Math.abs(uy) / halfH);
    return { x: frame.cx + ux * scale, y: frame.cy + uy * scale };
  };

  // Clockwise rounded-rectangle perimeter around the live frame starting at
  // the top-left corner. Positive inset expands outside the card.
  const buildCardPerimeterPolyline = (frame, inset = 0) => {
    const halfW = Math.max(1, frame.w / 2 + inset);
    const halfH = Math.max(1, frame.h / 2 + inset);
    const r = Math.min(16 + inset, halfW, halfH);
    const x0 = frame.cx - halfW;
    const y0 = frame.cy - halfH;
    const x1 = frame.cx + halfW;
    const y1 = frame.cy + halfH;
    const points = [];
    const pushLine = (fromX, fromY, toX, toY, steps) => {
      for (let i = 0; i < steps; i += 1) {
        const q = i / steps;
        points.push({
          x: fromX + (toX - fromX) * q,
          y: fromY + (toY - fromY) * q,
        });
      }
    };
    const pushArc = (cx, cy, a0, a1, steps) => {
      for (let i = 0; i < steps; i += 1) {
        const a = a0 + ((a1 - a0) * i) / steps;
        points.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
      }
    };
    pushArc(x0 + r, y0 + r, Math.PI * 1.25, Math.PI * 1.5, 3);
    pushLine(x0 + r, y0, x1 - r, y0, 10);
    pushArc(x1 - r, y0 + r, -Math.PI / 2, 0, 5);
    pushLine(x1, y0 + r, x1, y1 - r, 10);
    pushArc(x1 - r, y1 - r, 0, Math.PI / 2, 5);
    pushLine(x1 - r, y1, x0 + r, y1, 10);
    pushArc(x0 + r, y1 - r, Math.PI / 2, Math.PI, 5);
    pushLine(x0, y1 - r, x0, y0 + r, 10);
    pushArc(x0 + r, y0 + r, Math.PI, Math.PI * 1.25, 3);
    return points;
  };

  // Beam-side plasma mass. `pull` moves the core toward the card as the
  // capture tightens, while keeping it bounded to the card's vicinity.
  const plasmaCorePoint = (frame, originX, originY, pull = 0.5) => {
    const dx = originX - frame.cx;
    const dy = originY - frame.cy;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;
    const span = Math.max(frame.w, frame.h * 0.6);
    // Keep the gathering core just outside the card silhouette so the artwork
    // stays clear, pulling in only as the final grip tightens.
    const reach = Math.min(dist * 0.6, span * (1.36 - 0.55 * clamp01(pull)));
    return { x: frame.cx + ux * reach, y: frame.cy + uy * reach };
  };

  // First entry point of a segment into an expanded card box (Liang-Barsky).
  // Tendrils and tethers stop here so energy reaches the edge without drawing
  // strings across the card face.
  const clipSegmentEntry = (x0, y0, x1, y1, minX, minY, maxX, maxY) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    let t0 = 0;
    let t1 = 1;
    const edges = [
      [-dx, x0 - minX],
      [dx, maxX - x0],
      [-dy, y0 - minY],
      [dy, maxY - y0],
    ];
    for (let i = 0; i < 4; i += 1) {
      const [p, q] = edges[i];
      if (Math.abs(p) < 1e-6) {
        if (q < 0) return null;
      } else {
        const ratio = q / p;
        if (p < 0) {
          if (ratio > t1) return null;
          if (ratio > t0) t0 = ratio;
        } else {
          if (ratio < t0) return null;
          if (ratio < t1) t1 = ratio;
        }
        if (t0 > t1) return null;
      }
    }
    return { x: x0 + dx * t0, y: y0 + dy * t0, t: t0 };
  };

  // Continuously present magical force: a concentrated pulsing core, flowing
  // orbital filaments and probing tendrils that reach for the next uncaptured
  // perimeter site then withdraw. Runs from reveal start through the flip.
  const drawPlasmaGather = ({
    bgCtx,
    fgCtx,
    frame,
    originX,
    originY,
    progress,
    captureLevel,
    power,
    detail,
    time,
    seed,
    lock = 0,
    tracking = 0,
  }) => {
    if (!bgCtx || frame.w <= 0) return;
    const gather = clamp01(progress);
    const level = clamp01(captureLevel);
    const breathe = 0.68 + 0.32 * Math.abs(Math.sin(time * 4.2 + seed * 0.7));
    const strength =
      (0.34 + 0.66 * gather) *
      (0.86 + power * 0.16) *
      breathe *
      (1 - tracking * 0.25);
    const core = plasmaCorePoint(
      frame,
      originX,
      originY,
      0.35 + level * 0.5 + tracking * 0.15,
    );
    const span = Math.max(frame.w, 24);
    const coreRadius = Math.max(
      16,
      Math.min(
        150,
        span * (0.3 + 0.12 * gather + power * 0.04) * (0.86 + breathe * 0.18),
      ),
    );
    bgCtx.save();
    bgCtx.globalCompositeOperation = 'screen';
    const coreHalo = bgCtx.createRadialGradient(
      core.x,
      core.y,
      0,
      core.x,
      core.y,
      coreRadius * 1.9,
    );
    coreHalo.addColorStop(
      0,
      rgbaRgb(ELECTRIC.white, clampAlpha(0.5 * strength)),
    );
    coreHalo.addColorStop(
      0.22,
      rgbaRgb(ELECTRIC.hot, clampAlpha(0.42 * strength)),
    );
    coreHalo.addColorStop(
      0.5,
      rgbaRgb(ELECTRIC.cyan, clampAlpha(0.24 * strength)),
    );
    coreHalo.addColorStop(1, rgbaRgb(ELECTRIC.deep, 0));
    bgCtx.fillStyle = coreHalo;
    bgCtx.fillRect(
      core.x - coreRadius * 1.9,
      core.y - coreRadius * 1.9,
      coreRadius * 3.8,
      coreRadius * 3.8,
    );
    bgCtx.restore();
    drawContactFlare(
      bgCtx,
      core.x,
      core.y,
      coreRadius * 1.15,
      clampAlpha(strength * 0.5),
      Math.max(5, Math.round((7 + power * 2) * detail)),
      seed + 1.7,
      time,
    );
    if (fgCtx) {
      drawContactFlare(
        fgCtx,
        core.x,
        core.y,
        coreRadius * 0.5,
        clampAlpha(strength * 0.34 * (1 - lock * 0.4)),
        Math.max(4, Math.round(6 * detail)),
        seed + 4.3,
        time,
      );
    }

    // Flowing halo filaments circle the card outline itself, split behind and
    // in front by depth, so they never cut across the artwork corners.
    const filamentCount = Math.max(2, Math.round((4 + power * 1.2) * detail));
    const haloInset = Math.max(8, Math.min(34, frame.w * 0.12));
    const halo = buildCardPerimeterPolyline(frame, haloInset);
    const haloLength = halo.length - 1;
    for (let i = 0; i < filamentCount; i += 1) {
      const dir = i % 2 === 0 ? 1 : -1;
      const speed = 0.16 + i * 0.035 + hash01(seed + i * 3.7) * 0.1;
      const start = Math.floor(
        ((((time * speed * dir + i * 0.21 + seed * 0.07) % 1) + 1) % 1) *
          haloLength,
      );
      const arcCount = Math.max(
        5,
        Math.round((0.16 + (i % 2) * 0.07 + power * 0.025) * haloLength),
      );
      const points = [];
      for (let s = 0; s <= arcCount; s += 1) {
        const point =
          halo[(((start + s * dir) % haloLength) + haloLength) % haloLength];
        const dxp = point.x - frame.cx;
        const dyp = point.y - frame.cy;
        const dpl = Math.hypot(dxp, dyp) || 1;
        const wobble =
          Math.sin(time * 20 + s * 0.8 + i * 1.3) * (1.6 + power * 0.7);
        points.push({
          x: point.x + (dxp / dpl) * (wobble + 2),
          y: point.y + (dyp / dpl) * (wobble + 2),
          front: point.y >= frame.cy,
        });
      }
      strokeElectricalCurrents(
        bgCtx,
        fgCtx,
        points,
        (1.15 + (i % 2) * 0.35) * (0.92 + power * 0.08),
        clampAlpha(strength * (0.4 + 0.14 * (i % 2)) * (1 - lock * 0.4)),
      );
    }

    // Probing tendrils reach toward the next unclaimed perimeter sites and
    // withdraw instead of scattering as random ambient sparks.
    const tendrilCount = Math.max(1, Math.round((2 + power * 0.7) * detail));
    const siteCount = PLASMA_CAPTURE_SITES.length;
    for (let t = 0; t < tendrilCount; t += 1) {
      const site =
        PLASMA_CAPTURE_SITES[
          Math.floor(level * siteCount + t * 2 + 1) % siteCount
        ];
      const reachWave =
        0.62 +
        0.3 * Math.abs(Math.sin(time * (1.9 + t * 0.45) + t * 2.1 + seed));
      const reach =
        reachWave *
        (0.72 + 0.28 * gather) *
        (1 - lock * 0.55) *
        (1 - tracking * 0.35);
      const target = plasmaPerimeterPoint(frame, site.u, site.v, 6);
      const edgeStop = clipSegmentEntry(
        core.x,
        core.y,
        target.x,
        target.y,
        frame.cx - frame.w / 2 - 4,
        frame.cy - frame.h / 2 - 4,
        frame.cx + frame.w / 2 + 4,
        frame.cy + frame.h / 2 + 4,
      );
      const reachLimit = edgeStop ? Math.max(0, edgeStop.t - 0.02) : 1;
      const boundedReach = Math.min(reach, reachLimit);
      if (boundedReach <= 0.02) continue;
      const endX = core.x + (target.x - core.x) * boundedReach;
      const endY = core.y + (target.y - core.y) * boundedReach;
      const points = makeBoltPoints({
        startX: core.x,
        startY: core.y,
        endX,
        endY,
        segments: Math.max(6, Math.round(9 * detail)),
        jitter: 9 + power * 4,
        phase: time * 26 + t * 2.4 + seed,
        seed: seed + t * 4.1,
      });
      strokeElectricalPoints(bgCtx, points, 2.2, clampAlpha(strength * 0.32), {
        hotCore: false,
      });
      if (fgCtx) {
        strokeElectricalPoints(
          fgCtx,
          points,
          1.35,
          clampAlpha(strength * 0.72),
          {
            hotCore: t === 0,
          },
        );
        drawContactFlare(
          fgCtx,
          endX,
          endY,
          9 + reach * 8,
          clampAlpha(strength * 0.4),
          4,
          seed + t * 2.2,
          time,
        );
      }
    }
  };

  // Progressive capture: latched corner/edge hooks, taut tethers pulling
  // against the card's live movement, a captured perimeter thread with a
  // travelling outline light, final grip constriction rings and a brief
  // bounded manifestation wash across the face. Artwork is never altered.
  const drawPlasmaCapture = ({
    bgCtx,
    fgCtx,
    frame,
    originX,
    originY,
    captureLevel,
    hitLocalTime,
    isFinal,
    power,
    detail,
    time,
    seed,
    lock = 0,
  }) => {
    if (!bgCtx || frame.w <= 0) return;
    const level = clamp01(captureLevel);
    const siteCount = PLASMA_CAPTURE_SITES.length;
    const basePulse = 0.7 + 0.3 * Math.abs(Math.sin(time * 6.4 + seed));
    const core = plasmaCorePoint(frame, originX, originY, 0.5 + level * 0.42);
    const perimeter = buildCardPerimeterPolyline(frame, 2);
    const mainCtx = fgCtx || bgCtx;

    // Captured portion of the perimeter thread, jagged and split in depth.
    if (level > 0.015) {
      const capturedCount = Math.max(
        2,
        Math.ceil((perimeter.length - 1) * level),
      );
      const thread = [];
      for (let i = 0; i <= capturedCount; i += 1) {
        const point = perimeter[i];
        const prev = perimeter[Math.max(0, i - 1)];
        const next = perimeter[Math.min(perimeter.length - 1, i + 1)];
        const tx = next.x - prev.x;
        const ty = next.y - prev.y;
        const len = Math.hypot(tx, ty) || 1;
        const flick =
          Math.sin(time * 17 + i * 0.7 + seed) * (1.6 + power * 0.8);
        thread.push({
          x: point.x + (-ty / len) * flick,
          y: point.y + (tx / len) * flick,
          front: point.y >= frame.cy,
        });
      }
      strokeElectricalCurrents(
        bgCtx,
        fgCtx,
        thread,
        1.5 + level * 0.7,
        clampAlpha((0.36 + 0.46 * level) * basePulse),
      );
    }

    // Controlled outline tracer circling the full live perimeter.
    const tracerFrac = (time * 0.38 + seed * 0.13) % 1;
    const tracerStart = Math.floor(tracerFrac * (perimeter.length - 1));
    const tracerSpan = Math.max(
      3,
      Math.round(perimeter.length * (0.07 + level * 0.05)),
    );
    const tracerPoints = [];
    for (let i = 0; i <= tracerSpan; i += 1) {
      const point = perimeter[(tracerStart + i) % (perimeter.length - 1)];
      tracerPoints.push({
        x: point.x,
        y: point.y,
        front: point.y >= frame.cy,
      });
    }
    strokeElectricalCurrents(
      bgCtx,
      fgCtx,
      tracerPoints,
      2.1 + level * 0.8,
      clampAlpha((0.5 + 0.35 * level) * basePulse),
    );

    for (let index = 0; index < siteCount; index += 1) {
      const grip = clamp01(level * siteCount - index);
      if (grip <= 0.02) continue;
      const site = PLASMA_CAPTURE_SITES[index];
      const nx = (site.u - 0.5) * 2;
      const ny = (site.v - 0.5) * 2;
      const nLen = Math.hypot(nx, ny) || 1;
      const ux = nx / nLen;
      const uy = ny / nLen;
      const point = plasmaPerimeterPoint(frame, site.u, site.v, 1.5);
      const settle = smoothstep(0, 0.35, grip);
      const sitePulse =
        0.62 + 0.38 * Math.abs(Math.sin(time * 8.2 + index * 1.7 + seed));
      const siteAlpha = clampAlpha(grip * (0.58 + 0.42 * sitePulse));

      // Taut tether from the beam-side core to the latched site. It stretches
      // and rotates with the card's knock, rebound and flip movement.
      if (index % 2 === 0 || grip > 0.86) {
        const bend = 10 + power * 5 + Math.sin(time * 5 + index) * 6;
        const tetherPoints = makeBoltPoints({
          startX: core.x,
          startY: core.y,
          endX: point.x,
          endY: point.y,
          segments: Math.max(7, Math.round(10 * detail)),
          jitter: 7 + power * 2.5,
          phase: time * 22 + index * 1.9 + seed,
          seed: seed + index * 2.7,
          bow: Math.sin(time * 3.6 + index) * bend,
        });
        strokeElectricalPoints(
          bgCtx,
          tetherPoints,
          2.4,
          clampAlpha(siteAlpha * 0.26),
          { hotCore: false },
        );
        if (fgCtx) {
          // Foreground tether stops just outside the card edge, so it pulls
          // visibly against the card without cutting across the artwork.
          const edgeStop = clipSegmentEntry(
            core.x,
            core.y,
            point.x,
            point.y,
            frame.cx - frame.w / 2 - 6,
            frame.cy - frame.h / 2 - 6,
            frame.cx + frame.w / 2 + 6,
            frame.cy + frame.h / 2 + 6,
          );
          const spanT = edgeStop ? edgeStop.t : 0;
          if (spanT > 0.04) {
            const fgTether = makeBoltPoints({
              startX: core.x,
              startY: core.y,
              endX: core.x + (point.x - core.x) * spanT,
              endY: core.y + (point.y - core.y) * spanT,
              segments: Math.max(5, Math.round(7 * detail)),
              jitter: 6 + power * 2,
              phase: time * 22 + index * 1.9 + seed,
              seed: seed + index * 2.7,
              bow: Math.sin(time * 3.6 + index) * bend * 0.7,
            });
            strokeElectricalPoints(
              fgCtx,
              fgTether,
              1.15 + grip * 0.35,
              clampAlpha(siteAlpha * 0.62),
              { hotCore: index % 3 === 0, taper: 0.5 },
            );
            const anchor = fgTether[fgTether.length - 1];
            drawContactFlare(
              fgCtx,
              anchor.x,
              anchor.y,
              6 + grip * 4,
              clampAlpha(siteAlpha * 0.3),
              3,
              seed + index * 1.7,
              time,
            );
          }
        }
      }

      // Hook curling from outside the edge onto the card face.
      const hookReach = (7 + frame.w * 0.022) * settle * (0.85 + grip * 0.3);
      const sideX = -uy;
      const sideY = ux;
      const hookPoints = [
        {
          x: point.x + ux * (8 + hookReach * 0.3) + sideX * 4,
          y: point.y + uy * (8 + hookReach * 0.3) + sideY * 4,
        },
        {
          x: point.x + ux * 2 + sideX * 2,
          y: point.y + uy * 2 + sideY * 2,
        },
        {
          x:
            point.x -
            ux * hookReach * 0.55 +
            sideX * hookReach * 0.3 +
            Math.sin(time * 29 + index * 2.1) * 1.4,
          y:
            point.y -
            uy * hookReach * 0.55 +
            sideY * hookReach * 0.3 +
            Math.cos(time * 27 + index * 1.7) * 1.4,
        },
        {
          x: point.x - ux * hookReach * 0.2 - sideX * hookReach * 0.25,
          y: point.y - uy * hookReach * 0.2 - sideY * hookReach * 0.25,
        },
      ];
      strokeElectricalPoints(
        bgCtx,
        hookPoints,
        2.1,
        clampAlpha(siteAlpha * 0.24),
        { hotCore: false },
      );
      strokeElectricalPoints(
        mainCtx,
        hookPoints,
        1.35 + settle * 0.5,
        clampAlpha(siteAlpha * 0.82),
        { hotCore: site.corner, taper: 0.55, pinchSeed: index },
      );

      // Corner sites grow small wrapping fingers as they tighten.
      if (site.corner && grip > 0.45) {
        const fingerSpan = Math.max(8, frame.w * 0.075);
        const alongX = site.u < 0.5 ? 1 : -1;
        const alongY = site.v < 0.5 ? 1 : -1;
        for (let f = 0; f < 2; f += 1) {
          const dir = f === 0 ? 1 : -1;
          const finger = [
            {
              x: point.x + dir * alongX * fingerSpan,
              y: point.y + uy * 6,
            },
            {
              x: point.x + dir * alongX * fingerSpan * 0.5 + ux * 7,
              y: point.y + uy * 7 + dir * alongY * fingerSpan * 0.4,
            },
            { x: point.x + ux * 2, y: point.y + uy * 2 },
            {
              x: point.x + alongX * fingerSpan * 0.35 - ux * 4,
              y: point.y + dir * alongY * fingerSpan * 0.35 - uy * 4,
            },
          ];
          strokeElectricalPoints(
            mainCtx,
            finger,
            1.25,
            clampAlpha(siteAlpha * 0.72),
            { hotCore: false, taper: 0.7 },
          );
        }
      }

      if (grip > 0.55) {
        drawContactFlare(
          mainCtx,
          point.x,
          point.y,
          7 + grip * 6 + power * 2,
          clampAlpha(grip * 0.42 * sitePulse),
          5,
          seed + index * 1.3,
          time,
        );
      }
    }

    // Final grip: constriction rings collapse onto the live perimeter while the
    // core pulls in, so the capture reads as decisive before the flip starts.
    if (lock > 0.01) {
      const ringScale = 1.22 - 0.2 * lock;
      const ringCount = detail < 1 ? 1 : 2;
      const gripFrame = {
        cx: frame.cx,
        cy: frame.cy,
        w: frame.w * ringScale,
        h: frame.h * ringScale,
      };
      for (let ring = 0; ring < ringCount; ring += 1) {
        const ringPoints = buildCardPerimeterPolyline(
          gripFrame,
          2 + ring * 3,
        ).map((point, i) => ({
          x: point.x + Math.sin(time * 24 + i + ring * 2) * (2.2 + ring),
          y: point.y + Math.cos(time * 21 + i * 0.8) * (2.2 + ring),
          front: point.y >= frame.cy,
        }));
        ringPoints.push({ ...ringPoints[0] });
        strokeElectricalCurrents(
          bgCtx,
          fgCtx,
          ringPoints,
          2.1 + lock * 1.2,
          clampAlpha((0.5 - ring * 0.14) * (0.55 + 0.45 * lock) * basePulse),
        );
      }
      if (fgCtx) {
        drawContactFlare(
          fgCtx,
          core.x,
          core.y,
          22 + lock * 26 + power * 6,
          clampAlpha(lock * 0.5 * basePulse),
          7,
          seed + 6.4,
          time,
        );
      }
    }

    // Brief bounded manifestation wash (screen blend, clipped to the card face,
    // never persistent). Stronger during the final grip but always clears.
    if (fgCtx && hitLocalTime >= HIT_CONTACT_OFFSET && frame.w > 60) {
      const washWindow = isFinal ? 0.8 : 0.34;
      const age = hitLocalTime - HIT_CONTACT_OFFSET;
      if (age >= 0 && age < washWindow) {
        const q = age / washWindow;
        const envelope = Math.sin(Math.PI * q) * (1 - q * 0.35);
        const x0 = frame.cx - frame.w / 2;
        const y0 = frame.cy - frame.h / 2;
        const dx = frame.cx - originX;
        const dy = frame.cy - originY;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;
        const sweep = (q * 1.6 - 0.8) * frame.w;
        const px = frame.cx + ux * sweep;
        const py = frame.cy + uy * sweep;
        fgCtx.save();
        traceRoundedRectPath(fgCtx, x0, y0, frame.w, frame.h, 18);
        fgCtx.clip();
        fgCtx.globalCompositeOperation = 'screen';
        const band = fgCtx.createLinearGradient(
          px - ux * frame.w * 0.45,
          py - uy * frame.w * 0.45,
          px + ux * frame.w * 0.45,
          py + uy * frame.w * 0.45,
        );
        const peak = (isFinal ? 0.17 : 0.12) * envelope;
        band.addColorStop(0, rgbaRgb(ELECTRIC.blue, 0));
        band.addColorStop(0.34, rgbaRgb(ELECTRIC.cyan, peak * 0.55));
        band.addColorStop(0.5, rgbaRgb(ELECTRIC.hot, peak));
        band.addColorStop(0.66, rgbaRgb(ELECTRIC.cyan, peak * 0.55));
        band.addColorStop(1, rgbaRgb(ELECTRIC.blue, 0));
        fgCtx.fillStyle = band;
        fgCtx.fillRect(x0, y0, frame.w, frame.h);
        fgCtx.restore();
      }
    }
  };

  // Short post-flip handoff: the captured outline and site hooks release into
  // the revealed card edges, feeding the existing tier molten aftermath.
  const drawCaptureRelease = ({
    bgCtx,
    fgCtx,
    frame,
    releaseTime,
    power,
    detail,
    time,
    seed,
  }) => {
    if (!bgCtx || frame.w <= 0 || releaseTime < 0) return;
    const r = clamp01(releaseTime / PLASMA_CAPTURE_RELEASE_SECONDS);
    if (r >= 1) return;
    const fade = Math.pow(1 - r, 1.25);
    const perimeter = buildCardPerimeterPolyline(frame, 2 + r * 10);
    const releasePoints = perimeter.map((point, i) => {
      const prev = perimeter[Math.max(0, i - 1)];
      const next = perimeter[(i + 1) % perimeter.length];
      const tx = next.x - prev.x;
      const ty = next.y - prev.y;
      const len = Math.hypot(tx, ty) || 1;
      const wobble = Math.sin(time * 28 + i * 0.9 + seed) * (2 + r * 6);
      return {
        x: point.x + (-ty / len) * wobble,
        y: point.y + (tx / len) * wobble,
        front: point.y >= frame.cy,
      };
    });
    releasePoints.push({ ...releasePoints[0] });
    strokeElectricalCurrents(
      bgCtx,
      fgCtx,
      releasePoints,
      Math.max(1, 3.4 * fade),
      clampAlpha(0.6 * fade),
    );
    if (!fgCtx) return;
    const siteCount = PLASMA_CAPTURE_SITES.length;
    for (let index = 0; index < siteCount; index += 1) {
      const site = PLASMA_CAPTURE_SITES[index];
      const dx = (site.u - 0.5) * 2;
      const dy = (site.v - 0.5) * 2;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const release = 4 + r * frame.w * 0.14;
      const point = plasmaPerimeterPoint(frame, site.u, site.v, release);
      const tail = plasmaPerimeterPoint(frame, site.u, site.v, 2 + r * 4);
      strokeElectricalPoints(
        fgCtx,
        [
          { x: tail.x, y: tail.y },
          { x: point.x + ux * 2, y: point.y + uy * 2 },
        ],
        1.4 * fade + 0.5,
        clampAlpha(0.78 * fade),
        { hotCore: index % 3 === 0, taper: 0.75, pinchSeed: index },
      );
    }
    const sparkCount = Math.max(5, Math.round(9 * detail));
    for (let i = 0; i < sparkCount; i += 1) {
      const site = PLASMA_CAPTURE_SITES[(i * 2 + 1) % siteCount];
      const point = plasmaPerimeterPoint(frame, site.u, site.v, 3);
      const angle = (i / sparkCount) * Math.PI * 2 + seed * 0.4;
      const travel = 12 + r * 46 * (0.6 + hash01(seed + i * 3.1) * 0.7);
      strokeElectricalPoints(
        fgCtx,
        [
          {
            x: point.x + Math.cos(angle) * travel * 0.4,
            y: point.y + Math.sin(angle) * travel * 0.4,
          },
          {
            x: point.x + Math.cos(angle) * travel,
            y: point.y + Math.sin(angle) * travel,
          },
        ],
        1.1,
        clampAlpha(0.7 * fade),
        { hotCore: i % 4 === 0 },
      );
    }
    for (
      let corner = 0;
      corner < PLASMA_CAPTURE_CORNER_SITES.length;
      corner += 1
    ) {
      const site = PLASMA_CAPTURE_CORNER_SITES[corner];
      const point = plasmaPerimeterPoint(frame, site.u, site.v, 2);
      drawContactFlare(
        fgCtx,
        point.x,
        point.y,
        16 + r * 20,
        clampAlpha(0.48 * fade),
        5,
        seed + corner * 1.7 + 3.2,
        time,
      );
    }
  };

  const traceVariableRibbon = (
    ctx,
    points,
    widths,
    offsetX = 0,
    offsetY = 0,
  ) => {
    if (points.length < 2 || widths.length !== points.length) return;
    const normals = points.map((point, index) => {
      const previous = points[Math.max(0, index - 1)];
      const next = points[Math.min(points.length - 1, index + 1)];
      const dx = next.x - previous.x;
      const dy = next.y - previous.y;
      const length = Math.hypot(dx, dy) || 1;
      return { x: -dy / length, y: dx / length };
    });
    ctx.beginPath();
    for (let i = 0; i < points.length; i += 1) {
      const x = points[i].x + normals[i].x * widths[i] + offsetX;
      const y = points[i].y + normals[i].y * widths[i] + offsetY;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let i = points.length - 1; i >= 0; i -= 1) {
      const x = points[i].x - normals[i].x * widths[i] + offsetX;
      const y = points[i].y - normals[i].y * widths[i] + offsetY;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
  };

  const fillVariableRibbon = (
    ctx,
    points,
    widths,
    fillStyle,
    offsetX = 0,
    offsetY = 0,
  ) => {
    ctx.fillStyle = fillStyle;
    traceVariableRibbon(ctx, points, widths, offsetX, offsetY);
    ctx.fill();
  };

  // Post-flip material is a 4.2 s physical event measured in linear elapsed
  // seconds: blue-white electrical aftermath, then a separate tier-colored
  // molten metal emerges from the edges, runs down the sides, gathers into
  // connected bottom pools and forms one or two attached heavy drips.
  const drawMoltenBurnout = (
    ctx,
    metrics,
    tier,
    t,
    material,
    layer = 'front',
  ) => {
    if (!ctx || !material || t >= 1) return;

    const { cx, cy, w: cardW, h: cardH } = metrics;
    const halfW = cardW / 2;
    const halfH = cardH / 2;
    const sec = clamp01(t) * POST_FLIP_DISSIPATION;
    const palette = TIER_METAL[tier] || TIER_METAL.standard;
    const profileScale = material.profileScale ?? 1;
    const detail = profileScale < 0.9 ? 0.72 : 1;
    const volume = material.tierVolume ?? 1;
    const power = material.tierPower ?? 1;

    const fade = 1 - smoothstep(3.72, 4.2, sec);
    const cool = smoothstep(2.05, 3.65, sec);
    const heat = 1 - cool;
    const moltenFade = 1 - smoothstep(3.5, 4.18, sec);
    const moltenAlpha = clamp01(
      moltenFade * (0.93 + 0.07 * Math.sin(sec * 9 + material.seed)),
    );
    const energyFade = (1 - smoothstep(2.8, 3.35, sec)) * fade;
    const shellAlpha = clamp01(energyFade * 0.9);
    const bodyRgb = mixRgb(
      palette.mid,
      palette.base,
      smoothstep(0.05, 0.72, cool),
    );
    const bodyHot = mixRgb(
      palette.hot,
      palette.mid,
      smoothstep(0.2, 1, cool) * 0.75,
    );
    const sheenRgb = mixRgb(
      palette.hot,
      palette.base,
      smoothstep(0.45, 1, cool) * 0.6,
    );

    const drawPostArc = (arc, strength) => {
      const rawProgress = (sec - arc.delay) / Math.max(0.001, arc.duration);
      if (rawProgress <= 0 || rawProgress >= 1.05) return;
      const progress = clampAlpha(rawProgress);
      const reveal = smoothstep(0, 0.62, progress);
      const fadeOut = 1 - smoothstep(0.58, 1, progress);
      const flicker =
        0.55 + 0.45 * Math.abs(Math.sin(sec * arc.flickerRate + arc.phase));
      const alpha = strength * fadeOut * flicker * arc.opacity;
      if (alpha <= 0.012) return;

      // Rear arcs sit on a farther plane: slightly larger, shifted down and
      // drawn softer. Near arcs stay crisp with a white-hot core.
      const depthScale = arc.behind ? 1.055 : 1;
      const depthShiftY = arc.behind ? 3 : 0;
      const startX = cx + halfW * arc.startU * depthScale;
      const startY = cy + halfH * arc.startV * depthScale + depthShiftY;
      const endX =
        cx +
        halfW * (arc.startU + (arc.endU - arc.startU) * reveal) * depthScale;
      const endY =
        cy +
        halfH * (arc.startV + (arc.endV - arc.startV) * reveal) * depthScale +
        depthShiftY;
      const arcAlpha = alpha * (arc.behind ? 0.86 : 1);
      const points = makeBoltPoints({
        startX,
        startY,
        endX,
        endY,
        segments: Math.max(6, Math.round(arc.segments * detail)),
        jitter: arc.jag,
        phase: sec * arc.flickerRate * 0.36 + arc.phase,
        seed: material.seed + arc.phase,
      });
      strokeElectricalPoints(
        ctx,
        points,
        arc.width *
          (0.86 + 0.14 * Math.abs(Math.sin(sec * 52 + arc.phase))) *
          (arc.behind ? 1.2 : 0.98),
        arcAlpha,
        {
          composite: 'screen',
          hotCore: !arc.behind && arc.width > 1.2,
          taper: arc.behind ? 0.42 : 0.62,
          pinchSeed: arc.phase,
        },
      );
      if (!arc.behind) {
        // Where a near arc attaches to the card edge, the edge catches a
        // blue-white contact glint that fades as the arc lets go.
        const anchorAlpha =
          arcAlpha *
          0.62 *
          smoothstep(0, 0.14, progress) *
          (1 - smoothstep(0.7, 1, progress));
        if (anchorAlpha > 0.02) {
          const anchorRadius = Math.max(8, Math.min(22, arc.width * 11));
          const anchorGlow = ctx.createRadialGradient(
            startX,
            startY,
            0,
            startX,
            startY,
            anchorRadius,
          );
          anchorGlow.addColorStop(0, rgbaRgb(ELECTRIC.white, anchorAlpha));
          anchorGlow.addColorStop(
            0.3,
            rgbaRgb(ELECTRIC.hot, anchorAlpha * 0.62),
          );
          anchorGlow.addColorStop(
            0.68,
            rgbaRgb(ELECTRIC.cyan, anchorAlpha * 0.24),
          );
          anchorGlow.addColorStop(1, rgbaRgb(ELECTRIC.blue, 0));
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          ctx.fillStyle = anchorGlow;
          ctx.fillRect(
            startX - anchorRadius,
            startY - anchorRadius,
            anchorRadius * 2,
            anchorRadius * 2,
          );
          ctx.restore();
        }
      }

      const branchCount = Math.max(1, Math.round(arc.branches * detail));
      for (let branch = 0; branch < branchCount; branch += 1) {
        const anchorIndex = Math.max(
          1,
          Math.min(
            points.length - 2,
            Math.floor(
              points.length *
                (0.28 + branch * 0.24 + hash01(arc.phase + branch) * 0.1),
            ),
          ),
        );
        const anchor = points[anchorIndex];
        const next = points[anchorIndex + 1];
        const tangent = Math.atan2(next.y - anchor.y, next.x - anchor.x);
        const side = branch % 2 === 0 ? 1 : -1;
        const branchAngle =
          tangent + side * (0.55 + hash01(arc.phase + branch * 2.3) * 0.5);
        const branchLength =
          (14 + arc.jag * 1.8) * (0.85 + power * 0.2) * reveal;
        const branchPoints = makeBoltPoints({
          startX: anchor.x,
          startY: anchor.y,
          endX: anchor.x + Math.cos(branchAngle) * branchLength,
          endY: anchor.y + Math.sin(branchAngle) * branchLength,
          segments: 4,
          jitter: Math.max(4, arc.jag * 0.55),
          phase: sec * arc.flickerRate * 0.42 + arc.phase + branch,
          seed: material.seed + arc.phase + branch,
        });
        strokeElectricalPoints(
          ctx,
          branchPoints,
          Math.max(0.8, arc.width * 0.55),
          arcAlpha * 0.72,
          {
            composite: 'screen',
            hotCore: false,
            taper: 0.88,
            pinchSeed: branch,
          },
        );
      }

      if (arc.behind || progress < 0.7) {
        const headRadius = Math.max(8, Math.min(38, arc.width * 9));
        const glow = ctx.createRadialGradient(
          endX,
          endY,
          0,
          endX,
          endY,
          headRadius,
        );
        glow.addColorStop(0, rgbaRgb(ELECTRIC.white, alpha * 0.85));
        glow.addColorStop(0.22, rgbaRgb(ELECTRIC.hot, alpha * 0.56));
        glow.addColorStop(0.55, rgbaRgb(ELECTRIC.blue, alpha * 0.24));
        glow.addColorStop(1, rgbaRgb(ELECTRIC.blue, 0));
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = glow;
        ctx.fillRect(
          endX - headRadius,
          endY - headRadius,
          headRadius * 2,
          headRadius * 2,
        );
        ctx.restore();
      }
    };

    const drawPostSpark = (spark) => {
      const raw = (sec - spark.delay) / Math.max(0.001, spark.life);
      if (raw <= 0 || raw >= 1) return;
      const age = raw * spark.life;
      const sparkDepth = spark.behind ? 1.06 : 1;
      const startX = cx + halfW * spark.startU * sparkDepth;
      const startY =
        cy + halfH * spark.startV * sparkDepth + (spark.behind ? 3 : 0);
      const travel = spark.distance * (1 - Math.pow(1 - raw, 2.1));
      const x = startX + Math.cos(spark.angle) * travel;
      const y =
        startY +
        Math.sin(spark.angle) * travel * 0.78 +
        age * age * spark.gravity;
      const tail = Math.min(22, spark.tail * (1 - raw * 0.55));
      const tailX = x - Math.cos(spark.angle) * tail;
      const tailY = y - Math.sin(spark.angle) * tail * 0.78 - age * 5;
      const flicker =
        0.62 + 0.38 * Math.abs(Math.sin(sec * spark.flickerRate + spark.phase));
      const alpha =
        shellAlpha *
        spark.opacity *
        (spark.behind ? 0.82 : 1) *
        (1 - smoothstep(0.55, 1, raw)) *
        flicker;
      strokeElectricalPoints(
        ctx,
        [
          { x: tailX, y: tailY },
          { x, y },
        ],
        spark.width,
        alpha,
        {
          composite: 'screen',
          hotCore: raw < 0.45,
        },
      );
      if (raw < 0.36) {
        const headRadius = Math.max(5, Math.min(18, spark.width * 9));
        const glow = ctx.createRadialGradient(x, y, 0, x, y, headRadius);
        glow.addColorStop(0, rgbaRgb(ELECTRIC.white, alpha * 0.9));
        glow.addColorStop(0.35, rgbaRgb(ELECTRIC.hot, alpha * 0.52));
        glow.addColorStop(1, rgbaRgb(ELECTRIC.blue, 0));
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = glow;
        ctx.fillRect(
          x - headRadius,
          y - headRadius,
          headRadius * 2,
          headRadius * 2,
        );
        ctx.restore();
      }
    };

    const drawMetalSplash = (drop) => {
      const p = smoothstep(drop.delay, drop.delay + drop.duration, sec);
      if (p <= 0 || p >= 1) return;
      const x = cx + halfW * drop.u + drop.vx * p * (1 - p * 0.25);
      const y = cy + halfH * drop.v + drop.vy * p + drop.gravity * p * p;
      const size = Math.max(
        1,
        drop.size * volume * (0.72 + 0.45 * Math.sin(p * Math.PI)),
      );
      const alpha = moltenAlpha * drop.opacity * (1 - smoothstep(0.62, 1, p));
      if (alpha <= 0.012) return;
      ctx.save();
      ctx.globalCompositeOperation = drop.behind ? 'screen' : 'source-over';
      ctx.translate(x, y);
      ctx.rotate(drop.angle + p * 0.4);
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 1.75, size * 0.72, 0, 0, Math.PI * 2);
      ctx.fillStyle = rgbaRgb(palette.deep, alpha * 0.94);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(
        -size * 0.08,
        -size * 0.12,
        size * 1.32,
        size * 0.48,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = rgbaRgb(bodyRgb, alpha * 0.96);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(
        -size * 0.34,
        -size * 0.24,
        size * 0.52,
        size * 0.2,
        -0.2,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = rgbaRgb(sheenRgb, alpha * 0.82);
      ctx.fill();
      ctx.restore();
    };

    const drawRimFlow = (flow) => {
      const p = smoothstep(flow.delay, flow.delay + flow.duration, sec);
      if (p <= 0) return;
      const points = [];
      const widths = [];
      const isSide = flow.edge === 'left' || flow.edge === 'right';
      const side = flow.edge === 'right' ? 1 : flow.edge === 'left' ? -1 : 0;
      const reach = flow.start + (flow.end - flow.start) * p;
      const steps = Math.max(8, Math.round((isSide ? 20 : 22) * detail));
      for (let i = 0; i <= steps; i += 1) {
        const q = i / steps;
        const along = flow.start + (reach - flow.start) * q;
        // Molten metal gathers mass as gravity pulls it down the card edge.
        const entry = isSide
          ? 0.4 + 0.6 * smoothstep(0, 0.16, q)
          : 0.55 + 0.45 * Math.sin(q * Math.PI);
        const gravity = 0.76 + 0.44 * smoothstep(0.2, 1, q);
        const pulse = 1 + 0.085 * Math.sin(q * 7.8 - sec * 3.2 + flow.phase);
        const tipTaper = p < 0.985 ? 1 - 0.16 * smoothstep(0.88, 1, q) : 1;
        if (isSide) {
          const wobble =
            Math.sin(q * 5.6 + flow.phase + sec * 2.2) * flow.wobble * 0.85 +
            Math.sin(q * 11.3 + flow.phase * 1.8 - sec * 3.1) *
              flow.wobble *
              0.3;
          const sag = flow.bow * Math.sin(q * Math.PI * 0.9) * 0.5;
          points.push({
            x: cx + side * (halfW - 2.2) + side * (sag + wobble * 0.42),
            y: cy + halfH * along,
          });
        } else {
          const vertical = flow.edge === 'bottom' ? 1 : -1;
          const wobble =
            Math.sin(q * 6.4 + flow.phase + sec * 2.3) * flow.wobble * 0.55;
          const sag =
            flow.edge === 'bottom' ? flow.bow * Math.sin(q * Math.PI) : 0;
          points.push({
            x: cx + halfW * along,
            y: cy + vertical * (halfH - 2.2) + wobble + sag,
          });
        }
        widths.push(
          Math.max(
            1.1,
            flow.width * volume * 0.5 * entry * gravity * pulse * tipTaper,
          ),
        );
      }

      const first = points[0];
      const last = points[points.length - 1];
      const bodyGradient = ctx.createLinearGradient(
        first.x,
        first.y,
        last.x,
        last.y,
      );
      bodyGradient.addColorStop(0, rgbaRgb(palette.deep, 0.98));
      bodyGradient.addColorStop(0.16, rgbaRgb(bodyRgb, 0.99));
      bodyGradient.addColorStop(0.42, rgbaRgb(bodyHot, 0.99));
      bodyGradient.addColorStop(0.7, rgbaRgb(bodyRgb, 0.99));
      bodyGradient.addColorStop(1, rgbaRgb(palette.mid, 0.98));

      // Soft luminous bloom, contact shadow, and thick molten silhouette.
      fillVariableRibbon(
        ctx,
        points,
        widths.map((width) => width * 1.85 + 2.2),
        rgbaRgb(palette.base, 0.14 * heat),
        side * 0.8,
        0.8,
      );
      fillVariableRibbon(
        ctx,
        points,
        widths.map((width) => width + 2.1),
        rgbaRgb(palette.shadow, 0.5),
        side * 1.6,
        2.9,
      );
      fillVariableRibbon(
        ctx,
        points,
        widths.map((width) => width * 1.1 + 0.9),
        rgbaRgb(palette.deep, 0.97),
      );
      fillVariableRibbon(ctx, points, widths, bodyGradient);

      // High-viscosity sheen: broad reflection, hot seam, and crisp specular.
      fillVariableRibbon(
        ctx,
        points,
        widths.map((width) => Math.max(1.2, width * 0.44)),
        rgbaRgb(sheenRgb, 0.6),
        -side * Math.min(3.4, flow.width * 0.2),
        -0.8,
      );
      fillVariableRibbon(
        ctx,
        points,
        widths.map((width) => Math.max(0.8, width * 0.18)),
        rgbaRgb(palette.hot, 0.8),
        -side * Math.min(4.4, flow.width * 0.28),
        -1.3,
      );
      if (isSide) {
        fillVariableRibbon(
          ctx,
          points,
          widths.map((width) => Math.max(0.7, width * 0.1)),
          rgbaRgb(palette.hot, 0.52),
          side * Math.min(2.4, flow.width * 0.18),
          0.4,
        );
      }
      if (isSide && energyFade > 0.03) {
        // Plasma light catches a narrow specular line on the cooling metal.
        fillVariableRibbon(
          ctx,
          points,
          widths.map((width) => Math.max(0.55, width * 0.1)),
          rgbaRgb(
            mixRgb(sheenRgb, ELECTRIC.hot, 0.55),
            0.46 * energyFade * (0.7 + 0.3 * Math.sin(sec * 24 + flow.phase)),
          ),
          -side * Math.min(3.8, flow.width * 0.24),
          -1.0,
        );
      }

      if (isSide && p < 0.985 && points.length > 1) {
        const tip = points[points.length - 1];
        const tipWidth = widths[widths.length - 1];
        const bulbRadius = Math.max(2.8, tipWidth * 1.45);
        const beadX = tip.x + side * 0.5;
        const beadY = tip.y + bulbRadius * 0.3 + 1.5;
        ctx.beginPath();
        ctx.ellipse(
          beadX + 1.2,
          beadY + 2.2,
          bulbRadius * 1.06,
          bulbRadius * 1.14,
          0.1 * side,
          0,
          Math.PI * 2,
        );
        ctx.fillStyle = rgbaRgb(palette.shadow, 0.46);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(
          beadX,
          beadY,
          bulbRadius * 1.04,
          bulbRadius * 1.12,
          0.1 * side,
          0,
          Math.PI * 2,
        );
        ctx.fillStyle = rgbaRgb(palette.deep, 0.95);
        ctx.fill();
        const bead = ctx.createRadialGradient(
          tip.x - bulbRadius * 0.32,
          tip.y - bulbRadius * 0.18,
          Math.max(0.6, bulbRadius * 0.12),
          tip.x,
          tip.y + bulbRadius * 0.2,
          bulbRadius * 1.25,
        );
        bead.addColorStop(0, rgbaRgb(palette.hot, 0.98));
        bead.addColorStop(0.35, rgbaRgb(bodyHot, 0.98));
        bead.addColorStop(0.78, rgbaRgb(bodyRgb, 0.97));
        bead.addColorStop(1, rgbaRgb(palette.deep, 0.94));
        ctx.beginPath();
        ctx.ellipse(
          tip.x,
          tip.y + bulbRadius * 0.12,
          bulbRadius,
          bulbRadius * 1.1,
          0,
          0,
          Math.PI * 2,
        );
        ctx.fillStyle = bead;
        ctx.fill();
      }
    };

    const drawPoolBand = (pools) => {
      if (!pools.length) return;
      const active = pools
        .map((pool) => ({
          pool,
          p: smoothstep(pool.delay, pool.delay + pool.duration, sec),
        }))
        .filter((entry) => entry.p > 0);
      if (!active.length) return;

      const startU = Math.min(
        -1.04,
        Math.min(...pools.map((pool) => pool.u)) - 0.18,
      );
      const endU = Math.max(
        1.04,
        Math.max(...pools.map((pool) => pool.u)) + 0.18,
      );
      const steps = Math.max(20, Math.round(40 * detail));
      const topPoints = [];
      const bottomPoints = [];
      for (let i = 0; i <= steps; i += 1) {
        const q = i / steps;
        const u = startU + (endU - startU) * q;
        const endMask = smoothstep(0, 0.045, q) * (1 - smoothstep(0.955, 1, q));
        let bulge = 0;
        pools.forEach((pool) => {
          const p = smoothstep(pool.delay, pool.delay + pool.duration, sec);
          if (p <= 0) return;
          const halfSpan = Math.max(0.08, (pool.rx * 1.55 * volume) / halfW);
          const d = (u - pool.u) / halfSpan;
          const lobe = pool.ry * 1.5 * volume * p * Math.exp(-d * d * 1.65);
          if (lobe > bulge) bulge = lobe;
        });
        const sagWave =
          Math.sin(u * halfW * 0.1 + sec * 2.2) * 1.1 * volume +
          Math.sin(u * halfW * 0.045 - sec * 1.6 + 1.3) * 1.5 * volume;
        const thickness = Math.max(
          0,
          (3.2 * volume + bulge + sagWave) * endMask,
        );
        topPoints.push({
          x: cx + halfW * u,
          y: cy + halfH - 2.6 + Math.sin(q * Math.PI) * 0.8,
        });
        bottomPoints.push({
          x: cx + halfW * u,
          y: cy + halfH + 1.6 + thickness,
        });
      }

      const traceBand = (offsetX = 0, offsetY = 0) => {
        ctx.beginPath();
        topPoints.forEach((point, index) => {
          if (index === 0) ctx.moveTo(point.x + offsetX, point.y + offsetY);
          else ctx.lineTo(point.x + offsetX, point.y + offsetY);
        });
        for (let i = bottomPoints.length - 1; i >= 0; i -= 1) {
          ctx.lineTo(bottomPoints[i].x + offsetX, bottomPoints[i].y + offsetY);
        }
        ctx.closePath();
      };

      ctx.save();
      // Soft spill and contact shadow below the hanging mass.
      traceBand(0, 4.2);
      ctx.fillStyle = rgbaRgb(palette.base, 0.12 * heat);
      ctx.fill();
      traceBand(0, 2.2);
      ctx.fillStyle = rgbaRgb(palette.shadow, 0.46);
      ctx.fill();
      traceBand(0, 0.9);
      ctx.fillStyle = rgbaRgb(palette.deep, 0.97);
      ctx.fill();

      const bandGradient = ctx.createLinearGradient(
        0,
        cy + halfH - 4,
        0,
        cy + halfH + 42 * volume,
      );
      bandGradient.addColorStop(0, rgbaRgb(palette.deep, 0.98));
      bandGradient.addColorStop(0.16, rgbaRgb(bodyHot, 0.99));
      bandGradient.addColorStop(0.42, rgbaRgb(bodyRgb, 0.99));
      bandGradient.addColorStop(0.74, rgbaRgb(palette.mid, 0.99));
      bandGradient.addColorStop(0.94, rgbaRgb(palette.deep, 0.97));
      bandGradient.addColorStop(1, rgbaRgb(palette.shadow, 0.94));
      traceBand(0, 0);
      ctx.fillStyle = bandGradient;
      ctx.fill();

      // Internal merged lobe light, undercut shadows and glossy reflections
      // are clipped to the single continuous liquid band.
      ctx.save();
      traceBand(0, 0);
      ctx.clip();
      active.forEach(({ pool, p }) => {
        const x = cx + halfW * pool.u;
        const rx = pool.rx * 1.18 * volume;
        const ry = pool.ry * 1.1 * volume;
        const y = cy + halfH + 2 + pool.sag * 0.35 * volume;
        const lobeLight = ctx.createRadialGradient(
          x - rx * 0.32,
          y - ry * 0.5,
          Math.max(1, ry * 0.1),
          x,
          y,
          rx * 1.22,
        );
        lobeLight.addColorStop(0, rgbaRgb(palette.hot, 0.88 * p));
        lobeLight.addColorStop(0.26, rgbaRgb(bodyHot, (0.48 + 0.2 * heat) * p));
        lobeLight.addColorStop(0.62, rgbaRgb(bodyRgb, 0.14 * p));
        lobeLight.addColorStop(1, rgbaRgb(bodyRgb, 0));
        ctx.fillStyle = lobeLight;
        ctx.fillRect(x - rx * 1.3, y - ry * 2, rx * 2.6, ry * 4.2);

        const undercut = ctx.createLinearGradient(
          0,
          y + ry * 0.15,
          0,
          y + ry * 1.7,
        );
        undercut.addColorStop(0, rgbaRgb(palette.shadow, 0));
        undercut.addColorStop(1, rgbaRgb(palette.shadow, 0.54 * p));
        ctx.fillStyle = undercut;
        ctx.beginPath();
        ctx.ellipse(
          x + 1.4,
          y + ry * 0.86,
          rx * 1.04,
          ry * 1.05,
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();

        ctx.beginPath();
        ctx.ellipse(
          x - rx * 0.18,
          y - ry * 0.1,
          rx * 0.66,
          Math.max(1.4, ry * 0.2),
          -0.08,
          Math.PI * 1.04,
          Math.PI * 1.92,
        );
        ctx.strokeStyle = rgbaRgb(sheenRgb, 0.62 * p);
        ctx.lineWidth = Math.max(1.1, 1.7 * volume);
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(
          x - rx * 0.26,
          y - ry * 0.2,
          rx * 0.26,
          Math.max(0.9, ry * 0.075),
          -0.06,
          Math.PI * 1.08,
          Math.PI * 1.9,
        );
        ctx.strokeStyle = rgbaRgb(palette.hot, 0.85 * p);
        ctx.lineWidth = Math.max(0.9, 1.1 * volume);
        ctx.stroke();
        if (energyFade > 0.03) {
          // Blue-white plasma reflection running across the hot pool surface.
          ctx.beginPath();
          ctx.ellipse(
            x - rx * 0.06,
            y - ry * 0.06,
            rx * 0.5,
            Math.max(1.2, ry * 0.14),
            -0.05,
            Math.PI * 1.12,
            Math.PI * 1.86,
          );
          ctx.strokeStyle = rgbaRgb(
            ELECTRIC.hot,
            0.52 *
              energyFade *
              p *
              (0.7 + 0.3 * Math.sin(sec * 28 + pool.phase)),
          );
          ctx.lineWidth = Math.max(0.9, 1.0 * volume);
          ctx.lineCap = 'round';
          ctx.stroke();
        }
      });

      const seamGradient = ctx.createLinearGradient(
        0,
        cy + halfH - 4,
        0,
        cy + halfH + 10 * volume,
      );
      seamGradient.addColorStop(0, rgbaRgb(palette.deep, 0.72));
      seamGradient.addColorStop(
        0.45,
        rgbaRgb(palette.hot, 0.85 * (0.35 + 0.65 * heat)),
      );
      seamGradient.addColorStop(1, rgbaRgb(bodyHot, 0));
      ctx.fillStyle = seamGradient;
      ctx.fillRect(
        cx + halfW * startU,
        cy + halfH - 4,
        halfW * (endU - startU),
        14 * volume,
      );
      ctx.restore();
      ctx.restore();
    };

    const drawDrip = (drip) => {
      const p = smoothstep(drip.delay, drip.delay + drip.duration, sec);
      if (p <= 0) return;
      const x0 = cx + halfW * drip.u;
      const poolY = cy + halfH + 2;
      const length = drip.length * volume * p * (0.9 + 0.1 * p);
      if (length <= 0.5) return;
      const sway =
        Math.sin(p * Math.PI * 1.08 + drip.phase) *
        drip.sway *
        p *
        (0.45 + 0.55 * p);
      const neckTop = drip.width * volume * 0.92;
      const neckMin = drip.width * volume * 0.3;
      const bulbRadius = Math.max(
        2.8,
        drip.width * volume * 1.24 * (0.7 + 0.3 * p),
      );
      const points = [];
      const widths = [];
      const steps = 12;
      for (let i = 0; i <= steps; i += 1) {
        const q = i / steps;
        const x =
          x0 +
          sway * Math.pow(q, 1.5) +
          Math.sin(q * 5.2 + drip.phase + sec * 2.4) * 1.25 * p * q;
        const y = poolY + length * q;
        points.push({ x, y });
        let halfWidth;
        if (q < 0.62) {
          halfWidth = neckTop + (neckMin - neckTop) * smoothstep(0, 0.58, q);
        } else {
          halfWidth =
            neckMin + (bulbRadius - neckMin) * smoothstep(0.58, 0.95, q);
        }
        halfWidth *= 1 + 0.1 * Math.sin(q * 7.5 - sec * 3.2 + drip.phase);
        widths.push(halfWidth);
      }
      const tip = points[points.length - 1];
      const tipY = tip.y + bulbRadius * 0.5;

      fillVariableRibbon(
        ctx,
        points,
        widths.map((width) => width * 1.9 + 2.4),
        rgbaRgb(palette.base, 0.12 * heat),
        0.4,
        1.2,
      );
      fillVariableRibbon(
        ctx,
        points,
        widths.map((width) => width + 1.8),
        rgbaRgb(palette.shadow, 0.46),
        1.6,
        2.4,
      );
      ctx.beginPath();
      ctx.arc(tip.x + 1.6, tipY + 2.4, bulbRadius + 1.9, 0, Math.PI * 2);
      ctx.fillStyle = rgbaRgb(palette.shadow, 0.46);
      ctx.fill();

      fillVariableRibbon(
        ctx,
        points,
        widths.map((width) => width * 1.07 + 0.8),
        rgbaRgb(palette.deep, 0.97),
      );
      ctx.beginPath();
      ctx.arc(tip.x, tipY, bulbRadius + 1.1, 0, Math.PI * 2);
      ctx.fillStyle = rgbaRgb(palette.deep, 0.97);
      ctx.fill();

      const bodyGradient = ctx.createLinearGradient(
        x0,
        poolY - 2,
        x0 + sway,
        poolY + length + bulbRadius,
      );
      bodyGradient.addColorStop(0, rgbaRgb(palette.deep, 0.96));
      bodyGradient.addColorStop(0.22, rgbaRgb(bodyRgb, 0.98));
      bodyGradient.addColorStop(0.62, rgbaRgb(bodyHot, 0.98));
      bodyGradient.addColorStop(0.87, rgbaRgb(bodyRgb, 0.98));
      bodyGradient.addColorStop(1, rgbaRgb(palette.deep, 0.95));
      fillVariableRibbon(ctx, points, widths, bodyGradient);
      ctx.beginPath();
      ctx.arc(tip.x, tipY, bulbRadius, 0, Math.PI * 2);
      ctx.fillStyle = bodyGradient;
      ctx.fill();

      const bulbGlow = ctx.createRadialGradient(
        tip.x - bulbRadius * 0.35,
        tipY - bulbRadius * 0.35,
        Math.max(0.6, bulbRadius * 0.12),
        tip.x,
        tipY,
        bulbRadius * 1.1,
      );
      bulbGlow.addColorStop(0, rgbaRgb(palette.hot, 0.94));
      bulbGlow.addColorStop(0.34, rgbaRgb(bodyHot, 0.72));
      bulbGlow.addColorStop(0.78, rgbaRgb(bodyRgb, 0.34));
      bulbGlow.addColorStop(1, rgbaRgb(palette.deep, 0));
      ctx.beginPath();
      ctx.arc(tip.x, tipY, bulbRadius, 0, Math.PI * 2);
      ctx.fillStyle = bulbGlow;
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(
        tip.x - bulbRadius * 0.34,
        tipY - bulbRadius * 0.24,
        Math.max(1, bulbRadius * 0.26),
        Math.max(0.8, bulbRadius * 0.14),
        -0.45,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = rgbaRgb(palette.hot, 0.86);
      ctx.fill();

      fillVariableRibbon(
        ctx,
        points,
        widths.map((width) => Math.max(0.7, width * 0.18)),
        rgbaRgb(palette.hot, 0.64),
        -1.3,
        -0.7,
      );

      // Contact shadow where the neck joins the pool above it.
      ctx.beginPath();
      ctx.ellipse(
        x0,
        poolY + 1.4,
        Math.max(2.4, neckTop * 0.72),
        Math.max(1.4, neckTop * 0.32),
        0,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = rgbaRgb(palette.shadow, 0.36);
      ctx.fill();
    };

    if (layer === 'behind') {
      material.electricArcs
        .filter((arc) => arc.behind)
        .forEach((arc) => drawPostArc(arc, shellAlpha));
      material.electricSparks
        .filter((spark) => spark.behind)
        .forEach(drawPostSpark);
      material.backPools.forEach((glowPool) => {
        const p = smoothstep(
          glowPool.delay,
          glowPool.delay + glowPool.duration,
          sec,
        );
        if (p <= 0) return;
        const alpha = moltenAlpha * glowPool.opacity * p * 0.72;
        if (alpha <= 0.01) return;
        const x = cx + halfW * glowPool.u;
        const y = cy + halfH * glowPool.v;
        const radius =
          glowPool.radius *
          volume *
          (0.65 + 0.35 * p) *
          (0.95 + 0.05 * Math.sin(sec * 4.2 + glowPool.phase));
        const bounded = Math.min(Math.max(radius, 12), cardW * 0.8);
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const glow = ctx.createRadialGradient(x, y, 0, x, y, bounded);
        glow.addColorStop(0, rgbaRgb(palette.mid, alpha * 0.52));
        glow.addColorStop(0.34, rgbaRgb(palette.base, alpha * 0.3));
        glow.addColorStop(0.72, rgbaRgb(palette.deep, alpha * 0.12));
        glow.addColorStop(1, rgbaRgb(palette.base, 0));
        ctx.fillStyle = glow;
        ctx.fillRect(
          Math.floor(x - bounded),
          Math.floor(y - bounded),
          Math.ceil(bounded * 2),
          Math.ceil(bounded * 2),
        );
        ctx.restore();
      });
      // Tier-colored reflection pool on the floor under the card, as if the
      // molten light were catching a surface below it.
      const floorProgress = smoothstep(0.28, 1.35, sec);
      const floorAlpha = clamp01(moltenFade * floorProgress * 0.36);
      if (floorAlpha > 0.01) {
        const floorY = cy + halfH + 40 * volume;
        const floorRx = cardW * 1.12;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.translate(cx, floorY);
        ctx.scale(1, LIGHT_FLOOR_ELLIPSE_SQUASH);
        const floorGlow = ctx.createRadialGradient(0, 0, 0, 0, 0, floorRx);
        floorGlow.addColorStop(0, rgbaRgb(palette.mid, floorAlpha * 0.72));
        floorGlow.addColorStop(0.42, rgbaRgb(palette.base, floorAlpha * 0.36));
        floorGlow.addColorStop(1, rgbaRgb(palette.deep, 0));
        ctx.fillStyle = floorGlow;
        ctx.fillRect(-floorRx, -floorRx, floorRx * 2, floorRx * 2);
        ctx.restore();
      }
      material.splatter.filter((drop) => drop.behind).forEach(drawMetalSplash);
      return;
    }

    material.electricArcs
      .filter((arc) => !arc.behind)
      .forEach((arc) => drawPostArc(arc, shellAlpha));
    material.electricSparks
      .filter((spark) => !spark.behind)
      .forEach(drawPostSpark);

    if (moltenAlpha <= 0.008) return;

    // The gathering pool lights the bottom of the card and its lower rim.
    const cardSpill =
      smoothstep(0.18, 1.15, sec) * (1 - 0.4 * cool) * moltenFade;
    if (cardSpill > 0.01) {
      const spillHeight = cardH * 0.44;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const spillGradient = ctx.createLinearGradient(
        0,
        cy + halfH,
        0,
        cy + halfH - spillHeight,
      );
      spillGradient.addColorStop(0, rgbaRgb(palette.mid, 0.3 * cardSpill));
      spillGradient.addColorStop(0.3, rgbaRgb(palette.base, 0.14 * cardSpill));
      spillGradient.addColorStop(1, rgbaRgb(palette.deep, 0));
      ctx.fillStyle = spillGradient;
      traceRoundedRectPath(
        ctx,
        cx - halfW + 2,
        cy + halfH - spillHeight,
        cardW - 4,
        spillHeight,
        14,
      );
      ctx.fill();
      const rimGradient = ctx.createLinearGradient(
        cx - halfW,
        0,
        cx + halfW,
        0,
      );
      rimGradient.addColorStop(0, rgbaRgb(palette.base, 0.55 * cardSpill));
      rimGradient.addColorStop(0.5, rgbaRgb(palette.hot, 0.82 * cardSpill));
      rimGradient.addColorStop(1, rgbaRgb(palette.base, 0.55 * cardSpill));
      ctx.strokeStyle = rimGradient;
      ctx.lineCap = 'round';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - halfW + 14, cy + halfH + 1.5);
      ctx.lineTo(cx + halfW - 14, cy + halfH + 1.5);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = moltenAlpha;

    material.rimFlows.forEach(drawRimFlow);
    material.drips.forEach(drawDrip);
    drawPoolBand(material.pools);
    material.splatter.filter((drop) => !drop.behind).forEach(drawMetalSplash);

    ctx.restore();

    // Electric arcs that bridge the molten metal: a short blue-white channel
    // between two metal anchors, a contact glint and a local tier-metal
    // re-ignition glow where the discharge lands.
    const drawMetalArc = (link) => {
      const raw = (sec - link.delay) / Math.max(0.001, link.duration);
      if (raw <= 0 || raw >= 1) return;
      const env = Math.sin(Math.PI * clamp01(raw));
      const flicker =
        0.6 + 0.4 * Math.abs(Math.sin(sec * link.flickerRate + link.phase));
      const alpha = env * flicker * shellAlpha * link.opacity;
      if (alpha <= 0.02) return;
      const fromX = cx + halfW * link.startU;
      const fromY = cy + halfH * link.startV;
      const toX = cx + halfW * (link.startU + (link.endU - link.startU) * env);
      const toY = cy + halfH * (link.startV + (link.endV - link.startV) * env);
      const points = makeBoltPoints({
        startX: fromX,
        startY: fromY,
        endX: toX,
        endY: toY,
        segments: 6,
        jitter: link.jag,
        phase: sec * link.flickerRate * 0.3 + link.phase,
        seed: material.seed + link.phase,
      });
      strokeElectricalPoints(ctx, points, link.width, alpha, {
        composite: 'screen',
        hotCore: true,
        taper: 0.78,
        pinchSeed: link.phase,
      });
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const radius = 13 + 5 * flicker;
      const glint = ctx.createRadialGradient(toX, toY, 0, toX, toY, radius);
      glint.addColorStop(0, rgbaRgb(ELECTRIC.white, alpha * 0.95));
      glint.addColorStop(0.28, rgbaRgb(ELECTRIC.hot, alpha * 0.6));
      glint.addColorStop(0.62, rgbaRgb(ELECTRIC.cyan, alpha * 0.24));
      glint.addColorStop(1, rgbaRgb(ELECTRIC.blue, 0));
      ctx.fillStyle = glint;
      ctx.fillRect(toX - radius, toY - radius, radius * 2, radius * 2);
      const hotRadius = radius * 1.9;
      const hotSpot = ctx.createRadialGradient(
        toX,
        toY,
        0,
        toX,
        toY,
        hotRadius,
      );
      hotSpot.addColorStop(0, rgbaRgb(palette.hot, alpha * 0.5));
      hotSpot.addColorStop(0.5, rgbaRgb(bodyRgb, alpha * 0.22));
      hotSpot.addColorStop(1, rgbaRgb(palette.base, 0));
      ctx.fillStyle = hotSpot;
      ctx.fillRect(
        toX - hotRadius,
        toY - hotRadius,
        hotRadius * 2,
        hotRadius * 2,
      );
      ctx.restore();
    };
    material.metalArcs.forEach(drawMetalArc);
  };

  const renderCanvas = (timestamp) => {
    const transactionId = audioTransactionIdRef.current;
    rafRef.current = null;
    if (!isMountedRef.current || shouldReduceMotion) return;
    if (completedTransactionRef.current === transactionId) return;
    if (!isGeneratingRef.current) return;
    if (!bgCanvasRef.current) {
      handleRevealFailure(transactionId);
      return;
    }
    if (!rafStartTimeRef.current) rafStartTimeRef.current = timestamp;

    const elapsed = (timestamp - rafStartTimeRef.current) / 1000;
    const bgCtx = getCanvas2DContext(bgCanvasRef.current);
    const fgCtx = fgCanvasRef.current
      ? getCanvas2DContext(fgCanvasRef.current)
      : null;
    // Both passes are required for the complete reveal; fail open if either
    // 2D context cannot be created.
    if (!bgCtx || !fgCtx) {
      handleRevealFailure(transactionId);
      return;
    }
    const w = bgCanvasRef.current.width;
    const h = bgCanvasRef.current.height;
    const { cx, cy, w: cardW, h: cardH } = cardMetricsRef.current;
    const tier = activeTierRef.current;
    const totalHits = TIER_HITS[tier] || 3;
    const finalHitStartTime = (totalHits - 1) * HIT_DURATION;
    const maxLifetime = finalHitStartTime + FINAL_HIT_DISSIPATE;

    try {
      bgCtx.clearRect(0, 0, w, h);
      if (fgCtx) fgCtx.clearRect(0, 0, w, h);

      bgCtx.save();
      bgCtx.globalCompositeOperation = 'screen';
      if (fgCtx) {
        fgCtx.save();
        fgCtx.globalCompositeOperation = 'source-over';
      }

      try {
        const tierPower =
          tier === 'flagship' ? 1.85 : tier === 'premium' ? 1.35 : 1;
        const electricRgb = ELECTRIC.blue.join(', ');
        const sparkSeed = particlesRef.current?.seed ?? 0;
        let activeHitIndex = Math.floor(elapsed / HIT_DURATION);
        let hitLocalTime = elapsed % HIT_DURATION;

        // Force final hit state once its window starts.
        if (elapsed >= finalHitStartTime) {
          activeHitIndex = totalHits - 1;
          hitLocalTime = elapsed - finalHitStartTime;
        }

        if (activeHitIndex < totalHits) {
          const isFinalHit = activeHitIndex === totalHits - 1;
          const intensityMult = isFinalHit
            ? tierPower * (tier === 'flagship' ? 1.15 : 1)
            : Math.min(tierPower, 1.3);
          const hitSeed = sparkSeed + activeHitIndex * 2.7;

          // Beam origin: alternate corners for visual interest.
          const originX = activeHitIndex % 2 === 0 ? 0 : w;
          const originY =
            activeHitIndex % 3 === 0 ? 0 : activeHitIndex % 3 === 1 ? h : h / 2;

          const profileScale = particlesRef.current?.profileScale ?? 1;
          const detail = profileScale < 0.9 ? 0.72 : 1;
          const time = elapsed;
          const finalContactTime = finalHitStartTime + HIT_CONTACT_OFFSET;
          const flipEndTime = finalHitStartTime + FINAL_FLIP_END;
          const fallbackMetrics = { cx, cy, w: cardW, h: cardH };
          const liveMetrics =
            readCardMetrics(cardRef.current) ?? fallbackMetrics;
          const projectedWidth = readProjectedCardWidth(
            liveMetrics.w,
            cardFlipRef.current,
          );
          // Live capture frame: follows the card's real position, scale and
          // projected flip width so hooks, tethers and outline light stay
          // attached through every knock, rebound and the 3D flip.
          const captureFrame = {
            cx: liveMetrics.cx,
            cy: liveMetrics.cy,
            w: Math.max(
              CARD_THICKNESS_PX,
              Math.min(liveMetrics.w, projectedWidth),
            ),
            h: liveMetrics.h,
          };

          // Progressive capture: completed hits latch perimeter sites in order,
          // and the final hit completes the grip before the flip starts.
          const completedBeforeHit = isFinalHit
            ? totalHits - 1
            : activeHitIndex;
          const captureLevel = clamp01(
            (completedBeforeHit +
              smoothstep(
                HIT_CONTACT_OFFSET,
                isFinalHit ? FINAL_FLIP_TIME : 0.64,
                hitLocalTime,
              )) /
              totalHits,
          );
          const gatherProgress = clamp01(
            elapsed / Math.max(0.4, finalContactTime),
          );
          const flipTracking =
            elapsed > finalContactTime
              ? smoothstep(finalContactTime, flipEndTime, elapsed)
              : 0;
          const lockProgress =
            isFinalHit && hitLocalTime >= HIT_CONTACT_OFFSET
              ? clamp01(
                  (hitLocalTime - HIT_CONTACT_OFFSET) /
                    Math.max(0.01, FINAL_FLIP_TIME - HIT_CONTACT_OFFSET),
                )
              : 0;

          if (elapsed < flipEndTime) {
            // Universal blue-white ambient plasma glow behind the live card.
            const ambPulse =
              0.62 + 0.38 * Math.abs(Math.sin(elapsed * 3.6 + sparkSeed));
            const glowAlpha =
              (0.06 + 0.1 * gatherProgress) *
              ambPulse *
              (0.9 + intensityMult * 0.25);
            if (glowAlpha > 0.01) {
              bgCtx.save();
              const envGlowRad = liveMetrics.w * 1.5;
              const envGlow = bgCtx.createRadialGradient(
                liveMetrics.cx,
                liveMetrics.cy,
                liveMetrics.w * 0.3,
                liveMetrics.cx,
                liveMetrics.cy,
                envGlowRad,
              );
              envGlow.addColorStop(
                0,
                `rgba(${electricRgb}, ${Math.min(1, glowAlpha)})`,
              );
              envGlow.addColorStop(
                0.5,
                `rgba(${electricRgb}, ${Math.min(1, glowAlpha * 0.4)})`,
              );
              envGlow.addColorStop(1, `rgba(${electricRgb}, 0)`);
              bgCtx.fillStyle = envGlow;
              bgCtx.globalCompositeOperation = 'screen';
              bgCtx.fillRect(
                liveMetrics.cx - envGlowRad,
                liveMetrics.cy - envGlowRad,
                envGlowRad * 2,
                envGlowRad * 2,
              );
              bgCtx.restore();
            }

            // The magic gathers purposefully around the card before, between
            // and during strikes, then keeps following the card through the flip.
            drawPlasmaGather({
              bgCtx,
              fgCtx,
              frame: captureFrame,
              originX,
              originY,
              progress: gatherProgress,
              captureLevel,
              power: tierPower,
              detail,
              time,
              seed: sparkSeed + (isFinalHit ? 5.7 : 1.3),
              lock: lockProgress,
              tracking: flipTracking,
            });

            // Persistent capture hooks, tethers, outline light, wash and final grip.
            drawPlasmaCapture({
              bgCtx,
              fgCtx,
              frame: captureFrame,
              originX,
              originY,
              captureLevel,
              hitLocalTime,
              isFinal: isFinalHit,
              power: tierPower,
              detail,
              time,
              seed: hitSeed,
              lock: lockProgress,
            });

            if (!isFinalHit) {
              // Approach (0 -> 0.4 s) reaches the live card edge exactly on the
              // existing contact milestone, then wrap currents hug the live box.
              const P_CONTACT = HIT_CONTACT_OFFSET;
              const P_WRAP_END = 0.92;
              const P_FADE_START = 1.06;
              const P_RETRACT = 1.46;
              if (hitLocalTime < P_RETRACT) {
                let alpha = 1;
                let wrapProgress = 0;
                let approachParam = 0;
                if (hitLocalTime < P_CONTACT) {
                  approachParam = (hitLocalTime / P_CONTACT) * 0.5 - 0.5;
                } else if (hitLocalTime < P_WRAP_END) {
                  wrapProgress = smoothstep(
                    P_CONTACT,
                    P_WRAP_END,
                    hitLocalTime,
                  );
                } else if (hitLocalTime < P_FADE_START) {
                  wrapProgress = 1;
                } else {
                  wrapProgress = 1;
                  const t =
                    (hitLocalTime - P_FADE_START) / (P_RETRACT - P_FADE_START);
                  alpha = 1 - t;
                }

                if (alpha > 0) {
                  const beamWidth = 7.6 + intensityMult * 1.7;
                  const approachProgress =
                    hitLocalTime < P_CONTACT ? approachParam : wrapProgress;
                  const contactAngle = Math.atan2(
                    originY - captureFrame.cy,
                    originX - captureFrame.cx,
                  );
                  const contactPoint = cardPerimeterPointAtAngle(
                    captureFrame,
                    contactAngle,
                  );
                  const secondaryPoint = cardPerimeterPointAtAngle(
                    captureFrame,
                    contactAngle + 0.42,
                  );
                  const radius = captureFrame.w * 0.56;
                  const radiusY = captureFrame.h * 0.56;
                  drawElectricalStrike({
                    bgCtx,
                    fgCtx,
                    originX,
                    originY,
                    targetX: captureFrame.cx,
                    targetY: captureFrame.cy,
                    radius,
                    radiusY,
                    minRadius: 12,
                    contactX: contactPoint.x,
                    contactY: contactPoint.y,
                    wrapProgress: approachProgress,
                    width: beamWidth,
                    alpha: alpha * 0.96,
                    intensity: intensityMult,
                    timestamp,
                    hitLocalTime,
                    seed: hitSeed,
                  });
                  drawElectricalStrike({
                    bgCtx,
                    fgCtx,
                    originX,
                    originY,
                    targetX: captureFrame.cx,
                    targetY: captureFrame.cy,
                    radius: radius + 10,
                    radiusY: radiusY + 10,
                    minRadius: 12,
                    contactX: secondaryPoint.x,
                    contactY: secondaryPoint.y,
                    wrapProgress: approachProgress * 0.86,
                    width: beamWidth * 0.55,
                    alpha: alpha * 0.68,
                    intensity: intensityMult * 0.9,
                    isSecondary: true,
                    timestamp,
                    hitLocalTime,
                    seed: hitSeed + 3.1,
                  });
                  // Rim light follows the card's live box during the shake.
                  const strikeEnergy =
                    hitLocalTime < P_CONTACT
                      ? smoothstep(P_CONTACT * 0.5, P_CONTACT, hitLocalTime) *
                        0.6
                      : (1 -
                          smoothstep(P_FADE_START, P_RETRACT, hitLocalTime)) *
                        alpha;
                  drawCardStrikeLighting({
                    bgCtx,
                    fgCtx,
                    ...liveMetrics,
                    originX,
                    originY,
                    energy: strikeEnergy,
                  });
                }
              }
            } else {
              // FINAL HIT: approach -> decisive latch/grip -> live-tracked flip.
              const F_CONTACT = HIT_CONTACT_OFFSET;
              const F_GRIP_END = FINAL_FLIP_TIME;
              let alpha = 1;
              let wrapProgress = 0;
              let approachParam = 0;
              if (hitLocalTime < F_CONTACT) {
                approachParam = (hitLocalTime / F_CONTACT) * 0.5 - 0.5;
              } else {
                wrapProgress = smoothstep(F_CONTACT, F_GRIP_END, hitLocalTime);
                if (
                  hitLocalTime > F_GRIP_END - 0.2 &&
                  hitLocalTime < F_GRIP_END
                ) {
                  alpha = 1 + 0.35 * Math.abs(Math.sin(elapsed * 42));
                }
              }

              const beamWidth = 10.5 * intensityMult + 2;
              const lockTightness =
                1 - 0.09 * lockProgress - 0.05 * flipTracking;
              const radius = Math.max(
                CARD_THICKNESS_PX * 0.5,
                captureFrame.w * 0.56 * lockTightness,
              );
              const radiusY = Math.max(
                20,
                captureFrame.h * 0.56 * lockTightness,
              );
              const approachProgress =
                hitLocalTime < F_CONTACT ? approachParam : wrapProgress;
              const contactAngle = Math.atan2(
                originY - captureFrame.cy,
                originX - captureFrame.cx,
              );
              const contactPoint = cardPerimeterPointAtAngle(
                captureFrame,
                contactAngle,
              );
              const secondaryPoint = cardPerimeterPointAtAngle(
                captureFrame,
                contactAngle + 0.42,
              );
              drawElectricalStrike({
                bgCtx,
                fgCtx,
                originX,
                originY,
                targetX: captureFrame.cx,
                targetY: captureFrame.cy,
                radius,
                radiusY,
                minRadius: 10,
                contactX: contactPoint.x,
                contactY: contactPoint.y,
                wrapProgress: approachProgress,
                width: beamWidth,
                alpha: Math.min(1.25, alpha) * 0.98,
                intensity: intensityMult,
                timestamp,
                hitLocalTime,
                seed: hitSeed,
              });
              drawElectricalStrike({
                bgCtx,
                fgCtx,
                originX,
                originY,
                targetX: captureFrame.cx,
                targetY: captureFrame.cy,
                radius: radius + 14,
                radiusY: radiusY + 14,
                minRadius: 10,
                contactX: secondaryPoint.x,
                contactY: secondaryPoint.y,
                wrapProgress: approachProgress * 0.84,
                width: beamWidth * 0.55,
                alpha: Math.min(1.1, alpha) * 0.7,
                intensity: intensityMult * 0.95,
                isSecondary: true,
                timestamp,
                hitLocalTime,
                seed: hitSeed + 4.2,
              });
              const rimWidth = readProjectedCardWidth(
                liveMetrics.w,
                cardFlipRef.current,
              );
              const finalEnergy =
                (hitLocalTime < F_CONTACT
                  ? smoothstep(F_CONTACT * 0.5, F_CONTACT, hitLocalTime) * 0.6
                  : 0.62 + 0.38 * Math.abs(Math.sin(elapsed * 7.5 + 1.3))) *
                Math.min(1.25, alpha);
              drawCardStrikeLighting({
                bgCtx,
                fgCtx,
                ...liveMetrics,
                rimWidth,
                originX,
                originY,
                energy: finalEnergy,
              });
            }
          } else if (isFinalHit) {
            const afterglowTime = hitLocalTime - FINAL_FLIP_END;
            if (afterglowTime >= 0 && afterglowTime < POST_FLIP_DISSIPATION) {
              const linearT = clamp01(afterglowTime / POST_FLIP_DISSIPATION);
              // The countdown above the card and page scroll move the card
              // while the canvases stay fixed. Re-anchor both post-flip
              // passes to its current viewport box without changing the
              // pre-flip strike aim or the seeded material progression.
              const postFlipMetrics =
                readCardMetrics(cardRef.current) ?? fallbackMetrics;
              cardMetricsRef.current = postFlipMetrics;
              // First moments after the flip: hand the captured energy into
              // the revealed card edges before the tier aftermath takes over.
              if (afterglowTime < PLASMA_CAPTURE_RELEASE_SECONDS) {
                const postFlipProjected = readProjectedCardWidth(
                  postFlipMetrics.w,
                  cardFlipRef.current,
                );
                drawCaptureRelease({
                  bgCtx,
                  fgCtx,
                  frame: {
                    cx: postFlipMetrics.cx,
                    cy: postFlipMetrics.cy,
                    w: Math.max(
                      CARD_THICKNESS_PX,
                      Math.min(postFlipMetrics.w, postFlipProjected),
                    ),
                    h: postFlipMetrics.h,
                  },
                  releaseTime: afterglowTime,
                  power: tierPower,
                  detail,
                  time: elapsed,
                  seed: sparkSeed + 8.4,
                });
              }
              drawMoltenBurnout(
                bgCtx,
                postFlipMetrics,
                tier,
                linearT,
                particlesRef.current,
                'behind',
              );
              if (fgCtx) {
                drawMoltenBurnout(
                  fgCtx,
                  postFlipMetrics,
                  tier,
                  linearT,
                  particlesRef.current,
                  'front',
                );
              }
            }
          }
        }
      } finally {
        bgCtx.restore();
        if (fgCtx) fgCtx.restore();
      }

      if (
        elapsed >= finalHitStartTime + FINAL_FLIP_END &&
        !isRevealedRef.current
      ) {
        executeRevealState(transactionId);
      }

      if (elapsed < maxLifetime) {
        rafRef.current = requestAnimationFrame(renderCanvas);
      } else {
        finishReveal(transactionId);
      }
    } catch (error) {
      handleRevealFailure(transactionId, error);
    }
  };

  const triggerCardDraw = async () => {
    if (isGeneratingRef.current || isGenerating) return;
    isGeneratingRef.current = true;
    const currentTransactionId = ++audioTransactionIdRef.current;

    stopAll();
    playButtonClick();
    const revealAudioPromise = prepareRevealAudio();

    // Copy the shared card definition before attaching this draw's quote so
    // repeated draws never mutate the LUCKY_CARDS inventory record.
    const card = {
      ...selectWeightedLuckyCard(previousCardId),
      quote: selectRandomQuote(previousQuote),
    };
    activeTierRef.current = card.tier;
    activeCardRef.current = card;
    isRevealedRef.current = false;

    setSelectedCard(card);
    setIsRevealed(false);
    setIsGenerating(true);
    setImageError(false);

    revealFailureRef.current = false;
    if (shouldReduceMotion) {
      if (cardRef.current) {
        cardRef.current.style.opacity = '1';
        cardRef.current.style.filter = 'brightness(1)';
      }
      if (cardFlipRef.current) {
        cardFlipRef.current.style.transform = 'rotateY(180deg)';
      }
    }

    // Click-time deadlines guarantee that a stalled audio decode or rendering
    // failure can never leave the reveal generating forever. Once audio
    // preparation finishes, the normal path re-anchors these timers to the
    // actual animation start so the flip and the 4.2 s aftermath stay aligned.
    const deadlineHits = Object.hasOwn(TIER_HITS, card.tier)
      ? TIER_HITS[card.tier]
      : 3;
    const deadlineFinalHitStart = Math.max(0, deadlineHits - 1) * HIT_DURATION;
    const revealDelayMs = shouldReduceMotion
      ? 0
      : Math.round((deadlineFinalHitStart + FINAL_FLIP_END) * 1000 + 150);
    const completionDelayMs = shouldReduceMotion
      ? 0
      : Math.round((deadlineFinalHitStart + FINAL_HIT_DISSIPATE) * 1000 + 350);
    const scheduleRevealDeadlineTimers = (referenceAt) => {
      if (revealTimerRef.current) {
        clearTimeout(revealTimerRef.current);
        revealTimerRef.current = null;
      }
      if (fallbackTimerRef.current) {
        clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
      revealDeadlineAtRef.current = referenceAt + revealDelayMs;
      completionDeadlineAtRef.current = referenceAt + completionDelayMs;
      revealTimerRef.current = setTimeout(() => {
        revealTimerRef.current = null;
        if (
          !isMountedRef.current ||
          audioTransactionIdRef.current !== currentTransactionId
        )
          return;
        executeRevealState(currentTransactionId);
      }, revealDelayMs);
      fallbackTimerRef.current = setTimeout(() => {
        fallbackTimerRef.current = null;
        if (
          !isMountedRef.current ||
          audioTransactionIdRef.current !== currentTransactionId
        )
          return;
        finishReveal(currentTransactionId);
      }, completionDelayMs);
    };
    scheduleRevealDeadlineTimers(performance.now());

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
          if (
            !isMountedRef.current ||
            audioTransactionIdRef.current !== currentTransactionId
          ) {
            webAudioReady = false;
            return;
          }

          const preloadSucceeded = await revealAudioPromise;

          // Do not allow a stale/unmounted draw to fall through to the Howler fallback.
          if (
            !isMountedRef.current ||
            audioTransactionIdRef.current !== currentTransactionId
          ) {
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
              'cardShake',
              'plasmaCharge',
            ];

            await Promise.all(
              requiredKeys.map(async (key) => {
                if (!audioBuffersRef.current[key]) {
                  const arrayBuffer = rawAudioDataRef.current[key];
                  if (!arrayBuffer) {
                    throw new Error(`Missing preloaded audio data for ${key}`);
                  }

                  const clonedBuffer = arrayBuffer.slice(0);
                  audioBuffersRef.current[key] =
                    await ctx.decodeAudioData(clonedBuffer);
                }
              }),
            );

            // Abort stale or unmounted operations before either audio scheduling path.
            if (
              !isMountedRef.current ||
              audioTransactionIdRef.current !== currentTransactionId
            ) {
              return;
            }

            webAudioReady = ctx.state === 'running';
          }
        } catch (err) {
          // A stale/unmounted transaction must stop here rather than scheduling fallback audio.
          if (
            !isMountedRef.current ||
            audioTransactionIdRef.current !== currentTransactionId
          ) {
            return;
          }

          webAudioReady = false;
        }
      } else {
        console.warn(
          'Web Audio API is unavailable; using Howler fallback for recognized-tier reveal audio.',
        );
      }
    }

    if (!webAudioReady) {
      await revealAudioPromise;
      if (
        !isMountedRef.current ||
        audioTransactionIdRef.current !== currentTransactionId
      ) {
        return;
      }
    }

    if (!shouldReduceMotion) {
      if (
        isRevealedRef.current ||
        completedTransactionRef.current === currentTransactionId
      ) {
        // A stalled audio preparation already hit the click-time fallback.
        // Complete instead of starting a late animation that could restart an
        // already revealed card.
        finishReveal(currentTransactionId);
        return;
      }
      if (revealFailureRef.current) return;
      // Audio preparation can outlast the click. Re-anchor the normal reveal
      // and completion deadlines to the actual animation start; the click-time
      // timers remain the bounded fallback while audio is still pending.
      scheduleRevealDeadlineTimers(performance.now());
    }

    const innerWidth = window.innerWidth;
    const innerHeight = window.innerHeight;

    const initialMetrics = readCardMetrics(cardRef.current);

    requestAnimationFrame(() => {
      if (
        !isMountedRef.current ||
        audioTransactionIdRef.current !== currentTransactionId
      )
        return;
      if (completedTransactionRef.current === currentTransactionId) return;
      if (bgCanvasRef.current) {
        if (bgCanvasRef.current.width !== innerWidth)
          bgCanvasRef.current.width = innerWidth;
        if (bgCanvasRef.current.height !== innerHeight)
          bgCanvasRef.current.height = innerHeight;
      }
      if (fgCanvasRef.current) {
        if (fgCanvasRef.current.width !== innerWidth)
          fgCanvasRef.current.width = innerWidth;
        if (fgCanvasRef.current.height !== innerHeight)
          fgCanvasRef.current.height = innerHeight;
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
    const resolvedTier = Object.hasOwn(TIER_METAL, card.tier)
      ? card.tier
      : 'standard';
    const tierRank =
      resolvedTier === 'flagship' ? 2 : resolvedTier === 'premium' ? 1 : 0;
    const tierPower =
      resolvedTier === 'flagship'
        ? 1.85
        : resolvedTier === 'premium'
          ? 1.35
          : 1;
    const tierVolume =
      resolvedTier === 'flagship'
        ? 1.24
        : resolvedTier === 'premium'
          ? 1.08
          : 0.96;
    const profile = getGraphicsProfile();
    const profileScale = profile.particleScale ?? 1;
    const detail = profileScale < 0.9 ? 0.72 : 1;
    const arcTemplates = [
      {
        startU: -1.02,
        startV: -0.92,
        endU: 0.98,
        endV: -0.88,
        jag: 10,
        width: 1.85,
        delay: 0.04,
        duration: 0.48,
        phase: 0.2,
        flickerRate: 46,
        behind: true,
        branches: 2,
        opacity: 0.9,
        segments: 10,
      },
      {
        startU: 0.96,
        startV: -0.86,
        endU: -0.72,
        endV: -0.05,
        jag: 13,
        width: 1.55,
        delay: 0.1,
        duration: 0.4,
        phase: 1.4,
        flickerRate: 54,
        behind: false,
        branches: 2,
        opacity: 0.94,
        segments: 11,
      },
      {
        startU: -0.98,
        startV: -0.62,
        endU: 0.78,
        endV: 0.12,
        jag: 12,
        width: 1.45,
        delay: 0.28,
        duration: 0.38,
        phase: 2.7,
        flickerRate: 50,
        behind: false,
        branches: 1,
        opacity: 0.9,
        segments: 11,
      },
      {
        startU: 1.04,
        startV: -0.9,
        endU: 1.02,
        endV: 0.86,
        jag: 9,
        width: 1.75,
        delay: 0.18,
        duration: 0.46,
        phase: 4.1,
        flickerRate: 44,
        behind: true,
        branches: 2,
        opacity: 0.88,
        segments: 10,
      },
      {
        startU: 0.98,
        startV: 0.2,
        endU: -0.68,
        endV: 0.82,
        jag: 12,
        width: 1.5,
        delay: 0.44,
        duration: 0.4,
        phase: 0.9,
        flickerRate: 56,
        behind: false,
        branches: 2,
        opacity: 0.92,
        segments: 11,
      },
      {
        startU: 0.98,
        startV: 0.94,
        endU: -0.96,
        endV: 0.9,
        jag: 10,
        width: 1.65,
        delay: 0.36,
        duration: 0.48,
        phase: 2.1,
        flickerRate: 42,
        behind: true,
        branches: 2,
        opacity: 0.86,
        segments: 10,
      },
      {
        startU: -1.02,
        startV: -0.28,
        endU: -0.96,
        endV: 0.74,
        jag: 9,
        width: 1.6,
        delay: 0.56,
        duration: 0.42,
        phase: 3.6,
        flickerRate: 52,
        behind: false,
        branches: 1,
        opacity: 0.9,
        segments: 10,
      },
      {
        startU: 0.64,
        startV: -0.6,
        endU: 0.35,
        endV: 0.55,
        jag: 10,
        width: 1.25,
        delay: 0.72,
        duration: 0.32,
        phase: 5.0,
        flickerRate: 62,
        behind: false,
        branches: 1,
        opacity: 0.86,
        segments: 8,
      },
      {
        startU: -0.5,
        startV: -0.5,
        endU: -0.2,
        endV: 0.6,
        jag: 10,
        width: 1.25,
        delay: 0.96,
        duration: 0.32,
        phase: 1.8,
        flickerRate: 60,
        behind: false,
        branches: 1,
        opacity: 0.84,
        segments: 8,
      },
      {
        startU: -0.98,
        startV: -0.98,
        endU: 0.9,
        endV: -0.92,
        jag: 11,
        width: 1.55,
        delay: 0.85,
        duration: 0.4,
        phase: 3.1,
        flickerRate: 48,
        behind: true,
        branches: 1,
        opacity: 0.82,
        segments: 10,
      },
      {
        startU: -0.9,
        startV: -0.75,
        endU: 0.1,
        endV: -0.9,
        jag: 8,
        width: 1.3,
        delay: 1.18,
        duration: 0.34,
        phase: 4.7,
        flickerRate: 58,
        behind: false,
        branches: 1,
        opacity: 0.82,
        segments: 8,
      },
      {
        startU: 0.85,
        startV: 0.62,
        endU: 0.15,
        endV: 0.86,
        jag: 9,
        width: 1.3,
        delay: 1.36,
        duration: 0.32,
        phase: 0.4,
        flickerRate: 64,
        behind: false,
        branches: 1,
        opacity: 0.78,
        segments: 8,
      },
      {
        startU: 0.72,
        startV: -0.95,
        endU: -0.3,
        endV: 0.78,
        jag: 12,
        width: 1.5,
        delay: 1.48,
        duration: 0.38,
        phase: 2.2,
        flickerRate: 56,
        behind: false,
        branches: 1,
        opacity: 0.86,
        segments: 9,
      },
      {
        startU: -1.04,
        startV: 0.78,
        endU: 1.0,
        endV: 0.82,
        jag: 10,
        width: 1.85,
        delay: 1.9,
        duration: 0.55,
        phase: 0.8,
        flickerRate: 48,
        behind: true,
        branches: 2,
        opacity: 0.9,
        segments: 10,
      },
      {
        startU: 1.0,
        startV: -0.48,
        endU: -0.85,
        endV: 0.46,
        jag: 12,
        width: 1.6,
        delay: 2.02,
        duration: 0.52,
        phase: 3.7,
        flickerRate: 58,
        behind: false,
        branches: 1,
        opacity: 0.94,
        segments: 9,
      },
      {
        startU: -0.95,
        startV: -0.88,
        endU: 0.96,
        endV: -0.82,
        jag: 11,
        width: 1.75,
        delay: 1.82,
        duration: 0.58,
        phase: 5.2,
        flickerRate: 46,
        behind: true,
        branches: 1,
        opacity: 0.88,
        segments: 10,
      },
      {
        startU: -1.02,
        startV: -0.8,
        endU: 1.0,
        endV: 0.74,
        jag: 11,
        width: 1.7,
        delay: 2.14,
        duration: 0.54,
        phase: 1.9,
        flickerRate: 52,
        behind: true,
        branches: 2,
        opacity: 0.84,
        segments: 10,
      },
      {
        startU: 0.98,
        startV: 0.82,
        endU: -0.9,
        endV: -0.68,
        jag: 12,
        width: 1.55,
        delay: 2.22,
        duration: 0.5,
        phase: 4.3,
        flickerRate: 56,
        behind: false,
        branches: 1,
        opacity: 0.86,
        segments: 9,
      },
      {
        startU: 0.98,
        startV: 0.12,
        endU: -0.94,
        endV: -0.36,
        jag: 11,
        width: 1.5,
        delay: 2.4,
        duration: 0.5,
        phase: 0.6,
        flickerRate: 50,
        behind: true,
        branches: 1,
        opacity: 0.76,
        segments: 9,
      },
      {
        startU: -0.92,
        startV: -0.42,
        endU: 0.84,
        endV: 0.38,
        jag: 10,
        width: 1.35,
        delay: 2.5,
        duration: 0.46,
        phase: 3.1,
        flickerRate: 60,
        behind: false,
        branches: 1,
        opacity: 0.78,
        segments: 8,
      },
    ];
    const arcSelection =
      detail < 0.9
        ? [0, 1, 3, 4, 6, 12, 13, 14, 16, 17, 18]
        : resolvedTier === 'flagship'
          ? [
              0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18,
              19,
            ]
          : resolvedTier === 'premium'
            ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 13, 14, 15, 16, 17, 18, 19]
            : [0, 1, 2, 3, 4, 5, 6, 12, 13, 14, 15, 16, 17, 18, 19];
    const sparkCount = Math.max(8, Math.round((9 + tierRank * 3) * detail));
    const splashCount = Math.max(6, Math.round((8 + tierRank * 2) * detail));
    const sparkAnchors = [
      [-1.0, -0.7],
      [1.0, -0.82],
      [0.98, 0.1],
      [-1.0, 0.25],
      [-0.5, 1.0],
      [0.55, 1.0],
      [1.04, 0.78],
      [-0.88, -0.98],
      [0.2, -1.0],
    ];
    const splashAnchors = [
      [-0.94, 0.3, -1],
      [0.95, 0.24, 1],
      [-0.55, 0.97, 0],
      [0.5, 0.97, 0],
      [0.9, 0.66, 1],
      [-0.82, 0.58, -1],
    ];
    const allDrips = [
      {
        u: -0.3,
        v: 1,
        length: 58,
        sway: -5,
        width: 12.5,
        delay: 1.06,
        duration: 1.55,
        phase: 0.7,
      },
      {
        u: 0.44,
        v: 1,
        length: 74,
        sway: 5.5,
        width: 14.5,
        delay: 1.18,
        duration: 1.65,
        phase: 2.5,
      },
    ];
    // Short arcs that bridge molten-metal anchors while the electrical
    // aftermath is still alive. Standard keeps three, Premium five, Flagship
    // all six; the condensed profile keeps three.
    const metalArcTemplates = [
      {
        startU: 1.01,
        startV: 0.86,
        endU: 0.56,
        endV: 1.03,
        delay: 0.98,
        duration: 0.36,
        phase: 0.7,
        flickerRate: 52,
        width: 1.5,
        jag: 7,
        opacity: 0.95,
      },
      {
        startU: -1.01,
        startV: 0.84,
        endU: -0.52,
        endV: 1.03,
        delay: 1.18,
        duration: 0.34,
        phase: 2.3,
        flickerRate: 47,
        width: 1.45,
        jag: 7,
        opacity: 0.92,
      },
      {
        startU: -0.3,
        startV: 1.05,
        endU: 0.1,
        endV: 1.02,
        delay: 1.34,
        duration: 0.34,
        phase: 3.6,
        flickerRate: 58,
        width: 1.55,
        jag: 6,
        opacity: 0.96,
      },
      {
        startU: 0.44,
        startV: 1.07,
        endU: 0.8,
        endV: 0.99,
        delay: 1.62,
        duration: 0.32,
        phase: 4.4,
        flickerRate: 50,
        width: 1.4,
        jag: 6,
        opacity: 0.9,
      },
      {
        startU: -1.01,
        startV: 0.62,
        endU: -0.22,
        endV: 1.03,
        delay: 1.86,
        duration: 0.34,
        phase: 5.3,
        flickerRate: 55,
        width: 1.5,
        jag: 9,
        opacity: 0.9,
      },
      {
        startU: 1.01,
        startV: 0.58,
        endU: 0.3,
        endV: 1.03,
        delay: 2.02,
        duration: 0.32,
        phase: 2.9,
        flickerRate: 60,
        width: 1.45,
        jag: 9,
        opacity: 0.88,
      },
    ];
    const metalArcSelection =
      detail < 0.9
        ? [0, 2, 4]
        : resolvedTier === 'flagship'
          ? [0, 1, 2, 3, 4, 5]
          : resolvedTier === 'premium'
            ? [0, 1, 2, 3, 4]
            : [0, 2, 4];
    particlesRef.current = {
      seed: Math.random() * Math.PI * 2,
      tier: resolvedTier,
      tierRank,
      tierPower,
      tierVolume,
      profileScale,
      detail,
      rimFlows: [
        {
          edge: 'right',
          start: -0.78,
          end: 0.99,
          width: 11.8,
          wobble: 4.6,
          bow: 7.5,
          delay: 0.08,
          duration: 1.1,
          phase: 0.7,
        },
        {
          edge: 'left',
          start: -0.62,
          end: 0.99,
          width: 12.4,
          wobble: 4.2,
          bow: -7,
          delay: 0.16,
          duration: 1.24,
          phase: 2.5,
        },
        {
          edge: 'top',
          start: -0.62,
          end: 0.55,
          width: 3.8,
          wobble: 1.8,
          bow: 0,
          delay: 0.1,
          duration: 0.82,
          phase: 4.0,
        },
        {
          edge: 'bottom',
          start: -0.9,
          end: 0.9,
          width: 8.6,
          wobble: 1.9,
          bow: 4.5,
          delay: 0.52,
          duration: 1.18,
          phase: 3.1,
        },
      ],
      pools: [
        {
          u: -0.66,
          v: 0.99,
          rx: 18,
          ry: 11.5,
          sag: 5.5,
          delay: 0.68,
          duration: 0.98,
          phase: 0.55,
        },
        {
          u: -0.36,
          v: 1.0,
          rx: 23,
          ry: 13.5,
          sag: 6.8,
          delay: 0.78,
          duration: 1.0,
          phase: 1.65,
        },
        {
          u: -0.02,
          v: 1.0,
          rx: 25,
          ry: 14,
          sag: 7.2,
          delay: 0.86,
          duration: 1.0,
          phase: 2.75,
        },
        {
          u: 0.34,
          v: 1.0,
          rx: 23,
          ry: 13.5,
          sag: 6.8,
          delay: 0.92,
          duration: 1.02,
          phase: 3.85,
        },
        {
          u: 0.64,
          v: 0.99,
          rx: 19,
          ry: 12,
          sag: 5.8,
          delay: 0.82,
          duration: 0.98,
          phase: 4.95,
        },
      ],
      backPools: [
        {
          u: -0.85,
          v: 0.55,
          radius: 70,
          opacity: 0.42,
          delay: 0.28,
          duration: 1.1,
          phase: 0.4,
        },
        {
          u: 0.86,
          v: 0.5,
          radius: 74,
          opacity: 0.44,
          delay: 0.36,
          duration: 1.15,
          phase: 1.9,
        },
        {
          u: -0.38,
          v: 0.98,
          radius: 86,
          opacity: 0.5,
          delay: 0.62,
          duration: 1.2,
          phase: 3.1,
        },
        {
          u: 0.34,
          v: 0.98,
          radius: 90,
          opacity: 0.52,
          delay: 0.7,
          duration: 1.25,
          phase: 4.4,
        },
        {
          u: 0.0,
          v: 0.82,
          radius: 105,
          opacity: 0.32,
          delay: 0.5,
          duration: 1.2,
          phase: 5.2,
        },
      ],
      electricArcs: arcSelection.map((index) => arcTemplates[index]),
      electricSparks: Array.from({ length: sparkCount }, (_, index) => {
        const [au, av] = sparkAnchors[index % sparkAnchors.length];
        const outward = Math.atan2(av, au) + (Math.random() - 0.5) * 1.15;
        return {
          startU: au,
          startV: av,
          angle: outward,
          distance: 24 + Math.random() * 34,
          life: 0.38 + Math.random() * 0.3,
          tail: 7 + Math.random() * 8,
          width: 0.95 + Math.random() * 0.5,
          gravity: 12 + Math.random() * 18,
          delay: 0.08 + (index / sparkCount) * 1.62 + Math.random() * 0.1,
          opacity: 0.66 + Math.random() * 0.28,
          flickerRate: 38 + Math.random() * 20,
          phase: index * 1.7 + Math.random() * 1.4,
          behind: index % 4 === 0,
        };
      }),
      metalArcs: metalArcSelection.map((index) => metalArcTemplates[index]),
      drips: resolvedTier === 'standard' ? [allDrips[0]] : allDrips,
      splatter: Array.from({ length: splashCount }, (_, index) => {
        const [au, av, side] = splashAnchors[index % splashAnchors.length];
        return {
          u: au,
          v: av,
          vx: side * (7 + Math.random() * 14) + (Math.random() - 0.5) * 8,
          vy: -5 + Math.random() * 14,
          gravity: 19 + Math.random() * 16,
          size: 1.5 + Math.random() * 1.4,
          opacity: 0.56 + Math.random() * 0.28,
          delay: 0.46 + Math.random() * 0.92,
          duration: 0.42 + Math.random() * 0.3,
          angle: Math.random() * Math.PI,
          behind: index % 4 === 0,
        };
      }),
    };

    // --- NEW FRAMER MOTION CHOREOGRAPHY ---
    const sequence = [];
    const totalHits = TIER_HITS[card.tier] || 3;
    const finalHitStartTime = (totalHits - 1) * HIT_DURATION;

    // Initial prep: reset every property the sequence animates so a repeated
    // draw or an interrupted run starts from a clean baseline.
    sequence.push([
      cardRef.current,
      {
        x: 0,
        y: 0,
        scale: 1.0,
        rotateX: 0,
        rotateY: 0,
        rotateZ: 0,
        opacity: 1,
        filter: 'brightness(0.7)',
      },
      { duration: 0 },
    ]);
    sequence.push([cardFlipRef.current, { rotateY: 0 }, { duration: 0 }]);
    [
      backShadeRef,
      frontShadeRef,
      backPlasmaRef,
      plasmaLightRef,
      moltenLightRef,
    ].forEach((ref) => {
      if (ref.current) {
        sequence.push([ref.current, { opacity: 0 }, { duration: 0 }]);
      }
    });
    if (cardShadowRef.current) {
      sequence.push([
        cardShadowRef.current,
        { opacity: 0.5, scaleX: 1, scaleY: 1 },
        { duration: 0 },
      ]);
    }
    [
      backMetalSweepRef,
      frontMetalSweepRef,
      backMetalRimRef,
      frontMetalRimRef,
    ].forEach((ref) => {
      if (ref.current) {
        sequence.push([ref.current, { opacity: 0, x: '0%' }, { duration: 0 }]);
      }
    });
    if (cardCoreShadowRef.current) {
      sequence.push([
        cardCoreShadowRef.current,
        { opacity: 0.55, scaleX: 1, scaleY: 1 },
        { duration: 0 },
      ]);
    }

    // Recognized-tier Web Audio scheduling treats audio as a single physical/cinematic
    // sound event rather than isolated MP3 triggers, with the existing Howler path
    // retained as the fallback for recognized tiers when native Web Audio is unavailable.

    // Premium/Flagship retain the verified current choreography unchanged.
    audioTimersRef.current.forEach(clearTimeout);
    audioTimersRef.current = [];
    Object.values(audioRefs.current).forEach((sound) => {
      if (sound) sound.stop();
    });
    Object.values(standardAudioRefs.current).forEach((sound) => {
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
      const scheduleWebAudio = (
        bufferKey,
        delaySec,
        volume,
        fadeDurationSec = 0,
        seekOffsetSec = 0,
        durationSec = null,
        ramp = null,
      ) => {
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

        // Optional tension build (used by the continuous plasma-charge bed):
        // the bed starts quiet and ramps to its tier peak by the target time.
        if (ramp) {
          gainNode.gain.linearRampToValueAtTime(
            ramp.to,
            startTime + ramp.duration,
          );
        }

        if (fadeDurationSec > 0 && durationSec !== null) {
          const fadeStartTime = startTime + durationSec - fadeDurationSec;
          // Hold the sustained volume until the fade starts
          gainNode.gain.setValueAtTime(
            ramp ? ramp.to : volume,
            Math.max(
              startTime + (ramp ? ramp.duration : attackSec),
              fadeStartTime,
            ),
          );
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

      // Continuous plasma-charge bed: starts at reveal start, ramps with the
      // gathering energy to its tier peak at final contact, holds through the
      // latch and fades across the flip. No new audio system or clock.
      const finalContactForAudio =
        finalHitStartTimeForAudio + HIT_CONTACT_OFFSET;
      const plasmaChargePeak =
        card.tier === 'flagship' ? 0.58 : card.tier === 'premium' ? 0.52 : 0.46;
      scheduleWebAudio(
        'plasmaCharge',
        0,
        0.05,
        1.6,
        0,
        finalFlipEndForAudio + 0.4,
        { to: plasmaChargePeak, duration: Math.max(0.3, finalContactForAudio) },
      );

      for (let i = 0; i < totalHitsForAudio; i += 1) {
        const hitStart = i * HIT_DURATION;
        const contact = hitStart + HIT_CONTACT_OFFSET;
        const isFinalHit = i === totalHitsForAudio - 1;

        if (isFinalHit) {
          // Standard final beam is intentionally distinct from the two strike/miss beams.
          scheduleWebAudio('finalBeam', hitStart, 0.68, 0.9, 0.45, 1.45);
        } else {
          // Regular beam: clean sci-fi energy shot, with its measured peak landing at visual contact.
          scheduleWebAudio(
            'beamShot',
            hitStart,
            0.46 + i * 0.035,
            0.5,
            0,
            0.75,
          );
        }

        // Physical card hit: start the source at its measured onset ramp so the
        // transient lands on the visual contact milestone.
        scheduleWebAudio(
          'beamImpact',
          contact - 0.02,
          isFinalHit ? 0.88 : 0.66 + i * 0.04,
          0.85,
          0.24,
          1.2,
        );

        // The first two beams physically knock the card and shake it loose.
        if (!isFinalHit) {
          scheduleWebAudio(
            'cardShake',
            contact - 0.03,
            0.15 + i * 0.02,
            0.35,
            0,
            0.62,
          );
        }

        if (isFinalHit) {
          // Mechanical lock: its two clicks land on final contact and the pull
          // into the flip.
          scheduleWebAudio('finalLock', contact - 0.04, 0.8, 0.15, 0, 0.85);

          // Broad electrical discharge begins with the flip; the source's
          // measured swell lands on the flip landing and reveal.
          scheduleWebAudio(
            'finalDischarge',
            finalFlipStartForAudio,
            0.78,
            1.5,
            1.45,
            2.7,
          );

          // Subtle card/page motion snap; the measured peak lands at flip end.
          scheduleWebAudio(
            'revealSnap',
            Math.max(0, finalFlipEndForAudio - 0.62),
            0.28,
            0.25,
            0.6,
            0.85,
          );

          // Add a few irregular, low-gain electrical flickers during the burnout so the
          // final discharge feels physically active rather than like one clean tone.
          const finalFlickers = [
            { delay: 0.2, seek: 0.08, volume: 0.1, fade: 0.06, duration: 0.18 },
            {
              delay: 0.52,
              seek: 0.42,
              volume: 0.08,
              fade: 0.05,
              duration: 0.15,
            },
            {
              delay: 0.87,
              seek: 0.74,
              volume: 0.1,
              fade: 0.07,
              duration: 0.21,
            },
            {
              delay: 1.18,
              seek: 1.02,
              volume: 0.065,
              fade: 0.05,
              duration: 0.17,
            },
          ];

          finalFlickers.forEach(({ delay, seek, volume, fade, duration }) => {
            scheduleWebAudio(
              'electricalArc',
              finalFlipStartForAudio + delay,
              volume,
              fade,
              seek,
              duration,
            );
          });

          // Electrical residue continues after the flip completes.
          const postFlipStart = finalFlipEndForAudio + 0.05;
          scheduleWebAudio('electricalArc', postFlipStart, 0.3, 1.8, 0, 2.0);
        }
      }
    } else if (hasTier && Number.isInteger(tierHits) && tierHits > 0) {
      // Howler fallback for recognized tiers when native Web Audio is unavailable or not ready
      // Mirror the plasma-charge tension bed: quiet start, ramp to the tier peak
      // by final contact, then fade across the flip and stop just after it lands.
      const finalContactForAudio =
        finalHitStartTimeForAudio + HIT_CONTACT_OFFSET;
      const plasmaChargePeak =
        card.tier === 'flagship' ? 0.58 : card.tier === 'premium' ? 0.52 : 0.46;
      const plasmaCharge = standardAudioRefs.current.plasmaCharge;
      if (plasmaCharge) {
        scheduleAudio(() => {
          const id = plasmaCharge.play();
          plasmaCharge.volume(0.05, id);
          scheduleAudio(
            () =>
              plasmaCharge.fade(
                0.05,
                plasmaChargePeak,
                Math.max(300, finalContactForAudio * 1000),
                id,
              ),
            20,
          );
          scheduleAudio(
            () => plasmaCharge.fade(plasmaChargePeak, 0, 1600, id),
            finalFlipStartForAudio * 1000,
          );
          scheduleAudio(
            () => plasmaCharge.stop(id),
            (finalFlipEndForAudio + 0.4) * 1000,
          );
        }, 0);
      }
      for (let i = 0; i < totalHitsForAudio; i += 1) {
        const hitStart = i * HIT_DURATION;
        const contact = hitStart + HIT_CONTACT_OFFSET;
        const isFinalHit = i === totalHitsForAudio - 1;

        const beam = isFinalHit
          ? standardAudioRefs.current.finalBeam
          : standardAudioRefs.current.beamShot;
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
          scheduleAudio(
            () => {
              const id = impact.play();
              impact.seek(0.24, id);
              const volume = isFinalHit ? 0.88 : 0.66 + i * 0.04;
              impact.volume(volume, id);
              scheduleAudio(() => impact.fade(volume, 0, 850, id), 350);
              scheduleAudio(() => impact.stop(id), 1200);
            },
            (contact - 0.02) * 1000,
          );
        }

        if (!isFinalHit) {
          const shake = standardAudioRefs.current.cardShake;
          if (shake) {
            scheduleAudio(
              () => {
                const id = shake.play();
                const volume = 0.15 + i * 0.02;
                shake.volume(volume, id);
                scheduleAudio(() => shake.fade(volume, 0, 350, id), 270);
                scheduleAudio(() => shake.stop(id), 620);
              },
              (contact - 0.03) * 1000,
            );
          }
        }

        if (isFinalHit) {
          const lock = standardAudioRefs.current.finalLock;
          if (lock) {
            scheduleAudio(
              () => {
                const id = lock.play();
                lock.volume(0.8, id);
                scheduleAudio(() => lock.fade(0.8, 0, 150, id), 700);
                scheduleAudio(() => lock.stop(id), 850);
              },
              (contact - 0.04) * 1000,
            );
          }

          const discharge = standardAudioRefs.current.finalDischarge;
          if (discharge) {
            scheduleAudio(() => {
              const id = discharge.play();
              discharge.seek(1.45, id);
              discharge.volume(0.78, id);
              scheduleAudio(() => discharge.fade(0.78, 0, 1500, id), 1200);
              scheduleAudio(() => discharge.stop(id), 2700);
            }, finalFlipStartForAudio * 1000);
          }

          const snap = standardAudioRefs.current.revealSnap;
          if (snap) {
            scheduleAudio(
              () => {
                const id = snap.play();
                snap.seek(0.6, id);
                snap.volume(0.28, id);
                scheduleAudio(() => snap.fade(0.28, 0, 250, id), 600);
                scheduleAudio(() => snap.stop(id), 850);
              },
              Math.max(0, finalFlipEndForAudio - 0.62) * 1000,
            );
          }

          const arc = standardAudioRefs.current.electricalArc;
          if (arc) {
            // Mirror the Web Audio micro-flicker texture in the Howler fallback.
            const finalFlickers = [
              { delay: 0.2, seek: 0.08, volume: 0.1, fade: 60, duration: 180 },
              {
                delay: 0.52,
                seek: 0.42,
                volume: 0.08,
                fade: 50,
                duration: 150,
              },
              { delay: 0.87, seek: 0.74, volume: 0.1, fade: 70, duration: 210 },
              {
                delay: 1.18,
                seek: 1.02,
                volume: 0.065,
                fade: 50,
                duration: 170,
              },
            ];

            finalFlickers.forEach(({ delay, seek, volume, fade, duration }) => {
              scheduleAudio(
                () => {
                  const id = arc.play();
                  arc.seek(seek, id);
                  arc.volume(volume, id);
                  arc.fade(volume, 0, fade, id);
                  scheduleAudio(() => arc.stop(id), duration);
                },
                (finalFlipStartForAudio + delay) * 1000,
              );
            });

            // Preserve the existing post-flip electrical residue.
            const postFlipStart = finalFlipEndForAudio + 0.05;
            scheduleAudio(() => {
              const id = arc.play();
              arc.volume(0.3, id);
              arc.fade(0.3, 0, 1800, id);
              scheduleAudio(() => arc.stop(id), 2000);
            }, postFlipStart * 1000);
          }
        }
      }
    } else {
      // Unrecognized tiers: preserve the existing legacy audio choreography unchanged.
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

        scheduleAudio(
          () => {
            const sound = audioRefs.current.beamImpact;
            if (!sound) return;
            const id = sound.play();
            const volume = isFinalHit ? 0.9 : Math.min(0.68 + i * 0.06, 0.82);
            sound.volume(volume, id);
            sound.fade(volume, 0, 1500, id);
            scheduleAudio(() => sound.stop(id), 1600);
          },
          (contact - 0.13) * 1000,
        );

        if (isFinalHit) {
          scheduleAudio(
            () => {
              const sound = audioRefs.current.finalLockOn;
              if (!sound) return;
              const id = sound.play();
              sound.volume(0.86, id);
              sound.fade(0.86, 0, 1100, id);
              scheduleAudio(() => sound.stop(id), 1150);
            },
            (hitStart + 0.18) * 1000,
          );

          scheduleAudio(() => {
            const sound = audioRefs.current.finalDischarge;
            if (!sound) return;
            const id = sound.play();
            sound.volume(0.9, id);
            sound.fade(0.9, 0, 3000, id);
            scheduleAudio(() => sound.stop(id), 3000);
          }, finalFlipStartForAudio * 1000);

          scheduleAudio(
            () => {
              const sound = audioRefs.current.revealSnap;
              if (!sound) return;
              const id = sound.play();
              sound.volume(0.52, id);
              sound.fade(0.52, 0, 2000, id);
              scheduleAudio(() => sound.stop(id), 2500);
            },
            Math.max(0, (finalFlipEndForAudio - 0.06) * 1000),
          );

          const postFlipStart = finalFlipEndForAudio + 0.06;
          scheduleAudio(() => {
            const sound = audioRefs.current.electricalArc;
            if (!sound) return;
            const id = sound.play();
            sound.volume(0.28, id);
            sound.fade(0.28, 0, 2100, id);
            scheduleAudio(() => sound.stop(id), 2200);
          }, postFlipStart * 1000);

          scheduleAudio(
            () => {
              Object.values(audioRefs.current).forEach((sound) => {
                if (sound) sound.stop();
              });
              audioTimersRef.current = [];
            },
            (postFlipStart + 4.0) * 1000,
          );
        }
      }
    }

    // Non-final hits choreography. Each contact is a directional force: the
    // card is knocked away from the beam corner, then the wrap pulls it toward
    // the beam with damped tremors and a small 3D tilt before it settles.
    for (let i = 0; i < totalHits - 1; i++) {
      // Timeline for this hit
      const hitStart = i * HIT_DURATION;
      const P_ENTER = 0.2;
      const P_WRAP = 0.4;
      const P_HOLD = 1.0;
      const P_SHAKE = 1.2;
      const { knockX, knockY } = getBeamKnockDirection(i);

      // Contact occurs at P_WRAP: impulse away from the beam corner with a
      // rebound, a squash and a brief tilt into depth.
      sequence.push([
        cardRef.current,
        {
          filter: ['brightness(1.3)', 'brightness(1.6)', 'brightness(1.35)'],
          scale: [1, 0.955, 1.012, 0.985],
          x: [0, 13 * knockX, -7 * knockX, 5 * knockX],
          y: [0, 5 * knockY, -2.5 * knockY, 2 * knockY],
          rotateZ: [0, 2.4 * knockX, -1.4 * knockX, 0.9 * knockX],
          rotateY: [0, -8 * knockX, 5 * knockX, -2 * knockX],
        },
        { at: hitStart + P_WRAP, duration: 0.2, ease: 'easeOut' },
      ]);

      // The wrap pulls the card toward the beam while it fights the grip until
      // release (P_SHAKE); the tremor damps into a beam-side lean.
      const fightDuration = P_SHAKE - P_WRAP - 0.2;
      sequence.push([
        cardRef.current,
        {
          x: [
            5 * knockX,
            1 * knockX,
            -4 * knockX,
            -2.5 * knockX,
            -5.5 * knockX,
            -3.5 * knockX,
            -5 * knockX,
            -3 * knockX,
            -2 * knockX,
            -1 * knockX,
            0,
          ],
          y: [
            2 * knockY,
            0,
            -2 * knockY,
            -1 * knockY,
            -3 * knockY,
            -1.5 * knockY,
            -2 * knockY,
            -1 * knockY,
            0,
            0,
            0,
          ],
          rotateZ: [
            -1 * knockX,
            0.6 * knockX,
            -1.6 * knockX,
            -0.8 * knockX,
            -2 * knockX,
            -1 * knockX,
            -1.4 * knockX,
            -0.7 * knockX,
            -0.3 * knockX,
            -0.1 * knockX,
            0,
          ],
          rotateY: [
            -2 * knockX,
            1.5 * knockX,
            -1.2 * knockX,
            0.8 * knockX,
            -0.5 * knockX,
            0.3 * knockX,
            0,
            0,
            0,
            0,
            0,
          ],
          filter: 'brightness(1.2)',
        },
        {
          at: hitStart + P_WRAP + 0.2,
          duration: fightDuration,
          ease: 'linear',
        },
      ]);

      // Relax after release.
      sequence.push([
        cardRef.current,
        {
          scale: 1.0,
          x: 0,
          y: 0,
          rotateZ: 0,
          rotateY: 0,
          filter: 'brightness(0.7)',
        },
        { at: hitStart + P_SHAKE, duration: 0.2 },
      ]);
    }

    // FINAL HIT
    const F_ENTER = 0.2;
    const finalContactAbs = finalHitStartTime + HIT_CONTACT_OFFSET;
    const FINAL_IMPACT_DURATION = 0.2;

    // Final Impact - tension grab (Energy Transfer). The kick is directed away
    // from the real final-beam corner with a slight tilt into depth; a beam
    // from below therefore kicks the card upward.
    const finalKnock = getBeamLightDirection(card.tier);
    const finalKickY = 18 + 6 * finalKnock.knockY;

    // Anticipation: the card coils away from the beam and compresses for a
    // beat before the final kick throws it into the flip. This gives the lift
    // visible weight without changing the contact or flip milestones. Every
    // kicked axis stays on the kick's side of rest so sparse mobile frames
    // cannot sample a zero-crossing instead of the directional reaction.
    sequence.push([
      cardRef.current,
      {
        scale: 0.94,
        y: finalKickY * 0.22,
        x: 2.4 * finalKnock.knockX,
        rotateZ: 1.4 * finalKnock.knockX,
        rotateX: -5,
        rotateY: 2.4 * finalKnock.knockX,
        filter: 'brightness(0.9)',
      },
      {
        at: Math.max(0, finalContactAbs - 0.3),
        duration: 0.3,
        ease: 'easeInOut',
      },
    ]);

    sequence.push([
      cardRef.current,
      {
        filter: 'brightness(2.6)',
        scale: 0.91,
        x: 8 * finalKnock.knockX,
        y: finalKnock.knockY < 0 ? -finalKickY : finalKickY,
        rotateZ: -1.3 - 0.7 * finalKnock.knockX,
        rotateY: 6 * finalKnock.knockX,
      },
      {
        at: finalContactAbs,
        duration: FINAL_IMPACT_DURATION,
        ease: 'easeOut',
      },
    ]);

    // The Reveal Flip / Throw starts exactly where the final-impact segment
    // ends. Deriving both from finalContactAbs keeps the end bit-identical to
    // the throw start for every tier, so Motion never erases the kick target.
    const flipAbsTime = finalContactAbs + FINAL_IMPACT_DURATION;

    // Throw upwards and scale out with a bright hero exposure, initiating a 3D tumble
    sequence.push([
      cardRef.current,
      {
        x: 2.5 * finalKnock.knockX,
        rotateY: 3.2 * finalKnock.knockX,
        y: -60,
        scale: 1.085,
        rotateZ: 2.4 + 1.1 * finalKnock.knockX,
        rotateX: 11,
        filter: 'brightness(1.55)',
      },
      { at: flipAbsTime, duration: 0.4, ease: 'easeOut' },
    ]);

    // Settle back down, maintaining a subtle physical float
    sequence.push([
      cardRef.current,
      {
        x: 0,
        y: -5,
        scale: 1.0,
        rotateZ: -1,
        rotateX: -5,
        rotateY: 0,
        filter: 'brightness(1.1)',
      },
      { at: flipAbsTime + 0.4, duration: 0.8, ease: 'easeInOut' },
    ]);

    // Continuous slow drift during the post-flip dissipation
    sequence.push([
      cardRef.current,
      { y: 0, rotateZ: 0, rotateX: 0, rotateY: 0, filter: 'brightness(1)' },
      { at: flipAbsTime + 1.2, duration: 3.0, ease: 'easeOut' },
    ]);

    // Flip with overshoot plus a small off-axis tumble so the card turns
    // through three-dimensional perspective instead of a flat Y rotation.
    sequence.push([
      cardFlipRef.current,
      {
        rotateY: 180,
        rotateX: [0, 6, 2.5, 0],
        rotateZ: [0, -2, 1.1, 0],
      },
      { at: flipAbsTime, duration: FINAL_FLIP_DURATION, ease: 'circOut' },
    ]);

    // Directional lighting, face shading and grounding reactions. These ride
    // the same one-shot sequence at the existing contact, flip and post-flip
    // milestones, so no timing or clock changes.
    const flipEndAbs = flipAbsTime + FINAL_FLIP_DURATION;
    if (backShadeRef.current) {
      sequence.push([
        backShadeRef.current,
        { opacity: CARD_LIGHTING_KEYFRAMES.shade },
        { at: flipAbsTime, duration: FINAL_FLIP_DURATION, ease: 'linear' },
      ]);
    }
    if (frontShadeRef.current) {
      sequence.push([
        frontShadeRef.current,
        { opacity: CARD_LIGHTING_KEYFRAMES.shade },
        { at: flipAbsTime, duration: FINAL_FLIP_DURATION, ease: 'linear' },
      ]);
    }
    if (backPlasmaRef.current) {
      sequence.push([
        backPlasmaRef.current,
        { opacity: CARD_LIGHTING_KEYFRAMES.backPlasma },
        {
          at: finalContactAbs,
          duration:
            flipAbsTime +
            CARD_LIGHTING_FADE_AFTER_FLIP.backPlasma -
            finalContactAbs,
          ease: 'easeOut',
        },
      ]);
    }
    if (plasmaLightRef.current) {
      sequence.push([
        plasmaLightRef.current,
        { opacity: CARD_LIGHTING_KEYFRAMES.frontPlasma },
        {
          at: finalContactAbs,
          duration:
            flipEndAbs +
            CARD_LIGHTING_FADE_AFTER_FLIP.frontPlasma -
            finalContactAbs,
          ease: 'linear',
        },
      ]);
    }
    if (moltenLightRef.current) {
      sequence.push([
        moltenLightRef.current,
        { opacity: CARD_LIGHTING_KEYFRAMES.molten },
        { at: flipEndAbs, duration: POST_FLIP_DISSIPATION, ease: 'linear' },
      ]);
    }
    if (cardShadowRef.current) {
      sequence.push([
        cardShadowRef.current,
        {
          scaleX: [1, 0.7, 1],
          scaleY: [1, 0.84, 1],
          opacity: [0.5, 0.26, 0.5],
        },
        { at: flipAbsTime, duration: FINAL_FLIP_DURATION, ease: 'easeInOut' },
      ]);
    }
    if (cardCoreShadowRef.current) {
      sequence.push([
        cardCoreShadowRef.current,
        {
          scaleX: [1, 0.56, 1],
          scaleY: [1, 0.72, 1],
          opacity: [0.55, 0.18, 0.55],
        },
        { at: flipAbsTime, duration: FINAL_FLIP_DURATION, ease: 'easeInOut' },
      ]);
    }

    // Traveling metallic reflections and machined-rim highlights. The back
    // sweep catches the coiled card before the flip; the front sweep crosses
    // the face as it arrives; the rim highlights trace the perimeter. All end
    // at zero so the settled artwork stays crisp and readable.
    if (backMetalSweepRef.current) {
      sequence.push([
        backMetalSweepRef.current,
        { x: ['0%', '330%'], opacity: [0, 0.58, 0.4, 0] },
        {
          at: Math.max(0, finalContactAbs - 0.18),
          duration: 0.78,
          ease: 'easeInOut',
        },
      ]);
    }
    if (backMetalRimRef.current) {
      sequence.push([
        backMetalRimRef.current,
        { opacity: [0, 0.68, 0.3, 0] },
        { at: finalContactAbs, duration: 0.62, ease: 'easeOut' },
      ]);
    }
    if (frontMetalSweepRef.current) {
      sequence.push([
        frontMetalSweepRef.current,
        { x: ['0%', '330%'], opacity: [0, 0.72, 0.55, 0] },
        { at: flipAbsTime + 0.34, duration: 0.72, ease: 'easeInOut' },
      ]);
    }
    if (frontMetalRimRef.current) {
      sequence.push([
        frontMetalRimRef.current,
        { opacity: [0, 0.8, 0.52, 0] },
        {
          at: flipAbsTime + 0.5,
          duration: FINAL_FLIP_DURATION - 0.5,
          ease: 'easeOut',
        },
      ]);
    }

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
      executeRevealState(currentTransactionId);
      finishReveal(currentTransactionId);
    }
  };

  // Shared metal frame finish applied at the presentation layer to every card
  // face; only the tier metal surface changes between cards.
  const cardPolishFrameStyle = {
    boxSizing: 'border-box',
    border: '1px solid rgba(255, 255, 255, 0.14)',
    boxShadow:
      '0 30px 60px -14px rgba(0, 0, 0, 0.64), 0 14px 26px rgba(0, 0, 0, 0.42), 6px 10px 22px rgba(0, 0, 0, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.2), inset 0 0 0 1px rgba(255, 255, 255, 0.07)',
  };

  // Tier presentation for the revealed card: chip, name caption, halo and frame.
  // Values come from the shared tier module so all three tiers stay in one place.
  const tierPresentation = getLuckyCardTierPresentation(selectedCard?.tier);
  const tierMetal = TIER_METAL[tierPresentation.id] || TIER_METAL.standard;
  const cardMetalSurface =
    CARD_METAL_SURFACES[tierPresentation.id] || CARD_METAL_SURFACES.standard;
  const cardBeamLight = getBeamLightDirection(selectedCard?.tier);
  const cardPlasmaLight = getCardPlasmaLightStyles(cardBeamLight);
  const cardEdgeSlices = Array.from(
    { length: CARD_EDGE_SLICES },
    (_, index) => ({
      index,
      style: getCardEdgeSliceStyle(
        index,
        tierPresentation.accentRgb,
        tierPresentation.id,
      ),
    }),
  );

  return (
    <div
      className="relative z-10 mx-auto flex w-full max-w-sm flex-col items-center space-y-3 px-4 py-2 select-none md:space-y-6 md:py-4"
      data-motion-phase={revealMotionPhase ?? 'idle'}
    >
      {/* Cinematic Deep Space Background */}
      <div className="pointer-events-none fixed inset-0 z-[-20] h-full w-full">
        <picture className="absolute inset-0 h-full w-full">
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
          <source
            type="image/jpeg"
            srcSet="/NGC4216_crawford.jpg"
            sizes="100vw"
          />
          <img
            src="/NGC4216_crawford.jpg"
            alt="Cosmic Space Background"
            width={2949}
            height={2847}
            className="h-full w-full object-cover object-center"
            aria-hidden="true"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        </picture>
      </div>

      {/* Existing Background Canvas */}

      {isGenerating && !shouldReduceMotion && (
        <canvas
          ref={bgCanvasRef}
          className="pointer-events-none fixed inset-0 z-[-10] h-full w-full"
          style={{ mixBlendMode: 'screen' }}
        />
      )}
      {isGenerating && !shouldReduceMotion && (
        <canvas
          ref={fgCanvasRef}
          className="pointer-events-none fixed inset-0 z-[30] h-full w-full"
        />
      )}

      <div className="flex w-full flex-col items-center space-y-2 text-center">
        {isReady && isRevealed && selectedCard && (
          <div className="text-lg font-bold text-gray-300">
            Resets in: <MidnightCountdown fallback="--h --m --s" />
          </div>
        )}

        {isReady && !isRevealed && !selectedCard && (
          <div className="flex w-full flex-col items-center gap-2.5">
            <button
              type="button"
              onClick={triggerCardDraw}
              onPointerEnter={prepareRevealAudio}
              onPointerDown={prepareRevealAudio}
              onFocus={prepareRevealAudio}
              disabled={isGenerating}
              aria-disabled={isGenerating}
              aria-describedby="lucky-card-reveal-hint"
              className="gold-3d-btn group relative mt-4 flex w-full cursor-pointer touch-manipulation items-center justify-center overflow-hidden rounded-full px-10 py-4 text-lg font-extrabold tracking-wide transition-all select-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 disabled:cursor-not-allowed disabled:opacity-75 disabled:hover:scale-100 disabled:active:scale-100 sm:w-auto"
              style={{ minHeight: 56 }}
            >
              <span className="relative z-10 flex items-center justify-center">
                {!isGenerating && (
                  <span className="gold-cta-emoji" aria-hidden="true">
                    ♠
                  </span>
                )}
                {isGenerating && (
                  <svg
                    aria-hidden="true"
                    className="mr-2 -ml-1 inline-block h-5 w-5 animate-spin text-current"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    ></circle>
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    ></path>
                  </svg>
                )}
                {isGenerating ? 'Revealing...' : "Reveal Today's Luck"}
              </span>
            </button>
            <p
              id="lucky-card-reveal-hint"
              className="max-w-[19rem] text-sm font-medium text-white/70"
            >
              {isGenerating
                ? 'Drawing your Lucky Card…'
                : 'Tap to reveal today’s Lucky Card'}
            </p>
          </div>
        )}
      </div>

      <div
        ref={scope}
        className="relative flex min-h-[437px] w-full flex-shrink-0 justify-center pt-6 pb-2 md:min-h-[485px] md:pt-16 md:pb-4"
        style={{ perspective: '1200px' }}
      >
        {/* Grounding contact shadow: the card sits in front of its own shadow,
            and the shadow lifts, shrinks and fades with the flip throw. */}
        <motion.div
          ref={cardShadowRef}
          aria-hidden="true"
          data-card-shadow="contact"
          className="pointer-events-none absolute bottom-1 left-1/2 z-0 h-8 w-[248px] rounded-[50%]"
          style={{
            marginLeft: -124,
            background:
              'radial-gradient(50% 50% at 50% 50%, rgba(0, 0, 0, 0.8) 0%, rgba(0, 0, 0, 0.42) 46%, rgba(0, 0, 0, 0) 78%)',
            filter: 'blur(5px)',
            opacity: 0.5,
            willChange: 'transform, opacity',
          }}
        />
        {/* Tight inner contact shadow that collapses faster as the card lifts. */}
        <motion.div
          ref={cardCoreShadowRef}
          aria-hidden="true"
          data-card-shadow="contact-core"
          className="pointer-events-none absolute bottom-1 left-1/2 z-0 h-4 w-[180px] rounded-[50%]"
          style={{
            marginLeft: -90,
            background:
              'radial-gradient(50% 50% at 50% 50%, rgba(0, 0, 0, 0.9) 0%, rgba(0, 0, 0, 0.55) 48%, rgba(0, 0, 0, 0) 82%)',
            filter: 'blur(3px)',
            opacity: 0.55,
            willChange: 'transform, opacity',
          }}
        />
        {isRevealed && selectedCard && (
          <motion.div
            aria-hidden="true"
            data-card-reflection={tierPresentation.id}
            className="pointer-events-none absolute -bottom-3 left-1/2 z-0 h-12 w-[264px] rounded-[50%]"
            style={{
              marginLeft: -132,
              background: `radial-gradient(50% 50% at 50% 50%, rgba(${tierMetal.hot.join(', ')}, 0.34) 0%, rgba(${tierMetal.mid.join(', ')}, 0.26) 30%, rgba(${tierPresentation.accentRgb}, 0.13) 56%, rgba(${tierPresentation.accentRgb}, 0) 82%)`,
              filter: 'blur(6px)',
            }}
            {...entranceMotion(
              shouldReduceMotion,
              { opacity: 0 },
              { duration: 0.9 },
            )}
            animate={{ opacity: 1 }}
          />
        )}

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
              initial={
                shouldReduceMotion ? false : { opacity: 0.16, scale: 0.94 }
              }
              animate={
                shouldReduceMotion
                  ? { opacity: 0.32, scale: 1 }
                  : { opacity: 0.6, scale: 1.05 }
              }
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
              {...entranceMotion(
                shouldReduceMotion,
                { opacity: 0 },
                { duration: 0.8 },
              )}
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
              {...entranceMotion(
                shouldReduceMotion,
                { opacity: 0, scale: 0.9 },
                { duration: 0.9 },
              )}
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
              {...entranceMotion(
                shouldReduceMotion,
                { opacity: 0 },
                { duration: tierPresentation.revealDuration },
              )}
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
              {...entranceMotion(
                shouldReduceMotion,
                { opacity: 0 },
                { duration: tierPresentation.revealDuration },
              )}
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
                    scale: [
                      0.86,
                      tierPresentation.shockwaveScale,
                      Number(
                        (tierPresentation.shockwaveScale * 1.06).toFixed(2),
                      ),
                    ],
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
                    opacity: [
                      0,
                      Number(
                        (tierPresentation.shockwaveOpacity * 0.6).toFixed(3),
                      ),
                      0,
                    ],
                    scale: [
                      0.9,
                      Number(
                        (tierPresentation.shockwaveScale * 0.92).toFixed(2),
                      ),
                      tierPresentation.shockwaveScale,
                    ],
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
                    transition={{
                      duration: 2.1 + index * 0.12,
                      delay: ember.delay,
                      ease: 'easeOut',
                    }}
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
                background:
                  'radial-gradient(50% 50% at 50% 50%, rgba(0, 0, 0, 0.62) 0%, rgba(0, 0, 0, 0.26) 48%, rgba(0, 0, 0, 0) 80%)',
                filter: 'blur(6px)',
              }}
              {...entranceMotion(
                shouldReduceMotion,
                { opacity: 0, scaleX: 0.82 },
                { duration: 0.7 },
              )}
              animate={{ opacity: 1, scaleX: 1 }}
            />
          </div>
        )}

        <motion.div
          ref={cardRef}
          data-card-body={tierPresentation.id}
          data-card-silhouette="machined-metal"
          className="card-container [WebkitTapHighlightColor:transparent] relative z-20 mx-auto h-[405px] w-[280px] flex-shrink-0 cursor-pointer rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-400"
        >
          <div
            className="relative h-full w-full"
            style={{ perspective: '1100px' }}
          >
            <div
              ref={cardFlipRef}
              className="relative h-full w-full"
              style={{
                transformStyle: 'preserve-3d',
                // A stored same-day reveal mounts directly in the revealed
                // state without running the flip timeline. Keep the front face
                // toward the viewer then; during generation Motion owns this.
                transform:
                  isReady && isRevealed && !isGenerating
                    ? 'rotateY(180deg)'
                    : undefined,
              }}
            >
              {/* Card body thickness: seven metal slices span the 8 px between
                  the back and front faces, so the flip shows a real card edge.
                  Decorative only; the art faces sit in front of and behind it. */}
              <div
                aria-hidden="true"
                data-card-edge="stack"
                data-card-thickness={CARD_THICKNESS_PX}
                data-card-edge-material={tierPresentation.id}
                className="pointer-events-none absolute inset-0"
                style={{ transformStyle: 'preserve-3d' }}
              >
                {cardEdgeSlices.map((slice) => (
                  <div
                    key={slice.index}
                    aria-hidden="true"
                    data-card-edge-slice={slice.index}
                    className="pointer-events-none absolute inset-0 rounded-2xl"
                    style={slice.style}
                  />
                ))}
              </div>

              <div
                className="absolute inset-0"
                style={{
                  backfaceVisibility: 'hidden',
                  transform: CARD_FACE_BACK_TRANSFORM,
                }}
              >
                <div
                  className="absolute inset-0 overflow-hidden rounded-2xl shadow-2xl"
                  style={{
                    ...cardPolishFrameStyle,
                    backgroundColor: cardMetalSurface.base,
                    backgroundImage: cardMetalSurface.body,
                  }}
                >
                  {/* Untouched back artwork fitted inside the shared body: full
                      visible width, centred vertically with narrow metal rails. */}
                  <picture
                    data-card-back-art="fitted"
                    className="absolute inset-0 block overflow-hidden rounded-2xl"
                  >
                    <source
                      type="image/avif"
                      srcSet="/IMG_20260728_220305_112042.avif"
                    />
                    <source
                      type="image/webp"
                      srcSet="/IMG_20260728_220305_112042.webp"
                    />
                    <img
                      alt="Card Back Face"
                      className="absolute"
                      style={CARD_BACK_ART_STYLE}
                      src="/IMG_20260728_220305_112042.webp"
                    />
                  </picture>
                  <CardFinish
                    tierPresentation={tierPresentation}
                    revealed={false}
                    shouldReduceMotion={shouldReduceMotion}
                    face="back"
                    beamAngle={cardBeamLight.angle}
                    metalSweepRef={backMetalSweepRef}
                    metalRimRef={backMetalRimRef}
                  />
                  <motion.div
                    ref={backPlasmaRef}
                    aria-hidden="true"
                    data-card-lighting="back-plasma"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      ...CARD_LIGHT_OVERLAY_STYLE,
                      background: cardPlasmaLight.back,
                    }}
                    initial={{ opacity: 0 }}
                  />
                  <motion.div
                    ref={backShadeRef}
                    aria-hidden="true"
                    data-card-lighting="back-shade"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      ...CARD_LIGHT_OVERLAY_BASE_STYLE,
                      background:
                        'linear-gradient(90deg, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0.03) 28%, rgba(0, 0, 0, 0.34) 68%, rgba(0, 0, 0, 0.8) 100%)',
                    }}
                    initial={{ opacity: 0 }}
                  />
                </div>
              </div>

              <div
                ref={cardFrontRef}
                className={`absolute inset-0 rounded-2xl transition-shadow duration-700`}
                style={{
                  backfaceVisibility: 'hidden',
                  transform: CARD_FACE_FRONT_TRANSFORM,
                }}
              >
                <div
                  data-card-frame="polish"
                  data-card-surface={tierPresentation.id}
                  className="absolute inset-0 overflow-hidden rounded-2xl shadow-2xl"
                  style={{
                    ...cardPolishFrameStyle,
                    backgroundColor: cardMetalSurface.base,
                    backgroundImage: cardMetalSurface.body,
                  }}
                >
                  {selectedCard && selectedCard.image && !imageError ? (
                    <picture
                      data-card-front-art={selectedCard.id}
                      className="absolute inset-0 block h-full w-full overflow-hidden rounded-2xl"
                    >
                      <source type="image/avif" srcSet={selectedCard.image} />
                      <source
                        type="image/webp"
                        srcSet={selectedCard.image.replace('.avif', '.webp')}
                      />
                      <img
                        alt={selectedCard.title || 'Revealed Card'}
                        data-card-front-image={selectedCard.id}
                        className="h-full w-full rounded-2xl object-cover"
                        onError={() => setImageError(true)}
                        src={selectedCard.image.replace('.avif', '.webp')}
                      />
                    </picture>
                  ) : (
                    <div
                      data-card-fallback="metal"
                      className="flex h-full w-full items-center justify-center p-4 text-center text-amber-200"
                    >
                      Lucky Pick 🍁 Canada.ca
                    </div>
                  )}
                  <CardFinish
                    tierPresentation={tierPresentation}
                    revealed={isRevealed}
                    shouldReduceMotion={shouldReduceMotion}
                    face="front"
                    beamAngle={cardBeamLight.frontAngle}
                    metalSweepRef={frontMetalSweepRef}
                    metalRimRef={frontMetalRimRef}
                  />
                  {/* Directional light on the revealed face: blue-white plasma
                      from the beam corner, then the warm tier pool below. */}
                  <motion.div
                    ref={plasmaLightRef}
                    aria-hidden="true"
                    data-card-lighting="front-plasma"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      ...CARD_LIGHT_OVERLAY_STYLE,
                      background: cardPlasmaLight.front,
                    }}
                    initial={{ opacity: 0 }}
                  />
                  <motion.div
                    ref={moltenLightRef}
                    aria-hidden="true"
                    data-card-lighting="front-molten"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      ...CARD_LIGHT_OVERLAY_STYLE,
                      background: `linear-gradient(0deg, rgba(${tierMetal.mid.join(', ')}, 0.64) 0%, rgba(${tierMetal.base.join(', ')}, 0.32) 18%, rgba(${tierMetal.deep.join(', ')}, 0.12) 40%, rgba(${tierMetal.deep.join(', ')}, 0) 62%)`,
                    }}
                    initial={{ opacity: 0 }}
                  />
                  <motion.div
                    ref={frontShadeRef}
                    aria-hidden="true"
                    data-card-lighting="front-shade"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      ...CARD_LIGHT_OVERLAY_BASE_STYLE,
                      background:
                        'linear-gradient(90deg, rgba(0, 0, 0, 0.8) 0%, rgba(0, 0, 0, 0.34) 34%, rgba(255, 255, 255, 0.04) 70%, rgba(255, 255, 255, 0.16) 100%)',
                    }}
                    initial={{ opacity: 0 }}
                  />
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

      <div className="relative z-40 flex w-full shrink-0 items-center justify-center gap-3 pt-6 pb-2">
        <CollectionBinder />
        <IntentPrefetchLink
          href="/"
          className="inline-flex min-h-11 min-w-0 flex-1 items-center justify-center rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm font-semibold tracking-wide whitespace-nowrap text-white/90 shadow-[0_4px_12px_rgba(0,0,0,0.3)] backdrop-blur-md transition-all duration-300 hover:border-white/20 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 active:scale-[0.98]"
        >
          Return to Home
        </IntentPrefetchLink>
      </div>

      {isReady && isRevealed && selectedCard && (
        <div className="flex w-full animate-fade-in flex-col items-center space-y-4 pt-1">
          <motion.div
            data-tier={tierPresentation.id}
            className="flex flex-col items-center gap-1.5 text-center"
            {...entranceMotion(
              shouldReduceMotion,
              { opacity: 0, y: 12 },
              { duration: 0.55, delay: 0.12 },
            )}
            animate={{ opacity: 1, y: 0 }}
          >
            <span
              className="inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-[0.8rem] font-bold tracking-[0.22em] uppercase"
              style={{
                color: tierPresentation.chipText,
                backgroundColor: `rgba(${tierPresentation.accentRgb}, 0.12)`,
                boxShadow: `inset 0 0 0 1px rgba(${tierPresentation.accentRgb}, 0.45)`,
              }}
            >
              <span
                style={{ color: tierPresentation.accent }}
                aria-hidden="true"
              >
                {tierPresentation.glyph}
              </span>
              {tierPresentation.label} Tier
            </span>
            <h2 className="text-2xl font-black tracking-tight text-white drop-shadow-lg">
              {selectedCard.title}
            </h2>
            <p className="text-[0.8rem] font-semibold tracking-[0.18em] text-white/50 uppercase">
              Series 1 · Added to your collection
            </p>
          </motion.div>
          <motion.div
            className="relative w-full overflow-hidden rounded-2xl border border-white/10 bg-black/40 p-6 text-center shadow-[0_8px_32px_rgba(0,0,0,0.4)] backdrop-blur-xl"
            style={{ borderColor: `rgba(${tierPresentation.accentRgb}, 0.3)` }}
            {...entranceMotion(
              shouldReduceMotion,
              { opacity: 0, y: 10 },
              { duration: 0.5, delay: 0.24 },
            )}
            animate={{ opacity: 1, y: 0 }}
          >
            <p className="font-serif text-lg leading-relaxed text-amber-50/90 italic drop-shadow-md">
              "{selectedCard.quote || 'Your lucky moment awaits.'}"
            </p>
          </motion.div>
          <motion.div
            className="flex w-full justify-center pb-4"
            {...entranceMotion(
              shouldReduceMotion,
              { opacity: 0, y: 8 },
              { duration: 0.45, delay: 0.34 },
            )}
            animate={{ opacity: 1, y: 0 }}
          >
            <LuckyCardShare card={selectedCard} />
          </motion.div>
        </div>
      )}
    </div>
  );
}
