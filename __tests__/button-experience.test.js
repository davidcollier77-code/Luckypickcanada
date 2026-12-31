// @vitest-environment node
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import nextConfig from '../next.config.mjs';

/**
 * Guards for `specs/287-consistent-button-experience`.
 *
 * These checks protect the approved contracts that are easy to undo in a later
 * styling or component edit: one press depth and duration, one licensed
 * recording with one playback path, the two compact Crystal Ball actions, the
 * canonical map URL, and the dialog/focus fixes.
 */

function readSource(relativePath) {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

const globalsCss = readSource('app/globals.css');
const mapCss = readSource('themes/default/map.css');
const audioSource = readSource('app/lib/audio.js');
const readinessSource = readSource('components/ResourceReadiness.jsx');
const crystalSource = readSource('app/components/CrystalBall/CrystalBall.tsx');
const crystalCss = readSource('app/components/CrystalBall/CrystalBall.module.css');
const mapSource = readSource('app/lucky-map-of-canada/lucky-map-of-canada.js');
const layoutSource = readSource('app/layout.js');
const checkoutSource = readSource('app/checkout-modal.jsx');
const homeSource = readSource('app/homepage/HomePage.js');
const binderSource = readSource('app/collection-binder.js');
const scrollSource = readSource('app/lib/lucky-meter/experience-scroll.js');
const focusTrapSource = readSource('app/lib/focus-trap.js');
const audioDoc = readSource('public/sounds/button-click-audio-source.md');

describe('shared press response', () => {
  it('uses one 2 px press with a 60 ms transition and reduced motion', () => {
    expect(globalsCss).toContain('translate: 0 2px;');
    expect(globalsCss).toContain('transition: translate 60ms ease, filter 60ms ease, box-shadow 60ms ease;');
    expect(globalsCss).toContain('touch-action: manipulation;');
    expect(globalsCss).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?translate: none;[\s\S]*?filter: brightness\(0\.94\);/,
    );
  });

  it('keeps the gold reference and its static reduced-motion state', () => {
    expect(globalsCss).toContain('.gold-3d-btn:active {');
    expect(globalsCss).toContain('transform: translateY(2px);');
    expect(globalsCss).toContain('transition-duration: 60ms;');
    expect(globalsCss).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.gold-3d-btn:active \{\s*transform: none;\s*scale: none !important;\s*filter: brightness\(0\.94\);\s*\}/,
    );
    expect(globalsCss).toContain('cursor: pointer;');
    expect(globalsCss).toContain('.gold-3d-btn:disabled,');
  });

  it('gives the map families the same depth without losing marker centring', () => {
    expect(mapCss).toContain('.story-link:active, button#lucky-story-submit:active');
    expect(mapCss).toContain('transform: translateY(2px);');
    expect(mapCss).toContain('transition-duration: 60ms;');
    expect(mapCss).toMatch(/\.province-marker:active \{[^}]*transform: translate\(-50%, calc\(-50% \+ 2px\)\);[^}]*transition-duration: 60ms;/);
    expect(mapCss).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.province-marker:active \{ transform: translate\(-50%, -50%\) !important;/);
  });

  it('updates the Crystal Ball seek button to the same reference', () => {
    expect(crystalCss).toContain('transform: translateY(2px);');
    expect(crystalCss).toContain('transition-duration: 60ms;');
    expect(crystalCss).toContain('.seekButton:active:not(:disabled) {\n    transform: none;');
  });
});

describe('recorded button audio', () => {
  it('uses the one shared WAV and a single pooled sound', () => {
    expect(audioSource).toContain("const BUTTON_CLICK_URL = '/sounds/button-click.wav';");
    expect(audioSource).toContain('src: [BUTTON_CLICK_URL]');
    expect(audioSource).toContain('volume: BUTTON_CLICK_VOLUME');
    expect(audioSource).toContain('pool: 1');
    expect(audioSource).toContain('sound.stop();');
    expect(audioSource).toContain('loaded.stop();');
    expect(audioSource).toContain('BUTTON_CLICK_REPEAT_WINDOW_MS = 45');
    expect(audioSource).toContain('let buttonClickPendingPlay = null;');
    expect(audioSource).toContain('if (!buttonClickPendingPlay)');
    expect(audioSource).toContain('export function preloadButtonClick()');
  });

  it('prepares on intent and plays only from one delegated press listener', () => {
    expect(readinessSource).toContain("document.addEventListener('pointerdown', prepare, { passive: true, once: true });");
    expect(readinessSource).toContain("document.addEventListener('keydown', prepare, { once: true });");
    expect(readinessSource).toContain("document.addEventListener('click', handlePress, true);");
    expect(readinessSource).toContain('preloadButtonClick()');
    expect(readinessSource).toContain('playButtonClick()');
    expect(readinessSource).toContain("target.matches(':disabled')");
  });

  it('records the verified source page, licence and derivative', () => {
    expect(audioDoc).toContain('https://mixkit.co/free-sound-effects/discover/switch/');
    expect(audioDoc).toContain('https://assets.mixkit.co/active_storage/sfx/2579/2579.wav');
    expect(audioDoc).toContain('https://mixkit.co/license/modal/sfxFree/');
    expect(audioDoc).toContain('commercial');
    expect(audioDoc).toContain('0.153 s');
    expect(audioDoc).toContain('pool: 1');

    const bytes = statSync(join(process.cwd(), 'public/sounds/button-click.wav')).size;
    expect(bytes).toBeGreaterThan(20_000);
    expect(bytes).toBeLessThan(40_000);
  });
});

describe('Crystal Ball compact actions', () => {
  it('shares the top left and returns home at the top right', () => {
    expect(crystalSource).toContain('className={styles.topActions}');
    expect(crystalSource).toContain('aria-label="Share the Crystal Ball"');
    expect(crystalSource).toContain('aria-label="Return to Home"');
    expect(crystalSource).toContain('gold-3d-btn lucky-home-btn');
    expect(crystalSource).toContain('handleCrystalBallShare');
    expect(crystalSource).toContain('navigator.share');
    expect(crystalSource).toContain('navigator.clipboard?.writeText');
    expect(crystalCss).toContain('.topActions {');
  });

  it('removes the two shortcuts and the repeated bottom Home row', () => {
    expect(crystalSource).not.toMatch(/>\s*(?:Lucky Meter|Luck Generator|Community Map)\s*</);
    expect(crystalSource).not.toContain('styles.nav');
    expect(crystalSource).not.toContain('luckMeterHref');
    expect(crystalSource).not.toContain('communityMapHref');
    expect(crystalCss).not.toContain('.navButton');
  });
});

describe('navigation corrections', () => {
  it('removes the unverified X link and keeps the other social links', () => {
    expect(layoutSource).not.toContain('x.com/luckypickcanada');
    expect(layoutSource).not.toContain('X (Twitter)');
    expect(layoutSource).toContain('facebook.com/groups/1060808069624999/');
    expect(layoutSource).toContain('instagram.com/luckypickcanada');
    expect(layoutSource).toContain('tiktok.com/@luckypickcanada');
  });

  it('generates only the canonical map URL', () => {
    expect(mapSource).not.toContain("'/lucky-map-of-canada'");
    expect(mapSource).toContain("return '/map';");
    expect(mapSource.match(/url\.pathname = '\/map';/g)?.length).toBe(3);
  });

  it('keeps the legacy redirects for existing visitors', async () => {
    const redirects = await nextConfig.redirects();
    expect(redirects).toContainEqual({
      source: '/lucky-map-of-canada',
      destination: '/map',
      permanent: true,
    });
    expect(redirects).toContainEqual({
      source: '/where-luck-has-been-found-in-canada',
      destination: '/map',
      permanent: true,
    });
  });
});

describe('dialog and filter accessibility', () => {
  it('contains focus in the checkout and restores its opener', () => {
    expect(checkoutSource).toContain("import { useFocusTrap } from './lib/focus-trap';");
    expect(checkoutSource).toContain('ref={dialogRef}');
    expect(checkoutSource).toContain('openerElement = null');
    expect(checkoutSource).toContain('returnFocusElement: openerElement');
    expect(homeSource).toContain('setCheckoutOpener(event?.currentTarget ?? null)');
    expect(homeSource).toContain('openerElement={checkoutOpener}');
    expect(checkoutSource).toContain('aria-label="Close checkout options"');
    expect(checkoutSource).not.toContain('aria-label="Close checkout options" autoFocus');
    expect(globalsCss).toContain('.checkout-modal-close {');
    expect(globalsCss).toMatch(/\.checkout-modal-close \{[\s\S]*?min-width: 44px;[\s\S]*?min-height: 44px;/);
  });

  it('contains focus in the map form and exposes the filters', () => {
    expect(mapSource).toContain("import { useFocusTrap } from '../lib/focus-trap';");
    expect(mapSource).toContain('ref={storyFormDialogRef}');
    expect(mapSource).toContain('returnFocusRef: storyFormOpenerRef');
    expect(mapSource).toContain("aria-pressed={timeframeFilter === 'all-time'}");
    expect(mapSource).toContain("aria-pressed={timeframeFilter === '24h'}");
  });

  it('gives the collection binder a real dialog contract', () => {
    expect(binderSource).toContain('role="dialog"');
    expect(binderSource).toContain('aria-modal="true"');
    expect(binderSource).toContain('aria-labelledby="collection-binder-title"');
    expect(binderSource).toContain('id="collection-binder-title"');
    expect(binderSource).toContain('initialFocusRef: closeRef');
    expect(binderSource).toContain('returnFocusRef: openerRef');
  });

  it('provides the shared containment, inert and restore contract', () => {
    expect(focusTrapSource).toContain("document.addEventListener('keydown', handleKeyDown, true);");
    expect(focusTrapSource).toContain("document.addEventListener('focusin', handleFocusIn, true);");
    expect(focusTrapSource).toContain('sibling.inert = true;');
    expect(focusTrapSource).toContain('opener.focus({ preventScroll: true });');
  });

  it('marks the hidden footer and closing note inert while the meter is locked', () => {
    expect(scrollSource).toContain('element.inert = true;');
    expect(scrollSource).toContain('element.inert = inert;');
  });
});
