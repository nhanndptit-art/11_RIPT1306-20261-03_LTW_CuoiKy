// File: frontend/src/components/BattleResultModal.jsx
import React, { useEffect, useMemo, useState } from 'react';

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

const BattleResultModal = ({
  isOpen,
  result,
  battleMeta,
  boss,
  nextBoss,
  user,
  serverTimeOffsetMs = 0,
  isBattling = false,
  onRematch,
  onNextFloor,
  onViewLogs,
  onClose,
  onInsufficientStamina,
}) => {
  const [liveStamina, setLiveStamina] = useState(() =>
    calcLiveStamina(user?.stamina, user?.stamina_updated_at_ms, serverTimeOffsetMs)
  );

  useEffect(() => {
    if (!isOpen) return undefined;

    const sync = () => {
      setLiveStamina(
        calcLiveStamina(user?.stamina, user?.stamina_updated_at_ms, serverTimeOffsetMs)
      );
    };

    sync();
    const timer = window.setInterval(sync, 5000);
    return () => window.clearInterval(timer);
  }, [isOpen, user?.stamina, user?.stamina_updated_at_ms, serverTimeOffsetMs]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isBattling) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isBattling, onClose]);

  const sortedUnits = useMemo(() => {
    const list = Array.isArray(result?.unitBreakdowns) ? [...result.unitBreakdowns] : [];
    return list.sort((a, b) => (Number(b.finalAtk) || 0) - (Number(a.finalAtk) || 0));
  }, [result?.unitBreakdowns]);

  if (!isOpen || !result) return null;

  const isVictory = Boolean(result.victory);
  const summary = result.summary || {};
  const floorNum = boss?.floor_number ?? battleMeta?.floorNumber;
  const floorCode = floorNum ? String(floorNum).padStart(2, '0') : '--';
  const bossTitle = boss?.name ? `TẦNG ${floorCode} — ${boss.name}` : `TẦNG ${floorCode}`;

  const hasMech =
    boss?.mech_type === 'ELEMENT_SHIELD' || boss?.mech_type === 'DUAL_CORE_SHIELD';

  const totalBreakdownAtk = sortedUnits.reduce(
    (sum, u) => sum + Math.max(0, Number(u.finalAtk) || 0),
    0
  );
  const maxUnitAtk = sortedUnits.length > 0 ? Number(sortedUnits[0].finalAtk) || 0 : 0;

  const defeatReasons = [];
  if (!isVictory) {
    if (hasMech && summary.mechBroken === false && boss?.mech_element) {
      if (boss.mech_type === 'DUAL_CORE_SHIELD') {
        defeatReasons.push(
          `Chưa phá lõi kép (cần ít nhất 2 thẻ hệ ${boss.mech_element} — ATK bị giảm 50% & DEF yêu cầu tăng 20%).`
        );
      } else {
        defeatReasons.push(
          `Chưa phá khiên (cần ít nhất 1 thẻ hệ ${boss.mech_element} — ATK bị giảm 40%).`
        );
      }
    }
    if (summary.isAtkPassed === false) {
      const atkGap = Math.max(0, (summary.reqAtk || 0) - (summary.effectiveTeamAtk || 0));
      defeatReasons.push(
        `Thiếu ${atkGap} ATK (${summary.effectiveTeamAtk || 0} / ${summary.reqAtk || 0}).`
      );
    }
    if (summary.isDefPassed === false) {
      const defGap = Math.max(0, (summary.effectiveReqDef || 0) - (summary.totalTeamDef || 0));
      defeatReasons.push(
        `Thiếu ${defGap} DEF (${summary.totalTeamDef || 0} / ${summary.effectiveReqDef || 0}).`
      );
    }
  }

  const staminaCost = Math.max(0, Number(boss?.stamina_cost) || 0);
  const hasEnoughStamina = liveStamina >= staminaCost;
  const canRematch =
    Boolean(battleMeta?.floorNumber) &&
    Array.isArray(battleMeta?.cardIds) &&
    battleMeta.cardIds.length > 0;
  const canGoNextFloor =
    isVictory && Boolean(nextBoss) && nextBoss.status !== 'LOCKED';

  const handleRematchClick = () => {
    if (!canRematch || isBattling) return;
    if (!hasEnoughStamina) {
      onInsufficientStamina?.(floorCode, staminaCost, liveStamina);
      return;
    }
    onRematch();
  };

  return (
    <div
      className="battle-result-backdrop"
      role="presentation"
      onClick={() => {
        if (!isBattling) onClose();
      }}
    >
      <div
        className={`battle-result-card ${isVictory ? 'is-victory' : 'is-defeat'}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="battle-result-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="battle-result-header">
          <div className="battle-result-heading">
            <span className="battle-result-kicker">
              {isVictory
                ? result.isFirstClear
                  ? '// VƯỢT TẦNG LẦN ĐẦU THÀNH CÔNG'
                  : '// NHIỆM VỤ HOÀN THÀNH'
                : '// ĐỘI HÌNH ĐÃ RÚT LUI'}
            </span>
            <h3 id="battle-result-title" className="battle-result-title">
              {isVictory ? 'CHIẾN THẮNG' : 'THẤT BẠI'}
            </h3>
            <span className="battle-result-target">{bossTitle}</span>
          </div>

          <button
            type="button"
            className="battle-result-close"
            onClick={onClose}
            disabled={isBattling}
            aria-label="Đóng bảng kết quả"
          >
            ✕
          </button>
        </div>

        <div className="battle-result-body">
          {/* Phần thưởng Gems hoặc Lý do thất bại */}
          {isVictory ? (
            <div className="battle-reward-strip">
              <div className="battle-reward-left">
                <span className="battle-reward-label">PHẦN THƯỞNG CHIẾN THẮNG</span>
                {result.isFirstClear && (
                  <span className="battle-first-clear-badge">FIRST CLEAR</span>
                )}
              </div>
              <strong className="battle-reward-gems">+{result.gemsEarned || 0} GEMS</strong>
            </div>
          ) : (
            <div className="battle-defeat-box" role="status">
              <span className="battle-defeat-title">// CHẨN ĐOÁN THẤT BẠI</span>
              <ul className="battle-defeat-list">
                {defeatReasons.map((reason, idx) => (
                  <li key={idx}>{reason}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Đối chiếu chỉ số chiến đấu */}
          <div className={`battle-metrics-grid ${hasMech ? 'has-three' : 'has-two'}`}>
            <div className={`battle-metric-box ${summary.isAtkPassed ? 'is-pass' : 'is-fail'}`}>
              <span className="metric-label">HỎA LỰC HIỆU DỤNG</span>
              <strong className="metric-value">
                {summary.effectiveTeamAtk ?? 0} <span>/ {summary.reqAtk ?? 0}</span>
              </strong>
              <span className="metric-tag">
                {summary.isAtkPassed ? 'ĐẠT NGƯỠNG ATK' : 'THIẾU SÁT THƯƠNG'}
              </span>
            </div>

            <div className={`battle-metric-box ${summary.isDefPassed ? 'is-pass' : 'is-fail'}`}>
              <span className="metric-label">GIÁP ĐỘI HÌNH</span>
              <strong className="metric-value">
                {summary.totalTeamDef ?? 0} <span>/ {summary.effectiveReqDef ?? 0}</span>
              </strong>
              <span className="metric-tag">
                {summary.isDefPassed ? 'ĐẠT NGƯỠNG DEF' : 'KHÔNG ĐỦ GIÁP'}
              </span>
            </div>

            {hasMech && (
              <div className={`battle-metric-box ${summary.mechBroken ? 'is-pass' : 'is-fail'}`}>
                <span className="metric-label">CƠ CHẾ KHIÊN</span>
                <strong className="metric-value is-mech">
                  {summary.mechBroken ? 'ĐÃ PHÁ KHIÊN' : 'CHƯA PHÁ KHIÊN'}
                </strong>
                <span className="metric-tag">HỆ YÊU CẦU: {boss?.mech_element}</span>
              </div>
            )}
          </div>

          {/* Biểu đồ đóng góp sát thương từng thẻ */}
          {sortedUnits.length > 0 && (
            <div className="battle-breakdown-section">
              <div className="battle-breakdown-header">
                <span>// ĐÓNG GÓP ĐỘI HÌNH</span>
                <span>TỔNG SÁT THƯƠNG GỐC: {summary.rawTeamAtk ?? totalBreakdownAtk}</span>
              </div>

              <div className="battle-breakdown-list">
                {sortedUnits.map((unit, index) => {
                  const unitAtk = Math.max(0, Number(unit.finalAtk) || 0);
                  const sharePct =
                    totalBreakdownAtk > 0 ? Math.round((unitAtk / totalBreakdownAtk) * 100) : 0;
                  const barWidth =
                    maxUnitAtk > 0 ? Math.max(8, Math.round((unitAtk / maxUnitAtk) * 100)) : 0;
                  const isMvp = index === 0 && unitAtk > 0;

                  return (
                    <div
                      key={unit.id ?? `${unit.name}-${index}`}
                      className={`breakdown-unit-row ${isMvp ? 'is-mvp' : ''}`}
                    >
                      <div className="breakdown-unit-top">
                        <div className="breakdown-unit-name-wrap">
                          {isMvp && <span className="mvp-badge">MVP</span>}
                          <span className="breakdown-unit-name">{unit.name}</span>
                          <span className="breakdown-unit-elem">{unit.element}</span>
                        </div>
                        <div className="breakdown-unit-stats">
                          <span className="unit-atk">
                            ATK {unitAtk} ({sharePct}%)
                          </span>
                          <span className="unit-def">DEF {unit.finalDef ?? 0}</span>
                        </div>
                      </div>
                      <div className="breakdown-bar-track" aria-hidden="true">
                        <div
                          className="breakdown-bar-fill"
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="battle-result-footer">
          <button
            type="button"
            className="battle-modal-secondary-btn"
            onClick={onViewLogs}
            disabled={isBattling}
          >
            XEM NHẬT KÝ
          </button>

          <div className="battle-modal-primary-group">
            {canRematch && (
              <button
                type="button"
                className={`battle-modal-rematch-btn ${
                  !hasEnoughStamina ? 'is-insufficient-stamina' : ''
                }`}
                disabled={isBattling}
                aria-disabled={isBattling || !hasEnoughStamina}
                onClick={handleRematchClick}
              >
                {!hasEnoughStamina
                  ? `HẾT STA (${liveStamina}/${staminaCost})`
                  : `ĐÁNH LẠI (-${staminaCost} STA)`}
              </button>
            )}

            {canGoNextFloor ? (
              <button
                type="button"
                className="battle-modal-next-btn"
                disabled={isBattling}
                onClick={onNextFloor}
              >
                TẦNG {String(nextBoss.floor_number).padStart(2, '0')} →
              </button>
            ) : (
              <button
                type="button"
                className="battle-modal-confirm-btn"
                disabled={isBattling}
                onClick={onClose}
              >
                ĐÓNG
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default BattleResultModal;