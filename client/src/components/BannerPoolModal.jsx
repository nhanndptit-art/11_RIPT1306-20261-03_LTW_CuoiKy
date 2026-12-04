// File: frontend/src/components/BannerPoolModal.jsx
import React, { useEffect, useMemo } from 'react';
import { getCardImageUrl } from '../utils/cardImage.js';

const RARITY_GROUPS = [
  { key: 'Legendary', label: 'LEGENDARY (HUYỀN THOẠI)' },
  { key: 'Epic', label: 'EPIC (SỬ THI)' },
  { key: 'Rare', label: 'RARE (HIẾM)' },
  { key: 'Common', label: 'COMMON (THƯỜNG)' },
];

const formatPercent = (value) => `${(Number(value || 0) * 100).toFixed(1)}%`;

const BannerPoolModal = ({ isOpen, banner, onClose }) => {
  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const groupedPool = useMemo(() => {
    const pool = Array.isArray(banner?.pool) ? banner.pool : [];
    return RARITY_GROUPS.map((group) => ({
      ...group,
      cards: pool.filter((card) => card.rarity === group.key),
    })).filter((group) => group.cards.length > 0);
  }, [banner]);

  if (!isOpen || !banner) return null;

  const isBeginner = banner.banner_type === 'BEGINNER';
  const hasRateUp = Number(banner.rate_up_chance) > 0;

  return (
    <div
      className="gacha-history-overlay"
      role="presentation"
      onMouseDown={onClose}
    >
      <section
        className="banner-pool-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="banner-pool-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="history-panel-header">
          <span id="banner-pool-title">
            CHI TIẾT CỔNG &amp; POOL // {banner.name}
          </span>
          <button
            type="button"
            className="history-close-btn"
            onClick={onClose}
            aria-label="Đóng chi tiết pool"
          >
            [ĐÓNG]
          </button>
        </div>

        <div className="pool-modal-body">
          <div className="pool-rules-grid">
            <div className="pool-rule-box">
              <span className="pool-rule-label">CHI PHÍ TRIỆU HỒI</span>
              <strong className="pool-rule-value">
                {banner.cost_per_roll} GEMS / LƯỢT
                {banner.discount_percent > 0 ? ` (-${banner.discount_percent}%)` : ''}
              </strong>
            </div>

            <div className="pool-rule-box">
              <span className="pool-rule-label">BẢO HIỂM HUYỀN THOẠI</span>
              <strong className="pool-rule-value">
                {banner.soft_pity_start > 0
                  ? `SOFT ${banner.soft_pity_start} • HARD ${banner.hard_pity_limit}`
                  : `HARD PITY ${banner.hard_pity_limit} LƯỢT`}
              </strong>
            </div>

            <div className="pool-rule-box">
              <span className="pool-rule-label">CƠ CHẾ RATE-UP</span>
              <strong className="pool-rule-value">
                {isBeginner
                  ? `TỐI ĐA ${banner.max_rolls_per_user} LƯỢT`
                  : hasRateUp
                  ? `${Math.round(banner.rate_up_chance * 100)}/${Math.round(
                      (1 - banner.rate_up_chance) * 100
                    )} • BẢO HIỂM 100%`
                  : 'NGẪU NHIÊN'}
              </strong>
            </div>

            <div className="pool-rule-box">
              <span className="pool-rule-label">BẢO HIỂM EPIC</span>
              <strong className="pool-rule-value">
                MỖI {banner.epic_pity_limit || 10} LƯỢT
              </strong>
            </div>
          </div>

          <div className="pool-rates-row">
            {RARITY_GROUPS.map((group) => (
              <div
                key={group.key}
                className={`pool-rate-pill rarity-${group.key.toLowerCase()}`}
              >
                <span>{group.key}</span>
                <strong>{formatPercent(banner.rates?.[group.key])}</strong>
              </div>
            ))}
          </div>

          {groupedPool.map((group) => (
            <div key={group.key} className="pool-rarity-group">
              <h3 className={`pool-group-title rarity-${group.key.toLowerCase()}`}>
                // {group.label} ({group.cards.length})
              </h3>
              <div className="pool-cards-grid">
                {group.cards.map((card) => {
                  const imgUrl = getCardImageUrl(card.image_url);
                  return (
                    <div
                      key={card.id}
                      className={`pool-card-item rarity-${card.rarity.toLowerCase()} ${
                        card.is_rate_up ? 'is-rate-up' : ''
                      }`}
                    >
                      <div className="pool-card-thumb">
                        {imgUrl ? (
                          <img src={imgUrl} alt={card.name} />
                        ) : (
                          <span>{card.name?.slice(0, 2)}</span>
                        )}
                      </div>
                      <div className="pool-card-info">
                        <div className="pool-card-name-row">
                          <strong>{card.name}</strong>
                          {card.is_rate_up && (
                            <span className="pool-rateup-tag">RATE UP</span>
                          )}
                        </div>
                        <span className="pool-card-meta">
                          {card.element} • ATK {card.base_atk} • DEF {card.base_def}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default BannerPoolModal;