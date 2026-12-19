/**
 * The Lucky Meter sound set.
 *
 * The set is created once and shared with the resource-readiness hub, which
 * prepares the opening cues before Start while the adaptive plan allows
 * speculative audio. No cue is fetched when the set is constructed: preparation
 * explicitly loads the requested cues and resolves only when the browser has
 * decoded them. The celebration cues are requested at activation so route-time
 * preparation does not spend their bytes before the visitor commits.
 * Preparation never unlocks or plays anything: the Start press still owns
 * playback.
 *
 * The reading's wheel, percentage motion, writing, pour and number identities
 * use compact real-recording WAV derivatives, documented in
 * `public/sounds/lucky-meter-instrument-audio-sources.md`. The arrival uses two
 * genuine Mixkit woodland recordings documented in
 * `public/sounds/lucky-meter-arrival-audio-sources.md`; the celebration uses
 * the existing trimmed derivatives and same-origin recordings documented in
 * `public/sounds/lucky-meter-cinematic-audio-sources.md`. The cinematic whoosh
 * is not part of this set; it remains in `app/lucky-card-reveal.js`.
 */
import { getAdaptivePlan } from '../adaptive-performance.js';
import { unlockAudioContext } from '../audio.js';
import { invalidatePreparedResource } from '../resource-readiness.js';

const SOUND_SOURCES = Object.freeze({
  // The reading identities: physical mechanical wheel turning and stop, a
  // natural slowed mechanical-counter texture for the percentage (no water
  // bed), real pen and scribble writing, tangible liquid pour and vessel
  // finish, and a weighted golden bell arrival. All are mono 44.1 kHz 16-bit
  // PCM derivatives of real Mixkit recordings (see the instrument sources
  // document for each asset).
  wheelTurn: { src: ['/sounds/lucky-meter-wheel-turn.wav'], volume: 0.8 },
  wheelStop: { src: ['/sounds/lucky-meter-wheel-stop.wav'], volume: 0.8 },
  percentageMotion: {
    // Versioned filename so the retired water asset cached for a year at the
    // old immutable URL cannot play under the new counter cue.
    src: ['/sounds/lucky-meter-percentage-counter.wav'],
    volume: 0.8,
  },
  messageWrite: {
    src: ['/sounds/lucky-meter-message-write.wav'],
    volume: 0.8,
  },
  sparkWrite: {
    src: ['/sounds/lucky-meter-spark-write.wav'],
    volume: 0.8,
  },
  colourPour: { src: ['/sounds/lucky-meter-colour-pour.wav'], volume: 0.8 },
  vesselFull: { src: ['/sounds/lucky-meter-vessel-full.wav'], volume: 0.8 },
  numberArrival: {
    src: ['/sounds/lucky-meter-number-arrival.wav'],
    volume: 0.8,
  },
  // The arrival's natural woodland bed and dry-leaf accent. These are the only
  // cues that can be heard before Start.
  arrivalWind: { src: ['/sounds/lucky-meter-arrival-wind.wav'], volume: 0.8 },
  arrivalRustle: {
    src: ['/sounds/lucky-meter-arrival-rustle.wav'],
    volume: 0.55,
  },
  // The meteor pass is the trimmed whoosh (leading silence removed) with a
  // short high-frequency sizzle layered over it; the burnout is a separate
  // natural fire-ignition thud (Mixkit 1326), never the lightning strike
  // recording or the legacy resonant MP3.
  impactMeteor: { src: ['/sounds/lucky-meter-meteor-whoosh.wav'], volume: 1.0 },
  meteorSizzle: { src: ['/sounds/lucky-meter-meteor-sizzle.wav'], volume: 1.0 },
  meteorBurn: {
    src: ['/sounds/lucky-meter-meteor-burn.wav'],
    volume: 1.0,
  },
  // The recorded thunder strike starts at t=0 and peaks inside the first half
  // second, so the strike lands with the flash instead of swelling in seconds
  // later; the delayed rumble is a separate layer in event-audio.js.
  impactLightning: {
    src: ['/sounds/lucky-meter-lightning-strike.wav'],
    volume: 1.0,
  },
  // Trimmed derivatives keep each burst and the willow crackle from ringing
  // for seconds after its visible effect has ended.
  fireworkBurst: {
    src: ['/sounds/lucky-meter-firework-burst.wav'],
    volume: 1.0,
  },
  fireworkBurstAlt: {
    src: ['/sounds/lucky-meter-silver-burst.wav'],
    volume: 1.0,
  },
  willowCrackle: {
    src: ['/sounds/lucky-meter-willow-crackle.wav'],
    volume: 1.0,
  },
  fireworkLaunch: { src: ['/sounds/mixkit-firework-whistle.mp3'], volume: 0.5 },
  finaleBoom: { src: ['/sounds/lucky-meter-finale-boom.wav'], volume: 1.0 },
  thunderRumble: {
    src: ['/sounds/lucky-meter-thunder-rumble.wav'],
    volume: 0.24,
  },
});

/**
 * The cues needed to begin the ritual, including the natural arrival wind and
 * rustle that play before Start and every reading cue that follows Start. They
 * stay eager so the opening sound is ready when it is due. The celebration set
 * is fetched only after the visitor commits.
 */
const CORE_SOUND_KEYS = Object.freeze([
  'wheelTurn',
  'wheelStop',
  'percentageMotion',
  'messageWrite',
  'sparkWrite',
  'colourPour',
  'vesselFull',
  'numberArrival',
  'arrivalWind',
  'arrivalRustle',
]);
export const LUCKY_METER_SOUND_KEYS = Object.freeze(Object.keys(SOUND_SOURCES));
export const LUCKY_METER_CORE_SOUND_KEYS = CORE_SOUND_KEYS;

/**
 * A cue that has not loaded inside this window is reported as failed instead of
 * leaving the readiness hub waiting forever. The opening set is about 2.5 MB;
 * even a slow connection reaches it well inside the bound.
 */
const CUE_LOAD_TIMEOUT_MS = 30_000;

let soundSet = null;
let loadPromise = null;
// A release while a cue is still loading must not let the old load mark the new
// set ready. The counter is the generation guard for that race.
let generation = 0;
// Per-cue real load state. A cue is loaded only after Howler reports `load`,
// which happens after its audio data is decoded for the Web Audio path.
const loadedCues = new Set();
const failedCues = new Map();
const cueLoads = new Map();

/*
 * The welcome voice is one locally bundled recording played once during the
 * homepage entry loading transition. It lives in this module so playback uses
 * the same gesture-unlocked Howler graph and the same release cleanup as every
 * Lucky Meter cue, but it stays outside the 20-cue set and the hub's awaited
 * audio resource: a missing or slow welcome voice must never delay meter
 * readiness or fail the existing opening audio.
 */
const WELCOME_VOICE_URL = '/sounds/lucky-meter-welcome-voice.wav';
const WELCOME_VOICE_VOLUME = 0.9;
let welcomeVoice = null;
let welcomeVoiceLoadPromise = null;
let howlerGlobal = null;

function reset() {
  generation += 1;
  soundSet = null;
  loadPromise = null;
  loadedCues.clear();
  failedCues.clear();
  cueLoads.clear();
}

/**
 * Loads one cue and resolves only when the browser has decoded it. Concurrent
 * calls for the same cue share one load. A failure rejects with the cue name so
 * the hub can report a real failure instead of a false ready state.
 *
 * @param {string} key
 * @param {any} sound
 * @param {number} timeoutMs
 * @returns {Promise<void>}
 */
function loadCue(key, sound, timeoutMs) {
  if (loadedCues.has(key)) return Promise.resolve();
  if (!sound)
    return Promise.reject(new Error(`Lucky Meter cue ${key} is unavailable`));
  if (typeof sound.state === 'function' && sound.state() === 'loaded') {
    loadedCues.add(key);
    failedCues.delete(key);
    return Promise.resolve();
  }

  const existing = cueLoads.get(key);
  if (existing) return existing;

  const version = generation;
  const promise = new Promise((resolve, reject) => {
    let settled = false;
    let timer = 0;
    let poll = 0;

    const detach = () => {
      try {
        sound.off?.('load', onLoad);
        sound.off?.('loaderror', onLoadError);
      } catch {
        // An old Howler build without `off` still holds no state we own.
      }
    };

    const finish = (error) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      if (poll) clearInterval(poll);
      detach();
      if (cueLoads.get(key) === promise) cueLoads.delete(key);
      // A set released while this cue was in flight owns no readiness record.
      if (version === generation) {
        if (error) {
          failedCues.set(
            key,
            error instanceof Error ? error.message : String(error),
          );
        } else {
          loadedCues.add(key);
          failedCues.delete(key);
        }
      }
      if (error)
        reject(error instanceof Error ? error : new Error(String(error)));
      else resolve();
    };

    function onLoad() {
      finish();
    }

    function onLoadError(id, error) {
      finish(
        new Error(
          `Lucky Meter cue ${key} failed to load: ${error ?? 'unknown error'}`,
        ),
      );
    }

    try {
      sound.once?.('load', onLoad);
      sound.once?.('loaderror', onLoadError);
    } catch {
      // Event binding is a convenience for the readiness promise; a cue with no
      // event API still loads below and its state is checked on the next call.
    }

    timer = setTimeout(() => {
      finish(
        new Error(`Lucky Meter cue ${key} did not load within ${timeoutMs} ms`),
      );
    }, timeoutMs);
    // A backstop for a browser that reached the loaded state but did not emit
    // the event. It never reports ready early: `state()` is Howler's real state.
    poll = setInterval(() => {
      try {
        if (sound.state?.() === 'loaded') finish();
      } catch {
        // A state getter that throws simply waits for the timeout.
      }
    }, 100);

    try {
      sound.load?.();
      // A queued or already-resolved load can report loaded synchronously.
      if (typeof sound.state === 'function' && sound.state() === 'loaded')
        finish();
    } catch (error) {
      finish(error instanceof Error ? error : new Error(String(error)));
    }
  });

  cueLoads.set(key, promise);
  return promise;
}

/**
 * Prepares the shared sound set.
 *
 * Constructing the set performs no request: every Howl is created with
 * `preload: false`. The requested cues are then loaded explicitly, and this
 * promise resolves only after each one reports `loaded`. That is what moves the
 * opening files out of the destination document's load window and lets the
 * readiness hub report a true state.
 *
 * `loadEventCues` is the activation switch: route-time preparation leaves the
 * celebration cues deferred, while the Start press loads them so each file is
 * already on its way before its scheduled moment. It uses the same Howl set and
 * never plays anything.
 *
 * @param {{ loadEventCues?: boolean, timeoutMs?: number }} [options]
 * @returns {Promise<Record<string, any> | null>}
 */
export function prepareLuckyMeterAudio({
  loadEventCues = false,
  timeoutMs = CUE_LOAD_TIMEOUT_MS,
  keys: requestedKeys = null,
} = {}) {
  if (typeof window === 'undefined') return Promise.resolve(null);

  // An explicit key list lets the entry preparation choose its depth without a
  // second loader. An unknown key is ignored rather than allowed to reject.
  const resolveKeys = () => {
    if (Array.isArray(requestedKeys) && requestedKeys.length > 0) {
      return requestedKeys.filter((key) => Object.hasOwn(SOUND_SOURCES, key));
    }
    return loadEventCues ? LUCKY_METER_SOUND_KEYS : CORE_SOUND_KEYS;
  };

  const finish = (set) => {
    if (!set) return set;
    const keys = resolveKeys();
    return Promise.all(
      keys.map((key) => loadCue(key, set[key], timeoutMs)),
    ).then(() => set);
  };

  if (soundSet) return Promise.resolve(finish(soundSet));
  if (loadPromise) return loadPromise.then(finish);

  loadPromise = import('howler')
    .then(({ Howl }) => {
      // A cue that fails to load must never stop the reveal, but it should be
      // diagnosable in the field instead of failing silently.
      const onLoadError = (id, error) => {
        console.warn('Lucky Meter audio load failed:', id, error);
      };
      const next = {};
      for (const [key, source] of Object.entries(SOUND_SOURCES)) {
        next[key] = new Howl({
          src: source.src,
          volume: source.volume,
          // No request is made until a prepare explicitly loads the cue.
          preload: false,
          onloaderror: onLoadError,
        });
      }
      soundSet = next;
      return soundSet;
    })
    .catch((error) => {
      reset();
      throw error;
    });

  return loadPromise.then(finish);
}

/**
 * The cues the entry preparation requests for the current plan.
 *
 * A capable connection prepares the complete set, so every cue is decoded before
 * Start. A constrained device, Save-Data or a slow connection prepares the
 * ten opening cues plus both finale layers: every cue the visitor can reach
 * before and during the reading, and the exact pair the finale plays. The event-family
 * cues (meteor, lightning and firework impacts) keep their existing Start
 * activation. This is the memory and decode safeguard; it changes no source,
 * volume, rate, layer, delay, fade, order or playback owner.
 *
 * @param {object} [plan]
 * @returns {ReadonlyArray<string>}
 */
export function getLuckyMeterEntrySoundKeys(plan = getAdaptivePlan()) {
  const constrained =
    !plan ||
    plan.tier === 'constrained' ||
    plan.saveData === true ||
    plan.prefetch === 'none' ||
    plan.audioPreload === 'intent';
  return constrained
    ? // `finale-boom` layers `finaleBoom` with `fireworkBurst`; both must be
      // decoded for the finale to sound as authored on any device.
      Object.freeze([...CORE_SOUND_KEYS, 'finaleBoom', 'fireworkBurst'])
    : LUCKY_METER_SOUND_KEYS;
}

/**
 * The hub's scope-aware preparation. It resolves only when every requested cue
 * is loaded and decoded, and it never plays or unlocks anything.
 *
 * A committed entry trigger prepares the entry scope. A direct route and an
 * on-screen creative experience keep the opening set, so their celebration cues
 * stay deferred to Start. Hover, focus and homepage-idle runs report skipped
 * instead of warming the opening set: those runs precede the press, and a READY
 * opening-set record would stop the committed run from widening the load (the
 * hub reuses READY resources). Returning skipped keeps the experience snapshot
 * partial, so the press prepares the real entry scope. The adapter receives the
 * run context from the hub.
 *
 * @param {{ trigger?: string, timeoutMs?: number }} [options]
 * @returns {Promise<Record<string, any> | { skipped: true, reason: string } | null>}
 */
export function prepareLuckyMeterEntryAudio({ trigger, ...options } = {}) {
  const committedPress =
    typeof trigger === 'string' && trigger.startsWith('entry:');
  if (committedPress) {
    return prepareLuckyMeterAudio({
      ...options,
      keys: getLuckyMeterEntrySoundKeys(),
    });
  }
  const prePressIntent =
    trigger === 'hover' ||
    trigger === 'focus-or-press' ||
    trigger === 'homepage-idle';
  if (prePressIntent) {
    return Promise.resolve({
      skipped: true,
      reason: 'entry-audio-awaiting-commit',
    });
  }
  return prepareLuckyMeterAudio(options);
}

/** The already-prepared set, or null. Never starts a load. */
export function getLuckyMeterAudio() {
  return soundSet;
}

/**
 * Per-cue readiness for diagnostics and tests. `ready` means every requested
 * cue has loaded and decoded, not that a Howl object exists.
 *
 * @param {{ loadEventCues?: boolean }} [options]
 * @returns {{ keys: string[], loaded: string[], failed: string[], pending: string[], errors: Record<string, string>, ready: boolean }}
 */
export function getLuckyMeterAudioReadiness({ loadEventCues = false } = {}) {
  const keys = loadEventCues ? LUCKY_METER_SOUND_KEYS : CORE_SOUND_KEYS;
  const loaded = keys.filter((key) => loadedCues.has(key));
  const failed = keys.filter((key) => failedCues.has(key));
  const pending = keys.filter(
    (key) => !loadedCues.has(key) && !failedCues.has(key),
  );
  return Object.freeze({
    keys: [...keys],
    loaded,
    failed,
    pending,
    errors: Object.freeze(
      Object.fromEntries(
        failed.map((key) => [key, failedCues.get(key) ?? 'unknown']),
      ),
    ),
    ready: Boolean(soundSet) && failed.length === 0 && pending.length === 0,
  });
}

function unloadWelcomeVoice() {
  const sound = welcomeVoice;
  welcomeVoice = null;
  welcomeVoiceLoadPromise = null;
  if (!sound) return;
  try {
    sound.stop?.();
  } catch {
    // Optional audio only.
  }
  try {
    sound.unload?.();
  } catch {
    // Optional audio only.
  }
}

/**
 * Loads the welcome recording once through Howler without playing it. Any
 * import, decode or load error resolves null and is logged as a warning; this
 * promise never rejects and is never awaited by meter readiness.
 *
 * @returns {Promise<any | null>}
 */
function loadWelcomeVoice() {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (welcomeVoice) {
    try {
      if (welcomeVoice.state?.() === 'loaded')
        return Promise.resolve(welcomeVoice);
    } catch {
      // A stale sound is reloaded below.
    }
  }
  if (welcomeVoiceLoadPromise) return welcomeVoiceLoadPromise;

  const version = generation;
  welcomeVoiceLoadPromise = import('howler')
    .then((module) => {
      const { Howl } = module;
      howlerGlobal = module.Howler ?? null;
      return new Promise((resolve, reject) => {
        if (version !== generation) {
          resolve(null);
          return;
        }
        let sound;
        try {
          sound = new Howl({
            src: [WELCOME_VOICE_URL],
            volume: WELCOME_VOICE_VOLUME,
            preload: false,
            onplayerror: (id, error) => {
              console.warn(
                'Lucky Meter welcome voice playback failed:',
                id,
                error,
              );
            },
          });
        } catch (error) {
          reject(error);
          return;
        }
        welcomeVoice = sound;
        let settled = false;
        const detach = () => {
          try {
            sound.off?.('load', onLoad);
            sound.off?.('loaderror', onLoadError);
          } catch {
            // Event binding is optional.
          }
        };
        const finish = (error) => {
          if (settled) return;
          settled = true;
          detach();
          if (version !== generation) {
            try {
              sound.stop?.();
              sound.unload?.();
            } catch {
              // Released while this load was in flight.
            }
            if (welcomeVoice === sound) welcomeVoice = null;
            resolve(null);
            return;
          }
          if (error) {
            if (welcomeVoice === sound) welcomeVoice = null;
            try {
              sound.unload?.();
            } catch {
              // Optional audio only.
            }
            reject(error);
            return;
          }
          resolve(sound);
        };
        function onLoad() {
          finish();
        }
        function onLoadError(id, error) {
          finish(
            new Error(
              `Lucky Meter welcome voice failed to load: ${error ?? 'unknown error'}`,
            ),
          );
        }
        try {
          sound.once('load', onLoad);
          sound.once('loaderror', onLoadError);
        } catch {
          // Event binding is optional.
        }
        try {
          sound.load();
          if (sound.state?.() === 'loaded') finish();
        } catch (error) {
          finish(error instanceof Error ? error : new Error(String(error)));
        }
      });
    })
    .catch((error) => {
      welcomeVoiceLoadPromise = null;
      console.warn('Lucky Meter welcome voice unavailable:', error);
      return null;
    });
  return welcomeVoiceLoadPromise;
}

/**
 * Confirms Howler can start Web Audio playback synchronously. When Howler's
 * cached state is not running, `play()` queues itself behind Howler's own
 * one-time resume listener, which would bypass the caller's entry-ownership
 * check and start the voice after the overlay has gone. Wait for the context
 * and Howler's resume state before deciding whether playback is still safe.
 *
 * @returns {Promise<boolean>}
 */
function waitForHowlerPlaybackReady() {
  const Howler = howlerGlobal;
  if (!Howler || Howler.usingWebAudio !== true) return Promise.resolve(true);
  const context = Howler.ctx;
  if (!context) return Promise.resolve(false);
  const isReady = () =>
    Howler.state === 'running' && context.state !== 'interrupted';
  if (isReady()) return Promise.resolve(true);
  try {
    // Synchronises Howler.state and emits its resume event; Howler 2.2.4 owns
    // the cached state and updates it only through this internal callback.
    Howler._autoResume?.();
  } catch {
    return Promise.resolve(false);
  }
  if (typeof context.resume !== 'function') return Promise.resolve(false);
  let resume;
  try {
    resume = context.resume();
  } catch {
    return Promise.resolve(false);
  }
  return Promise.resolve(resume).then(
    async () => {
      // Howler's resume handler was registered first; let its state update run
      // before reading it.
      await Promise.resolve();
      return isReady();
    },
    () => false,
  );
}

/**
 * Plays the prerecorded welcome voice once for a committed homepage entry.
 *
 * The caller invokes this from the click activation; the shared Howler context
 * is resumed synchronously before any await. Loading, decoding, playback or
 * context failures are caught and logged, and resolve false without rejecting.
 * The entry transition never awaits this promise, so a slow or missing voice
 * asset cannot delay the overlay or block readiness. `shouldPlay` lets the
 * caller confirm that the requesting entry still owns the overlay immediately
 * before playback starts; the check never runs the other way round, so audio
 * loading cannot hold the overlay open.
 *
 * @param {{ shouldPlay?: () => boolean }} [options]
 * @returns {Promise<boolean>} True when playback was started.
 */
export function playLuckyMeterWelcomeVoice({ shouldPlay } = {}) {
  if (typeof window === 'undefined') return Promise.resolve(false);
  const version = generation;
  const canStart = () => {
    if (typeof shouldPlay !== 'function') return true;
    try {
      return Boolean(shouldPlay());
    } catch {
      return false;
    }
  };
  if (!canStart()) return Promise.resolve(false);
  // Resume the shared Howler context synchronously inside the committed click
  // before waiting for the short local asset to decode.
  let unlockPromise;
  try {
    unlockPromise = Promise.resolve(unlockAudioContext()).catch(() => false);
  } catch {
    unlockPromise = Promise.resolve(false);
  }
  return loadWelcomeVoice()
    .then(async (sound) => {
      if (!sound || version !== generation || welcomeVoice !== sound)
        return false;
      try {
        if (sound.state?.() !== 'loaded') return false;
        // The entry can close while the local recording is still decoding; do
        // not start the voice over the meter once its overlay is gone.
        if (!canStart()) return false;
        const unlocked = await unlockPromise;
        if (howlerGlobal?.usingWebAudio === true && !unlocked) return false;
        if (!(await waitForHowlerPlaybackReady())) return false;
        // The context resume can take time; recheck ownership after every wait
        // so a closed overlay or newer entry never gets this recording.
        if (version !== generation || welcomeVoice !== sound) return false;
        if (sound.state?.() !== 'loaded') return false;
        if (!canStart()) return false;
        sound.stop();
        sound.play();
        return true;
      } catch (error) {
        console.warn('Lucky Meter welcome voice playback failed:', error);
        return false;
      }
    })
    .catch((error) => {
      console.warn('Lucky Meter welcome voice unavailable:', error);
      return false;
    });
}

/**
 * Unloads the shared set and tells the readiness hub that its prepared audio is
 * gone. Used on unmount and in tests. Without the invalidation the hub would keep
 * a READY record for a set that no longer exists.
 */
export function releaseLuckyMeterAudio() {
  const set = soundSet;
  reset();
  unloadWelcomeVoice();
  if (set) {
    Object.values(set).forEach((sound) => {
      try {
        sound?.unload?.();
      } catch {
        // Optional audio only.
      }
    });
  }
  invalidatePreparedResource(
    'lucky-meter',
    'lucky-meter-audio',
    'audio-released',
  );
}

/** The exact files the hub may prepare, for manifest documentation and tests. */
export const LUCKY_METER_AUDIO_FILES = Object.freeze(
  Array.from(
    new Set(Object.values(SOUND_SOURCES).flatMap((source) => source.src)),
  ),
);

/**
 * The cue → recording map, for development tooling.
 *
 * The Creative Workbench needs a cue's authored volume and its same-origin
 * source to compare measured output with the decoded file. Exporting the map
 * keeps that data in one place instead of duplicating paths in the sandbox. It
 * is a frozen copy: the sound set, its paths and its authored volumes are not
 * changed by reading it, and nothing here is imported by a visitor route.
 */
export const LUCKY_METER_SOUND_SOURCES = Object.freeze(
  Object.fromEntries(
    Object.entries(SOUND_SOURCES).map(([key, source]) => [
      key,
      Object.freeze({
        src: Object.freeze([...source.src]),
        volume: source.volume,
      }),
    ]),
  ),
);
