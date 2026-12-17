'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ar } from '@/lib/format';
import {
  normalizeSchool, schoolError, academicYear, yearOptions, schoolHeader, headerText, worksLine, TERM_LABELS,
} from '@/lib/school';

const KEY = 'afaq.school.v1';

// طبقة المدرسة: اسم المدرسة (بيتحفظ في البروفايل) والسنة والترم، وترويسة جاهزة للطبع
export default function SchoolClient({ teacher = '', school: initial = '', total = 0, approved = 0 }) {
  // الاسم بيتنضّف من أول لحظة: لو متخزّن مكرر، الخانة والمعاينة يعرضوا مرة واحدة
  const [school, setSchool] = useState(normalizeSchool(initial));
  const [saved, setSaved] = useState(normalizeSchool(initial));
  const [year, setYear] = useState('');
  const [term, setTerm] = useState(TERM_LABELS[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setYear(academicYear());
    try {
      const raw = window.localStorage.getItem(KEY);
      const v = raw ? JSON.parse(raw) : null;
      if (v?.year) setYear(v.year);
      if (v?.term) setTerm(v.term);
    } catch { /* مفيش محفوظ */ }
  }, []);

  useEffect(() => {
    if (!year) return;
    try { window.localStorage.setItem(KEY, JSON.stringify({ year, term })); } catch { /* مساحة ممتلئة */ }
  }, [year, term]);

  const header = schoolHeader({ school: saved, teacher, year, term });

  async function save() {
    const bad = schoolError(school);
    if (bad) { setError(bad); return; }
    setBusy(true); setError(''); setNote('');
    try {
      const res = await fetch('/api/school', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ school }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'الحفظ ماحصلش.');
      setSaved(data.school || normalizeSchool(school));
      setNote('اتحفظ. اسم المدرسة هيظهر في ترويسة أي ورقة تطبعها A4.');
    } catch (e) {
      setError(e.message);
    } finally { setBusy(false); }
  }

  async function copyHeader() {
    const text = headerText(header);
    if (!text) return;
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(text);
      else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { setCopied(false); }
  }

  return (
    <>
      <div className="head no-print">
        <Link href="/home" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">المدرسة</span>
        <Link href="/account" className="chip">حسابي</Link>
      </div>

      <div className="body">
        <p className="help no-print" style={{ marginTop: 0 }}>
          اسم المدرسة والسنة الدراسية والترم. الاسم بيتحفظ في حسابك، فبيظهر تلقائي في ترويسة أي ورقة تطبعها.
        </p>

        <section className="card no-print" style={{ padding: 14 }}>
          <div className="field">
            <label className="label" htmlFor="school-name">اسم المدرسة</label>
            <input id="school-name" className="input" value={school} onChange={(e) => setSchool(e.target.value)}
              placeholder="مثال: مدرسة النور الابتدائية" />
          </div>

          <div className="cls-row" style={{ marginTop: 0 }}>
            <div className="field" style={{ flex: '0 1 170px', margin: 0 }}>
              <label className="label" htmlFor="school-year">السنة الدراسية</label>
              <select id="school-year" className="select" value={year} onChange={(e) => setYear(e.target.value)}>
                {yearOptions().map((y) => <option key={y} value={y}>{ar(y)}</option>)}
              </select>
            </div>
            <div className="field" style={{ flex: '0 1 170px', margin: 0 }}>
              <label className="label" htmlFor="school-term">الترم</label>
              <select id="school-term" className="select" value={term} onChange={(e) => setTerm(e.target.value)}>
                {TERM_LABELS.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>

          <div className="cls-row">
            <button type="button" className="btn" onClick={save} disabled={busy}>{busy ? 'بيتحفظ…' : 'احفظ اسم المدرسة'}</button>
            {total > 0 && <span className="help" style={{ margin: 0 }}>{worksLine({ total, approved })}</span>}
          </div>

          {error && <div className="err" style={{ marginTop: 10 }}>{error}</div>}
          {note && <div className="ok-box" style={{ marginTop: 10 }}>{note}</div>}
        </section>

        <section className="card" style={{ padding: 14, marginTop: 14 }}>
          <div className="between" style={{ marginBottom: 8 }}>
            <h2 className="h" style={{ fontSize: 15 }}>الترويسة اللي بتظهر في الطبع</h2>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="btn sm ghost no-print" onClick={copyHeader}>
                {copied ? 'اتنسخ ✓' : 'انسخ الترويسة'}
              </button>
              <button type="button" className="btn sm ghost no-print" onClick={() => window.print()}>اطبع</button>
            </div>
          </div>

          <div className="school-head">
            <div className="school-head-line">{header.school || 'اسم المدرسة لسه مش محفوظ'}</div>
            {header.teacher && <div className="school-head-sub">المعلم: {header.teacher}</div>}
            <div className="school-head-sub">السنة الدراسية: {ar([header.year, header.term].filter(Boolean).join(' — ')) || '—'}</div>
          </div>

          <p className="help no-print" style={{ marginBottom: 0 }}>
            نفس الاسم بيتكتب تلقائي في رأس أي ورقة تطبعها من «أعمالي» أو من المستندات، فمش محتاج تكتبه كل مرة.
          </p>
        </section>
      </div>
    </>
  );
}
