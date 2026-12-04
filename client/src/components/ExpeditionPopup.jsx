import React, { useEffect } from 'react';

const ExpeditionToast = ({ toast, onClose }) => {
  useEffect(() => {
    if (!toast) return undefined;

    const timer = window.setTimeout(onClose, 6000);
    return () => window.clearTimeout(timer);
  }, [toast, onClose]);

  if (!toast) return null;

  const isError = toast.type === 'ERROR';

  return (
    <div
      className={`expedition-toast ${isError ? 'is-error' : 'is-success'}`}
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
    >
      <div className="expedition-toast-body">
        <span className="expedition-toast-title">// {toast.title}</span>
        <p className="expedition-toast-msg">{toast.message}</p>
      </div>
      <button
        type="button"
        className="expedition-toast-close"
        onClick={onClose}
        aria-label="Đóng thông báo"
      >
        ✕
      </button>
    </div>
  );
};

const ExpeditionRewardModal = ({ popup, onClose }) => {
  useEffect(() => {
    if (!popup) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' || event.key === 'Enter') {
        event.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [popup, onClose]);

  if (!popup) return null;

  const isFullClaim = popup.type === 'CLAIMED';
  const gemsAwarded = popup.gemsAwarded || 0;
  const completedRuns = popup.completedRuns || 0;
  const totalRuns = popup.totalRuns || 0;
  const remainingRuns = popup.remainingRuns || 0;
  const hasRefund = Number(popup.staminaRefunded) > 0;
  const floorLabel = popup.floorNumber
    ? `TẦNG ${String(popup.floorNumber).padStart(2, '0')}${popup.bossName ? ` — ${popup.bossName}` : ''}`
    : popup.bossName || 'THÁP BOSS';

  return (
    <div
      className="expedition-reward-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <section
        className={`expedition-reward-card ${isFullClaim ? 'is-claimed' : 'is-stopped'}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="expedition-reward-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="expedition-reward-top">
          <span className="expedition-reward-kicker">
            {isFullClaim ? '// VIỄN CHINH HOÀN TẤT' : '// DỪNG & THU HOẠCH SỚM'}
          </span>
          <h2 id="expedition-reward-title" className="expedition-reward-title">
            {isFullClaim ? 'NHẬN THƯỞNG THÀNH CÔNG' : 'TỔNG KẾT VIỄN CHINH'}
          </h2>
          <div className="expedition-reward-target">
            <span>{floorLabel}</span>
            <span className="expedition-reward-pill">
              {completedRuns}/{totalRuns} LƯỢT
            </span>
          </div>
        </header>

        <div className={`expedition-reward-grid ${hasRefund ? 'has-two' : 'has-one'}`}>
          <div className={`reward-loot-box is-gems ${gemsAwarded === 0 ? 'is-muted' : ''}`}>
            <span className="reward-loot-label">PHẦN THƯỞNG GEMS</span>
            <strong className="reward-loot-value">+{gemsAwarded} GEMS</strong>
            <span className="reward-loot-sub">
              {completedRuns > 0
                ? `Từ ${completedRuns} lượt hoàn thành`
                : 'Chưa hoàn thành lượt tròn phút'}
            </span>
          </div>

          {hasRefund && (
            <div className="reward-loot-box is-sta">
              <span className="reward-loot-label">THỂ LỰC HOÀN LẠI</span>
              <strong className="reward-loot-value">+{popup.staminaRefunded} STA</strong>
              <span className="reward-loot-sub">
                Hoàn từ {remainingRuns} lượt chưa chạy
              </span>
            </div>
          )}
        </div>

        <footer className="expedition-reward-footer">
          <button
            type="button"
            className="expedition-reward-confirm"
            onClick={onClose}
          >
            XÁC NHẬN
          </button>
        </footer>
      </section>
    </div>
  );
};

export { ExpeditionRewardModal, ExpeditionToast };
