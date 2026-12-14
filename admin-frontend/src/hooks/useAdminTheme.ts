import { useEffect, useState } from 'react';

export type AdminThemeMode = 'dark' | 'light';

const THEME_STORAGE_KEY = 'fs_admin_theme_mode';

function getInitialTheme(): AdminThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
  } catch {
    // Ignore storage read failure
  }
  return 'dark';
}

export function useAdminTheme() {
  const [theme, setTheme] = useState<AdminThemeMode>(() => getInitialTheme());

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage write failure
    }
  }, [theme]);

  function toggleTheme() {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }

  return { theme, toggleTheme };
}
