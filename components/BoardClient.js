'use client';
import { useCallback, useEffect, useState } from 'react';
import { ar } from '@/lib/format';

// ===========================================================
// شاشة الفصل الكبيرة: كود الدخول + QR + الطلاب ودرجاتهم + السؤال الحالي
// بتتحدّث لوحدها كل ثانيتين، وحجم الخط كبير يتقري من آخر الفصل
// ===========================================================
export default function BoardClient({ id }) {
  const [state, setState] = useState(null);
  const [error, setError] = useState('');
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
  useEffect(() => { load(); const t = setInterval(load, 2000); return () => clearInterval(t); }, [load]);

  const players = state?.players || [];
  const scoreOf = (p) => (p.answers || []).filter((a) => a.correct).length || p.score || 0;
  const totalOf = (p) => (p.answers || []).length || p.total || 0;
  const answered = players.reduce((m, p) => Math.max(m, (p.answers || []).length), 0);
  const items = state?.spec?.items || state?.spec?.questions || [];
  const current = items[Math.min(answered, Math.max(items.length - 1, 0))];
  const joinUrl = origin && state?.code ? `${origin}/play/join?code=${state.code}` : '';

  return (
    <div className="board" dir="rtl">
      <header className="board-top">
        <div>
          <div className="board-title">{state?.title || 'غرفة الصف'}</div>
          <div className="board-sub">{[state?.subject, state?.grade].filter(Boolean).join(' · ') || 'لعبة صف'}</div>
        </div>
        <div className="board-live">{state?.status === 'open' ? 'الغرفة مفتوحة' : 'الغرفة مقفولة'}</div>
      </header>

      {error && <div className="board-err">{error}</div>}

      <div className="board-main">
        <section className="board-code-box">
          <div className="board-label">كود الدخول</div>
          <div className="board-code">{state?.code || '—'}</div>
          <div className="board-hint">افتحوا صفحة الطالب واكتبوا الكود</div>
          {joinUrl && (
            <img
              className="board-qr"
              src={`/api/share/qr?t=${encodeURIComponent(joinUrl)}`}
              alt="QR للدخول"
              width="240"
              height="240"
              loading="eager"
              decoding="sync"
              fetchPriority="high"
            />
          )}
          {joinUrl && <div className="board-url" dir="ltr">{joinUrl}</div>}
        </section>

        <section className="board-side">
          <div className="board-label">
            الطلاب ({ar(players.length)}) — بيتحدّث لوحده
          </div>
          {players.length === 0 ? (
            <div className="board-empty">لسه محدش دخل… قول الكود للفصل</div>
          ) : (
            <ol className="board-list">
              {players.slice(0, 10).map((p, i) => {
                const sc = scoreOf(p);
                const tt = totalOf(p);
                const pct = tt ? Math.round((sc / tt) * 100) : 0;
                return (
                  <li key={p.id} className={'board-row' + (i === 0 && sc > 0 ? ' lead' : '')}>
                    <span className="board-rank">{ar(i + 1)}</span>
                    <span className="board-name">{p.name}{p.finished ? ' ✓' : ''}</span>
                    <span className="board-score">{ar(sc)} من {ar(tt)}</span>
                    <span className="board-bar"><i style={{ width: `${pct}%` }} /></span>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>

      <footer className="board-q">
        {current?.prompt ? (
          <>
            <span className="board-label">السؤال {ar(Math.min(answered + 1, items.length))} من {ar(items.length)}</span>
            <div className="board-q-text">{current.prompt}</div>
          </>
        ) : (
          <div className="board-q-text muted">{players.length ? 'الفصل بيلعب…' : 'مستنيين الطلاب يدخلوا'}</div>
        )}
      </footer>
    </div>
  );
}
