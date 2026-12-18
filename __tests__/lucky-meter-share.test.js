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
  decodePreviewImage,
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

  it('checks native share and canShare safely and only accepts an explicit true', () => {
    const share = () => Promise.resolve();
    expect(canShareImageFile(file, { share, canShare: () => true })).toBe(true);
    expect(canShareImageFile(file, { canShare: () => true })).toBe(false);
    expect(canShareImageFile(file, { share, canShare: () => false })).toBe(
      false,
    );
    expect(canShareImageFile(file, { share, canShare: () => 'yes' })).toBe(
      false,
    );
    expect(
      canShareImageFile(file, {
        share,
        canShare: () => {
          throw new Error('no');
        },
      }),
    ).toBe(false);
    expect(canShareImageFile(file, { share })).toBe(false);
    expect(canShareImageFile(file, {})).toBe(false);
    expect(canShareImageFile(null, { share, canShare: () => true })).toBe(
      false,
    );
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
    ['non-boolean truthy', () => 'yes'],
    [
      'throwing',
      () => {
        throw new Error('unsupported');
      },
    ],
  ])(
    'does not fall back to text or clipboard when canShare is %s for an image',
    async (_label, canShare) => {
      const share = vi.fn().mockResolvedValue(undefined);
      const writeText = vi.fn();
      const navigatorObject = { share, clipboard: { writeText } };
      if (canShare) navigatorObject.canShare = canShare;
      const outcome = await shareDailyResult(result, {
        imageFile: file,
        navigator: navigatorObject,
      });

      expect(share).not.toHaveBeenCalled();
      expect(writeText).not.toHaveBeenCalled();
      expect(outcome).toEqual({
        method: 'none',
        status: 'failed',
        reason: 'unsupported',
      });
    },
  );

  it('reports unsupported image sharing when share is missing even if canShare accepts', async () => {
    const writeText = vi.fn();
    const outcome = await shareDailyResult(result, {
      imageFile: file,
      navigator: { canShare: () => true, clipboard: { writeText } },
    });
    expect(writeText).not.toHaveBeenCalled();
    expect(outcome).toEqual({
      method: 'none',
      status: 'failed',
      reason: 'unsupported',
    });
  });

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

  it('reports a non-cancellation image failure without copying or sharing text', async () => {
    const failure = new Error('No share target');
    const share = vi.fn().mockRejectedValue(failure);
    const writeText = vi.fn().mockResolvedValue(undefined);
    const outcome = await shareDailyResult(result, {
      imageFile: file,
      navigator: { canShare: () => true, share, clipboard: { writeText } },
    });

    expect(share).toHaveBeenCalledTimes(1);
    expect(share.mock.calls[0][0].files).toEqual([file]);
    expect(writeText).not.toHaveBeenCalled();
    expect(outcome).toMatchObject({
      method: 'native',
      status: 'failed',
      reason: 'share-failed',
      error: failure,
    });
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

describe('preview image decoding', () => {
  function createImage({ decode, width = 1200, height = 1500 } = {}) {
    return class MockImage {
      constructor() {
        this.onload = null;
        this.onerror = null;
        this.decoding = 'auto';
        this.width = width;
        this.height = height;
      }
      set src(value) {
        this._src = value;
      }
      get src() {
        return this._src;
      }
      decode() {
        if (decode) return decode(this);
        return Promise.resolve();
      }
    };
  }

  it('decodes a 1200 × 1500 preview URL and removes its handlers', async () => {
    const ImageCtor = createImage();
    let instance = null;
    class TrackingImage extends ImageCtor {
      constructor() {
        super();
        instance = this;
      }
    }
    const decoded = await decodePreviewImage('blob:card', {
      ImageCtor: TrackingImage,
      expectedWidth: 1200,
      expectedHeight: 1500,
    });
    expect(decoded).toMatchObject({ width: 1200, height: 1500 });
    expect(decoded.image).toBe(instance);
    expect(instance.decoding).toBe('async');
    expect(instance.src).toBe('blob:card');
    expect(instance.onload).toBeNull();
    expect(instance.onerror).toBeNull();
  });

  it('falls back to load/error events when decode() is unavailable', async () => {
    class LoadImage {
      constructor() {
        this.naturalWidth = 1200;
        this.naturalHeight = 1500;
      }
      set src(value) {
        this._src = value;
        queueMicrotask(() => this.onload?.());
      }
      get src() {
        return this._src;
      }
    }
    await expect(
      decodePreviewImage('blob:card', { ImageCtor: LoadImage }),
    ).resolves.toMatchObject({ width: 1200, height: 1500 });

    class ErrorImage {
      set src(value) {
        this._src = value;
        queueMicrotask(() => this.onerror?.());
      }
    }
    await expect(
      decodePreviewImage('blob:card', { ImageCtor: ErrorImage }),
    ).rejects.toThrow('could not be decoded from its URL');
  });

  it('waits for decode() even when load fires first and rejects a late decode failure', async () => {
    let rejectDecode;
    class LoadThenDecodeImage {
      constructor() {
        this.naturalWidth = 1200;
        this.naturalHeight = 1500;
      }
      set src(value) {
        this._src = value;
        queueMicrotask(() => this.onload?.());
      }
      get src() {
        return this._src;
      }
      decode() {
        return new Promise((resolve, reject) => {
          rejectDecode = reject;
        });
      }
    }

    const pending = decodePreviewImage('blob:card', {
      ImageCtor: LoadThenDecodeImage,
      expectedWidth: 1200,
      expectedHeight: 1500,
    });
    let settled = false;
    pending.then(
      () => {
        settled = true;
      },
      () => {
        settled = true;
      },
    );
    await Promise.resolve();
    await Promise.resolve();
    expect(settled).toBe(false);

    rejectDecode(new Error('decode failed after load'));
    await expect(pending).rejects.toThrow('could not be decoded from its URL');
    expect(settled).toBe(true);
  });

  it('resolves only after decode() succeeds even when load fires first', async () => {
    let resolveDecode;
    class LoadThenDecodeImage {
      constructor() {
        this.naturalWidth = 1200;
        this.naturalHeight = 1500;
      }
      set src(value) {
        this._src = value;
        queueMicrotask(() => this.onload?.());
      }
      get src() {
        return this._src;
      }
      decode() {
        return new Promise((resolve) => {
          resolveDecode = resolve;
        });
      }
    }

    const pending = decodePreviewImage('blob:card', {
      ImageCtor: LoadThenDecodeImage,
      expectedWidth: 1200,
      expectedHeight: 1500,
    });
    let settled = false;
    pending.then(() => {
      settled = true;
    });
    await Promise.resolve();
    await Promise.resolve();
    expect(settled).toBe(false);

    resolveDecode();
    await expect(pending).resolves.toMatchObject({ width: 1200, height: 1500 });
    expect(settled).toBe(true);
  });

  it('rejects when decode fails, dimensions differ or the image is unavailable', async () => {
    const failure = new Error('bad png');
    const customErrors = [];
    await expect(
      decodePreviewImage('blob:card', {
        ImageCtor: createImage({ decode: () => Promise.reject(failure) }),
        createError: (message, cause) => {
          const error = Object.assign(new Error(message), {
            code: 'preview-decode-failed',
          });
          error.cause = cause;
          customErrors.push(error);
          return error;
        },
      }),
    ).rejects.toMatchObject({
      code: 'preview-decode-failed',
      message: 'The preview image could not be decoded from its URL.',
    });
    expect(customErrors[0].cause).toBe(failure);

    await expect(
      decodePreviewImage('blob:card', {
        ImageCtor: createImage({ width: 600, height: 1500 }),
        expectedWidth: 1200,
      }),
    ).rejects.toThrow('unexpected width of 600px');
    await expect(
      decodePreviewImage('blob:card', {
        ImageCtor: createImage({ width: 1200, height: 900 }),
        expectedHeight: 1500,
      }),
    ).rejects.toThrow('unexpected height of 900px');
    await expect(
      decodePreviewImage('blob:card', { ImageCtor: null }),
    ).rejects.toThrow('decoding is unavailable');
    await expect(
      decodePreviewImage('', { ImageCtor: createImage() }),
    ).rejects.toThrow('No card preview URL');
  });

  it('rejects with a timeout when the preview never decodes', async () => {
    await expect(
      decodePreviewImage('blob:card', {
        ImageCtor: createImage({ decode: () => new Promise(() => {}) }),
        timeoutMs: 10,
      }),
    ).rejects.toThrow('did not decode in time');
  });

  it('rejects with AbortError before and during decoding and cleans up', async () => {
    const aborted = new AbortController();
    aborted.abort();
    await expect(
      decodePreviewImage('blob:card', {
        ImageCtor: createImage(),
        signal: aborted.signal,
      }),
    ).rejects.toMatchObject({ name: 'AbortError' });

    const controller = new AbortController();
    let instance = null;
    class PendingImage extends createImage() {
      constructor() {
        super();
        instance = this;
      }
      decode() {
        return new Promise(() => {});
      }
    }
    const pending = decodePreviewImage('blob:card', {
      ImageCtor: PendingImage,
      signal: controller.signal,
      timeoutMs: 60000,
    });
    expect(instance).not.toBeNull();
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(instance.onload).toBeNull();
    expect(instance.onerror).toBeNull();
  });
});
