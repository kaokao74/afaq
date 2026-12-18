'use client';
import { useEffect, useMemo, useState } from 'react';
import SpaceGame3D from '@/components/SpaceGame3D';
import { DEMO_CARDS_ITEMS } from '@/lib/games/demo-cards';

// صفحة تجربة مفتوحة لإجابات الفضاء — نفس المكوّن اللي بيروح للطالب.
// ?p=1 — حالة ثابتة للتصوير والفحص
export default function SpaceDemoPage() {
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    if (window.location.search) setPreview({ t: 1 });
  }, []);
  const spec = useMemo(() => ({
    title: 'إجابات الفضاء',
    mechanic: 'space',
    settings: { count: 8, shields: 3, levelMin: 5, levelMax: 30 },
    items: DEMO_CARDS_ITEMS,
  }), []);
  return (
    <div style={{ maxWidth: 390, margin: '0 auto', height: '100dvh', padding: 8, background: '#FDF2F6' }}>
      <SpaceGame3D spec={spec} preview={preview} />
    </div>
  );
}
