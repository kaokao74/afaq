'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import PageHead from '@/components/PageHead';
import { usePrefs } from '@/lib/usePrefs';
import { LEVELS, textStats } from '@/lib/text-levels';
import { ar } from '@/lib/format';

export default function LevelsPage() {
  const [prefs] = usePrefs();
  const [lesson, setLesson] = useState('');
  const [subject, setSubject] = useState('');
  const [grade, setGrade] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState('');
  const [data, setData] = useState(null);
  const [copied, setCopied] = useState('');

  useEffect(() => {
    if (touched) return;
    if (prefs.subject) setSubject(prefs.subject);
    if (prefs.grade) setGrade(prefs.grade);
  }, [prefs.subject, prefs.grade, touched]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const l = params.get('lesson');
    if (l) setLesson(l);
  }, []);

  useEffect(() => {
    if (!busy) { setElapsed(0); return undefined; }
    const t = setInterval(() => setElapsed((v) => v + 1), 1000);
    return () => clearInterval(t);
  }, [busy]);

  async function run() {
    if (busy) return;
    if (!lesson.trim()) { setError('اكتب اسم الدرس الأول.'); return; }
    setBusy(true); setError(''); setData(null);
    const ctrl = new AbortController();
    const kill = setTimeout(() => ctrl.abort(), 95000);
    try {
      const res = await fetch('/api/levels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lesson: lesson.trim(), subject, grade }),
        signal: ctrl.signal,
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'النسخ مطلعتش. جرّب تاني.');
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('afaq-usage-changed'));
      setData(d);
    } catch (e) {
      if (e && e.name === 'AbortError') setError('عدّى ٩٥ ثانية وقفلنا الطلب. جرّب تاني.');
      else setError(e.message);
    } finally {
      clearTimeout(kill);
      setBusy(false);
    }
  }

  async function copy(text, id) {
    try { await navigator.clipboard.writeText(text); setCopied(id); setTimeout(() => setCopied(''), 2000); }
    catch { setCopied('fail'); }
  }

  return (
    <>
      <PageHead title="تدرّج النص" sub="نفس نص الكتاب بثلاث نسخ: مبسّط، متوسط، وأصلي" />
      <div className="card" style={{ padding: 16, marginBottom: 12 }}>
        <div className="field">
          <label className="label">الدرس</label>
          <input className="input" value={lesson} onChange={(e) => setLesson(e.target.value)} placeholder="مثال: مناخ مصر" />
        </div>
        <span className="help">النسخة الأصلية بتتاخد حرفيًا من صفحات الكتاب المفهرسة. المبسّط والمتوسط بيكتبهم الموديل من نفس النص.</span>
        <div style={{ marginTop: 10 }}>
          <button className="btn" type="button" onClick={run} disabled={busy}>
            {busy ? `بيجهّز… ${elapsed} ثانية` : 'طلع النسخ التلاتة'}
          </button>
        </div>
      </div>

      {error && <div className="err" style={{ marginBottom: 12 }}>{error}</div>}
      {data && data.warning && <div className="err" style={{ marginBottom: 12 }}>{data.warning}</div>}

      {data && (
        <>
          {data.check && data.check.terms && data.check.terms.length > 0 && (
            <p className="help" style={{ marginBottom: 10 }}>المصطلح الأساسي اللي لازم يفضل في كل نسخة: {data.check.terms.join(' · ')}</p>
          )}
          {LEVELS.map((lv) => {
            const item = (data.levels || []).find((x) => x.id === lv.id);
            if (!item) return null;
            const st = textStats(item.text);
            return (
              <div className="card" key={lv.id} style={{ padding: 16, marginBottom: 12 }}>
                <div className="between" style={{ alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <b>{item.label || lv.label}</b>
                  <span className="chips">
                    <span className="chip">{ar(st.words)} كلمة</span>
                    <span className="chip">{ar(st.sentences)} جملة</span>
                    <span className="chip">متوسط الجملة {ar(st.avgSentence)}</span>
                    <button className="chip" type="button" onClick={() => copy(item.text, lv.id)}>
                      {copied === lv.id ? 'اتنسخ' : 'انسخ'}
                    </button>
                  </span>
                </div>
                <p className="help" style={{ marginTop: 4 }}>{lv.hint}</p>
                <p style={{ marginTop: 8, lineHeight: 2, whiteSpace: 'pre-wrap' }}>{item.text}</p>
              </div>
            );
          })}
          {data.pages && data.pages.length > 0 && (
            <p className="help">صفحات الكتاب: {data.pages.map((n) => ar(n)).join(' · ')}</p>
          )}
          {data.saved && data.id && (
            <p className="help" style={{ marginTop: 4 }}>
              <Link href={`/works/${data.id}`} style={{ color: 'var(--pink)', fontWeight: 700 }}>اتحفظ في أعمالي</Link> — هتلاقيه في «أعمالي» زي باقي الأدوات.
            </p>
          )}
          {!data.saved && data.saveNote && <p className="help" style={{ marginTop: 4 }}>{data.saveNote}</p>}
        </>
      )}
    </>
  );
}
