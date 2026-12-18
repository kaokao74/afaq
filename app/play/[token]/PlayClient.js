'use client';
import { useCallback, useRef, useState } from 'react';
import GamePlayer from '@/components/GamePlayer';

// ===========================================================
// صفحة الطالب: اسمه الأول، بعدها اللعبة، وفي الآخر النتيجة بتتسجّل
// للمعلم في نفس جدول تسليمات المشاركة (share_submissions).
// ===========================================================

export default function PlayClient({ spec, token, allowSubmit }) {
  const [name, setName] = useState('');
  const [started, setStarted] = useState(!allowSubmit);
  const [status, setStatus] = useState(''); // '' | 'sending' | 'done' | 'fail'
  const answers = useRef([]);

  const onAnswer = useCallback(({ ok, given }) => {
    answers.current.push({ given: given == null ? '' : String(given), ok: Boolean(ok) });
  }, []);

  const onFinish = useCallback(async (result) => {
    if (!allowSubmit || !token) return;
    setStatus('sending');
    try {
      const res = await fetch('/api/share/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          name: name.trim() || 'طالب',
          answers: answers.current.map((a) => a.given),
        }),
      });
      setStatus(res.ok ? 'done' : 'fail');
    } catch {
      setStatus('fail');
    }
  }, [allowSubmit, name, token]);

  if (!started) {
    return (
      <div className="play-gate">
        <div className="play-gate-card">
          <div className="play-gate-brand">أُفُق</div>
          <h1>اكتب اسمك الأول</h1>
          <p>النتيجة هتوصل للمعلم باسمك.</p>
          <form onSubmit={(e) => { e.preventDefault(); setStarted(true); }}>
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="اسمك"
              maxLength={80}
              autoFocus
            />
            <button className="btn" type="submit">يلا نلعب</button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <>
      <GamePlayer spec={spec} onAnswer={onAnswer} onFinish={onFinish} />
      {status === 'sending' && <div className="play-toast">بنبعت نتيجتك للمعلم…</div>}
      {status === 'done' && <div className="play-toast ok">وصلت نتيجتك للمعلم ✓</div>}
      {status === 'fail' && <div className="play-toast bad">النتيجة ماتسجلتش — قول للمعلم.</div>}
    </>
  );
}
