/**
 * The Lucky Meter's Motion presentation map.
 *
 * The meter has one authoritative clock: the approved storyboard
 * (`app/lib/lucky-meter/storyboard.js`), which already schedules the wheel, the
 * percentage, the pour, the transfer, the message, the cinematic, the Spark and
 * the dock. This module does not add a clock. It describes two things:
 *
 *   1. Which Motion phase a given storyboard state represents, so the interface
 *      layer can present the result while Three.js keeps drawing the instrument
 *      and the cinematic engine keeps its own frames.
 *   2. The explicit milestone positions a cinematic timeline can emit, so a
 *      future GSAP sequence and the DOM animation layer share one progression.
 *
 * Ownership: Motion animates only the DOM result presentation and the dock
 * arrival. The meter scene owns every 3D value (`phase`, `wheelAngle`, pour,
 * beam and so on); the celebration engine owns its WebGL surfaces; the existing
 * audio module owns every cue. Nothing here samples or drives a scene.
 */

import { ANIMATION_OWNER } from '../motion-sequence.js';
import { entranceMotion, MOTION_DURATION, MOTION_EASE } from '../motion.js';
import {
  NUMBER_PAUSE_END_MS,
  PERCENTAGE_END_MS,
  PERCENTAGE_START_MS,
  REVEAL_COMPLETE_MS,
} from './storyboard.js';

/**
 * The landed result's own readable beat. The component schedules the same value;
 * exporting it here keeps the milestone list and the storyboard hand-off aligned.
 */
export const METER_LANDED_BEAT_MS = 450;

/**
 * Every phase the meter's interface can present. The order is the authored
 * storyboard order and is used for documentation and tests.
 */
/**
 * The meter's declared ownership. Motion presents the interface targets below;
 * the Three.js scene, the celebration engine and the audio module keep their
 * own values. `createMotionSequence` rejects a second owner for any property.
 */
export const METER_SEQUENCE_OWNERSHIP = Object.freeze([
  Object.freeze({
    owner: ANIMATION_OWNER.MOTION,
    target: 'meter-result',
    properties: Object.freeze(['opacity', 'y']),
  }),
  Object.freeze({
    owner: ANIMATION_OWNER.MOTION,
    target: 'meter-tier-plate',
    properties: Object.freeze(['opacity', 'scaleX']),
  }),
  Object.freeze({
    owner: ANIMATION_OWNER.MOTION,
    target: 'meter-dock',
    properties: Object.freeze(['opacity', 'y']),
  }),
  Object.freeze({
    owner: ANIMATION_OWNER.THREE,
    target: 'meter-scene',
    properties: Object.freeze(['wheelAngle', 'percentage', 'pour', 'beam', 'numberReveal']),
  }),
  Object.freeze({
    owner: ANIMATION_OWNER.CANVAS,
    target: 'meter-celebration',
    properties: Object.freeze(['frames']),
  }),
  Object.freeze({
    owner: ANIMATION_OWNER.AUDIO,
    target: 'meter-cues',
    properties: Object.freeze(['cues']),
  }),
]);

export const METER_MOTION_PHASES = Object.freeze([
  'arrival',
  'ready',
  'anticipating',
  'generating',
  'landed',
  'pouring',
  'transferring',
  'revealed',
  'celebration',
  'spark',
  'complete',
]);

/**
 * Named Motion presets for the interface pieces Motion owns in the meter.
 * Durations are short on purpose: the cinematic storyboard owns the long beats,
 * and the result should settle into the scene rather than compete with it.
 */
export const METER_MOTION_PRESETS = Object.freeze({
  result: Object.freeze({
    from: Object.freeze({ opacity: 0, y: 10 }),
    transition: Object.freeze({ duration: MOTION_DURATION.quick, ease: MOTION_EASE.out }),
  }),
  plate: Object.freeze({
    from: Object.freeze({ opacity: 0, scaleX: 0.88 }),
    transition: Object.freeze({ duration: MOTION_DURATION.quick, ease: MOTION_EASE.out }),
  }),
  dock: Object.freeze({
    from: Object.freeze({ opacity: 0, y: -6 }),
    transition: Object.freeze({ duration: MOTION_DURATION.base, ease: MOTION_EASE.out }),
  }),
});

/**
 * Resolves the interface phase from the component's existing state.
 *
 * `stageActive` is the cinematic engine's own activation flag, so the interface
 * phase follows the engine rather than guessing when the celebration starts.
 *
 * @param {{
 *   stage?: string,
 *   vesselPhase?: string,
 *   messageState?: string,
 *   sparkWriting?: boolean,
 *   sparkComplete?: boolean,
 *   dockReady?: boolean,
 *   stageActive?: boolean,
 *   leavesCleared?: boolean,
 * }} state
 * @returns {string}
 */
export function deriveMeterMotionPhase({
  stage = 'idle',
  vesselPhase = 'idle',
  sparkWriting = false,
  sparkComplete = false,
  dockReady = false,
  stageActive = false,
  leavesCleared = false,
} = {}) {
  if (dockReady || sparkComplete) return 'complete';
  if (sparkWriting) return 'spark';
  if (stageActive) return 'celebration';
  if (stage === 'revealed') return 'revealed';
  if (vesselPhase === 'transferring') return 'transferring';
  if (stage === 'pouring') return 'pouring';
  if (stage === 'landed') return 'landed';
  if (stage === 'generating') return 'generating';
  if (stage === 'anticipating') return 'anticipating';
  return leavesCleared ? 'ready' : 'arrival';
}

/**
 * The explicit milestone list for the fixed storyboard beats.
 *
 * Positions are milliseconds from Start. The message, celebration, Spark and
 * dock are deliberately absent: their positions depend on the tier message and
 * the saved run, so `getEventStartMs()`, `getSparkEndMs()` and `getDockMs()`
 * remain the authority for those. A cinematic timeline binds these entries with
 * `createMotionSequence().bindTimeline()`.
 *
 * @param {{ landedBeatMs?: number }} [options]
 * @returns {ReadonlyArray<{ phase: string, atMs: number }>}
 */
export function buildMeterMilestones({ landedBeatMs = METER_LANDED_BEAT_MS } = {}) {
  const landedBeat =
    typeof landedBeatMs === 'number' && Number.isFinite(landedBeatMs) && landedBeatMs >= 0
      ? landedBeatMs
      : METER_LANDED_BEAT_MS;

  return Object.freeze([
    Object.freeze({ phase: 'anticipating', atMs: 0 }),
    Object.freeze({ phase: 'generating', atMs: PERCENTAGE_START_MS }),
    Object.freeze({ phase: 'landed', atMs: PERCENTAGE_END_MS }),
    Object.freeze({ phase: 'pouring', atMs: PERCENTAGE_END_MS + landedBeat }),
    Object.freeze({ phase: 'transferring', atMs: NUMBER_PAUSE_END_MS }),
    Object.freeze({ phase: 'revealed', atMs: REVEAL_COMPLETE_MS }),
  ]);
}

/**
 * The Motion props for one named meter preset.
 *
 * @param {'result' | 'plate' | 'dock'} name
 * @param {boolean} shouldReduceMotion
 * @param {object} [to] The final values; defaults to a settled identity state.
 * @returns {Pick<import('motion/react').MotionProps, 'initial' | 'animate' | 'transition'>}
 */
export function meterEntrance(name, shouldReduceMotion, to = { opacity: 1, y: 0, scaleX: 1 }) {
  const preset = METER_MOTION_PRESETS[name];
  if (!preset) throw new RangeError(`Unknown meter Motion preset: "${name}".`);
  return {
    ...entranceMotion(shouldReduceMotion, preset.from, preset.transition),
    animate: { ...to },
  };
}
