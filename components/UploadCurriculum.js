'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ar, GRADES, SUBJECTS } from '@/lib/format';
import { createClient as createBrowserClient } from '@/lib/supabase/client';
import { uploadFileName } from '@/lib/media';

const MAX_BYTES = 50 * 1024 * 1024; // حد التخزين (Supabase المجاني)
const MAX_MB = Math.round(MAX_BYTES / (1024 * 1024));
// فوق الحجم ده بنرفع من المتصفح على طول للتخزين بلينك موقّع،
// لأن جسم الطلب على Vercel حده ٤.٥ ميجا
const DIRECT_MAX_BYTES = 3.5 * 1024 * 1024;

// بنقرا الرد كنص الأول: لو مش JSON بنعرض اللي رجع فعلًا بدل ما نقع
async function readJson(res) {
  const raw = await res.text().catch(() => '');
  if (!raw) {
    return { ok: res.ok, data: { error: `السيرفر رجّع رد فاضي (HTTP ${res.status}).`, reason: 'empty_body' }, raw };
  }
  try {
    return { ok: res.ok, data: JSON.parse(raw), raw };
  } catch {
    return {
      ok: false,
      raw,
      data: {
        error: `رد السيرفر مش JSON (HTTP ${res.status}).`,
        reason: 'upstream_non_json',
        detail: raw.slice(0, 200),
      },
    };
  }
}

// رسالة عربية قصيرة + التفاصيل التقنية في سطر لوحده
function explain(data, status) {
  const head = data?.error || `فشل الطلب (HTTP ${status}).`;
  const tags = [data?.reason_ar, data?.reason, data?.upstream_status ? `upstream ${data.upstream_status}` : '']
    .filter(Boolean).join(' · ');
  return {
    message: tags ? `${head} [${tags}]` : head,
    detail: data?.detail ? String(data.detail).slice(0, 200) : '',
  };
}

function fail(message, detail = '') {
  const e = new Error(message);
  e.detail = detail;
  return e;
}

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
  const [errorDetail, setErrorDetail] = useState('');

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
      const parsedOcr = await readJson(r);
      const d = parsedOcr.data || {};
      if (!r.ok) { const x = explain(d, r.status); throw fail('الـOCR وقف: ' + x.message, x.detail); }
      setStatus(`OCR: فاضل ${ar(d.remaining)} صفحة من ${ar(d.total)}…`);
      done = d.done;
    }
    setStatus(`تم: ${ar(total)} صفحة اتقرت بالـOCR.`);
  }

  async function upload() {
    if (!file) { setError('اختار ملف الأول'); return; }
    if (file.size > MAX_BYTES) {
      const mb = (file.size / (1024 * 1024)).toFixed(1);
      setError(`الملف ${mb} ميجا، والحد الأقصى ${ar(MAX_MB)} ميجا (خمسين ميجا، حد التخزين في خطة Supabase المجانية). اضغط الـPDF أو قسّمه لأجزاء وارفع كل جزء لوحده.`);
      return;
    }
    setBusy(true); setError(''); setStatus('بيرفع الملف…');
    try {
      let path = null;

      if (file.size > DIRECT_MAX_BYTES) {
        // ملف كبير: لينك موقّع من السيرفر، والرفع من المتصفح للتخزين مباشرة
        setStatus(`الملف ${(file.size / 1048576).toFixed(1)} ميجا — بيرفع للتخزين على طول…`);
        const signRes = await fetch('/api/curricula/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileName: file.name, size: file.size }),
        });
        const signed = await readJson(signRes);
        if (!signRes.ok) { const x = explain(signed.data, signRes.status); throw fail(x.message, x.detail); }
        if (!signed.data?.token || !signed.data?.path) {
          throw new Error('السيرفر مارجّعش لينك رفع صالح: ' + JSON.stringify(signed.data).slice(0, 160));
        }
        const supabase = createBrowserClient();
        const asciiFile = typeof File !== 'undefined'
          ? new File([file], uploadFileName(signed.data.path), { type: file.type || 'application/pdf' })
          : file;
        const { error: upErr } = await supabase.storage
          .from('curricula')
          .uploadToSignedUrl(signed.data.path, signed.data.token, asciiFile, {
            contentType: file.type || 'application/pdf',
          });
        if (upErr) throw new Error('رفع الملف للتخزين فشل: ' + upErr.message);
        path = signed.data.path;
      } else {
        const fd = new FormData();
        fd.append('file', file);
        const upRes = await fetch('/api/curricula/upload', { method: 'POST', body: fd });
        const upData = await readJson(upRes);
        if (!upRes.ok) { const x = explain(upData.data, upRes.status); throw fail(x.message, x.detail); }
        path = upData.data?.path;
      }
      if (!path) throw new Error('مفيش مسار ملف بعد الرفع.');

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
      const parsed = await readJson(res);
      const data = parsed.data || {};
      if (!res.ok) { const x = explain(data, res.status); throw fail(x.message, x.detail); }

      if (data.status === 'no_text') {
        setStatus('');
        setError('الكتاب صور مسح ضوئي من غير نص، وخدمة القراءة مش مربوطة. (مسؤول المنصة: ضيف مفتاح الخدمة في إعدادات النشر.) أو ارفع نسخة فيها نص.');
      } else if (data.status === 'ocr') {
        await runOcrLoop(data.id, data.page_count || 0);
      } else {
        setStatus(`تم: ${ar(data.page_count)} صفحة مفهرسة.`);
      }
      setFile(null); setName('');
      router.refresh();
    } catch (e) {
      // رسالة واحدة واضحة، ومن غير ما نبلع السبب الحقيقي
      setError(e.message || 'حصل خطأ غير متوقع.');
      setErrorDetail(e.detail || '');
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
          <input id="cur-file" type="file" accept=".pdf,.docx,.txt" style={{ display: 'none' }}
            onChange={(e) => { setFile(e.target.files?.[0] || null); setStatus(''); setError(''); }} />
          <label htmlFor="cur-file" className="chip" style={{ cursor: 'pointer', display: 'inline-block' }}>
            {file ? 'غيّر ملف المنهج' : 'اختار ملف المنهج (pdf أو docx أو txt)'}
          </label>
          {file && <span className="help" style={{ marginInlineStart: 8 }}>{file.name}</span>}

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

          {error && (
            <div className="err mt8" role="alert" style={{ minWidth: 0, maxWidth: '100%', whiteSpace: 'normal', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
              {error}
              {errorDetail && (
                <div style={{ marginTop: 5, fontSize: 10, opacity: 0.8, direction: 'ltr', textAlign: 'left', fontFamily: 'monospace', maxWidth: '100%', whiteSpace: 'normal', overflowWrap: 'anywhere', wordBreak: 'break-all' }}>
                  {errorDetail}
                </div>
              )}
            </div>
          )}
          {status && <div className="ok mt8">{status}</div>}

          <button className="btn mt12" disabled={busy || !file} onClick={upload}>
            {busy ? <><span className="spinner" /> لحظة…</> : 'ارفع وافهرس'}
          </button>
          <div className="help mt8">
            <b>الحد الأقصى للملف {ar(MAX_MB)} ميجا (خمسين ميجا)</b> — الملفات لحد ٤ ميجا تروح للسيرفر مباشرة،
            والأكبر بتترفع من المتصفح للتخزين على طول. الاتنين بيشتغلوا من نفس الزرار.
            الكتب المصوّرة بتتقري من الصور لو خدمة القراءة مربوطة، وبتاخد وقت أطول — سيب الصفحة مفتوحة لحد ما تخلص.
          </div>
        </div>
      )}
    </div>
  );
}
