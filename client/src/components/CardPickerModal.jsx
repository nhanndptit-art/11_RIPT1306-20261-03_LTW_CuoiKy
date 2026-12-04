// File: frontend/src/components/CardPickerModal.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { getCardImageUrl } from '../utils/cardImage';

const ELEMENT_ADVANTAGE = {
  THERMAL: 'KINETIC',
  KINETIC: 'VOLT',
  VOLT: 'CYBER',
  CYBER: 'SONIC',
  SONIC: 'THERMAL',
  PLASMA: 'AETHER',
  AETHER: 'PLASMA',
};

const CardArtPreview = ({ card }) => {
  const imgUrl = getCardImageUrl(card?.image_url);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [imgUrl]);

  const hasImage = Boolean(imgUrl) && !imgError;
  const initials = (card?.name || '??')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  if (hasImage) {
    return (
      <img
        src={imgUrl}
        alt={card.name}
        className="card-art-img"
        loading="lazy"
        onError={() => setImgError(true)}
      />
    );
  }

  return (
    <div className="card-art-fallback" aria-hidden="true">
      <span className="card-fallback-monogram">{initials}</span>
      <span className="card-fallback-tag">CHỜ ẢNH THẺ</span>
    </div>
  );
};

const CardPickerModal = ({
  isOpen,
  slotIndex,
  activeBoss,
  ownedCards,
  squadSlots,
  expeditionCardIds = [],
  isLoadingCards,
  inventoryError,
  onSelectCard,
  onClearSlot,
  onClose,
}) => {
  const [selectedElement, setSelectedElement] = useState('ALL');

  useEffect(() => {
    if (!isOpen) return undefined;
    setSelectedElement('ALL');

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, slotIndex, onClose]);

  const availableElements = useMemo(() => {
    const unique = new Set(ownedCards.map((c) => c.element).filter(Boolean));
    return ['ALL', ...Array.from(unique)];
  }, [ownedCards]);

  const filteredCards = useMemo(() => {
    if (selectedElement === 'ALL') return ownedCards;
    return ownedCards.filter((c) => c.element === selectedElement);
  }, [ownedCards, selectedElement]);

  if (!isOpen || slotIndex === null) return null;

  const currentSlotCardId = squadSlots[slotIndex];

  return (
    <div
      className="card-picker-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Chọn nhân vật cho Ô 0${slotIndex + 1}`}
      onClick={onClose}
    >
      <div className="card-picker-modal" onClick={(e) => e.stopPropagation()}>
        <div className="picker-header">
          <div>
            <span className="picker-kicker">// KHO NHÂN VẬT CHIẾN ĐẤU</span>
            <h3 className="picker-title">
              CHỌN THẺ CHO VỊ TRÍ Ô 0{slotIndex + 1}
              {activeBoss?.mech_element && activeBoss.mech_type !== 'NONE' && (
                <span className="picker-mech-hint">
                  ƯU TIÊN PHÁ KHIÊN: {activeBoss.mech_element}
                </span>
              )}
            </h3>
          </div>

          <div className="picker-header-actions">
            {currentSlotCardId && (
              <button
                type="button"
                className="picker-unequip-btn"
                onClick={() => onClearSlot(slotIndex)}
              >
                GỠ KHỎI Ô 0{slotIndex + 1}
              </button>
            )}
            <button
              type="button"
              className="picker-close-btn"
              onClick={onClose}
              aria-label="Đóng cửa sổ chọn thẻ"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Bộ lọc nhanh theo hệ nguyên tố */}
        <div className="picker-filter-bar">
          {availableElements.map((elem) => (
            <button
              key={elem}
              type="button"
              className={`picker-filter-chip ${selectedElement === elem ? 'active' : ''}`}
              onClick={() => setSelectedElement(elem)}
            >
              {elem === 'ALL' ? `TẤT CẢ (${ownedCards.length})` : elem}
            </button>
          ))}
        </div>

        {/* Lưới hiển thị thẻ bài 3:4 */}
        <div className="picker-body">
          {isLoadingCards && <p className="picker-state-msg" role="status">ĐANG TẢI KHO THẺ...</p>}
          {!isLoadingCards && inventoryError && (
            <p className="picker-state-msg error" role="alert">
              Không thể tải kho thẻ: {inventoryError}
            </p>
          )}
          {!isLoadingCards && !inventoryError && filteredCards.length === 0 && (
            <p className="picker-state-msg">Không có thẻ nhân vật phù hợp với bộ lọc này.</p>
          )}

          {!isLoadingCards && !inventoryError && filteredCards.length > 0 && (
            <div className="picker-grid">
              {filteredCards.map((card) => {
                const assignedIndex = squadSlots.indexOf(card.id);
                const isInCurrentSlot = assignedIndex === slotIndex;
                const isInOtherSlot = assignedIndex !== -1 && !isInCurrentSlot;
                const isOnExpedition = expeditionCardIds.includes(card.id);

                const starLevel = card.star_level || 1;
                const starMult = 1 + (starLevel - 1) * 0.2;
                const displayAtk = Math.round((card.base_atk || 0) * starMult);
                const displayDef = Math.round((card.base_def || 0) * starMult);

                const isMechCounter =
                  activeBoss?.mech_type &&
                  activeBoss.mech_type !== 'NONE' &&
                  Boolean(activeBoss.mech_element) &&
                  (card.element === activeBoss.mech_element || card.element === 'NAN');

                const isElementAdvantage =
                  card.element !== 'NAN' &&
                  activeBoss?.element &&
                  ELEMENT_ADVANTAGE[card.element] === activeBoss.element;

                const rarityClass = `rarity-${(card.rarity || 'common').toLowerCase()}`;

                return (
                  <button
                    key={card.id}
                    type="button"
                    disabled={isInOtherSlot}
                    className={`picker-card ${rarityClass} ${
                      isInCurrentSlot ? 'in-current-slot' : ''
                    } ${isInOtherSlot ? 'in-other-slot' : ''}`}
                    onClick={() => {
                      if (isInCurrentSlot) {
                        onClearSlot(slotIndex);
                      } else if (!isInOtherSlot) {
                        onSelectCard(slotIndex, card.id);
                      }
                    }}
                  >
                    <div className="picker-card-art">
                      <CardArtPreview card={card} />
                      <div className="picker-card-scrim" />

                      <div className="picker-card-top-badges">
                        <span className="card-element-badge">{card.element}</span>
                        <span className="card-star-badge">★{starLevel}</span>
                      </div>

                      <div className="picker-card-tactical-tags">
                        {isMechCounter && <span className="tag-mech">PHÁ KHIÊN</span>}
                        {isElementAdvantage && <span className="tag-adv">KHẮC 1.5x</span>}
                        {isOnExpedition && <span className="tag-exp">VIỄN CHINH</span>}
                      </div>

                      {isInCurrentSlot && (
                        <div className="picker-slot-overlay current">
                          ĐANG Ở Ô 0{slotIndex + 1} • BẤM ĐỂ GỠ
                        </div>
                      )}
                      {isInOtherSlot && (
                        <div className="picker-slot-overlay occupied">
                          ĐÃ VÀO ĐỘI • Ô 0{assignedIndex + 1}
                        </div>
                      )}
                    </div>

                    <div className="picker-card-info">
                      <span className="picker-card-rarity">{card.rarity || 'UNIT'}</span>
                      <span className="picker-card-name" title={card.name}>
                        {card.name}
                      </span>
                      <div className="picker-card-stats">
                        <span className="stat-atk">ATK {displayAtk}</span>
                        <span className="stat-def">DEF {displayDef}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CardPickerModal;
