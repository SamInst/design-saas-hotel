import { useEffect, useState } from 'react';

const STORAGE_KEY = 'theme'; // 'light' | 'dark'

export function useTheme() {
  const [mode, setMode] = useState(() => {
    const salvo = localStorage.getItem(STORAGE_KEY);
    return salvo && salvo !== 'light' ? 'dark' : 'light';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', mode);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', mode === 'dark' ? '#152021' : '#dee2e2');
    localStorage.setItem(STORAGE_KEY, mode);
  }, [mode]);

  const isDark = mode === 'dark';
  const toggleTheme = () => setMode((m) => (m === 'light' ? 'dark' : 'light'));

  return { mode, setMode, isDark, toggleTheme };
}
