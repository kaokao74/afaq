'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePrefs } from '@/lib/usePrefs';
import { ar } from '@/lib/format';
import PageHead from '@/components/PageHead';

export default function LessonStatusPage() {
  const [prefs] = usePrefs();
  const [lesson, setLesson] = useState('');
  const [subject, setSubject] = useState(prefs.subject || '');
  const [grade, setGrade] = useState(prefs.grade || '');
  const [busy, setBusy] = useState(false);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  async function load(l, s, g) {
    setBusy(true); setError('');
    try {
      const q = new URLSearchParams({ lesson: l, subject: s, grade: g });
      const res = await fetch(`/api/lesson-status?${q.toString()}`);
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setError(d.error || 'ماحصلش قراءة حالة الدرس'); setData(null); }
      else setData(d);
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const l = params.get('lesson');
    const s = params.get('subject');
    const g = params.get('grade');
    if (l) setLesson(l);
    if (s) setSubject(s);
    if (g) setGrade(g);
    if (l) load(l, s || '', g || '');
    // مرة واحدة عند الفتح
  }, []);

  return (
    <>
      <PageHead title="الدرس كامل ولا ناقص" sub="إيه الجاهز للدرس ده وإيه اللي لسه محتاج يتعمل" />

      <div className="card" style={{ padding: 16, marginBottom: 14 }}>
        <div className="field">
          <label className="label">الدرس</label>
          <input className="input" value={lesson} onChange={(e) => setLesson(e.target.value)} placeholder="اسم الدرس زي ما هو في الكتاب" />
        </div>
        <button className="btn" type="button" disabled={busy || !lesson.trim()} onClick={() => load(lesson, subject, grade)}>
          {busy ? 'بيفحص…' : 'افحص الدرس'}
        </button>
        {error && <p className="err" style={{ marginTop: 10 }}>{error}</p>}
      </div>

      {data && (
        <>
          <div className="card" style={{ padding: 16, marginBottom: 14 }}>
            <b>{data.headline}</b>
            <div className="chips" style={{ marginTop: 10 }}>
              <span className="chip">{ar(data.percent)}٪ جاهز</span>
              {data.hasPages ? <span className="chip">الدرس مفهرس</span> : <span className="chip">الدرس مش في الفهرس</span>}
              {data.sqlMissing ? <span className="chip">الميديا محتاجة خطوة SQL</span> : null}
            </div>
            {data.next && (
              <Link
                className="btn"
                href={data.next.key === 'media' ? '/media' : `${data.next.href}?lesson=${encodeURIComponent(data.lesson)}`}
                style={{ textDecoration: 'none', marginTop: 10, display: 'inline-block' }}
              >
                كمّل: {data.next.label}
              </Link>
            )}
          </div>

          <div className="card" style={{ padding: 16, marginBottom: 14 }}>
            <b style={{ display: 'block', marginBottom: 8 }}>سبورة الحصة</b>
            <p className="help" style={{ marginBottom: 8 }}>افتح سبورة الدرس واكتب عليها قدام الفصل — بتتحفظ في المتصفح.</p>
            <Link className="btn" href={`/board?lesson=${encodeURIComponent(data.lesson)}`} style={{ textDecoration: 'none' }}>افتح السبورة</Link>
          </div>

          <div className="card" style={{ padding: 16 }}>
            {data.items.map((it, i) => (
              <div key={it.key} style={{ borderTop: i ? '1px solid var(--line)' : 'none', padding: '10px 0', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <span className="chip" style={{ background: it.ready ? '#E7F8EF' : '#FFF1F5', color: it.ready ? '#0B6B3A' : '#B93263' }}>
                  {it.ready ? 'جاهز' : 'ناقص'}
                </span>
                <div style={{ flex: '1 1 200px' }}>
                  <div style={{ fontWeight: 700 }}>{it.label}</div>
                  {it.ready && it.count ? <div className="help">{ar(it.count)} {it.unit || ''}</div> : null}
                </div>
                <Link className="chip" href={`${it.href}?lesson=${encodeURIComponent(data.lesson)}`}>افتح</Link>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}
