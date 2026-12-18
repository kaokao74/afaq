'use client';
import { useEffect, useMemo, useState } from 'react';
import JumpGame3D from '@/components/JumpGame3D';
import { DEMO_CARDS_ITEMS } from '@/lib/games/demo-cards';

// صفحة تجربة مفتوحة لمغامرة القفز — نفس المكوّن اللي بيروح للطالب.
export default function JumpDemoPage() {
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    if (window.location.search) {
      const q = new URLSearchParams(window.location.search);
      setPreview({ x: q.get('x') ? Number(q.get('x')) : undefined, ask: q.get('ask') === '1' });
    }
  }, []);
  const spec = useMemo(() => ({
    title: 'مغامرة القفز',
    mechanic: 'platformer',
    settings: { count: 6, lives: 3, levelMin: 5, levelMax: 30 },
    items: DEMO_CARDS_ITEMS,
  }), []);
  return (
    <div style={{ maxWidth: 390, margin: '0 auto', height: '100dvh', padding: 8, background: '#FDF2F6' }}>
      <JumpGame3D spec={spec} preview={preview} />
    </div>
  );
}
