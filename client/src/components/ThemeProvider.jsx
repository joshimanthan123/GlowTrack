import React, { createContext, useContext, useState, useEffect } from 'react';

const ThemeContext = createContext();

export const ThemeProvider = ({ children }) => {
  // themeMode can be 'auto', 'light', or 'dark'
  const [themeMode, setThemeModeState] = useState(() => {
    return localStorage.getItem('glowtrack_theme_mode') || 'auto';
  });

  const [resolvedTheme, setResolvedTheme] = useState('light');

  const setThemeMode = (mode) => {
    localStorage.setItem('glowtrack_theme_mode', mode);
    setThemeModeState(mode);
  };

  useEffect(() => {
    const calculateTheme = () => {
      if (themeMode === 'light') {
        return 'light';
      }
      if (themeMode === 'dark') {
        return 'dark';
      }
      
      // Auto mode: Check current hour (Day from 6:00 AM to 6:00 PM)
      const currentHour = new Date().getHours();
      if (currentHour >= 6 && currentHour < 18) {
        return 'light';
      } else {
        return 'dark';
      }
    };

    const activeTheme = calculateTheme();
    setResolvedTheme(activeTheme);

    const rootElement = document.documentElement;
    if (activeTheme === 'dark') {
      rootElement.classList.add('dark');
    } else {
      rootElement.classList.remove('dark');
    }
  }, [themeMode]);

  // Periodically check (every minute) if theme needs to auto-switch
  useEffect(() => {
    if (themeMode !== 'auto') return;

    const interval = setInterval(() => {
      const currentHour = new Date().getHours();
      const nextTheme = (currentHour >= 6 && currentHour < 18) ? 'light' : 'dark';
      if (nextTheme !== resolvedTheme) {
        setResolvedTheme(nextTheme);
        const rootElement = document.documentElement;
        if (nextTheme === 'dark') {
          rootElement.classList.add('dark');
        } else {
          rootElement.classList.remove('dark');
        }
      }
    }, 60000);

    return () => clearInterval(interval);
  }, [themeMode, resolvedTheme]);

  return (
    <ThemeContext.Provider value={{ themeMode, setThemeMode, resolvedTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
