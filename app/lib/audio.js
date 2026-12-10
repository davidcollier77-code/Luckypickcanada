import { CONFETTI_POP_URL } from './confettiPopSource.mjs';
import {
  allowSpeculativeAudio,
  registerReleasableResource,
} from './adaptive-performance.js';

const audioCache = {};

let audioUnlockPromise = null;

/**
 * Resumes the shared Howler audio context from inside a user gesture.
 *
 * Browsers create the context suspended until the document has been activated,
 * and a client-side route change is the same document, so a press that happens
 * before the navigation can warm the context for the destination's opening
 * sound. It never loads a cue, creates a Howl or plays anything: preparation and
 * playback keep their existing owners. A blocked or unsupported context resolves
 * false so callers can stay silent instead of retrying into the policy, and no
 * attempt is cached, so a later press always re-checks the live state.
 *
 * @returns {Promise<boolean>} True once the shared context is running.
 */
export function unlockAudioContext() {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (audioUnlockPromise) return audioUnlockPromise;

  audioUnlockPromise = import('howler')
    .then(({ Howler }) => {
      if (!Howler) return false;

      // Howler creates the shared context together with the first Howl. When a
      // press wins that race, the public volume getter performs the same lazy
      // setup inside this gesture, so the context starts unlocked instead of
      // waiting for an activation that already happened.
      if (!Howler.ctx) Howler.volume();

      const context = Howler.ctx;
      if (!context) return false;
      if (context.state === 'running') return true;
      if (typeof context.resume !== 'function') return false;
      return context.resume().then(
        () => context.state === 'running',
        () => false,
      );
    })
    .catch(() => false)
    .then((unlocked) => {
      // This gesture only proves this attempt. Browsers may suspend a running
      // context again later, so a success is not cached: the next press reads
      // the live state and resumes it when needed. An in-flight attempt is
      // still shared, so simultaneous presses collapse into one resume.
      audioUnlockPromise = null;
      return unlocked;
    });

  return audioUnlockPromise;
}

/*
 * One recorded physical switch press for every action button. The recording is
 * a real light switch, not a synthesised interface tone; its source and licence
 * are recorded in public/sounds/button-click-audio-source.md.
 *
 * A press can reach this function twice in one interaction: once from the
 * control's own handler and once from the shared delegated listener. The short
 * repeat window collapses those reports into one sound, and stopping the single
 * pooled instance before playback means rapid presses restart the click instead
 * of stacking copies.
 */
const BUTTON_CLICK_URL = '/sounds/button-click.wav';
const BUTTON_CLICK_VOLUME = 0.32;
const BUTTON_CLICK_REPEAT_WINDOW_MS = 45;
let buttonClickLoadPromise = null;
let buttonClickPendingPlay = null;
let lastButtonClickAt = -Infinity;

/**
 * Loads and decodes the shared press recording once.
 *
 * @returns {Promise<import('howler').Howl | null>} The ready sound, or null when it cannot load.
 */
function loadButtonClick() {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (audioCache.buttonClick?.state() === 'loaded') {
    return Promise.resolve(audioCache.buttonClick);
  }
  if (buttonClickLoadPromise) return buttonClickLoadPromise;

  buttonClickLoadPromise = import('howler')
    .then(({ Howl }) => new Promise((resolve, reject) => {
      const sound = new Howl({
        src: [BUTTON_CLICK_URL],
        volume: BUTTON_CLICK_VOLUME,
        pool: 1,
        preload: true,
      });
      sound.on('playerror', (_id, error) => {
        // A blocked context or missing output device must never break the control.
        console.warn('Button click playback failed:', error);
      });
      audioCache.buttonClick = sound;

      if (sound.state() === 'loaded') {
        resolve(sound);
        return;
      }

      sound.once('load', () => resolve(sound));
      sound.once('loaderror', (_id, error) => {
        reject(new Error(`Button click failed to load: ${String(error)}`));
      });
    }))
    .catch((error) => {
      buttonClickLoadPromise = null;
      audioCache.buttonClick = null;
      console.warn('Button click unavailable', error);
      return null;
    });

  return buttonClickLoadPromise;
}

/**
 * Prepares the press recording from the first pointer or key intent, so the
 * later click can start it inside the same user activation on a phone.
 *
 * @returns {Promise<unknown>} Resolves when the sound is ready or the load failed.
 */
export function preloadButtonClick() {
  if (typeof window === 'undefined') return Promise.resolve(null);
  return loadButtonClick();
}

/**
 * Plays the button-click sound from the current user activation, loading Howler
 * on the first press and reusing the cached, single pooled sound afterwards.
 * Does nothing when called on the server. Never rejects: a missing or blocked
 * sound stays silent instead of breaking the control that was pressed.
 *
 * @returns {Promise<void>} Resolves after requesting playback, not when playback ends.
 */
export function playButtonClick() {
  if (typeof window === 'undefined') return Promise.resolve();

  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (now - lastButtonClickAt < BUTTON_CLICK_REPEAT_WINDOW_MS) {
    return Promise.resolve();
  }
  lastButtonClickAt = now;

  // Resume the shared context before any await. The gesture that called this
  // function is the one that unlocks it on a mobile browser.
  void unlockAudioContext();

  const sound = audioCache.buttonClick;
  if (sound?.state() === 'loaded') {
    try {
      sound.stop();
      sound.play();
    } catch (error) {
      console.warn('Button click playback failed', error);
    }
    return Promise.resolve();
  }

  // A cold first press can take longer than the repeat window to decode. Share
  // one pending play so several presses during that load start the click once.
  if (!buttonClickPendingPlay) {
    buttonClickPendingPlay = loadButtonClick()
      .then((loaded) => {
        buttonClickPendingPlay = null;
        // An idle release may have unloaded the sound while this was waiting.
        if (!loaded || audioCache.buttonClick !== loaded) return;
        loaded.stop();
        loaded.play();
      })
      .catch((error) => {
        buttonClickPendingPlay = null;
        console.warn('Button click playback failed', error);
      });
  }
  return buttonClickPendingPlay;
}

/**
 * Load and decode the Explore Your Luck chime before the user activates the
 * interaction. Sharing the promise prevents duplicate Howl instances.
 *
 * @returns {Promise<void>} Resolves when the sound is ready to play.
 */
let confettiPopLoadPromise = null;

function loadConfettiPop() {
  if (typeof window === 'undefined') return Promise.resolve();

  if (audioCache.confettiPop?.state() === 'loaded') return Promise.resolve();
  if (confettiPopLoadPromise) return confettiPopLoadPromise;

  confettiPopLoadPromise = import('howler')
    .then(({ Howl }) => new Promise((resolve, reject) => {
      const sound = new Howl({
        src: [CONFETTI_POP_URL],
        html5: true,
        volume: 0.45,
        preload: true,
      });
      sound.on('playerror', (_id, error) => {
        // Howler reports asynchronous HTML5 media-policy failures through this event.
        console.error('Confetti pop playback failed:', error);
      });
      audioCache.confettiPop = sound;

      if (sound.state() === 'loaded') {
        resolve();
        return;
      }

      sound.once('load', () => resolve());
      sound.once('loaderror', (_id, error) => {
        reject(new Error(`Confetti pop failed to load: ${String(error)}`));
      });
    }))
    .catch((error) => {
      confettiPopLoadPromise = null;
      audioCache.confettiPop = null;
      throw error;
    });

  return confettiPopLoadPromise;
}

/**
 * Prepares the chime before the visitor commits, unless the shared adaptive plan
 * has deferred speculative audio; the activation path loads it directly.
 *
 * @returns {Promise<void>} Resolves when the sound is ready or the preload was deferred.
 */
export function preloadConfettiPop() {
  if (!allowSpeculativeAudio()) return Promise.resolve();
  return loadConfettiPop();
}

/**
 * Starts the already-loaded chime synchronously in the button activation path.
 * If preload has not finished, prepare it for the next activation instead of
 * allowing an unexpected sound to start after the scroll has completed.
 *
 * @returns {Promise<void>} Resolves after requesting playback or preload.
 */
export function playConfettiPop() {
  if (typeof window === 'undefined') return Promise.resolve();

  const sound = audioCache.confettiPop;
  if (sound?.state() === 'loaded') {
    sound.play();
    return Promise.resolve();
  }

  return loadConfettiPop();
}


/*
 * Lucky Reveal opening sparkle.
 * The reveal used to open in silence; this is a short same-origin chime played
 * once as the reveal appears, before the finishing confetti pop. Both are brief
 * and share the existing Howler dependency.
 */
const REVEAL_SPARKLE_URL = '/sounds/chime-sound.mp3';
let revealSparkleLoadPromise = null;

/**
 * Load and decode the reveal's opening sparkle before the reveal opens.
 * Sharing the promise prevents duplicate Howl instances.
 *
 * @returns {Promise<void>} Resolves when the sound is ready to play.
 */
function loadRevealSparkle() {
  if (typeof window === 'undefined') return Promise.resolve();

  if (audioCache.revealSparkle?.state() === 'loaded') return Promise.resolve();
  if (revealSparkleLoadPromise) return revealSparkleLoadPromise;

  revealSparkleLoadPromise = import('howler')
    .then(({ Howl }) => new Promise((resolve, reject) => {
      const sound = new Howl({
        src: [REVEAL_SPARKLE_URL],
        html5: true,
        // Brief and quiet: the sparkle sits under the reveal, not over it.
        volume: 0.28,
        preload: true,
      });
      sound.on('playerror', (_id, error) => {
        // Browsers may refuse playback before any user interaction; never throw.
        console.warn('Reveal sparkle playback failed:', error);
      });
      audioCache.revealSparkle = sound;

      if (sound.state() === 'loaded') {
        resolve();
        return;
      }

      sound.once('load', () => resolve());
      sound.once('loaderror', (_id, error) => {
        reject(new Error(`Reveal sparkle failed to load: ${String(error)}`));
      });
    }))
    .catch((error) => {
      revealSparkleLoadPromise = null;
      audioCache.revealSparkle = null;
      throw error;
    });

  return revealSparkleLoadPromise;
}

/**
 * Prepares the opening sparkle ahead of the reveal unless speculative audio is
 * deferred; opening the reveal still loads it.
 *
 * @returns {Promise<void>} Resolves when the sound is ready or the preload was deferred.
 */
export function preloadRevealSparkle() {
  if (!allowSpeculativeAudio()) return Promise.resolve();
  return loadRevealSparkle();
}

/**
 * Plays the already-loaded opening sparkle once for this reveal.
 *
 * @returns {Promise<void>} Resolves after requesting playback or preload.
 */
export function playRevealSparkle() {
  if (typeof window === 'undefined') return Promise.resolve();

  const sound = audioCache.revealSparkle;
  if (sound?.state() === 'loaded') {
    // Restart on every reveal instead of stacking a second overlapping chime.
    sound.stop();
    sound.play();
    return Promise.resolve();
  }

  return loadRevealSparkle();
}


/*
 * Lucky Reveal applause.
 * The reveal used to carry a synthesised pulse under the number-ball glow and a
 * musical chime at the finish. Both are gone: a real recording of a small group
 * applauding and cheering now plays once, as the celebration finishes, and the
 * reveal has no continuous sound underneath it.
 *
 * Every playback belongs to one reveal session. Closing, unmounting, or
 * reopening the reveal invalidates the session, so a decode that finishes late
 * can never start the applause after the reveal is gone, and a session can
 * request it only once.
 */
const REVEAL_APPLAUSE_URL = '/sounds/reveal-applause.wav';
const REVEAL_APPLAUSE_VOLUME = 0.55;
let revealApplauseLoadPromise = null;
// Bumped whenever a reveal opens or closes; callbacks holding an older id stop.
let revealAudioSessionId = 0;
let applauseRequestedSessionId = null;
let applauseSoundId = null;

/**
 * Starts a fresh reveal audio session. Any applause still playing or pending
 * from a previous reveal is stopped first, so reopening never stacks a second
 * copy.
 *
 * @returns {number} The new session id to pass to `playRevealApplause`.
 */
export function beginRevealAudioSession() {
  revealAudioSessionId += 1;
  applauseRequestedSessionId = null;
  stopApplausePlayback();
  return revealAudioSessionId;
}

/**
 * Ends the current reveal audio session and stops the applause immediately.
 * Safe to call more than once and safe when nothing is playing.
 */
export function endRevealAudioSession() {
  revealAudioSessionId += 1;
  applauseRequestedSessionId = null;
  stopApplausePlayback();
}

function stopApplausePlayback() {
  const sound = audioCache.revealApplause;
  const soundId = applauseSoundId;
  applauseSoundId = null;
  if (!sound) return;

  if (soundId !== null && soundId !== undefined) {
    sound.stop(soundId);
    return;
  }

  sound.stop();
}

/**
 * Load and decode the applause before the celebration reaches its finish, so
 * the cue is not delayed by a network request. Sharing the promise prevents
 * duplicate Howl instances.
 *
 * @returns {Promise<void>} Resolves when the sound is ready to play.
 */
function loadRevealApplause() {
  if (typeof window === 'undefined') return Promise.resolve();

  if (audioCache.revealApplause?.state() === 'loaded') return Promise.resolve();
  if (revealApplauseLoadPromise) return revealApplauseLoadPromise;

  revealApplauseLoadPromise = import('howler')
    .then(({ Howl }) => new Promise((resolve, reject) => {
      const sound = new Howl({
        src: [REVEAL_APPLAUSE_URL],
        // A single recorded one-shot, played from the media element.
        html5: true,
        volume: REVEAL_APPLAUSE_VOLUME,
        preload: true,
      });
      sound.on('playerror', (_id, error) => {
        // A blocked or unsupported decode must never break the reveal.
        console.warn('Reveal applause playback failed:', error);
      });
      audioCache.revealApplause = sound;

      if (sound.state() === 'loaded') {
        resolve();
        return;
      }

      sound.once('load', () => resolve());
      sound.once('loaderror', (_id, error) => {
        reject(new Error(`Reveal applause failed to load: ${String(error)}`));
      });
    }))
    .catch((error) => {
      revealApplauseLoadPromise = null;
      audioCache.revealApplause = null;
      throw error;
    });

  return revealApplauseLoadPromise;
}

/**
 * Prepares the recorded applause unless speculative audio is deferred; the
 * celebration's finish still loads it.
 *
 * @returns {Promise<void>} Resolves when the sound is ready or the preload was deferred.
 */
export function preloadRevealApplause() {
  if (!allowSpeculativeAudio()) return Promise.resolve();
  return loadRevealApplause();
}

/**
 * Plays the applause once for the given reveal session. If the sound is still
 * loading, playback begins only when the load completes *and* that same reveal
 * session is still active; a late load after a close does nothing. Repeated
 * calls for the same session are ignored, so the applause can never play twice.
 *
 * @param {number} sessionId Session returned by `beginRevealAudioSession`.
 * @returns {Promise<boolean>} Resolves true when playback actually started.
 */
export function playRevealApplause(sessionId) {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (sessionId !== revealAudioSessionId) return Promise.resolve(false);
  if (applauseRequestedSessionId === sessionId) return Promise.resolve(false);
  applauseRequestedSessionId = sessionId;

  const startPlayback = () => {
    if (sessionId !== revealAudioSessionId) return false;

    const sound = audioCache.revealApplause;
    if (sound?.state() !== 'loaded') return false;

    // Never stack a second copy: clear anything left before starting this one.
    sound.stop();
    applauseSoundId = sound.play();
    return applauseSoundId !== null && applauseSoundId !== undefined;
  };

  if (startPlayback()) return Promise.resolve(true);

  return loadRevealApplause()
    .then(startPlayback)
    .catch((error) => {
      console.warn('Reveal applause unavailable', error);
      // Clear the request guard so the cue can be retried if the session is still active.
      if (applauseRequestedSessionId === sessionId) applauseRequestedSessionId = null;
      return false;
    });
}


/*
 * Crystal Ball sound design.
 * Same-origin sounds are prepared when the visitor shows intent to generate a
 * fortune, so the initial page load does not download audio it may never need.
 * The compressed MP3 is preferred and the original WAV remains the fallback
 * source; both are the same recording, so the sound is unchanged.
 */
let crystalBallAudioLoadPromise = null;

const CRYSTAL_BALL_SOUNDS = {
  crystalEnergy: {
    src: ['/sounds/crystal-ball-energy.mp3', '/sounds/crystal-ball-energy.wav'],
    volume: 0.16,
    loop: true,
  },
  crystalReveal: {
    src: ['/sounds/crystal-ball-reveal.mp3', '/sounds/crystal-ball-reveal.wav'],
    volume: 0.28,
  },
  crystalLeaf: {
    src: ['/sounds/crystal-ball-leaf.mp3', '/sounds/crystal-ball-leaf.wav'],
    volume: 0.26,
  },
};

function loadCrystalBallAudio() {
  if (typeof window === 'undefined') return Promise.resolve();
  const keys = Object.keys(CRYSTAL_BALL_SOUNDS);
  if (keys.every((key) => audioCache[key]?.state() === 'loaded')) return Promise.resolve();
  if (crystalBallAudioLoadPromise) return crystalBallAudioLoadPromise;

  crystalBallAudioLoadPromise = import('howler')
    .then(({ Howl }) => new Promise((resolve) => {
      let remaining = keys.length;
      const markSettled = () => {
        remaining -= 1;
        if (remaining <= 0) resolve();
      };

      for (const [key, config] of Object.entries(CRYSTAL_BALL_SOUNDS)) {
        if (audioCache[key]) {
          const existing = audioCache[key];
          if (existing.state() === 'loaded' || existing.state() === 'unloaded') {
            markSettled();
          } else {
            existing.once('load', markSettled);
            existing.once('loaderror', markSettled);
          }
          continue;
        }

        let settled = false;
        const settleOnce = () => {
          if (settled) return;
          settled = true;
          markSettled();
        };
        audioCache[key] = new Howl({
          ...config,
          preload: true,
          onload: settleOnce,
          onloaderror: (_id, error) => {
            console.error('Crystal Ball audio failed to load:', key, error);
            settleOnce();
          },
        });
        if (audioCache[key].state() === 'loaded') settleOnce();
      }
    }))
    .catch((error) => {
      console.error('Crystal Ball audio initialization failed:', error);
    })
    .finally(() => {
      crystalBallAudioLoadPromise = null;
    });

  return crystalBallAudioLoadPromise;
}

/**
 * Prepares the Crystal Ball sounds when the visitor shows intent, unless the
 * adaptive plan defers speculative audio; each playback path loads on demand.
 *
 * @returns {Promise<void>} Resolves when the sounds are ready or the preload was deferred.
 */
export function preloadCrystalBallAudio() {
  if (!allowSpeculativeAudio()) return Promise.resolve();
  return loadCrystalBallAudio();
}

function playCrystalBallOneShot(key) {
  if (typeof window === 'undefined') return;
  const sound = audioCache[key];
  if (sound?.state() === 'loaded') {
    sound.stop();
    sound.play();
    return;
  }
  // Prepare for the next visitor action; never play after the animation moves on.
  void loadCrystalBallAudio();
}

export function playCrystalBallEnergy() {
  if (typeof window === 'undefined') return;
  audioCache.crystalEnergyRequested = true;

  const startWhenReady = () => {
    if (!audioCache.crystalEnergyRequested) return;
    const sound = audioCache.crystalEnergy;
    if (sound?.state() !== 'loaded') return;
    const activeId = audioCache.crystalEnergyId;
    if (activeId !== undefined && activeId !== null && sound.playing(activeId)) return;
    sound.volume(CRYSTAL_BALL_SOUNDS.crystalEnergy.volume);
    audioCache.crystalEnergyId = sound.play();
  };

  startWhenReady();
  // Start after decode only if the visitor is still in the loading phase.
  void loadCrystalBallAudio().then(startWhenReady);
}

export function stopCrystalBallEnergy() {
  if (typeof window === 'undefined') return;
  audioCache.crystalEnergyRequested = false;
  const sound = audioCache.crystalEnergy;
  const soundId = audioCache.crystalEnergyId;
  if (!sound || soundId === undefined || soundId === null) return;

  if (sound.state() === 'loaded' && sound.playing(soundId)) {
    sound.fade(CRYSTAL_BALL_SOUNDS.crystalEnergy.volume, 0, 160, soundId);
    const stoppedId = soundId;
    setTimeout(() => {
      sound.stop(stoppedId);
      if (audioCache.crystalEnergyId === stoppedId) {
        sound.volume(CRYSTAL_BALL_SOUNDS.crystalEnergy.volume);
        audioCache.crystalEnergyId = null;
      }
    }, 160);
  } else {
    sound.stop(soundId);
    audioCache.crystalEnergyId = null;
  }
}

/**
 * Releases decoded audio that is not currently playing and clears the memoised
 * load promises, so the next interaction can load the sound again.
 *
 * Registered with the shared adaptive layer: it runs only when the plan reports
 * memory pressure or a hidden constrained page. A playing or pending sound is
 * never interrupted or cancelled, and every playback path reloads on demand, so
 * no cue is lost.
 *
 * @returns {number} Number of cached sounds released.
 */
export function releaseIdleAudio() {
  if (typeof window === 'undefined') return 0;

  let released = 0;
  const releasedKeys = new Set();
  for (const [key, value] of Object.entries(audioCache)) {
    if (!value || typeof value !== 'object' || typeof value.unload !== 'function') continue;

    let isPlaying = false;
    try {
      isPlaying = typeof value.playing === 'function' && value.playing();
    } catch {
      isPlaying = false;
    }
    if (isPlaying) continue;

    // Keep an energy loop that was requested but has not started yet: its
    // pending load still calls back into startWhenReady, and unloading it here
    // would cancel the cue the visitor already triggered.
    if (key === 'crystalEnergy' && audioCache.crystalEnergyRequested === true) continue;

    try {
      value.unload();
    } catch {
      // A failed unload must not block the remaining releases.
    }
    delete audioCache[key];
    releasedKeys.add(key);
    released += 1;
  }

  // Only forget the energy playback id when its Howl was actually released; a
  // playing or pending loop must stay targetable for its fade-out.
  if (releasedKeys.has('crystalEnergy')) {
    audioCache.crystalEnergyId = null;
  }
  confettiPopLoadPromise = null;
  revealSparkleLoadPromise = null;
  revealApplauseLoadPromise = null;
  crystalBallAudioLoadPromise = null;
  buttonClickLoadPromise = null;
  buttonClickPendingPlay = null;
  lastButtonClickAt = -Infinity;
  applauseRequestedSessionId = null;
  applauseSoundId = null;

  return released;
}

registerReleasableResource(() => {
  releaseIdleAudio();
});

export function playCrystalBallReveal() {
  playCrystalBallOneShot('crystalReveal');
}

export function playCrystalBallLeaf() {
  playCrystalBallOneShot('crystalLeaf');
}
