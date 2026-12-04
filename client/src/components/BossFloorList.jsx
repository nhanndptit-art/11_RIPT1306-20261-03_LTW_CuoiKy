// File: frontend/src/components/BossFloorList.jsx
import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { Link, useParams } from 'react-router-dom';
import { getBossImageUrl } from '../utils/bossImage';

const BossFloorRow = ({ boss, isActive, isExpeditionActive, onSelectFloor }) => {
  const bossImgUrl = getBossImageUrl(boss);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [bossImgUrl]);

  let statusClass = 'floor-locked';
  let statusText = 'ĐÃ KHÓA';

  if (boss.status === 'CLEARED') {
    statusClass = 'floor-cleared';
    statusText = 'ĐÃ QUA';
  } else if (boss.status === 'AVAILABLE') {
    statusClass = 'floor-available';
    statusText = 'SẴN SÀNG';
  }

  const floorCode = String(boss.floor_number).padStart(2, '0');
  const hasImage = Boolean(bossImgUrl) && !imgError;

  return (
    <Link
      to={boss.status !== 'LOCKED' ? `/bosses/${boss.floor_number}` : '#'}
      data-tutorial={boss.floor_number === 1 ? 'boss-floor-1' : undefined}
      className={`floor-item ${statusClass} ${isActive ? 'active' : ''} ${
        isExpeditionActive ? 'has-expedition' : ''
      }`}
      onClick={(e) => {
        if (boss.status === 'LOCKED') {
          e.preventDefault();
          return;
        }
        onSelectFloor?.();
      }}
    >
      {/* Lớp ảnh Boss ẩn phía sau mỗi ô tầng */}
      <div className="floor-bg-layer" aria-hidden="true">
        {hasImage ? (
          <img
            src={bossImgUrl}
            alt=""
            className="floor-bg-img"
            loading="lazy"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="floor-bg-placeholder">
            <span className="floor-bg-code">F-{floorCode}</span>
          </div>
        )}
        <div className="floor-bg-scrim" />
      </div>

      {/* Lớp thông tin chính nổi phía trên */}
      <div className="floor-content">
        <div className="floor-index">
          <span className="floor-index-label">TẦNG</span>
          <span className="floor-index-num">{floorCode}</span>
        </div>

        <div className="floor-details">
          <span className="floor-name" title={boss.name}>
            {boss.name}
          </span>
          <div className="floor-meta">
            <span className="floor-reward">{boss.next_reward_gems} GEMS</span>
            <span className="floor-element-tag">{boss.element}</span>
          </div>
        </div>

        <div className="floor-badges">
          {isExpeditionActive && (
            <span className="floor-expedition-badge">VIỄN CHINH</span>
          )}
          <span className={`floor-status-badge badge-${boss.status.toLowerCase()}`}>
            {statusText}
          </span>
        </div>
      </div>
    </Link>
  );
};

const BossFloorList = ({ onSelectFloor, onCloseDrawer }) => {
  const { user } = useSelector((state) => state.auth);
  const { bosses, expedition } = useSelector((state) => state.boss);
  const { floorNumber } = useParams();
  const currentFloor = Number(floorNumber);

  return (
    <div className="boss-floor-list">
      <div className="boss-floor-list-header">
        <h3 className="panel-title">// CHỌN MỤC TIÊU</h3>
        {onCloseDrawer && (
          <button
            type="button"
            className="boss-drawer-close-btn"
            onClick={onCloseDrawer}
            aria-label="Đóng danh sách tầng"
          >
            ✕
          </button>
        )}
      </div>

      <div className="floor-items-stack">
        {bosses.map((boss) => {
          const isExpeditionActive =
            Boolean(expedition) &&
            expedition.floorNumber === boss.floor_number &&
            (!expedition.userId || expedition.userId === user?.id);

          return (
            <BossFloorRow
              key={boss.id}
              boss={boss}
              isActive={currentFloor === boss.floor_number}
              isExpeditionActive={isExpeditionActive}
              onSelectFloor={onSelectFloor}
            />
          );
        })}
      </div>
    </div>
  );
};

export default BossFloorList;