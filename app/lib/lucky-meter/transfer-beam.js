/**
 * The Lucky Number's illuminated transfer path.
 *
 * The number already flies along `numberTransferPath`; `beam` already carries
 * its progress from the storyboard. This module owns the *visible* path: how
 * long the light is, how bright it is and how it yields at the plaque. The
 * scene builds two ribbons from these values and never keeps a second clock.
 *
 * It also describes the CSS fallback's one streak, so the no-WebGL composition
 * shows the same transport from the selected cup to the plaque instead of a
 * fixed decorative line.
 */

function clamp01(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.min(1, number));
}

function smoothstep(value) {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
}

/** The authored path, its two ribbons and its leading glow. */
export const TRANSFER_BEAM = Object.freeze({
  samples: 96,
  coreWidth: 0.048,
  glowWidth: 0.14,
  coreOpacity: 1,
  glowOpacity: 0.38,
  headSize: 0.58,
  headOpacity: 0.9,
  appearAt: 0.06,
  fadeFrom: 0.86,
  fadeTo: 0.995,
  fallbackWidth: 3.2,
});

/**
 * The beam's presence for one moment of the transfer.
 *
 * `length` follows the token's own progress exactly, so the light's head can
 * never outrun the numeral. The path is brightest through the middle of the
 * flight and is gone before the plaque's settle, so no ghost is left beside the
 * reading.
 *
 * @param {number} transfer 0–1 through the transfer window.
 * @returns {{ visible: boolean, length: number, opacity: number, core: number, glow: number, head: number, seated: boolean }}
 */
export function transferBeamPresence(transfer) {
  const t = clamp01(transfer);
  const visible = t > 0.002 && t < TRANSFER_BEAM.fadeTo;
  if (!visible) {
    return { visible: false, length: t, opacity: 0, core: 0, glow: 0, head: 0, seated: t >= 0.995 };
  }
  // The light catches within the first few frames, then dissolves as the token
  // enters the plaque's recess.
  const appear = smoothstep(clamp01(t / TRANSFER_BEAM.appearAt));
  const fade =
    1 -
    smoothstep(
      clamp01(
        (t - TRANSFER_BEAM.fadeFrom) /
          Math.max(0.001, TRANSFER_BEAM.fadeTo - TRANSFER_BEAM.fadeFrom),
      ),
    );
  const strength = appear * fade;
  return {
    visible: true,
    length: t,
    opacity: strength,
    core: TRANSFER_BEAM.coreOpacity * strength,
    glow: TRANSFER_BEAM.glowOpacity * strength,
    head: TRANSFER_BEAM.headOpacity * Math.sin(Math.min(1, t * 1.12) * Math.PI) * strength,
    seated: false,
  };
}

/**
 * The CSS fallback's streak between two projected points.
 *
 * Points are stage percentages. Y percentages are converted through the stage
 * aspect so the line's length and angle are true in the stage's real box.
 *
 * @param {{ left: number, top: number }} start
 * @param {{ left: number, top: number }} end
 * @param {number} progress 0–1 through the transfer.
 * @param {number} [aspect] Stage width / height.
 * @returns {{ left: string, top: string, width: string, transform: string, opacity: number }}
 */
export function beamStreakPose(start, end, progress, aspect = 0.76) {
  const fromLeft = Number(start?.left);
  const fromTop = Number(start?.top);
  const toLeft = Number(end?.left);
  const toTop = Number(end?.top);
  const ratio = Number.isFinite(aspect) && aspect > 0 ? aspect : 0.76;
  const safeStart = {
    left: Number.isFinite(fromLeft) ? fromLeft : 50,
    top: Number.isFinite(fromTop) ? fromTop : 50,
  };
  const dx = (Number.isFinite(toLeft) ? toLeft : safeStart.left) - safeStart.left;
  // One percentage unit horizontally is `1 / aspect` of the vertical box, so
  // expressing Y in the same units keeps the angle correct.
  const dy = ((Number.isFinite(toTop) ? toTop : safeStart.top) - safeStart.top) / ratio;
  const distance = Math.hypot(dx, dy);
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const length = Math.max(0.001, clamp01(progress));
  return {
    left: `${safeStart.left}%`,
    top: `${safeStart.top}%`,
    width: `${distance}%`,
    transform: `translateY(-50%) rotate(${angle.toFixed(3)}deg) scaleX(${length.toFixed(4)})`,
    opacity: progress > 0.02 ? Math.sin(clamp01(progress) * Math.PI) * 0.9 : 0,
  };
}
