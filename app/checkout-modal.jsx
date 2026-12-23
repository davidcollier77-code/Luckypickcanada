'use client';

import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useFocusTrap } from './lib/focus-trap';
import { useDocumentScrollLock } from './lib/scroll-lock';

const COPY = {
  lucky_reveal: {
    title: 'Lucky Reveal',
    description: 'Choose 6 Pick or 7 Pick, then choose how you receive your reveal.',
  },
  lucky_pick: {
    title: 'Lucky Reveal',
    description: 'Your complete reveal appears on the website: 6 Pick or 7 Pick numbers, lucky color, and lucky day. No email delivery is included.',
  },
  gift_package: {
    title: 'Lucky Reveal Gift Edition',
    description: 'The exact same reveal on the website, plus delivered by email to your recipient with an optional personal message.',
  },
  tip: {
    title: 'Leave a tip',
    description: 'Thank you so much for your support! Your generosity keeps the magic alive. Suggested CAD $5.00 — enter any amount you like in Canadian dollars to continue to the secure checkout.',
  },
};

/**
 * The two delivery choices offered by the unified Lucky Reveal popup. The
 * `value` is the existing checkout type, so the paid form keeps posting the
 * same `checkoutType` that `/api/checkout` already handles. Prices are display
 * copy only; the charged amount stays in the server route.
 */
const DELIVERY_OPTIONS = [
  {
    value: 'lucky_pick',
    label: 'Personal Reveal — CAD $1.00',
    note: 'Your reveal appears on the website. No gift recipient details, no email delivery.',
  },
  {
    value: 'gift_package',
    label: 'Gift Reveal — CAD $1.99',
    note: 'The same reveal, delivered by email to your recipient with an optional personal message.',
  },
];

export default function CheckoutModal({ type, onClose, openerElement = null }) {
  const [luckyPickGame, setLuckyPickGame] = useState('6');
  const [deliveryType, setDeliveryType] = useState('lucky_pick');
  const [isSubmitting, setIsSubmitting] = useState(false);
  // The homepage hero is a sibling of `.lucky-site-shell`, whose `isolation:
  // isolate` and `overflow: hidden` trap the fixed overlay below the hero's
  // z-10 layer. Portaling the modal to `document.body` puts it in the root
  // stacking context so its z-31 backdrop sits above the header at every
  // viewport, matching the paid reveal popup.
  const [portalMounted, setPortalMounted] = useState(false);
  const dialogRef = useRef(null);
  const copy = COPY[type];
  const isModalOpen = Boolean(copy) && portalMounted;

  // The dialog owns the keyboard while it is open: focus starts on the close
  // control, Tab cannot reach the page behind it, Escape closes it, and the
  // control that opened it receives focus again on close. The homepage passes
  // that control from the click, before the lazy modal mounts and before Tab
  // can move focus.
  useFocusTrap({
    active: isModalOpen,
    containerRef: dialogRef,
    returnFocusElement: openerElement,
    onEscape: onClose,
  });

  // Both homepage modals use the shared background scroll lock, so the page
  // behind the dialog stays in place through wheel, keyboard and touch input.
  useDocumentScrollLock(isModalOpen);

  useEffect(() => {
    setPortalMounted(true);
  }, []);

  // The unified popup resolves its delivery choice into the existing checkout
  // type; the direct Lucky Pick, Gift and Tip flows keep their own type.
  const isUnified = type === 'lucky_reveal';
  const checkoutType = isUnified ? deliveryType : type;
  const isRevealFlow = checkoutType === 'lucky_pick' || checkoutType === 'gift_package';
  const chosenDelivery = DELIVERY_OPTIONS.find((option) => option.value === checkoutType);

  useEffect(() => {
    const handlePageShow = (e) => {
      if (e.persisted) {
        setIsSubmitting(false);
      }
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);

  if (!copy || !portalMounted) {
    return null;
  }

  /**
   * Guards against duplicate paid submissions only. The form always posts to
   * /api/checkout exactly as before.
   *
   * @param {import('react').FormEvent<HTMLFormElement>} event The submit event.
   */
  function requestRevealAccess(event) {
    if (isSubmitting) {
      event.preventDefault();
      return;
    }
    setIsSubmitting(true);
    // Reset the submit guard after a fixed delay; the callback is a static function reference, not user data.
    const resetSubmitting = () => setIsSubmitting(false);
    setTimeout(resetSubmitting, 8000);
  }

  return createPortal(
    <div className="checkout-modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section ref={dialogRef} className={`checkout-modal checkout-modal-${type}`} role="dialog" aria-modal="true" aria-labelledby="checkout-modal-title" onMouseDown={(event) => event.stopPropagation()}>
        <button type="button" className="checkout-modal-close focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400" onClick={onClose} aria-label="Close checkout options">×</button>
        <p className="homepage-offer-kicker">Lucky Pick Canada</p>
        <h2 id="checkout-modal-title">{copy.title}</h2>
        <p>{copy.description}</p>
        <form action="/api/checkout" method="post" className="checkout-modal-form" onSubmit={requestRevealAccess}>
          <input type="hidden" name="checkoutType" value={checkoutType} />
          {isRevealFlow && (
            <fieldset>
              <legend>Choose your game</legend>
              <label><input type="radio" name="luckyPickGame" value="6" checked={luckyPickGame === '6'} onChange={() => setLuckyPickGame('6')} /> 6 Pick</label>
              <label><input type="radio" name="luckyPickGame" value="7" checked={luckyPickGame === '7'} onChange={() => setLuckyPickGame('7')} /> 7 Pick</label>
            </fieldset>
          )}
          {isUnified && (
            <fieldset className="checkout-delivery-fieldset">
              <legend>Choose how you receive it</legend>
              {DELIVERY_OPTIONS.map((option) => (
                <label key={option.value} className={`checkout-delivery-option${checkoutType === option.value ? ' is-selected' : ''}`}>
                  <span className="checkout-delivery-choice">
                    <input type="radio" name="deliveryType" value={option.value} checked={checkoutType === option.value} onChange={() => setDeliveryType(option.value)} />
                    <span>{option.label}</span>
                  </span>
                  <span className="checkout-delivery-note">{option.note}</span>
                </label>
              ))}
            </fieldset>
          )}
          {checkoutType === 'gift_package' && (
            <>
              <label><span className="inline-flex items-center gap-1">Recipient name<span aria-hidden="true" className="text-red-500">*</span></span><input name="recipientName" required maxLength="80" autoComplete="name" /></label>
              <label><span className="inline-flex items-center gap-1">Recipient email<span aria-hidden="true" className="text-red-500">*</span></span><input name="recipientEmail" type="email" required maxLength="120" autoComplete="email" /></label>
              <label><span className="inline-flex items-center gap-1">Your name<span className="text-gray-400 font-normal text-[0.85em]">(optional)</span></span><input name="senderName" maxLength="80" autoComplete="name" /></label>
              <label><span className="inline-flex items-center gap-1">Personal message<span className="text-gray-400 font-normal text-[0.85em]">(optional)</span></span><textarea name="giftMessage" maxLength="500" rows="3" /></label>
            </>
          )}
          {type === 'tip' && <label><span className="inline-flex items-center gap-1">Tip amount (CAD)<span aria-hidden="true" className="text-red-500">*</span></span><input name="tipAmount" type="number" min="0.50" step="0.01" inputMode="decimal" required placeholder="5.00" /></label>}
          {isRevealFlow && chosenDelivery && (
            <p className="checkout-modal-summary" aria-live="polite">Selected: <strong>{chosenDelivery.label}</strong></p>
          )}
          <button type="submit" disabled={isSubmitting} className="gold-3d-btn checkout-modal-submit focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"><span className="gold-cta-emoji" aria-hidden="true">🔒</span>{isSubmitting ? 'Please wait...' : 'Continue to secure checkout'}</button>
        </form>
      </section>
    </div>,
    document.body,
  );
}
