'use client';
import { useCallback, useEffect, useState } from 'react';
import { ar } from '@/lib/format';

// ===========================================================
// استيراد حزمة محتوى جاهزة (JSON) — من صفحة الإدارة
// ١) تحقق  ٢) ملخص قبل الكتابة  ٣) كتابة مرة واحدة
// وبعد الاستيراد: شبكة تغطية لكل درس + مسح درس واحد بس
// ===========================================================

const KIND_AR = {
  lesson: 'شرح', prep: 'تحضير', deck: 'بوربوينت', exam: 'امتحان',
  game: 'لعبة', worksheet: 'ورقة عمل', story: 'حكاية',
};
// أسماء الأعمدة على الشاشة الصغيرة — قصيرة عشان مايتلخبطوش
const KIND_SHORT = {
  lesson: 'شرح', prep: 'تحضير', deck: 'عرض', exam: 'امتحان',
  game: 'لعبة', worksheet: 'ورقة', story: 'حكاية',
};
const KINDS = ['lesson', 'prep', 'deck', 'exam', 'game', 'worksheet', 'story'];

export default function ImportBundle({ curricula = [] }) {
  const [curriculumId, setCurriculumId] = useState(curricula[0]?.id || '');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [lines, setLines] = useState([]);
  const [summary, setSummary] = useState(null);
  const [file, setFile] = useState(null);
  const [done, setDone] = useState(null);
  const [coverage, setCoverage] = useState(null);

  const loadCoverage = useCallback(async (id) => {
    if (!id) return;
    const res = await fetch(`/api/prebuild?curriculum=${id}`, { cache: 'no-store' });
    const data = await res.json().catch(() => ({}));
    if (res.ok) setCoverage(data.coverage || null);
  }, []);

  useEffect(() => { loadCoverage(curriculumId); }, [curriculumId, loadCoverage]);

  async function review() {
    if (!file) { setError('اختار ملف الحزمة (.json) الأول.'); return; }
    setBusy('review'); setError(''); setLines([]); setSummary(null); setDone(null);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('curriculum', curriculumId);
      form.append('dryRun', '1');
      const res = await fetch('/api/prebuild/import', { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok) {
        setLines((data.errors || []).map((e) => e.line || e.message));
        throw new Error(data.error || 'الحزمة مش صالحة');
      }
      setSummary(data.summary);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  }

  async function commit() {
    if (!file || !summary) return;
    setBusy('import'); setError('');
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('curriculum', curriculumId);
      const res = await fetch('/api/prebuild/import', { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok) {
        setLines((data.errors || []).map((e) => e.line || e.message));
        throw new Error(data.error || 'الاستيراد فشل');
      }
      setDone(data.written);
      setSummary(null);
      await loadCoverage(curriculumId);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  }

  async function deleteLesson(lessonKey, title) {
    if (!confirm(`تمسح مخرجات درس «${title}» بس؟ الباقي مش هيتأثر.`)) return;
    setBusy('del-' + lessonKey); setError('');
    try {
      const res = await fetch(
        `/api/prebuild/import?curriculum=${curriculumId}&lesson=${encodeURIComponent(lessonKey)}`,
        { method: 'DELETE' },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'المسح فشل');
      await loadCoverage(curriculumId);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  }

  const cur = curricula.find((c) => c.id === curriculumId);
  const rows = coverage?.rows || [];

  return (
    <div className="card" style={{ padding: '10px 16px', marginTop: 12 }}>
      <div className="h" style={{ fontSize: 11.5, color: '#B93263', padding: '8px 0 2px' }}>محتوى جاهز للاستيراد</div>
      <div className="help" style={{ marginBottom: 10 }}>
        ارفع حزمة JSON فيها الدروس وكل مخرجاتها. التطبيق بيتحقق منها الأول، ويعرضلك ملخص قبل ما يكتب أي حاجة.
      </div>

      <div style={{ display: 'grid', gap: 8 }}>
        <select className="input" value={curriculumId} onChange={(e) => { setCurriculumId(e.target.value); setSummary(null); setDone(null); }}>
          {!curricula.length && <option value="">مفيش مناهج مرفوعة</option>}
          {curricula.map((c) => (
            <option key={c.id} value={c.id}>{c.subject} — {c.grade}</option>
          ))}
        </select>

        <input
          id="bundle-file"
          type="file"
          accept="application/json,.json"
          style={{ display: 'none' }}
          onChange={(e) => { setFile(e.target.files?.[0] || null); setSummary(null); setDone(null); setError(''); setLines([]); }}
        />
        <label htmlFor="bundle-file" className="chip" style={{ cursor: 'pointer', display: 'inline-block', justifySelf: 'start' }}>
          {file ? 'غيّر ملف الحزمة' : 'اختار ملف الحزمة (json)'}
        </label>
        {file && <span className="help">{file.name}</span>}

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn" style={{ flex: 1, minWidth: 140 }} disabled={!file || busy === 'review'} onClick={review}>
            {busy === 'review' ? 'بيتحقق…' : 'راجع الحزمة'}
          </button>
          {summary && (
            <button className="btn" style={{ flex: 1, minWidth: 140, background: '#1E7A45' }} disabled={busy === 'import'} onClick={commit}>
              {busy === 'import' ? 'بيستورد…' : `استورد الحزمة (${ar(summary.items)} مخرج)`}
            </button>
          )}
        </div>
      </div>

      {error && <div className="help" style={{ color: '#B42318', marginTop: 8 }}>{error}</div>}

      {!!lines.length && (
        <div style={{ marginTop: 8, background: '#FDF2F5', border: '1px solid #F3C7D8', borderRadius: 10, padding: '8px 10px' }}>
          <div className="muted" style={{ fontSize: 10, marginBottom: 4 }}>الأخطاء ({ar(lines.length)})</div>
          {lines.slice(0, 40).map((l, i) => (
            <div key={i} className="help" style={{ color: '#B42318', marginTop: 2 }}>• {l}</div>
          ))}
          {lines.length > 40 && <div className="help">وفيه {ar(lines.length - 40)} كمان…</div>}
        </div>
      )}

      {summary && (
        <div style={{ marginTop: 10, background: '#FDF6F9', border: '1px solid #F3C7D8', borderRadius: 10, padding: '10px 12px' }}>
          <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>الملخص قبل الكتابة</div>
          <div className="muted" style={{ fontSize: 11 }}>
            {ar(summary.lessons)} درس · {ar(summary.items)} مخرج · جديد {ar(summary.new_items)} · هايكتب فوق {ar(summary.overwrite_items)}
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
            {Object.entries(summary.by_kind || {}).map(([k, n]) => (
              <span key={k} className="badge idx">{KIND_AR[k] || k}: {ar(n)}</span>
            ))}
          </div>
          {!!summary.overwrite_lessons?.length && (
            <div className="help" style={{ marginTop: 6, color: '#8A4B00' }}>
              هايتكتب فوق محتوى موجود في: {summary.overwrite_lessons.slice(0, 6).join('، ')}
              {summary.overwrite_lessons.length > 6 ? '…' : ''}
            </div>
          )}
        </div>
      )}

      {done && (
        <div className="help" style={{ color: '#1E7A45', marginTop: 8 }}>
          تم الكتابة: {ar(done.items)} مخرج في {ar(done.lessons)} درس
          {done.overwritten ? ` — منهم ${ar(done.overwritten)} كان موجود واتكتب فوقه` : ''}
          {done.reviewed && done.reviewed !== done.items
            ? ` (راجعت ${ar(done.reviewed)} — الفرق مش متوقع، راجع التغطية تحت)`
            : ''}.
        </div>
      )}

      {!!rows.length && (
        <div style={{ marginTop: 12 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'baseline', marginBottom: 6 }}>
            <div className="h" style={{ fontSize: 11.5, color: '#B93263', flex: '1 1 auto', minWidth: 0 }}>
              التغطية — {cur?.subject} {cur?.grade}
            </div>
            <div className="muted" style={{ fontSize: 10, whiteSpace: 'nowrap' }}>
              {ar(coverage.ready)} من {ar(coverage.lessons * coverage.kinds.length)} جاهز
            </div>
          </div>
          <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch', border: '1px solid #F7E7EE', borderRadius: 10 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 10.5, minWidth: 420 }}>
              <thead>
                <tr>
                  <th style={{ textAlign: 'right', padding: '6px 6px', color: '#8A6B77', position: 'sticky', insetInlineStart: 0, background: '#fff', zIndex: 2 }}>الدرس</th>
                  {KINDS.map((k) => (
                    <th key={k} title={KIND_AR[k]} style={{ padding: '6px 2px', color: '#8A6B77', fontWeight: 600, whiteSpace: 'nowrap', fontSize: 9.5 }}>
                      {KIND_SHORT[k]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.lesson_key} style={{ borderTop: '1px solid #F7E7EE' }}>
                    <td style={{ padding: '6px 6px', position: 'sticky', insetInlineStart: 0, background: '#fff', zIndex: 1 }}>
                      <div style={{ fontWeight: 600, lineHeight: 1.35 }}>{r.title}</div>
                      <button
                        className="chip"
                        style={{ fontSize: 9.5, marginTop: 4, background: '#FDECEC', color: '#B42318', opacity: r.done ? 1 : 0.45 }}
                        disabled={busy === 'del-' + r.lesson_key || !r.done}
                        onClick={() => deleteLesson(r.lesson_key, r.title)}
                      >
                        مسح الدرس
                      </button>
                    </td>
                    {KINDS.map((k) => (
                      <td key={k} style={{ textAlign: 'center', padding: '6px 2px' }}>
                        {r.cells[k] ? <span style={{ color: '#1E7A45', fontWeight: 800 }}>✓</span> : <span style={{ color: '#D6BCC7' }}>—</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="muted" style={{ fontSize: 9.5, marginTop: 4 }}>
            لو الأعمدة مش كلها باينة، اسحب الجدول يمين وشمال — اسم الدرس ثابت في مكانه.
          </div>
        </div>
      )}
    </div>
  );
}
