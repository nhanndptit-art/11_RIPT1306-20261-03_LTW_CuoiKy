// File: frontend/src/components/SquadBuilder.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useSquadProjection } from '../hooks/useSquadProjection';
import {
  battleBossThunk,
  startExpeditionThunk,
  clearExpeditionError,
  showExpeditionToast,
} from '../store/bossSlice';
import {
  setTutorialStepLocal,
  updateTutorialThunk,
} from '../store/tutorialSlice';
import { getCardImageUrl } from '../utils/cardImage';
import {
  findBestSquad,
  loadSavedSquad,
  saveFloorSquad,
} from '../utils/squadOptimizer';
import CardPickerModal from './CardPickerModal';
import ExpeditionModal from './ExpeditionModal';

const STAMINA_CAP = 100;
const RECOVERY_INTERVAL_MS = 5 * 60 * 1000;

const calcLiveStamina = (stamina, updatedAtMs, offsetMs = 0) => {
  const base = Number(stamina);
  if (!Number.isFinite(base)) return 0;
  if (base >= STAMINA_CAP || !Number.isFinite(Number(updatedAtMs))) return base;
  const syncedNow = Date.now() + offsetMs;
  const elapsed = Math.max(0, syncedNow - Number(updatedAtMs));
  const recovered = Math.floor(elapsed / RECOVERY_INTERVAL_MS);
  return Math.min(STAMINA_CAP, base + recovered);
};

const SquadSlotCard = ({ slotIndex, card, onOpenPicker, onQuickRemove }) => {
  const imgUrl = getCardImageUrl(card?.image_url);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [imgUrl, card?.id]);

  const tutorialAttr = slotIndex === 0 ? 'squad-slot-0' : undefined;

  if (!card) {
    return (
      <button
        type="button"
        data-tutorial={tutorialAttr}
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
      data-tutorial={tutorialAttr}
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
    serverTimeOffsetMs,
  } = useSelector((state) => state.boss);
  const {
    isActive: isTutorialActive,
    mode: tutorialMode,
    currentStep: tutorialStep,
  } = useSelector((state) => state.tutorial);

  const isTutorialInteractive = isTutorialActive && tutorialMode === 'interactive';

  const advanceTutorialStep = (nextStep) => {
    dispatch(setTutorialStepLocal(nextStep));
    if (user?.id) {
      dispatch(updateTutorialThunk({ userId: user.id, current_step: nextStep }));
    }
  };

  const [squadSlots, setSquadSlots] = useState(() =>
    loadSavedSquad(user?.id, activeBoss?.floor_number)
  );
  const [activeSlotIndex, setActiveSlotIndex] = useState(null);
  const [isExpeditionModalOpen, setIsExpeditionModalOpen] = useState(false);
  const [liveStamina, setLiveStamina] = useState(() =>
    calcLiveStamina(user?.stamina, user?.stamina_updated_at_ms, serverTimeOffsetMs)
  );

  // Đồng bộ thể lực thực tế (kể cả khi tự hồi 1 STA / 5 phút)
  useEffect(() => {
    const syncStamina = () => {
      setLiveStamina(
        calcLiveStamina(user?.stamina, user?.stamina_updated_at_ms, serverTimeOffsetMs)
      );
    };

    syncStamina();
    const timer = window.setInterval(syncStamina, 5000);
    return () => window.clearInterval(timer);
  }, [user?.stamina, user?.stamina_updated_at_ms, serverTimeOffsetMs]);

  // Khôi phục đội hình gần nhất của tầng khi đổi tầng hoặc đổi tài khoản
  useEffect(() => {
    setSquadSlots(loadSavedSquad(user?.id, activeBoss?.floor_number));
    setActiveSlotIndex(null);
    setIsExpeditionModalOpen(false);
  }, [user?.id, activeBoss?.floor_number]);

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

  const staminaCost = Math.max(0, Number(activeBoss.stamina_cost) || 0);
  const hasEnoughStamina = liveStamina >= staminaCost;
  const floorCode = String(activeBoss.floor_number).padStart(2, '0');

  const activeUserExpedition =
    expedition && (!expedition.userId || expedition.userId === user?.id)
      ? expedition
      : null;

  const isCurrentFloorOnExpedition =
    Boolean(activeUserExpedition) &&
    activeUserExpedition.floorNumber === activeBoss.floor_number;

  const updateAndPersistSlots = (nextSlots) => {
    setSquadSlots(nextSlots);
    saveFloorSquad(user?.id, activeBoss?.floor_number, nextSlots);
  };

  const handleOpenPicker = (slotIdx) => {
    setActiveSlotIndex(slotIdx);
    if (isTutorialInteractive && tutorialStep === 8 && slotIdx === 0) {
      advanceTutorialStep(9);
    }
  };

  const handleClosePicker = () => {
    setActiveSlotIndex(null);
    if (isTutorialInteractive && tutorialStep === 9) {
      advanceTutorialStep(8);
    }
  };

  const handleSelectCard = (slotIdx, cardId) => {
    const next = [...squadSlots];
    next[slotIdx] = cardId;
    updateAndPersistSlots(next);
    setActiveSlotIndex(null);

    if (isTutorialInteractive && tutorialStep === 9) {
      advanceTutorialStep(10);
    }
  };

  const handleClearSlot = (slotIdx) => {
    const next = [...squadSlots];
    next[slotIdx] = null;
    updateAndPersistSlots(next);
    setActiveSlotIndex(null);
  };

  const handleClearAll = () => {
    updateAndPersistSlots([null, null, null, null]);
  };

  const handleAutoSquad = () => {
    if (isLoadingCards) return;

    if (safeOwnedCards.length === 0) {
      dispatch(
        showExpeditionToast({
          type: 'ERROR',
          title: 'KHÔNG CÓ THẺ BÀI',
          message: 'Kho thẻ hiện đang trống. Hãy triệu hồi thẻ trước khi xếp đội hình.',
        })
      );
      return;
    }

    const result = findBestSquad(safeOwnedCards, activeBoss);
    if (!result) return;

    updateAndPersistSlots(result.squadSlots);

    if (isTutorialInteractive && tutorialStep === 10) {
      advanceTutorialStep(11);
    }

    const { evaluation, selectedCount } = result;
    if (evaluation.isVictory) {
      dispatch(
        showExpeditionToast({
          type: 'SUCCESS',
          title: 'ĐÃ TỐI ƯU ĐỘI HÌNH',
          message: `Chọn ${selectedCount} thẻ mạnh nhất cho Tầng ${floorCode} — Đủ chỉ số vượt ải (ATK ${evaluation.projectedAtk}/${evaluation.reqAtk} • DEF ${evaluation.projectedDef}/${evaluation.reqDef}).`,
        })
      );
    } else {
      const missingParts = [];
      if (!evaluation.isAtkPassed) {
        missingParts.push(`thiếu ${evaluation.reqAtk - evaluation.projectedAtk} ATK`);
      }
      if (!evaluation.isDefPassed) {
        missingParts.push(`thiếu ${evaluation.reqDef - evaluation.projectedDef} DEF`);
      }
      if (!evaluation.mechBroken && activeBoss.mech_element) {
        missingParts.push(`chưa đủ thẻ hệ ${activeBoss.mech_element} phá khiên`);
      }

      dispatch(
        showExpeditionToast({
          type: 'SUCCESS',
          title: 'ĐÃ XẾP ĐỘI HÌNH MẠNH NHẤT',
          message: `Tầng ${floorCode}: đã chọn ${selectedCount} thẻ tối ưu hiện có nhưng vẫn ${missingParts.join(', ')}.`,
        })
      );
    }
  };

  const notifyInsufficientStamina = (actionLabel) => {
    dispatch(
      showExpeditionToast({
        type: 'ERROR',
        title: 'HẾT THỂ LỰC',
        message: `Không đủ thể lực để ${actionLabel} Tầng ${floorCode}. Cần ${staminaCost} STA (hiện có ${liveStamina} STA).`,
      })
    );
  };

  const handleBattle = () => {
    if (selectedCardIds.length === 0 || isBattling) return;
    if (!hasEnoughStamina) {
      notifyInsufficientStamina('khiêu chiến');
      return;
    }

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

    if (!hasEnoughStamina) {
      notifyInsufficientStamina('treo viễn chinh');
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

  const canInteractExpedition =
    activeBoss.status === 'CLEARED' &&
    !activeUserExpedition &&
    !isBattling &&
    !isExpeditionLoading;

  const isExpeditionOutOfStamina = canInteractExpedition && !hasEnoughStamina;

  let expeditionBtnLabel = 'TREO VIỄN CHINH';
  let expeditionSubNote = `KHÔNG CẦN CHỌN THẺ • ${staminaCost} STA/LƯỢT`;

  if (activeBoss.status !== 'CLEARED') {
    expeditionSubNote = 'VƯỢT TẦNG ĐỂ MỞ KHÓA';
  } else if (isCurrentFloorOnExpedition) {
    expeditionBtnLabel = 'ĐANG TREO TẦNG NÀY';
    expeditionSubNote = 'THEO DÕI Ở THANH PHÍA TRÊN';
  } else if (activeUserExpedition) {
    expeditionBtnLabel = `ĐANG TREO TẦNG ${String(activeUserExpedition.floorNumber).padStart(2, '0')}`;
    expeditionSubNote = 'CHỈ TREO TỐI ĐA 1 TẦNG';
  } else if (!hasEnoughStamina) {
    expeditionSubNote = `KHÔNG ĐỦ STA (${liveStamina}/${staminaCost})`;
  }

  const isBattleOutOfStamina = !hasEnoughStamina && !isBattling;
  const battleBtnLabel = isBattling
    ? 'ĐANG KẾT NỐI...'
    : isBattleOutOfStamina
    ? 'KHÔNG ĐỦ THỂ LỰC'
    : activeBoss.status === 'CLEARED'
    ? 'ĐÁNH LẠI'
    : 'KHIÊU CHIẾN';

  return (
    <div className="squad-builder-container">
      <div className="squad-section-header">
        <h3 className="panel-title">// THIẾT LẬP ĐỘI HÌNH ({selectedCardIds.length}/4)</h3>
        <div className="squad-header-actions">
          <button
            type="button"
            className="auto-squad-btn"
            data-tutorial="auto-squad-btn"
            disabled={isLoadingCards || isBattling || safeOwnedCards.length === 0}
            onClick={handleAutoSquad}
          >
            {isLoadingCards ? 'ĐANG TẢI KHO...' : 'TỰ ĐỘNG XẾP'}
          </button>
          {selectedCardIds.length > 0 && (
            <button type="button" className="clear-squad-btn" onClick={handleClearAll}>
              XÓA ĐỘI HÌNH
            </button>
          )}
        </div>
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
              onOpenPicker={handleOpenPicker}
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

          {!hasEnoughStamina && (
            <span className="projection-stamina-alert" role="status">
              HẾT THỂ LỰC: Tầng {floorCode} cần {staminaCost} STA (hiện có {liveStamina} STA)
            </span>
          )}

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
              className={`expedition-btn ${
                isExpeditionOutOfStamina ? 'is-insufficient-stamina' : ''
              }`}
              disabled={!canInteractExpedition}
              aria-disabled={!canInteractExpedition || isExpeditionOutOfStamina}
              onClick={handleOpenExpeditionModal}
            >
              {expeditionBtnLabel}
            </button>
            <span
              className={`stamina-cost-note ${
                isExpeditionOutOfStamina ? 'is-insufficient' : ''
              }`}
            >
              {expeditionSubNote}
            </span>
          </div>

          <div className="battle-action">
            <button
              type="button"
              className={`battle-btn ${
                isBattleOutOfStamina ? 'is-insufficient-stamina' : ''
              }`}
              data-tutorial="battle-btn"
              disabled={selectedCardIds.length === 0 || isBattling}
              aria-disabled={selectedCardIds.length === 0 || isBattling || isBattleOutOfStamina}
              onClick={handleBattle}
            >
              {battleBtnLabel}
            </button>
            <span
              className={`stamina-cost-note ${
                isBattleOutOfStamina ? 'is-insufficient' : ''
              }`}
            >
              {isBattleOutOfStamina
                ? `KHÔNG ĐỦ STA (${liveStamina}/${staminaCost})`
                : `TIÊU HAO: ${staminaCost} STA`}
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
        onClose={handleClosePicker}
      />

      {/* Cửa sổ Thiết lập số lượt Viễn chinh theo STA */}
      <ExpeditionModal
        isOpen={isExpeditionModalOpen}
        activeBoss={activeBoss}
        currentStamina={liveStamina}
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