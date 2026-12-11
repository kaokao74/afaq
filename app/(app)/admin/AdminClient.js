'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { ar, GRADES, SUBJECTS } from '@/lib/format';

const STATUS = {
  indexed: { label: 'مفهرس', cls: 'badge idx' },
  indexing: { label: 'جاري الفهرسة', cls: 'badge run' },
  failed: { label: 'فشل', cls: 'badge fail' },
  no_text: { label: 'مفيش نص', cls: 'badge fail' },
};

export default function AdminClient({ stats, curricula }) {
  const router = useRouter();
  const [file, setFile] = useState(null);
  const [subject, setSubject] = useState('رياضيات');
  const [grade, setGrade] = useState('الرابع الابتدائي');
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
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

  const MAX_BYTES = 50 * 1024 * 1024;   // حد Supabase المجاني للملف

  async function upload() {
    if (!file) { setError('اختار ملف الأول'); return; }
    if (file.size > MAX_BYTES) {
      const mb = (file.size / (1024 * 1024)).toFixed(1);
      setError(`الملف ${mb} ميجا، والحد الأقصى ٥٠ ميجا (حد Supabase في الخطة المجانية). اضغط الـPDF أو قسّمه لأجزاء وارفع كل جزء لوحده.`);
      return;
    }
    setBusy(true); setError(''); setStatus('بيرفع الملف…');
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      const path = `${user.id}/${Date.now()}-${file.name.replace(/[^\w.\-]+/g, '_')}`;
      const up = await supabase.storage.from('curricula').upload(path, file, {
        contentType: file.type || 'application/octet-stream',
        upsert: false,
      });
      if (up.error) {
        const msg = up.error.message || '';
        if (/maximum allowed size|too large|exceeded|payload/i.test(msg)) {
          throw new Error('الملف أكبر من الحد المسموح (٥٠ ميجا في الخطة المجانية من Supabase). اضغطه أو قسّمه وارفع كل جزء لوحده.');
        }
        throw new Error('الرفع فشل: ' + msg);
      }

      setStatus('بيستخرج النص ويفهرس… (ممكن ياخد دقيقة)');
      const res = await fetch('/api/curricula', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path, fileName: file.name,
          subject, grade,
          title: title.trim() || `${subject} — ${grade}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'الفهرسة فشلت');

      if (data.status === 'no_text') {
        setStatus('');
        setError('الكتاب صور مسح ضوئي من غير نص، ومفيش مفتاح Gemini في السيرفر. ضيف GEMINI_API_KEY في .env.local وأعد الرفع، أو ارفع نسخة فيها نص.');
      } else if (data.status === 'ocr') {
        await runOcrLoop(data.id, data.page_count || 0);
      } else {
        setStatus(`تم: ${ar(data.page_count)} صفحة مفهرسة.`);
      }
      setFile(null); setTitle('');
      router.refresh();
    } catch (e) {
      setError(e.message);
      setStatus('');
    } finally {
      setBusy(false);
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

        <div className="card" style={{ border: '2px dashed #F0BFD2', boxShadow: 'none', padding: 18, marginBottom: 14 }}>
          <div style={{ textAlign: 'center', marginBottom: 10 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700 }}>ارفع منهج جديد</div>
            <div className="muted" style={{ fontSize: 10.5, marginTop: 4 }}>PDF أو Word (docx) أو TXT — والفهرسة تلقائية</div>
          </div>

          <input type="file" accept=".pdf,.docx,.txt" className="input" style={{ padding: 10, fontSize: 11 }}
            onChange={(e) => { setFile(e.target.files?.[0] || null); setStatus(''); setError(''); }} />

          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <select className="select" value={subject} onChange={(e) => setSubject(e.target.value)}>
              {SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select className="select" value={grade} onChange={(e) => setGrade(e.target.value)}>
              {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>

          <input className="input mt8" value={title} onChange={(e) => setTitle(e.target.value)}
            placeholder="اسم المنهج (اختياري)" />

          {error && <div className="err mt8">{error}</div>}
          {status && <div className="ok mt8">{status}</div>}

          <button className="btn mt12" disabled={busy || !file} onClick={upload}>
            {busy ? 'لحظة…' : 'ارفع وافهرس'}
          </button>
          <div className="help mt8">
            الحد الأقصى للملف ٥٠ ميجا (خطة Supabase المجانية). الكتب المصوّرة بتتقري بالـOCR لو فيه مفتاح Gemini،
            وبتاخد وقت أطول — سيب الصفحة مفتوحة لحد ما تخلص.
          </div>
        </div>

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
