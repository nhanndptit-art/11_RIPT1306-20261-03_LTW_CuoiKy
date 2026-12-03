import React from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { logoutUser } from '../store/authSlice.js';
import { clearPullResults } from '../store/gachaSlice.js';
import { formatGems } from '../utils/formatGems.js';
import OperatorName from './OperatorName.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import './Navbar.css';

const Navbar = () => {
  const { user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const { pathname } = useLocation();
  const isBossSection = pathname.startsWith('/bosses');

  const handleLogout = () => {
    dispatch(clearPullResults());
    dispatch(logoutUser());
  };

  return (
    <header className="cyber-navbar">
      <div className="cyber-navbar-inner">
        <Link to="/" className="cyber-brand">
          <span className="brand-bracket">//</span> X_GACHA
        </Link>

        {user && (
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
        )}

        <div className="cyber-navbar-actions">
          {user && (
            <div className="user-telemetry-bar">
              <div className="telemetry-chip">
                <span className="telemetry-label">{isBossSection ? 'STA:' : 'PITY:'}</span>
                <span className={isBossSection ? 'telemetry-value stamina-highlight' : 'telemetry-value pity-highlight'}>
                  {isBossSection ? `${user.stamina ?? 0}/100` : `${user.pity_count}/90`}
                </span>
              </div>
              <div className="telemetry-chip">
                <span className="telemetry-label">GEMS:</span>
                <span className="telemetry-value gem-highlight">
                  {formatGems(user.gems)}
                </span>
              </div>
              <OperatorName username={user.username} />
            </div>
          )}

          <ThemeToggle />

          {user && (
            <button
              type="button"
              onClick={handleLogout}
              className="cyber-logout-btn"
            >
              NGẮT KẾT NỐI
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
