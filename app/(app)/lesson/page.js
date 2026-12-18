'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { usePrefs } from '@/lib/usePrefs';
import { useGenerate } from '@/lib/useGenerate';
import GenError from '@/components/GenError';
import { GRADES, SUBJECTS } from '@/lib/format';
import { LESSON_TEMPLATES, templateOf } from '@/lib/lesson-depth';
import { simsForLesson } from '@/lib/sims/match';

export default function LessonPage() {
  const router = useRouter();
  const [prefs, save] = usePrefs();
  const { busy, retrying, error, errorNext, generate } = useGenerate();
  const [lesson, setLesson] = useState('');
  const [duration, setDuration] = useState('45');
  const [template, setTemplate] = useState('standard');
  const [notes, setNotes] = useState('');
  const [localError, setLocalError] = useState('');
  const [paperBusy, setPaperBusy] = useState(false);
  const [paperText, setPaperText] = useState('');
  const [paperIssues, setPaperIssues] = useState([]);
  const [paperImage, setPaperImage] = useState('');
  const [paperRead, setPaperRead] = useState(null);

  // الدرس ممكن ييجي من خريطة المنهج: /lesson?lesson=...&subject=...&grade=...&page=...
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const name = params.get('lesson');
    if (name) setLesson(name);
    const page = params.get('page');
    if (page) setNotes(`الدرس من صفحة ${page} في الكتاب.`);
    const s = params.get('subject');
    const g = params.get('grade');
    if (s || g) save({ ...(s ? { subject: s } : {}), ...(g ? { grade: g } : {}) });
    // مرة واحدة عند الفتح
  }, []);


  // ---------- تحضير من ورق مكتوب بخط الإيد ----------
  function readAsBase64(file) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result || '').split(',')[1] || '');
      fr.onerror = () => reject(new Error('مقدرتش أقرا الصورة'));
      fr.readAsDataURL(file);
    });
  }

  async function previewPaper(file) {
    if (!file || paperBusy) return;
    setLocalError(''); setPaperText(''); setPaperIssues([]); setPaperRead(null);
    if (file.size > 8 * 1024 * 1024) { setLocalError('الصورة كبيرة (أكتر من ٨ ميجا). صوّرها بجودة أقل.'); return; }
    setPaperBusy(true);
    try {
      const base64 = await readAsBase64(file);
      setPaperImage(base64);
      const res = await fetch('/api/lesson/paper', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: base64, previewOnly: true }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'مقدرتش أقرا الورقة.');
      setPaperRead(d.read || null);
      setPaperText(d.text || '');
      setPaperIssues(d.issues || []);
      if (!d.ok) setLocalError('القراءة مش كفاية: ' + (d.issues || []).join('، '));
    } catch (e) {
      setLocalError(e.message);
    } finally {
      setPaperBusy(false);
    }
  }

  async function buildFromPaper() {
    if (!paperImage || paperBusy) return;
    setPaperBusy(true); setLocalError('');
    try {
      const res = await fetch('/api/lesson/paper', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: paperImage, text: paperText, subject: prefs.subject, grade: prefs.grade, duration: Number(duration) || 45, notes }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'ماحصلش التحضير.');
      if (d.id) router.push(`/works/${d.id}`);
      else setLocalError('التحضير اتولد بس ماحصلش حفظ. جرّب تاني.');
    } catch (e) {
      setLocalError(e.message);
    } finally {
      setPaperBusy(false);
    }
  }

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

        {(() => {
          const sim = simsForLesson({ subject: prefs.subject, grade: prefs.grade, lesson });
          if (!sim) return null;
          return (
            <div className="card" style={{ padding: 14, marginBottom: 12, background: 'var(--pink-50)' }}>
              <div className="between" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <div>
                  <b style={{ display: 'block' }}>المحاكاة جاهزة للدرس ده</b>
                  <span className="help">{sim.title} · {sim.subject}</span>
                </div>
                <Link className="btn sm" href={`/sims/${sim.id}`} style={{ textDecoration: 'none' }}>جرّب المحاكاة</Link>
              </div>
            </div>
          );
        })()}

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

        <GenError error={localError || error} next={errorNext} />

        <div style={{ flex: 1 }} />
        <div style={{ paddingBottom: 16 }}>
          <button className="btn" disabled={busy}
            onClick={() => {
              if (!String(lesson).trim()) { setLocalError('اكتب اسم الدرس الأول — ده الحاجة الوحيدة المطلوبة.'); return; }
              setLocalError('');
              generate('lesson', { lesson: String(lesson).trim(), duration: Number(duration), notes, template, templateSections: templateOf(template).sections, subject: prefs.subject, grade: prefs.grade });
            }}>
            {retrying ? 'الخدمة مشغولة — بيحاول تاني…' : busy ? 'بيحضّر…' : 'حضّر الدرس'}
          </button>

          <div className="card" style={{ padding: 12, marginTop: 14 }}>
            <b style={{ display: 'block', marginBottom: 6 }}>حضّر من ورق مكتوب</b>
            <p className="help" style={{ marginTop: 0 }}>
              صوّر كشكولك اللي كاتب فيه الدرس بخط إيدك. هنقرا الورق ونوريك النص الأول، وبعد ما توافق نعمل التحضير منه.
              التحضير بيتوسم «من ورقك» لأنه من ورقك مش من الكتاب. الصورة مش بتتخزن.
            </p>
            <input
              id="paper-file"
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => { const f = e.target.files && e.target.files[0]; if (f) previewPaper(f); e.target.value = ''; }}
              disabled={paperBusy}
              style={{ display: 'none' }}
            />
            <label htmlFor="paper-file" className="btn ghost" style={{ cursor: paperBusy ? 'default' : 'pointer', display: 'inline-flex' }}>
              {paperBusy ? 'بقرا الورق…' : (paperText ? 'صوّر ورقة تانية' : 'صوّر ورقة من الكاميرا')}
            </label>
            {paperBusy && <p className="help" style={{ marginTop: 8 }}>بقرا الورق… (ممكن تاخد لحد ٤٠ ثانية)</p>}
            {paperRead && (
              <p className="help" style={{ marginTop: 8 }}>
                اتقرأ {paperRead.words} كلمة{paperRead.unreadable ? `، منها ${paperRead.unreadable} كلمة مش واضحة` : ''}.
              </p>
            )}
            {paperText && (
              <>
                <label className="label" style={{ marginTop: 8, display: 'block' }}>النص اللي اتقرأ من ورقك (تقدر تعدّله قبل ما نحضّر)</label>
                <textarea className="input" rows={6} value={paperText} onChange={(e) => setPaperText(e.target.value)} style={{ width: '100%' }} />
                <div className="chips" style={{ marginTop: 8 }}>
                  <button className="btn" type="button" onClick={buildFromPaper} disabled={paperBusy || paperIssues.length > 0}>
                    {paperBusy ? 'بيحضّر…' : 'كمّل التحضير من النص ده'}
                  </button>
                  <button className="chip" type="button" onClick={() => { setPaperText(''); setPaperImage(''); setPaperRead(null); setPaperIssues([]); }} disabled={paperBusy}>
                    صوّر ورقة تانية
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
