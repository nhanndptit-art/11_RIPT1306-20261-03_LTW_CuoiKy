// File: frontend/src/pages/BossPage.jsx
import React, { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  fetchBossFloorsThunk,
  battleBossThunk,
  clearBattleResult,
  closeBattleModal,
  claimExpeditionThunk,
  cancelExpeditionThunk,
  clearExpeditionPopup,
  clearExpeditionToast,
  showExpeditionToast,
} from '../store/bossSlice';
import { authFetch } from '../utils/apiClient.js';
import './BossPage.css';
import BossFloorList from '../components/BossFloorList';
import BossIntelPanel from '../components/BossIntelPanel';
import SquadBuilder from '../components/SquadBuilder';
import BattleLogConsole from '../components/BattleLogConsole';
import BattleResultModal from '../components/BattleResultModal';
import { ExpeditionRewardModal, ExpeditionToast } from '../components/ExpeditionPopup';

const BOSS_DRAWER_MEDIA_QUERY =
  '(max-width: 1024px), (orientation: landscape) and (max-height: 540px)';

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
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const battleLogRef = useRef(null);

  const { user } = useSelector((state) => state.auth);
  const {
    isActive: isTutorialActive,
    currentStep: tutorialStep,
  } = useSelector((state) => state.tutorial);
  const {
    bosses,
    isLoading,
    isBattling,
    error,
    lastBattleResult,
    lastBattleMeta,
    isBattleModalOpen,
    expedition,
    expeditionPopup,
    expeditionToast,
    isExpeditionLoading,
    serverTimeOffsetMs,
  } = useSelector((state) => state.boss);

  const [ownedCards, setOwnedCards] = useState([]);
  const [isLoadingCards, setIsLoadingCards] = useState(true);
  const [inventoryError, setInventoryError] = useState(null);
  const [isFloorDrawerOpen, setIsFloorDrawerOpen] = useState(false);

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
    setIsFloorDrawerOpen(false);
  }, [floorNumber, dispatch]);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    if (!window.matchMedia(BOSS_DRAWER_MEDIA_QUERY).matches) return;

    if (isTutorialActive && tutorialStep === 7) {
      setIsFloorDrawerOpen(true);
    }
  }, [isTutorialActive, tutorialStep]);
  useEffect(() => {
    if (!isFloorDrawerOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setIsFloorDrawerOpen(false);
    };

    const mediaQuery = window.matchMedia(BOSS_DRAWER_MEDIA_QUERY);
    const handleMediaChange = (event) => {
      if (!event.matches) setIsFloorDrawerOpen(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleMediaChange);
    } else {
      mediaQuery.addListener(handleMediaChange);
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (mediaQuery.removeEventListener) {
        mediaQuery.removeEventListener('change', handleMediaChange);
      } else {
        mediaQuery.removeListener(handleMediaChange);
      }
    };
  }, [isFloorDrawerOpen]);

  const activeBoss = bosses.find((b) => b.floor_number === Number(floorNumber));
  const battledBoss = lastBattleMeta?.floorNumber
    ? bosses.find((b) => b.floor_number === Number(lastBattleMeta.floorNumber)) || activeBoss
    : activeBoss;
  const nextBoss = battledBoss
    ? bosses.find((b) => b.floor_number === battledBoss.floor_number + 1) || null
    : null;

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

  const handleBattleRematch = () => {
    if (!user?.id || !lastBattleMeta?.floorNumber || !lastBattleMeta?.cardIds?.length) return;
    dispatch(
      battleBossThunk({
        userId: user.id,
        floorNumber: lastBattleMeta.floorNumber,
        cardIds: lastBattleMeta.cardIds,
      })
    );
  };

  const handleGoNextFloor = () => {
    if (!nextBoss) return;
    dispatch(clearBattleResult());
    navigate(`/bosses/${nextBoss.floor_number}`);
  };

  const handleViewBattleLogs = () => {
    dispatch(closeBattleModal());
    window.setTimeout(() => {
      battleLogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleInsufficientStamina = (floorCode, staminaCost, currentSta) => {
    dispatch(
      showExpeditionToast({
        type: 'ERROR',
        title: 'HẾT THỂ LỰC',
        message: `Không đủ thể lực để đánh lại Tầng ${floorCode}. Cần ${staminaCost} STA (hiện có ${currentSta} STA).`,
      })
    );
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

  return (
    <main className="boss-page-container">
      <header className="boss-header">
        <button
          type="button"
          className="boss-floor-drawer-btn"
          onClick={() => setIsFloorDrawerOpen(true)}
          aria-expanded={isFloorDrawerOpen}
          aria-controls="boss-floor-drawer"
        >
          <span className="boss-drawer-btn-icon" aria-hidden="true">☰</span>
          <span>
            {activeBoss
              ? `TẦNG ${String(activeBoss.floor_number).padStart(2, '0')} ▾`
              : `CHỌN TẦNG (${bosses.length}) ▾`}
          </span>
        </button>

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

      {isFloorDrawerOpen && (
        <div
          className="boss-drawer-backdrop"
          onClick={() => setIsFloorDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      <div className="boss-layout">
        <aside
          id="boss-floor-drawer"
          className={`boss-sidebar ${isFloorDrawerOpen ? 'is-drawer-open' : ''}`}
        >
          <BossFloorList
            onSelectFloor={() => setIsFloorDrawerOpen(false)}
            onCloseDrawer={() => setIsFloorDrawerOpen(false)}
          />
        </aside>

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

              <SquadBuilder
                activeBoss={activeBoss}
                ownedCards={ownedCards}
                isLoadingCards={isLoadingCards}
                inventoryError={inventoryError}
              />

              <div ref={battleLogRef}>
                <BattleLogConsole />
              </div>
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

              <div className="cyber-panel boss-empty-panel">
                <h2 style={{ color: '#aaa' }}>
                  HÃY CHỌN MỘT TẦNG ĐỂ XEM THÔNG TIN BOSS
                </h2>
                <button
                  type="button"
                  className="boss-empty-open-drawer-btn"
                  onClick={() => setIsFloorDrawerOpen(true)}
                >
                  ☰ MỞ DANH SÁCH {bosses.length} TẦNG
                </button>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Pop-up nổi góc trên phải khi bắt đầu treo / lỗi hết thể lực */}
      <ExpeditionToast
        toast={expeditionToast}
        onClose={() => dispatch(clearExpeditionToast())}
      />

      {/* Pop-up tổng kết phần thưởng Viễn chinh */}
      <ExpeditionRewardModal
        popup={expeditionPopup}
        onClose={() => dispatch(clearExpeditionPopup())}
      />

      {/* Pop-up kết quả trận đánh Boss */}
      <BattleResultModal
        isOpen={isBattleModalOpen}
        result={lastBattleResult}
        battleMeta={lastBattleMeta}
        boss={battledBoss}
        nextBoss={nextBoss}
        user={user}
        serverTimeOffsetMs={serverTimeOffsetMs}
        isBattling={isBattling}
        onRematch={handleBattleRematch}
        onNextFloor={handleGoNextFloor}
        onViewLogs={handleViewBattleLogs}
        onClose={() => dispatch(closeBattleModal())}
        onInsufficientStamina={handleInsufficientStamina}
      />
    </main>
  );
};

export default BossPage;