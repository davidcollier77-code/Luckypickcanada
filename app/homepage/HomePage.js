'use client';
import "../../themes/default/homepage.css";


import { flushSync } from 'react-dom';
import { playButtonClick, unlockAudioContext } from '../lib/audio';
import { beginLuckyMeterEntry, endLuckyMeterEntry } from '../lib/lucky-meter/entry-transition';
import {
  getCanvas2DContext,
  getGraphicsProfile,
  isPageVisible,
  onReducedMotionChange,
  onVisibilityChange,
  prefersReducedMotion,
  watchContextLoss,
} from '../lib/graphics-capabilities';
import { createAdaptiveFrameLoop } from '../lib/adaptive-performance';
import { frameStepScale } from '../lib/frame-cadence';

import { useState, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import IntentPrefetchLink from '../../components/IntentPrefetchLink';
import { buildLuckyReveal } from '../lucky-reveal';
import { PENDING_CHECKOUT_SESSION_STATE_KEY } from '../lib/google-analytics';
const FAQSection = dynamic(() => import('./FAQSection'));

// PERFORMANCE OPTIMIZATION (Bolt ⚡):
// Lazy load non-critical modal components to reduce the initial JS bundle size.
// These components are only needed upon user interaction (e.g. checkout or reveal completion).
// Expected impact: Faster initial page load and improved Time to Interactive.
const CheckoutModal = dynamic(() => import('../checkout-modal'), { ssr: false });
const LuckyRevealPopup = dynamic(() => import('../lucky-reveal-popup'), { ssr: false });
import { DEFAULT_THEME } from '../../themes/default/theme';
import TurnstileField from '../turnstile-field';
import LuckyRevealsCounter from './LuckyRevealsCounter';

function SectionHeading({ eyebrow, id, title, children }) {
  return (
    <div className="homepage-section-heading">
      <p>{eyebrow}</p>
      <h2 id={id}>{title}</h2>
      {children && <span className="homepage-section-heading-copy">{children}</span>}
    </div>
  );
}

const VERIFY_SESSION_RETRY_DELAYS_MS = [400, 1200, 2500];

/**
 * Verifies a paid checkout session, retrying the transient 409/503 responses
 * that occur while a reveal lock is held or persistence is briefly unavailable.
 *
 * @param {string} sessionId Stripe checkout session id.
 * @param {number} attempt Current retry attempt index.
 * @returns {Promise<object>} Parsed verification payload.
 */
async function fetchVerifiedSession(sessionId, attempt = 0) {
  const res = await fetch(`/api/verify-session?session_id=${encodeURIComponent(sessionId)}`);

  if ((res.status === 409 || res.status === 503) && attempt < VERIFY_SESSION_RETRY_DELAYS_MS.length) {
    await new Promise((resolve) => setTimeout(resolve, VERIFY_SESSION_RETRY_DELAYS_MS[attempt]));
    return fetchVerifiedSession(sessionId, attempt + 1);
  }

  if (!res.ok) throw new Error('Invalid session');
  return res.json();
}

/**
 * Renders the interactive homepage content and animated star canvas.
 * Manages visit counts, checkout and reveal modals, and suggestion feedback.
 *
 * The sections that need no state arrive pre-rendered from the server as
 * `slots`, so only the interactive shell and its islands are hydrated.
 *
 * @param {{ slots?: { communityStories?: import('react').ReactNode, aboutTeaser?: import('react').ReactNode } }} props
 *   Server-rendered sections placed at fixed positions in the page.
 * @returns {import('react').ReactElement} The homepage content and modal elements.
 */
export default function HomePage({ slots }) {
  const [checkoutType, setCheckoutType] = useState(null);
  const [checkoutOpener, setCheckoutOpener] = useState(null);
  const [luckyReveal, setLuckyReveal] = useState(null);
  const luckyRevealOpenerRef = useRef(null);
  const [suggested, setSuggested] = useState(false);
  // The Luck Generator press is acknowledged immediately, while the route's
  // own chunks are still on the wire.
  const [openingMeter, setOpeningMeter] = useState(false);
  // One press acknowledges once: pointerdown and click both fire for the same
  // mouse press, and a canceled press must release the pressed state.
  const arrivalPressRef = useRef(false);
  const arrivalPointerIdRef = useRef(null);
  const arrivalTargetRef = useRef(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingTimeoutRef = useRef(null);
  const [suggestionError, setSuggestionError] = useState('');

  useEffect(() => {
    const handlePageShow = (e) => {
      if (e.persisted) {
        clearTimeout(submittingTimeoutRef.current);
        setIsSubmitting(false);
      }
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);

  useEffect(() => {
    return () => clearTimeout(submittingTimeoutRef.current);
  }, []);

  function handleSuggestionSubmit(event) {
    if (isSubmitting) {
      event.preventDefault();
      return;
    }
    setIsSubmitting(true);
    if (submittingTimeoutRef.current) clearTimeout(submittingTimeoutRef.current);
    submittingTimeoutRef.current = setTimeout(() => setIsSubmitting(false), 8000);
  }

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const urlSessionId =
      searchParams.get('payment') === 'success' ? searchParams.get('session_id') : null;
    const historyState = window.history.state;
    const stateSessionId =
      historyState && typeof historyState === 'object'
        ? historyState[PENDING_CHECKOUT_SESSION_STATE_KEY]
        : null;
    const sessionId =
      (typeof urlSessionId === 'string' && urlSessionId) ||
      (typeof stateSessionId === 'string' && stateSessionId) ||
      null;

    if (sessionId) {
      // SECURITY HARDENING AND ANALYTICS PRIVACY: The pre-hydration URL guard
      // moves the checkout session id out of the address bar into history
      // state before GA4 loads. Verify the paid session server-side and use the
      // persisted server-generated reveal for this specific checkout session.
      fetchVerifiedSession(sessionId)
        .then(data => {
          // Both purchase options share this one presentation mapping, so the
          // paid Lucky Reveal always renders the server-verified results.
          const verifiedReveal = data.success
            ? buildLuckyReveal({
                game: data.game,
                numbers: data.reveal?.numbers,
                luckyColor: data.reveal?.luckyColor,
                luckyDay: data.reveal?.luckyDay,
              })
            : null;

          if (verifiedReveal) {
            setLuckyReveal(verifiedReveal);
          } else if (data.success) {
            console.error('Lucky reveal data missing from verified session');
            setSuggestionError('Unable to load your lucky reveal. Please contact support if you were charged.');
          } else {
            console.error('Session verification failed:', data.error);
            setSuggestionError('Unable to verify payment. Please contact support if you were charged.');
          }
        })
        .catch(err => {
          console.error('Session verification error:', err);
          setSuggestionError('Unable to verify payment. Please contact support if you were charged.');
        });
    }

    setSuggested(searchParams.get('suggested') === '1');
    setSuggestionError(searchParams.get('suggestionError') || '');

    // SECURITY HARDENING: Remove suggestion parameters from the URL so they
    // do not fabricate a false success/error state on subsequent page reloads.
    if (searchParams.has('suggested') || searchParams.has('suggestionError')) {
      const newUrl = new URL(window.location.href);
      newUrl.searchParams.delete('suggested');
      newUrl.searchParams.delete('suggestionError');
      const preservedState =
        historyState &&
        typeof historyState === 'object' &&
        PENDING_CHECKOUT_SESSION_STATE_KEY in historyState
          ? {
              [PENDING_CHECKOUT_SESSION_STATE_KEY]:
                historyState[PENDING_CHECKOUT_SESSION_STATE_KEY],
            }
          : null;
      window.history.replaceState(preservedState, '', newUrl.toString());
    }
  }, []);

  // Total Visits state
  const [totalVisits, setTotalVisits] = useState(null);

  useEffect(() => {
    // Fetch initial visits count for the homepage
    fetch('/api/visits')
      .then((res) => res.json())
      .then((data) => {
        if (data && typeof data.visits === 'number') {
          setTotalVisits(data.visits);
        }
      })
      .catch((err) => console.error("Failed to fetch visits:", err));
  }, []);


  // Viewport-Wide Shooting Stars & Constellation Twinkle
  const backgroundCanvasRef = useRef(null);

  useEffect(() => {
    const canvas = backgroundCanvasRef.current;
    if (!canvas) return;

    const ctx = getCanvas2DContext(canvas, { alpha: true });
    if (!ctx) return;

    let reducedMotion = prefersReducedMotion();
    const particleScale = getGraphicsProfile().particleScale;
    const frameLoop = createAdaptiveFrameLoop();
    let contextLost = false;

    let ambientStars = [];
    let shootingStars = [];


    /**
     * Creates randomly positioned stars, each with a ~16% chance of independent
     * twinkling. Twinkle speeds are in radians per millisecond; phases are in radians.
     *
     * @param {number} width - Canvas width in pixels.
     * @param {number} height - Canvas height in pixels.
     * @returns {Object[]} New star records, roughly one per 2,000 square pixels
     * rounded down. A constrained device scales that density down; empty when
     * the scaled canvas area is less than 2,000 square pixels.
     */
    const initAmbientStars = (width, height) => {
      const numStars = Math.floor((width * height * particleScale) / 2000);
      const newStars = [];
      for (let i = 0; i < numStars; i++) {
        // Only a small subset (~16%) of stars will twinkle independently
        const canTwinkle = Math.random() < 0.16;

        newStars.push({
          x: Math.random() * width,
          y: Math.random() * height,
          radius: Math.random() * 0.8 + 0.5, // ~0.5px-1.3px radius (1px-2.6px diameter) to prevent sub-pixel blur
          baseAlpha: Math.random() * 0.5 + 0.2, // Slightly brighter base alpha
          canTwinkle: canTwinkle,
          twinkleSpeed: canTwinkle ? (Math.random() * 0.004 + 0.002) : 0, // Perceptible but gentle twinkle speed
          twinklePhase: canTwinkle ? Math.random() * Math.PI * 2 : 0, // Random starting phase
        });
      }
      return newStars;
    };

    const spawnShootingStar = (width, height) => {
      if (reducedMotion) return;
      if (shootingStars.length >= 3) return;

      const startX = Math.random() * width;
      const startY = Math.random() * (height * 0.8);

      const length = Math.random() * 40 + 40;
      const angle = (Math.random() * 90 + 20) * (Math.PI / 180);
      const finalAngle = Math.random() > 0.5 ? angle : Math.PI - angle;
      const speed = Math.random() * 10 + 8;

      shootingStars.push({
        x: startX,
        y: startY,
        length: length,
        angle: finalAngle,
        speed: speed,
        life: 1.0,
        decay: Math.random() * 0.015 + 0.01,
        coreGlow: Math.random() * 0.5 + 0.5,
      });
    };

    const resizeCanvas = () => {
      const newWidth = window.innerWidth;
      const newHeight = window.innerHeight;
      if (canvas.width !== newWidth || canvas.height !== newHeight) {
        canvas.width = newWidth;
        canvas.height = newHeight;
        ambientStars = initAmbientStars(canvas.width, canvas.height);
      }
    };

    // Initial setup
    canvas.width = window.innerWidth || 1024;
    canvas.height = window.innerHeight || 768;
    ambientStars = initAmbientStars(canvas.width, canvas.height);

    // Timers
    let shootingStarTimeout;
    let doubleStarTimeout;
    /**
     * Schedules recurring shooting-star spawn attempts 30–60 seconds apart, with
     * a 15% chance of a second attempt 0.5–2 seconds later. Schedules nothing if
     * reduced motion was preferred when the effect initialized.
     */
    const scheduleShootingStar = () => {
      if (reducedMotion) return;
      clearTimeout(shootingStarTimeout);
      const delay = Math.random() * 20000 + 10000; // 10s to 30s
      shootingStarTimeout = setTimeout(() => {
        spawnShootingStar(canvas.width, canvas.height);

        if (Math.random() < 0.15) {
          const doubleDelay = Math.random() * 1500 + 500;
          clearTimeout(doubleStarTimeout);
          doubleStarTimeout = setTimeout(() => {
            spawnShootingStar(canvas.width, canvas.height);
          }, doubleDelay);
        }

        scheduleShootingStar();
      }, delay);
    };
    scheduleShootingStar();



    /**
     * Repaints the star canvas, advances shooting stars, removes expired ones,
     * and schedules the next animation frame. Reduced motion paints one static
     * frame; a hidden document or a lost context schedules nothing.
     */
    const draw = (_time, frame) => {
      if (contextLost) return;
      const step = frameStepScale(frame?.delta);

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const currentTime = Date.now();
      const width = canvas.width;
      const height = canvas.height;

      // Ensure composite operation and globalAlpha are clean for ambient stars
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1.0;

      // Draw Ambient Stars
      ctx.fillStyle = '#ffffff'; // Bolt: Static fillStyle hoisted outside loop
      for (let i = 0; i < ambientStars.length; i++) {
        const star = ambientStars[i];

        // Add subtle independent twinkling for the sparse subset of active stars
        if (star.canTwinkle && !reducedMotion) {
          // Slow sine wave based on time, phase, and speed
          const currentAlpha = star.baseAlpha + Math.sin(currentTime * star.twinkleSpeed + star.twinklePhase) * 0.4;
          if (currentAlpha <= 0) continue;
          ctx.globalAlpha = currentAlpha > 1 ? 1 : currentAlpha;
        } else {
          ctx.globalAlpha = star.baseAlpha;
        }

        ctx.fillRect(star.x - star.radius, star.y - star.radius, star.radius * 2, star.radius * 2);
      }

      // Draw Shooting Stars
      ctx.globalCompositeOperation = 'lighter';
      for (let i = shootingStars.length - 1; i >= 0; i--) {
        const star = shootingStars[i];

        star.x += Math.cos(star.angle) * star.speed * step;
        star.y += Math.sin(star.angle) * star.speed * step;
        star.life -= star.decay * step;

        if (star.life <= 0) {
            shootingStars.splice(i, 1);
            continue;
        }

        const currentLength = star.length * Math.min(1, star.life * 2);
        const tailX = star.x - Math.cos(star.angle) * currentLength;
        const tailY = star.y - Math.sin(star.angle) * currentLength;

        // PERFORMANCE OPTIMIZATION (Bolt ⚡):
        // Replaced string interpolation for `rgba(...)` with static hex colors
        // and manipulated opacity via `ctx.globalAlpha`.
        ctx.globalAlpha = Math.max(0, star.life);

        const gradient = ctx.createLinearGradient(star.x, star.y, tailX, tailY);
        gradient.addColorStop(0, 'rgb(255, 240, 200)');
        gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');

        ctx.beginPath();
        ctx.moveTo(star.x, star.y);
        ctx.lineTo(tailX, tailY);
        ctx.strokeStyle = gradient;
        ctx.lineWidth = Math.max(0.5, star.life * 1.5);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(star.x - 0.5, star.y - 0.5, 1.5, 1.5);
      }
      ctx.globalAlpha = 1.0;
      ctx.globalCompositeOperation = 'source-over';

      if (!reducedMotion && !contextLost && isPageVisible()) {
        frameLoop.request(draw);
      }
    };

    const stopAnimation = () => {
      frameLoop.cancel();
    };

    draw();
    let resizeTimeout;
    const handleResize = () => {
      clearTimeout(resizeTimeout);
      resizeTimeout = setTimeout(() => {
        resizeCanvas();
        stopAnimation();
        draw();
      }, 200);
    };
    window.addEventListener('resize', handleResize);

    const stopMotionListener = onReducedMotionChange((matches) => {
      reducedMotion = matches;
      if (matches) {
        clearTimeout(shootingStarTimeout);
        clearTimeout(doubleStarTimeout);
      } else {
        scheduleShootingStar();
      }
      stopAnimation();
      draw();
    });

    const stopVisibilityListener = onVisibilityChange((visible) => {
      if (!visible) {
        stopAnimation();
        return;
      }
      stopAnimation();
      draw();
    });

    const stopContextWatcher = watchContextLoss(canvas, {
      onLost: () => {
        contextLost = true;
        stopAnimation();
      },
      onRestored: () => {
        contextLost = false;
        resizeCanvas();
        stopAnimation();
        draw();
      },
    });

    return () => {
      window.removeEventListener('resize', handleResize);
      stopMotionListener();
      stopVisibilityListener();
      stopContextWatcher();
      clearTimeout(shootingStarTimeout);
      clearTimeout(doubleStarTimeout);
      if (typeof resizeTimeout !== 'undefined') clearTimeout(resizeTimeout);
      frameLoop.dispose();
    };
  }, []);

  /**
   * Opens the single Lucky Reveal selection popup, where the customer chooses
   * 6 Pick or 7 Pick and then the Personal or Gift delivery option.
   */
  function openLuckyRevealCheckout(event) {
    // Capture the trigger during the click. The lazy modal can mount after Tab
    // has moved focus, so reading document.activeElement at mount is unsafe.
    setCheckoutOpener(event?.currentTarget ?? null);
    setCheckoutType('lucky_reveal');
  }

  function openTipJar(event) {
    setCheckoutOpener(event?.currentTarget ?? null);
    setCheckoutType('tip');
  }

  /**
   * Acknowledges the Luck Generator press on the same frame and unlocks the
   * shared audio context.
   *
   * The route change is a client navigation in the same document, so resuming
   * the context inside this press lets the arrival breeze play once the meter
   * is on screen. Nothing is played here, no navigation is intercepted and no
   * delay is introduced: the pressed state only says the press was received
   * while the route's chunks and render work finish.
   */
  function beginLuckMeterArrival(event) {
    // A modified or secondary press opens the destination elsewhere or does
    // nothing at all, so this page must not stay pressed.
    if (
      event?.metaKey || event?.ctrlKey || event?.shiftKey || event?.altKey
      || (event?.type === 'pointerdown' && event.button !== 0)
    ) {
      return;
    }
    // pointerdown and click describe the same physical press; the first one
    // acknowledges it and the second must not flush a second time. The click is
    // the committed activation that hands the welcome voice to this entry.
    const committed = event?.type === 'click';
    if (arrivalPressRef.current) {
      if (committed) {
        beginLuckyMeterEntry({ trigger: 'homepage-cta', welcomeVoice: true });
      }
      return;
    }
    arrivalPressRef.current = true;
    if (event?.type === 'pointerdown') {
      arrivalPointerIdRef.current = event.pointerId;
      arrivalTargetRef.current = event.currentTarget;
    }

    // A client navigation can replace this page before the next frame, so the
    // pressed state is committed synchronously inside the gesture. The
    // navigation itself is untouched: nothing is delayed, intercepted or
    // resolved early.
    //
    // The Lucky Meter entry starts in the same gesture. It records one entry,
    // opens the full-screen transition and starts the hub's critical
    // preparation, so no Lucky Meter work waits for the destination document.
    flushSync(() => {
      setOpeningMeter(true);
      beginLuckyMeterEntry({ trigger: 'homepage-cta', welcomeVoice: committed });
    });
    void unlockAudioContext();
  }

  function cancelLuckMeterArrival() {
    if (!arrivalPressRef.current) return;
    arrivalPressRef.current = false;
    arrivalPointerIdRef.current = null;
    arrivalTargetRef.current = null;
    setOpeningMeter(false);
    // A cancelled press must not leave the shared entry over the homepage.
    endLuckyMeterEntry('cancelled');
  }

  useEffect(() => {
    // A mouse press released off the link fires no click and no pointercancel.
    // End the press and the shared entry; a release on the link keeps them for
    // its normal click.
    const handlePointerUp = (event) => {
      if (!arrivalPressRef.current) return;
      if (event.pointerId !== arrivalPointerIdRef.current) return;
      const target = arrivalTargetRef.current;
      arrivalPointerIdRef.current = null;
      arrivalTargetRef.current = null;
      if (target instanceof Element && target.contains(event.target)) return;
      cancelLuckMeterArrival();
    };
    // A browser can cancel the pointer instead of delivering pointerup, and
    // the cancel target can be the entry overlay rather than the link. Release
    // the pressed CTA and the shared entry in that case too.
    const handlePointerCancel = (event) => {
      if (!arrivalPressRef.current) return;
      if (event.pointerId !== arrivalPointerIdRef.current) return;
      cancelLuckMeterArrival();
    };
    document.addEventListener('pointerup', handlePointerUp, true);
    document.addEventListener('pointercancel', handlePointerCancel, true);
    return () => {
      document.removeEventListener('pointerup', handlePointerUp, true);
      document.removeEventListener('pointercancel', handlePointerCancel, true);
    };
  }, []);

  function closeLuckyReveal() {
    setLuckyReveal(null);
    const historyState = window.history.state;
    if (
      historyState &&
      typeof historyState === 'object' &&
      PENDING_CHECKOUT_SESSION_STATE_KEY in historyState
    ) {
      const nextState = { ...historyState };
      delete nextState[PENDING_CHECKOUT_SESSION_STATE_KEY];
      window.history.replaceState(nextState, '', window.location.href);
    }
    const url = new URL(window.location.href);
    if (url.searchParams.has('payment') || url.searchParams.has('session_id')) {
      // If the pre-hydration guard could not clean the URL, leave with a full
      // navigation so no history event records the checkout session id.
      url.searchParams.delete('payment');
      url.searchParams.delete('session_id');
      window.location.replace(url.toString());
    }
  }

  return (
    <div className="lucky-site-shell homepage-experience block pt-0 mt-0 pb-12 px-4 w-full mx-auto">



      {/* 1. & 3. Viewport-Wide Shooting Stars & Constellation Twinkle */}
      <canvas
        ref={backgroundCanvasRef}
        className="homepage-star-canvas fixed inset-0 w-full h-full pointer-events-none -z-10"
        style={{ position: 'fixed' }}
      />
      <section id="play-explore" className="homepage-section" aria-labelledby="play-explore-heading">
        <SectionHeading eyebrow="Free to explore" id="play-explore-heading" title="Play & Explore">
          Discover a little magic, everyday.
        </SectionHeading>
        <div className="homepage-community-grid">
        <article id="lucky-meter" className="homepage-community-card backdrop-blur-sm bg-black/20">
          <p className="homepage-offer-kicker">DAILY RESONANCE RITUAL</p>
          <h3 className="text-3xl sm:text-4xl font-bold tracking-tight mb-3">LUCK GENERATOR</h3>
          <p className="text-[15px] sm:text-base text-white/80 leading-relaxed mb-5">How's your luck looking today? Give the Luck Generator a try and discover your daily reading. Sit back and enjoy the show as your result comes to life with a little sparkle and Canadian inspiration!</p>
          <div className="flex flex-col items-center gap-2">
            <IntentPrefetchLink
              href="/lucky-meter"
              onPointerDown={beginLuckMeterArrival}
              onClick={beginLuckMeterArrival}
              onPointerCancel={cancelLuckMeterArrival}
              data-opening={openingMeter ? 'true' : undefined}
              aria-busy={openingMeter ? true : undefined}
              className="gold-3d-btn relative group inline-flex items-center justify-center px-6 py-3 rounded-full bg-linear-to-b from-yellow-400 to-amber-600 text-slate-900 font-bold transition-all duration-300 shadow-[0_4px_10px_rgba(0,0,0,0.3),inset_0_2px_2px_rgba(255,255,255,0.5)] hover:shadow-[0_6px_20px_rgba(251,191,36,0.6),inset_0_2px_2px_rgba(255,255,255,0.6)] hover:scale-105 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
              // The gold CTA's own pressed rules own transform and box-shadow;
              // dimming acknowledges the press without overriding them.
              style={openingMeter ? { opacity: 0.82 } : undefined}
            >
              <span className="gold-cta-emoji" aria-hidden="true">✨</span>Check Luck Generator <span aria-hidden="true">→</span>
            </IntentPrefetchLink>
            <span className="sr-only" role="status" aria-live="polite">
              {openingMeter ? 'Opening your Daily Resonance' : ''}
            </span>
            {totalVisits !== null && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-200 text-[12px] font-medium tracking-wide">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span>
                Total visits: {totalVisits.toLocaleString()}
              </div>
            )}
          </div>
        </article>
        <article id="daily-card-reveal" className="homepage-community-card backdrop-blur-sm bg-black/20">
          <p className="homepage-offer-kicker">DAILY CARD REVEAL</p>
          <h3 className="text-2xl sm:text-3xl font-bold tracking-tight mb-2">Today's Lucky Card</h3>
          <p className="text-[15px] sm:text-base text-white/80 leading-relaxed mb-5">A little surprise is waiting for you! Discover today's Lucky Card, enjoy the reveal, and add another special card to your collection. Keep collecting, because you never know when new cards might be added!</p>
          <IntentPrefetchLink href="/reveal" className="gold-3d-btn relative group inline-flex items-center justify-center px-6 py-3 rounded-full bg-linear-to-b from-yellow-400 to-amber-600 text-slate-900 font-bold transition-all duration-300 shadow-[0_4px_10px_rgba(0,0,0,0.3),inset_0_2px_2px_rgba(255,255,255,0.5)] hover:shadow-[0_6px_20px_rgba(251,191,36,0.6),inset_0_2px_2px_rgba(255,255,255,0.6)] hover:scale-105 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"><span className="gold-cta-emoji" aria-hidden="true">♠</span>Reveal Today&apos;s Card <span aria-hidden="true">→</span></IntentPrefetchLink>
        </article>
        <article id="crystal-ball" className="homepage-community-card backdrop-blur-sm bg-black/20">
          <p className="homepage-offer-kicker">MYSTICAL CRYSTAL BALL</p>
          <h3 className="text-2xl sm:text-3xl font-bold tracking-tight mb-2">Crystal Ball</h3>
          <p className="text-[15px] sm:text-base text-white/80 leading-relaxed mb-5">Have something on your mind? Take a moment, focus on your question, and let the Crystal Ball reveal a little mystery. You never know what kind of unexpected message might be waiting for you!</p>
          <IntentPrefetchLink href="/crystal-ball" className="gold-3d-btn relative group inline-flex items-center justify-center px-6 py-3 rounded-full bg-linear-to-b from-yellow-400 to-amber-600 text-slate-900 font-bold transition-all duration-300 shadow-[0_4px_10px_rgba(0,0,0,0.3),inset_0_2px_2px_rgba(255,255,255,0.5)] hover:shadow-[0_6px_20px_rgba(251,191,36,0.6),inset_0_2px_2px_rgba(255,255,255,0.6)] hover:scale-105 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"><span className="gold-cta-emoji" aria-hidden="true">🔮</span>ASK THE CRYSTAL BALL <span aria-hidden="true">→</span></IntentPrefetchLink>
        </article>
        </div>
      </section>

      {/* Rendered by the server (app/homepage/HomeStaticSections.js) and streamed
          in as a slot, so this markup never enters the client hydration tree. */}
      {slots?.communityStories ?? (
        // Defensive: the slot is always supplied by app/page.js. Keeping an
        // anchor here means a future wiring mistake cannot silently break the
        // navigation's #community-stories target.
        <div id="community-stories" aria-hidden="true" />
      )}

      <section id="personalized" className="homepage-section" aria-labelledby="picks-heading">
        <SectionHeading eyebrow="One reveal, two ways to receive it" id="picks-heading" title="Lucky Reveals — Your Little Touch of Luck">
          Get ready to discover your own little touch of luck! Enjoy a fun and exciting reveal featuring your special set of lucky numbers, a colour to wear for a little extra luck, and a lucky day to look forward to. Who knows what little surprises the day might bring? Enjoy it yourself or share a little luck with someone special!
        </SectionHeading>
        <div className="homepage-offer-grid" style={{ gridTemplateColumns: '1fr' }}>
          <article className="homepage-offer homepage-offer-featured">
            <picture><source type="image/avif" srcSet="/1784889264858-352w.avif 352w, /1784889264858.avif 704w" sizes="(max-width: 768px) 352px, 704px" /><source type="image/webp" srcSet="/1784889264858-352w.webp 352w, /1784889264858.webp 704w" sizes="(max-width: 768px) 352px, 704px" /><img className="homepage-offer-image" src="/1784889264858.png" srcSet="/1784889264858-352w.webp 352w, /1784889264858.webp 704w" sizes="(max-width: 768px) 352px, 704px" alt="" width="704" height="1524" loading="lazy" suppressHydrationWarning={true} /></picture>
            <p className="homepage-offer-kicker">Lucky Reveals · CAD $1.00 or CAD $1.99</p>
            <h3 className="homepage-offer-title text-xl sm:text-2xl font-semibold mb-2">Lucky Reveals</h3>
            <p className="text-[14px] sm:text-[15px] text-white/80 leading-relaxed mb-5">One reveal, and you choose how it reaches you. Pick 6 Pick or 7 Pick for your numbers, lucky color, and lucky day — then keep it for yourself on the website, or send the very same reveal to someone by email.</p>
            <div className="homepage-choice-row"><span>6 Pick</span><span>7 Pick</span><span>Personal Reveal</span><span>Gift Reveal</span></div>
            <p className="homepage-offer-note">Personal Reveal · CAD $1.00 — no email delivery. Gift Reveal · CAD $1.99 — same reveal, email delivery included.</p>
            <button type="button" ref={luckyRevealOpenerRef} className="gold-3d-btn relative group inline-flex items-center justify-center px-6 py-3 rounded-full bg-linear-to-b from-yellow-400 to-amber-600 text-slate-900 font-bold transition-all duration-300 shadow-[0_4px_10px_rgba(0,0,0,0.3),inset_0_2px_2px_rgba(255,255,255,0.5)] hover:shadow-[0_6px_20px_rgba(251,191,36,0.6),inset_0_2px_2px_rgba(255,255,255,0.6)] hover:scale-105 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400" onClick={(event) => { playButtonClick(); openLuckyRevealCheckout(event); }}><span className="gold-cta-emoji" aria-hidden="true">🎁</span>Choose Your Reveal</button>
          </article>
        </div>
      </section>

      {/* Paid Lucky Reveal counter: the reserved slot below the reveal section and
          above the Tip Jar. It shows a public total only; no location lookup or
          location data is involved. */}
      <LuckyRevealsCounter />

      <section id="tip-jar-section" className="homepage-section" aria-labelledby="tip-jar-heading">
        <div className="homepage-offer-grid" style={{ gridTemplateColumns: '1fr', maxWidth: '760px', margin: '0 auto' }}>
          <article className="homepage-offer homepage-tip-jar">

            <p className="homepage-offer-kicker">Keep the lights glowing</p>
            <h2 id="tip-jar-heading" className="homepage-offer-title text-xl sm:text-2xl font-semibold mb-2">Tip Jar — Help Keep the Luck Rolling</h2>
            <div className="homepage-copy-stack">
              <p>Enjoying Lucky Pick Canada? If you've had a little fun exploring the site, consider leaving a little something in our Tip Jar. Your support helps keep Lucky Pick Canada going, improving, and growing.</p>
              <p>Whether you're simply enjoying the site and would like to show your appreciation, or you have an idea for something you'd love to see in the future, we'd be delighted to hear from you. Every contribution, big or small, helps us build on what we've started.</p>
              <p>Whether it's a tip, a donation, or a suggestion, it's sincerely appreciated. Thank you for being part of the journey!</p>
            </div>
            <p className="homepage-offer-note">Tip jar · Choose your amount</p>
            <div className="inline-block"><button type="button" className="gold-3d-btn gold-btn-glow relative overflow-hidden group inline-flex items-center justify-center px-6 py-3 rounded-full bg-linear-to-b from-yellow-400 to-amber-600 text-slate-900 font-bold transition-all duration-300 shadow-[0_4px_10px_rgba(0,0,0,0.3),inset_0_2px_2px_rgba(255,255,255,0.5)] hover:shadow-[0_6px_20px_rgba(251,191,36,0.6),inset_0_2px_2px_rgba(255,255,255,0.6)] hover:scale-105 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400" onClick={(event) => { playButtonClick(); openTipJar(event); }}><span className="gold-cta-emoji" aria-hidden="true">❤️</span>Open the tip jar<span className="gold-shimmer absolute inset-0 block w-full h-full bg-linear-to-r from-transparent via-white/30 to-transparent -translate-x-full group-hover:animate-none animate-shimmer pointer-events-none" aria-hidden="true"></span></button></div>
          </article>
        </div>
      </section>

      <section id="community" className="homepage-community-banner" aria-labelledby="community-heading">
        <div>
          <p className="homepage-offer-kicker">Facebook Group</p>
          <h2 id="community-heading">Keep the good energy moving.</h2>
          <p>Share a story, celebrate a small win, and connect with fellow Lucky Pick Canada explorers.</p>
        </div>
        <a href="https://www.facebook.com/groups/1060808069624999/" target="_blank" rel="noopener noreferrer" className="homepage-community-image">
          <picture><source type="image/avif" srcSet="/FB_IMG_1785107325979-551w.avif 551w, /FB_IMG_1785107325979-800w.avif 800w, /FB_IMG_1785107325979.avif 1376w" sizes="(max-width: 768px) 100vw, 551px" /><source type="image/webp" srcSet="/FB_IMG_1785107325979-551w.webp 551w, /FB_IMG_1785107325979-800w.webp 800w, /FB_IMG_1785107325979.webp 1376w" sizes="(max-width: 768px) 100vw, 551px" /><img src={DEFAULT_THEME.assets.communityCover} srcSet="/FB_IMG_1785107325979-551w.jpg 551w, /FB_IMG_1785107325979-800w.jpg 800w, /FB_IMG_1785107325979.jpg 1376w" sizes="(max-width: 768px) 100vw, 551px" alt="Lucky Pick Canada Community Facebook group cover" width="1376" height="768" loading="lazy" /></picture>
        </a>
      </section>

      <FAQSection />

      <section id="suggestion-box" className="suggestion-box premium-surface" aria-labelledby="suggestion-box-heading">
        <div className="suggestion-box-copy">
          <h2 id="suggestion-box-heading">Suggestion Box — Your Ideas Help Shape What's Next</h2>
          <div className="homepage-copy-stack suggestion-box-intro">
            <p>Lucky Pick Canada is always growing, and we'd love you to be part of that journey!</p>
            <p>Have an idea for something new, a feature you'd enjoy, or an improvement you'd like to see? We'd love to hear from you.</p>
            <p>Big ideas, little ideas, and everything in between are welcome. Your suggestions help inspire what comes next and make Lucky Pick Canada an even better place for everyone to enjoy.</p>
            <p>Thanks for helping us shape the future!</p>
          </div>
        </div>
        {suggested && <p className="suggestion-box-notice suggestion-box-notice-success" role="status">Thanks for the suggestion. I’ll review it soon.</p>}
        {suggestionError && <p className="suggestion-box-notice suggestion-box-notice-error" role="alert">{suggestionError}</p>}
        <form action="/api/suggestions" method="post" onSubmit={handleSuggestionSubmit} className="suggestion-box-form">
          <div className="suggestion-box-fields">
            <label>Name <span>(optional)</span><input name="name" type="text" maxLength="40" placeholder="Your name" /></label>
            <label>Email <span>(optional)</span><input name="email" type="email" maxLength="120" placeholder="you@example.com" /></label>
          </div>
          <label>Your suggestion <span>(required)</span><textarea name="message" minLength="10" maxLength="1000" rows={5} placeholder="Tell us what's on your mind. What would you love to see on Lucky Pick Canada?" required /></label>
          <label aria-hidden="true" className="suggestion-box-honeypot">Website<input name="website" type="text" tabIndex={-1} autoComplete="off" /></label>
          <TurnstileField submitButtonId="suggestion-box-submit" action="suggestion-box" />
          <button id="suggestion-box-submit" type="submit" disabled={isSubmitting} onClick={playButtonClick} className={`gold-3d-btn gold-btn-glow relative group overflow-hidden inline-flex items-center justify-center px-6 py-3 rounded-full bg-linear-to-b from-yellow-400 to-amber-600 text-slate-900 font-bold transition-all duration-300 hover:shadow-[0_6px_20px_rgba(251,191,36,0.6),inset_0_2px_2px_rgba(255,255,255,0.6)] hover:scale-105 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${isSubmitting ? 'opacity-70 cursor-not-allowed hover:scale-100' : ''}`}><span className="gold-cta-emoji" aria-hidden="true">💡</span>{isSubmitting ? 'Please wait...' : 'Share Your Idea'} {!isSubmitting && <span aria-hidden="true">→</span>}{!isSubmitting && <span className="gold-shimmer absolute inset-0 block h-full w-full bg-linear-to-r from-transparent via-white/30 to-transparent -translate-x-full animate-shimmer pointer-events-none group-hover:animate-none" aria-hidden="true"></span>}</button>
        </form>
      </section>

      {/* About the Creator teaser: server-rendered slot, see above. */}
      {slots?.aboutTeaser ?? <div aria-hidden="true" />}


      {checkoutType && (
        <CheckoutModal
          type={checkoutType}
          openerElement={checkoutOpener}
          onClose={() => {
            setCheckoutType(null);
            setCheckoutOpener(null);
          }}
        />
      )}
      {luckyReveal && (
        <LuckyRevealPopup
          reveal={luckyReveal}
          onClose={closeLuckyReveal}
          returnFocusRef={luckyRevealOpenerRef}
        />
      )}
    </div>
  );
}
