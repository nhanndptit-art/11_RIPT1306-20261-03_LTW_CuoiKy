
import React, { useEffect, useRef, useState } from 'react';
import { getCardImageUrl } from '../utils/cardImage.js';
import {
  calculateStat,
  getUpgradeInfo,
  MAX_STAR_LEVEL,
} from '../utils/upgradeRules.js';
import './UpgradeModal.css';

const UpgradeModal = ({
  card,
  onClose,
  onUpgrade,
  isUpgrading,
}) => {
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const requestLock = useRef(false);
  const dialogRef = useRef(null);

  const {
    starLevel,
    quantity,
    cost,
    required,
    successRate,
    isSupported,
    isMaxStar,
    canUpgrade,
  } = getUpgradeInfo(card);

  const currentAtk = calculateStat(
    card.base_atk,
    starLevel
  );

  const currentDef = calculateStat(
    card.base_def,
    starLevel
  );

  const nextAtk = calculateStat(
    card.base_atk,
    Math.min(starLevel + 1, MAX_STAR_LEVEL)
  );

  const nextDef = calculateStat(
    card.base_def,
    Math.min(starLevel + 1, MAX_STAR_LEVEL)
  );

  // Mở hộp thoại và quản lý focus
  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();

    return () => {
      dialog.close();
    };
  }, []);

  const handleUpgrade = async () => {
    if (!canUpgrade || isUpgrading || requestLock.current) {
      return;
    }

    requestLock.current = true;
    setError(null);
    setResult(null);

    try {
      const data = await onUpgrade(card.id);
      setResult(data);
    } catch (err) {
      setError(
        typeof err === 'string'
          ? err
          : err?.message || 'Không thể nâng cấp nhân vật.'
      );
    } finally {
      requestLock.current = false;
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="upgrade-modal"
      aria-labelledby="upgrade-modal-title"
      onCancel={(event) => {
        event.preventDefault();

        if (!isUpgrading && !requestLock.current) {
          onClose();
        }
      }}
      onClick={(event) => {
        const dialog = dialogRef.current;
        if (!dialog || event.target !== dialog) return;

        const bounds = dialog.getBoundingClientRect();
        const clickedOutside =
          event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom;

        if (clickedOutside && !isUpgrading && !requestLock.current) {
          onClose();
        }
      }}
    >
      <div className="upgrade-modal-header">
        <h2 id="upgrade-modal-title">
          // OPERATOR UPGRADE
        </h2>

        <button
          type="button"
          className="upgrade-close-btn"
          onClick={onClose}
          disabled={isUpgrading}
          aria-label="Đóng cửa sổ nâng cấp"
        >
          ×
        </button>
      </div>

      <div className="upgrade-modal-body">
        <div className="upgrade-col-left">
          <div className="upgrade-character">
            <img
              className="upgrade-character-image"
              src={getCardImageUrl(card.image_url)}
              alt={card.name}
            />

            <div className="upgrade-character-info">
              <span
                className={`upgrade-rarity upgrade-rarity-${card.rarity.toLowerCase()}`}
              >
                {card.rarity.toUpperCase()} // {card.element}
              </span>

              <h3>{card.name}</h3>
              <p>{card.title}</p>

              <div className="upgrade-stars">
                {'★'.repeat(
                  Math.min(starLevel, MAX_STAR_LEVEL)
                )}
                <span>
                  {'☆'.repeat(
                    Math.max(0, MAX_STAR_LEVEL - starLevel)
                  )}
                </span>
              </div>

              <p>Số lượng sở hữu: x{quantity}</p>
            </div>
          </div>

          {!isMaxStar && isSupported && (
            <div className="upgrade-star-preview">
              <span>{starLevel} ★</span>
              <span className="upgrade-arrow">→</span>
              <span>{starLevel + 1} ★</span>
            </div>
          )}
        </div>

        <div className="upgrade-col-right">
          {!isMaxStar && isSupported && (
            <>
              <div className="upgrade-stat-grid">
                <div className="upgrade-stat-box">
                  <span>ATK</span>
                  <strong>
                    {currentAtk} → {nextAtk}
                  </strong>
                  <small>+{nextAtk - currentAtk}</small>
                </div>

                <div className="upgrade-stat-box">
                  <span>DEF</span>
                  <strong>
                    {currentDef} → {nextDef}
                  </strong>
                  <small>+{nextDef - currentDef}</small>
                </div>
              </div>

              <div className="upgrade-rate-section">
                <div className="upgrade-info-row">
                  <span>TỶ LỆ THÀNH CÔNG</span>

                  <strong className="upgrade-rate-value">
                    {successRate}%
                  </strong>
                </div>

                <div className="upgrade-rate-track">
                  <div
                    className="upgrade-rate-fill"
                    style={{ width: `${successRate}%` }}
                  />
                </div>
              </div>

              <div className="upgrade-materials">
                <div className="upgrade-info-row">
                  <span>Thẻ yêu cầu</span>
                  <strong
                    className={
                      quantity >= required
                        ? 'upgrade-positive'
                        : 'upgrade-negative'
                    }
                  >
                    {quantity}/{required}
                  </strong>
                </div>

                <div className="upgrade-info-row">
                  <span>Nguyên liệu tiêu hao</span>
                  <strong>{cost} thẻ</strong>
                </div>

                <div className="upgrade-info-row">
                  <span>Thẻ còn lại sau khi thử</span>
                  <strong>
                    {canUpgrade ? quantity - cost : '—'}
                  </strong>
                </div>
              </div>

              <p className="upgrade-warning">
                Cảnh báo: nâng cấp thất bại vẫn tiêu hao
                nguyên liệu nhưng không làm giảm cấp sao.
              </p>
            </>
          )}

          {!isSupported && (
            <p className="upgrade-warning">
              Độ hiếm này chưa hỗ trợ nâng sao.
            </p>
          )}

          <button
            type="button"
            className="upgrade-confirm-btn"
            disabled={!canUpgrade || isUpgrading}
            onClick={handleUpgrade}
          >
            {isUpgrading
              ? 'ĐANG XỬ LÝ...'
              : isMaxStar
              ? 'ĐÃ ĐẠT CẤP SAO TỐI ĐA'
              : !isSupported
              ? 'CHƯA HỖ TRỢ'
              : !canUpgrade
              ? 'KHÔNG ĐỦ NGUYÊN LIỆU'
              : `NÂNG CẤP LÊN ${starLevel + 1} ★`}
          </button>

          {result && (
            <div
              role="status"
              className={`upgrade-result ${
                result.success
                  ? 'upgrade-result-success'
                  : 'upgrade-result-failure'
              }`}
            >
              <h3>
                {result.success
                  ? 'NÂNG CẤP THÀNH CÔNG!'
                  : 'NÂNG CẤP THẤT BẠI!'}
              </h3>

              <p>
                {result.oldStarLevel} ★ → {result.newStarLevel} ★
              </p>

              <p>Đã tiêu hao {result.consumed} thẻ.</p>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="upgrade-result upgrade-result-failure"
            >
              {error}
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
};

export default UpgradeModal;
