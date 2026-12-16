'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

// الهوك المشترك: بيبعت الطلب وبينقل لصفحة النتيجة
export function useGenerate() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [errorNext, setErrorNext] = useState('');

  async function generate(kind, inputs) {
    setBusy(true); setError(''); setErrorNext('');
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, inputs }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.next) setErrorNext(data.next);
        throw new Error(data.error || 'حصلت مشكلة في التوليد');
      }
      if (!data.id) throw new Error('المخرج اتولد بس ماحصلش حفظ، جرّب تاني');
      router.push(`/works/${data.id}`);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return { busy, error, errorNext, generate };
}

// توزيع الصعوبة حسب اختيار المعلم
export function difficultySplit(total, preset) {
  const t = Math.max(0, Number(total) || 0);
  if (preset === 'easy') return { easy: Math.round(t * 0.5), medium: Math.round(t * 0.35), hard: t - Math.round(t * 0.5) - Math.round(t * 0.35) };
  if (preset === 'hard') return { easy: Math.round(t * 0.2), medium: Math.round(t * 0.4), hard: t - Math.round(t * 0.2) - Math.round(t * 0.4) };
  return { easy: Math.round(t * 0.3), medium: Math.round(t * 0.5), hard: t - Math.round(t * 0.3) - Math.round(t * 0.5) };
}
