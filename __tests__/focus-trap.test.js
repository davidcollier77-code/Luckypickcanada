// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { activateFocusTrap, useFocusTrap } from '../app/lib/focus-trap';

function buildDialog({ withControls = true } = {}) {
  document.body.innerHTML = `
    <button id="opener" type="button">Open</button>
    <div id="background"><button id="background-button" type="button">Background</button></div>
    <div id="dialog" role="dialog" aria-modal="true" aria-label="Test dialog">
      ${withControls
        ? '<button id="first" type="button">First</button><button id="second" type="button">Second</button><button id="last" type="button">Last</button>'
        : '<p>No controls</p>'}
    </div>
  `;

  return {
    opener: document.getElementById('opener'),
    background: document.getElementById('background'),
    backgroundButton: document.getElementById('background-button'),
    dialog: document.getElementById('dialog'),
    first: document.getElementById('first'),
    second: document.getElementById('second'),
    last: document.getElementById('last'),
  };
}

describe('activateFocusTrap', () => {
  let originalRaf;
  let originalCancel;
  let restoreDeactivate = null;

  beforeEach(() => {
    // jsdom has no layout, so every element reports no client rects. The trap's
    // visibility filter needs a visible result for this behavioural test.
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue({ length: 1 });
    originalRaf = globalThis.requestAnimationFrame;
    originalCancel = globalThis.cancelAnimationFrame;
    globalThis.requestAnimationFrame = (callback) => {
      callback();
      return 1;
    };
    globalThis.cancelAnimationFrame = () => {};
  });

  afterEach(() => {
    restoreDeactivate?.();
    restoreDeactivate = null;
    globalThis.requestAnimationFrame = originalRaf;
    globalThis.cancelAnimationFrame = originalCancel;
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('focuses the first control, cycles Tab, and marks the background inert', () => {
    const { opener, background, dialog, first, last } = buildDialog();
    opener.focus();

    restoreDeactivate = activateFocusTrap({ container: dialog });

    expect(document.activeElement).toBe(first);
    expect(background.inert).toBe(true);

    last.focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    expect(document.activeElement).toBe(first);

    first.focus();
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true }),
    );
    expect(document.activeElement).toBe(last);
  });

  it('redirects focus that tries to leave the dialog', () => {
    const { opener, dialog, first } = buildDialog();
    opener.focus();
    restoreDeactivate = activateFocusTrap({ container: dialog });

    // Programmatic focus on inert content is refused by browsers; the focusin
    // guard is the fallback for anything that still receives it.
    opener.focus();
    opener.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));

    expect(document.activeElement).toBe(first);
    expect(dialog.contains(document.activeElement)).toBe(true);
  });

  it('calls the Escape handler and restores the opener and inert state', () => {
    const { opener, background, dialog } = buildDialog();
    const onEscape = vi.fn();
    opener.focus();

    const deactivate = activateFocusTrap({ container: dialog, onEscape });
    restoreDeactivate = deactivate;

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(onEscape).toHaveBeenCalledTimes(1);

    deactivate();
    restoreDeactivate = null;

    expect(background.inert).not.toBe(true);
    expect(document.activeElement).toBe(opener);
  });

  it('uses the explicit opener captured before autoFocus moves focus', () => {
    const { opener, dialog, first } = buildDialog();
    first.focus(); // Simulates an autoFocus that already moved focus.

    const deactivate = activateFocusTrap({
      container: dialog,
      returnFocusElement: opener,
    });
    restoreDeactivate = deactivate;

    expect(document.activeElement).toBe(first);
    deactivate();
    restoreDeactivate = null;
    expect(document.activeElement).toBe(opener);
  });

  it('restores an opener that a trigger stores in a ref after the first render', () => {
    function RefOpenerDialog() {
      const [open, setOpen] = React.useState(false);
      const openerRef = React.useRef(null);
      const dialogRef = React.useRef(null);
      const closeRef = React.useRef(null);

      useFocusTrap({
        active: open,
        containerRef: dialogRef,
        initialFocusRef: closeRef,
        returnFocusRef: openerRef,
      });

      return React.createElement(
        React.Fragment,
        null,
        React.createElement(
          'button',
          { ref: openerRef, type: 'button', onClick: () => setOpen(true) },
          'Open binder',
        ),
        open
          ? React.createElement(
              'div',
              { ref: dialogRef, role: 'dialog', 'aria-label': 'Binder' },
              React.createElement(
                'button',
                { ref: closeRef, type: 'button', onClick: () => setOpen(false) },
                'Close binder',
              ),
            )
          : null,
      );
    }

    const view = render(React.createElement(RefOpenerDialog));
    const opener = screen.getByRole('button', { name: 'Open binder' });
    opener.focus();
    fireEvent.click(opener);

    const close = screen.getByRole('button', { name: 'Close binder' });
    expect(document.activeElement).toBe(close);

    fireEvent.click(close);
    expect(document.activeElement).toBe(opener);
    view.unmount();
  });

  it('brings wrapped focus targets into view', () => {
    const { opener, dialog, first, last } = buildDialog();
    const firstIntoView = vi.fn();
    const lastIntoView = vi.fn();
    first.scrollIntoView = firstIntoView;
    last.scrollIntoView = lastIntoView;
    opener.focus();

    restoreDeactivate = activateFocusTrap({ container: dialog });
    expect(firstIntoView).toHaveBeenCalledWith({
      block: 'nearest',
      inline: 'nearest',
    });

    first.focus();
    document.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Tab',
        shiftKey: true,
        bubbles: true,
      }),
    );
    expect(document.activeElement).toBe(last);
    expect(lastIntoView).toHaveBeenCalledWith({
      block: 'nearest',
      inline: 'nearest',
    });

    last.focus();
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }),
    );
    expect(document.activeElement).toBe(first);
    expect(firstIntoView).toHaveBeenCalledTimes(2);
  });

  it('uses a connected fallback when the explicit opener disconnects before restoration', () => {
    const { opener, dialog, first } = buildDialog();
    const fallback = document.createElement('button');
    fallback.type = 'button';
    fallback.textContent = 'Main content fallback';
    document.body.appendChild(fallback);
    opener.focus();

    const deactivate = activateFocusTrap({
      container: dialog,
      returnFocusElement: opener,
      fallbackReturnFocusElement: fallback,
    });
    restoreDeactivate = deactivate;
    expect(document.activeElement).toBe(first);

    opener.remove();
    deactivate();
    restoreDeactivate = null;

    expect(document.activeElement).toBe(fallback);
  });

  it('uses a connected fallback opener when the return ref target is disconnected', () => {
    const fallback = document.createElement('button');
    fallback.type = 'button';
    fallback.textContent = 'Main content fallback';
    document.body.appendChild(fallback);
    const detached = document.createElement('button');
    detached.type = 'button';
    detached.textContent = 'Detached opener';
    const returnFocusRef = { current: detached };

    function FallbackOpenerDialog() {
      const dialogRef = React.useRef(null);
      useFocusTrap({
        active: true,
        containerRef: dialogRef,
        returnFocusRef,
        returnFocusElement: fallback,
      });
      return React.createElement(
        'div',
        { ref: dialogRef, role: 'dialog', 'aria-label': 'Fallback dialog' },
        React.createElement('button', { type: 'button' }, 'First action'),
      );
    }

    const view = render(React.createElement(FallbackOpenerDialog));
    expect(screen.getByRole('button', { name: 'First action' })).toHaveFocus();

    view.unmount();
    expect(document.activeElement).toBe(fallback);
  });

  it('keeps the fallback when a connected return ref target disconnects while open', () => {
    const opener = document.createElement('button');
    opener.type = 'button';
    opener.textContent = 'Connected opener';
    document.body.appendChild(opener);
    const fallback = document.createElement('button');
    fallback.type = 'button';
    fallback.textContent = 'Main content fallback';
    document.body.appendChild(fallback);
    opener.focus();
    const returnFocusRef = { current: opener };

    function DisconnectFallbackDialog() {
      const dialogRef = React.useRef(null);
      useFocusTrap({
        active: true,
        containerRef: dialogRef,
        returnFocusRef,
        returnFocusElement: fallback,
      });
      return React.createElement(
        'div',
        {
          ref: dialogRef,
          role: 'dialog',
          'aria-label': 'Disconnect fallback dialog',
        },
        React.createElement('button', { type: 'button' }, 'First action'),
      );
    }

    const view = render(React.createElement(DisconnectFallbackDialog));
    expect(screen.getByRole('button', { name: 'First action' })).toHaveFocus();

    opener.remove();
    view.unmount();
    expect(document.activeElement).toBe(fallback);
  });

  it('does not steal focus already inside the dialog before the first frame', () => {
    const { opener, dialog, second } = buildDialog();
    let frame = null;
    globalThis.requestAnimationFrame = (callback) => {
      frame = callback;
      return 1;
    };

    opener.focus();
    const deactivate = activateFocusTrap({ container: dialog });
    restoreDeactivate = deactivate;

    // The user selects a control before the scheduled initial-focus frame.
    second.focus();
    frame();

    expect(document.activeElement).toBe(second);
  });

  it('keeps focus inside a dialog with no focusable controls', () => {
    const { opener, dialog } = buildDialog({ withControls: false });
    opener.focus();

    const deactivate = activateFocusTrap({ container: dialog });
    restoreDeactivate = deactivate;

    expect(dialog).toHaveAttribute('tabindex', '-1');
    expect(document.activeElement).toBe(dialog);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    expect(document.activeElement).toBe(dialog);

    // A programmatic focus escape must recover even when the dialog has no
    // focusable controls; focusFirst supplies the temporary tabindex.
    document.body.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    expect(document.activeElement).toBe(dialog);

    deactivate();
    restoreDeactivate = null;
    expect(dialog).not.toHaveAttribute('tabindex');
  });
});
