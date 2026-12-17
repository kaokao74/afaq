'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePrefs } from '@/lib/usePrefs';
import { GRADES, SUBJECTS, ar } from '@/lib/format';
import PageHead from '@/components/PageHead';
import { BANK_TYPES, TYPE_AR, LEVEL_AR, pickFromBank, pickLabel, bankStats } from '@/lib/question-bank';

const COUNTS = [20, 30, 40, 50];
const PICKS = [5, 10, 15, 20];

export default function BankPage() {
  const [prefs, save] = usePrefs();
  const [subject, setSubject] = useState(prefs.subject || '');
  const [grade, setGrade] = useState(prefs.grade || '');
  const [lesson, setLesson] = useState('');
  const [want, setWant] = useState(40);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [bank, setBank] = useState(null);
  const [savedWork, setSavedWork] = useState(null);
  const [info, setInfo] = useState('');
  const [mode, setMode] = useState('order');
  const [pickCount, setPickCount] = useState(10);
  const [minLevel, setMinLevel] = useState(1);
  const [maxLevel, setMaxLevel] = useState(5);
  const [types, setTypes] = useState([]);
  const [picked, setPicked] = useState(null);
  const [mode2, setMode2] = useState('lesson');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoRead, setPhotoRead] = useState(null);

  useEffect(() => { setSubject(prefs.subject || ''); setGrade(prefs.grade || ''); }, [prefs.subject, prefs.grade]);

  const stats = useMemo(() => (bank ? bankStats(bank.questions) : null), [bank]);

  function toggleType(t) {
    setTypes((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  }

  async function build(force = false) {
    if (!lesson.trim()) { setError('اكتب اسم الدرس زي ما هو في الكتاب.'); return; }
    setBusy(true); setError(''); setInfo(''); setPicked(null);
    try {
      const r = await fetch('/api/bank', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lesson, subject, grade, count: want, force }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setError(d.error || 'حصلت مشكلة.'); setBusy(false); return; }
      if (!Array.isArray(d.questions) || !d.questions.length) {
        setError(d.warning || 'البنك رجع فاضي. جرّب عدد أقل أو درس تاني.');
        setBusy(false);
        return;
      }
      setBank(d);
      const from = d.cached ? 'من المكتبة — من غير أي توليد' : 'اتولّد دلوقتي';
      setInfo(`${ar(d.questions.length)} سؤال ${from}${d.served?.differentSpec ? ' (بمواصفات مختلفة عن المطلوب)' : ''}${d.warning ? ' · ' + d.warning : ''}`);
      setSavedWork({ id: d.workId || null, note: d.workNote || null });
    } catch {
      setError('الشبكة قطعت. جرّب تاني.');
    }
    setBusy(false);
  }

  async function fromPhoto(file) {
    if (!file || photoBusy) return;
    setError(''); setInfo(''); setPhotoRead(null); setPicked(null);
    if (file.size > 8 * 1024 * 1024) { setError('الصورة كبيرة (أكتر من ٨ ميجا). صوّرها بجودة أقل.'); return; }
    setPhotoBusy(true);
    try {
      const base64 = await new Promise((resolve, reject) => {
        const fr = new FileReader();
        fr.onload = () => resolve(String(fr.result || '').split(',')[1] || '');
        fr.onerror = () => reject(new Error('مقدرتش أقرا الصورة'));
        fr.readAsDataURL(file);
      });
      const r = await fetch('/api/bank/photo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: base64, subject, grade, count: want }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setError(d.error || 'ماحصلش استخراج الأسئلة.'); return; }
      setBank(d);
      setPhotoRead(d.read || null);
      setInfo(`${ar(d.questions.length)} سؤال من الصورة — راجعهم من النص اللي اتقرأ.`);
    } catch (e) {
      setError(e.message || 'الشبكة قطعت.');
    } finally {
      setPhotoBusy(false);
    }
  }

  function pick() {
    if (!bank) return;
    const list = pickFromBank(bank.questions, { mode, count: pickCount, minLevel, maxLevel, types, seed: Date.now() % 100000 });
    setPicked({ list, label: pickLabel({ mode, count: pickCount, minLevel, maxLevel, types }) });
  }

  return (
    <>
      <PageHead title="بنك أسئلة الدرس" sub="أسئلة الدرس كلها مرتّبة من الأسهل للأصعب، وكل سؤال بإجابته" />
      <div className="card" style={{ padding: 16, marginBottom: 14 }}>
        <div className="chips" style={{ marginBottom: 10 }}>
          <button type="button" className={`chip ${mode2 === 'lesson' ? 'on' : ''}`} onClick={() => { setMode2('lesson'); setError(''); }}>من الدرس</button>
          <button type="button" className={`chip ${mode2 === 'photo' ? 'on' : ''}`} onClick={() => { setMode2('photo'); setError(''); }}>من صورة صفحة</button>
        </div>
        {mode2 === 'photo' && (
          <div className="card" style={{ padding: 14, marginBottom: 12, background: '#FFF4F8' }}>
            <b style={{ display: 'block', marginBottom: 6 }}>صوّر صفحة من الكتاب</b>
            <p className="help" style={{ marginTop: 0 }}>
              الأسئلة بتتولد من النص اللي في الصورة بس. الصورة بتتقري على السيرفر وبتتمسح بعد المعالجة — مش بتتخزن ولا بتترفع لمكان دائم.
            </p>
            <input
              id="bank-photo"
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => { const f = e.target.files && e.target.files[0]; if (f) fromPhoto(f); e.target.value = ''; }}
              disabled={photoBusy}
              style={{ display: 'none' }}
            />
            <label htmlFor="bank-photo" className="btn ghost" style={{ cursor: photoBusy ? 'default' : 'pointer', display: 'inline-flex' }}>
              {photoBusy ? 'بقرا الصورة…' : 'صوّر صفحة من الكاميرا'}
            </label>
            {photoBusy && <p className="help" style={{ marginTop: 8 }}>بقرا الصورة وأجهّز الأسئلة… (ممكن تاخد لحد ٤٠ ثانية)</p>}
            {photoRead && (
              <p className="help" style={{ marginTop: 8 }}>
                اتقرأ {photoRead.words} كلمة، ونسبة العربي {Math.round((photoRead.arabicRatio || 0) * 100)}٪.
              </p>
            )}
            {bank && bank.textPreview && (
              <details style={{ marginTop: 8 }}>
                <summary className="help" style={{ cursor: 'pointer' }}>شوف النص اللي اتقرأ</summary>
                <p className="help" style={{ marginTop: 6 }}>{bank.textPreview}</p>
              </details>
            )}
          </div>
        )}
        {mode2 === 'lesson' && (
        <>
        <div className="field">
          <label className="label">المادة والصف</label>
          <div className="chips">
            <select className="input" value={subject} onChange={(e) => { setSubject(e.target.value); save({ subject: e.target.value }); }}>
              <option value="">المادة</option>
              {SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select className="input" value={grade} onChange={(e) => { setGrade(e.target.value); save({ grade: e.target.value }); }}>
              <option value="">الصف</option>
              {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
        </div>
        <div className="field">
          <label className="label">اسم الدرس</label>
          <input className="input" value={lesson} onChange={(e) => setLesson(e.target.value)} placeholder="مثال: مناخ مصر" />
        </div>
        <div className="field">
          <label className="label">عدد الأسئلة في البنك</label>
          <div className="chips">
            {COUNTS.map((n) => (
              <button key={n} type="button" className={`chip ${want === n ? 'on' : ''}`} onClick={() => setWant(n)}>{ar(n)} سؤال</button>
            ))}
          </div>
          <span className="help">البنك بيتحفظ في المكتبة، فأي معلم يفتح نفس الدرس بياخده جاهز من غير توليد.</span>
        </div>
        <button className="btn" type="button" onClick={() => build(false)} disabled={busy}>
          {busy ? 'بجهّز البنك…' : 'جهّز بنك الدرس'}
        </button>
        {bank && (
          <button className="btn ghost" type="button" onClick={() => build(true)} disabled={busy} style={{ marginInlineStart: 8 }}>
            ولّد نسخة جديدة
          </button>
        )}
        </>
        )}
        {error && <p className="err" style={{ marginTop: 10 }}>{error}</p>}
        {info && <p className="help" style={{ marginTop: 10 }}>{info}</p>}
        {savedWork && savedWork.id && (
          <p className="help" style={{ marginTop: 4 }}>
            <Link href={`/works/${savedWork.id}`} style={{ color: 'var(--pink)', fontWeight: 700 }}>اتحفظ في أعمالي</Link> — هتلاقيه في «أعمالي» زي باقي الأدوات.
          </p>
        )}
        {savedWork && !savedWork.id && savedWork.note && (
          <p className="help" style={{ marginTop: 4 }}>{savedWork.note}</p>
        )}
        {bank && bank.sources && (
          <p className="help" style={{ marginTop: 6 }}>
            {ar(bank.sources.curriculum)} من المنهج · {ar(bank.sources.generated)} استرشادي — {bank.sources.explain}
          </p>
        )}
      </div>

      {bank && stats && (
        <>
          <div className="card" style={{ padding: 16, marginBottom: 14 }}>
            <div className="between" style={{ marginBottom: 10 }}>
              <b>{ar(stats.total)} سؤال</b>
              <span className="help">
                {BANK_TYPES.filter((t) => stats.byType[t]).map((t) => `${TYPE_AR[t]} ${ar(stats.byType[t])}`).join(' · ')}
              </span>
            </div>
            <div className="chips" style={{ marginBottom: 10 }}>
              {[1, 2, 3, 4, 5].map((lv) => (
                <span key={lv} className="chip">{LEVEL_AR[lv]}: {ar(stats.byLevel[lv] || 0)}</span>
              ))}
            </div>

            <label className="label">اختيار أسئلة من البنك</label>
            <div className="chips" style={{ marginBottom: 8 }}>
              <button type="button" className={`chip ${mode === 'order' ? 'on' : ''}`} onClick={() => setMode('order')}>بالترتيب من الأسهل</button>
              <button type="button" className={`chip ${mode === 'random' ? 'on' : ''}`} onClick={() => setMode('random')}>عشوائي</button>
              <button type="button" className={`chip ${mode === 'range' ? 'on' : ''}`} onClick={() => setMode('range')}>نطاق صعوبة</button>
            </div>
            <div className="chips" style={{ marginBottom: 8 }}>
              {PICKS.map((n) => (
                <button key={n} type="button" className={`chip ${pickCount === n ? 'on' : ''}`} onClick={() => setPickCount(n)}>{ar(n)} سؤال</button>
              ))}
            </div>
            <div className="chips" style={{ marginBottom: 8 }}>
              <select className="input" value={minLevel} onChange={(e) => setMinLevel(Number(e.target.value))}>
                {[1, 2, 3, 4, 5].map((lv) => <option key={lv} value={lv}>من: {LEVEL_AR[lv]}</option>)}
              </select>
              <select className="input" value={maxLevel} onChange={(e) => setMaxLevel(Number(e.target.value))}>
                {[1, 2, 3, 4, 5].map((lv) => <option key={lv} value={lv}>لـ: {LEVEL_AR[lv]}</option>)}
              </select>
            </div>
            <div className="chips" style={{ marginBottom: 10 }}>
              {BANK_TYPES.map((t) => (
                <button key={t} type="button" className={`chip ${types.includes(t) ? 'on' : ''}`} onClick={() => toggleType(t)}>{TYPE_AR[t]}</button>
              ))}
            </div>
            <button className="btn" type="button" onClick={pick}>اطلع الاختيار</button>
            {picked && (
              <>
                <p className="help" style={{ marginTop: 10 }}>{picked.label} — {ar(picked.list.length)} سؤال</p>
                <button className="btn ghost" type="button" onClick={() => window.print()} style={{ marginInlineStart: 8 }}>اطبع الاختيار</button>
              </>
            )}
          </div>

          {picked && (
            <div className="card" style={{ padding: 16, marginBottom: 14 }}>
              <b>الاختيار</b>
              {picked.list.map((q, i) => (
                <div key={q.id} style={{ borderTop: '1px solid var(--line)', padding: '10px 0' }}>
                  <div className="chips" style={{ marginBottom: 6 }}>
                    <span className="chip">{ar(i + 1)}</span>
                    <span className="chip">{TYPE_AR[q.type]}</span>
                    <span className="chip">{LEVEL_AR[q.level]}</span>
                    {q.page ? <span className="chip">صفحة {ar(q.page)}</span> : null}
                  </div>
                  <div style={{ fontWeight: 700, marginBottom: 4 }}>{q.prompt}</div>
                  {q.options?.length > 1 && (
                    <div className="help">{q.options.map((o) => (o === q.answer ? `✓ ${o}` : o)).join(' · ')}</div>
                  )}
                  <div className="help" style={{ marginTop: 4 }}>الإجابة: {q.answer}</div>
                  {q.why ? <div className="help">ليه: {q.why}</div> : null}
                </div>
              ))}
            </div>
          )}

          <div className="card" style={{ padding: 16 }}>
            <b style={{ display: 'block', marginBottom: 8 }}>البنك كامل — من الأسهل للأصعب</b>
            {bank.questions.map((q, i) => (
              <div key={q.id} style={{ borderTop: '1px solid var(--line)', padding: '10px 0' }}>
                <div className="chips" style={{ marginBottom: 6 }}>
                  <span className="chip">{ar(i + 1)}</span>
                  <span className="chip">{TYPE_AR[q.type]}</span>
                  <span className="chip">{LEVEL_AR[q.level]}</span>
                  {q.page ? <span className="chip">صفحة {ar(q.page)}</span> : null}
                  <span className="chip" style={{ opacity: q.source === 'curriculum' ? 1 : 0.7 }}>
                    {q.source === 'curriculum' ? 'من المنهج' : 'استرشادي'}
                  </span>
                </div>
                <div style={{ fontWeight: 700 }}>{q.prompt}</div>
                {q.options?.length > 1 && <div className="help">{q.options.join(' · ')}</div>}
                <details style={{ marginTop: 4 }}>
                  <summary className="help" style={{ cursor: 'pointer' }}>الإجابة</summary>
                  <div className="help">{q.answer}{q.why ? ` — ${q.why}` : ''}</div>
                </details>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}
