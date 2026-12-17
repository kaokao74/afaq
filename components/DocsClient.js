'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePrefs } from '@/lib/usePrefs';
import { GRADES, SUBJECTS } from '@/lib/format';
import { DOC_TYPES, docSpec } from '@/lib/docs';
import UsageBar from '@/components/UsageBar';

// مستندات صفّية: تذكرة خروج، رسالة لولي أمر، روبرك، ورقة عمل سريعة.
// كل مستند بيتحفظ في «أعمالي» على طول، ويتصدّر Word أو يطبع A4.
export default function DocsClient() {
  const [prefs] = usePrefs();
  const [docType, setDocType] = useState('exit');
  const [lesson, setLesson] = useState('');
  const [notes, setNotes] = useState('');
  const [subject, setSubject] = useState(prefs.subject || SUBJECTS[0]);
  const [grade, setGrade] = useState(prefs.grade || GRADES[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [doc, setDoc] = useState(null);
  const [showAnswers, setShowAnswers] = useState(true);
  const [touched, setTouched] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  // المادة والصف بيمشوا ورا المحفوظ للمعلم، إلا لو هو غيّر بنفسه
  useEffect(() => {
    if (touched) return;
    if (prefs.subject) setSubject(prefs.subject);
    if (prefs.grade) setGrade(prefs.grade);
  }, [prefs.subject, prefs.grade, touched]);

  // عدّاد ثواني حقيقي طول التجهيز
  useEffect(() => {
    if (!busy) { setElapsed(0); return undefined; }
    const t = setInterval(() => setElapsed((v) => v + 1), 1000);
    return () => clearInterval(t);
  }, [busy]);

  const spec = docSpec(docType);

  async function generate() {
    if (busy) return;
    if (!lesson.trim()) { setError('اكتب اسم الدرس أو الموضوع الأول.'); return; }
    setBusy(true);
    setError('');
    setDoc(null);
    const ctrl = new AbortController();
    const kill = setTimeout(() => ctrl.abort(), 95000);
    try {
      const res = await fetch('/api/docs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ docType, lesson: lesson.trim(), subject, grade, notes: notes.trim() }),
        signal: ctrl.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'المستند مطلعش. جرّب تاني.');
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('afaq-usage-changed'));
      setDoc(data);
    } catch (e) {
      if (e && e.name === 'AbortError') {
        setError('التجهيز عدّى ٩٥ ثانية وقفلناه. المستند ممكن يكون اتحفظ في «أعمالي» — بُص هناك الأول، وبعدها جرّب تاني.');
      } else {
        setError(e.message);
      }
    } finally {
      clearTimeout(kill);
      setBusy(false);
    }
  }

  return (
    <>
      <div className="head">
        <Link href="/home" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">مستندات صفّية</span>
        <Link href="/works" className="chip">أعمالي</Link>
      </div>

      <div className="body">
        <div style={{ marginBottom: 10 }}><UsageBar compact /></div>

        <p className="help" style={{ marginTop: 0 }}>
          أربع مستندات بتستخدمها كل يوم. كل مستند بياخد توليد واحد، وبيتحفظ في «أعمالي» عشان تصدّره Word أو تطبعه A4.
        </p>

        <div className="chips" style={{ marginBottom: 10 }}>
          {DOC_TYPES.map((d) => (
            <button key={d.id} type="button" className={'chip' + (docType === d.id ? ' on' : '')}
              onClick={() => { setDocType(d.id); setDoc(null); setError(''); }}>
              {d.label}
            </button>
          ))}
        </div>
        <p className="help" style={{ marginTop: 0 }}>{spec?.hint || ''}</p>

        <div className="card" style={{ padding: 14 }}>
          <div className="field">
            <label className="label" htmlFor="doc-lesson">الدرس أو الموضوع</label>
            <input id="doc-lesson" className="input" value={lesson} onChange={(e) => setLesson(e.target.value)}
              placeholder="مثال: الكسور المتكافئة" />
          </div>
          <div className="cls-row" style={{ marginTop: 0 }}>
            <div className="field" style={{ flex: '1 1 150px', margin: 0 }}>
              <label className="label" htmlFor="doc-subject">المادة</label>
              <select id="doc-subject" className="select" value={subject} onChange={(e) => { setTouched(true); setSubject(e.target.value); }}>
                {SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="field" style={{ flex: '1 1 140px', margin: 0 }}>
              <label className="label" htmlFor="doc-grade">الصف</label>
              <select id="doc-grade" className="select" value={grade} onChange={(e) => { setTouched(true); setGrade(e.target.value); }}>
                {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
          </div>
          <div className="field">
            <label className="label" htmlFor="doc-notes">ملاحظات (اختياري)</label>
            <input id="doc-notes" className="input" value={notes} onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: خليها سهلة، أو ركّز على المقارنة" />
          </div>
          <button type="button" className="btn" onClick={generate} disabled={busy}>
            {busy ? `بيتجهّز… ${elapsed} ثانية` : `اعمل ${spec?.label || 'المستند'}`}
          </button>
          {busy && (
            <p className="help" style={{ marginTop: 8, marginBottom: 0 }}>
              الموديل بيجهّز المستند من صفحات الكتاب. لو عدّى ٩٥ ثانية هنقفل الطلب ونقولك.
            </p>
          )}
          <p className="help" style={{ marginBottom: 0, marginTop: 8 }}>
            التوليد بياخد حصة واحدة من حصتك اليومية، والتصدير والطبع بعد كده مجاني.
          </p>
        </div>

        {error && <div className="err" style={{ marginTop: 12 }}>{error}</div>}

        {doc && (
          <div style={{ marginTop: 14 }}>
            {doc.warning && <div className="err" style={{ marginBottom: 10 }}>{doc.warning}</div>}

            <div className="card" style={{ padding: 16 }}>
              <h2 className="h" style={{ fontSize: 17 }}>{doc.output.title}</h2>
              {doc.output.intro && <p className="help" style={{ marginTop: 4 }}>{doc.output.intro}</p>}

              {doc.output.sections.map((s, i) => (
                <div key={i} style={{ marginTop: 12 }}>
                  <div className="sec-title" style={{ fontSize: 14 }}>{s.heading}</div>
                  <ul style={{ margin: '6px 0 0', paddingInlineStart: 18, lineHeight: 2 }}>
                    {s.lines.map((l, j) => <li key={j} style={{ fontSize: 13.5 }}>{l}</li>)}
                  </ul>
                </div>
              ))}

              {doc.output.answers.length > 0 && (
                <div style={{ marginTop: 14 }}>
                  <button type="button" className="chip" onClick={() => setShowAnswers(!showAnswers)}>
                    {showAnswers ? 'اخفي الإجابات' : 'وريني الإجابات'}
                  </button>
                  {showAnswers && (
                    <ol style={{ margin: '8px 0 0', paddingInlineStart: 18, lineHeight: 2 }}>
                      {doc.output.answers.map((a, i) => <li key={i} style={{ fontSize: 13.5 }}>{a}</li>)}
                    </ol>
                  )}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
              <Link className="btn" href={`/works/${doc.id}`}>افتح في أعمالي</Link>
              <a className="btn ghost" href={`/api/export/docx?id=${doc.id}`}>نزّل Word</a>
              <a className="btn ghost" href={`/print/${doc.id}`} target="_blank" rel="noreferrer">PDF / طباعة A4</a>
            </div>
            <p className="help">اتحفظ في «أعمالي» على طول، فتقدر ترجعله وتعدّل أو تعتمد في أي وقت.</p>
          </div>
        )}
      </div>
    </>
  );
}
