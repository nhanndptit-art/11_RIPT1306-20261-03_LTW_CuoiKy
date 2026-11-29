// File: frontend/src/components/SquadBuilder.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useSquadProjection } from '../hooks/useSquadProjection';
import {
  battleBossThunk,
  startExpeditionThunk,
  clearExpeditionError,
} from '../store/bossSlice';
import { getCardImageUrl } from '../utils/cardImage';
import CardPickerModal from './CardPickerModal';
import ExpeditionModal from './ExpeditionModal';

const SquadSlotCard = ({ slotIndex, card, onOpenPicker, onQuickRemove }) => {
  const imgUrl = getCardImageUrl(card?.image_url);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [imgUrl, card?.id]);

  if (!card) {
    return (
      <button
        type="button"
        className="slot-item slot-empty"
        onClick={() => onOpenPicker(slotIndex)}
      >
        <span className="slot-index-tag">Ô 0{slotIndex + 1}</span>
        <span className="slot-plus-icon">+</span>
        <span className="slot-empty-label">CHỌN THẺ BÀI</span>
      </button>
    );
  }

  const hasImage = Boolean(imgUrl) && !imgError;
  const starLevel = card.star_level || 1;
  const starMult = 1 + (starLevel - 1) * 0.2;
  const displayAtk = Math.round((card.base_atk || 0) * starMult);
  const displayDef = Math.round((card.base_def || 0) * starMult);
  const rarityClass = `rarity-${(card.rarity || 'common').toLowerCase()}`;
  const initials = (card.name || '??')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  return (
    <div
      role="button"
      tabIndex={0}
      className={`slot-item slot-filled ${rarityClass}`}
      onClick={() => onOpenPicker(slotIndex)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenPicker(slotIndex);
        }
      }}
    >
      <div className="slot-art-layer">
        {hasImage ? (
          <img
            src={imgUrl}
            alt={card.name}
            className="slot-art-img"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="slot-art-fallback" aria-hidden="true">
            <span className="slot-fallback-monogram">{initials}</span>
            <span className="slot-fallback-hint">KHUNG ẢNH 3:4</span>
          </div>
        )}
        <div className="slot-art-scrim" />
      </div>

      <div className="slot-top-bar">
        <span className="slot-element-chip">{card.element}</span>
        <button
          type="button"
          className="slot-remove-btn"
          title="Gỡ khỏi đội hình"
          aria-label={`Gỡ ${card.name} khỏi Ô 0${slotIndex + 1}`}
          onClick={(e) => {
            e.stopPropagation();
            onQuickRemove(slotIndex);
          }}
        >
          ✕
        </button>
      </div>

      <div className="slot-bottom-info">
        <span className="slot-star-line">
          {card.rarity || 'UNIT'} • ★{starLevel}
        </span>
        <span className="slot-name" title={card.name}>
          {card.name}
        </span>
        <div className="slot-mini-stats">
          <span>ATK {displayAtk}</span>
          <span>DEF {displayDef}</span>
        </div>
      </div>
    </div>
  );
};

const SquadBuilder = ({ activeBoss, ownedCards, isLoadingCards, inventoryError }) => {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const {
    isBattling,
    expedition,
    expeditionSecondsPerRun,
    isExpeditionLoading,
    expeditionError,
  } = useSelector((state) => state.boss);

  const [squadSlots, setSquadSlots] = useState([null, null, null, null]);
  const [activeSlotIndex, setActiveSlotIndex] = useState(null);
  const [isExpeditionModalOpen, setIsExpeditionModalOpen] = useState(false);

  // Chỉ reset đội hình và đóng modal khi chuyển sang tầng Boss khác
  useEffect(() => {
    setSquadSlots([null, null, null, null]);
    setActiveSlotIndex(null);
    setIsExpeditionModalOpen(false);
  }, [activeBoss?.floor_number]);

  const safeOwnedCards = Array.isArray(ownedCards) ? ownedCards : [];

  const cardMap = useMemo(() => {
    const map = new Map();
    safeOwnedCards.forEach((card) => map.set(card.id, card));
    return map;
  }, [safeOwnedCards]);

  const selectedCardIds = useMemo(
    () => squadSlots.filter((id) => id !== null && cardMap.has(id)),
    [squadSlots, cardMap]
  );

  const selectedCards = useMemo(
    () => selectedCardIds.map((id) => cardMap.get(id)),
    [selectedCardIds, cardMap]
  );

  const projection = useSquadProjection(selectedCards, activeBoss);
  const displayReqAtk = projection.reqAtk ?? activeBoss.req_atk;
  const displayReqDef = projection.reqDef ?? activeBoss.req_def;

  const activeUserExpedition =
    expedition && (!expedition.userId || expedition.userId === user?.id)
      ? expedition
      : null;

  const isCurrentFloorOnExpedition =
    Boolean(activeUserExpedition) &&
    activeUserExpedition.floorNumber === activeBoss.floor_number;

  const handleSelectCard = (slotIdx, cardId) => {
    setSquadSlots((prev) => {
      const next = [...prev];
      next[slotIdx] = cardId;
      return next;
    });
    setActiveSlotIndex(null);
  };

  const handleClearSlot = (slotIdx) => {
    setSquadSlots((prev) => {
      const next = [...prev];
      next[slotIdx] = null;
      return next;
    });
    setActiveSlotIndex(null);
  };

  const handleClearAll = () => {
    setSquadSlots([null, null, null, null]);
  };

  const handleBattle = () => {
    if (selectedCardIds.length === 0) return;
    dispatch(
      battleBossThunk({
        userId: user.id,
        floorNumber: activeBoss.floor_number,
        cardIds: selectedCardIds,
      })
    );
  };

  const handleOpenExpeditionModal = () => {
    if (
      activeBoss.status !== 'CLEARED' ||
      Boolean(activeUserExpedition) ||
      isBattling ||
      isExpeditionLoading
    ) {
      return;
    }
    dispatch(clearExpeditionError());
    setIsExpeditionModalOpen(true);
  };

  const handleConfirmExpedition = async (runsCount) => {
    try {
      await dispatch(
        startExpeditionThunk({
          userId: user.id,
          floorNumber: activeBoss.floor_number,
          runsCount,
        })
      ).unwrap();
      setIsExpeditionModalOpen(false);
    } catch {
      // Lỗi đã được lưu trong state.boss.expeditionError để hiển thị ngay trong Modal
    }
  };

  if (activeBoss.status === 'LOCKED') return null;

  const canStartExpedition =
    activeBoss.status === 'CLEARED' &&
    !activeUserExpedition &&
    !isBattling &&
    !isExpeditionLoading;

  let expeditionBtnLabel = 'TREO VIỄN CHINH';
  let expeditionSubNote = `KHÔNG CẦN CHỌN THẺ • ${activeBoss.stamina_cost} STA/LƯỢT`;

  if (activeBoss.status !== 'CLEARED') {
    expeditionSubNote = 'VƯỢT TẦNG ĐỂ MỞ KHÓA';
  } else if (isCurrentFloorOnExpedition) {
    expeditionBtnLabel = 'ĐANG TREO TẦNG NÀY';
    expeditionSubNote = 'THEO DÕI Ở THANH PHÍA TRÊN';
  } else if (activeUserExpedition) {
    expeditionBtnLabel = `ĐANG TREO TẦNG ${String(activeUserExpedition.floorNumber).padStart(2, '0')}`;
    expeditionSubNote = 'CHỈ TREO TỐI ĐA 1 TẦNG';
  }

  return (
    <div className="squad-builder-container">
      <div className="squad-section-header">
        <h3 className="panel-title">// THIẾT LẬP ĐỘI HÌNH ({selectedCardIds.length}/4)</h3>
        {selectedCardIds.length > 0 && (
          <button type="button" className="clear-squad-btn" onClick={handleClearAll}>
            XÓA ĐỘI HÌNH
          </button>
        )}
      </div>

      {/* 4 Ô Đội Hình tỷ lệ 3:4 — bấm để mở Cửa sổ Chọn Thẻ */}
      <div className="squad-slots">
        {[0, 1, 2, 3].map((index) => {
          const cardId = squadSlots[index];
          const card = cardId ? cardMap.get(cardId) : null;

          return (
            <SquadSlotCard
              key={index}
              slotIndex={index}
              card={card}
              onOpenPicker={setActiveSlotIndex}
              onQuickRemove={handleClearSlot}
            />
          );
        })}
      </div>

      {/* Bảng Dự Toán Sức Mạnh & Cụm Nút Hành Động */}
      <div className="projection-panel">
        <div className="projection-stats">
          <div className="projection-row">
            <span className="projection-label">DỰ TOÁN HỎA LỰC (ATK):</span>
            <span
              className={`projection-value ${
                projection.isAtkPassed ? 'passed' : 'failed'
              }`}
            >
              {projection.projectedAtk}
            </span>
            <span className="projection-req">/ {displayReqAtk}</span>
          </div>

          <div className="projection-row">
            <span className="projection-label">DỰ TOÁN PHÒNG NGỰ (DEF):</span>
            <span
              className={`projection-value ${
                projection.isDefPassed ? 'passed' : 'failed'
              }`}
            >
              {projection.projectedDef}
            </span>
            <span className="projection-req">/ {displayReqDef}</span>
          </div>

          {projection.mechStatus === 'FAILED' && (
            <span className="projection-mech-alert">
              CẢNH BÁO: Thiếu thẻ phá khiên ({activeBoss.mech_element}) — ATK bị giảm 40%
            </span>
          )}
          {projection.mechStatus === 'CRITICAL' && (
            <span className="projection-mech-alert">
              NGUY HIỂM: Cần 2 thẻ hệ {activeBoss.mech_element} — ATK giảm 50% &amp; DEF yêu cầu tăng 20%
            </span>
          )}
        </div>

        <div className="action-buttons-group">
          <div className="battle-action">
            <button
              type="button"
              className="expedition-btn"
              disabled={!canStartExpedition}
              onClick={handleOpenExpeditionModal}
            >
              {expeditionBtnLabel}
            </button>
            <span className="stamina-cost-note">{expeditionSubNote}</span>
          </div>

          <div className="battle-action">
            <button
              type="button"
              className="battle-btn"
              disabled={selectedCardIds.length === 0 || isBattling}
              onClick={handleBattle}
            >
              {isBattling
                ? 'ĐANG KẾT NỐI...'
                : activeBoss.status === 'CLEARED'
                ? 'ĐÁNH LẠI'
                : 'KHIÊU CHIẾN'}
            </button>
            <span className="stamina-cost-note">
              TIÊU HAO: {activeBoss.stamina_cost} STA
            </span>
          </div>
        </div>
      </div>

      {/* Cửa sổ Chọn Thẻ độc lập */}
      <CardPickerModal
        isOpen={activeSlotIndex !== null}
        slotIndex={activeSlotIndex}
        activeBoss={activeBoss}
        ownedCards={safeOwnedCards}
        squadSlots={squadSlots}
        expeditionCardIds={[]}
        isLoadingCards={isLoadingCards}
        inventoryError={inventoryError}
        onSelectCard={handleSelectCard}
        onClearSlot={handleClearSlot}
        onClose={() => setActiveSlotIndex(null)}
      />

      {/* Cửa sổ Thiết lập số lượt Viễn chinh theo STA */}
      <ExpeditionModal
        isOpen={isExpeditionModalOpen}
        activeBoss={activeBoss}
        currentStamina={user?.stamina ?? 0}
        secondsPerRun={expeditionSecondsPerRun}
        isSubmitting={isExpeditionLoading}
        error={expeditionError}
        onConfirm={handleConfirmExpedition}
        onClose={() => {
          dispatch(clearExpeditionError());
          setIsExpeditionModalOpen(false);
        }}
      />
    </div>
  );
};

export default SquadBuilder;