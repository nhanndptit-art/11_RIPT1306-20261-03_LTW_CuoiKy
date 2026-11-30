// File: frontend/src/components/ExpeditionModal.jsx
import React, { useEffect, useState } from 'react';

const QUICK_PRESETS = [1, 2, 5, 10];
const MAX_EXPEDITION_RUNS = 100;

const formatDurationText = (totalSeconds) => {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;

  const parts = [];
  if (hours > 0) parts.push(`${hours} giờ`);
  if (minutes > 0) parts.push(`${minutes} phút`);
  if (seconds > 0 || parts.length === 0) parts.push(`${seconds} giây`);
  return parts.join(' ');
};

const ExpeditionModal = ({
  isOpen,
  activeBoss,
  currentStamina,
  secondsPerRun = 60,
  isSubmitting,
  error,
  onConfirm,
  onClose,
}) => {
  const staminaPerRun = Math.max(1, Number(activeBoss?.stamina_cost) || 5);
  const gemsPerRun = Number(activeBoss?.repeat_gems) || 0;
  const safeStamina = Math.max(0, Number(currentStamina) || 0);
  const maxAffordableRuns = Math.min(
    MAX_EXPEDITION_RUNS,
    Math.floor(safeStamina / staminaPerRun)
  );

  const [runsCount, setRunsCount] = useState(1);

  useEffect(() => {
    if (isOpen) {
      setRunsCount(1);
    }
  }, [isOpen, activeBoss?.floor_number]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen || !activeBoss) return null;

  const sliderMax = Math.max(1, maxAffordableRuns);
  const clampedRuns = Math.min(sliderMax, Math.max(1, runsCount));
  const totalStaminaCost = clampedRuns * staminaPerRun;
  const remainingStamina = safeStamina - totalStaminaCost;
  const totalGems = clampedRuns * gemsPerRun;
  const totalDurationSeconds = clampedRuns * Math.max(1, Number(secondsPerRun) || 60);
  const canSubmit = maxAffordableRuns >= 1 && !isSubmitting;
  const floorCode = String(activeBoss.floor_number).padStart(2, '0');

  return (
    <div
      className="expedition-modal-backdrop"
      role="presentation"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div
        className="expedition-modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="expedition-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="expedition-modal-header">
          <div>
            <span className="expedition-modal-kicker">// THIẾT LẬP VIỄN CHINH TỰ ĐỘNG</span>
            <h3 id="expedition-modal-title" className="expedition-modal-title">
              TẦNG {floorCode} — {activeBoss.name}
            </h3>
          </div>
          <button
            type="button"
            className="expedition-modal-close"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Đóng cửa sổ viễn chinh"
          >
            ✕
          </button>
        </div>

        <div className="expedition-modal-body">
          <div className="expedition-stamina-row">
            <span>THỂ LỰC HIỆN CÓ</span>
            <strong>{safeStamina} STA</strong>
          </div>

          <div className="expedition-runs-control">
            <div className="expedition-runs-header">
              <span>SỐ LƯỢT TREO ({staminaPerRun} STA / LƯỢT)</span>
              <div className="expedition-stepper">
                <button
                  type="button"
                  className="expedition-step-btn"
                  disabled={clampedRuns <= 1 || !canSubmit}
                  onClick={() => setRunsCount((prev) => Math.max(1, prev - 1))}
                >
                  −
                </button>
                <span className="expedition-runs-badge">{clampedRuns} LƯỢT</span>
                <button
                  type="button"
                  className="expedition-step-btn"
                  disabled={clampedRuns >= sliderMax || !canSubmit}
                  onClick={() => setRunsCount((prev) => Math.min(sliderMax, prev + 1))}
                >
                  +
                </button>
              </div>
            </div>

            <input
              type="range"
              min={1}
              max={sliderMax}
              step={1}
              value={clampedRuns}
              disabled={!canSubmit || sliderMax <= 1}
              onChange={(e) => setRunsCount(Number(e.target.value))}
              className="expedition-slider"
              aria-label="Chọn số lượt viễn chinh"
            />

            <div className="expedition-presets">
              {QUICK_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`expedition-preset-btn ${
                    clampedRuns === preset && maxAffordableRuns >= preset ? 'active' : ''
                  }`}
                  disabled={preset > maxAffordableRuns || isSubmitting}
                  onClick={() => setRunsCount(preset)}
                >
                  x{preset}
                </button>
              ))}
              <button
                type="button"
                className={`expedition-preset-btn is-max ${
                  maxAffordableRuns >= 1 && clampedRuns === maxAffordableRuns ? 'active' : ''
                }`}
                disabled={maxAffordableRuns < 1 || isSubmitting}
                onClick={() => setRunsCount(maxAffordableRuns)}
              >
                MAX ({maxAffordableRuns})
              </button>
            </div>
          </div>

          <div className="expedition-summary-grid">
            <div className="expedition-summary-box">
              <span className="summary-label">TIÊU HAO THỂ LỰC</span>
              <span className="summary-value is-sta">-{totalStaminaCost} STA</span>
              <span className="summary-sub">
                {remainingStamina >= 0
                  ? `Còn lại: ${remainingStamina} STA`
                  : `Thiếu ${Math.abs(remainingStamina)} STA`}
              </span>
            </div>

            <div className="expedition-summary-box">
              <span className="summary-label">THỜI GIAN TREO</span>
              <span className="summary-value is-time">
                {formatDurationText(totalDurationSeconds)}
              </span>
              <span className="summary-sub">
                {formatDurationText(secondsPerRun)} / lượt
              </span>
            </div>

            <div className="expedition-summary-box">
              <span className="summary-label">TỔNG THƯỞNG DỰ KIẾN</span>
              <span className="summary-value is-gems">+{totalGems} GEMS</span>
              <span className="summary-sub">+{gemsPerRun} GEMS / lượt (100%)</span>
            </div>
          </div>

          {maxAffordableRuns < 1 && (
            <p className="expedition-modal-error" role="alert">
              Không đủ thể lực để treo tối thiểu 1 lượt (cần {staminaPerRun} STA).
            </p>
          )}

          {error && (
            <p className="expedition-modal-error" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="expedition-modal-footer">
          <button
            type="button"
            className="expedition-modal-cancel"
            onClick={onClose}
            disabled={isSubmitting}
          >
            HỦY BỎ
          </button>
          <button
            type="button"
            className="expedition-modal-confirm"
            disabled={!canSubmit}
            onClick={() => onConfirm(clampedRuns)}
          >
            {isSubmitting ? 'ĐANG KHỞI TẠO...' : `BẮT ĐẦU TREO (${clampedRuns} LƯỢT)`}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ExpeditionModal;