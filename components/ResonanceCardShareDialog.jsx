'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useFocusTrap } from '../app/lib/focus-trap';
import {
  canShareImageFile,
  decodePreviewImage,
  saveShareFile,
  shareDailyResult,
} from '../app/lib/lucky-meter/share';
import { createResonanceCard } from '../app/lib/lucky-meter/share-card';
import {
  ResonanceCardError,
  describeResonanceCardError,
} from '../app/lib/lucky-meter/share-card-model';

const SLOW_PREPARATION_MS = 15000;
const PREVIEW_DECODE_TIMEOUT_MS = 15000;
const IMAGE_SHARE_FAILED_MESSAGE =
  "Couldn't share the image. Save the PNG or share the text instead.";
const IMAGE_SHARE_UNSUPPORTED_MESSAGE =
  'Image sharing is not supported here. Save the PNG or share the text instead.';

function errorDetail(error) {
  const cause = error?.cause;
  if (cause instanceof Error && cause.message) {
    return `${cause.name || 'Error'}: ${cause.message}`;
  }
  if (typeof cause === 'string' && cause) return cause;
  if (typeof error?.message === 'string' && error.message) return error.message;
  return String(error ?? '');
}

function captureError(error) {
  const code =
    typeof error?.code === 'string' && error.code ? error.code : 'unknown';
  return {
    code,
    stage: typeof error?.stage === 'string' && error.stage ? error.stage : code,
    reason: describeResonanceCardError(error),
    detail: errorDetail(error),
  };
}

/**
 * On-demand Resonance Card preview and sharing dialog.
 *
 * The inner session mounts fresh for each open, so no preview or object URL
 * from a previous open can survive. Generation starts on open, shows a
 * truthful slow status after 15 seconds and is aborted on close or unmount.
 * The preview is always the actual generated PNG, decoded before it is marked
 * ready. Failures keep the dialog actionable with the exact failing stage,
 * Retry and an explicit Share as text action; image sharing never silently
 * falls back to text or clipboard.
 */
export default function ResonanceCardShareDialog({
  open = false,
  result = null,
  openerElement = null,
  onClose,
}) {
  if (!open || !result) return null;
  return (
    <ResonanceCardShareDialogContent
      result={result}
      openerElement={openerElement}
      onClose={onClose}
    />
  );
}

function ResonanceCardShareDialogContent({ result, openerElement, onClose }) {
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState('preparing');
  const [card, setCard] = useState(null);
  const [error, setError] = useState(null);
  const [action, setAction] = useState('idle');
  const [message, setMessage] = useState('');
  const [canShareImage, setCanShareImage] = useState(false);
  const [slow, setSlow] = useState(false);

  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const retryingRef = useRef(false);
  onCloseRef.current = onClose;

  const handleClose = useCallback(() => {
    setMessage('');
    setAction('idle');
    onCloseRef.current?.();
  }, []);

  useFocusTrap({
    active: Boolean(result),
    containerRef: dialogRef,
    initialFocusRef: closeRef,
    returnFocusElement: openerElement,
    onEscape: handleClose,
  });

  useEffect(() => {
    if (!result) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [result]);

  useEffect(() => {
    retryingRef.current = false;
  }, [attempt]);

  useEffect(() => {
    if (!result) return undefined;
    let cancelled = false;
    let objectUrl = null;
    let slowTimer = null;
    const controller = new AbortController();

    setStatus('preparing');
    setCard(null);
    setError(null);
    setAction('idle');
    setMessage('');
    setCanShareImage(false);
    setSlow(false);

    slowTimer = setTimeout(() => {
      if (!cancelled) setSlow(true);
    }, SLOW_PREPARATION_MS);

    async function prepare() {
      try {
        const generated = await createResonanceCard(result, {
          signal: controller.signal,
        });
        if (cancelled || controller.signal.aborted) return;

        let url;
        try {
          url = URL.createObjectURL(generated.file);
          if (typeof url !== 'string' || !url) {
            throw new Error('The browser returned no preview URL.');
          }
        } catch (cause) {
          throw new ResonanceCardError(
            'preview-url-failed',
            'The card preview link could not be created.',
            { cause },
          );
        }
        objectUrl = url;
        await decodePreviewImage(url, {
          signal: controller.signal,
          expectedWidth: generated.width || 1200,
          expectedHeight: generated.height || 1500,
          timeoutMs: PREVIEW_DECODE_TIMEOUT_MS,
          createError: (messageText, cause) =>
            new ResonanceCardError(
              'preview-decode-failed',
              messageText,
              cause !== undefined ? { cause } : undefined,
            ),
        });
        if (cancelled || controller.signal.aborted) return;

        setCard({ ...generated, objectUrl: url });
        setCanShareImage(canShareImageFile(generated.file));
        setStatus('ready');
      } catch (caught) {
        if (cancelled || caught?.name === 'AbortError') return;
        if (objectUrl) {
          try {
            URL.revokeObjectURL(objectUrl);
          } catch {
            // The URL may already be revoked by page teardown.
          }
          objectUrl = null;
        }
        setCard(null);
        setCanShareImage(false);
        setError(captureError(caught));
        setStatus('failed');
      } finally {
        if (slowTimer) {
          clearTimeout(slowTimer);
          slowTimer = null;
        }
      }
    }

    void prepare();

    return () => {
      cancelled = true;
      clearTimeout(slowTimer);
      controller.abort();
      if (objectUrl) {
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {
          // The URL may already be revoked by page teardown.
        }
        objectUrl = null;
      }
    };
  }, [result, attempt]);

  if (typeof document === 'undefined') {
    return null;
  }

  const failed = status === 'failed';
  const ready = status === 'ready' && Boolean(card);
  const preparing = !failed && !ready;
  const busy = action !== 'idle';
  const previewAlt = ready
    ? `${card.model.seasonName} Resonance Card: ${card.model.percentage}% ${card.model.tierLabel}, ${card.model.colour.name}, Lucky Number ${card.model.luckyNumber}. ${card.model.sparkMessage}`
    : '';

  function handleRetry() {
    if (retryingRef.current || status !== 'failed') return;
    retryingRef.current = true;
    setStatus('preparing');
    setCard(null);
    setError(null);
    setAction('idle');
    setMessage('');
    setCanShareImage(false);
    setSlow(false);
    setAttempt((current) => current + 1);
  }

  async function handleShareImage() {
    if (!card || action !== 'idle') return;
    setAction('image');
    setMessage('');
    try {
      const outcome = await shareDailyResult(result, {
        imageFile: card.file,
      });
      if (outcome.status === 'shared') {
        onCloseRef.current?.();
        return;
      }
      if (outcome.status === 'cancelled') return;
      if (outcome.reason === 'unsupported') {
        setCanShareImage(false);
        setMessage(IMAGE_SHARE_UNSUPPORTED_MESSAGE);
        return;
      }
      setMessage(IMAGE_SHARE_FAILED_MESSAGE);
    } catch {
      setMessage(IMAGE_SHARE_FAILED_MESSAGE);
    } finally {
      setAction('idle');
    }
  }

  async function handleShareText() {
    if (action !== 'idle') return;
    setAction('text');
    setMessage('');
    try {
      const outcome = await shareDailyResult(result);
      if (outcome.status === 'shared') {
        onCloseRef.current?.();
        return;
      }
      if (outcome.status === 'cancelled') return;
      if (outcome.status === 'copied') {
        setMessage('Text copied.');
        return;
      }
      setMessage("Couldn't share or copy the text.");
    } catch {
      setMessage("Couldn't share or copy the text.");
    } finally {
      setAction('idle');
    }
  }

  function handleSave() {
    if (!card || action !== 'idle') return;
    setAction('saving');
    setMessage('');
    let saved = false;
    try {
      saved = saveShareFile(card.file);
    } catch {
      saved = false;
    }
    setMessage(
      saved ? `Downloaded ${card.filename}` : "Couldn't save the PNG.",
    );
    setAction('idle');
  }

  const portal = (
    <div
      ref={dialogRef}
      className="resonance-share-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
    >
      <section
        className="resonance-share-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="resonance-share-title"
        aria-describedby="resonance-share-description"
      >
        <header className="resonance-share-header">
          <div>
            <p className="resonance-share-kicker">
              Lucky Meter · Daily Resonance
            </p>
            <h2 id="resonance-share-title" className="resonance-share-title">
              Your Resonance Card
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="resonance-share-close"
            onClick={handleClose}
            aria-label="Close Resonance Card"
          >
            <span aria-hidden="true">×</span>
          </button>
        </header>

        <div className="resonance-share-body">
          <div
            className="resonance-share-preview"
            data-testid="resonance-share-preview"
            aria-busy={preparing ? 'true' : 'false'}
          >
            {failed ? (
              <div
                className="resonance-share-loading resonance-share-error"
                role="alert"
                data-testid="resonance-share-error"
                data-error-code={error?.code || 'unknown'}
                data-error-stage={error?.stage || 'unknown'}
                data-error-detail={error?.detail || ''}
              >
                <p className="resonance-share-error__title">
                  We couldn't prepare the card preview.
                </p>
                <p className="resonance-share-error__reason">
                  {error?.reason || describeResonanceCardError(error)}
                </p>
              </div>
            ) : ready ? (
              <img
                src={card.objectUrl}
                alt={previewAlt}
                width={1200}
                height={1500}
                data-testid="resonance-share-image"
              />
            ) : (
              <div
                className="resonance-share-loading"
                role="status"
                aria-live="polite"
                data-testid="resonance-share-loading"
                data-slow={slow ? 'true' : 'false'}
              >
                <div
                  className="resonance-share-loading__card"
                  aria-hidden="true"
                >
                  <span className="resonance-share-loading__star motion-reduce:animate-none">
                    ✦
                  </span>
                  <span className="resonance-share-loading__line" />
                  <span className="resonance-share-loading__line resonance-share-loading__line--short" />
                </div>
                <p>
                  {slow
                    ? 'Still preparing your Resonance Card…'
                    : 'Preparing your Resonance Card…'}
                </p>
              </div>
            )}
          </div>

          <div className="resonance-share-actions">
            <p
              id="resonance-share-description"
              className="resonance-share-help"
            >
              {failed
                ? 'The card preview is unavailable. Retry, or share your reading as text.'
                : ready
                  ? canShareImage
                    ? 'Share the finished card image, save the PNG, or share the text.'
                    : 'Image sharing is not supported here. Save the PNG or share the text.'
                  : 'Rendering the complete Lucky Meter as a 1200 × 1500 keepsake card.'}
            </p>
            <div className="resonance-share-action-list">
              {failed ? (
                <>
                  <button
                    type="button"
                    className="gold-3d-btn gold-sheen resonance-share-action resonance-share-action--primary"
                    onClick={handleRetry}
                    disabled={busy}
                    data-testid="resonance-share-retry"
                  >
                    <span className="gold-cta-emoji" aria-hidden="true">
                      ✦
                    </span>
                    Retry
                    <span className="gold-sheen__clip" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="resonance-share-action resonance-share-action--secondary"
                    onClick={handleShareText}
                    disabled={busy}
                    data-testid="resonance-share-text"
                  >
                    {action === 'text' ? 'Sharing…' : 'Share as text'}
                  </button>
                </>
              ) : ready ? (
                <>
                  {canShareImage && (
                    <button
                      type="button"
                      className="gold-3d-btn gold-sheen resonance-share-action resonance-share-action--primary"
                      onClick={handleShareImage}
                      disabled={busy}
                      data-testid="resonance-share-primary"
                    >
                      <span className="gold-cta-emoji" aria-hidden="true">
                        ✦
                      </span>
                      {action === 'image' ? 'Sharing…' : 'Share image'}
                      <span className="gold-sheen__clip" aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    className={
                      canShareImage
                        ? 'resonance-share-action resonance-share-action--secondary'
                        : 'gold-3d-btn gold-sheen resonance-share-action resonance-share-action--primary'
                    }
                    onClick={handleSave}
                    disabled={busy}
                    data-testid="resonance-share-save"
                  >
                    {!canShareImage && (
                      <span className="gold-cta-emoji" aria-hidden="true">
                        ✦
                      </span>
                    )}
                    Save PNG
                    {!canShareImage && (
                      <span className="gold-sheen__clip" aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    className="resonance-share-action resonance-share-action--secondary"
                    onClick={handleShareText}
                    disabled={busy}
                    data-testid="resonance-share-text"
                  >
                    {action === 'text' ? 'Sharing…' : 'Share as text'}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="resonance-share-action resonance-share-action--secondary"
                  onClick={handleClose}
                  data-testid="resonance-share-cancel"
                >
                  Cancel
                </button>
              )}
            </div>
            <p
              className="resonance-share-status"
              role="status"
              aria-live="polite"
              data-testid="resonance-share-status"
            >
              {message}
            </p>
          </div>
        </div>
      </section>
    </div>
  );

  return createPortal(portal, document.body);
}
