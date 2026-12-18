'use client';
import { useEffect, useMemo, useState } from 'react';
import EscapeGame3D from '@/components/EscapeGame3D';
import { DEMO_CARDS_ITEMS } from '@/lib/games/demo-cards';

// صفحة تجربة مفتوحة لغرفة الهروب — نفس المكوّن اللي بيروح للطالب.
export default function EscapeDemoPage() {
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    if (window.location.search) {
      const q = new URLSearchParams(window.location.search);
      setPreview({ ask: q.get('ask') === '1' });
    }
  }, []);
  const spec = useMemo(() => ({
    title: 'غرفة الهروب',
    mechanic: 'escape3d',
    settings: { count: 5, attempts: 3, levelMin: 5, levelMax: 30 },
    items: DEMO_CARDS_ITEMS,
  }), []);
  return (
    <div style={{ maxWidth: 390, margin: '0 auto', height: '100dvh', padding: 8, background: '#FDF2F6' }}>
      <EscapeGame3D spec={spec} preview={preview} />
    </div>
  );
}
