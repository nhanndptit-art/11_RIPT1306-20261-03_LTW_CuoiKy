import React from 'react';
import { useThemeContext } from '../context/ThemeContext.jsx';
import darkThemeIcon from '../assets/moon-stars-dark.png';
import lightThemeIcon from '../assets/moon-stars-light.png';

const ThemeToggle = () => {
  const { theme, toggleTheme } = useThemeContext();
  const isDarkTheme = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="cyber-icon-btn theme-toggle-btn"
      aria-label="Chuyển đổi giao diện sáng/tối"
      aria-pressed={!isDarkTheme}
      title={isDarkTheme ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
    >
      <img
        src={isDarkTheme ? darkThemeIcon : lightThemeIcon}
        alt=""
        aria-hidden="true"
      />
    </button>
  );
};

export default ThemeToggle;
