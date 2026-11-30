// File: frontend/src/components/BossIntelPanel.jsx
import React, { useState, useEffect } from 'react';
import { getBossImageUrl } from '../utils/bossImage';

const BossIntelPanel = ({ boss }) => {
  const bossImgUrl = getBossImageUrl(boss);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [boss?.floor_number, bossImgUrl]);

  if (!boss) return null;

  const floorCode = String(boss.floor_number).padStart(2, '0');
  const hasImage = Boolean(bossImgUrl) && !imgError;
  const hasSpecialMech = boss.mech_type && boss.mech_type !== 'NONE';

  return (
    <div className="cyber-panel boss-intel-banner">
      {/* Lớp hình nền chân dung Boss toàn khung */}
      <div className="boss-banner-media">
        {hasImage ? (
          <img
            src={bossImgUrl}
            alt={boss.name}
            className="boss-banner-img"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="boss-banner-fallback" aria-hidden="true">
            <div className="radar-grid" />
            <div className="radar-ring radar-ring-outer" />
            <div className="radar-ring radar-ring-inner" />
            <div className="radar-crosshair" />
            <div className="fallback-caption">
              <span className="fallback-tag">KHUNG ẢNH MỤC TIÊU // TẦNG {floorCode}</span>
              <span className="fallback-hint">
                CHỜ FILE ẢNH: src/assets/bosses/boss_{boss.floor_number}.webp
              </span>
            </div>
          </div>
        )}
        <div className="boss-banner-scrim" />
      </div>

      {/* Lớp HUD thông số đặt trực tiếp trong khung ảnh */}
      <div className="boss-banner-hud">
        <div className="boss-hud-header">
          <div className="boss-hud-identity">
            <span className="boss-hud-kicker">
              // HỒ SƠ KẺ ĐỊCH — TẦNG {floorCode}
            </span>
            <h2 className="boss-hud-name">{boss.name}</h2>
            {boss.title && <p className="boss-hud-title">{boss.title}</p>}
          </div>

          <div className="boss-hud-tags">
            <div className="hud-pill hud-element">
              <span className="hud-pill-label">HỆ NGUYÊN TỐ</span>
              <span className="hud-pill-value">{boss.element}</span>
            </div>
            <div className="hud-pill hud-reward">
              <span className="hud-pill-label">
                {boss.status === 'CLEARED' ? 'THƯỞNG ĐÁNH LẠI' : 'THƯỞNG VƯỢT ĐẦU'}
              </span>
              <span className="hud-pill-value">{boss.next_reward_gems} GEMS</span>
            </div>
          </div>
        </div>

        <div className="boss-hud-footer">
          <div className="boss-hud-stats">
            <div className="intel-stat hud-glass-card">
              <span className="intel-label">HỎA LỰC YÊU CẦU (ATK)</span>
              <span className="intel-value req-atk">{boss.req_atk}</span>
            </div>
            <div className="intel-stat hud-glass-card">
              <span className="intel-label">CHỈ SỐ PHÒNG NGỰ (DEF)</span>
              <span className="intel-value req-def">{boss.req_def}</span>
            </div>
            <div className="intel-stat hud-glass-card">
              <span className="intel-label">TIÊU HAO THỂ LỰC</span>
              <span className="intel-value req-sta">{boss.stamina_cost} STA</span>
            </div>
          </div>

          <div
            className={`mech-warning hud-mech-bar ${
              hasSpecialMech ? 'mech-critical' : 'mech-normal'
            }`}
          >
            <span className="mech-label">
              {hasSpecialMech ? 'CẢNH BÁO CƠ CHẾ: ' : 'GHI CHÚ CHIẾN THUẬT: '}
            </span>
            <span className="mech-desc">{boss.mech_description}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BossIntelPanel;