// File: frontend/src/pages/GachaPage.jsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import {
  fetchGachaBannersThunk,
  fetchGachaHistoryThunk,
  performGachaRollThunk,
  setSelectedBannerId,
} from '../store/gachaSlice.js';
import { getCardImageUrl } from '../utils/cardImage.js';
import CardItem from '../components/CardItem.jsx';
import BannerPoolModal from '../components/BannerPoolModal.jsx';
import GachaAnimationOverlay from '../components/GachaAnimationOverlay.jsx';
import GachaLiveFeed from '../components/GachaLiveFeed.jsx';
import useDialogFocus from '../hooks/useDialogFocus.js';
import './GachaPage.css';

const RARITY_COLORS = {
  Legendary: '#ffb800',
  Epic: '#c084fc',
  Rare: '#00f0ff',
  Common: '#94a3b8',
};

const ELEMENT_ACCENTS = {
  PLASMA: '#ff0055',
  AETHER: '#00f0ff',
  VOLT: '#facc15',
  CYBER: '#38bdf8',
  THERMAL: '#fb7185',
  SONIC: '#a78bfa',
  KINETIC: '#4ade80',
  NAN: '#f59e0b',
};

const formatPercent = (value) => `${(Number(value || 0) * 100).toFixed(1)}%`;

const formatNumber = (value) =>
  new Intl.NumberFormat('en-US').format(Number(value) || 0);

const getHighestRarity = (cards) => {
  const rarityLevels = {
    Common: 0,
    Rare: 1,
    Epic: 2,
    Legendary: 3,
    Secret: 4,
  };
  const rarityLabels = ['R', 'SR', 'SSR', 'UR', 'UR'];
  const highestLevel = (Array.isArray(cards) ? cards : []).reduce(
    (highest, card) => Math.max(highest, rarityLevels[card?.rarity] ?? -1),
    -1
  );

  return rarityLabels[Math.max(0, highestLevel)];
};

const GachaPage = () => {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const {
    banners,
    selectedBannerId,
    isBannersLoading,
    bannersError,
    lastPullResults,
    lastPullBannerName,
    isRolling,
    error,
    history,
    historyPagination,
    isHistoryLoading,
    historyError,
  } = useSelector((state) => state.gacha);

  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [historyBannerId, setHistoryBannerId] = useState(null);
  const [isPoolOpen, setIsPoolOpen] = useState(false);
  const [animationPhase, setAnimationPhase] = useState('idle');
  const [highestRarity, setHighestRarity] = useState('R');
  const [isResultsModalOpen, setIsResultsModalOpen] = useState(false);

  const historyDialogRef = useRef(null);
  const historyTriggerRef = useRef(null);
  const resultsDialogRef = useRef(null);
  const resultsTriggerRef = useRef(null);
  const closeHistory = useCallback(() => setIsHistoryOpen(false), []);
  const closeResultsModal = useCallback(() => setIsResultsModalOpen(false), []);
  useDialogFocus(isHistoryOpen, historyDialogRef, historyTriggerRef, closeHistory);
  useDialogFocus(
    isResultsModalOpen,
    resultsDialogRef,
    resultsTriggerRef,
    closeResultsModal
  );

  useEffect(() => {
    if (
      animationPhase === 'idle'
      && !isResultsModalOpen
      && resultsTriggerRef.current?.isConnected
    ) {
      resultsTriggerRef.current.focus();
    }
  }, [animationPhase, isResultsModalOpen]);

  useEffect(() => {
    if (user?.id) {
      dispatch(fetchGachaBannersThunk(user.id));
    }
  }, [dispatch, user?.id]);

  const activeBanner = useMemo(() => {
    if (!banners.length) return null;
    return banners.find((b) => b.id === selectedBannerId) || banners[0];
  }, [banners, selectedBannerId]);

  const handleSelectBanner = (bannerId) => {
    if (isRolling || bannerId === activeBanner?.id) return;
    dispatch(setSelectedBannerId(bannerId));
  };

  const handleRoll = async (pullCount, event) => {
    if (!user?.id || !activeBanner || isRolling) return;
    if (activeBanner.progress?.is_closed) return;
    if (
      activeBanner.progress?.remaining_rolls !== null &&
      pullCount > activeBanner.progress.remaining_rolls
    ) {
      return;
    }

    resultsTriggerRef.current = event.currentTarget;
    setIsResultsModalOpen(false);
    setHighestRarity('R');
    setAnimationPhase('charging');
    const result = await dispatch(
      performGachaRollThunk({
        userId: user.id,
        pullCount,
        bannerId: activeBanner.id,
      })
    );

    if (performGachaRollThunk.fulfilled.match(result)) {
      setHighestRarity(getHighestRarity(result.payload.results));
      setAnimationPhase('reveal');
    } else {
      setAnimationPhase('idle');
    }
  };

  const toggleHistory = (event) => {
    if (isHistoryOpen) {
      closeHistory();
      return;
    }

    historyTriggerRef.current = event.currentTarget;
    const defaultFilterId = activeBanner?.id ?? 'all';
    setHistoryBannerId(defaultFilterId);
    setIsHistoryOpen(true);

    if (user?.id) {
      dispatch(
        fetchGachaHistoryThunk({
          userId: user.id,
          page: 1,
          bannerId: defaultFilterId,
        })
      );
    }
  };

  const handleSelectHistoryBanner = (nextBannerId) => {
    if (!user?.id || nextBannerId === historyBannerId) return;
    setHistoryBannerId(nextBannerId);
    dispatch(
      fetchGachaHistoryThunk({
        userId: user.id,
        page: 1,
        bannerId: nextBannerId,
      })
    );
  };

  const changeHistoryPage = (page) => {
    if (
      !user?.id ||
      isHistoryLoading ||
      page < 1 ||
      page > historyPagination.totalPages
    ) {
      return;
    }
    dispatch(
      fetchGachaHistoryThunk({
        userId: user.id,
        page,
        bannerId: historyBannerId,
      })
    );
  };

  const formatPulledAt = (value) =>
    new Intl.DateTimeFormat('vi-VN', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(value));

  const renderPulledCards = () => lastPullResults.map((card, idx) => {
    const badges = [];
    if (card.was_guaranteed) badges.push({ label: 'BẢO HIỂM 100%', cls: 'is-guaranteed' });
    else if (card.is_rate_up_hit) badges.push({ label: 'RATE UP', cls: 'is-rateup' });
    if (card.lost_fifty_fifty) badges.push({ label: 'LỆCH RATE', cls: 'is-offrate' });
    if (card.is_pity_triggered) badges.push({ label: 'HARD PITY', cls: 'is-hard' });
    else if (card.is_soft_pity_triggered) {
      badges.push({ label: 'SOFT PITY', cls: 'is-soft' });
    }

    return (
      <div key={`${card.id}-${idx}`} className="pulled-card-slot">
        {badges.length > 0 && (
          <div className="pulled-card-badges">
            {badges.map((badge) => (
              <span key={badge.label} className={`pulled-badge ${badge.cls}`}>
                {badge.label}
              </span>
            ))}
          </div>
        )}
        <CardItem card={card} />
      </div>
    );
  });

  if (isBannersLoading && banners.length === 0) {
    return (
      <div className="gacha-page-layout">
        <div className="gacha-loading-panel">
          ĐANG ĐỒNG BỘ DỮ LIỆU CÁC CỔNG TRIỆU HỒI...
        </div>
      </div>
    );
  }

  if (bannersError && banners.length === 0) {
    return (
      <div className="gacha-page-layout">
        <div className="gacha-error-banner">LỖI TẢI CỔNG TRIỆU HỒI: {bannersError}</div>
      </div>
    );
  }

  if (!activeBanner) {
    return (
      <div className="gacha-page-layout">
        <div className="empty-roll-stage">
          <p>Hiện chưa có cổng triệu hồi nào đang mở.</p>
        </div>
      </div>
    );
  }

  const isBeginner = activeBanner.banner_type === 'BEGINNER';
  const isClosed = Boolean(activeBanner.progress?.is_closed);
  const remainingRolls = activeBanner.progress?.remaining_rolls;
  const maxRolls = activeBanner.max_rolls_per_user;

  const hardPity = Number(activeBanner.hard_pity_limit) || 90;
  const softPity = Number(activeBanner.soft_pity_start) || 0;
  const pityCount = Number(activeBanner.pity?.pity_count) || 0;
  const epicPityCount = Number(activeBanner.pity?.epic_pity_count) || 0;
  const epicLimit = Number(activeBanner.epic_pity_limit) || 10;
  const isGuaranteed = Boolean(activeBanner.pity?.guaranteed_rate_up);
  const isInSoftPity = Boolean(activeBanner.pity?.is_in_soft_pity);
  const pullsRemaining = Math.max(1, hardPity - pityCount);
  const pityPercentage = Math.min(100, Math.round((pityCount / hardPity) * 100));

  const costPerRoll = Number(activeBanner.cost_per_roll) || 160;
  const costTenRolls = costPerRoll * 10;
  const userGems = Number(user?.gems) || 0;
  const canRollOne = !isRolling && !isClosed && (remainingRolls === null || remainingRolls >= 1);
  const canRollTen = !isRolling && !isClosed && (remainingRolls === null || remainingRolls >= 10);

  const featuredCard = activeBanner.featured_card;
  const featuredImageUrl = getCardImageUrl(featuredCard?.image_url || activeBanner.image_url);
  const bannerAccent = isBeginner
    ? '#00ff9d'
    : ELEMENT_ACCENTS[featuredCard?.element] || '#fcee0a';

  const rateItems = [
    { rarity: 'Legendary', rate: formatPercent(activeBanner.rates?.Legendary), color: RARITY_COLORS.Legendary },
    { rarity: 'Epic', rate: formatPercent(activeBanner.rates?.Epic), color: RARITY_COLORS.Epic },
    { rarity: 'Rare', rate: formatPercent(activeBanner.rates?.Rare), color: RARITY_COLORS.Rare },
    { rarity: 'Common', rate: formatPercent(activeBanner.rates?.Common), color: RARITY_COLORS.Common },
  ];

  const activeHistoryBanner = banners.find((b) => b.id === historyBannerId);

  return (
    <div className="gacha-page-layout">
      <GachaLiveFeed />

      {/* THANH CHỌN CỔNG TRIỆU HỒI */}
      <nav className="banner-selector-strip" aria-label="Danh sách cổng triệu hồi">
        {banners.map((banner) => {
          const isSelected = banner.id === activeBanner.id;
          const isTabBeginner = banner.banner_type === 'BEGINNER';
          const isTabClosed = Boolean(banner.progress?.is_closed);
          const thumbUrl = getCardImageUrl(banner.featured_card?.image_url || banner.image_url);
          const tabAccent = isTabBeginner
            ? '#00ff9d'
            : ELEMENT_ACCENTS[banner.featured_card?.element] || '#00f0ff';

          return (
            <button
              key={banner.id}
              type="button"
              className={`banner-tab-card ${isSelected ? 'is-active' : ''} ${
                isTabClosed ? 'is-closed' : ''
              }`}
              style={{ '--tab-accent': tabAccent }}
              disabled={isRolling}
              onClick={() => handleSelectBanner(banner.id)}
            >
              <div className="banner-tab-thumb">
                {thumbUrl ? (
                  <img src={thumbUrl} alt={banner.name} />
                ) : (
                  <span>{banner.banner_type.slice(0, 2)}</span>
                )}
              </div>
              <div className="banner-tab-info">
                <div className="banner-tab-badges">
                  <span className={`banner-type-tag ${isTabBeginner ? 'is-beginner' : 'is-limited'}`}>
                    {isTabBeginner
                      ? `TÂN THỦ -${banner.discount_percent}%`
                      : 'TIÊU ĐIỂM'}
                  </span>
                  {isTabBeginner && (
                    <span className="banner-tab-limit">
                      {isTabClosed
                        ? 'ĐÃ ĐÓNG'
                        : `${banner.progress?.remaining_rolls}/${banner.max_rolls_per_user}`}
                    </span>
                  )}
                </div>
                <strong className="banner-tab-name">
                  {isTabBeginner
                    ? 'CỔNG KHỞI NGUYÊN'
                    : banner.featured_card?.name || banner.name}
                </strong>
                <span className="banner-tab-sub">
                  {isTabBeginner
                    ? `${banner.cost_per_roll} GEMS • CHẮC CHẮN 1 LEGENDARY`
                    : `${banner.featured_card?.element || 'LIMITED'} • ${banner.cost_per_roll} GEMS`}
                </span>
              </div>
            </button>
          );
        })}
      </nav>

      {/* KHU VỰC BANNER & BỘ ĐẾM BẢO HIỂM PITY */}
      <section className="gacha-hero-grid">
        <div
          className="banner-showcase"
          style={{ '--banner-accent': bannerAccent }}
        >
          <div className="banner-showcase-content">
            <div className="banner-meta-line">
              <span className="banner-code-label">
                {isBeginner ? 'CỔNG TÂN THỦ // ƯU ĐÃI -20%' : `BANNER // ${activeBanner.code}`}
              </span>
              <div className="banner-meta-actions">
                <span className="rate-up-pill">
                  {isBeginner
                    ? `GIỚI HẠN: ${activeBanner.progress?.total_rolls || 0}/${maxRolls} LƯỢT`
                    : `SOFT ${softPity} • HARD ${hardPity}`}
                </span>
                <button
                  type="button"
                  className="pool-detail-btn"
                  onClick={() => setIsPoolOpen(true)}
                >
                  [POOL &amp; TỈ LỆ]
                </button>
              </div>
            </div>

            <div className="banner-title-block">
              <h1 className="banner-main-title">{activeBanner.name}</h1>
              {activeBanner.subtitle && (
                <p className="banner-subtitle">{activeBanner.subtitle}</p>
              )}

              {!isBeginner && featuredCard ? (
                <div className="banner-featured-row">
                  <span className="banner-featured-unit">
                    NHÂN VẬT CHỦ CHỐT: <strong>{featuredCard.name}</strong>
                  </span>
                  <span className="banner-element-chip">{featuredCard.element}</span>
                  <span className="banner-stat-chip">
                    ATK {featuredCard.base_atk} • DEF {featuredCard.base_def}
                  </span>
                </div>
              ) : (
                <p className="banner-featured-unit">
                  ĐẢM BẢO: <strong>01 HUYỀN THOẠI NGẪU NHIÊN</strong> TRONG TỐI ĐA{' '}
                  <strong>{maxRolls} LƯỢT</strong>
                </p>
              )}
            </div>

            <div className="probability-strip">
              {rateItems.map((item) => (
                <div key={item.rarity} className="prob-chip">
                  <span className="prob-dot" style={{ backgroundColor: item.color }} />
                  <span>{item.rarity}:</span>
                  <strong>{item.rate}</strong>
                </div>
              ))}
            </div>
          </div>

          {featuredImageUrl && (
            <div className="banner-featured-art" aria-hidden="true">
              <img src={featuredImageUrl} alt="" />
              <div className="banner-art-vignette" />
            </div>
          )}
        </div>

        <div className="gacha-control-console">
          <div className={`pity-telemetry-box ${isInSoftPity ? 'is-soft-pity' : ''}`}>
            <div className="pity-header">
              <span>BỘ ĐẾM BẢO HIỂM ({isBeginner ? 'TÂN THỦ' : 'NHÓM GIỚI HẠN'})</span>
              <span className="pity-counter-num">
                {pityCount} / {hardPity}
              </span>
            </div>

            <div className="pity-progress-track">
              <div
                className="pity-progress-fill"
                style={{ width: `${pityPercentage}%` }}
              />
            </div>

            <div className="pity-status-badges">
              {!isBeginner && (
                <span className={`pity-badge ${isGuaranteed ? 'is-guaranteed' : 'is-fifty'}`}>
                  {isGuaranteed
                    ? 'BẢO HIỂM 100% NHÂN VẬT CHỦ CHỐT'
                    : '50/50 NHÂN VẬT CHỦ CHỐT'}
                </span>
              )}
              {isInSoftPity && (
                <span className="pity-badge is-soft">SOFT PITY ĐANG TĂNG TỈ LỆ</span>
              )}
              <span className="pity-badge is-epic">
                EPIC PITY: {epicPityCount}/{epicLimit}
              </span>
            </div>

            <p className="pity-guarantee-note">
              {isClosed ? (
                <>
                  Cổng Tân Thủ đã hoàn thành trọn vẹn{' '}
                  <span className="highlight-count">
                    {maxRolls}/{maxRolls}
                  </span>{' '}
                  lượt và tự động đóng.
                </>
              ) : isBeginner ? (
                <>
                  Còn lại{' '}
                  <span className="highlight-count">
                    {remainingRolls}/{maxRolls}
                  </span>{' '}
                  lượt ưu đãi (-20%). Bảo hiểm <strong>LEGENDARY</strong> sau tối đa{' '}
                  <span className="highlight-count">{pullsRemaining}</span> lượt nữa.
                </>
              ) : (
                <>
                  Chắc chắn <strong>LEGENDARY</strong> sau
                  tối đa <span className="highlight-count">{pullsRemaining}</span> lượt nữa.
                </>
              )}
            </p>
          </div>

          {error && <div className="gacha-error-banner">{error}</div>}

          <div className="roll-buttons-group">
            <button
              type="button"
              className="roll-btn roll-single"
              disabled={!canRollOne}
              onClick={(event) => handleRoll(1, event)}
            >
              <span className="roll-title">
                {isClosed ? 'CỔNG ĐÃ ĐÓNG' : isRolling ? 'ĐANG TRIỆU HỒI...' : 'TRIỆU HỒI x1'}
              </span>
              <span className="roll-cost">
                {isClosed
                  ? `${maxRolls}/${maxRolls} LƯỢT`
                  : `${formatNumber(costPerRoll)} GEMS${
                      userGems < costPerRoll ? ' (KHÔNG ĐỦ)' : ''
                    }`}
              </span>
            </button>

            <button
              type="button"
              className="roll-btn roll-multi"
              disabled={!canRollTen}
              onClick={(event) => handleRoll(10, event)}
            >
              <span className="roll-title">
                {isClosed
                  ? 'CỔNG ĐÃ ĐÓNG'
                  : remainingRolls !== null && remainingRolls < 10
                  ? `CHỈ CÒN ${remainingRolls} LƯỢT`
                  : isRolling
                  ? 'ĐANG TRIỆU HỒI...'
                  : 'TRIỆU HỒI x10'}
              </span>
              <span className="roll-cost">
                {isClosed
                  ? 'ĐÃ HOÀN THÀNH'
                  : `${formatNumber(costTenRolls)} GEMS${
                      userGems < costTenRolls ? ' (KHÔNG ĐỦ)' : ''
                    }`}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* KHU VỰC HIỂN THỊ KẾT QUẢ QUAY */}
      <section className="gacha-results-section">
        <div className="results-section-header">
          <div className="results-title-group">
            <h2>
              KẾT QUẢ TÍN HIỆU TRIỆU HỒI
              {lastPullBannerName ? ` // ${lastPullBannerName}` : ''}
            </h2>
            <button type="button" className="history-toggle-btn" onClick={toggleHistory}>
              [{isHistoryOpen ? 'ĐÓNG' : 'LỊCH SỬ'}]
            </button>
          </div>
          <span className="results-count">
            {lastPullResults.length > 0
              ? `ĐÃ NHẬN ${lastPullResults.length} THẺ BÀI`
              : 'CHỜ LỆNH KÍCH HOẠT'}
          </span>
        </div>

        {/* POP-UP LỊCH SỬ TÁCH RIÊNG THEO TỪNG BANNER */}
        {isHistoryOpen && (
          <div className="gacha-history-overlay" onMouseDown={() => setIsHistoryOpen(false)}>
            <section
              ref={historyDialogRef}
              className="gacha-history-panel"
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-labelledby="history-dialog-title"
              onMouseDown={(event) => event.stopPropagation()}
            >
              <div className="history-panel-header">
                <span id="history-dialog-title">
                  LỊCH SỬ TRIỆU HỒI //{' '}
                  {activeHistoryBanner ? activeHistoryBanner.name : 'TẤT CẢ CÁC CỔNG'}
                </span>
                <button
                  type="button"
                  className="history-close-btn"
                  onClick={closeHistory}
                  aria-label="Đóng lịch sử triệu hồi"
                >
                  [ĐÓNG]
                </button>
              </div>

              {/* Tab tách lịch sử riêng cho từng Banner */}
              <div className="history-banner-tabs" role="tablist" aria-busy={isHistoryLoading}>
                {banners.map((banner) => (
                  <button
                    key={banner.id}
                    type="button"
                    role="tab"
                    aria-selected={historyBannerId === banner.id}
                    className={`history-banner-tab ${
                      historyBannerId === banner.id ? 'is-active' : ''
                    }`}
                    onClick={() => handleSelectHistoryBanner(banner.id)}
                  >
                    {banner.banner_type === 'BEGINNER'
                      ? 'TÂN THỦ'
                      : banner.featured_card?.name || banner.name}
                  </button>
                ))}
                <button
                  type="button"
                  role="tab"
                  aria-selected={historyBannerId === 'all'}
                  className={`history-banner-tab ${historyBannerId === 'all' ? 'is-active' : ''}`}
                  onClick={() => handleSelectHistoryBanner('all')}
                >
                  TẤT CẢ
                </button>
              </div>

              <div className="history-total">{historyPagination.total} ĐỢT QUAY ĐÃ GHI</div>

              {isHistoryLoading && <p className="history-status">ĐANG GIẢI MÃ LOG...</p>}
              {historyError && <p className="history-status history-error">{historyError}</p>}
              {!isHistoryLoading && !historyError && history.length === 0 && (
                <p className="history-status">CHƯA CÓ DỮ LIỆU TRIỆU HỒI TẠI CỔNG NÀY.</p>
              )}

              {!isHistoryLoading && !historyError && history.length > 0 && (
                <div className="history-list">
                  {history.map((batch) => (
                    <article className="history-entry" key={batch.id}>
                      <div className="history-entry-meta">
                        <strong>{formatPulledAt(batch.pulled_at)}</strong>
                        <div className="history-entry-right">
                          {historyBannerId === 'all' && (
                            <span className="history-batch-banner">{batch.banner_name}</span>
                          )}
                          <span>ROLL x{batch.pull_count}</span>
                        </div>
                      </div>
                      <div className="history-card-list">
                        {batch.cards.map((card, index) => (
                          <div
                            className={`history-card rarity-${(card.rarity || 'common').toLowerCase()}`}
                            key={`${batch.id}-${card.id}-${index}`}
                          >
                            <span className="history-card-rarity">{card.rarity}</span>
                            <span className="history-card-name">{card.name}</span>
                            <span className="history-card-pity">PITY {card.pity_at_pull}</span>
                            <span className="history-flags-group">
                              {card.was_guaranteed && (
                                <span className="history-pity-flag is-guaranteed">BẢO HIỂM 100%</span>
                              )}
                              {card.is_rate_up_hit && !card.was_guaranteed && (
                                <span className="history-pity-flag is-rateup">RATE UP</span>
                              )}
                              {card.lost_fifty_fifty && (
                                <span className="history-pity-flag is-offrate">LỆCH RATE</span>
                              )}
                              {card.is_pity_triggered && (
                                <span className="history-pity-flag">HARD PITY</span>
                              )}
                              {card.is_soft_pity_triggered && !card.is_pity_triggered && (
                                <span className="history-pity-flag is-soft">SOFT PITY</span>
                              )}
                            </span>
                          </div>
                        ))}
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {historyPagination.totalPages > 1 && (
                <div className="history-pagination">
                  <button
                    type="button"
                    onClick={() => changeHistoryPage(historyPagination.page - 1)}
                    disabled={historyPagination.page === 1 || isHistoryLoading}
                  >
                    &lt; TRƯỚC
                  </button>
                  <span>
                    TRANG {historyPagination.page} / {historyPagination.totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => changeHistoryPage(historyPagination.page + 1)}
                    disabled={
                      historyPagination.page === historyPagination.totalPages || isHistoryLoading
                    }
                  >
                    SAU &gt;
                  </button>
                </div>
              )}
            </section>
          </div>
        )}

        {lastPullResults.length === 0 ? (
          <div className="empty-roll-stage">
            <p>Chọn cổng triệu hồi phía trên rồi bấm [TRIỆU HỒI x1] hoặc [TRIỆU HỒI x10].</p>
          </div>
        ) : (
          <div className="pulled-cards-grid">
            {renderPulledCards()}
          </div>
        )}
      </section>

      {/* POP-UP CHI TIẾT POOL & TỈ LỆ */}
      <BannerPoolModal
        isOpen={isPoolOpen}
        banner={activeBanner}
        onClose={() => setIsPoolOpen(false)}
      />
      <GachaAnimationOverlay
        isOpen={animationPhase !== 'idle'}
        phase={animationPhase}
        highestRarity={highestRarity}
        onComplete={() => {
          setAnimationPhase('idle');
          setIsResultsModalOpen(lastPullResults.length > 0);
        }}
      />
      {isResultsModalOpen && lastPullResults.length > 0 && (
        <div
          className="gacha-results-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeResultsModal();
          }}
        >
          <section
            ref={resultsDialogRef}
            className="gacha-results-modal"
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="gacha-results-modal-title"
          >
            <header className="gacha-results-modal-header">
              <div>
                <h2 id="gacha-results-modal-title">KẾT QUẢ TRIỆU HỒI</h2>
                <p>{lastPullResults.length} THẺ BÀI ĐÃ ĐƯỢC GIẢI MÃ</p>
              </div>
              <button
                type="button"
                className="gacha-results-modal-close"
                onClick={closeResultsModal}
                aria-label="Đóng kết quả triệu hồi"
              >
                ĐÓNG
              </button>
            </header>
            <div className="pulled-cards-grid">{renderPulledCards()}</div>
          </section>
        </div>
      )}
    </div>
  );
};

export default GachaPage;
