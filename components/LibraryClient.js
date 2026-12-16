'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ar } from '@/lib/format';
import { filterLibrary, librarySummary, pagesLabel, subjectsOf, gradesOf, COPYABLE, kindName } from '@/lib/library';

// مكتبة المحتوى: الدروس المتجهزة، معاينة سريعة، ونسخة لشغلي مجانًا
export default function LibraryClient({ rows = [] }) {
  const [q, setQ] = useState('');
  const [subject, setSubject] = useState('');
  const [grade, setGrade] = useState('');
  const [kind, setKind] = useState('');
  const [open, setOpen] = useState('');
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const subjects = useMemo(() => subjectsOf(rows), [rows]);
  const grades = useMemo(() => gradesOf(rows), [rows]);
  const list = useMemo(() => filterLibrary(rows, { q, subject, grade, kind }), [rows, q, subject, grade, kind]);

  async function showPreview(itemId) {
    setError(''); setNote(''); setBusy(itemId);
    try {
      const res = await fetch(`/api/library?item=${encodeURIComponent(itemId)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'المعاينة ماجتش.');
      setPreview(data);
    } catch (e) { setError(e.message); } finally { setBusy(''); }
  }

  async function copyItem(itemId) {
    setError(''); setNote(''); setBusy(itemId);
    try {
      const res = await fetch('/api/library', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'النسخ ماحصلش.');
      setNote(`اتنسخ لشغلك: ${data.kindAr || kindName(data.kind)} — من غير أي توليد.`);
      setPreview(null);
    } catch (e) { setError(e.message); } finally { setBusy(''); }
  }

  return (
    <>
      <div className="head">
        <Link href="/home" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">مكتبة المحتوى</span>
        <Link href="/works" className="chip">أعمالي</Link>
      </div>

      <div className="body">
        <p className="help" style={{ marginTop: 0 }}>
          دروس اتجهزت بالفعل من كتب المنهج. عاين أي مخرج وانسخه لشغلك: النسخ بيقرا من مكتبة الدروس بس، من غير أي توليد ومن غير ما ياخد من حصتك.
        </p>
        <p className="help" style={{ marginTop: 0 }}>{librarySummary(rows)}</p>

        <input className="input" value={q} onChange={(e) => setQ(e.target.value)}
          placeholder="دوّر على درس…" aria-label="بحث في المكتبة" />

        <div className="chips" style={{ marginTop: 10 }}>
          <button type="button" className={'chip' + (!subject ? ' on' : '')} onClick={() => setSubject('')}>كل المواد</button>
          {subjects.map((s) => (
            <button key={s} type="button" className={'chip' + (subject === s ? ' on' : '')} onClick={() => setSubject(s)}>{s}</button>
          ))}
        </div>
        {grades.length > 1 && (
          <div className="chips" style={{ marginTop: 6 }}>
            <button type="button" className={'chip' + (!grade ? ' on' : '')} onClick={() => setGrade('')}>كل الصفوف</button>
            {grades.map((g) => (
              <button key={g} type="button" className={'chip' + (grade === g ? ' on' : '')} onClick={() => setGrade(g)}>{g}</button>
            ))}
          </div>
        )}
        <div className="chips" style={{ marginTop: 6 }}>
          <button type="button" className={'chip' + (!kind ? ' on' : '')} onClick={() => setKind('')}>كل الأنواع</button>
          {COPYABLE.map((k) => (
            <button key={k} type="button" className={'chip' + (kind === k ? ' on' : '')} onClick={() => setKind(k)}>{kindName(k)}</button>
          ))}
        </div>

        {error && <div className="err" style={{ marginTop: 10 }}>{error}</div>}
        {note && <div className="ok-box" style={{ marginTop: 10 }}>{note}</div>}

        {list.length === 0 && (
          <div className="card" style={{ padding: 16, marginTop: 12 }}>
            <div className="h" style={{ fontSize: 14 }}>مفيش دروس هنا</div>
            <p className="help" style={{ marginBottom: 0 }}>
              {rows.length ? 'جرّب تغيّر الفلتر أو كلمة البحث.' : 'لسه مفيش دروس متجهزة. لما تتجهز دروس من كتب المناهج هتلاقيها هنا.'}
            </p>
          </div>
        )}

        <div style={{ display: 'grid', gap: 10, marginTop: 12 }}>
          {list.map((row) => (
            <section key={row.id} className="card" style={{ padding: 14 }}>
              <button type="button" className="lib-head" onClick={() => setOpen(open === row.id ? '' : row.id)}>
                <span>
                  <span style={{ fontWeight: 700, fontSize: 14.5 }}>{row.title}</span>
                  <span className="help" style={{ display: 'block', margin: '2px 0 0' }}>
                    {[row.subject, row.grade, pagesLabel(row.pages)].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <span className="chip sm">{ar(row.items.length)} جاهز</span>
              </button>

              {open === row.id && (
                <div style={{ marginTop: 10, display: 'grid', gap: 8 }}>
                  {row.items.map((it) => (
                    <div key={it.id} className="lib-item">
                      <span className="chip sm on">{it.kindAr}</span>
                      <span className="lib-item-title">{it.title || row.title}</span>
                      <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button type="button" className="btn sm ghost" onClick={() => showPreview(it.id)} disabled={busy === it.id}>
                          {busy === it.id ? '…' : 'معاينة'}
                        </button>
                        <button type="button" className="btn sm" onClick={() => copyItem(it.id)} disabled={busy === it.id}>
                          انسخه لشغلي
                        </button>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>

        {preview && (
          <div className="card" style={{ padding: 14, marginTop: 12 }}>
            <div className="between" style={{ marginBottom: 8 }}>
              <div className="h" style={{ fontSize: 14 }}>{preview.title || preview.kindAr}</div>
              <button type="button" className="chip" onClick={() => setPreview(null)}>اقفل</button>
            </div>
            <div className="lib-preview">
              {preview.preview.length
                ? preview.preview.map((l, i) => <div key={i}>{l}</div>)
                : <div className="help" style={{ margin: 0 }}>مفيش معاينة للمخرج ده.</div>}
            </div>
            <div className="cls-row">
              <button type="button" className="btn" onClick={() => copyItem(preview.id)} disabled={busy === preview.id}>
                انسخه لشغلي
              </button>
              <span className="help" style={{ margin: 0 }}>النسخ مجاني: مفيش توليد ومفيش حصة.</span>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
