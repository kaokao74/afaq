'use client';
import { useState } from 'react';
import Link from 'next/link';
import { usePrefs } from '@/lib/usePrefs';
import { GRADES, SUBJECTS, ar } from '@/lib/format';

// ===========================================================
// عروض PowerPoint — تختار درس محفوظ أو موضوع جديد، تشوف السلايدات،
// وبعدها تنزّل .pptx فيه ملاحظات المحاضر
// ===========================================================
export default function PresentationsClient({ lessons = [] }) {
  const [prefs, save] = usePrefs();
  const [mode, setMode] = useState(lessons.length ? 'saved' : 'new');
  const [lessonId, setLessonId] = useState(lessons[0]?.id || '');
  const [topic, setTopic] = useState('');
  const [busy, setBusy] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');
  const [deck, setDeck] = useState(null);
  const [meta, setMeta] = useState(null);
  const [cached, setCached] = useState(false);
  const [idx, setIdx] = useState(0);
  const [showNotes, setShowNotes] = useState(true);

  async function build() {
    setError(''); setDeck(null); setMeta(null); setBusy(true);
    try {
      const payload = mode === 'saved'
        ? { generationId: lessonId }
        : { lesson: topic.trim(), subject: prefs.subject, grade: prefs.grade };
      if (mode === 'new' && !payload.lesson) throw new Error('اكتب اسم الدرس الأول.');
      if (mode === 'saved' && !payload.generationId) throw new Error('اختار درس من القايمة.');

      const res = await fetch('/api/presentations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ماحصلش تجهيز العرض.');
      setDeck(data.deck); setMeta(data.meta || null); setCached(Boolean(data.cached)); setIdx(0);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function download() {
    if (!deck) return;
    setError(''); setDownloading(true);
    try {
      const res = await fetch('/api/presentations/pptx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deck }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'ماحصلش تنزيل الملف.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'afaq-presentation.pptx';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (e) {
      setError(e.message);
    } finally {
      setDownloading(false);
    }
  }

  const slides = deck?.slides || [];
  const slide = slides[idx] || null;

  return (
    <>
      <div className="head">
        <Link href="/home" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">عروض PowerPoint</span>
        <Link href="/home" className="chip">رجوع</Link>
      </div>

      <div className="body">
        <div className="card mb12">
          <div className="h mb8">جهّز عرض تشرح منه</div>
          <p className="fs12 muted" style={{ lineHeight: 2, marginTop: 0 }}>
            العرض بيتجهّز من نص شرح الدرس نفسه اللي الفيديو بيستخدمه — يعني الشرح في الملاحظات كلام حقيقي تقوله للفصل،
            ومش بتدفع نداء موديل زيادة لو الدرس اتشرح قبل كده.
          </p>

          <div className="chips mb12">
            <button className={`chip ${mode === 'saved' ? 'on' : ''}`} onClick={() => setMode('saved')}>من درس محفوظ</button>
            <button className={`chip ${mode === 'new' ? 'on' : ''}`} onClick={() => setMode('new')}>موضوع جديد</button>
          </div>

          {mode === 'saved' ? (
            lessons.length ? (
              <div className="field" style={{ marginBottom: 0 }}>
                <label className="label" htmlFor="pres-lesson">الدرس</label>
                <select id="pres-lesson" className="input" value={lessonId} onChange={(e) => setLessonId(e.target.value)}>
                  {lessons.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.title}{l.subject ? ` — ${l.subject}` : ''}{l.grade ? ` — ${l.grade}` : ''}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="card" style={{ background: 'var(--pink-50, #FFF1F6)' }}>
                <div className="fs13" style={{ fontWeight: 700, marginBottom: 6 }}>مفيش دروس محفوظة لسه</div>
                <p className="fs12 muted" style={{ margin: 0, lineHeight: 2 }}>
                  اعمل تحضير درس الأول، وبعدها ترجع هنا وتلاقيه في القايمة.{' '}
                  <Link href="/lesson" style={{ color: 'var(--pink)', fontWeight: 700 }}>تحضير درس</Link>
                </p>
              </div>
            )
          ) : (
            <>
              <div className="field">
                <label className="label" htmlFor="pres-topic">اسم الدرس</label>
                <input id="pres-topic" className="input" value={topic} onChange={(e) => setTopic(e.target.value)}
                  placeholder="اسم الدرس" />
              </div>
              <div className="field">
                <label className="label">المادة</label>
                <div className="chips">
                  {SUBJECTS.map((s) => (
                    <button key={s} className={`chip ${prefs.subject === s ? 'on' : ''}`}
                      onClick={() => save({ subject: s })}>{s}</button>
                  ))}
                </div>
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label className="label" htmlFor="pres-grade">الصف</label>
                <select id="pres-grade" className="input" value={prefs.grade} onChange={(e) => save({ grade: e.target.value })}>
                  {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
            </>
          )}

          <button className="btn mt12" onClick={build} disabled={busy}>
            {busy ? <><span className="spinner" /> بجهّز العرض…</> : 'جهّز العرض'}
          </button>
          {error && <div className="err mt12" role="alert">{error}</div>}
        </div>

        {deck && (
          <div className="card mb12">
            <div className="row-between mb8">
              <div className="h">{deck.title || 'العرض'}</div>
              <span className="fs11 muted">{ar(slides.length)} سلايد</span>
            </div>
            {deck.subtitle && <div className="fs12 muted mb8">{deck.subtitle}</div>}
            {cached && <div className="fs11 muted mb8">اتبنى من نص الشرح المحفوظ للدرس — من غير نداء موديل جديد.</div>}

            <div className="deck-stage">
              {slide ? (
                <div className="deck-slide">
                  <div className="deck-slide-title">{slide.title}</div>
                  <ul className="deck-slide-points">
                    {(slide.bullets || []).map((b, i) => <li key={i}>{b}</li>)}
                  </ul>
                  <div className="deck-slide-num">{ar(idx + 1)} / {ar(slides.length)}</div>
                </div>
              ) : null}
            </div>

            <div className="deck-nav">
              <button className="chip" onClick={() => setIdx((i) => Math.max(0, i - 1))} disabled={idx === 0}>السابق</button>
              <button className="chip" onClick={() => setShowNotes((v) => !v)}>{showNotes ? 'اخفي الملاحظات' : 'ملاحظات المحاضر'}</button>
              <button className="chip" onClick={() => setIdx((i) => Math.min(slides.length - 1, i + 1))} disabled={idx >= slides.length - 1}>التالي</button>
            </div>

            {showNotes && (
              <div className="deck-notes">
                <div className="fs11 muted mb4">ملاحظات المحاضر — الكلام اللي تقوله</div>
                <div className="fs13" style={{ lineHeight: 2 }}>{slide?.notes || 'مفيش ملاحظات للسلايد ده.'}</div>
              </div>
            )}

            <button className="btn ghost mt12" onClick={download} disabled={downloading}>
              {downloading ? <><span className="spinner" /> بنزّل…</> : 'نزّل PowerPoint (.pptx)'}
            </button>
            {meta?.teacher && (
              <div className="fs11 muted mt8">هيتكتب على العرض: {meta.teacher}{meta.school ? ` — ${meta.school}` : ''}{meta.date ? ` — ${meta.date}` : ''}</div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
