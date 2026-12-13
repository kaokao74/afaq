'use client';
import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import GamePlayer from '@/components/GamePlayer';
import { ar } from '@/lib/format';

// ===========================================================
// الطالب: بيكتب الكود واسمه، بيلعب، وإجاباته بتوصل للمعلم لحظيًا
// ===========================================================
export default function JoinClient() {
  const params = useSearchParams();
  const [code, setCode] = useState((params.get('code') || '').toUpperCase());
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [joined, setJoined] = useState(null);
  const [finished, setFinished] = useState(null);

  async function join(e) {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      const res = await fetch('/api/games/play/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: code.trim(), name: name.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'ماحصلش الدخول. جرّب تاني.');
      setJoined(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function onAnswer({ ok, given, index }) {
    if (!joined?.playerId) return;
    fetch('/api/games/play/answer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: joined.playerId, index, correct: ok, given: given || null }),
    }).catch(() => {});
  }

  function onFinish(result) {
    setFinished(result);
    if (joined?.playerId) {
      fetch('/api/games/play/finish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: joined.playerId }),
      }).catch(() => {});
    }
  }

  if (joined?.spec) {
    return (
      <>
        <GamePlayer spec={joined.spec} onAnswer={onAnswer} onFinish={onFinish} />
        {finished && (
          <div className="join-foot">
            نتيجتك وصلت للمعلم: {ar(finished.score)} من {ar(finished.total)}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="pub-wrap">
      <header className="pub-head"><span className="pub-brand">أُفُق</span></header>
      <main className="pub-card">
        <h2 style={{ marginTop: 0 }}>ادخل اللعبة</h2>
        <p className="muted fs13" style={{ lineHeight: 2 }}>اكتب الكود اللي المعلم قاله، واسمك، وابدأ.</p>
        <form onSubmit={join}>
          <div className="field">
            <label className="label" htmlFor="j-code">كود اللعبة</label>
            <input id="j-code" className="input ltr" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="ABC123" maxLength={6} autoCapitalize="characters" autoComplete="off" required
              style={{ letterSpacing: 4, fontWeight: 800, textAlign: 'center', fontSize: 20 }} />
          </div>
          <div className="field">
            <label className="label" htmlFor="j-name">اسمك</label>
            <input id="j-name" className="input" value={name} onChange={(e) => setName(e.target.value)}
              placeholder="اسمك" maxLength={40} autoComplete="name" required />
          </div>
          {error && <div className="err mb12" role="alert">{error}</div>}
          <button className="btn" type="submit" disabled={busy}>{busy ? 'بندخل…' : 'ابدأ اللعب'}</button>
        </form>
      </main>
    </div>
  );
}
