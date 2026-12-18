'use client';
import { useEffect, useMemo, useState } from 'react';
import RaceGame3D from '@/components/RaceGame3D';
import { DEMO_CARDS_ITEMS } from '@/lib/games/demo-cards';

// صفحة تجربة مفتوحة للسباق: نفس مكوّن اللعبة اللي بيروح للطالب من لينك المشاركة.
// ?frame=0.8&ask=1&pick=correct|wrong&done=1 — حالات ثابتة للتصوير والفحص
export default function RaceDemoPage() {
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (!q.toString()) return;
    setPreview({
      frame: q.get('frame') != null ? Number(q.get('frame')) : 0.8,
      ask: q.get('ask') === '1',
      pick: q.get('pick') || null,
      done: q.get('done') === '1',
    });
  }, []);

  const spec = useMemo(() => ({
    title: 'سباق الموقع الفلكي',
    mechanic: 'race',
    settings: { laps: 3, count: 8, levelMin: 5, levelMax: 30 },
    items: DEMO_CARDS_ITEMS,
  }), []);

  return (
    <div style={{ maxWidth: 390, margin: '0 auto', height: '100dvh', padding: 8, background: '#FDF2F6' }}>
      <RaceGame3D spec={spec} preview={preview} />
    </div>
  );
}
