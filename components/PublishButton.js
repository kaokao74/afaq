'use client';
import { useState } from 'react';

// نشر عمل في مكتبة المعلمين: بيستدعي /api/library/publish
export default function PublishButton({ generationId }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [link, setLink] = useState('');

  async function publish() {
    setBusy(true);
    setMsg('');
    try {
      const r = await fetch('/api/library/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ generationId }),
      });
      const d = await r.json();
      if (d.ok) {
        setMsg('اتنشر في مكتبة المعلمين');
        setLink(d.url || '');
      } else {
        setMsg(d.error || 'ماحصلش النشر. جرّب تاني.');
      }
    } catch {
      setMsg('ماحصلش النشر. جرّب تاني.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
      <button type="button" className="btn btn--secondary btn--sm" onClick={publish} disabled={busy}>
        {busy ? 'بينشر…' : 'انشره في مكتبة المعلمين'}
      </button>
      {msg ? <span className="help" style={{ margin: 0 }}>{msg}</span> : null}
      {link ? <a className="btn btn--sm" href={link} target="_blank" rel="noreferrer">افتح النسخة المنشورة</a> : null}
    </div>
  );
}
