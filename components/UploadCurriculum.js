'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ar, GRADES, SUBJECTS } from '@/lib/format';

const MAX_BYTES = 50 * 1024 * 1024; // حد Supabase المجاني

export default function UploadCurriculum({ defaultOpen = false, title = 'ارفع منهجك' }) {
  const router = useRouter();
  const [open, setOpen] = useState(defaultOpen);
  const [file, setFile] = useState(null);
  const [subject, setSubject] = useState('رياضيات');
  const [grade, setGrade] = useState('الرابع الابتدائي');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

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

  async function upload() {
    if (!file) { setError('اختار ملف الأول'); return; }
    if (file.size > MAX_BYTES) {
      const mb = (file.size / (1024 * 1024)).toFixed(1);
      setError(`الملف ${mb} ميجا، والحد الأقصى ٥٠ ميجا (حد Supabase في الخطة المجانية). اضغط الـPDF أو قسّمه لأجزاء وارفع كل جزء لوحده.`);
      return;
    }
    setBusy(true); setError(''); setStatus('بيرفع الملف…');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const upRes = await fetch('/api/curricula/upload', { method: 'POST', body: fd });
      const upData = await upRes.json();
      if (!upRes.ok) throw new Error(upData.error || 'الرفع فشل');
      const path = upData.path;

      setStatus('بيستخرج النص ويفهرس… (ممكن ياخد دقيقة)');
      const res = await fetch('/api/curricula', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path,
          fileName: file.name,
          subject,
          grade,
          title: name.trim() || `${subject} — ${grade}`,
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
      setFile(null); setName('');
      router.refresh();
    } catch (e) {
      setError(e.message);
      setStatus('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card" style={{ border: '2px dashed var(--pink-100)', boxShadow: 'none', marginBottom: 14 }}>
      <div className="between">
        <div>
          <div style={{ fontSize: 14, fontWeight: 700 }}>{title}</div>
          <div className="muted" style={{ fontSize: 11.5, marginTop: 2 }}>PDF أو Word (docx) أو TXT — والفهرسة تلقائية</div>
        </div>
        <button className="btn ghost sm" onClick={() => setOpen((v) => !v)}>
          {open ? 'إغلاق' : 'ارفع'}
        </button>
      </div>

      {open && (
        <div style={{ marginTop: 14 }}>
          <input type="file" accept=".pdf,.docx,.txt" className="input"
            onChange={(e) => { setFile(e.target.files?.[0] || null); setStatus(''); setError(''); }} />

          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <select className="select" value={subject} onChange={(e) => setSubject(e.target.value)}>
              {SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select className="select" value={grade} onChange={(e) => setGrade(e.target.value)}>
              {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>

          <input className="input mt8" value={name} onChange={(e) => setName(e.target.value)}
            placeholder="اسم المنهج (اختياري)" />

          {error && <div className="err mt8" role="alert">{error}</div>}
          {status && <div className="ok mt8">{status}</div>}

          <button className="btn mt12" disabled={busy || !file} onClick={upload}>
            {busy ? <><span className="spinner" /> لحظة…</> : 'ارفع وافهرس'}
          </button>
          <div className="help mt8">
            الحد الأقصى ٥٠ ميجا. الكتب المصوّرة بتتقري بالـOCR لو فيه مفتاح Gemini، وبتاخد وقت أطول — سيب الصفحة مفتوحة لحد ما تخلص.
          </div>
        </div>
      )}
    </div>
  );
}
