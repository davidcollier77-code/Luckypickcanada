'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createLuckyMeterScene } from '../app/lib/lucky-meter/meter-scene';
import {
  CHAMBER_COUNT,
  METER_LAYOUT,
  POINTER_ANGLE_DEGREES,
  STAGE_ASPECT,
  chamberGradient,
  selectedChamberIndex,
  stageFraming,
} from '../app/lib/lucky-meter/meter-layout';
import { LUCKY_COLOUR_LABEL, LUCKY_NUMBER_MAX, LUCKY_NUMBER_MIN } from '../app/lib/lucky-meter/config';
import { MAPLE_CLIP_ASPECT, mapleClipPath } from '../app/lib/lucky-meter/maple-clip';
import { ARRIVAL_TIMELINE } from '../app/lib/lucky-meter/arrival-leaves';
import { beamStreakPose } from '../app/lib/lucky-meter/transfer-beam';
import { leasePreparedResource, prepareResource } from '../app/lib/resource-readiness';
import arrivalStyles from './LuckyMeterArrival.module.css';
import plaqueStyles from './LuckyMeterColourBar.module.css';
import numberPlaqueStyles from './LuckyMeterNumberPlaque.module.css';

/** The stage's camera maps the wheel centre to this point in its box. */
const WHEEL_CENTRE_TOP = 'var(--meter-wheel-top, 34.2%)';
// Only a stuck-state guard: the measured first composite can exceed 3 s on a
// loaded software host, and the canvas is already above the fallback by then.
const FALLBACK_RETIRE_MS = 6000;

/**
 * The one framing the DOM inlays and the canvas share. It is derived from the
 * same function the scene uses, so a label can never drift off its plaque.
 */
const FRAMING = stageFraming(390, 390 / STAGE_ASPECT);
const HALF_WIDTH = (FRAMING.verticalExtent * STAGE_ASPECT) / 2;
const HALF_HEIGHT = FRAMING.verticalExtent / 2;

/** Projects a world point onto the stage as CSS percentages. */
function project(x, y) {
  return {
    left: `${(50 + (x / HALF_WIDTH) * 50).toFixed(2)}%`,
    top: `${(50 - ((y - FRAMING.lookY) / HALF_HEIGHT) * 50).toFixed(2)}%`,
  };
}

const POINTER_POSITION = project(METER_LAYOUT.spout.socket[0], METER_LAYOUT.spout.socket[1]);
const VESSEL_POSITION = project(METER_LAYOUT.vessel.x, METER_LAYOUT.vessel.y);
const PLAQUE_POSITION = project(METER_LAYOUT.plaque.x, METER_LAYOUT.plaque.y - 0.09);
const BAR_WIDTH = `${((METER_LAYOUT.colourBar.width / (HALF_WIDTH * 2)) * 100).toFixed(2)}%`;
const PLAQUE_WIDTH = `${((METER_LAYOUT.plaque.insetWidth / (HALF_WIDTH * 2)) * 100).toFixed(2)}%`;
const COLOUR_TEXT_POSITION = project(
  METER_LAYOUT.colourBar.x,
  METER_LAYOUT.colourBar.y + METER_LAYOUT.colourBar.textY,
);

/**
 * The selected cup's world centre once the wheel has landed. Every selection
 * arrives under the fixed 7:30 spout, so this is one position for every colour.
 */
const LANDED_CUP = (() => {
  const radius =
    (METER_LAYOUT.wheel.chamberInnerRadius + METER_LAYOUT.wheel.chamberOuterRadius) / 2;
  const angle = (POINTER_ANGLE_DEGREES * Math.PI) / 180;
  return project(
    METER_LAYOUT.wheel.x + radius * Math.sin(angle),
    METER_LAYOUT.wheel.y + radius * Math.cos(angle),
  );
})();

/**
 * The one CSS maple silhouette, projected from the same Canadian outline the
 * 3D medallion uses. It is a clip-path, not SVG: the fallback is a complete
 * object drawn from CSS layers.
 */
const CSS_LEAF_CLIP = mapleClipPath();

function clamp01(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.min(1, number));
}

function formatNumber(value) {
  return Number(value).toFixed(3);
}

/**
 * The Lucky Meter's single physical stage.
 *
 * One Three.js canvas draws the banner, the twelve glass cups, the fixed 7:30
 * spout, the crystal bowl, the colour bar, the Lucky Number plaque and the
 * number's independent flight. The DOM overlays stay readable text: the centre
 * readout, the colour name inside the gold bar, the revealed number inside the
 * plaque, and the live attributes the storyboard tests observe.
 *
 * Until the renderer has produced a frame — and permanently without WebGL or
 * after a context loss — a complete CSS composition takes over. It is built
 * from gradients, clip-paths and layers, with no SVG artwork.
 *
 * @param {object} props
 * @param {'idle'|'spin'|'landed'|'pouring'|'revealed'} [props.phase]
 * @param {boolean} [props.compact]
 * @param {number|null} [props.wheelAngle]
 * @param {ReadonlyArray<object>} [props.colours]
 * @param {string|null} [props.colourId]
 * @param {boolean} [props.colourSettled]
 * @param {number|null} [props.number]
 * @param {boolean} [props.numberSettled]
 * @param {boolean} [props.numberLanding] Play the plaque's landing pulse because
 *   the number arrived through the live transfer (a restored reading mounts at rest).
 * @param {number} [props.numberReveal]
 * @param {number} [props.chamberDrain]
 * @param {number} [props.vesselFill]
 * @param {number} [props.pour]
 * @param {number} [props.beam]
 * @param {number} [props.leafExit]
 * @param {'idle'|'filling'|'holding'|'transferring'|'settled'} [props.vesselPhase]
 * @param {object|null} [props.colour]
 * @param {boolean} [props.showDetails] Render the colour bar once the reading has details.
 * @param {string} [props.seasonName]
 * @param {object|null} [props.choreography]
 * @param {boolean} [props.reducedMotion]
 * @param {{ tier?: string, maxPixelRatio?: number }|null} [props.quality] Force the render tier
 *   (the development-only Workbench passes its selected tier; a visitor page passes nothing).
 * @param {{ level?: number, bass?: number, highs?: number, transient?: number }|null} [props.audioTuning]
 *   Scale the four envelope bands; the Workbench's existing sliders pass this and a
 *   visitor page passes nothing, which is the identity response.
 * @param {boolean} [props.auditioning] Hold the settled meter awake while a cue plays
 *   (the development-only Workbench passes this; a visitor page passes nothing).
 * @param {boolean} [props.arrival] Play the introduction's light bloom (a visitor
 *   page passes this only while the arrival is running).
 * @param {() => void} [props.onSurfaceReady] Report that the drawing surface
 *   exists, before construction and the first frame. This is progress, not
 *   readiness.
 * @param {() => void} [props.onReady] Report that the complete meter is visible:
 *   the 3D canvas is fully opaque, the CSS fallback is the final renderer, or
 *   the parent has locked the bounded fallback.
 * @param {boolean} [props.forceFallback] Keep the complete CSS fallback even if
 *   the 3D scene becomes ready later (the parent's bounded wait expired).
 * @param {string|null} [props.fallbackReason] The documented reason for the
 *   parent's forced fallback. It is exposed only while that fallback is final.
 * @param {boolean} [props.sparkWriting] Wake the settled meter for the Spark's writing
 *   window (a visitor page passes the Spark's writing state).
 * @param {{ current: { active: boolean, penX: number, progress: number } }|null}
 *   [props.sparkWritingProbe] The writer's live pen, read by the dust each frame.
 *   The scene captures this reference once at construction, so it must be a
 *   stable ref for the life of the stage; a new object per render is never read.
 * @param {React.ReactNode} [props.children]
 * @param {string} [props.className]
 */
export default function LuckyMeterStage({
  phase = 'idle',
  compact = false,
  wheelAngle = null,
  colours = [],
  colourId = null,
  colourSettled = false,
  number = null,
  numberSettled = false,
  numberLanding = false,
  numberReveal = 0,
  chamberDrain = 0,
  vesselFill = 0,
  pour = 0,
  beam = 0,
  leafExit = 0,
  vesselPhase = 'idle',
  colour = null,
  showDetails = false,
  seasonName = '',
  choreography = null,
  reducedMotion = false,
  quality = null,
  audioTuning = null,
  auditioning = false,
  arrival = false,
  onSurfaceReady = null,
  onReady = null,
  forceFallback = false,
  fallbackReason = null,
  sparkWriting = false,
  sparkWritingProbe = null,
  children,
  className = '',
}) {
  const hostRef = useRef(null);
  const stageRef = useRef(null);
  const sceneRef = useRef(null);
  const [renderMode, setRenderMode] = useState('pending');
  const [failureReason, setFailureReason] = useState(null);
  const [fallbackRetired, setFallbackRetired] = useState(false);
  const [wheelTop, setWheelTop] = useState(34.2);
  const readyNotifiedRef = useRef(false);

  // The parent releases a forced fallback at a day boundary. The old
  // `renderMode` and `fallbackRetired` describe a canvas that the cleanup
  // disposed, so hold the complete CSS composition until the replacement
  // scene reports ready instead of exposing an empty, `is-ready` host.
  const [previousForceFallback, setPreviousForceFallback] = useState(forceFallback);
  if (previousForceFallback !== forceFallback) {
    setPreviousForceFallback(forceFallback);
    if (!forceFallback) {
      setRenderMode('pending');
      setFallbackRetired(false);
    }
  }

  const palette = Array.isArray(colours) ? colours : [];
  const selectedIndex = selectedChamberIndex(palette, colourId);
  const drain = clamp01(chamberDrain);
  const fillRatio = clamp01(vesselFill);
  const pourRatio = clamp01(pour);
  const beamRatio = clamp01(beam);
  const leaf = clamp01(leafExit);
  const reveal = clamp01(numberReveal);
  const hasWheelAngle = typeof wheelAngle === 'number' && Number.isFinite(wheelAngle);
  const rotation = hasWheelAngle ? wheelAngle : 0;
  const selected = selectedIndex >= 0 ? palette[selectedIndex] : null;
  const chamberCount = palette.length > 0 ? palette.length : CHAMBER_COUNT;
  const chamberStep = 360 / chamberCount;
  const shownNumber =
    Number.isInteger(number) && number >= LUCKY_NUMBER_MIN && number <= LUCKY_NUMBER_MAX
      ? number
      : null;
  const showFallback = forceFallback || renderMode !== 'three' || !fallbackRetired;
  // Only the final fallback carries a reason. A pending canvas or a visible
  // three surface has nothing to explain.
  const rendererReason =
    forceFallback || renderMode === 'fallback'
      ? forceFallback
        ? fallbackReason
        : failureReason ?? 'surface-unavailable'
      : null;

  const latestStateRef = useRef({});
  latestStateRef.current = {
    phase,
    wheelAngle: rotation,
    palette,
    colourId,
    colourIndex: selectedIndex,
    colour: colour?.hex ?? null,
    number: shownNumber,
    numberSettled,
    chamberDrain: drain,
    vesselFill: fillRatio,
    pour: pourRatio,
    beam: beamRatio,
    leafExit: leaf,
    numberReveal: reveal,
    choreography,
    reducedMotion,
    auditioning,
    sparkWriting,
  };

  // The DOM readout and the CSS fallback must sit on the same projected wheel
  // centre as the canvas at every stage size. The framing function is the same
  // one the scene uses, so the overlay can never drift from the geometry.
  useEffect(() => {
    const element = stageRef.current;
    if (!element || typeof ResizeObserver === 'undefined') return undefined;
    const measure = () => {
      const width = element.clientWidth || 390;
      const height = element.clientHeight || width / STAGE_ASPECT;
      const framing = stageFraming(width, height);
      setWheelTop(Number((framing.wheelTop * 100).toFixed(2)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    // A forced fallback is permanent for this arrival. Do not create a scene
    // that nobody can see; if a scene already exists, this dependency change
    // runs the normal cleanup below and releases it.
    if (forceFallback) return undefined;
    let cancelled = false;
    let scene = null;
    let canvas = null;
    let createTimer = 0;
    let paintFrame = 0;
    let settleFrame = 0;
    let releaseLease = () => {};
    const host = hostRef.current;
    if (!host) return undefined;

    // The hub already fetches and decodes the reflection artwork. Pin it while
    // this stage is mounted and hand the staged bitmap to the scene, so the
    // renderer never fetches or decodes a second copy of the same file.
    releaseLease = leasePreparedResource('lucky-meter', 'lucky-meter-artwork', 'meter-stage');
    const artwork = prepareResource('lucky-meter', 'lucky-meter-artwork')
      .then((entry) => (entry?.state === 'ready' ? entry.result : null))
      .catch(() => null);

    // A fresh canvas per mount: Three.js teardown releases the context, and a
    // canvas whose context was released cannot reliably serve another one under
    // React Strict Mode's double mount.
    const create = () => {
      createTimer = 0;
      if (cancelled || !host) return;
      canvas = document.createElement('canvas');
      canvas.className = 'lucky-meter-stage__canvas';
      canvas.setAttribute('data-testid', 'lucky-meter-canvas');
      canvas.setAttribute('aria-hidden', 'true');
      host.appendChild(canvas);

      createLuckyMeterScene({
        canvas,
        artwork,
        // Absent on every visitor route, so the scene resolves the device tier
        // itself; the Workbench passes the tier it forces.
        quality,
        audioTuning,
        // A stable ref the scene reads once per frame; it never re-creates the
        // surface when the pen moves.
        writingProbe: sparkWritingProbe,
        onSurfaceReady: () => {
          if (!cancelled) onSurfaceReady?.();
        },
        // Resolve the preference at creation time: the scene loads the artwork
        // once, before the parent's media-query state has necessarily landed.
        reducedMotion:
          reducedMotion ||
          (typeof window !== 'undefined' &&
            typeof window.matchMedia === 'function' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches),
        onReady: () => {
          if (!cancelled) setRenderMode('three');
        },
        onUnavailable: (reason) => {
          if (cancelled) return;
          setFailureReason(reason ?? 'surface-unavailable');
          setRenderMode('fallback');
        },
        onContextLost: () => {
          if (cancelled) return;
          setFailureReason('context-lost');
          setRenderMode('fallback');
        },
        onContextRestored: () => {
          if (cancelled || !scene) return;
          setFailureReason(null);
          setRenderMode('three');
        },
      })
        .then((created) => {
          if (cancelled) {
            created?.dispose();
            return;
          }
          scene = created;
          sceneRef.current = created;
          if (!created) {
            setFailureReason((current) => current ?? 'surface-unavailable');
            setRenderMode('fallback');
            return;
          }
          created.setAuditioning?.(latestStateRef.current.auditioning === true);
          created.setSparkWriting?.(latestStateRef.current.sparkWriting === true);
          created.setState({ ...latestStateRef.current, instant: true });
        })
        .catch(() => {
          if (cancelled) return;
          setFailureReason((current) => current ?? 'surface-unavailable');
          setRenderMode('fallback');
        });
    };

    // Let the complete server-rendered composition paint first. Creating the
    // scene is the one long task in the arrival; starting it before the first
    // contentful frame means a slow device never gets to present that frame
    // until the renderer has finished. Two frames give the browser a committed
    // paint, and the zero-delay timer then starts the scene after it. Strict
    // Mode's first mount is cancelled before either frame runs.
    paintFrame = window.requestAnimationFrame(() => {
      paintFrame = 0;
      settleFrame = window.requestAnimationFrame(() => {
        settleFrame = 0;
        createTimer = window.setTimeout(create, 0);
      });
    });

    return () => {
      cancelled = true;
      if (paintFrame) window.cancelAnimationFrame(paintFrame);
      if (settleFrame) window.cancelAnimationFrame(settleFrame);
      window.clearTimeout(createTimer);
      scene?.dispose();
      sceneRef.current = null;
      canvas?.remove();
      canvas = null;
      releaseLease();
      releaseLease = () => {};
    };
  }, [forceFallback]);

  // The Workbench's four-band tuning is applied between frames; a visitor
  // never passes it, so the identity response is the production one.
  useEffect(() => {
    sceneRef.current?.setAudioTuning?.(audioTuning);
  }, [audioTuning]);

  // A settled meter stops itself; an auditioned cue keeps it awake until the
  // sound ends. A visitor never passes this, so nothing changes there.
  useEffect(() => {
    sceneRef.current?.setAuditioning?.(auditioning);
  }, [auditioning]);

  // The Spark's writing window wakes the settled meter; when it ends the scene
  // holds the lifted field for its own short beat before it sleeps again.
  useEffect(() => {
    sceneRef.current?.setSparkWriting?.(sparkWriting);
  }, [sparkWriting]);

  /**
   * The canvas starts at opacity 0 and fades in. Removing the complete CSS meter
   * in the same render as `is-ready` left the stage empty until the first
   * canvas composite (~2 s on the measured software host). Keep the fallback
   * beneath the incoming canvas until the canvas is actually visible, with a
   * bound so a missing transition cannot leave it mounted. Context loss resets
   * the hold so the CSS meter returns as it does today.
   */
  useEffect(() => {
    if (renderMode !== 'three') {
      setFallbackRetired(false);
      return undefined;
    }
    const host = hostRef.current;
    if (!host) {
      setFallbackRetired(true);
      return undefined;
    }

    let cancelled = false;
    let frame = 0;
    let bound = 0;
    let retired = false;

    const retire = () => {
      if (cancelled || retired) return;
      retired = true;
      if (frame) {
        window.cancelAnimationFrame(frame);
        frame = 0;
      }
      if (bound) {
        window.clearTimeout(bound);
        bound = 0;
      }
      setFallbackRetired(true);
    };

    const sample = () => {
      frame = 0;
      if (cancelled || retired) return;
      const raw = window.getComputedStyle(host).opacity;
      const opacity = raw === '' ? Number.NaN : Number(raw);
      // Keep the complete fallback beneath the canvas until the canvas is
      // fully opaque. Retiring at the first non-zero value exposed a nearly
      // transparent canvas over nothing for the rest of the 300 ms fade.
      if (!Number.isFinite(opacity) || opacity >= 0.99) {
        retire();
        return;
      }
      frame = window.requestAnimationFrame(sample);
    };

    const onTransitionEnd = (event) => {
      if (event.target === host && (!event.propertyName || event.propertyName === 'opacity')) {
        retire();
      }
    };
    host.addEventListener('transitionend', onTransitionEnd);

    const retireUnlessStillTransparent = () => {
      bound = 0;
      if (cancelled || retired) return;
      const current = window.getComputedStyle(host).opacity;
      const value = current === '' ? Number.NaN : Number(current);
      if (!Number.isFinite(value) || value >= 0.99) {
        retire();
        return;
      }
      // The canvas is still invisible, so the complete CSS meter is the
      // correct art. Stop polling; the transition-end listener can still
      // retire it if the browser eventually runs the transition.
      if (frame) {
        window.cancelAnimationFrame(frame);
        frame = 0;
      }
    };

    const raw = window.getComputedStyle(host).opacity;
    const opacity = raw === '' ? Number.NaN : Number(raw);
    if (!Number.isFinite(opacity) || opacity >= 0.99) {
      // No opacity signal (for example jsdom) or already fully visible: there
      // is nothing to retain. A browser starts this at 0 and waits.
      retire();
    } else {
      frame = window.requestAnimationFrame(sample);
      // The measured first-composite stall runs to ~2.2 s after ready and can
      // be longer under load; this stops polling, it never removes a fallback
      // while the canvas is still transparent.
      bound = window.setTimeout(retireUnlessStillTransparent, FALLBACK_RETIRE_MS);
    }

    return () => {
      cancelled = true;
      if (frame) window.cancelAnimationFrame(frame);
      if (bound) window.clearTimeout(bound);
      host.removeEventListener('transitionend', onTransitionEnd);
    };
  }, [renderMode]);

  // Report readiness only when the visitor can see the complete meter. The
  // scene's own onReady means two frames were presented, but the canvas still
  // fades in over the fallback; the fallback retirement above is the signal
  // that the complete 3D composition is actually visible. A no-WebGL or
  // bounded-fallback path is complete as soon as the CSS composition is final.
  useEffect(() => {
    if (readyNotifiedRef.current) return;
    const complete =
      forceFallback ||
      renderMode === 'fallback' ||
      (renderMode === 'three' && fallbackRetired);
    if (!complete) return;
    readyNotifiedRef.current = true;
    onReady?.();
  }, [fallbackRetired, forceFallback, onReady, renderMode]);

  useEffect(() => {
    sceneRef.current?.setState({
      phase,
      wheelAngle: rotation,
      palette,
      colour: colour?.hex ?? null,
      colourIndex: selectedIndex,
      number: shownNumber,
      chamberDrain: drain,
      vesselFill: fillRatio,
      pour: pourRatio,
      beam: beamRatio,
      leafExit: leaf,
      numberReveal: reveal,
      numberSettled,
      choreography,
      reducedMotion,
    });
  }, [
    beamRatio,
    choreography,
    colour?.hex,
    drain,
    fillRatio,
    leaf,
    numberSettled,
    palette,
    phase,
    pourRatio,
    reducedMotion,
    reveal,
    rotation,
    selectedIndex,
    shownNumber,
  ]);

  // The fallback wheel is a conic gradient whose bands start at index × step.
  // The landing rotation puts a band's start under the pointer, so subtract
  // half a band to centre the selected chamber on the fixed 7:30 spout.
  const fallbackWheelAngle = rotation - chamberStep / 2;
  const drainOverlay = selected
    ? `conic-gradient(from ${selectedIndex * chamberStep}deg, rgba(2, 5, 9, 0.94) 0deg ${chamberStep}deg, rgba(2, 5, 9, 0) ${chamberStep}deg 360deg)`
    : 'none';

  return (
    <div
      ref={stageRef}
      data-testid="lucky-meter-ring"
      data-phase={phase}
      data-medallion={forceFallback ? 'fallback' : renderMode}
      data-meter-renderer={forceFallback ? 'fallback' : renderMode}
      data-meter-renderer-reason={rendererReason ?? undefined}
      data-wheel-angle={hasWheelAngle ? rotation.toFixed(2) : undefined}
      data-colour-id={selected?.id ?? undefined}
      data-colour-settled={colourSettled ? 'true' : 'false'}
      data-number={shownNumber ?? undefined}
      data-number-settled={numberSettled ? 'true' : 'false'}
      data-number-reveal={reveal.toFixed(2)}
      data-pour={drain.toFixed(3)}
      data-vessel-fill={formatNumber(fillRatio)}
      data-vessel-phase={vesselPhase}
      data-pointer="7.5"
      data-chamber-count={palette.length || CHAMBER_COUNT}
      data-chamber-ids={palette.map((entry) => entry.id).join(' ')}
      data-leaf-exit={leaf.toFixed(2)}
      data-beam={beamRatio.toFixed(2)}
      data-arrival={arrival ? 'true' : 'false'}
      style={{
        '--meter-wheel-top': `${wheelTop}%`,
        ...(arrival
          ? {
              '--meter-arrive-ms': `${ARRIVAL_TIMELINE.settleMs}ms`,
              '--meter-hold-ms': `${ARRIVAL_TIMELINE.holdMs}ms`,
              '--meter-breeze-ms': `${ARRIVAL_TIMELINE.breezeMs}ms`,
            }
          : {}),
      }}
      className={`lucky-meter-stage resonance-ring relative isolate mx-auto w-full shrink-0 ${
        compact ? 'is-compact' : ''
      } ${className}`}
    >
      <div
        className={`lucky-meter-stage__scene lucky-vessel-scene ${
          arrival ? arrivalStyles.arrivalScene : ''
        }`}
      >
        <div
          ref={hostRef}
          data-testid="lucky-vessel-canvas-host"
          className={`lucky-vessel-canvas-host lucky-meter-stage__canvas-host ${
            renderMode === 'three' && !forceFallback ? 'is-ready' : ''
          }`}
        />

        {showFallback && (
          <div
            aria-hidden="true"
            data-testid="lucky-meter-fallback"
            data-selected-chamber={selected?.id ?? ''}
            className="lucky-meter-fallback absolute inset-0"
          >
            <div
              className="lucky-meter-fallback__halo"
              style={{ left: '50%', top: WHEEL_CENTRE_TOP }}
            />
            <div
              className="lucky-meter-fallback__wheel"
              style={{
                left: '50%',
                top: WHEEL_CENTRE_TOP,
                background: chamberGradient(palette),
                transform: `translate(-50%, -50%) rotate(${fallbackWheelAngle}deg)`,
              }}
            >
              <span className="lucky-meter-fallback__well" />
              <span
                className="lucky-meter-fallback__drain"
                style={{ background: drainOverlay, opacity: drain }}
              />
              <span className="lucky-meter-fallback__rim" />
            </div>

            <span
              className="lucky-meter-fallback__arm"
              aria-hidden="true"
              style={{ left: POINTER_POSITION.left, top: POINTER_POSITION.top }}
            />
            <span
              className="lucky-meter-fallback__pointer-wrap"
              style={{
                left: POINTER_POSITION.left,
                top: POINTER_POSITION.top,
                aspectRatio: MAPLE_CLIP_ASPECT,
              }}
            >
              <span
                className="lucky-meter-fallback__pointer"
                style={{ clipPath: CSS_LEAF_CLIP, WebkitClipPath: CSS_LEAF_CLIP }}
              />
            </span>

            {leaf < 0.995 && (
              <span
                className="lucky-meter-fallback__leaf"
                style={{
                  left: '50%',
                  top: WHEEL_CENTRE_TOP,
                  // Above the wheel and its dark well: the leaf is only a little
                  // wider than the well, so without this it reads as a ring of
                  // points around a dark disc (the star the fallback used to show).
                  zIndex: 8,
                  aspectRatio: MAPLE_CLIP_ASPECT,
                  clipPath: CSS_LEAF_CLIP,
                  WebkitClipPath: CSS_LEAF_CLIP,
                  opacity: 1 - leaf,
                  transform: `translate(-50%, -50%) rotate(${leaf * 38}deg) scale(${
                    1 - leaf * 0.55
                  })`,
                }}
              />
            )}

            <span
              className="lucky-meter-fallback__stream"
              style={{
                left: POINTER_POSITION.left,
                top: POINTER_POSITION.top,
                opacity: pourRatio > 0.02 ? 0.85 : 0,
                background: `linear-gradient(180deg, ${colour?.hex ?? '#f5c451'}, ${
                  colour?.hex ?? '#f5c451'
                }33)`,
              }}
            />

            {/* The number's flight in the no-WebGL composition: the same
                independent path, drawn as a soft additive streak. */}
            <span
              className="lucky-meter-fallback__beam"
              aria-hidden="true"
              style={beamStreakPose(
                { left: Number.parseFloat(LANDED_CUP.left), top: Number.parseFloat(LANDED_CUP.top) },
                {
                  left: Number.parseFloat(PLAQUE_POSITION.left),
                  top: Number.parseFloat(PLAQUE_POSITION.top),
                },
                beamRatio,
                STAGE_ASPECT,
              )}
            />

            <span
              className="lucky-meter-fallback__vessel"
              style={{ left: VESSEL_POSITION.left, top: VESSEL_POSITION.top }}
            >
              <span className="lucky-meter-fallback__vessel-glass" />
              <span
                className="lucky-meter-fallback__liquid"
                style={{
                  height: `${fillRatio * 100}%`,
                  background: `linear-gradient(180deg, ${colour?.hex ?? '#f5c451'} 0%, ${
                    colour?.hex ?? '#f5c451'
                  }c9 100%)`,
                  boxShadow: `0 0 14px ${colour?.hex ?? '#f5c451'}88`,
                }}
              />
              <span className="lucky-meter-fallback__vessel-rim" />
            </span>
          </div>
        )}

        <div
          data-testid="lucky-meter-center"
          className={`lucky-meter-stage__readout ${compact ? 'px-1' : 'px-2'}`}
          style={{ left: '50%', top: WHEEL_CENTRE_TOP }}
        >
          {children}
        </div>

        {/* The fixed spout's test hook: the visible spout is geometry in the
            scene, never an SVG. */}
        <span
          aria-hidden="true"
          data-testid="lucky-meter-pointer"
          data-position="7.5"
          className="lucky-meter-stage__pointer-hook"
        />

        <span
          aria-hidden="true"
          data-testid="lucky-vessel-highlight"
          className={`lucky-vessel__highlight lucky-meter-stage__vessel-highlight ${
            vesselPhase === 'settled' ? 'is-active' : ''
          }`}
        />

        {/* The colour's destination: the gold bar beneath the bowl. It carries
            the same vessel attributes the storyboard and the tests observe. */}
        {showDetails && (
          <section
            data-testid="lucky-colour-panel"
            data-vessel-open="1.00"
            data-vessel-fill={formatNumber(fillRatio)}
            data-vessel-renderer={renderMode}
            data-vessel-motion={reducedMotion ? 'calm' : 'full'}
            data-vessel-phase={vesselPhase}
            className={`lucky-colour-bar ${compact ? 'is-compact' : ''} ${plaqueStyles.plaque}`}
            style={{
              left: COLOUR_TEXT_POSITION.left,
              top: COLOUR_TEXT_POSITION.top,
              width: BAR_WIDTH,
              // Above the WebGL canvas (10): the reading's colour is printed on
              // the plaque, not behind it.
              zIndex: 12,
            }}
          >
            <h2 className="sr-only">{LUCKY_COLOUR_LABEL}</h2>
            <span className={`lucky-colour-bar__text ${plaqueStyles.text}`}>
              <span
                className={`lucky-colour-bar__name ${plaqueStyles.name}`}
                data-colour-name={colour?.name ?? undefined}
                style={{ opacity: colour ? 0.45 + fillRatio * 0.55 : 0.6 }}
              >
                {colour ? colour.name : 'Awaiting the reading'}
              </span>
              <span className={`lucky-colour-bar__meta ${plaqueStyles.meta}`}>
                {/* The stored colour is shown only as a small enamel chip and
                    its readable season; the raw HEX is a diagnostic, never
                    visitor-facing text. */}
                {colour ? (
                  <span
                    aria-hidden="true"
                    data-testid="lucky-colour-chip"
                    className="lucky-colour-bar__chip"
                    style={{ background: colour.hex }}
                  />
                ) : null}
                {seasonName ? (
                  <span className="lucky-colour-bar__season">{seasonName}</span>
                ) : null}
              </span>
            </span>
          </section>
        )}

        {/* The number's destination: the plaque's recess. It mounts only once
            the transfer has settled, so the empty plaque stays canvas art. */}
        {numberSettled && shownNumber !== null && (
          <section
            data-testid="lucky-number-panel"
            data-number-landing={numberLanding ? 'true' : 'false'}
            className={`lucky-number-plaque ${compact ? 'is-compact' : ''}`}
            style={{
              left: PLAQUE_POSITION.left,
              top: PLAQUE_POSITION.top,
              width: PLAQUE_WIDTH,
              // Above the WebGL canvas (10), inside the plaque's recess.
              zIndex: 13,
            }}
          >
            <p
              className={`lucky-number-value lucky-number-plaque__value ${
                numberLanding ? numberPlaqueStyles.value : ''
              }`}
              data-testid="lucky-number-value"
              data-value={shownNumber}
            >
              {shownNumber}
            </p>
          </section>
        )}
      </div>
    </div>
  );
}
