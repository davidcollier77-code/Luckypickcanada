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
import {
  ResonanceCardError,
  describeResonanceCardError,
} from '../app/lib/lucky-meter/share-card-model';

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

const previewControl = {
  mode: 'ok',
  width: 1200,
  height: 1500,
  resolvers: [],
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

function Harness({ result = RESULT, onClose = vi.fn() }) {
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
      />
    </div>
  );
}

describe('Resonance Card share dialog', () => {
  let objectUrlCount;
  let anchorClick;

  beforeEach(() => {
    objectUrlCount = 0;
    previewControl.mode = 'ok';
    previewControl.width = 1200;
    previewControl.height = 1500;
    previewControl.resolvers = [];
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
    vi.stubGlobal(
      'Image',
      class MockPreviewImage {
        constructor() {
          this.onload = null;
          this.onerror = null;
          this.decoding = 'auto';
          this._src = '';
        }
        get naturalWidth() {
          return previewControl.width;
        }
        get naturalHeight() {
          return previewControl.height;
        }
        set src(value) {
          this._src = value;
        }
        get src() {
          return this._src;
        }
        decode() {
          if (previewControl.mode === 'error') {
            return Promise.reject(new Error('decode failed'));
          }
          if (previewControl.mode === 'hang') {
            return new Promise((resolve, reject) => {
              previewControl.resolvers.push({ resolve, reject });
            });
          }
          return Promise.resolve();
        }
      },
    );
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
    vi.useRealTimers();
    vi.unstubAllGlobals();
    setNavigator({
      share: undefined,
      canShare: undefined,
      clipboard: undefined,
    });
    delete URL.createObjectURL;
    delete URL.revokeObjectURL;
    vi.restoreAllMocks();
  });

  it('shows the loading card and Cancel, then the decoded PNG preview without visible HEX', async () => {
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
    expect(screen.getByTestId('resonance-share-cancel')).toBeEnabled();
    expect(screen.queryByTestId('resonance-share-primary')).toBeNull();
    expect(screen.queryByTestId('resonance-share-save')).toBeNull();
    expect(screen.queryByTestId('resonance-share-text')).toBeNull();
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
      'Summer Resonance Card: 5% Low Resonance, Prairie Sunflower, Lucky Number 5. Even a small step forward can change the direction of your day.',
    );
    expect(image.getAttribute('alt')).not.toContain('#');
    expect(URL.createObjectURL).toHaveBeenCalledWith(card.file);
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('resonance-share-primary')).toBeNull();
    expect(screen.getByTestId('resonance-share-save')).toBeEnabled();
    expect(screen.getByTestId('resonance-share-save').className).toContain(
      'resonance-share-action--primary',
    );
    const textButton = screen.getByTestId('resonance-share-text');
    expect(textButton).toBeEnabled();
    expect(textButton).toHaveTextContent('Share as text');
    expect(screen.getByTestId('resonance-share-status')).toHaveTextContent('');
    expect(
      document.getElementById('resonance-share-description'),
    ).toHaveTextContent(
      'Image sharing is not supported here. Save the PNG or share the text.',
    );

    view.unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:card-1');
    expect(document.body.style.overflow).toBe('');
  });

  it('keeps preparing and shows truthful slow status after 15 seconds without a percentage', async () => {
    vi.useFakeTimers();
    const pending = deferred();
    cardFactory.create.mockReturnValue(pending.promise);
    render(<ResonanceCardShareDialog open result={RESULT} onClose={vi.fn()} />);

    expect(screen.getByTestId('resonance-share-loading')).toHaveAttribute(
      'data-slow',
      'false',
    );
    expect(
      screen.getByText('Preparing your Resonance Card…'),
    ).toBeInTheDocument();
    expect(screen.getByTestId('resonance-share-cancel')).toBeEnabled();

    await act(async () => {
      vi.advanceTimersByTime(14999);
    });
    expect(
      screen.getByText('Preparing your Resonance Card…'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Still preparing your Resonance Card…'),
    ).toBeNull();

    await act(async () => {
      vi.advanceTimersByTime(1);
    });
    expect(
      screen.getByText('Still preparing your Resonance Card…'),
    ).toBeInTheDocument();
    const loading = screen.getByTestId('resonance-share-loading');
    expect(loading).toHaveAttribute('data-slow', 'true');
    expect(loading.textContent).not.toMatch(/\d+\s*%/);
    expect(screen.getByTestId('resonance-share-cancel')).toBeEnabled();

    await act(async () => {
      pending.resolve(makeCard());
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByTestId('resonance-share-image')).toBeInTheDocument();
    expect(
      screen.queryByText('Still preparing your Resonance Card…'),
    ).toBeNull();
  });

  it('waits for preview decoding before showing the card as ready', async () => {
    previewControl.mode = 'hang';
    cardFactory.create.mockResolvedValue(makeCard());
    render(<ResonanceCardShareDialog open result={RESULT} onClose={vi.fn()} />);

    await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId('resonance-share-loading')).toBeInTheDocument();
    expect(screen.queryByTestId('resonance-share-image')).toBeNull();

    previewControl.mode = 'ok';
    await act(async () => {
      previewControl.resolvers.splice(0).forEach((entry) => entry.resolve());
    });
    const image = await screen.findByTestId('resonance-share-image');
    expect(image).toHaveAttribute('src', 'blob:card-1');
  });

  it('offers Share image only after readiness when canShare accepts the file', async () => {
    const canShare = vi.fn(() => true);
    setNavigator({ canShare, share: vi.fn() });
    const pending = deferred();
    cardFactory.create.mockReturnValue(pending.promise);
    render(<ResonanceCardShareDialog open result={RESULT} onClose={vi.fn()} />);

    expect(screen.getByTestId('resonance-share-cancel')).toBeInTheDocument();
    expect(screen.queryByTestId('resonance-share-primary')).toBeNull();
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
    expect(screen.getByTestId('resonance-share-primary')).toBeEnabled();
    expect(screen.getByTestId('resonance-share-save')).toBeEnabled();
    expect(screen.getByTestId('resonance-share-save').className).toContain(
      'resonance-share-action--secondary',
    );
    expect(screen.getByTestId('resonance-share-text')).toHaveTextContent(
      'Share as text',
    );
    expect(
      document.getElementById('resonance-share-description'),
    ).toHaveTextContent(
      'Share the finished card image, save the PNG, or share the text.',
    );
  });

  it('does not offer Share image when native share is missing even if canShare accepts', async () => {
    const canShare = vi.fn(() => true);
    setNavigator({ canShare });
    cardFactory.create.mockResolvedValue(makeCard());
    render(<ResonanceCardShareDialog open result={RESULT} onClose={vi.fn()} />);
    await screen.findByTestId('resonance-share-image');

    expect(canShare).not.toHaveBeenCalled();
    expect(screen.queryByTestId('resonance-share-primary')).toBeNull();
    expect(screen.getByTestId('resonance-share-save')).toBeEnabled();
    expect(screen.getByTestId('resonance-share-save').className).toContain(
      'resonance-share-action--primary',
    );
    expect(
      document.getElementById('resonance-share-description'),
    ).toHaveTextContent(
      'Image sharing is not supported here. Save the PNG or share the text.',
    );
  });

  it('shares the generated PNG natively directly from the activation and closes on success', async () => {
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

    fireEvent.click(screen.getByTestId('resonance-share-primary'));
    // The activation itself invokes native sharing before any await resumes.
    expect(share).toHaveBeenCalledTimes(1);
    expect(share).toHaveBeenCalledWith({
      files: [card.file],
      title: 'My Daily Resonance',
      text: buildShareText(RESULT),
      url: SHARE_URL,
    });
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(writeText).not.toHaveBeenCalled();
  });

  it('keeps the preview open with no status or clipboard write when native image sharing is cancelled', async () => {
    cardFactory.create.mockResolvedValue(makeCard());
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

    fireEvent.click(screen.getByTestId('resonance-share-primary'));
    await waitFor(() =>
      expect(screen.getByTestId('resonance-share-primary')).toBeEnabled(),
    );
    expect(onClose).not.toHaveBeenCalled();
    expect(writeText).not.toHaveBeenCalled();
    expect(screen.getByTestId('resonance-share-status')).toHaveTextContent('');
    expect(screen.getByTestId('resonance-share-image')).toBeInTheDocument();
    expect(share).toHaveBeenCalledTimes(1);
  });

  it('keeps the preview usable on image-share failure, reports the outcome and never copies text', async () => {
    cardFactory.create.mockResolvedValue(makeCard());
    const share = vi.fn().mockRejectedValueOnce(new Error('No share target'));
    const writeText = vi.fn().mockResolvedValue(undefined);
    setNavigator({
      canShare: () => true,
      share,
      clipboard: { writeText },
    });
    const onClose = vi.fn();
    render(<ResonanceCardShareDialog open result={RESULT} onClose={onClose} />);
    await screen.findByTestId('resonance-share-image');

    fireEvent.click(screen.getByTestId('resonance-share-primary'));
    await waitFor(() =>
      expect(screen.getByTestId('resonance-share-status')).toHaveTextContent(
        "Couldn't share the image. Save the PNG or share the text instead.",
      ),
    );
    expect(writeText).not.toHaveBeenCalled();
    expect(share).toHaveBeenCalledTimes(1);
    expect(share.mock.calls[0][0].files).toHaveLength(1);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByTestId('resonance-share-image')).toBeInTheDocument();
    expect(screen.getByTestId('resonance-share-save')).toBeEnabled();
    expect(screen.getByTestId('resonance-share-text')).toBeEnabled();
    expect(screen.getByTestId('resonance-share-primary')).toBeEnabled();

    share.mockResolvedValueOnce(undefined);
    fireEvent.click(screen.getByTestId('resonance-share-primary'));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(share).toHaveBeenCalledTimes(2);
  });

  it('adapts when the capability check fails or changes during activation', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const canShare = vi.fn(() => true);
    setNavigator({ canShare, share });
    cardFactory.create.mockResolvedValue(makeCard());
    const view = render(
      <ResonanceCardShareDialog open result={RESULT} onClose={vi.fn()} />,
    );
    await screen.findByTestId('resonance-share-image');

    canShare.mockImplementation(() => {
      throw new Error('capability check failed');
    });
    fireEvent.click(screen.getByTestId('resonance-share-primary'));
    await waitFor(() =>
      expect(screen.getByTestId('resonance-share-status')).toHaveTextContent(
        'Image sharing is not supported here. Save the PNG or share the text instead.',
      ),
    );
    expect(share).not.toHaveBeenCalled();
    expect(screen.queryByTestId('resonance-share-primary')).toBeNull();
    expect(screen.getByTestId('resonance-share-save').className).toContain(
      'resonance-share-action--primary',
    );
    expect(screen.getByTestId('resonance-share-text')).toBeEnabled();
    expect(screen.getByTestId('resonance-share-image')).toBeInTheDocument();
    view.unmount();

    const throwingCanShare = vi.fn(() => {
      throw new Error('capability check failed');
    });
    setNavigator({ canShare: throwingCanShare, share: vi.fn() });
    render(<ResonanceCardShareDialog open result={RESULT} onClose={vi.fn()} />);
    await screen.findByTestId('resonance-share-image');
    expect(screen.queryByTestId('resonance-share-primary')).toBeNull();
    expect(screen.getByTestId('resonance-share-save')).toBeEnabled();
    expect(screen.getByTestId('resonance-share-text')).toHaveTextContent(
      'Share as text',
    );
  });

  it('shares the text explicitly through the native text flow and closes on success', async () => {
    cardFactory.create.mockResolvedValue(makeCard());
    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn();
    setNavigator({ share, clipboard: { writeText } });
    const onClose = vi.fn();
    render(<ResonanceCardShareDialog open result={RESULT} onClose={onClose} />);
    await screen.findByTestId('resonance-share-image');

    expect(screen.queryByTestId('resonance-share-primary')).toBeNull();
    expect(screen.getByTestId('resonance-share-save')).toBeEnabled();
    const textButton = screen.getByTestId('resonance-share-text');
    expect(textButton).toHaveTextContent('Share as text');
    fireEvent.click(textButton);
    expect(share).toHaveBeenCalledWith({
      title: 'My Daily Resonance',
      text: buildShareText(RESULT),
      url: SHARE_URL,
    });
    expect(share.mock.calls[0][0]).not.toHaveProperty('files');
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(writeText).not.toHaveBeenCalled();
  });

  it('preserves explicit text-share cancellation and clipboard fallback semantics', async () => {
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

    fireEvent.click(screen.getByTestId('resonance-share-text'));
    await waitFor(() =>
      expect(screen.getByTestId('resonance-share-text')).toBeEnabled(),
    );
    expect(onClose).not.toHaveBeenCalled();
    expect(writeText).not.toHaveBeenCalled();
    expect(screen.getByTestId('resonance-share-status')).toHaveTextContent('');

    share.mockRejectedValueOnce(new Error('No share target'));
    fireEvent.click(screen.getByTestId('resonance-share-text'));
    await waitFor(() =>
      expect(screen.getByTestId('resonance-share-status')).toHaveTextContent(
        'Text copied.',
      ),
    );
    expect(writeText).toHaveBeenCalledWith(buildShareText(RESULT));
    expect(onClose).not.toHaveBeenCalled();

    share.mockRejectedValueOnce(new Error('No share target'));
    writeText.mockRejectedValueOnce(new Error('Denied'));
    fireEvent.click(screen.getByTestId('resonance-share-text'));
    await waitFor(() =>
      expect(screen.getByTestId('resonance-share-status')).toHaveTextContent(
        "Couldn't share or copy the text.",
      ),
    );
    expect(screen.getByTestId('resonance-share-image')).toBeInTheDocument();
  });

  it('saves the exact PNG file with the expected filename and keeps Save PNG available', async () => {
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
    expect(URL.createObjectURL).toHaveBeenLastCalledWith(card.file);
  });

  it.each([
    'invalid-result',
    'text-overflow',
    'environment-unavailable',
    'fonts-unavailable',
    'assets-unavailable',
    'canvas-unavailable',
    'webgl-unavailable',
    'scene-create-failed',
    'context-lost',
    'render-failed',
    'compose-failed',
    'encode-failed',
    'file-create-failed',
    'timeout',
  ])(
    'shows the stage reason, Retry and explicit Share as text when generation fails with %s',
    async (code) => {
      const share = vi.fn().mockResolvedValue(undefined);
      const writeText = vi.fn().mockResolvedValue(undefined);
      setNavigator({ share, canShare: () => true, clipboard: { writeText } });
      cardFactory.create.mockRejectedValue(
        new ResonanceCardError(code, `${code} failure`, {
          cause: new Error(`root ${code}`),
        }),
      );
      const onClose = vi.fn();
      render(
        <ResonanceCardShareDialog open result={RESULT} onClose={onClose} />,
      );

      const error = await screen.findByTestId('resonance-share-error');
      expect(error).toHaveAttribute('role', 'alert');
      expect(error).toHaveAttribute('data-error-code', code);
      expect(error).toHaveAttribute('data-error-stage', code);
      expect(error).toHaveAttribute(
        'data-error-detail',
        expect.stringContaining(`root ${code}`),
      );
      expect(error).toHaveTextContent("We couldn't prepare the card preview.");
      expect(error).toHaveTextContent(describeResonanceCardError(code));
      expect(screen.getByTestId('resonance-share-retry')).toHaveTextContent(
        'Retry',
      );
      expect(screen.getByTestId('resonance-share-retry')).toBeEnabled();
      expect(screen.getByTestId('resonance-share-text')).toHaveTextContent(
        'Share as text',
      );
      expect(screen.getByTestId('resonance-share-text')).toBeEnabled();
      expect(screen.queryByTestId('resonance-share-image')).toBeNull();
      expect(URL.createObjectURL).not.toHaveBeenCalled();
      expect(share).not.toHaveBeenCalled();
      expect(writeText).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    },
  );

  it('offers Retry recovery and explicit Share as text in the error state', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setNavigator({ clipboard: { writeText } });
    cardFactory.create
      .mockRejectedValueOnce(
        new ResonanceCardError(
          'encode-failed',
          'The PNG encoder returned no data.',
          {
            cause: new Error('encoder returned null'),
          },
        ),
      )
      .mockResolvedValueOnce(makeCard());
    render(<ResonanceCardShareDialog open result={RESULT} onClose={vi.fn()} />);

    const error = await screen.findByTestId('resonance-share-error');
    expect(error).toHaveAttribute('data-error-code', 'encode-failed');
    expect(error).toHaveAttribute(
      'data-error-detail',
      expect.stringContaining('encoder returned null'),
    );

    fireEvent.click(screen.getByTestId('resonance-share-text'));
    await waitFor(() =>
      expect(screen.getByTestId('resonance-share-status')).toHaveTextContent(
        'Text copied.',
      ),
    );
    expect(writeText).toHaveBeenCalledWith(buildShareText(RESULT));
    expect(screen.getByTestId('resonance-share-error')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('resonance-share-retry'));
    expect(cardFactory.create).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('resonance-share-loading')).toBeInTheDocument();
    expect(screen.queryByTestId('resonance-share-error')).toBeNull();
    const image = await screen.findByTestId('resonance-share-image');
    expect(image).toHaveAttribute('src', 'blob:card-1');
    expect(screen.getByTestId('resonance-share-status')).toHaveTextContent('');
  });

  it('starts only one fresh generation when Retry is activated repeatedly', async () => {
    const retryPending = deferred();
    cardFactory.create
      .mockRejectedValueOnce(
        new ResonanceCardError(
          'timeout',
          'The Resonance Card took too long to prepare.',
        ),
      )
      .mockReturnValueOnce(retryPending.promise);
    render(<ResonanceCardShareDialog open result={RESULT} onClose={vi.fn()} />);

    const retry = await screen.findByTestId('resonance-share-retry');
    fireEvent.click(retry);
    fireEvent.click(retry);
    expect(cardFactory.create).toHaveBeenCalledTimes(2);
    expect(screen.queryByTestId('resonance-share-retry')).toBeNull();
    expect(screen.getByTestId('resonance-share-loading')).toBeInTheDocument();

    await act(async () => {
      retryPending.resolve(makeCard());
    });
    await screen.findByTestId('resonance-share-image');
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
  });

  it('reports preview URL creation failures with the stage and retries cleanly', async () => {
    URL.createObjectURL.mockImplementationOnce(() => {
      throw new Error('URL blocked');
    });
    cardFactory.create.mockResolvedValue(makeCard());
    render(<ResonanceCardShareDialog open result={RESULT} onClose={vi.fn()} />);

    const error = await screen.findByTestId('resonance-share-error');
    expect(error).toHaveAttribute('data-error-code', 'preview-url-failed');
    expect(error).toHaveAttribute('data-error-stage', 'preview-url-failed');
    expect(error).toHaveAttribute(
      'data-error-detail',
      expect.stringContaining('URL blocked'),
    );
    expect(error).toHaveTextContent(
      'The card preview link could not be created.',
    );
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    expect(screen.queryByTestId('resonance-share-image')).toBeNull();

    fireEvent.click(screen.getByTestId('resonance-share-retry'));
    const image = await screen.findByTestId('resonance-share-image');
    expect(image).toHaveAttribute('src', 'blob:card-1');
  });

  it('reports preview decoding failures with cause and revokes the created object URL', async () => {
    previewControl.mode = 'error';
    cardFactory.create.mockResolvedValue(makeCard());
    render(<ResonanceCardShareDialog open result={RESULT} onClose={vi.fn()} />);

    const error = await screen.findByTestId('resonance-share-error');
    expect(error).toHaveAttribute('data-error-code', 'preview-decode-failed');
    expect(error).toHaveAttribute('data-error-detail', 'Error: decode failed');
    expect(error).toHaveTextContent(
      'The generated card PNG could not be decoded for preview.',
    );
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:card-1');
    expect(screen.queryByTestId('resonance-share-image')).toBeNull();
    expect(screen.getByTestId('resonance-share-retry')).toBeEnabled();
    expect(screen.getByTestId('resonance-share-text')).toBeEnabled();
  });

  it('cancels during preparation, aborts generation and ignores a late result', async () => {
    const pending = deferred();
    cardFactory.create.mockReturnValue(pending.promise);
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open card' }));
    await screen.findByRole('dialog');
    const signal = cardFactory.create.mock.calls[0][1].signal;
    expect(signal.aborted).toBe(false);

    fireEvent.click(screen.getByTestId('resonance-share-cancel'));
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(signal.aborted).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);

    await act(async () => {
      pending.resolve(makeCard());
    });
    expect(URL.createObjectURL).not.toHaveBeenCalled();
    expect(screen.queryByTestId('resonance-share-image')).toBeNull();
  });

  it('aborts a pending preview decode, revokes the URL and closes via Cancel', async () => {
    previewControl.mode = 'hang';
    cardFactory.create.mockResolvedValue(makeCard());
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Open card' }));
    await screen.findByRole('dialog');
    await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId('resonance-share-loading')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('resonance-share-cancel'));
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:card-1');
    expect(screen.queryByTestId('resonance-share-image')).toBeNull();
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
    expect(screen.queryByTestId('resonance-share-image')).toBeNull();
    expect(
      screen.getByText('Preparing your Resonance Card…'),
    ).toBeInTheDocument();
  });

  it('revokes and clears a stale preview when the result changes while open', async () => {
    const first = deferred();
    const second = deferred();
    cardFactory.create
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    const onClose = vi.fn();
    const view = render(
      <ResonanceCardShareDialog open result={RESULT} onClose={onClose} />,
    );
    await act(async () => {
      first.resolve(makeCard());
    });
    await screen.findByTestId('resonance-share-image');
    const firstSignal = cardFactory.create.mock.calls[0][1].signal;
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);

    const nextResult = {
      ...RESULT,
      dateKey: '2027-10-15',
      season: 'autumn',
      percentage: 19,
      luckyNumber: 12,
      colour: { id: 'autumn-maple-red', name: 'Maple Red', hex: '#A83232' },
    };
    view.rerender(
      <ResonanceCardShareDialog open result={nextResult} onClose={onClose} />,
    );
    await waitFor(() => expect(cardFactory.create).toHaveBeenCalledTimes(2));
    expect(firstSignal.aborted).toBe(true);
    expect(cardFactory.create.mock.calls[1][0]).toBe(nextResult);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:card-1');
    expect(screen.queryByTestId('resonance-share-image')).toBeNull();
    expect(screen.getByTestId('resonance-share-loading')).toBeInTheDocument();

    await act(async () => {
      second.resolve(
        makeCard({
          model: {
            ...makeCard().model,
            seasonName: 'Autumn',
            percentage: 19,
            colour: { name: 'Maple Red', hex: '#A83232' },
            luckyNumber: 12,
          },
        }),
      );
    });
    const image = await screen.findByTestId('resonance-share-image');
    expect(image).toHaveAttribute('src', 'blob:card-2');
    expect(image).toHaveAttribute(
      'alt',
      expect.stringContaining('Autumn Resonance Card: 19%'),
    );
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);
  });

  it('ignores a late result from a superseded attempt', async () => {
    const first = deferred();
    const second = deferred();
    cardFactory.create
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    const nextResult = { ...RESULT, percentage: 31, luckyNumber: 1 };
    const view = render(
      <ResonanceCardShareDialog open result={RESULT} onClose={vi.fn()} />,
    );
    view.rerender(
      <ResonanceCardShareDialog open result={nextResult} onClose={vi.fn()} />,
    );
    await waitFor(() => expect(cardFactory.create).toHaveBeenCalledTimes(2));

    await act(async () => {
      second.resolve(makeCard());
    });
    const image = await screen.findByTestId('resonance-share-image');
    expect(image).toHaveAttribute('src', 'blob:card-1');

    await act(async () => {
      first.resolve(makeCard());
    });
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('resonance-share-image')).toHaveAttribute(
      'src',
      'blob:card-1',
    );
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
    render(<Harness />);
    const opener = screen.getByRole('button', { name: 'Open card' });
    opener.focus();
    fireEvent.click(opener);

    await screen.findByRole('dialog');
    await screen.findByTestId('resonance-share-image');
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
    const textButton = screen.getByTestId('resonance-share-text');
    textButton.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(close).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(textButton).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(backgroundRoot.inert).toBe(false);
    expect(document.body.style.overflow).toBe('');
    expect(opener).toHaveFocus();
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
