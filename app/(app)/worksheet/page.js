'use client';
import { useState } from 'react';
import Link from 'next/link';
import { usePrefs } from '@/lib/usePrefs';
import { useGenerate } from '@/lib/useGenerate';
import GenError from '@/components/GenError';
import { GRADES, SUBJECTS } from '@/lib/format';

export default function WorksheetPage() {
  const [prefs, save] = usePrefs();
  const { busy, error, errorNext, generate } = useGenerate();
  const [lesson, setLesson] = useState('');
  const [count, setCount] = useState(6);

  return (
    <>
      <div className="head">
        <Link href="/home" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">ورقة عمل</span>
        <Link href="/home" className="chip">رجوع</Link>
      </div>
      <div className="body">
        <div className="field">
          <label className="label">الدرس</label>
          <input className="input" value={lesson} onChange={(e) => setLesson(e.target.value)}
            placeholder="مثال: جمع الكسور" />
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
          <label className="label">عدد التمارين</label>
          <input className="input" type="number" min="3" max="15" value={count}
            onChange={(e) => setCount(e.target.value)} />
        </div>
        <GenError error={error} next={errorNext} />
        <div style={{ flex: 1 }} />
        <div style={{ paddingBottom: 16 }}>
          <button className="btn" disabled={busy || !lesson.trim()}
            onClick={() => generate('worksheet', { lesson, subject: prefs.subject, grade: prefs.grade, count: Number(count) })}>
            {busy ? 'بيجهّز الورقة…' : 'اعمل ورقة العمل'}
          </button>
        </div>
      </div>
    </>
  );
}
