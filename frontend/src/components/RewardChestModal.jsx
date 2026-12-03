import React, { useEffect, useRef, useState } from 'react';
import { getCardImageUrl } from '../utils/cardImage.js';

import './RewardChestModal.css';

const CHEST_NAMES = {
  Bronze: 'HỘP ĐỒNG',
  Silver: 'HỘP BẠC',
  Gold: 'HỘP VÀNG',
  Epic: 'HỘP SỬ THI',
  Legendary: 'HỘP HUYỀN THOẠI',
  Mythic: 'HỘP THẦN THOẠI',
};

const RewardChestModal = ({ rewards, onClose }) => {
  const [phase, setPhase] = useState('opening');

  const dialogRef = useRef(null);
  const closeButtonRef = useRef(null);

  const cards = rewards.cards || [];
  const gems = Number(rewards.gems || 0);
  const chest = rewards.chest || 'Bronze';

  useEffect(() => {
    const previousFocus = document.activeElement;

    dialogRef.current?.focus();

    return () => {
      previousFocus?.focus();
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPhase('revealed');
    }, 1500);

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (phase === 'revealed') {
      closeButtonRef.current?.focus();
    }
  }, [phase]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      if (phase === 'opening') {
        setPhase('revealed');
      } else {
        onClose();
      }
    }

    if (event.key === 'Tab') {
      event.preventDefault();

      const button = dialogRef.current?.querySelector('button');
      button?.focus();
    }
  };

  return (
    <div
      className="reward-chest-overlay"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >

      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="reward-chest-title"
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className={`
          reward-chest-modal
          chest-${chest.toLowerCase()}
          phase-${phase}
        `}
      >

        <header className="reward-modal-header">

          <span className="reward-modal-eyebrow">
            // REWARD DISTRIBUTION SYSTEM
          </span>

          <h2 id="reward-chest-title">
            {phase === 'opening'
              ? 'ĐANG GIẢI MÃ HỘP QUÀ'
              : 'PHẦN THƯỞNG ĐÃ MỞ KHÓA'}
          </h2>

          <p>{CHEST_NAMES[chest]}</p>

        </header>

        {phase === 'opening' && (
          <div className="reward-opening-stage">

            <div className="reward-energy-ring" />
            <div className="reward-energy-ring ring-secondary" />
            <div className="reward-energy-flash" />

            <div className="reward-opening-chest">

              <div className="achievement-chest-icon">
                <span className="chest-lid" />
                <span className="chest-body" />
                <span className="chest-lock" />
              </div>

            </div>

            <div className="reward-opening-text">
              DECRYPTING REWARD DATA...
            </div>

            <div className="reward-loading-track">
              <div className="reward-loading-fill" />
            </div>

            <button
              type="button"
              className="reward-skip-btn"
              onClick={() => setPhase('revealed')}
            >
              BỎ QUA HIỆU ỨNG
            </button>

          </div>
        )}

        {phase === 'revealed' && (
          <div className="reward-reveal-content">

            <div className="reward-gem-panel">

              <div className="reward-gem-icon">
                ◈
              </div>

              <div className="reward-gem-info">

                <span>GEMS RECEIVED</span>

                <strong>
                  +{gems.toLocaleString('vi-VN')}
                </strong>

              </div>

              <div className="reward-transfer-status">
                TRANSFER COMPLETE
              </div>

            </div>

            <div className="reward-card-heading">

              <h3>// ACQUIRED OPERATORS</h3>

              <span>{cards.length} THẺ</span>

            </div>

            <div className="reward-card-grid">

              {cards.map((card, index) => (
                <article
                  key={`${card.id}-${index}`}
                  className={`
                    reward-character-card
                    reward-rarity-${card.rarity.toLowerCase()}
                  `}
                  style={{
                    animationDelay: `${index * 100}ms`,
                  }}
                >

                  <div className="reward-character-image">

                    <img
                      src={getCardImageUrl(card.image_url)}
                      alt={card.name}
                    />

                    <span className="reward-character-rarity">
                      {card.rarity}
                    </span>

                    <span className="reward-character-count">
                      ×1
                    </span>

                  </div>

                  <div className="reward-character-info">

                    <h4>{card.name}</h4>

                    <p>{card.title}</p>

                    <div className="reward-character-stats">

                      <span>
                        ATK: {card.base_atk}
                      </span>

                      <span>
                        DEF: {card.base_def}
                      </span>

                    </div>

                  </div>

                </article>
              ))}

            </div>

            <div className="reward-success-message">
              ✓ Toàn bộ Gems và thẻ nhân vật đã được
              chuyển vào tài khoản của bạn.
            </div>

            <button
              ref={closeButtonRef}
              type="button"
              className="reward-confirm-btn"
              onClick={onClose}
            >
              XÁC NHẬN PHẦN THƯỞNG
            </button>

          </div>
        )}

      </section>

    </div>
  );
};

export default RewardChestModal;