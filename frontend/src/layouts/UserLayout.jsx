import React, { useEffect, useState } from 'react';
import { NavLink, Link, Outlet, useLocation } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { logoutUser } from '../store/authSlice.js';
import { clearPullResults } from '../store/gachaSlice.js';
import { formatGems } from '../utils/formatGems.js';
import OperatorName from '../components/OperatorName.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';
import '../components/Navbar.css';

const UserLayout = () => {
  const { user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const { pathname } = useLocation();
  const isBossSection = pathname.startsWith('/bosses');
  const [staminaClock, setStaminaClock] = useState(Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setStaminaClock(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const staminaUpdatedAt = Number(user?.stamina_updated_at_ms);
  const displayedStamina = user?.stamina_updated_at_ms == null || !Number.isFinite(staminaUpdatedAt)
    ? Number(user?.stamina ?? 0)
    : Math.min(
      100,
      Number(user.stamina ?? 0) +
        Math.floor(Math.max(0, staminaClock - staminaUpdatedAt) / (5 * 60 * 1000))
    );

  const handleLogout = () => {
    dispatch(clearPullResults());
    dispatch(logoutUser());
  };

  return (
    <div className="cyber-app-shell">
      <header className="cyber-navbar">
        <div className="cyber-navbar-inner">
          <Link to="/gacha" className="cyber-brand">
            <span className="brand-bracket">//</span> X_GACHA
          </Link>

          <nav className="cyber-nav-links">
            <NavLink
              to="/gacha"
              className={({ isActive }) =>
                isActive ? 'cyber-nav-item active' : 'cyber-nav-item'
              }
            >
              TRẠM TRIỆU HỒI
            </NavLink>
            <NavLink
              to="/bosses"
              className={({ isActive }) =>
                isActive ? 'cyber-nav-item active' : 'cyber-nav-item'
              }
            >
              THÁP BOSS
            </NavLink>
            <NavLink
              to="/inventory"
              className={({ isActive }) =>
                isActive ? 'cyber-nav-item active' : 'cyber-nav-item'
              }
            >
              KHO THẺ BÀI
            </NavLink>
            
            <NavLink
              to="/achievements"
              className={({ isActive }) =>
                isActive ? 'cyber-nav-item active' : 'cyber-nav-item'
              }
            >
              THÀNH TỰU
            </NavLink>
          </nav>

          <div className="cyber-navbar-actions">
            {user && (
              <div className="user-telemetry-bar">
                <div className="telemetry-chip">
                  <span className="telemetry-label">{isBossSection ? 'STA:' : 'PITY:'}</span>
                  <span className={isBossSection ? 'telemetry-value stamina-highlight' : 'telemetry-value pity-highlight'}>
                    {isBossSection ? `${displayedStamina}/100` : `${user.pity_count ?? 0}/90`}
                  </span>
                </div>
                <div className="telemetry-chip">
                  <span className="telemetry-label">GEMS:</span>
                  <span className="telemetry-value gem-highlight">
                    {formatGems(user.gems ?? 0)}
                  </span>
                </div>
                <OperatorName username={user.username} />
              </div>
            )}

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
      </header>

      <main className="cyber-main-container">
        <Outlet />
      </main>
    </div>
  );
};

export default UserLayout;