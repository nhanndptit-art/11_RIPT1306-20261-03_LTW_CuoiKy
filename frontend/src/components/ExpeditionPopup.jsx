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
      className={`expedition-toast ${isError ? 'is-error' : ''}`}
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
    >
      <div className="expedition-toast-body">
        <strong className="expedition-toast-title">{toast.title}</strong>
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
      if (event.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [popup, onClose]);

  if (!popup) return null;

  const isStopped = popup.type === 'CANCELLED';
  const floorCode = popup.floorNumber
    ? String(popup.floorNumber).padStart(2, '0')
    : '--';

  return (
    <div
      className="expedition-reward-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <section
        className={`expedition-reward-card ${isStopped ? 'is-stopped' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="expedition-reward-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="expedition-reward-top">
          <span className="expedition-reward-kicker">
            {isStopped ? '// VIỄN CHINH ĐÃ DỪNG' : '// VIỄN CHINH HOÀN TẤT'}
          </span>
          <h2 id="expedition-reward-title" className="expedition-reward-title">
            {isStopped ? 'ĐÃ THU HOẠCH SỚM' : 'ĐÃ NHẬN THƯỞNG'}
          </h2>
          <div className="expedition-reward-target">
            <span>TẦNG {floorCode} — {popup.bossName || 'BOSS'}</span>
            <span className="expedition-reward-pill">
              {popup.completedRuns || 0}/{popup.totalRuns || 0} LƯỢT
            </span>
          </div>
        </header>

        <div className="expedition-reward-grid has-two">
          <div className="reward-loot-box is-gems">
            <span className="reward-loot-label">GEMS ĐÃ NHẬN</span>
            <strong className="reward-loot-value">+{popup.gemsAwarded || 0}</strong>
            <span className="reward-loot-sub">
              {popup.remainingRuns > 0
                ? `Còn ${popup.remainingRuns} lượt chưa hoàn tất`
                : 'Phần thưởng viễn chinh'}
            </span>
          </div>
          <div className="reward-loot-box is-sta">
            <span className="reward-loot-label">THỂ LỰC HOÀN LẠI</span>
            <strong className="reward-loot-value">+{popup.staminaRefunded || 0} STA</strong>
            <span className="reward-loot-sub">Từ các lượt chưa hoàn tất</span>
          </div>
        </div>

        <footer className="expedition-reward-footer">
          <button
            type="button"
            className="expedition-reward-confirm"
            onClick={onClose}
          >
            ĐÓNG
          </button>
        </footer>
      </section>
    </div>
  );
};

export { ExpeditionRewardModal, ExpeditionToast };
