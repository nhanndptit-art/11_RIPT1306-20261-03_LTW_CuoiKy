import React, { useEffect, useRef } from 'react';
import './GachaAnimationOverlay.css';

const GachaAnimationOverlay = ({ isOpen, phase, highestRarity, onComplete }) => {
  const onCompleteRef = useRef(onComplete);
  const completionRef = useRef(false);
  const dialogRef = useRef(null);
  const skipButtonRef = useRef(null);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && phase === 'reveal') {
      skipButtonRef.current?.focus();
    }
  }, [isOpen, phase]);

  useEffect(() => {
    if (!isOpen || phase !== 'reveal') return undefined;

    completionRef.current = false;
    const timeoutId = window.setTimeout(() => {
      if (completionRef.current) return;
      completionRef.current = true;
      onCompleteRef.current();
    }, 2200);

    return () => window.clearTimeout(timeoutId);
  }, [isOpen, phase]);

  const handleSkip = () => {
    if (phase !== 'reveal' || completionRef.current) return;
    completionRef.current = true;
    onCompleteRef.current();
  };

  const handleKeyDown = (event) => {
    if (event.key !== 'Tab') {
      if (event.key === 'Escape' && phase === 'reveal') {
        event.preventDefault();
        handleSkip();
      }
      return;
    }

    if (phase !== 'reveal' || !skipButtonRef.current) {
      event.preventDefault();
      dialogRef.current?.focus();
      return;
    }

    event.preventDefault();
    skipButtonRef.current.focus();
  };

  if (!isOpen || phase === 'idle') return null;

  const isLegendary = highestRarity === 'Legendary';
  const rarityClass = `rarity-${String(highestRarity || 'Common').toLowerCase()}`;

  return (
    <div
      ref={dialogRef}
      className={`gacha-animation-overlay ${rarityClass} is-${phase}${isLegendary ? ' is-legendary' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={phase === 'charging' ? 'Đang triệu hồi thẻ' : 'Đang hé lộ kết quả triệu hồi'}
      aria-busy={phase === 'charging'}
      tabIndex={-1}
      onKeyDown={handleKeyDown}
    >
      <div className="gacha-overlay-grid" aria-hidden="true" />
      <div className="gacha-overlay-scanlines" aria-hidden="true" />
      {phase === 'reveal' && (
        <button
          ref={skipButtonRef}
          type="button"
          className="gacha-overlay-skip"
          onClick={handleSkip}
        >
          SKIP &gt;&gt;
        </button>
      )}

      <div className="gacha-animation-content">
        <div className="gacha-portal" aria-hidden="true">
          <div className="gacha-portal-flare" />
          <div className="gacha-portal-ring gacha-portal-ring-outer" />
          <div className="gacha-portal-ring gacha-portal-ring-inner" />
          <div className="gacha-core-card">
            <span className="gacha-core-mark">?</span>
            <span className="gacha-core-lock">DATA SEALED</span>
          </div>
        </div>

        <p className="gacha-animation-status" aria-live="polite">
          {phase === 'charging'
            ? 'INITIALIZING NEURAL LINK...'
            : isLegendary
              ? 'WARNING: ANOMALY DETECTED // LEGENDARY SIGNAL!'
              : 'SIGNAL DECRYPTED // SYNCHRONIZING RESULTS...'}
        </p>
        <span className="gacha-animation-substatus" aria-hidden="true">
          {phase === 'charging'
            ? 'DECRYPTING DATA STREAM...'
            : `RARITY SIGNAL // ${highestRarity.toUpperCase()}`}
        </span>
      </div>

      {phase === 'reveal' && isLegendary && (
        <div className="gacha-overlay-white-flash" aria-hidden="true" />
      )}
    </div>
  );
};

export default GachaAnimationOverlay;
