'use client';
import { useEffect, useState } from 'react';

// المادة والصف اللي المعلم اختارهم، محفوظين في المتصفح عشان ميتسألش كل مرة
const KEY = 'afaq.prefs';
const DEFAULTS = { subject: 'رياضيات', grade: 'الرابع الابتدائي' };

export function usePrefs() {
  const [prefs, setPrefs] = useState(DEFAULTS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stored = null;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) stored = JSON.parse(raw);
    } catch {}
    if (stored) setPrefs({ ...DEFAULTS, ...stored });
    setReady(true);

    // أول استخدام: مفيش صف محفوظ، فالافتراضي لازم يكون صف عنده منهج مفهرس فعلًا
    if (stored?.grade) return;
    fetch('/api/curricula')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const list = Array.isArray(d?.available) ? d.available : [];
        if (!list.length) return;
        const pick = list[0];
        const next = { ...DEFAULTS, subject: pick.subject, grade: pick.grade };
        setPrefs(next);
        try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
      })
      .catch(() => {});
  }, []);

  function save(next) {
    const merged = { ...prefs, ...next };
    setPrefs(merged);
    try { localStorage.setItem(KEY, JSON.stringify(merged)); } catch {}
  }

  return [prefs, save, ready];
}
