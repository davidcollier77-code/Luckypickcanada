'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useFocusTrap } from '../app/lib/focus-trap';
import {
  canShareImageFile,
  copyShareText,
  saveShareFile,
  shareDailyResult,
} from '../app/lib/lucky-meter/share';
import { createResonanceCard } from '../app/lib/lucky-meter/share-card';

/**
 * On-demand Resonance Card preview and sharing dialog.
 *
 * Generation starts only when the dialog opens and is aborted on close or
 * unmount. The preview is always the actual generated PNG. If generation is
 * unavailable or fails, the parent closes the dialog and runs the existing
 * text-share flow.
 */
export default function ResonanceCardShareDialog({
  open = false,
  result = null,
  openerElement = null,
  onClose,
  onFallback,
}) {
  const [status, setStatus] = useState('preparing');
  const [card, setCard] = useState(null);
  const [action, setAction] = useState('idle');
  const [message, setMessage] = useState('');
  const [canShareImage, setCanShareImage] = useState(false);

  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const onFallbackRef = useRef(onFallback);
  onCloseRef.current = onClose;
  onFallbackRef.current = onFallback;

  const handleClose = useCallback(() => {
    setMessage('');
    setAction('idle');
    onCloseRef.current?.();
  }, []);

  useFocusTrap({
    active: open && Boolean(result) && status !== 'failed',
    containerRef: dialogRef,
    initialFocusRef: closeRef,
    returnFocusElement: openerElement,
    onEscape: handleClose,
  });

  useEffect(() => {
    if (!open || !result) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open, result]);

  useEffect(() => {
    if (!open || !result) return undefined;
    let cancelled = false;
    let objectUrl = null;
    const controller = new AbortController();

    setStatus('preparing');
    setCard(null);
    setAction('idle');
    setMessage('');
    setCanShareImage(false);

    createResonanceCard(result, { signal: controller.signal })
      .then((generated) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(generated.file);
        setCard({ ...generated, objectUrl });
        setCanShareImage(canShareImageFile(generated.file));
        setStatus('ready');
      })
      .catch((error) => {
        if (cancelled || error?.name === 'AbortError') return;
        setStatus('failed');
        setCard(null);
        onFallbackRef.current?.();
      });

    return () => {
      cancelled = true;
      controller.abort();
      if (objectUrl) {
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {
          // The URL may already be revoked by page teardown.
        }
      }
    };
  }, [open, result]);

  if (
    !open ||
    !result ||
    typeof document === 'undefined' ||
    status === 'failed'
  ) {
    return null;
  }

  const ready = status === 'ready' && Boolean(card);
  const busy = action !== 'idle';
  const primaryLabel = ready
    ? canShareImage
      ? 'Share image'
      : 'Share as text'
    : 'Preparing card…';
  const previewAlt = ready
    ? `${card.model.seasonName} Resonance Card: ${card.model.percentage}% ${card.model.tierLabel}, ${card.model.colour.name} (#${card.model.colour.hex.replace('#', '')}), Lucky Number ${card.model.luckyNumber}. ${card.model.sparkMessage}`
    : '';

  async function handlePrimary() {
    if (!card || action !== 'idle') return;
    setAction('sharing');
    setMessage('');
    try {
      if (canShareImage) {
        const outcome = await shareDailyResult(result, {
          imageFile: card.file,
        });
        if (outcome.status === 'shared') {
          onCloseRef.current?.();
          return;
        }
        if (outcome.status === 'cancelled') return;
        if (outcome.status === 'copied') {
          setMessage('Image sharing unavailable — text copied instead.');
          return;
        }
        setMessage("Couldn't share. Save the PNG or copy the text.");
      } else {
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
      }
    } catch {
      setMessage("Couldn't share. Save the PNG or copy the text.");
    } finally {
      setAction('idle');
    }
  }

  function handleSave() {
    if (!card || action !== 'idle') return;
    setAction('saving');
    const saved = saveShareFile(card.file);
    setMessage(
      saved ? `Downloaded ${card.filename}` : "Couldn't save the PNG.",
    );
    setAction('idle');
  }

  async function handleCopy() {
    if (!card || action !== 'idle') return;
    setAction('copying');
    setMessage('');
    try {
      const outcome = await copyShareText(result);
      setMessage(
        outcome.status === 'copied' ? 'Text copied.' : "Couldn't copy text.",
      );
    } catch {
      setMessage("Couldn't copy text.");
    } finally {
      setAction('idle');
    }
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
            aria-busy={ready ? 'false' : 'true'}
          >
            {ready ? (
              <img
                src={card.objectUrl}
                alt={previewAlt}
                width={1200}
                height={1500}
                data-testid="resonance-share-image"
              />
            ) : (
              <div className="resonance-share-loading" role="status">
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
                <p>Preparing your Resonance Card…</p>
              </div>
            )}
          </div>

          <div className="resonance-share-actions">
            <p
              id="resonance-share-description"
              className="resonance-share-help"
            >
              {ready
                ? canShareImage
                  ? 'Share the finished card image, save the PNG, or copy the text.'
                  : 'Image sharing is not supported here. Share the text, save the PNG, or copy the text.'
                : 'Rendering the complete Lucky Meter as a 1200 × 1500 keepsake card.'}
            </p>
            <div className="resonance-share-action-list">
              <button
                type="button"
                className="gold-3d-btn gold-sheen resonance-share-action resonance-share-action--primary"
                onClick={handlePrimary}
                disabled={!ready || busy}
                data-testid="resonance-share-primary"
              >
                <span className="gold-cta-emoji" aria-hidden="true">
                  ✦
                </span>
                {primaryLabel}
                <span className="gold-sheen__clip" aria-hidden="true" />
              </button>
              <button
                type="button"
                className="resonance-share-action resonance-share-action--secondary"
                onClick={handleSave}
                disabled={!ready || busy}
                data-testid="resonance-share-save"
              >
                Save PNG
              </button>
              <button
                type="button"
                className="resonance-share-action resonance-share-action--secondary"
                onClick={handleCopy}
                disabled={!ready || busy}
                data-testid="resonance-share-copy"
              >
                {action === 'copying' ? 'Copying…' : 'Copy text'}
              </button>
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
