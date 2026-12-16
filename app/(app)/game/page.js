'use client';
import { useState } from 'react';
import Link from 'next/link';
import { usePrefs } from '@/lib/usePrefs';
import { useGenerate } from '@/lib/useGenerate';
import GenError from '@/components/GenError';
import { GRADES, SUBJECTS } from '@/lib/format';

const TYPES = [
  { id: 'mcq', label: 'اختيار من متعدد' },
  { id: 'match', label: 'مطابقة' },
];

export default function GamePage() {
  const [prefs, save] = usePrefs();
  const { busy, error, errorNext, generate } = useGenerate();
  const [lesson, setLesson] = useState('');
  const [gameType, setGameType] = useState('mcq');
  const [count, setCount] = useState(8);

  return (
    <>
      <div className="head">
        <Link href="/home" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">لعبة الدرس</span>
        <Link href="/home" className="chip">رجوع</Link>
      </div>
      <div className="body">
        <div className="field">
          <label className="label">الدرس</label>
          <input className="input" value={lesson} onChange={(e) => setLesson(e.target.value)}
            placeholder="مثال: الكسور المتكافئة" />
        </div>

        <div className="field">
          <label className="label">المادة</label>
          <div className="chips">
            {SUBJECTS.slice(0, 4).map((s) => (
              <button key={s} className={`chip ${prefs.subject === s ? 'on' : ''}`}
                onClick={() => save({ subject: s })}>{s}</button>
            ))}
          </div>
        </div>

        <div className="field">
          <label className="label">الصف</label>
          <select className="select" value={prefs.grade} onChange={(e) => save({ grade: e.target.value })}>
            {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        </div>

        <div className="field">
          <label className="label">نوع اللعبة</label>
          <div className="chips">
            {TYPES.map((t) => (
              <button key={t.id} className={`chip ${gameType === t.id ? 'on' : ''}`}
                onClick={() => setGameType(t.id)}>{t.label}</button>
            ))}
          </div>
        </div>

        <div className="field">
          <label className="label">عدد الأسئلة / الأزواج</label>
          <input className="input" type="number" min="4" max="20" value={count}
            onChange={(e) => setCount(e.target.value)} />
        </div>

        <GenError error={error} next={errorNext} />

        <div style={{ flex: 1 }} />
        <div style={{ paddingBottom: 16 }}>
          <button className="btn" disabled={busy || !lesson.trim()}
            onClick={() => generate('game', {
              lesson, subject: prefs.subject, grade: prefs.grade,
              gameType, count: Number(count),
            })}>
            {busy ? 'بيجهّز اللعبة…' : 'اعمل اللعبة'}
          </button>
        </div>
      </div>
    </>
  );
}
