// File: frontend/src/pages/BossPage.jsx
import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  fetchBossFloorsThunk,
  clearBattleResult,
  claimExpeditionThunk,
  cancelExpeditionThunk,
  clearExpeditionNotice,
  clearExpeditionError,
} from '../store/bossSlice';
import { authFetch } from '../utils/apiClient.js';
import './BossPage.css';
import BossFloorList from '../components/BossFloorList';
import BossIntelPanel from '../components/BossIntelPanel';
import SquadBuilder from '../components/SquadBuilder';
import BattleLogConsole from '../components/BattleLogConsole';

const formatCountdown = (ms) => {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');

  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
};

const ExpeditionStatusBar = ({
  expedition,
  serverTimeOffsetMs = 0,
  isBusy = false,
  onClaim,
  onCancel,
}) => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!expedition) return undefined;
    setNow(Date.now());

    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => window.clearInterval(timer);
  }, [expedition]);

  if (!expedition) return null;

  const syncedNow = now + serverTimeOffsetMs;
  const endTime = expedition.endsAt ?? expedition.startedAt + expedition.durationMs;
  const durationMs = Math.max(1, expedition.durationMs || endTime - expedition.startedAt);
  const remainingMs = Math.max(0, endTime - syncedNow);
  const elapsedMs = Math.min(durationMs, Math.max(0, syncedNow - expedition.startedAt));
  const progressPct = (elapsedMs / durationMs) * 100;
  const isReady = remainingMs === 0;

  const totalRuns = Math.max(1, Number(expedition.runsCount) || 1);
  const secondsPerRun = Math.max(1, Number(expedition.secondsPerRun) || 60);
  const completedRuns = isReady
    ? totalRuns
    : Math.min(totalRuns, Math.floor(elapsedMs / (secondsPerRun * 1000)));
  const remainingRuns = Math.max(0, totalRuns - completedRuns);

  const earnedGemsSoFar = completedRuns * (Number(expedition.gemsPerRun) || 0);
  const refundStaminaIfStop = remainingRuns * (Number(expedition.staminaPerRun) || 0);
  const floorCode = String(expedition.floorNumber).padStart(2, '0');

  return (
    <div className={`expedition-status-bar ${isReady ? 'is-ready' : ''}`}>
      <div className="expedition-bar-main">
        <div className="expedition-bar-left">
          <span className="expedition-pulse-dot" aria-hidden="true" />
          <div className="expedition-bar-info">
            <span className="expedition-bar-kicker">
              {isReady ? '// VIỄN CHINH HOÀN TẤT' : '// ĐANG TREO ẢI VIỄN CHINH'}
            </span>
            <div className="expedition-bar-title-row">
              <Link
                to={`/bosses/${expedition.floorNumber}`}
                className="expedition-bar-link"
              >
                TẦNG {floorCode} — {expedition.bossName}
              </Link>
              <span className="expedition-bar-meta">
                XONG {completedRuns}/{totalRuns} LƯỢT • TỔNG +{expedition.estimatedGems} GEMS
              </span>
            </div>
            {!isReady && (
              <span className="expedition-bar-submeta">
                Nếu dừng ngay: nhận +{earnedGemsSoFar} GEMS &amp; hoàn +{refundStaminaIfStop} STA
              </span>
            )}
          </div>
        </div>

        <div className="expedition-bar-right">
          <div className="expedition-timer">
            {isReady ? 'SẴN SÀNG THU HOẠCH' : formatCountdown(remainingMs)}
          </div>
          <div className="expedition-bar-actions">
            {isReady ? (
              <button
                type="button"
                className="expedition-claim-btn"
                disabled={isBusy}
                onClick={onClaim}
              >
                {isBusy ? 'ĐANG NHẬN...' : 'NHẬN THƯỞNG'}
              </button>
            ) : (
              <button
                type="button"
                className="expedition-cancel-btn"
                disabled={isBusy}
                onClick={onCancel}
              >
                {isBusy ? 'ĐANG XỬ LÝ...' : 'DỪNG & THU HOẠCH SỚM'}
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="expedition-progress-track" aria-hidden="true">
        <div
          className="expedition-progress-fill"
          style={{ width: `${progressPct.toFixed(1)}%` }}
        />
      </div>
    </div>
  );
};

const BossPage = () => {
  const { floorNumber } = useParams();
  const dispatch = useDispatch();

  const { user } = useSelector((state) => state.auth);
  const {
    bosses,
    isLoading,
    error,
    expedition,
    expeditionNotice,
    expeditionError,
    isExpeditionLoading,
    serverTimeOffsetMs,
  } = useSelector((state) => state.boss);

  const [ownedCards, setOwnedCards] = useState([]);
  const [isLoadingCards, setIsLoadingCards] = useState(true);
  const [inventoryError, setInventoryError] = useState(null);

  useEffect(() => {
    if (user?.id) {
      dispatch(fetchBossFloorsThunk(user.id));
    }
  }, [dispatch, user?.id]);

  useEffect(() => {
    if (!user?.id) {
      setOwnedCards([]);
      setInventoryError(null);
      setIsLoadingCards(false);
      return undefined;
    }

    let active = true;
    setIsLoadingCards(true);
    setInventoryError(null);

    authFetch(`/inventory/${user.id}`)
      .then((data) => {
        const inventory = Array.isArray(data)
          ? data
          : Array.isArray(data?.inventory)
          ? data.inventory
          : Array.isArray(data?.data)
          ? data.data
          : null;

        if (!inventory) throw new Error('Dữ liệu kho thẻ không hợp lệ.');
        if (active) setOwnedCards(inventory);
      })
      .catch((fetchError) => {
        if (active) {
          setOwnedCards([]);
          setInventoryError(fetchError.message || 'Không thể tải kho thẻ.');
        }
      })
      .finally(() => {
        if (active) setIsLoadingCards(false);
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    dispatch(clearBattleResult());
  }, [floorNumber, dispatch]);

  const activeBoss = bosses.find((b) => b.floor_number === Number(floorNumber));
  const activeUserExpedition =
    expedition && (!expedition.userId || expedition.userId === user?.id)
      ? expedition
      : null;

  const handleClaimExpedition = () => {
    if (!user?.id || isExpeditionLoading) return;
    dispatch(claimExpeditionThunk(user.id));
  };

  const handleCancelExpedition = () => {
    if (!user?.id || isExpeditionLoading) return;
    dispatch(cancelExpeditionThunk(user.id));
  };

  if (isLoading) {
    return (
      <main className="boss-page-container">
        <h2 style={{ textAlign: 'center', color: '#00f0ff' }}>
          ĐANG TẢI DỮ LIỆU THÁP BOSS...
        </h2>
      </main>
    );
  }

  const expeditionBanners = (
    <>
      {expeditionNotice && (
        <div className="expedition-notice-banner" role="status">
          <span>{expeditionNotice}</span>
          <button
            type="button"
            className="expedition-notice-close"
            onClick={() => dispatch(clearExpeditionNotice())}
            aria-label="Đóng thông báo"
          >
            ✕
          </button>
        </div>
      )}

      {expeditionError && (
        <div className="expedition-error-banner" role="alert">
          <span>LỖI VIỄN CHINH: {expeditionError}</span>
          <button
            type="button"
            className="expedition-notice-close"
            onClick={() => dispatch(clearExpeditionError())}
            aria-label="Đóng thông báo lỗi"
          >
            ✕
          </button>
        </div>
      )}
    </>
  );

  return (
    <main className="boss-page-container">
      <header className="boss-header">
        <h1>
          THÁP BOSS{' '}
          {activeBoss ? `// TẦNG ${String(activeBoss.floor_number).padStart(2, '0')}` : ''}
        </h1>
      </header>

      {error && (
        <p role="alert" className="boss-global-error">
          LỖI: {error}
        </p>
      )}

      <div className="boss-layout">
        {/* CỘT TRÁI: Danh sách 10 tầng sát lề, đồng bộ kích thước */}
        <aside className="boss-sidebar">
          <BossFloorList />
        </aside>

        {/* CỘT PHẢI: Banner Hồ sơ Boss, Thanh Viễn chinh, Đội hình 3:4 & Nhật ký trận đấu */}
        <section className="boss-main-area">
          {activeBoss ? (
            <>
              <BossIntelPanel boss={activeBoss} />

              <ExpeditionStatusBar
                expedition={activeUserExpedition}
                serverTimeOffsetMs={serverTimeOffsetMs}
                isBusy={isExpeditionLoading}
                onClaim={handleClaimExpedition}
                onCancel={handleCancelExpedition}
              />

              {expeditionBanners}

              <SquadBuilder
                activeBoss={activeBoss}
                ownedCards={ownedCards}
                isLoadingCards={isLoadingCards}
                inventoryError={inventoryError}
              />

              <BattleLogConsole />
            </>
          ) : (
            <>
              <ExpeditionStatusBar
                expedition={activeUserExpedition}
                serverTimeOffsetMs={serverTimeOffsetMs}
                isBusy={isExpeditionLoading}
                onClaim={handleClaimExpedition}
                onCancel={handleCancelExpedition}
              />

              {expeditionBanners}

              <div className="cyber-panel" style={{ textAlign: 'center', marginTop: '24px' }}>
                <h2 style={{ color: '#aaa' }}>
                  HÃY CHỌN MỘT TẦNG BÊN TRÁI ĐỂ XEM THÔNG TIN
                </h2>
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
};

export default BossPage;