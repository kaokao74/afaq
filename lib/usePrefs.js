'use client';
import { useEffect, useState } from 'react';

// المادة والصف اللي المعلم اختارهم، محفوظين في المتصفح عشان ميتسألش كل مرة
const KEY = 'afaq.prefs';
const DEFAULTS = { subject: 'رياضيات', grade: 'الرابع الابتدائي' };

export function usePrefs() {
  const [prefs, setPrefs] = useState(DEFAULTS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setPrefs({ ...DEFAULTS, ...JSON.parse(raw) });
    } catch {}
    setReady(true);
  }, []);

  function save(next) {
    const merged = { ...prefs, ...next };
    setPrefs(merged);
    try { localStorage.setItem(KEY, JSON.stringify(merged)); } catch {}
  }

  return [prefs, save, ready];
}
