import React, { useEffect, useState } from 'react';
import { NavLink, Link, Outlet, useLocation } from 'react-router-dom';
import ThemeToggle from '../components/ThemeToggle.jsx';
import '../components/Navbar.css';

const MOBILE_LANDSCAPE_QUERY = '(orientation: landscape) and (max-height: 540px)';

const GuestLayout = () => {
  const { pathname } = useLocation();
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  useEffect(() => {
    setIsMobileNavOpen(false);
  }, [pathname]);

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

  return (
    <div className="cyber-app-shell guest-app-shell">
      <div className="mobile-landscape-hud">
        <button
          type="button"
          className={`mobile-nav-fab ${isMobileNavOpen ? 'is-open' : ''}`}
          onClick={() => setIsMobileNavOpen((prev) => !prev)}
          aria-expanded={isMobileNavOpen}
          aria-controls="guest-primary-navbar"
          aria-label={isMobileNavOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
          title="Chuyển tab & Tùy chọn"
        >
          <span className="mobile-nav-fab-lines" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
        </button>
      </div>

      {isMobileNavOpen && (
        <div
          className="mobile-nav-backdrop"
          onClick={() => setIsMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      <header
        id="guest-primary-navbar"
        className={`cyber-navbar has-mobile-drawer ${isMobileNavOpen ? 'is-drawer-open' : ''}`}
      >
        <div className="cyber-navbar-inner">
          <div className="drawer-brand-row">
            <Link to="/" className="cyber-brand" onClick={() => setIsMobileNavOpen(false)}>
              <span className="brand-bracket">//</span> X_GACHA{' '}
              <span style={{ fontSize: '0.75rem', color: 'var(--accent-cyber)' }}>
                [GUEST_ACCESS]
              </span>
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

          <nav className="cyber-nav-links" aria-label="Điều hướng khách">
            <NavLink
              to="/"
              end
              onClick={() => setIsMobileNavOpen(false)}
              className={({ isActive }) =>
                isActive ? 'cyber-nav-item active' : 'cyber-nav-item'
              }
            >
              CỔNG THÔNG TIN &amp; TỶ LỆ
            </NavLink>
            <NavLink
              to="/login"
              onClick={() => setIsMobileNavOpen(false)}
              className={({ isActive }) =>
                isActive ? 'cyber-nav-item active' : 'cyber-nav-item'
              }
            >
              ĐĂNG NHẬP / ĐĂNG KÝ
            </NavLink>
          </nav>

          <div className="cyber-navbar-actions">
            <div className="navbar-utility-controls">
              <ThemeToggle />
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

export default GuestLayout;