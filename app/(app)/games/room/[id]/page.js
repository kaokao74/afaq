'use client';
import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ar } from '@/lib/format';

// ===========================================================
// لوحة المعلم: كود الدخول + نتايج الطلاب لحظة بلحظة
// ===========================================================
export default function GameRoomPage() {
  const { id } = useParams();
  const [state, setState] = useState(null);
  const [error, setError] = useState('');
  const [openPlayer, setOpenPlayer] = useState(null);
  const [copied, setCopied] = useState(false);
  const [big, setBig] = useState(false);
  const [origin, setOrigin] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/games/room/${id}`, { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'ماحصلش تحميل الغرفة.');
      setState(data);
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, [id]);

  useEffect(() => { setOrigin(window.location.origin); }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 2000);
    return () => clearInterval(t);
  }, [load]);

  const players = state?.players || [];
  // الدرجة بتتحسب من الإجابات نفسها كمان، عشان الصف يتحرك مع كل إجابة
  const scoreOf = (p) => (p.answers || []).filter((a) => a.correct).length || p.score || 0;
  const totalOf = (p) => (p.answers || []).length || p.total || 0;
  const joinUrl = origin && state?.code ? `${origin}/play/join?code=${state.code}` : '';

  async function closeRoom() {
    await fetch(`/api/games/room/${id}`, { method: 'DELETE' });
    load();
  }

  return (
    <>
      <div className="head">
        <Link href="/games" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">غرفة الصف</span>
        <Link href="/games" className="chip">رجوع</Link>
      </div>
      <div className="body">
        {error && <div className="err mb12">{error}</div>}

        <div className="card mb12 room-code-card">
          <div className="fs12 muted mb4">كود الدخول — قوله للفصل</div>
          <div className="room-code" aria-label={`كود الدخول ${state?.code || ''}`}>{state?.code || '—'}</div>
          <div className="fs12 muted mb8">{joinUrl}</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <button className="btn sm ghost" onClick={() => { navigator.clipboard?.writeText(joinUrl); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
              {copied ? 'اتنسخ ✓' : 'انسخ اللينك'}
            </button>
            <a className="btn sm" href={`/board/${id}`} target="_blank" rel="noreferrer">اعرضه كبير للفصل</a>
            <button className="btn sm ghost" onClick={() => setBig((v) => !v)}>{big ? 'اقفل المعاينة' : 'معاينة سريعة'}</button>
            {players.length > 0 && (
              <a className="btn sm ghost" href={`/api/games/room/${id}/export`}>نزّل النتايج Excel</a>
            )}
            {state?.status === 'open'
              ? <button className="btn sm ghost" onClick={closeRoom}>اقفل الغرفة</button>
              : <span className="pill">الغرفة مقفولة</span>}
            {joinUrl && <img src={`/api/share/qr?t=${encodeURIComponent(joinUrl)}`} alt="QR للدخول" width="96" height="96" style={{ borderRadius: 10, border: '1px solid var(--line)' }} />}
          </div>
        </div>

        {big && (
          <div className="room-big">
            <div className="room-big-code">{state?.code}</div>
            <div className="room-big-sub">افتحوا afaq على الموبايل واكتبوا الكود</div>
          </div>
        )}

        <div className="card mb12">
          <div className="row-between mb8">
            <div className="h fs15">الطلاب ({ar(players.length)})</div>
            <span className="fs11 muted">بيتحدّث كل ٣ ثواني</span>
          </div>
          {players.length === 0 ? (
            <p className="fs12 muted" style={{ margin: 0, lineHeight: 2 }}>
              لسه محدش دخل. قول الكود للفصل — أول ما حد يدخل هيظهر هنا بنتيجته.
            </p>
          ) : (
            <div className="room-table">
              {players.map((p, i) => (
                <div key={p.id} className="room-row">
                  <button className="room-row-main" onClick={() => setOpenPlayer(openPlayer === p.id ? null : p.id)}>
                    <span className="room-rank">{ar(i + 1)}</span>
                    <span className="room-name">{p.name}{p.finished ? ' ✓' : ''}</span>
                    <span className="room-score">{ar(scoreOf(p))} من {ar(totalOf(p))}</span>
                    <span className="room-chev">{openPlayer === p.id ? '−' : '+'}</span>
                  </button>
                  {openPlayer === p.id && (
                    <div className="room-answers">
                      {(p.answers || []).length === 0 ? (
                        <span className="fs12 muted">لسه مجاوبش حاجة.</span>
                      ) : (
                        (p.answers || []).map((a) => (
                          <span key={a.index} className={'room-ans ' + (a.correct ? 'ok' : 'bad')}>
                            س{ar(a.index + 1)} {a.correct ? '✓' : '✗'}
                            {a.given ? <b className="room-given"> {a.given}</b> : null}
                          </span>
                        ))
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
