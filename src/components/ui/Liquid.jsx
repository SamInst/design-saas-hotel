import { useSyncExternalStore } from 'react';
import { LiquidGlass } from './apple-tahoe-liquid-glass-button';

const subscribe = (change) => {
  const observer = new MutationObserver(change);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
};
const isDarkTheme = () => document.documentElement.dataset.theme === 'dark';

export function Liquid({ children, dark, interactive, bend = 8, frost }) {
  const darkTheme = useSyncExternalStore(subscribe, isDarkTheme);
  return (
    <LiquidGlass asChild material={frost ? 'regular' : 'clear'} appearance={dark || darkTheme ? 'dark' : 'light'}
      interactive={interactive} refraction={bend * 1.6} blur={2.5} saturation={2}>
      {children}
    </LiquidGlass>
  );
}
