'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { usePrefs } from '@/lib/usePrefs';
import { GRADES, SUBJECTS, ar } from '@/lib/format';
import { MAX_PAGES } from '@/lib/shoot';

// ===========================================================
// صوّر الدرس: من كاميرا الموبايل لخطة درس جاهزة.
// الصور بتتصغّر في المتصفح قبل الرفع (أسرع وأرخص)،
// والنص بيتقرا على السيرفر، والخطة بتتجهز وتتحفظ في «أعمالي».
// ===========================================================

async function shrink(file, maxSide = 1500, quality = 0.72) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  if (bitmap.close) bitmap.close();
  return canvas.toDataURL('image/jpeg', quality);
}

export default function ShootPage() {
  const [prefs, save] = usePrefs();
  const [shots, setShots] = useState([]);
  const [lesson, setLesson] = useState('');
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState('');
  const [error, setError] = useState('');
  const inputRef = useRef(null);
  const router = useRouter();

  async function addFiles(files) {
    setError('');
    const list = Array.from(files || []).slice(0, MAX_PAGES - shots.length);
    if (!list.length) return;
    setBusy(true);
    setStage('بصغّر الصور…');
    try {
      const next = [];
      for (const f of list) {
        if (!f.type.startsWith('image/')) continue;
        next.push(await shrink(f));
      }
      setShots((s) => [...s, ...next].slice(0, MAX_PAGES));
    } catch (e) {
      setError('مقدرتش أقرا الصورة دي. جرّب صورة تانية.');
    } finally {
      setBusy(false);
      setStage('');
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  async function go() {
    if (!shots.length) { setError('صوّر صفحة واحدة على الأقل.'); return; }
    setBusy(true); setError('');
    setStage(`بقرا ${ar(shots.length)} صفحة…`);
    try {
      const res = await fetch('/api/shoot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ images: shots, lesson: lesson.trim(), subject: prefs.subject, grade: prefs.grade }),
      });
      setStage('بجهّز خطة الدرس…');
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'ماحصلش تجهيز الخطة.');
      router.push(`/works/${data.id}`);
    } catch (e) {
      setError(e.message);
      setBusy(false);
      setStage('');
    }
  }

  return (
    <>
      <div className="head">
        <Link href="/home" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">صوّر الدرس</span>
        <Link href="/works" className="chip">أعمالي</Link>
      </div>

      <div className="body">
        <div className="card mb12">
          <div className="h mb8">صوّر صفحات الدرس</div>
          <p className="fs12 muted" style={{ marginTop: 0, lineHeight: 2 }}>
            من ١ لـ{ar(MAX_PAGES)} صور من كتاب المدرسة. بنقرا النص ونطلع خطة درس كاملة، وبتتحفظ في «أعمالي».
            صوّر في نور كويس وخلي الصفحة كلها في الكادر.
          </p>

          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            capture="environment"
            multiple
            onChange={(e) => addFiles(e.target.files)}
            style={{ display: 'none' }}
            id="shoot-input"
          />

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn" disabled={busy || shots.length >= MAX_PAGES}
              onClick={() => inputRef.current && inputRef.current.click()}>
              {shots.length ? 'زوّد صفحة' : 'صوّر صفحة'}
            </button>
            {shots.length > 0 && (
              <button type="button" className="btn sm ghost" onClick={() => setShots([])} disabled={busy}>امسح الكل</button>
            )}
            <span className="help" style={{ margin: 0, alignSelf: 'center' }}>
              {ar(shots.length)} من {ar(MAX_PAGES)} صفحة
            </span>
          </div>

          {shots.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(84px, 1fr))', gap: 8, marginTop: 12 }}>
              {shots.map((src, i) => (
                <div key={i} style={{ position: 'relative' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt={`صفحة ${ar(i + 1)}`} style={{ width: '100%', borderRadius: 10, border: '1px solid #F6C6D8' }} />
                  <button type="button" className="chip sm" style={{ position: 'absolute', top: 4, insetInlineStart: 4 }}
                    onClick={() => setShots((s) => s.filter((_, j) => j !== i))} disabled={busy}>حذف</button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card mb12">
          <div className="field">
            <label className="label" htmlFor="sh-lesson">اسم الدرس (اختياري — لو سيبته فاضي بنجيبه من الصفحة)</label>
            <input id="sh-lesson" className="input" value={lesson} onChange={(e) => setLesson(e.target.value)}
              placeholder="مثال: مناخ مصر" />
          </div>
          <div className="field">
            <label className="label">المادة</label>
            <div className="chips">
              {SUBJECTS.map((s) => (
                <button key={s} type="button" className={`chip ${prefs.subject === s ? 'on' : ''}`} onClick={() => save({ subject: s })}>{s}</button>
              ))}
            </div>
          </div>
          <div className="field">
            <label className="label" htmlFor="sh-grade">الصف</label>
            <select id="sh-grade" className="input" value={prefs.grade} onChange={(e) => save({ grade: e.target.value })}>
              {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>

          <button type="button" className="btn" onClick={go} disabled={busy || !shots.length}>
            {busy ? (stage || 'بجهّز…') : 'اقرا واعمل خطة الدرس'}
          </button>
          {busy && stage && <div className="help" style={{ marginTop: 8 }}>{stage}</div>}
          {error && <div className="err mt12" role="alert">{error}</div>}
        </div>
      </div>
    </>
  );
}
