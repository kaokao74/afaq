'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { prepare, judgeTf, judgeSort, judgePair } from '@/lib/games/rounds';
import { starsFor } from '@/lib/games/cards';
import { ar } from '@/lib/format';

// ===========================================================
// الألعاب السريعة بنفس لغة كروت الدرس: صح/خطأ، رتّب في الصناديق، وصّل.
// محتوى من الدرس، تصحيح فوري، نتيجة بنجوم ومراجعة، وموبايل أولاً.
// ===========================================================

const META = {
  tf: { kicker: 'لعبة الدرس · أُفُق', how: ['اقرا الجملة.', 'اختار صح أو خطأ.', 'كل إجابة صح بنقطتها.'] },
  sort: { kicker: 'لعبة الدرس · أُفُق', how: ['اقرا العنصر.', 'اختار الصندوق اللي يخصه.', 'الصح بياخد نقطته على طول.'] },
  match: { kicker: 'لعبة الدرس · أُفُق', how: ['دوس على مصطلح.', 'ودوس على تعريفه.', 'الغلط بيرجع من غير نقط.'] },
};

export default function LessonRound({ spec, onAnswer, onFinish, autoStart = false, embedded = false, preview = null }) {
  const round = useMemo(() => prepare(spec || {}), [spec]);
  const meta = META[round.mechanic] || META.tf;
  const [phase, setPhase] = useState(autoStart ? 'play' : 'intro');
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [log, setLog] = useState([]);
  const [picked, setPicked] = useState(null);
  const [flash, setFlash] = useState(null);
  const [left, setLeft] = useState(0);
  const started = useRef(Date.now());
  const timerRef = useRef(null);

  // ---------- وصّل ----------
  const pairs = round.pairs || [];
  const rights = useMemo(() => {
    const list = pairs.map((p, i) => ({ id: i, right: p.right }));
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }, [pairs]);
  const [selLeft, setSelLeft] = useState(null);
  const [matched, setMatched] = useState({});
  const [badPair, setBadPair] = useState(null);
  const [misses, setMisses] = useState(0);

  const items = round.items || [];
  const current = items[idx];
  const total = round.total || 1;
  const doneCount = round.mechanic === 'match' ? Object.keys(matched).length : log.length;
  const steps = round.mechanic === 'match' ? pairs.length : items.length;

  const finish = useCallback((finalScore, rows) => {
    const correct = rows.filter((r) => r.ok).length;
    setPhase('done');
    if (onFinish) {
      try {
        onFinish({
          score: finalScore, total, correct, wrong: rows.length - correct, answered: rows.length,
          stars: starsFor(finalScore, total), durationMs: Date.now() - started.current, perCard: rows,
        });
      } catch { /* */ }
    }
  }, [onFinish, total]);

  const answer = useCallback((ok, given) => {
    if (!current || picked) return;
    setPicked(given || 'skip');
    const gained = ok ? round.points : 0;
    const nextScore = score + gained;
    const rows = [...log, { id: current.id, prompt: current.prompt, given: given || null, ok }];
    setScore(nextScore);
    setLog(rows);
    setFlash(ok ? { kind: 'ok', points: gained } : { kind: 'bad' });
    if (onAnswer) {
      try { onAnswer({ ok, given, index: idx, item: current }); } catch { /* */ }
    }
    timerRef.current = setTimeout(() => {
      setPicked(null);
      setFlash(null);
      if (idx + 1 >= items.length) finish(nextScore, rows);
      else { setIdx(idx + 1); setLeft(round.timer || 0); }
    }, ok ? 850 : 1400);
  }, [current, finish, idx, items.length, log, onAnswer, picked, round.points, round.timer, score]);

  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  useEffect(() => {
    if (phase !== 'play' || round.mechanic === 'match' || picked || !round.timer) return undefined;
    if (left <= 0) { answer(false, null); return undefined; }
    const t = setTimeout(() => setLeft((v) => v - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, left, picked, round.timer, round.mechanic, answer]);

  function start() {
    started.current = Date.now();
    setPhase('play');
    setIdx(0); setScore(0); setLog([]); setPicked(null); setFlash(null);
    setMatched({}); setSelLeft(null); setMisses(0);
    setLeft(round.timer || 0);
  }

  // معاينة للتصوير
  const previewDone = useRef(false);
  useEffect(() => {
    if (!preview || previewDone.current) return;
    previewDone.current = true;
    if (phase !== 'play') setPhase('play');
  }, [preview, phase]);

  function pickRight(r) {
    if (selLeft === null || badPair !== null) return;
    const pair = pairs[selLeft];
    if (judgePair(pair, { right: r.right })) {
      const next = { ...matched, [selLeft]: true };
      setMatched(next);
      setSelLeft(null);
      setScore((s) => s + round.points);
      setLog((rows) => [...rows, { id: `p${selLeft}`, prompt: pair.left, given: r.right, ok: true }]);
      if (Object.keys(next).length === pairs.length) {
        setTimeout(() => finish(score + round.points, [...log, { id: `p${selLeft}`, prompt: pair.left, given: r.right, ok: true }]), 500);
      }
    } else {
      setMisses((m) => m + 1);
      setBadPair(r.id);
      setLog((rows) => [...rows, { id: `p${selLeft}`, prompt: pair.left, given: r.right, ok: false }]);
      setTimeout(() => { setBadPair(null); setSelLeft(null); }, 700);
    }
  }

  const wrapCls = `lc${embedded ? ' lc--embed' : ''}`;
  const empty = round.mechanic === 'match' ? pairs.length < 2 : items.length < 2;

  if (empty) {
    return (
      <div className={wrapCls}>
        <div className="lc-empty">
          <b>محتوى اللعبة ناقص</b>
          <p>{round.mechanic === 'tf' ? 'كل جملة محتاجة إجابة «صح» أو «خطأ».' : 'كل عنصر محتاج تعريفه/تصنيفه.'}</p>
        </div>
      </div>
    );
  }

  if (phase === 'intro') {
    return (
      <div className={wrapCls}>
        <div className="lc-intro">
          <div className="lr-hero" aria-hidden="true">
            <span className="lr-chip">{round.mechanic === 'tf' ? 'صح / خطأ' : round.mechanic === 'sort' ? 'صناديق' : 'أزواج'}</span>
          </div>
          <div className="lc-kicker">{meta.kicker}</div>
          <h1 className="lc-title">{round.title}</h1>
          <div className="lc-meta-row">
            <span className="lc-pill">{ar(steps)} {round.mechanic === 'match' ? 'زوج' : 'عنصر'}</span>
            <span className="lc-pill">{ar(total)} نقطة</span>
          </div>
          <ol className="lc-how">
            {meta.how.map((h) => <li key={h}>{h}</li>)}
          </ol>
          <button className="lc-btn lc-btn--primary" type="button" onClick={start}>يلا نبدأ</button>
        </div>
      </div>
    );
  }

  if (phase === 'done') {
    const correct = log.filter((r) => r.ok).length;
    const stars = starsFor(score, total);
    const wrongRows = log.filter((r) => !r.ok);
    return (
      <div className={wrapCls}>
        <div className="lc-done">
          <div className="lc-ring" style={{ '--pct': `${Math.round((score / Math.max(total, 1)) * 100)}%` }}>
            <div className="lc-ring-in"><b>{ar(score)}</b><span>من {ar(total)}</span></div>
          </div>
          <div className="lc-stars" aria-label={`${stars} من ٣ نجوم`}>
            {[1, 2, 3].map((n) => (
              <svg key={n} viewBox="0 0 24 24" className={n <= stars ? 'on' : ''} aria-hidden="true">
                <path d="m12 3.6 2.6 5.4 5.9.8-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.8l5.9-.8Z" />
              </svg>
            ))}
          </div>
          <h2 className="lc-done-title">
            {stars === 3 ? 'ممتاز! خلصت اللعبة كلها' : stars === 2 ? 'كويس جدًا، كمّل' : 'محتاج مراجعة بسيطة'}
          </h2>
          <div className="lc-stats">
            <div><b>{ar(correct)}</b><span>صح</span></div>
            <div><b>{ar(log.length - correct)}</b><span>غلط</span></div>
            <div><b>{ar(round.mechanic === 'match' ? misses : log.length)}</b><span>{round.mechanic === 'match' ? 'محاولات غلط' : 'إجابات'}</span></div>
          </div>
          {wrongRows.length > 0 && (
            <div className="lc-review">
              <div className="lc-review-t">راجع دول</div>
              {wrongRows.slice(0, 6).map((r, i) => (
                <div key={`${r.id}-${i}`} className="lc-review-row">
                  <span className="lc-review-lvl">!</span>
                  <div>
                    <div className="lc-review-q">{r.prompt}</div>
                    {r.right && <div className="lc-review-a">الصح: {r.right}</div>}
                  </div>
                </div>
              ))}
            </div>
          )}
          <button className="lc-btn lc-btn--primary" type="button" onClick={start}>العب تاني</button>
        </div>
      </div>
    );
  }

  const pct = Math.round((doneCount / Math.max(steps, 1)) * 100);

  if (round.mechanic === 'match') {
    return (
      <div className={wrapCls}>
        <div className="lc-play">
          <header className="lc-top">
            <div className="lc-top-t">{round.title}</div>
            <div className="lc-score"><b>{ar(score)}</b><span>نقطة</span></div>
          </header>
          <div className="lc-sub"><span>{ar(doneCount)} / {ar(pairs.length)} زوج</span><span className="lc-dot" /><span>غلط: {ar(misses)}</span></div>
          <div className="lc-progress"><i style={{ width: `${pct}%` }} /></div>
          <div className="lr-match">
            <div className="lr-col">
              {pairs.map((p, i) => (
                <button key={`l${i}`} type="button" disabled={Boolean(matched[i])}
                  className={`lr-tile${matched[i] ? ' ok' : ''}${selLeft === i ? ' sel' : ''}`}
                  onClick={() => setSelLeft(i)}>{p.left}</button>
              ))}
            </div>
            <div className="lr-col">
              {rights.map((r) => {
                const used = pairs.some((p, i) => matched[i] && p.right === r.right);
                return (
                  <button key={`r${r.id}`} type="button" disabled={used}
                    className={`lr-tile${used ? ' ok' : ''}${badPair === r.id ? ' bad' : ''}`}
                    onClick={() => pickRight(r)}>{r.right}</button>
                );
              })}
            </div>
          </div>
          <div className="lr-hint">دوس على مصطلح، وبعدها على تعريفه.</div>
        </div>
      </div>
    );
  }

  return (
    <div className={wrapCls}>
      <div className="lc-play">
        <header className="lc-top">
          <div className="lc-top-t">{round.title}</div>
          <div className="lc-score"><b>{ar(score)}</b><span>نقطة</span></div>
        </header>
        <div className="lc-sub">
          <span>{ar(idx + 1)} / {ar(items.length)}</span>
          <span className="lc-dot" />
          <span>{ar(round.points)} نقطة للسؤال</span>
          {round.timer ? <><span className="lc-dot" /><span>{ar(Math.max(0, left))}ث</span></> : null}
        </div>
        <div className="lc-progress"><i style={{ width: `${Math.round((idx / Math.max(items.length, 1)) * 100)}%` }} /></div>

        <div className="lr-stage">
          {flash && (
            <div className={`lc-flash lc-flash--${flash.kind}`} role="status">
              {flash.kind === 'ok' ? `+${ar(flash.points)} نقطة` : 'الإجابة الصح مضوّية'}
            </div>
          )}
          <div className="lr-prompt">{current.prompt}</div>
          {round.mechanic === 'tf' ? (
            <div className="lr-tf">
              {['صح', 'خطأ'].map((v) => {
                const revealed = Boolean(picked);
                const isRight = current.value === v;
                const cls = revealed && isRight ? ' ok' : revealed && picked === v ? ' bad' : '';
                return (
                  <button key={v} type="button" className={`lr-tf-btn${cls}`} disabled={revealed}
                    onClick={() => answer(judgeTf(current, v), v)}>{v}</button>
                );
              })}
            </div>
          ) : (
            <div className="lr-bins">
              {(round.bins || []).map((b) => {
                const revealed = Boolean(picked);
                const isRight = b === current.answer;
                const cls = revealed && isRight ? ' ok' : revealed && picked === b ? ' bad' : '';
                return (
                  <button key={b} type="button" className={`lr-bin${cls}`} disabled={revealed}
                    onClick={() => answer(judgeSort(current, b), b)}>{b}</button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
