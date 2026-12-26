import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';

export type Theme = 'light' | 'dark';
const KEY = 'plantilia.theme';

export function savedTheme(): Theme {
  try {
    return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0a1628' : '#f2f9ee');
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* sin almacenamiento del navegador */
  }
  // "Dark" = iconos claros en la barra de estado, para fondos oscuros.
  if (Capacitor.isNativePlatform())
    void SystemBars.setStyle({ style: theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
}
