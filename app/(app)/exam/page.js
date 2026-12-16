'use client';
import { useState } from 'react';
import Link from 'next/link';
import { usePrefs } from '@/lib/usePrefs';
import { useGenerate, difficultySplit } from '@/lib/useGenerate';
import GenError from '@/components/GenError';
import { GRADES, SUBJECTS } from '@/lib/format';

export default function ExamPage() {
  const [prefs, save] = usePrefs();
  const { busy, error, errorNext, generate } = useGenerate();
  const [lesson, setLesson] = useState('');
  const [mcq, setMcq] = useState(6);
  const [tf, setTf] = useState(2);
  const [essay, setEssay] = useState(2);
  const [preset, setPreset] = useState('balanced');

  const total = Number(mcq) + Number(tf) + Number(essay);

  return (
    <>
      <div className="head">
        <Link href="/home" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">أسئلة واختبار</span>
        <Link href="/home" className="chip">رجوع</Link>
      </div>
      <div className="body">
        <div className="field">
          <label className="label">الدرس أو الوحدة</label>
          <input className="input" value={lesson} onChange={(e) => setLesson(e.target.value)}
            placeholder="مثال: وحدة الكسور" />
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

        <div style={{ display: 'flex', gap: 10 }}>
          <div className="field" style={{ flex: 1 }}>
            <label className="label">اختيار من متعدد</label>
            <input className="input" type="number" min="0" max="20" value={mcq} onChange={(e) => setMcq(e.target.value)} />
          </div>
          <div className="field" style={{ flex: 1 }}>
            <label className="label">صح وخطأ</label>
            <input className="input" type="number" min="0" max="20" value={tf} onChange={(e) => setTf(e.target.value)} />
          </div>
          <div className="field" style={{ flex: 1 }}>
            <label className="label">مقالي</label>
            <input className="input" type="number" min="0" max="20" value={essay} onChange={(e) => setEssay(e.target.value)} />
          </div>
        </div>

        <div className="field">
          <label className="label">توزيع الصعوبة</label>
          <select className="select" value={preset} onChange={(e) => setPreset(e.target.value)}>
            <option value="balanced">متوازن</option>
            <option value="easy">سهل أكتر</option>
            <option value="hard">صعب أكتر</option>
          </select>
          <span className="help">الإجمالي: {total} سؤال</span>
        </div>

        <GenError error={error} next={errorNext} />

        <div style={{ flex: 1 }} />
        <div style={{ paddingBottom: 16 }}>
          <button className="btn" disabled={busy || total === 0}
            onClick={() => generate('exam', {
              lesson, subject: prefs.subject, grade: prefs.grade,
              mcq: Number(mcq), tf: Number(tf), essay: Number(essay),
              difficulty: difficultySplit(total, preset),
            })}>
            {busy ? 'بيجهّز الأسئلة…' : 'اعمل الامتحان'}
          </button>
        </div>
      </div>
    </>
  );
}
