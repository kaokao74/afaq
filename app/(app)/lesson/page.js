'use client';
import { useState } from 'react';
import Link from 'next/link';
import { usePrefs } from '@/lib/usePrefs';
import { useGenerate } from '@/lib/useGenerate';
import GenError from '@/components/GenError';
import { GRADES, SUBJECTS } from '@/lib/format';
import { LESSON_TEMPLATES, templateOf } from '@/lib/lesson-depth';

export default function LessonPage() {
  const [prefs, save] = usePrefs();
  const { busy, error, errorNext, generate } = useGenerate();
  const [lesson, setLesson] = useState('');
  const [duration, setDuration] = useState('45');
  const [template, setTemplate] = useState('standard');
  const [notes, setNotes] = useState('');

  return (
    <>
      <div className="head">
        <Link href="/home" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">تحضير درس</span>
        <Link href="/home" className="chip">رجوع</Link>
      </div>
      <div className="body">
        <div className="field">
          <label className="label">اسم الدرس</label>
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
          <label className="label">قالب التحضير</label>
          <div className="chips">
            {LESSON_TEMPLATES.map((t) => (
              <button key={t.key} className={`chip ${template === t.key ? 'on' : ''}`}
                onClick={() => setTemplate(t.key)}>{t.label}</button>
            ))}
          </div>
          <div className="help" style={{ marginTop: 4 }}>
            الأقسام: {templateOf(template).sections.join(' · ')}
          </div>
        </div>

        <div className="field">
          <label className="label">مدة الحصة</label>
          <select className="select" value={duration} onChange={(e) => setDuration(e.target.value)}>
            <option value="40">٤٠ دقيقة</option>
            <option value="45">٤٥ دقيقة</option>
            <option value="60">٦٠ دقيقة</option>
            <option value="90">٩٠ دقيقة</option>
          </select>
        </div>

        <div className="field">
          <label className="label">ملاحظات (اختياري)</label>
          <textarea className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)}
            placeholder="مثال: الفصل فيه ٤٠ طالب، ومفيش إنترنت." />
        </div>

        <GenError error={error} next={errorNext} />

        <div style={{ flex: 1 }} />
        <div style={{ paddingBottom: 16 }}>
          <button className="btn" disabled={busy || !lesson.trim()}
            onClick={() => generate('lesson', { lesson, duration: Number(duration), notes, template, templateSections: templateOf(template).sections, subject: prefs.subject, grade: prefs.grade })}>
            {busy ? 'بيحضّر…' : 'حضّر الدرس'}
          </button>
        </div>
      </div>
    </>
  );
}
