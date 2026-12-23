// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../app/lib/audio', () => ({
  beginRevealAudioSession: vi.fn(() => 'reveal-session'),
  endRevealAudioSession: vi.fn(),
  playRevealApplause: vi.fn(() => Promise.resolve()),
  playRevealSparkle: vi.fn(() => Promise.resolve()),
  preloadRevealApplause: vi.fn(() => Promise.resolve()),
  preloadRevealSparkle: vi.fn(() => Promise.resolve()),
}));

vi.mock('../../app/lucky-reveal-celebration', () => ({
  default: () => null,
}));

vi.mock('../../app/share-lucky-pick-button', () => ({
  default: () => (
    <button type="button" className="test-share-button">
      Share the reveal
    </button>
  ),
}));

import LuckyRevealPopup from '../../app/lucky-reveal-popup';

const REVEAL = {
  game: { name: '6 Pick', numbers: [3, 9, 14, 22, 31, 45] },
  luckyColor: 'Star Gold',
  luckyDay: 'Friday',
};

const DIALOG_NAME = 'Your lucky reveal is here';

function mountPage() {
  document.body.replaceChildren();

  const skipLink = document.createElement('a');
  skipLink.className = 'skip-link';
  skipLink.href = '#main-content';
  skipLink.textContent = 'Skip to main content';
  document.body.appendChild(skipLink);

  const main = document.createElement('main');
  main.id = 'main-content';
  main.tabIndex = -1;
  document.body.appendChild(main);

  const background = document.createElement('button');
  background.type = 'button';
  background.id = 'background-button';
  background.textContent = 'Background control';
  main.appendChild(background);

  const opener = document.createElement('button');
  opener.type = 'button';
  opener.id = 'choose-reveal';
  opener.textContent = 'Choose Your Reveal';
  main.appendChild(opener);

  return { skipLink, main, background, opener };
}

function renderPopup({ onClose = vi.fn(), returnFocusRef } = {}) {
  const view = render(
    <LuckyRevealPopup
      reveal={REVEAL}
      onClose={onClose}
      returnFocusRef={returnFocusRef}
    />,
  );
  return { ...view, onClose };
}

function getDialog() {
  return screen.getByRole('dialog', { name: DIALOG_NAME });
}

function getCloseButton() {
  return screen.getByRole('button', { name: 'Close lucky reveal' });
}

describe('LuckyRevealPopup focus containment and restoration', () => {
  let originalMatchMedia;
  let originalRaf;
  let originalCancelRaf;

  beforeEach(() => {
    originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    originalRaf = globalThis.requestAnimationFrame;
    originalCancelRaf = globalThis.cancelAnimationFrame;
    globalThis.requestAnimationFrame = (callback) => {
      callback(0);
      return 1;
    };
    globalThis.cancelAnimationFrame = () => {};

    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue({
      length: 1,
    });
  });

  afterEach(() => {
    cleanup();
    window.matchMedia = originalMatchMedia;
    globalThis.requestAnimationFrame = originalRaf;
    globalThis.cancelAnimationFrame = originalCancelRaf;
    vi.restoreAllMocks();
    document.body.replaceChildren();
    document.body.removeAttribute('style');
    document.documentElement.removeAttribute('style');
  });

  it('renders the named modal dialog, focuses Close and makes the page background inert', () => {
    const { skipLink, main } = mountPage();
    const { onClose } = renderPopup();

    const dialog = getDialog();
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAttribute('aria-labelledby', 'lucky-reveal-title');
    expect(document.getElementById('lucky-reveal-title')).toHaveTextContent(
      /Your/,
    );
    expect(getCloseButton()).toHaveFocus();
    expect(main.inert).toBe(true);
    expect(skipLink.inert).toBe(true);
    expect(document.body.style.overflow).toBe('hidden');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps Tab and Shift+Tab wrapped inside the dialog', () => {
    mountPage();
    renderPopup();

    const close = getCloseButton();
    const share = screen.getByRole('button', { name: 'Share the reveal' });
    expect(close).toHaveFocus();

    // Shift+Tab on the first control wraps to the last focusable control.
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(share).toHaveFocus();

    // Tab on the last control wraps back to the first.
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(close).toHaveFocus();
  });

  it('redirects programmatic focus attempts on the background back into the dialog', () => {
    const { background } = mountPage();
    renderPopup();

    const close = getCloseButton();
    expect(close).toHaveFocus();

    background.focus();
    background.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));

    expect(close).toHaveFocus();
    expect(getDialog().contains(document.activeElement)).toBe(true);
  });

  it('closes on Escape exactly once and restores focus to the supplied connected target', () => {
    const { skipLink, main, opener } = mountPage();
    const returnFocusRef = { current: opener };
    const { onClose } = renderPopup({ returnFocusRef });

    expect(main.inert).toBe(true);
    expect(skipLink.inert).toBe(true);

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(opener);
    expect(main.inert).toBe(false);
    expect(skipLink.inert).toBe(false);
    expect(document.body.style.overflow).toBe('');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('falls back to #main-content when no explicit return target is supplied', () => {
    const { main } = mountPage();
    const { onClose } = renderPopup();

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(main);
  });

  it('falls back to #main-content when the explicit return target is disconnected', () => {
    const { main } = mountPage();
    const detached = document.createElement('button');
    detached.type = 'button';
    detached.textContent = 'Detached opener';
    const { onClose } = renderPopup({ returnFocusRef: { current: detached } });

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(main);
  });

  it('falls back to #main-content when the connected opener disconnects before Escape close', () => {
    const { main, opener } = mountPage();
    const { onClose } = renderPopup({ returnFocusRef: { current: opener } });

    expect(getCloseButton()).toHaveFocus();
    opener.remove();
    fireEvent.keyDown(document, { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(main);
  });

  it('falls back to #main-content when the connected opener disconnects before an unexpected unmount', () => {
    const { main, opener } = mountPage();
    const { unmount } = renderPopup({ returnFocusRef: { current: opener } });

    expect(getCloseButton()).toHaveFocus();
    opener.remove();
    unmount();

    expect(document.activeElement).toBe(main);
  });

  it('preserves regions that were already inert before opening', () => {
    const { skipLink, main, opener } = mountPage();
    const alreadyInert = document.createElement('div');
    alreadyInert.id = 'already-inert';
    alreadyInert.inert = true;
    const alreadyInertControl = document.createElement('button');
    alreadyInertControl.type = 'button';
    alreadyInertControl.textContent = 'Already inert control';
    alreadyInert.appendChild(alreadyInertControl);
    document.body.appendChild(alreadyInert);
    const { onClose } = renderPopup({ returnFocusRef: { current: opener } });

    expect(alreadyInert.inert).toBe(true);
    expect(main.inert).toBe(true);
    expect(skipLink.inert).toBe(true);

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(alreadyInert.inert).toBe(true);
    expect(main.inert).toBe(false);
    expect(skipLink.inert).toBe(false);
  });

  it('closes through the Close control and not through a backdrop click', () => {
    const { opener } = mountPage();
    const { onClose } = renderPopup({ returnFocusRef: { current: opener } });
    const dialog = getDialog();
    const backdrop = dialog.parentElement;

    fireEvent.mouseDown(backdrop);
    fireEvent.click(backdrop);
    expect(onClose).not.toHaveBeenCalled();
    expect(
      screen.getByRole('dialog', { name: DIALOG_NAME }),
    ).toBeInTheDocument();

    fireEvent.click(getCloseButton());
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(opener);
  });

  it('cleans up focus, inert state, listeners and scroll lock after an unexpected unmount', () => {
    const { skipLink, main, opener } = mountPage();
    const preInert = document.createElement('div');
    preInert.id = 'pre-inert';
    preInert.inert = true;
    document.body.appendChild(preInert);
    const returnFocusRef = { current: opener };
    const { unmount, onClose } = renderPopup({ returnFocusRef });

    expect(main.inert).toBe(true);
    expect(skipLink.inert).toBe(true);
    expect(preInert.inert).toBe(true);

    unmount();

    expect(document.activeElement).toBe(opener);
    expect(main.inert).toBe(false);
    expect(skipLink.inert).toBe(false);
    expect(preInert.inert).toBe(true);
    expect(document.body.style.overflow).toBe('');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
  });
});
