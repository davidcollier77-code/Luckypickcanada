import React from 'react';

interface ResonanceButtonProps {
  onClick: () => void;
  onPointerEnter?: () => void;
  onPointerDown?: () => void;
  onFocus?: () => void;
  /** -1 keeps the control out of the tab order while the arrival breeze runs. */
  tabIndex?: number;
  /** The visible label. The homepage keeps the original phrasing. */
  label?: string;
}

export default function ResonanceButton({
  onClick,
  onPointerEnter,
  onPointerDown,
  onFocus,
  tabIndex,
  label = 'Reveal My Resonance',
}: ResonanceButtonProps) {
  return (
    <button
      onClick={onClick}
      onPointerEnter={onPointerEnter}
      onPointerDown={onPointerDown}
      onFocus={onFocus}
      tabIndex={tabIndex}
      className="gold-3d-btn gold-sheen px-6 py-3 rounded-full font-bold transition-all duration-300 ease-in-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
    >
      <span className="gold-cta-emoji" aria-hidden="true">✨</span>
      {label}
      <span className="gold-sheen__clip" aria-hidden="true" />
    </button>
  );
}
