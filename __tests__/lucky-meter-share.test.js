import { describe, expect, it, vi } from 'vitest';
import {
  ENTERTAINMENT_DISCLAIMER,
  LUCKY_COLOUR_LABEL,
  LUCKY_NUMBER_LABEL,
  SHARE_URL,
} from '../app/lib/lucky-meter/config';
import {
  buildShareText,
  canShareImageFile,
  copyShareText,
  isShareCancellation,
  saveShareFile,
  shareDailyResult,
} from '../app/lib/lucky-meter/share';

const result = {
  dateKey: '2026-11-18',
  percentage: 78,
  tier: {
    id: 'high',
    label: 'High Resonance',
    message: 'Your luck is running high today!',
  },
  event: { id: 'fireworks', name: 'Fireworks' },
  luckyNumber: 27,
  colour: { id: 'maple-red', name: 'Maple Red', hex: '#B52B32' },
  spark: {
    id: 'spark-01',
    message: 'Even a small step forward can change the direction of your day.',
  },
};

describe('share text', () => {
  it('includes one Lucky Number, the colour with its HEX, Spark, URL and disclaimer', () => {
    const text = buildShareText(result);
    expect(text).toContain('78%');
    expect(text).toContain('High Resonance');
    expect(text).toContain("Today's event: Fireworks");
    // The Lucky Number is independent of the tier and reads as a single number.
    expect(text).toContain(`${LUCKY_NUMBER_LABEL}: 27`);
    expect(text).not.toMatch(/Lucky Numbers/i);
    expect(text).toContain(`${LUCKY_COLOUR_LABEL}: Maple Red (#B52B32)`);
    expect(text).toContain(result.spark.message);
    expect(text).toContain(SHARE_URL);
    expect(text).toContain(ENTERTAINMENT_DISCLAIMER);
    expect(buildShareText(null)).toBe('');
  });

  it('never prints a fixed triplet', () => {
    const text = buildShareText(result);
    expect(text).not.toContain('11, 22, 33');
    expect(text).not.toContain('3, 9, 21');
  });
});

describe('native sharing and clipboard fallback', () => {
  it('uses the native share sheet when available and never copies', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn();
    const outcome = await shareDailyResult(result, {
      navigator: { share, clipboard: { writeText } },
    });

    expect(share).toHaveBeenCalledWith({
      title: 'My Daily Resonance',
      text: buildShareText(result),
      url: SHARE_URL,
    });
    expect(writeText).not.toHaveBeenCalled();
    expect(outcome).toEqual({ method: 'native', status: 'shared' });
  });

  it('does not copy when the visitor cancels the native share sheet', async () => {
    const cancelled = Object.assign(new Error('Share canceled'), {
      name: 'AbortError',
    });
    const share = vi.fn().mockRejectedValue(cancelled);
    const writeText = vi.fn();
    const outcome = await shareDailyResult(result, {
      navigator: { share, clipboard: { writeText } },
    });

    expect(writeText).not.toHaveBeenCalled();
    expect(outcome).toEqual({ method: 'native', status: 'cancelled' });
    expect(isShareCancellation(cancelled)).toBe(true);
  });

  it('falls back to the clipboard when native sharing actually fails', async () => {
    const share = vi.fn().mockRejectedValue(new Error('No share target'));
    const writeText = vi.fn().mockResolvedValue(undefined);
    const outcome = await shareDailyResult(result, {
      navigator: { share, clipboard: { writeText } },
    });

    expect(writeText).toHaveBeenCalledWith(buildShareText(result));
    expect(outcome).toEqual({ method: 'clipboard', status: 'copied' });
  });

  it('uses the clipboard when native sharing is unavailable', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const outcome = await shareDailyResult(result, {
      navigator: { clipboard: { writeText } },
    });

    expect(writeText).toHaveBeenCalledWith(buildShareText(result));
    expect(outcome.status).toBe('copied');
  });

  it('reports failure without throwing when neither path works', async () => {
    await expect(shareDailyResult(result, { navigator: {} })).resolves.toEqual({
      method: 'none',
      status: 'failed',
    });

    const writeText = vi.fn().mockRejectedValue(new Error('Denied'));
    await expect(
      shareDailyResult(result, { navigator: { clipboard: { writeText } } }),
    ).resolves.toEqual({ method: 'clipboard', status: 'failed' });
  });

  it('treats only a genuine cancellation as cancellation', () => {
    expect(isShareCancellation({ name: 'AbortError' })).toBe(true);
    expect(isShareCancellation({ code: 20 })).toBe(false);
    expect(isShareCancellation({ name: 'NotAllowedError' })).toBe(false);
    expect(isShareCancellation(null)).toBe(false);
  });
});

describe('image file sharing', () => {
  const file = new File(
    [new Uint8Array([1, 2, 3])],
    'resonance-card-2026-11-18.png',
    {
      type: 'image/png',
    },
  );

  it('checks canShare safely and only accepts an explicit true', () => {
    expect(canShareImageFile(file, { canShare: () => true })).toBe(true);
    expect(canShareImageFile(file, { canShare: () => false })).toBe(false);
    expect(canShareImageFile(file, { canShare: () => 'yes' })).toBe(false);
    expect(
      canShareImageFile(file, {
        canShare: () => {
          throw new Error('no');
        },
      }),
    ).toBe(false);
    expect(canShareImageFile(file, {})).toBe(false);
    expect(canShareImageFile(null, { canShare: () => true })).toBe(false);
  });

  it('sends the image file with the unchanged title, text and URL', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const canShare = vi.fn(() => true);
    const writeText = vi.fn();
    const outcome = await shareDailyResult(result, {
      imageFile: file,
      navigator: { canShare, share, clipboard: { writeText } },
    });

    expect(canShare).toHaveBeenCalledTimes(1);
    expect(canShare).toHaveBeenCalledWith({ files: [file] });
    expect(share).toHaveBeenCalledWith({
      files: [file],
      title: 'My Daily Resonance',
      text: buildShareText(result),
      url: SHARE_URL,
    });
    expect(writeText).not.toHaveBeenCalled();
    expect(outcome).toEqual({ method: 'native', status: 'shared' });
  });

  it.each([
    ['missing', undefined],
    ['false', () => false],
    [
      'throwing',
      () => {
        throw new Error('unsupported');
      },
    ],
  ])(
    'uses the existing text share when canShare is %s',
    async (_label, canShare) => {
      const share = vi.fn().mockResolvedValue(undefined);
      const writeText = vi.fn();
      const navigatorObject = { share, clipboard: { writeText } };
      if (canShare) navigatorObject.canShare = canShare;
      const outcome = await shareDailyResult(result, {
        imageFile: file,
        navigator: navigatorObject,
      });

      expect(share).toHaveBeenCalledTimes(1);
      expect(share).toHaveBeenCalledWith({
        title: 'My Daily Resonance',
        text: buildShareText(result),
        url: SHARE_URL,
      });
      expect(share.mock.calls[0][0]).not.toHaveProperty('files');
      expect(writeText).not.toHaveBeenCalled();
      expect(outcome).toEqual({ method: 'native', status: 'shared' });
    },
  );

  it('does not copy when an image share is cancelled', async () => {
    const cancelled = Object.assign(new Error('Share canceled'), {
      name: 'AbortError',
    });
    const share = vi.fn().mockRejectedValue(cancelled);
    const writeText = vi.fn();
    const outcome = await shareDailyResult(result, {
      imageFile: file,
      navigator: { canShare: () => true, share, clipboard: { writeText } },
    });

    expect(share).toHaveBeenCalledTimes(1);
    expect(writeText).not.toHaveBeenCalled();
    expect(outcome).toEqual({ method: 'native', status: 'cancelled' });
  });

  it('copies the text when an image share fails for a non-cancellation reason', async () => {
    const share = vi.fn().mockRejectedValue(new Error('No share target'));
    const writeText = vi.fn().mockResolvedValue(undefined);
    const outcome = await shareDailyResult(result, {
      imageFile: file,
      navigator: { canShare: () => true, share, clipboard: { writeText } },
    });

    expect(share).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith(buildShareText(result));
    expect(outcome).toEqual({ method: 'clipboard', status: 'copied' });
  });

  it('reports a truthful failure when image share and clipboard both fail', async () => {
    const share = vi.fn().mockRejectedValue(new Error('No share target'));
    const writeText = vi.fn().mockRejectedValue(new Error('Denied'));
    const outcome = await shareDailyResult(result, {
      imageFile: file,
      navigator: { canShare: () => true, share, clipboard: { writeText } },
    });
    expect(outcome).toEqual({ method: 'clipboard', status: 'failed' });
  });
});

describe('explicit copy and PNG download helpers', () => {
  it('copies the share text and reports each outcome truthfully', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    await expect(
      copyShareText(result, { navigator: { clipboard: { writeText } } }),
    ).resolves.toEqual({ method: 'clipboard', status: 'copied' });
    expect(writeText).toHaveBeenCalledWith(buildShareText(result));

    await expect(
      copyShareText(result, {
        text: 'custom text',
        navigator: { clipboard: { writeText } },
      }),
    ).resolves.toEqual({ method: 'clipboard', status: 'copied' });
    expect(writeText).toHaveBeenLastCalledWith('custom text');

    await expect(copyShareText(result, { navigator: {} })).resolves.toEqual({
      method: 'none',
      status: 'failed',
    });
    await expect(copyShareText(null, { navigator: {} })).resolves.toEqual({
      method: 'none',
      status: 'failed',
    });
    await expect(
      copyShareText(result, {
        navigator: {
          clipboard: {
            writeText: vi.fn().mockRejectedValue(new Error('Denied')),
          },
        },
      }),
    ).resolves.toEqual({ method: 'clipboard', status: 'failed' });
  });

  it('downloads the exact file through an anchor and revokes the object URL', () => {
    const anchor = {
      style: {},
      click: vi.fn(),
      remove: vi.fn(),
    };
    const appendChild = vi.fn();
    const createElement = vi.fn(() => anchor);
    const createObjectURL = vi.fn(() => 'blob:card');
    const revokeObjectURL = vi.fn();
    let scheduled = null;
    const schedule = vi.fn((callback) => {
      scheduled = callback;
      return 1;
    });
    const file = new File(
      [new Uint8Array([1])],
      'resonance-card-2026-11-18.png',
      {
        type: 'image/png',
      },
    );

    const saved = saveShareFile(file, {
      documentObject: { createElement, body: { appendChild } },
      urlObject: { createObjectURL, revokeObjectURL },
      schedule,
    });

    expect(saved).toBe(true);
    expect(createObjectURL).toHaveBeenCalledWith(file);
    expect(createElement).toHaveBeenCalledWith('a');
    expect(anchor.href).toBe('blob:card');
    expect(anchor.download).toBe('resonance-card-2026-11-18.png');
    expect(anchor.rel).toBe('noopener');
    expect(anchor.style.display).toBe('none');
    expect(appendChild).toHaveBeenCalledWith(anchor);
    expect(anchor.click).toHaveBeenCalledTimes(1);
    expect(anchor.remove).toHaveBeenCalledTimes(1);
    expect(schedule).toHaveBeenCalledWith(expect.any(Function), 1000);
    expect(revokeObjectURL).not.toHaveBeenCalled();
    scheduled();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:card');
  });

  it('uses a default filename and reports failures without throwing', () => {
    const anchor = { style: {}, click: vi.fn(), remove: vi.fn() };
    const file = new Blob([new Uint8Array([1])], { type: 'image/png' });
    expect(
      saveShareFile(file, {
        documentObject: {
          createElement: () => anchor,
          body: { appendChild: vi.fn() },
        },
        urlObject: {
          createObjectURL: () => 'blob:x',
          revokeObjectURL: vi.fn(),
        },
        schedule: vi.fn(),
      }),
    ).toBe(true);
    expect(anchor.download).toBe('resonance-card.png');

    expect(saveShareFile(null)).toBe(false);
    expect(
      saveShareFile(file, {
        documentObject: {
          createElement: () => anchor,
          body: { appendChild: vi.fn() },
        },
        urlObject: {},
        schedule: vi.fn(),
      }),
    ).toBe(false);
    expect(
      saveShareFile(file, {
        documentObject: {
          createElement: () => anchor,
          body: { appendChild: vi.fn() },
        },
        urlObject: {
          createObjectURL: () => {
            throw new Error('no');
          },
        },
        schedule: vi.fn(),
      }),
    ).toBe(false);
  });
});
