'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

const DAYS = [
  { v: 0, t: 'من غير تاريخ انتهاء' },
  { v: 7, t: 'أسبوع' },
  { v: 30, t: 'شهر' },
];

function status(s) {
  if (s.revoked_at) return { t: 'ملغي', cls: 'bad' };
  if (s.expires_at && new Date(s.expires_at) < new Date()) return { t: 'منتهي', cls: 'bad' };
  return { t: 'شغّال', cls: 'ok' };
}

// صندوق مشاركة الطلاب: بينشئ لينك، بيعرض QR، وبيسمح بالإلغاء
export default function ShareBox({ genId, kind, shares: initial }) {
  const [shares, setShares] = useState(initial || []);
  const [days, setDays] = useState(0);
  const [allowSubmit, setAllowSubmit] = useState(kind === 'exam' || kind === 'game');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [errorAction, setErrorAction] = useState('');
  const [copied, setCopied] = useState('');
  const [qrFor, setQrFor] = useState('');

  // الرابط بيتبني بعد أول رسم — عشان السيرفر والعميل يطلعوا نفس الحاجة
  const [origin, setOrigin] = useState('');
  useEffect(() => { setOrigin(window.location.origin); }, []);
  const linkOf = (s) => (origin ? `${origin}/s/${s.token}` : `/s/${s.token}`);

  async function create() {
    if (busy) return;
    setBusy(true); setError('');
    try {
      const res = await fetch('/api/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ generationId: genId, days, allowSubmit }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        // بنعرض للمعلم جملة عادية بس — التفاصيل التقنية بتروح للوج
        setError(data.error || 'ماحصلش إنشاء اللينك، جرّب تاني بعد شوية.');
        console.warn('[afaq] share failed:', data.stage || '', data.code || '', data.raw || '');
        setBusy(false);
        return;
      }
      setErrorAction('');
      setShares((prev) => [data.share, ...prev]);
    } catch {
      setError('الشبكة مش مظبوطة، جرب تاني');
    }
    setBusy(false);
  }

  async function revoke(id) {
    setBusy(true); setError('');
    try {
      const res = await fetch('/api/share/revoke', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error || 'ماحصلش الإلغاء'); setBusy(false); return; }
      setShares((prev) => prev.map((s) => (s.id === id ? { ...s, revoked_at: new Date().toISOString() } : s)));
    } catch {
      setError('الشبكة مش مظبوطة، جرب تاني');
    }
    setBusy(false);
  }

  async function copy(s) {
    try {
      await navigator.clipboard.writeText(linkOf(s));
      setCopied(s.id);
      setTimeout(() => setCopied(''), 1800);
    } catch {
      setError('المتصفح مش سامح بالنسخ، اختار اللينك بإيدك');
    }
  }

  return (
    <div className="share-box">
      <div className="share-head">
        <b>مشاركة مع الطلاب</b>
        <span className="help">لينك يفتح من أي موبايل من غير حساب.</span>
      </div>

      <div className="share-controls">
        <label className="share-ctl">
          <span>مدة اللينك</span>
          <select className="input" value={days} onChange={(e) => setDays(Number(e.target.value))}>
            {DAYS.map((d) => <option key={d.v} value={d.v}>{d.t}</option>)}
          </select>
        </label>
        <label className="share-check">
          <input type="checkbox" checked={allowSubmit} onChange={(e) => setAllowSubmit(e.target.checked)} />
          <span>الطلاب يسلّموا إجابات</span>
        </label>
        <button className="btn" onClick={create} disabled={busy}>
          {busy ? '…' : 'اعمل لينك'}
        </button>
      </div>

      {error && <div className="pub-err">{error}</div>}

      {shares.length > 0 && (
        <div className="share-list">
          {shares.map((s) => {
            const st = status(s);
            const dead = st.cls === 'bad';
            return (
              <div key={s.id} className={'share-row' + (dead ? ' dead' : '')}>
                <div className="share-row-top">
                  <span className={'tag ' + st.cls}>{st.t}</span>
                  <span className="share-link" title={linkOf(s)}>{linkOf(s)}</span>
                </div>
                <div className="share-actions">
                  <button className="btn sm ghost" onClick={() => copy(s)}>
                    {copied === s.id ? 'اتنسخ ✓' : 'انسخ اللينك'}
                  </button>
                  <button className="btn sm ghost" onClick={() => setQrFor(qrFor === s.id ? '' : s.id)}>
                    QR
                  </button>
                  {!dead && (
                    <button className="btn sm ghost" onClick={() => revoke(s.id)} disabled={busy}>الغي</button>
                  )}
                </div>
                {qrFor === s.id && (
                  <div className="share-qr">
                    <img src={`/api/share/qr?t=${encodeURIComponent(linkOf(s))}`} alt="كود QR للينك" width="180" height="180" />
                    <span className="help">الطالب يصوّره بكاميرا الموبايل ويفتح.</span>
                  </div>
                )}
              </div>
            );
          })}
          <Link href={`/works/${genId}/results`} className="btn sm ghost share-results">
            شوف التسليمات
          </Link>
        </div>
      )}
    </div>
  );
}
