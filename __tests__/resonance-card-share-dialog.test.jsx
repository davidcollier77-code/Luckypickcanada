import React, { useState } from 'react';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SHARE_URL } from '../app/lib/lucky-meter/config';
import { buildShareText } from '../app/lib/lucky-meter/share';

const cardFactory = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock('../app/lib/lucky-meter/share-card', () => ({
  createResonanceCard: cardFactory.create,
}));

import ResonanceCardShareDialog from '../components/ResonanceCardShareDialog';

const RESULT = {
  dateKey: '2027-07-15',
  percentage: 5,
  tier: {
    id: 'low',
    label: 'Low Resonance',
    message: "You're riding a little low today, but you're still okay!",
  },
  event: { id: 'meteor', name: 'Meteor Shower' },
  luckyNumber: 5,
  colour: {
    id: 'summer-prairie-sunflower',
    name: 'Prairie Sunflower',
    hex: '#D6A11F',
  },
  spark: {
    id: 'spark-01',
    message: 'Even a small step forward can change the direction of your day.',
  },
};

function makeCard(overrides = {}) {
  const file = new File(
    [new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' })],
    'resonance-card-2027-07-15.png',
    {
      type: 'image/png',
    },
  );
  return {
    file,
    blob: file,
    model: {
      seasonName: 'Summer',
      percentage: 5,
      tierLabel: 'Low Resonance',
      colour: { name: 'Prairie Sunflower', hex: '#D6A11F' },
      luckyNumber: 5,
      sparkMessage:
        'Even a small step forward can change the direction of your day.',
    },
    width: 1200,
    height: 1500,
    filename: 'resonance-card-2027-07-15.png',
    ...overrides,
  };
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function setNavigator({ share, canShare, clipboard } = {}) {
  for (const [key, value] of Object.entries({ share, canShare, clipboard })) {
    Object.defineProperty(navigator, key, {
      configurable: true,
      writable: true,
      value,
    });
  }
}

function Harness({ result = RESULT, onFallback = vi.fn(), onClose = vi.fn() }) {
  const [open, setOpen] = useState(false);
  const [opener, setOpener] = useState(null);
  return (
    <div>
      <button
        type="button"
        onClick={(event) => {
          setOpener(event.currentTarget);
          setOpen(true);
        }}
      >
        Open card
      </button>
      <div data-testid="background">Background content</div>
      <ResonanceCardShareDialog
        open={open}
        result={result}
        openerElement={opener}
        onClose={() => {
          onClose();
          setOpen(false);
        }}
        onFallback={() => {
          onFallback();
          setOpen(false);
        }}
      />
    </div>
  );
}

describe('Resonance Card share dialog', () => {
  let objectUrlCount;
  let anchorClick;

  beforeEach(() => {
    objectUrlCount = 0;
    cardFactory.create.mockReset();
    setNavigator({
      share: undefined,
      canShare: undefined,
      clipboard: undefined,
    });
    URL.createObjectURL = vi.fn(() => {
      objectUrlCount += 1;
      return `blob:card-${objectUrlCount}`;
    });
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      callback(0);
      return 1;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{}]);
    anchorClick = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});
  });

  afterEach(() => {
    cleanup();
    setNavigator({
      share: undefined,
      canShare: undefined,
      clipboard: undefined,
    });
    delete URL.createObjectURL;
    delete URL.revokeObjectURL;
    vi.restoreAllMocks();
  });

  it('shows the loading card, then the actual PNG preview with reading-summary alt text', async () => {
    const pending = deferred();
    cardFactory.create.mockReturnValue(pending.promise);
    const onClose = vi.fn();
    const view = render(
      <ResonanceCardShareDialog open result={RESULT} onClose={onClose} />,
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAttribute('aria-labelledby', 'resonance-share-title');
    expect(dialog).toHaveAttribute(
      'aria-describedby',
      'resonance-share-description',
    );
    expect(
      screen.getByRole('heading', { name: 'Your Resonance Card' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Preparing your Resonance Card…'),
    ).toBeInTheDocument();
    expect(screen.getByTestId('resonance-share-primary')).toBeDisabled();
    expect(screen.getByTestId('resonance-share-save')).toBeDisabled();
    expect(screen.getByTestId('resonance-share-copy')).toBeDisabled();
    expect(screen.getByTestId('resonance-share-status')).toHaveAttribute(
      'aria-live',
      'polite',
    );
    expect(document.body.style.overflow).toBe('hidden');
    expect(cardFactory.create).toHaveBeenCalledTimes(1);
    expect(cardFactory.create.mock.calls[0][0]).toBe(RESULT);
    expect(cardFactory.create.mock.calls[0][1].signal).toBeInstanceOf(
      AbortSignal,
    );
    expect(URL.createObjectURL).not.toHaveBeenCalled();

    const card = makeCard();
    await act(async () => {
      pending.resolve(card);
    });

    const image = await screen.findByTestId('resonance-share-image');
    expect(image).toHaveAttribute('src', 'blob:card-1');
    expect(image).toHaveAttribute('width', '1200');
    expect(image).toHaveAttribute('height', '1500');
    expect(image).toHaveAttribute(
      'alt',
      'Summer Resonance Card: 5% Low Resonance, Prairie Sunflower (#D6A11F), Lucky Number 5. Even a small step forward can change the direction of your day.',
    );
    expect(URL.createObjectURL).toHaveBeenCalledWith(card.file);
    expect(screen.getByTestId('resonance-share-primary')).toBeEnabled();
    expect(screen.getByTestId('resonance-share-primary')).toHaveTextContent(
      'Share as text',
    );
    expect(screen.getByTestId('resonance-share-save')).toBeEnabled();
    expect(screen.getByTestId('resonance-share-copy')).toBeEnabled();
    expect(screen.getByTestId('resonance-share-status')).toHaveTextContent('');
    expect(
      document.getElementById('resonance-share-description'),
    ).toHaveTextContent('Image sharing is not supported here.');

    view.unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:card-1');
    expect(document.body.style.overflow).toBe('');
  });

  it('offers Share image only after readiness when canShare accepts the file', async () => {
    const canShare = vi.fn(() => true);
    setNavigator({ canShare });
    const pending = deferred();
    cardFactory.create.mockReturnValue(pending.promise);
    render(<ResonanceCardShareDialog open result={RESULT} onClose={vi.fn()} />);

    expect(screen.getByTestId('resonance-share-primary')).toHaveTextContent(
      'Preparing card…',
    );
    expect(canShare).not.toHaveBeenCalled();

    const card = makeCard();
    await act(async () => {
      pending.resolve(card);
    });
    await screen.findByTestId('resonance-share-image');

    expect(canShare).toHaveBeenCalledTimes(1);
    expect(canShare).toHaveBeenCalledWith({ files: [card.file] });
    expect(screen.getByTestId('resonance-share-primary')).toHaveTextContent(
      'Share image',
    );
    expect(
      document.getElementById('resonance-share-description'),
    ).toHaveTextContent(
      'Share the finished card image, save the PNG, or copy the text.',
    );
  });

  it('shares the image file natively and closes on success', async () => {
    const card = makeCard();
    cardFactory.create.mockResolvedValue(card);
    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn();
    setNavigator({
      canShare: () => true,
      share,
      clipboard: { writeText },
    });
    const onClose = vi.fn();
    render(<ResonanceCardShareDialog open result={RESULT} onClose={onClose} />);
    await screen.findByTestId('resonance-share-image');

    await act(async () => {
      fireEvent.click(screen.getByTestId('resonance-share-primary'));
    });

    expect(share).toHaveBeenCalledTimes(1);
    expect(share).toHaveBeenCalledWith({
      files: [card.file],
      title: 'My Daily Resonance',
      text: buildShareText(RESULT),
      url: SHARE_URL,
    });
    expect(writeText).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('keeps the preview open with no error or copy when native image sharing is cancelled', async () => {
    const card = makeCard();
    cardFactory.create.mockResolvedValue(card);
    const cancelled = Object.assign(new Error('Share canceled'), {
      name: 'AbortError',
    });
    const share = vi.fn().mockRejectedValue(cancelled);
    const writeText = vi.fn();
    setNavigator({
      canShare: () => true,
      share,
      clipboard: { writeText },
    });
    const onClose = vi.fn();
    render(<ResonanceCardShareDialog open result={RESULT} onClose={onClose} />);
    await screen.findByTestId('resonance-share-image');

    await act(async () => {
      fireEvent.click(screen.getByTestId('resonance-share-primary'));
    });

    expect(onClose).not.toHaveBeenCalled();
    expect(writeText).not.toHaveBeenCalled();
    expect(screen.getByTestId('resonance-share-status')).toHaveTextContent('');
    expect(screen.getByTestId('resonance-share-image')).toBeInTheDocument();
    expect(screen.getByTestId('resonance-share-primary')).toBeEnabled();
  });

  it('reports text copied instead when image sharing fails for a non-cancellation reason', async () => {
    cardFactory.create.mockResolvedValue(makeCard());
    const share = vi.fn().mockRejectedValue(new Error('No share target'));
    const writeText = vi.fn().mockResolvedValue(undefined);
    setNavigator({
      canShare: () => true,
      share,
      clipboard: { writeText },
    });
    const onClose = vi.fn();
    render(<ResonanceCardShareDialog open result={RESULT} onClose={onClose} />);
    await screen.findByTestId('resonance-share-image');

    await act(async () => {
      fireEvent.click(screen.getByTestId('resonance-share-primary'));
    });

    expect(writeText).toHaveBeenCalledWith(buildShareText(RESULT));
    expect(screen.getByTestId('resonance-share-status')).toHaveTextContent(
      'Image sharing unavailable — text copied instead.',
    );
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByTestId('resonance-share-image')).toBeInTheDocument();
  });

  it('reports a truthful failure when image sharing and clipboard both fail', async () => {
    cardFactory.create.mockResolvedValue(makeCard());
    const share = vi.fn().mockRejectedValue(new Error('No share target'));
    const writeText = vi.fn().mockRejectedValue(new Error('Denied'));
    setNavigator({
      canShare: () => true,
      share,
      clipboard: { writeText },
    });
    render(<ResonanceCardShareDialog open result={RESULT} onClose={vi.fn()} />);
    await screen.findByTestId('resonance-share-image');

    await act(async () => {
      fireEvent.click(screen.getByTestId('resonance-share-primary'));
    });

    expect(screen.getByTestId('resonance-share-status')).toHaveTextContent(
      "Couldn't share. Save the PNG or copy the text.",
    );
    expect(screen.getByTestId('resonance-share-image')).toBeInTheDocument();
  });

  it('uses the existing text share when file sharing is unsupported', async () => {
    cardFactory.create.mockResolvedValue(makeCard());
    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn();
    setNavigator({ share, clipboard: { writeText } });
    const onClose = vi.fn();
    render(<ResonanceCardShareDialog open result={RESULT} onClose={onClose} />);
    await screen.findByTestId('resonance-share-image');

    await act(async () => {
      fireEvent.click(screen.getByTestId('resonance-share-primary'));
    });

    expect(share).toHaveBeenCalledWith({
      title: 'My Daily Resonance',
      text: buildShareText(RESULT),
      url: SHARE_URL,
    });
    expect(share.mock.calls[0][0]).not.toHaveProperty('files');
    expect(writeText).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('preserves text-share cancellation and clipboard fallback semantics', async () => {
    cardFactory.create.mockResolvedValue(makeCard());
    const cancelled = Object.assign(new Error('Share canceled'), {
      name: 'AbortError',
    });
    const share = vi.fn().mockRejectedValueOnce(cancelled);
    const writeText = vi.fn().mockResolvedValue(undefined);
    setNavigator({ share, clipboard: { writeText } });
    const onClose = vi.fn();
    render(<ResonanceCardShareDialog open result={RESULT} onClose={onClose} />);
    await screen.findByTestId('resonance-share-image');

    await act(async () => {
      fireEvent.click(screen.getByTestId('resonance-share-primary'));
    });
    expect(onClose).not.toHaveBeenCalled();
    expect(writeText).not.toHaveBeenCalled();
    expect(screen.getByTestId('resonance-share-status')).toHaveTextContent('');

    share.mockRejectedValueOnce(new Error('No share target'));
    await act(async () => {
      fireEvent.click(screen.getByTestId('resonance-share-primary'));
    });
    expect(writeText).toHaveBeenCalledWith(buildShareText(RESULT));
    expect(screen.getByTestId('resonance-share-status')).toHaveTextContent(
      'Text copied.',
    );
    expect(onClose).not.toHaveBeenCalled();

    writeText.mockRejectedValueOnce(new Error('Denied'));
    share.mockRejectedValueOnce(new Error('No share target'));
    await act(async () => {
      fireEvent.click(screen.getByTestId('resonance-share-primary'));
    });
    expect(screen.getByTestId('resonance-share-status')).toHaveTextContent(
      "Couldn't share or copy the text.",
    );
  });

  it('saves the exact PNG file with the expected filename', async () => {
    const card = makeCard();
    cardFactory.create.mockResolvedValue(card);
    render(<ResonanceCardShareDialog open result={RESULT} onClose={vi.fn()} />);
    await screen.findByTestId('resonance-share-image');

    await act(async () => {
      fireEvent.click(screen.getByTestId('resonance-share-save'));
    });

    expect(anchorClick).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('resonance-share-status')).toHaveTextContent(
      'Downloaded resonance-card-2027-07-15.png',
    );
    expect(URL.createObjectURL).toHaveBeenCalledWith(card.file);
  });

  it('copies the share text and reports clipboard failures truthfully', async () => {
    cardFactory.create.mockResolvedValue(makeCard());
    const writeText = vi.fn().mockResolvedValue(undefined);
    setNavigator({ clipboard: { writeText } });
    render(<ResonanceCardShareDialog open result={RESULT} onClose={vi.fn()} />);
    await screen.findByTestId('resonance-share-image');

    await act(async () => {
      fireEvent.click(screen.getByTestId('resonance-share-copy'));
    });
    expect(writeText).toHaveBeenCalledWith(buildShareText(RESULT));
    expect(screen.getByTestId('resonance-share-status')).toHaveTextContent(
      'Text copied.',
    );

    writeText.mockRejectedValueOnce(new Error('Denied'));
    await act(async () => {
      fireEvent.click(screen.getByTestId('resonance-share-copy'));
    });
    expect(screen.getByTestId('resonance-share-status')).toHaveTextContent(
      "Couldn't copy text.",
    );
    expect(screen.getByTestId('resonance-share-image')).toBeInTheDocument();
  });

  it.each(['webgl-unavailable', 'timeout', 'encode-failed'])(
    'falls back to the existing text flow when generation fails with %s',
    async (code) => {
      cardFactory.create.mockRejectedValue(
        Object.assign(new Error('failed'), { code }),
      );
      const onFallback = vi.fn();
      const onClose = vi.fn();
      render(
        <ResonanceCardShareDialog
          open
          result={RESULT}
          onClose={onClose}
          onFallback={onFallback}
        />,
      );

      await waitFor(() => expect(onFallback).toHaveBeenCalledTimes(1));
      expect(onClose).not.toHaveBeenCalled();
      expect(URL.createObjectURL).not.toHaveBeenCalled();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    },
  );

  it('keeps the dialog open with a direct Share as text action when automatic fallback cannot complete', async () => {
    cardFactory.create.mockRejectedValue(
      Object.assign(new Error('timeout'), { code: 'timeout' }),
    );
    const onFallback = vi
      .fn()
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);
    function FallbackHarness() {
      const [open, setOpen] = useState(true);
      return (
        <ResonanceCardShareDialog
          open={open}
          result={RESULT}
          onClose={() => setOpen(false)}
          onFallback={async () => {
            const handled = await onFallback();
            if (handled) setOpen(false);
            return handled;
          }}
        />
      );
    }
    render(<FallbackHarness />);

    await waitFor(() => expect(onFallback).toHaveBeenCalledTimes(1));
    const fallback = await screen.findByTestId('resonance-share-primary');
    expect(fallback).toHaveTextContent('Share as text');
    expect(screen.getByTestId('resonance-share-status')).toHaveTextContent(
      "Couldn't share or copy the text.",
    );
    expect(URL.createObjectURL).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.click(fallback);
    });
    expect(onFallback).toHaveBeenCalledTimes(2);
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
  });

  it('starts a fresh preview when reopened after closing', async () => {
    const first = deferred();
    const second = deferred();
    cardFactory.create
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    render(<Harness />);

    fireEvent.click(screen.getByRole('button', { name: 'Open card' }));
    await screen.findByRole('dialog');
    await act(async () => {
      first.resolve(makeCard());
    });
    await screen.findByTestId('resonance-share-image');

    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:card-1');

    fireEvent.click(screen.getByRole('button', { name: 'Open card' }));
    await screen.findByRole('dialog');
    expect(cardFactory.create).toHaveBeenCalledTimes(2);
    expect(
      screen.queryByTestId('resonance-share-image'),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText('Preparing your Resonance Card…'),
    ).toBeInTheDocument();
  });

  it('aborts generation on close and ignores a late result', async () => {
    const pending = deferred();
    cardFactory.create.mockReturnValue(pending.promise);
    const onFallback = vi.fn();
    render(<Harness onFallback={onFallback} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open card' }));
    await screen.findByRole('dialog');
    const signal = cardFactory.create.mock.calls[0][1].signal;
    expect(signal.aborted).toBe(false);

    fireEvent.click(
      screen.getByRole('button', { name: 'Close Resonance Card' }),
    );
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(signal.aborted).toBe(true);

    await act(async () => {
      pending.resolve(makeCard());
    });
    expect(URL.createObjectURL).not.toHaveBeenCalled();
    expect(onFallback).not.toHaveBeenCalled();
    expect(
      screen.queryByTestId('resonance-share-image'),
    ).not.toBeInTheDocument();
  });

  it('aborts generation on unmount and ignores a late result', async () => {
    const pending = deferred();
    cardFactory.create.mockReturnValue(pending.promise);
    const view = render(
      <ResonanceCardShareDialog open result={RESULT} onClose={vi.fn()} />,
    );
    const signal = cardFactory.create.mock.calls[0][1].signal;
    view.unmount();
    expect(signal.aborted).toBe(true);
    await act(async () => {
      pending.resolve(makeCard());
    });
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it('traps focus, marks the background inert, closes on Escape and returns focus', async () => {
    cardFactory.create.mockResolvedValue(makeCard());
    const onFallback = vi.fn();
    render(<Harness onFallback={onFallback} />);
    const opener = screen.getByRole('button', { name: 'Open card' });
    opener.focus();
    fireEvent.click(opener);

    const dialog = await screen.findByRole('dialog');
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Close Resonance Card' }),
      ).toHaveFocus(),
    );
    const backgroundRoot =
      screen.getByTestId('background').parentElement.parentElement;
    expect(backgroundRoot.inert).toBe(true);
    expect(document.body.style.overflow).toBe('hidden');

    const close = screen.getByRole('button', { name: 'Close Resonance Card' });
    const copy = screen.getByTestId('resonance-share-copy');
    copy.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(close).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(copy).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(backgroundRoot.inert).toBe(false);
    expect(document.body.style.overflow).toBe('');
    expect(opener).toHaveFocus();
    expect(onFallback).not.toHaveBeenCalled();
  });

  it('closes on backdrop click and on the Close button', async () => {
    cardFactory.create.mockResolvedValue(makeCard());
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Open card' }));
    await screen.findByRole('dialog');
    await screen.findByTestId('resonance-share-image');

    const backdrop = document.querySelector('.resonance-share-backdrop');
    fireEvent.mouseDown(backdrop);
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Open card' }));
    await screen.findByRole('dialog');
    fireEvent.click(
      screen.getByRole('button', { name: 'Close Resonance Card' }),
    );
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
  });

  it('revokes the preview object URL on close and unmount', async () => {
    cardFactory.create.mockResolvedValue(makeCard());
    const view = render(
      <ResonanceCardShareDialog open result={RESULT} onClose={vi.fn()} />,
    );
    await screen.findByTestId('resonance-share-image');
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    view.unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:card-1');
  });
});
