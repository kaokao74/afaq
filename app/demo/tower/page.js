'use client';
import { useEffect, useMemo, useState } from 'react';
import TowerGame3D from '@/components/TowerGame3D';
import { DEMO_CARDS_ITEMS } from '@/lib/games/demo-cards';

// صفحة تجربة مفتوحة لدفاع البرج — نفس المكوّن اللي بيروح للطالب.
export default function TowerDemoPage() {
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    if (window.location.search) {
      const q = new URLSearchParams(window.location.search);
      setPreview({ ask: q.get('ask') === '1' });
    }
  }, []);
  const spec = useMemo(() => ({
    title: 'دفاع البرج',
    mechanic: 'tower',
    settings: { count: 6, lives: 5, levelMin: 5, levelMax: 30 },
    items: DEMO_CARDS_ITEMS,
  }), []);
  return (
    <div style={{ maxWidth: 390, margin: '0 auto', height: '100dvh', padding: 8, background: '#FDF2F6' }}>
      <TowerGame3D spec={spec} preview={preview} />
    </div>
  );
}
