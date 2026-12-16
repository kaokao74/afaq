'use client';
import { toCsv, gradesTable } from '@/lib/export/csv';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ar } from '@/lib/format';
import { bidiDeep } from '@/lib/bidi';

const VERDICT = {
  correct: { label: 'صح', cls: 'ok' },
  partial: { label: 'نص', cls: 'part' },
  wrong: { label: 'غلط', cls: 'bad' },
  missing: { label: 'مش مجاوب', cls: 'bad' },
};

// ===========================================================
// تصحيح أوراق الطلاب: نموذج إجابة + أوراق (PDF/Word/صور)
// ===========================================================
export default function GradePage() {
  const [answerKey, setAnswerKey] = useState('');
  const [keyFile, setKeyFile] = useState(null);
  const [exams, setExams] = useState([]);
  const [examId, setExamId] = useState('');
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [openPaper, setOpenPaper] = useState(null);
  const fileRef = useRef(null);
  const keyRef = useRef(null);

  useEffect(() => {
    fetch('/api/games/sources')
      .then((r) => (r.ok ? r.json() : { works: [] }))
      .then((d) => setExams((d.works || []).filter((w) => w.kind === 'exam')))
      .catch(() => {});
  }, []);

  function addFiles(list) {
    const next = [...files];
    for (const f of Array.from(list || [])) {
      if (next.length >= 8) break;
      if (!next.some((x) => x.name === f.name && x.size === f.size)) next.push(f);
    }
    setFiles(next);
    if (fileRef.current) fileRef.current.value = '';
  }

  async function grade() {
    if (!answerKey.trim() && !examId) { setError('اكتب نموذج الإجابة أو اختار امتحان محفوظ.'); return; }
    if (!files.length) { setError('ارفع ورقة طالب واحدة على الأقل.'); return; }
    setBusy(true); setError(''); setResult(null); setOpenPaper(null);
    try {
      const fd = new FormData();
      fd.append('answerKey', answerKey.trim());
      if (examId) fd.append('generationId', examId);
      if (keyFile) fd.append('keyFile', keyFile);
      for (const f of files) fd.append('files', f);
      const res = await fetch('/api/grade', { method: 'POST', body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'ماحصلش التصحيح.');
      setResult(bidiDeep(data));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  // CSV للفصل كله: بيتبني على الجهاز، مفيش أي طلب للسيرفر
  function downloadCsv() {
    const table = gradesTable(result);
    if (!table) return;
    try {
      const csv = toCsv(table.header, table.rows);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `grading-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch { /* لو المتصفح منع التنزيل، الجدول لسه على الشاشة */ }
  }

  return (
    <>
      <div className="head">
        <Link href="/home" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">تصحيح الأوراق</span>
        <Link href="/home" className="chip">رجوع</Link>
      </div>

      <div className="body">
        <div className="card mb12">
          <div className="h mb8">صحّح أوراق الفصل</div>
          <p className="fs12 muted" style={{ lineHeight: 2, marginTop: 0 }}>
            حط نموذج الإجابة، وارفع أوراق الطلاب (PDF أو Word أو صور من الموبايل)، وتطلعلك درجة كل ورقة
            وسؤال بسؤال إيه اللي غلط. كل ورقة = طلب واحد من حدك اليومي.
          </p>

          <div className="field">
            <label className="label" htmlFor="g-key">نموذج الإجابة</label>
            <textarea id="g-key" className="textarea" rows={6} value={answerKey} onChange={(e) => setAnswerKey(e.target.value)}
              placeholder={'١) الكسر ١/٢ = ؟\n   الإجابة: ٠٫٥\n٢) ٣×٤ = ؟\n   الإجابة: ١٢'} />
          </div>

          <div className="field">
            <label className="label" htmlFor="g-exam">أو اختار امتحان محفوظ</label>
            <select id="g-exam" className="input" value={examId} onChange={(e) => setExamId(e.target.value)}>
              <option value="">من غير امتحان محفوظ</option>
              {exams.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
            </select>
            {examId && <span className="help">هنستخدم أسئلة الامتحان وإجاباتها كنموذج.</span>}
          </div>

          <div className="field">
            <label className="label" htmlFor="g-keyfile">أو ارفع نموذج الإجابة كملف (اختياري)</label>
            <input id="g-keyfile" ref={keyRef} type="file" accept=".pdf,.docx,.txt" hidden
              onChange={(e) => setKeyFile(e.target.files?.[0] || null)} />
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="btn sm ghost" onClick={() => keyRef.current?.click()}>
                {keyFile ? 'غيّر الملف' : 'اختار ملف النموذج'}
              </button>
              {keyFile && (
                <span className="paper-chip">{keyFile.name}
                  <button type="button" onClick={() => { setKeyFile(null); if (keyRef.current) keyRef.current.value = ''; }} aria-label="شيل">×</button>
                </span>
              )}
            </div>
          </div>

          <div className="field">
            <label className="label">أوراق الطلاب</label>
            <input ref={fileRef} type="file" multiple accept=".pdf,.docx,.txt,image/png,image/jpeg,image/webp"
              hidden onChange={(e) => addFiles(e.target.files)} />
            <button type="button" className="btn sm ghost" onClick={() => fileRef.current?.click()}>اختار أوراق الطلاب</button>
            <span className="help">{files.length ? `${ar(files.length)} ورقة جاهزة` : 'أقصى ٨ أوراق في المرة، وكل ورقة لحد ٨ ميجا'}.</span>
            <span className="help">
              الورقة اللي فيها نص بتتصحح من غير ما تتبعت كصورة. الورقة المصوّرة بتتبعت كصورة لخدمة
              ذكاء اصطناعي مجانية، والطبقة المجانية دي ممكن تستخدم البيانات لتحسين منتجاتها.
              شيل اسم الطالب قبل الرفع لو مش عايزه يتقرا، ومتـرفعش أوراق فيها بيانات طلاب حقيقية
              لو المدرسة مش موافقة.
            </span>
            {files.length > 0 && (
              <div className="paper-list">
                {files.map((f, i) => (
                  <span key={`${f.name}-${i}`} className="paper-chip">
                    {f.name}
                    <button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))} aria-label="شيل">×</button>
                  </span>
                ))}
              </div>
            )}
            {files.length >= 5 && (
              <div className="warn-box mt8">دفعة كبيرة: {ar(files.length)} أوراق = {ar(files.length)} طلبات من حدك اليومي.</div>
            )}
          </div>

          <button className="btn" onClick={grade} disabled={busy}>{busy ? 'بيصحح…' : 'صحّح الأوراق'}</button>
          {error && <div className="err mt12" role="alert">{error}</div>}
        </div>

        {result && (
          <div className="card">
            <div className="row-between mb8">
              <div className="h">نتيجة الدفعة</div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                {result.average != null && <span className="pill">متوسط الفصل {ar(result.average)}٪</span>}
                <button type="button" className="btn sm ghost" onClick={downloadCsv}>نزّل CSV للفصل</button>
              </div>
            </div>

            <div className="grade-table">
              {result.papers.map((p, i) => {
                const pct = p.total ? Math.round((p.score / p.total) * 100) : null;
                return (
                  <div key={i} className="grade-row-wrap">
                    <button className="grade-row" onClick={() => setOpenPaper(openPaper === i ? null : i)}>
                      <span className="grade-name">{p.studentName || p.fileName}</span>
                      {p.error ? (
                        <span className="grade-err">{p.error}</span>
                      ) : (
                        <span className={'grade-score ' + (pct >= 50 ? 'ok' : 'bad')}>{ar(p.score)} من {ar(p.total)}</span>
                      )}
                      <span className="room-chev">{openPaper === i ? '−' : '+'}</span>
                    </button>
                    {openPaper === i && !p.error && (
                      <div className="grade-detail">
                        {p.comment && <div className="grade-comment">{p.comment}</div>}
                        {p.note && <div className="fs11 muted mb8">{p.note}</div>}
                        {(p.answers || []).map((a) => {
                          const v = VERDICT[a.verdict] || VERDICT.wrong;
                          return (
                            <div key={a.q} className="grade-ans">
                              <span className={'grade-verdict ' + v.cls}>{v.label}</span>
                              <span className="grade-q">س{ar(a.q)}</span>
                              <span className="grade-given">{a.given || '—'}</span>
                              {typeof a.points === 'number' && a.points !== 1 && (
                                <span className="grade-note">درجة السؤال {ar(a.points)}</span>
                              )}
                              {(a.why || a.note) && <span className="grade-note">{a.why || a.note}</span>}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
