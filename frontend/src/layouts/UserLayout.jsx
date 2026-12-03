import React, { useEffect, useState } from 'react';
import { NavLink, Link, Outlet, useLocation } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { logoutUser } from '../store/authSlice.js';
import { clearPullResults } from '../store/gachaSlice.js';
import {
  fetchTutorialThunk,
  resetTutorialState,
  startTutorialReplay,
} from '../store/tutorialSlice.js';
import { formatGems } from '../utils/formatGems.js';
import OperatorName from '../components/OperatorName.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';
import TutorialOverlay from '../components/TutorialOverlay.jsx';
import '../components/Navbar.css';

const MOBILE_LANDSCAPE_QUERY = '(orientation: landscape) and (max-height: 540px)';
const TUTORIAL_NAV_STEPS = new Set([0, 4, 6, 14]);

const UserLayout = () => {
  const { user } = useSelector((state) => state.auth);
  const {
    loadedUserId,
    isActive: isTutorialActive,
    currentStep: tutorialStep,
  } = useSelector((state) => state.tutorial);
  const dispatch = useDispatch();
  const { pathname } = useLocation();
  const isBossSection = pathname.startsWith('/bosses');
  const isPityHiddenSection =
    pathname.startsWith('/gacha') || pathname.startsWith('/inventory') || isBossSection;
  const [staminaClock, setStaminaClock] = useState(Date.now());
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setStaminaClock(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (user?.id && user.role === 'user' && Number(loadedUserId) !== Number(user.id)) {
      dispatch(fetchTutorialThunk(user.id));
    }
  }, [dispatch, user?.id, user?.role, loadedUserId]);

  // Đóng menu nổi sau khi chuyển tab thành công
  useEffect(() => {
    setIsMobileNavOpen(false);
  }, [pathname]);

  // Trên Mobile ngang: tự động mở/đóng Drawer khi Tutorial chỉ vào các mục trong Navbar
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    if (!window.matchMedia(MOBILE_LANDSCAPE_QUERY).matches) return;

    if (isTutorialActive && TUTORIAL_NAV_STEPS.has(tutorialStep)) {
      setIsMobileNavOpen(true);
    } else if (isTutorialActive) {
      setIsMobileNavOpen(false);
    }
  }, [isTutorialActive, tutorialStep]);

  // Đóng Drawer bằng phím Esc hoặc khi thoát chế độ Mobile ngang
  useEffect(() => {
    if (!isMobileNavOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setIsMobileNavOpen(false);
    };

    const mediaQuery = window.matchMedia(MOBILE_LANDSCAPE_QUERY);
    const handleMediaChange = (event) => {
      if (!event.matches) setIsMobileNavOpen(false);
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
  }, [isMobileNavOpen]);

  const staminaUpdatedAt = Number(user?.stamina_updated_at_ms);
  const displayedStamina = user?.stamina_updated_at_ms == null || !Number.isFinite(staminaUpdatedAt)
    ? Number(user?.stamina ?? 0)
    : Math.min(
      100,
      Number(user.stamina ?? 0) +
        Math.floor(Math.max(0, staminaClock - staminaUpdatedAt) / (5 * 60 * 1000))
    );

  const handleOpenTutorial = () => {
    setIsMobileNavOpen(false);
    if (isTutorialActive) return;
    dispatch(startTutorialReplay());
  };

  const handleLogout = () => {
    setIsMobileNavOpen(false);
    dispatch(resetTutorialState());
    dispatch(clearPullResults());
    dispatch(logoutUser());
  };

  return (
    <div className="cyber-app-shell user-app-shell">
      {/* Cụm HUD nổi siêu gọn — chỉ hiển thị trên Mobile xoay ngang */}
      <div className="mobile-landscape-hud">
        {user && (
          <div className="mobile-hud-chip" aria-label="Tài nguyên nhanh">
            {isBossSection ? (
              <>
                <span className="mobile-hud-label">STA</span>
                <span className="mobile-hud-val stamina-highlight">
                  {displayedStamina}/100
                </span>
              </>
            ) : (
              <>
                <span className="mobile-hud-label">GEMS</span>
                <span className="mobile-hud-val gem-highlight">
                  {formatGems(user.gems ?? 0)}
                </span>
              </>
            )}
          </div>
        )}

        <button
          type="button"
          className={`mobile-nav-fab ${isMobileNavOpen ? 'is-open' : ''}`}
          onClick={() => setIsMobileNavOpen((prev) => !prev)}
          aria-expanded={isMobileNavOpen}
          aria-controls="user-primary-navbar"
          aria-label={isMobileNavOpen ? 'Đóng menu chuyển tab' : 'Mở menu chuyển tab'}
          title="Chuyển tab & Tùy chọn"
        >
          <span className="mobile-nav-fab-lines" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
        </button>
      </div>

      {/* Nền tối khi mở Drawer trên Mobile ngang */}
      {isMobileNavOpen && (
        <div
          className="mobile-nav-backdrop"
          onClick={() => setIsMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      <header
        id="user-primary-navbar"
        className={`cyber-navbar has-mobile-drawer ${isMobileNavOpen ? 'is-drawer-open' : ''}`}
      >
        <div className="cyber-navbar-inner">
          <div className="drawer-brand-row">
            <Link to="/gacha" className="cyber-brand" onClick={() => setIsMobileNavOpen(false)}>
              <span className="brand-bracket">//</span> X_GACHA
            </Link>

            <button
              type="button"
              className="drawer-close-btn"
              onClick={() => setIsMobileNavOpen(false)}
              aria-label="Đóng menu"
            >
              ✕
            </button>
          </div>

          <nav className="cyber-nav-links" aria-label="Điều hướng chính">
            <NavLink
              to="/gacha"
              data-tutorial="nav-gacha"
              onClick={() => setIsMobileNavOpen(false)}
              className={({ isActive }) =>
                isActive ? 'cyber-nav-item active' : 'cyber-nav-item'
              }
            >
              TRẠM TRIỆU HỒI
            </NavLink>
            <NavLink
              to="/bosses"
              data-tutorial="nav-bosses"
              onClick={() => setIsMobileNavOpen(false)}
              className={({ isActive }) =>
                isActive ? 'cyber-nav-item active' : 'cyber-nav-item'
              }
            >
              THÁP BOSS
            </NavLink>
            <NavLink
              to="/inventory"
              data-tutorial="nav-inventory"
              onClick={() => setIsMobileNavOpen(false)}
              className={({ isActive }) =>
                isActive ? 'cyber-nav-item active' : 'cyber-nav-item'
              }
            >
              KHO THẺ BÀI
            </NavLink>
            <NavLink
              to="/achievements"
              data-tutorial="nav-achievements"
              onClick={() => setIsMobileNavOpen(false)}
              className={({ isActive }) =>
                isActive ? 'cyber-nav-item active' : 'cyber-nav-item'
              }
            >
              THÀNH TỰU
            </NavLink>
            
          </nav>

          <div className="cyber-navbar-actions">
            {user && (
              <div className="user-telemetry-bar" data-tutorial="navbar-telemetry">
                {!isPityHiddenSection && (
                  <div className="telemetry-chip telemetry-chip--resource">
                    <span className="telemetry-label">PITY:</span>
                    <span className="telemetry-value pity-highlight">
                      {user.pity_count ?? 0}/90
                    </span>
                  </div>
                )}
                <div className="telemetry-chip telemetry-chip--resource">
                  <span className="telemetry-label">{isBossSection ? 'STA:' : 'GEMS:'}</span>
                  <span className={`telemetry-value ${isBossSection ? 'stamina-highlight' : 'gem-highlight'}`}>
                    {isBossSection ? `${displayedStamina}/100` : formatGems(user.gems ?? 0)}
                  </span>
                </div>
                <OperatorName username={user.username} />
              </div>
            )}

            <div className="navbar-utility-controls">
              <button
                type="button"
                onClick={handleOpenTutorial}
                className="cyber-icon-btn tutorial-help-btn"
                data-tutorial="tutorial-replay-btn"
                aria-label="Xem lại hướng dẫn tân thủ"
                title="Xem lại hướng dẫn tân thủ"
              >
                ?
              </button>

              <ThemeToggle />

              <button
                type="button"
                onClick={handleLogout}
                className="cyber-logout-btn"
              >
                NGẮT KẾT NỐI
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="cyber-main-container">
        <Outlet />
      </main>

      <TutorialOverlay />
    </div>
  );
};

export default UserLayout;
