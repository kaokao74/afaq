'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { ar } from '@/lib/format';
import UploadCurriculum from '@/components/UploadCurriculum';
import ImportBundle from '@/components/ImportBundle';
import PageHead from '@/components/PageHead';

const STATUS = {
  indexed: { label: 'مفهرس', cls: 'badge idx' },
  indexing: { label: 'جاري الفهرسة', cls: 'badge run' },
  failed: { label: 'فشل', cls: 'badge fail' },
  no_text: { label: 'مفيش نص', cls: 'badge fail' },
};

export default function AdminClient({ stats, curricula }) {
  const router = useRouter();
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState('');
  const [resuming, setResuming] = useState('');

  // بيكمّل قراءة كتاب مصوّر على دفعات لحد ما يخلص
  async function runOcrLoop(id, total) {
    let done = false;
    let guard = 0;
    while (!done && guard < 300) {
      guard += 1;
      setStatus('الكتاب صور مسح ضوئي — بيقراه بالـOCR…');
      const r = await fetch('/api/curricula/ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'الـOCR وقف');
      setStatus(`OCR: فاضل ${ar(d.remaining)} صفحة من ${ar(d.total)}…`);
      done = d.done;
    }
    setStatus(`تم: ${ar(total)} صفحة اتقرت بالـOCR.`);
  }

  async function resume(c) {
    setResuming(c.id); setError('');
    try {
      await runOcrLoop(c.id, c.page_count || 0);
      router.refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setResuming('');
    }
  }

  async function remove(c) {
    if (!confirm(`تحذف منهج «${c.title}» وكل صفحاته؟`)) return;
    setDeleting(c.id); setError('');
    try {
      const res = await fetch(`/api/curricula?id=${c.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'الحذف فشل');
      router.refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setDeleting('');
    }
  }

  return (
    <>
      <div className="head">
        <Link href="/home" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">لوحة الأدمن</span>
        <Link href="/home" className="chip">رجوع</Link>
      </div>
      <div className="body" style={{ maxWidth: 900 }}>
        <div style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
          <div className="card" style={{ flex: 1, padding: 13 }}>
            <div className="muted" style={{ fontSize: 10 }}>المعلمون</div>
            <div className="h" style={{ fontSize: 19, color: '#B93263' }}>{ar(stats.teachers)}</div>
          </div>
          <div className="card" style={{ flex: 1, padding: 13 }}>
            <div className="muted" style={{ fontSize: 10 }}>المناهج</div>
            <div className="h" style={{ fontSize: 19, color: '#B93263' }}>{ar(stats.curricula)}</div>
          </div>
          <div className="card" style={{ flex: 1, padding: 13 }}>
            <div className="muted" style={{ fontSize: 10 }}>مخرجات</div>
            <div className="h" style={{ fontSize: 19, color: '#B93263' }}>{ar(stats.generations)}</div>
          </div>
        </div>

        <UploadCurriculum defaultOpen title="ارفع منهج جديد" />

        <ImportBundle curricula={curricula} />

        <div className="card" style={{ padding: '8px 16px' }}>
          <div className="h" style={{ fontSize: 11.5, color: '#B93263', padding: '8px 0 2px' }}>المناهج المرفوعة</div>
          {!curricula.length && <div className="empty">لسه مفيش مناهج.</div>}
          {curricula.map((c) => (
            <div key={c.id} style={{ padding: '11px 0', borderBottom: '1px solid #F7E7EE' }}>
              <div className="between">
                <div style={{ fontSize: 12, fontWeight: 700 }}>{c.subject} — {c.grade}</div>
                <span className={STATUS[c.status]?.cls || 'badge'}>{STATUS[c.status]?.label || c.status}</span>
              </div>
              <div className="muted" style={{ fontSize: 10.5, marginTop: 3 }}>{c.title}</div>
              <div className="between" style={{ marginTop: 4 }}>
                <span className="muted" style={{ fontSize: 10 }}>
                  {c.page_count ? `${ar(c.page_count)} صفحة` : 'مفيش صفحات'}
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  {c.status === 'indexing' && c.file_path && (
                    <button className="chip" disabled={resuming === c.id} onClick={() => resume(c)}>
                      {resuming === c.id ? 'بيقرا…' : 'استكمل الـOCR'}
                    </button>
                  )}
                  <button className="chip" style={{ background: '#FDECEC', color: '#B42318' }}
                    disabled={deleting === c.id} onClick={() => remove(c)}>
                    {deleting === c.id ? 'بيحذف…' : 'حذف'}
                  </button>
                </div>
              </div>
              {c.error_message && <div className="help" style={{ color: '#B42318', marginTop: 4 }}>{c.error_message}</div>}
              {c.note && <div className="help" style={{ marginTop: 4 }}>{c.note}</div>}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
