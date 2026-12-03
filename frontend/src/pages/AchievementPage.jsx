import React, { useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';

import {
  fetchAchievementsThunk,
  claimAchievementThunk,
  openAchievementChestThunk,
  clearRewardResults,
  clearAchievementError,
} from '../store/achievementSlice.js';

import RewardChestModal from '../components/RewardChestModal.jsx';

import './AchievementPage.css';

const CHEST_NAMES = {
  Bronze: 'Hộp Đồng',
  Silver: 'Hộp Bạc',
  Gold: 'Hộp Vàng',
  Epic: 'Hộp Sử Thi',
  Legendary: 'Hộp Huyền Thoại',
  Mythic: 'Hộp Thần Thoại',
};

const AchievementPage = () => {
  const dispatch = useDispatch();

  const userId = useSelector(
    (state) => state.auth.user?.id
  );

  const {
    achievements,
    isLoading,
    isProcessing,
    activeKey,
    rewardResults,
    error,
  } = useSelector((state) => state.achievement);

  useEffect(() => {
    if (userId) {
      dispatch(fetchAchievementsThunk());
    }
  }, [dispatch, userId]);

  const handleClaim = async (achievementKey) => {
    const result = await dispatch(
      claimAchievementThunk(achievementKey)
    );

    if (claimAchievementThunk.fulfilled.match(result)) {
      dispatch(fetchAchievementsThunk());
    }
  };

  const handleOpen = async (achievementKey) => {
    const result = await dispatch(
      openAchievementChestThunk(achievementKey)
    );

    if (openAchievementChestThunk.fulfilled.match(result)) {
      dispatch(fetchAchievementsThunk());
    }
  };

  const completed = achievements.filter(
    (item) => ['available', 'claimed', 'opened'].includes(item.status)
  ).length;

  const opened = achievements.filter(
    (item) => item.status === 'opened'
  ).length;

  const available = achievements.filter(
    (item) => item.status === 'available'
  ).length;

  const claimed = achievements.filter(
    (item) => item.status === 'claimed'
  ).length;

  const total = achievements.length;

  const totalProgress = total
    ? Math.round((completed / total) * 100)
    : 0;

  return (
    <main className="achievement-page">

      <header className="achievement-header">
        <div className="achievement-eyebrow">
          // COLLECTION PROTOCOL
        </div>

        <h1>HỒ SƠ THÀNH TỰU</h1>

        <p>
          Sưu tầm nhân vật hiếm, nâng cấp đội hình
          và mở khóa những hộp tiếp tế đặc biệt.
        </p>
      </header>

      <section className="achievement-summary">

        <div className="achievement-stat">
          <span>THÀNH TỰU</span>
          <strong>{completed}/{total}</strong>
        </div>

        <div className="achievement-stat">
          <span>CÓ THỂ NHẬN</span>
          <strong>{available}</strong>
        </div>

        <div className="achievement-stat">
          <span>HỘP CHƯA MỞ</span>
          <strong>{claimed}</strong>
        </div>

        <div className="achievement-stat">
          <span>HỘP ĐÃ MỞ</span>
          <strong>{opened}</strong>
        </div>

      </section>

      <section className="achievement-overall">

        <div className="achievement-progress-label">
          <span>COLLECTION PROGRESS</span>
          <strong>{totalProgress}%</strong>
        </div>

        <div className="achievement-progress-track">
          <div
            className="achievement-progress-fill"
            style={{ width: `${totalProgress}%` }}
          />
        </div>

      </section>

      <section className="achievement-section-heading">

        <h2>// COLLECTION MILESTONES</h2>

        <button
          type="button"
          className="achievement-refresh-btn"
          disabled={isLoading || isProcessing}
          onClick={() => dispatch(fetchAchievementsThunk())}
        >
          {isLoading ? 'ĐANG ĐỒNG BỘ...' : 'ĐỒNG BỘ'}
        </button>

      </section>

      {error && (
        <div className="achievement-error" role="alert">
          <span>{error}</span>

          <button
            type="button"
            onClick={() => dispatch(clearAchievementError())}
          >
            ×
          </button>
        </div>
      )}

      {isLoading && achievements.length === 0 && (
        <div className="achievement-loading">
          ĐANG TRUY XUẤT DỮ LIỆU...
        </div>
      )}

      <section className="achievement-grid">

        {achievements.map((item, index) => {

          const progress = Math.min(
            (item.progress / item.target) * 100,
            100
          );

          const processing =
            isProcessing && activeKey === item.key;

          return (
            <article
              key={item.key}
              className={`
                achievement-card
                chest-${item.chest.toLowerCase()}
                status-${item.status}
              `}
            >

              <div className="achievement-card-top">

                <span className="achievement-unit">
                  UNIT // {String(index + 1).padStart(2, '0')}
                </span>

                <span className="achievement-status">
                  {{
                    locked: 'LOCKED',
                    available: 'READY',
                    claimed: 'CLAIMED',
                    opened: 'COMPLETED',
                  }[item.status]}
                </span>

              </div>

              <div className="achievement-chest">

                <div className="achievement-chest-icon">
                  <span className="chest-lid" />
                  <span className="chest-body" />
                  <span className="chest-lock" />
                </div>

                <span>{CHEST_NAMES[item.chest]}</span>

              </div>

              <h3>{item.name}</h3>

              <p className="achievement-description">
                Sở hữu {item.target} nhân vật khác nhau
                thuộc Epic, Legendary hoặc Secret,
                đạt ít nhất {item.minStar} sao.
              </p>

              <div className="achievement-progress-label">

                <span>TIẾN ĐỘ</span>

                <strong>
                  {item.progress}/{item.target}
                </strong>

              </div>

              <div className="achievement-progress-track">

                <div
                  className="achievement-progress-fill"
                  style={{
                    width: `${progress}%`,
                  }}
                />

              </div>

              <div className="achievement-rewards">

                <div>
                  <span>GEMS</span>
                  <strong>+{item.gems.toLocaleString('vi-VN')}</strong>
                </div>

                <div>
                  <span>THẺ NHÂN VẬT</span>
                  <strong>×{item.cardCount}</strong>
                </div>

              </div>

              {item.status === 'locked' && (
                <button
                  className="achievement-action"
                  disabled
                >
                  CHƯA MỞ KHÓA
                </button>
              )}

              {item.status === 'available' && (
                <button
                  className="achievement-action"
                  disabled={isProcessing || isLoading}
                  onClick={() => handleClaim(item.key)}
                >
                  {processing
                    ? 'ĐANG XỬ LÝ...'
                    : 'NHẬN HỘP QUÀ'}
                </button>
              )}

              {item.status === 'claimed' && (
                <button
                  className="achievement-action open-chest-btn"
                  disabled={isProcessing || isLoading}
                  onClick={() => handleOpen(item.key)}
                >
                  {processing
                    ? 'ĐANG MỞ...'
                    : 'MỞ HỘP QUÀ'}
                </button>
              )}

              {item.status === 'opened' && (
                <button
                  className="achievement-action completed-btn"
                  disabled
                >
                  ĐÃ HOÀN THÀNH
                </button>
              )}

            </article>
          );
        })}

      </section>

      {rewardResults && (
        <RewardChestModal
          rewards={rewardResults}
          onClose={() => dispatch(clearRewardResults())}
        />
      )}

    </main>
  );
};

export default AchievementPage;