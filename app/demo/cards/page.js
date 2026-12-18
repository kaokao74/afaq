'use client';
import { useEffect, useMemo, useState } from 'react';
import LessonCards from '@/components/LessonCards';
import { DEMO_CARDS_ITEMS } from '@/lib/games/demo-cards';
import { CARD_COUNTS, CARD_COLS, LEVEL_MIN, LEVEL_MAX } from '@/lib/games/cards';
import { ar } from '@/lib/format';

const LEVELS = [5, 10, 15, 20, 25, 30];

// صفحة تجربة مفتوحة: مفيش تسجيل دخول ومفيش مفتاح موديل.
// بتلعب اللعبة الحقيقية بنفس الكود اللي بيروح للطالب من لينك المشاركة.
export default function CardsDemoPage() {
  const [count, setCount] = useState(15);
  const [levelMin, setLevelMin] = useState(LEVEL_MIN);
  const [levelMax, setLevelMax] = useState(LEVEL_MAX);
  const [cols, setCols] = useState(2);
  const [round, setRound] = useState(0);
  const [preview, setPreview] = useState(null);

  // ?s=q|ok|bad|done&n=3&count=30&cols=3&min=10&max=20 — للتجربة والتصوير
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const num = (k, d) => (q.get(k) ? Number(q.get(k)) : d);
    setCount(num('count', 15));
    setLevelMin(num('min', LEVEL_MIN));
    setLevelMax(num('max', LEVEL_MAX));
    setCols(num('cols', 2));
    const st = q.get('s');
    if (st) setPreview({ openIndex: num('n', 2), pick: st === 'ok' ? 'correct' : st === 'bad' ? 'wrong' : null, done: st === 'done' });
  }, []);

  const spec = useMemo(() => ({
    title: 'الموقع الفلكي للوطن العربي',
    mechanic: 'cards',
    subject: 'دراسات اجتماعية',
    grade: 'السادس الابتدائي',
    settings: { count, cols, levelMin, levelMax, timer: 0 },
    items: DEMO_CARDS_ITEMS,
  }), [count, cols, levelMin, levelMax]);

  function apply(fn) { fn(); setRound((r) => r + 1); }

  return (
    <div className="lc-demo">
      <div className="lc-demo-head">
        <span className="lc-demo-brand">أُفُق</span>
        <span className="lc-demo-t">كروت الدرس</span>
      </div>
      <div className="lc-demo-bar">
        <label>
          الكروت
          <select value={count} onChange={(e) => apply(() => setCount(Number(e.target.value)))}>
            {CARD_COUNTS.map((n) => <option key={n} value={n}>{ar(n)}</option>)}
          </select>
        </label>
        <label>
          من مستوى
          <select value={levelMin} onChange={(e) => apply(() => { const v = Number(e.target.value); setLevelMin(v); if (v >= levelMax) setLevelMax(Math.min(LEVEL_MAX, v + 5)); })}>
            {LEVELS.map((n) => <option key={n} value={n}>{ar(n)}</option>)}
          </select>
        </label>
        <label>
          لأعلى مستوى
          <select value={levelMax} onChange={(e) => apply(() => { const v = Number(e.target.value); setLevelMax(v); if (v <= levelMin) setLevelMin(Math.max(LEVEL_MIN, v - 5)); })}>
            {LEVELS.map((n) => <option key={n} value={n}>{ar(n)}</option>)}
          </select>
        </label>
        <label>
          الأعمدة
          <select value={cols} onChange={(e) => apply(() => setCols(Number(e.target.value)))}>
            {CARD_COLS.map((n) => <option key={n} value={n}>{ar(n)}</option>)}
          </select>
        </label>
      </div>
      <div className="lc-demo-stage">
        <LessonCards key={`${count}-${levelMin}-${levelMax}-${cols}-${round}`} spec={spec} preview={preview} />
      </div>
      <p className="lc-demo-note">دي لعبة حقيقية: النقط بمستوى الكرت، والإجابة بتتصحح فورًا.</p>
    </div>
  );
}
