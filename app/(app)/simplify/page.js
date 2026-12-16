'use client';
import { useState } from 'react';
import Link from 'next/link';
import { usePrefs } from '@/lib/usePrefs';
import { useGenerate } from '@/lib/useGenerate';
import GenError from '@/components/GenError';
import { GRADES, SUBJECTS } from '@/lib/format';

export default function SimplifyPage() {
  const [prefs, save] = usePrefs();
  const { busy, error, errorNext, generate } = useGenerate();
  const [concept, setConcept] = useState('');

  return (
    <>
      <div className="head">
        <Link href="/home" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">تبسيط مفهوم</span>
        <Link href="/home" className="chip">رجوع</Link>
      </div>
      <div className="body">
        <div className="field">
          <label className="label">المفهوم</label>
          <input className="input" value={concept} onChange={(e) => setConcept(e.target.value)}
            placeholder="مثال: الكسر المتكافئ" />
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
        <GenError error={error} next={errorNext} />
        <div style={{ flex: 1 }} />
        <div style={{ paddingBottom: 16 }}>
          <button className="btn" disabled={busy || !concept.trim()}
            onClick={() => generate('simplify', { concept, subject: prefs.subject, grade: prefs.grade })}>
            {busy ? 'بيشرح…' : 'بسّط المفهوم'}
          </button>
        </div>
      </div>
    </>
  );
}
