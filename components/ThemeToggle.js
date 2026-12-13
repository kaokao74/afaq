'use client';
import { useEffect, useState } from 'react';

// تبديل الوضع الليلي — محفوظ في المتصفح وبيتطبق قبل الرسم (مفيش وميض)
const KEY = 'afaq.theme';

export function applyTheme(theme) {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem(KEY, theme); } catch {}
}

export default function ThemeToggle({ compact = false }) {
  const [theme, setTheme] = useState('light');

  useEffect(() => {
    let saved = 'light';
    try { saved = localStorage.getItem(KEY) || 'light'; } catch {}
    if (!saved || saved === 'auto') {
      saved = window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    setTheme(saved);
    document.documentElement.dataset.theme = saved;
  }, []);

  function toggle() {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    applyTheme(next);
  }

  const dark = theme === 'dark';
  return (
    <button type="button" className="theme-toggle" onClick={toggle}
      aria-pressed={dark} aria-label={dark ? 'الوضع النهاري' : 'الوضع الليلي'} title={dark ? 'الوضع النهاري' : 'الوضع الليلي'}>
      {dark ? (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z" />
        </svg>
      )}
      {!compact && (dark ? 'نهاري' : 'ليلي')}
    </button>
  );
}
