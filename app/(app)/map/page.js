'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { usePrefs } from '@/lib/usePrefs';
import { ar } from '@/lib/format';
import PageHead from '@/components/PageHead';
import {
  subjectsInMap, gradesInMap, unitsFor, lessonsFor, hasUnits, bookOf, mapStats, searchLessons, lessonHref, TYPE_AR,
} from '@/lib/curriculum-map';

export default function MapPage() {
  const [prefs, save] = usePrefs();
  const subjects = subjectsInMap();
  const [subject, setSubject] = useState(prefs.subject && subjects.includes(prefs.subject) ? prefs.subject : subjects[0]);
  const grades = gradesInMap(subject);
  const [grade, setGrade] = useState(grades.includes(prefs.grade) ? prefs.grade : grades[0]);
  const units = useMemo(() => unitsFor(subject, grade), [subject, grade]);
  const [unit, setUnit] = useState('');
  const [q, setQ] = useState('');
  const [type, setType] = useState('');

  const lessons = useMemo(() => {
    const base = q.trim() ? searchLessons(q, 30) : lessonsFor(subject, grade, unit);
    return type ? base.filter((l) => l.type === type) : base;
  }, [subject, grade, unit, q, type]);

  const stats = useMemo(() => mapStats(), []);
  const book = bookOf(subject, grade);

  function pickSubject(s) {
    setSubject(s); setUnit(''); setQ('');
    const g = gradesInMap(s) || [];
    if (g.length && !g.includes(grade)) setGrade(g[0]);
    save({ subject: s });
  }
  function pickGrade(g) { setGrade(g); setUnit(''); setQ(''); save({ grade: g }); }

  return (
    <>
      <PageHead title="دروس المنهج" sub="اختار الدرس من الفهرس الرسمي بدل ما تكتبه بإيدك" />

      <div className="card" style={{ padding: 16, marginBottom: 14 }}>
        <div className="field">
          <label className="label">المادة</label>
          <div className="chips">
            {subjects.map((s) => (
              <button key={s} type="button" className={`chip ${subject === s ? 'on' : ''}`} onClick={() => pickSubject(s)}>{s}</button>
            ))}
          </div>
        </div>
        <div className="field">
          <label className="label">الصف</label>
          <div className="chips">
            {grades.map((g) => (
              <button key={g} type="button" className={`chip ${grade === g ? 'on' : ''}`} onClick={() => pickGrade(g)}>{g}</button>
            ))}
          </div>
        </div>
        {hasUnits(subject, grade) && (
          <div className="field">
            <label className="label">الوحدة</label>
            <div className="chips">
              {units.map((u) => (
                <button key={u.name} type="button" className={`chip ${unit === u.name ? 'on' : ''}`} onClick={() => { setUnit(u.name); setQ(''); }}>{u.name}</button>
              ))}
            </div>
          </div>
        )}
        <div className="field">
          <label className="label">نوع العنصر</label>
          <div className="chips">
            <button type="button" className={`chip ${type === '' ? 'on' : ''}`} onClick={() => setType('')}>الكل</button>
            {Object.entries(TYPE_AR).map(([k, label]) => (
              <button key={k} type="button" className={`chip ${type === k ? 'on' : ''}`} onClick={() => setType(k)}>{label}</button>
            ))}
          </div>
        </div>
        <div className="field">
          <label className="label">أو دوّر بالاسم</label>
          <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="مثال: مناخ مصر" />
        </div>
        <span className="help">
          {book ? `${book.subject} — ${book.grade}: ${ar(book.count)} عنصر` : ''}
          {q.trim() ? ` · نتيجة البحث في ${ar(stats.books)} كتاب` : ''}
          {' · '}أرقام الصفحات أرقام الكتاب المطبوعة.
        </span>
      </div>

      <div className="card" style={{ padding: 16 }}>
        {lessons.length === 0 && <p className="help">مفيش دروس بالاسم ده. جرّب كلمة أقل أو اختار من الوحدات.</p>}
        {lessons.map((l, i) => (
          <div key={`${l.subject}-${l.grade}-${l.title}-${i}`} style={{ borderTop: i ? '1px solid var(--line)' : 'none', padding: '10px 0', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 220px', minWidth: 0 }}>
              <div style={{ fontWeight: 700 }}>{l.title}</div>
              <div className="help" style={{ marginTop: 4 }}>
                {q.trim() ? `${l.subject} — ${l.grade} · ` : ''}{l.unit}
                {l.page ? ` · صفحة ${ar(l.page)}` : ''}
              </div>
            </div>
            <span className="chip">{TYPE_AR[l.type] || 'درس'}</span>
            <Link className="chip" href={`/lesson-status?lesson=${encodeURIComponent(l.title)}&subject=${encodeURIComponent(l.subject)}&grade=${encodeURIComponent(l.grade)}`}>حالة الدرس</Link>
            <Link className="btn" href={lessonHref(l)} style={{ textDecoration: 'none' }}>حضّر الدرس ده</Link>
          </div>
        ))}
      </div>
    </>
  );
}
