
import React from 'react';
import './CardItem.css';
import { getCardImageUrl } from '../utils/cardImage.js';
import {
  calculateStat,
  getUpgradeInfo,
  MAX_STAR_LEVEL,
} from '../utils/upgradeRules.js';

const CardItem = ({
  card,
  showQuantity = false,
  pityStampLabel = 'PITY 90 // GUARANTEED',
  showUpgrade = false,
  onUpgrade,
  isUpgrading = false,
}) => {
  const rarityClass = `rarity-${card.rarity.toLowerCase()}`;

  // Mục 9: Lấy thông tin nâng sao
  const {
    starLevel,
    required,
    isSupported,
    isMaxStar,
    canUpgrade,
  } = getUpgradeInfo(card);

  // Tính chỉ số theo cấp sao
  const atk = showUpgrade
    ? calculateStat(card.base_atk, starLevel)
    : card.base_atk;

  const def = showUpgrade
    ? calculateStat(card.base_def, starLevel)
    : card.base_def;

  const handleImageError = (e) => {
    e.target.onerror = null;
    e.target.src = `https://placehold.co/600x800/11131A/00F0FF?text=${encodeURIComponent(
      card.name
    )}`;
  };

  return (
    <article className={`cyber-card ${rarityClass}`}>
      <div className="cyber-card-header">
        <span className="card-rarity-badge">
          {card.rarity.toUpperCase()}
        </span>
        <span className="card-element-tag">
          {card.element}
        </span>
      </div>

      <div className="cyber-card-visual">
        <img
          src={getCardImageUrl(card.image_url)}
          alt={card.name}
          onError={handleImageError}
          loading="lazy"
        />

        {card.is_pity_triggered && (
          <span className="pity-guaranteed-stamp">
            {pityStampLabel}
          </span>
        )}

        {showQuantity && card.quantity > 1 && (
          <span className="card-duplicate-count">
            x{card.quantity}
          </span>
        )}
      </div>

      <div className="cyber-card-body">
        <h3 className="card-character-name">
          {card.name}
        </h3>

        <p className="card-character-title">
          {card.title}
        </p>

        {/* Mục 9: Hiển thị cấp sao */}
        {showUpgrade && (
          <div
            className="card-star-level"
            aria-label={`${starLevel} sao`}
          >
            <span className="card-stars-filled">
              {'★'.repeat(
                Math.max(0, Math.min(starLevel, MAX_STAR_LEVEL))
              )}
            </span>

            <span className="card-stars-empty">
              {'☆'.repeat(
                Math.max(0, MAX_STAR_LEVEL - starLevel)
              )}
            </span>
          </div>
        )}

        <div className="card-stats-row">
          <div className="stat-box">
            <span className="stat-label">ATK</span>
            <span className="stat-val">{atk}</span>
          </div>

          <div className="stat-box">
            <span className="stat-label">DEF</span>
            <span className="stat-val">{def}</span>
          </div>
        </div>

        {/* Mục 9: Nút nâng cấp */}
        {showUpgrade && (
          <button
            type="button"
            data-tutorial={
              isSupported && !isMaxStar
                ? canUpgrade
                  ? 'card-upgrade-ready'
                  : 'card-upgrade-btn'
                : undefined
            }
            className={`card-upgrade-btn ${
              canUpgrade ? 'upgrade-ready' : ''
            }`}
            disabled={
              !isSupported ||
              isMaxStar ||
              isUpgrading
            }
            onClick={() => onUpgrade?.(card)}
          >
            {!isSupported
              ? 'CHƯA HỖ TRỢ'
              : isMaxStar
              ? 'MAX LEVEL'
              : canUpgrade
              ? '▲ NÂNG CẤP'
              : `NGUYÊN LIỆU ${card.quantity}/${required}`}
          </button>
        )}
      </div>
    </article>
  );
};

export default CardItem;
