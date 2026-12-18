'use client';
import { useState } from 'react';
import Link from 'next/link';
import { usePrefs } from '@/lib/usePrefs';
import { GRADES, SUBJECTS, ar } from '@/lib/format';
import DeckSlide from '@/components/DeckSlide';
import FullscreenBox from '@/components/FullscreenBox';
import DeckPrintButton from '@/components/DeckPrint';
import { normalizeSlides } from '@/lib/slides-depth';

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
  const [note, setNote] = useState('');
  const [idx, setIdx] = useState(0);
  const [showNotes, setShowNotes] = useState(true);

  async function build() {
    setError(''); setNote(''); setDeck(null); setMeta(null); setBusy(true);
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
      // قراءة دفاعية: لو الرد جه فاضي أو مش JSON، بنقولها بكلام مفهوم
      const raw = await res.text();
      let data = {};
      if (raw) {
        try { data = JSON.parse(raw); } catch { throw new Error('الخدمة ماردّتش رد كامل. جرّب تاني.'); }
      }
      if (!res.ok) throw new Error(data.error || 'ماحصلش تجهيز العرض.');
      if (!data.deck?.slides?.length) throw new Error('ماحصلش تجهيز سلايدات للعرض. جرّب تاني.');
      setDeck(data.deck); setMeta(data.meta || null); setCached(Boolean(data.cached));
      setNote(data.note || ''); setIdx(0);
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
  const depth = normalizeSlides(deck || {});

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
            اختار درس، وهتلاقي سلايدات جاهزة وكلام تقوله في كل سلايد. تقدر تكبّر العرض على الشاشة، وتنزّله بوربوينت.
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
          {error && (
            <div className="err mt12" role="alert">
              {error}{' '}
              <button type="button" className="chip" onClick={build} disabled={busy}>جرّب تاني</button>
            </div>
          )}
        </div>

        {deck && (
          <div className="card mb12">
            <div className="row-between mb8">
              <div className="h">{deck.title || 'العرض'}</div>
              <span className="fs11 muted">{ar(slides.length)} سلايد</span>
            </div>
            {deck.subtitle && <div className="fs12 muted mb8">{deck.subtitle}</div>}
            {depth.contentCount > 0 && (
              <div className="fs11 muted mb8" style={{ lineHeight: 1.9 }}>
                كلام المعلم موجود في {ar(depth.withNotesAll)} من {ar(depth.total)} سلايد
                {depth.avgNotesChars ? ` (متوسط ${ar(depth.avgNotesChars)} حرف للسلايد)` : ''}
                {depth.withImages ? ` · فكرة صورة لـ${ar(depth.withImages)} سلايد` : ''}
                {depth.complete ? '' : ' — فيه سلايد من غير كلام معلم كامل، جرّب تولّد تاني.'}
              </div>
            )}
            {cached && <div className="fs11 muted mb8">اتبنى من نص الشرح المحفوظ للدرس — من غير توليد جديد.</div>}
            {note && <div className="fs11 muted mb8">{note}</div>}

            <FullscreenBox
              label="العرض"
              note="دوس «كبّر العرض» تشرح منه وانت واقف قدام الفصل."
              buttonLabel="كبّر العرض"
              rotateHint="لفّ الموبايل بالعرض عشان السلايد تبان أكبر"
              stageHeight="auto"
            >
              <div className="deck-stage">
                {slide ? <DeckSlide slide={slide} deck={deck} /> : null}
              </div>
            </FullscreenBox>

            <div className="deck-nav">
              <button className="chip" onClick={() => setIdx((i) => Math.max(0, i - 1))} disabled={idx === 0}>السابق</button>
              <button className="chip" onClick={() => setShowNotes((v) => !v)}>{showNotes ? 'اخفي الملاحظات' : 'ملاحظات المحاضر'}</button>
              <button className="chip" onClick={() => setIdx((i) => Math.min(slides.length - 1, i + 1))} disabled={idx >= slides.length - 1}>التالي</button>
            </div>

            {showNotes && (
              <div className="deck-notes">
                <div className="fs11 muted mb4">ملاحظات المحاضر — الكلام اللي تقوله</div>
                <div className="fs13" style={{ lineHeight: 2 }}>{slide?.notes || 'مفيش ملاحظات للسلايد ده.'}</div>
                {slide?.image && (
                  <div className="fs12" style={{ marginTop: 8, color: '#8A6B77' }}>
                    {slide.figure ? 'الرسمة اللي على السلايد بتتولّد من محتواه' : 'فكرة الصورة'}: {slide.image}
                  </div>
                )}
              </div>
            )}

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }} className="mt12">
              <button className="btn ghost" onClick={download} disabled={downloading}>
                {downloading ? <><span className="spinner" /> بنزّل…</> : 'نزّل PowerPoint (.pptx)'}
              </button>
              <DeckPrintButton deck={deck} />
            </div>
            {meta?.teacher && (
              <div className="fs11 muted mt8">هيتكتب على العرض: {meta.teacher}{meta.school ? ` — ${meta.school}` : ''}{meta.date ? ` — ${meta.date}` : ''}</div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
