'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePrefs } from '@/lib/usePrefs';
import { ar, GRADES, SUBJECTS } from '@/lib/format';
import PageHead from '@/components/PageHead';
import { createClient as createBrowserClient } from '@/lib/supabase/client';
import { checkFile, MEDIA_MAX_BYTES, MEDIA_KIND_AR, mediaLabel, uploadFileName, uploadErrorMessage } from '@/lib/media';

const MAX_MB = { video: Math.round(MEDIA_MAX_BYTES.video / 1048576), slides: Math.round(MEDIA_MAX_BYTES.slides / 1048576) };

function sizeLabel(bytes) {
  const n = Number(bytes) || 0;
  if (!n) return '';
  if (n >= 1048576) return `${(n / 1048576).toFixed(1)} ميجا`;
  return `${Math.round(n / 1024)} كيلو`;
}

export default function MediaPage() {
  const [prefs, save] = usePrefs();
  const [subject, setSubject] = useState(prefs.subject || '');
  const [grade, setGrade] = useState(prefs.grade || '');
  const [lesson, setLesson] = useState('');
  const [title, setTitle] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [items, setItems] = useState([]);
  const [warning, setWarning] = useState('');
  const [touched, setTouched] = useState(false);

  // المادة والصف يتبعوا المحفوظ للمعلم، إلا لو غيّر بنفسه
  useEffect(() => {
    if (touched) return;
    if (prefs.subject) setSubject(prefs.subject);
    if (prefs.grade) setGrade(prefs.grade);
  }, [prefs.subject, prefs.grade, touched]);

  async function load() {
    if (!lesson.trim()) { setItems([]); setError(''); return; }
    try {
      const q = new URLSearchParams({ lesson, subject, grade });
      const res = await fetch(`/api/media?${q.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error || 'ماحصلش تحميل المكتبة'); setItems([]); return; }
      setItems(Array.isArray(data.items) ? data.items : []);
      setWarning(data.warning || '');
    } catch {
      setError('الشبكة قطعت. جرّب تحديث المكتبة.');
      setItems([]);
    }
  }

  useEffect(() => { load(); /* الدرس بيتغيّر من الزرار */ }, [lesson, subject, grade]);

  function onPick(e) {
    const f = e.target.files?.[0] || null;
    setError(''); setMsg('');
    if (!f) { setFile(null); return; }
    const check = checkFile({ name: f.name, size: f.size, type: f.type });
    if (!check.ok) { setError(check.reason); setFile(null); return; }
    setFile(f);
    if (!title.trim()) setTitle(f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
  }

  async function upload() {
    if (!lesson.trim()) { setError('اكتب اسم الدرس الأول.'); return; }
    if (!file) { setError('اختار ملف الأول.'); return; }
    setBusy(true); setError(''); setMsg('');
    try {
      const signRes = await fetch('/api/media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sign', lesson, subject, grade, fileName: file.name, size: file.size, mimeType: file.type }),
      });
      const signed = await signRes.json().catch(() => ({}));
      if (!signRes.ok) { setError(signed.error || 'ماحصلش تجهيز الرفع'); setBusy(false); return; }

      const supabase = createBrowserClient();
      // اسم الملف اللي بيتبعت مع الرفع لازم ASCII — التخزين بيرفض الأسماء العربية
      const ascii = typeof File !== 'undefined'
        ? new File([file], uploadFileName(signed.path), { type: file.type || 'application/octet-stream' })
        : file;
      const { error: upErr } = await supabase.storage.from('media')
        .uploadToSignedUrl(signed.path, signed.token, ascii, { contentType: file.type || 'application/octet-stream' });
      if (upErr) {
        console.error('[afaq] media upload:', upErr.message);
        setError(uploadErrorMessage(upErr.message));
        setBusy(false);
        return;
      }

      const confRes = await fetch('/api/media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'confirm', lesson, subject, grade, path: signed.path,
          fileName: file.name, size: file.size, mimeType: file.type, title, kind: signed.kind,
        }),
      });
      const conf = await confRes.json().catch(() => ({}));
      if (!confRes.ok) { setError(conf.error || 'الملف اترفع بس ماحصلش تسجيله'); setBusy(false); return; }

      setMsg(`الملف بقى في مكتبة الدرس — أي معلم يفتح «${lesson}» هيلاقيه.`);
      setFile(null); setTitle('');
      await load();
    } catch (e) {
      setError(`حصلت مشكلة: ${e.message}`);
    }
    setBusy(false);
  }

  async function remove(id) {
    setBusy(true); setError('');
    const res = await fetch(`/api/media?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) setError(data.error || 'ماحصلش الحذف');
    else setMsg('الملف اتشال من المكتبة.');
    await load();
    setBusy(false);
  }

  return (
    <>
      <PageHead title="مكتبة الميديا" sub="ارفع فيديو أو عرض للدرس، ويتخدم لأي معلم على نفس الدرس" />

      <div className="card" style={{ padding: 16, marginBottom: 14 }}>
        <div className="field">
          <label className="label">المادة والصف</label>
          <div className="chips">
            <select className="input" value={subject} onChange={(e) => { setSubject(e.target.value); save({ subject: e.target.value }); }}>
              <option value="">المادة</option>
              {SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select className="input" value={grade} onChange={(e) => { setGrade(e.target.value); save({ grade: e.target.value }); }}>
              <option value="">الصف</option>
              {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
        </div>
        <div className="field">
          <label className="label">اسم الدرس</label>
          <input className="input" value={lesson} onChange={(e) => setLesson(e.target.value)} placeholder="نفس اسم الدرس في الكتاب" />
          <span className="help">أو اختار الدرس من <Link href="/map">دروس المنهج</Link> وارجع هنا بنفس الاسم.</span>
        </div>
        <div className="field">
          <label className="label">الملف</label>
          <input
            id="media-file"
            type="file"
            accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.pptx,.ppt,.pdf"
            onChange={onPick}
            style={{ display: 'none' }}
          />
          <label htmlFor="media-file" className="chip" style={{ cursor: 'pointer', display: 'inline-block' }}>
            {file ? 'غيّر الملف' : 'اختار ملف من جهازك'}
          </label>
          {file && <span className="help" style={{ marginInlineStart: 8 }}>{file.name}</span>}
          <span className="help">
            فيديو لحد {ar(MAX_MB.video)} ميجا · عرض لحد {ar(MAX_MB.slides)} ميجا (pptx/ppt/pdf).
            الملف بيترفع من المتصفح على التخزين على طول، والصفحة لازم تفضل مفتوحة لحد ما يخلص.
          </span>
        </div>
        <div className="field">
          <label className="label">عنوان يظهر للمعلم</label>
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثال: شرح المناخ بالفيديو" />
        </div>
        <button className="btn" type="button" onClick={upload} disabled={busy || !file}>
          {busy ? 'بيرفع…' : 'ارفع الملف للمكتبة'}
        </button>
        {msg && <p className="help" style={{ marginTop: 10 }}>{msg}</p>}
        {error && <p className="err" style={{ marginTop: 10 }}>{error}</p>}
      </div>

      <div className="card" style={{ padding: 16 }}>
        <b style={{ display: 'block', marginBottom: 8 }}>ميديا الدرس</b>
        {warning && <p className="help">{warning}</p>}
        {!items.length && !warning && <p className="help">مفيش ملفات للدرس ده لسه.</p>}
        {items.map((it, i) => (
          <div key={it.id} style={{ borderTop: i ? '1px solid var(--line)' : 'none', padding: '10px 0' }}>
            <div style={{ fontWeight: 700 }}>{it.title}</div>
            <div className="chips" style={{ margin: '6px 0' }}>
              <span className="chip">{MEDIA_KIND_AR[it.kind] || 'ملف'}</span>
              {it.byte_size ? <span className="chip">{sizeLabel(it.byte_size)}</span> : null}
              {it.source === 'generated' ? <span className="chip">اتولد في أفق</span> : null}
            </div>
            <div className="help">{mediaLabel({ kind: it.kind })}</div>
            <div className="chips" style={{ marginTop: 8 }}>
              {it.url ? <a className="btn" href={it.url} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>افتح الملف</a> : <span className="help">اللينك مش متاح</span>}
              <Link className="chip" href={it.kind === 'video' ? '/video' : '/presentations'}>ولّد نسختك من أفق</Link>
              {it.mine && <button className="chip" type="button" onClick={() => remove(it.id)} disabled={busy}>احذف</button>}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
