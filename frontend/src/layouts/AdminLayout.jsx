import React, { useEffect, useState } from 'react';
import { NavLink, Link, Outlet, useLocation } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { logoutUser } from '../store/authSlice.js';
import OperatorName from '../components/OperatorName.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';
import '../components/Navbar.css';

const ADMIN_DRAWER_QUERY =
  '(max-width: 1024px), (orientation: landscape) and (max-height: 540px)';

const AdminLayout = () => {
  const { user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const { pathname } = useLocation();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  useEffect(() => {
    setIsDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isDrawerOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setIsDrawerOpen(false);
    };

    const mediaQuery = window.matchMedia(ADMIN_DRAWER_QUERY);
    const handleMediaChange = (event) => {
      if (!event.matches) setIsDrawerOpen(false);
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
  }, [isDrawerOpen]);

  const handleLogout = () => {
    setIsDrawerOpen(false);
    dispatch(logoutUser());
  };

  return (
    <div className="cyber-app-shell admin-app-shell">
      {/* Thanh đỉnh gọn chỉ hiển thị trên Tablet (<= 1024px, chiều cao > 540px) */}
      <div className="admin-tablet-topbar">
        <Link to="/admin" className="cyber-brand">
          <span className="brand-bracket" style={{ color: 'var(--accent-secondary)' }}>
            //
          </span>{' '}
          X_GACHA <span className="admin-topbar-badge">ADMIN</span>
        </Link>

        <button
          type="button"
          className="admin-tablet-menu-btn"
          onClick={() => setIsDrawerOpen(true)}
          aria-expanded={isDrawerOpen}
          aria-controls="admin-primary-navbar"
          aria-label="Mở menu quản trị"
        >
          ☰ MENU
        </button>
      </div>

      {/* Cụm nút nổi toàn màn hình chỉ hiển thị trên Mobile xoay ngang */}
      <div className="mobile-landscape-hud">
        {user && (
          <div className="mobile-hud-chip" aria-label="Quyền quản trị">
            <span className="mobile-hud-label">ROLE</span>
            <span
              className="mobile-hud-val"
              style={{ color: 'var(--accent-secondary)' }}
            >
              {user.role.toUpperCase()}
            </span>
          </div>
        )}

        <button
          type="button"
          className={`mobile-nav-fab ${isDrawerOpen ? 'is-open' : ''}`}
          onClick={() => setIsDrawerOpen((prev) => !prev)}
          aria-expanded={isDrawerOpen}
          aria-controls="admin-primary-navbar"
          aria-label={isDrawerOpen ? 'Đóng menu quản trị' : 'Mở menu quản trị'}
          title="Menu quản trị"
        >
          <span className="mobile-nav-fab-lines" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
        </button>
      </div>

      {isDrawerOpen && (
        <div
          className="mobile-nav-backdrop admin-nav-backdrop"
          onClick={() => setIsDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      <header
        id="admin-primary-navbar"
        className={`cyber-navbar admin-navbar has-mobile-drawer ${
          isDrawerOpen ? 'is-drawer-open' : ''
        }`}
      >
        <div className="cyber-navbar-inner">
          <div className="drawer-brand-row">
            <Link
              to="/admin"
              className="cyber-brand"
              onClick={() => setIsDrawerOpen(false)}
            >
              <span className="brand-bracket" style={{ color: 'var(--accent-secondary)' }}>
                //
              </span>{' '}
              X_GACHA
            </Link>

            <button
              type="button"
              className="drawer-close-btn"
              onClick={() => setIsDrawerOpen(false)}
              aria-label="Đóng menu quản trị"
            >
              ✕
            </button>
          </div>

          <nav className="cyber-nav-links" aria-label="Điều hướng quản trị">
            <NavLink
              to="/admin"
              end
              onClick={() => setIsDrawerOpen(false)}
              className={({ isActive }) =>
                isActive ? 'cyber-nav-item active' : 'cyber-nav-item'
              }
            >
              TỔNG QUAN
            </NavLink>
            <NavLink
              to="/admin/users"
              onClick={() => setIsDrawerOpen(false)}
              className={({ isActive }) =>
                isActive ? 'cyber-nav-item active' : 'cyber-nav-item'
              }
            >
              TÀI KHOẢN
            </NavLink>
            <NavLink
              to="/admin/cards"
              onClick={() => setIsDrawerOpen(false)}
              className={({ isActive }) =>
                isActive ? 'cyber-nav-item active' : 'cyber-nav-item'
              }
            >
              THẺ BÀI
            </NavLink>
            <NavLink
              to="/admin/banners"
              onClick={() => setIsDrawerOpen(false)}
              className={({ isActive }) =>
                isActive ? 'cyber-nav-item active' : 'cyber-nav-item'
              }
            >
              BANNER
            </NavLink>
          </nav>

          <div className="cyber-navbar-actions">
            {user && (
              <div className="user-telemetry-bar">
                <div className="telemetry-chip">
                  <span className="telemetry-label">ROLE:</span>
                  <span
                    className="telemetry-value"
                    style={{ color: 'var(--accent-secondary)' }}
                  >
                    {user.role.toUpperCase()}
                  </span>
                </div>
                <OperatorName username={user.username} />
              </div>
            )}

            <div className="navbar-utility-controls">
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
    </div>
  );
};

export default AdminLayout;