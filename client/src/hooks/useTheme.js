import { useState, useLayoutEffect } from 'react';
import { THEME_COLORS } from '../config/constants.js';

export function useTheme() {
  const [theme, setTheme] = useState(() => {
    try {
      // The former version wrote "dark" even when no preference was expressed.
      return localStorage.getItem('rse_theme_choice') === 'dark' ? 'dark' : 'light';
    } catch { return 'light'; }
  });
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try { localStorage.setItem('rse_theme_choice', next); } catch { /* session only */ }
  }
  return { theme, colors: THEME_COLORS[theme], toggleTheme };
}
