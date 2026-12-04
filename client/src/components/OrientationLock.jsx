// File: frontend/src/components/OrientationLock.jsx
import React from 'react';
import './OrientationLock.css';

const OrientationLock = () => {
  return (
    <div
      className="orientation-lock-overlay"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="orientation-lock-title"
    >
      <div className="orientation-lock-card">
        <span className="orientation-lock-kicker">SYS.DISPLAY // LANDSCAPE REQUIRED</span>

        <div className="orientation-phone-stage" aria-hidden="true">
          <svg
            className="orientation-phone-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="7" y="2.5" width="10" height="19" rx="2" />
            <line x1="11" y1="18.5" x2="13" y2="18.5" />
          </svg>
        </div>

        <h2 id="orientation-lock-title" className="orientation-lock-title">
          XOAY NGANG THIẾT BỊ
        </h2>
        <p className="orientation-lock-desc">
          <strong>// X_GACHA</strong> được tối ưu cho chế độ màn hình ngang trên điện thoại.
          Hãy mở khóa xoay màn hình và xoay ngang thiết bị để tiếp tục.
        </p>

        <span className="orientation-lock-badge">CHẾ ĐỘ BẮT BUỘC: NGANG (LANDSCAPE)</span>
      </div>
    </div>
  );
};

export default OrientationLock;